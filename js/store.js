/* Data, saving, dates and money. Every other file uses what is declared here.
   Records live in the artifact's own database. Outside Claude (for example on your laptop) the same calls save to this browser instead,
   so to host this elsewhere you only replace what `connect` returns with your own backend. */
const $ = i => document.getElementById(i);
const h = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const num = v => Number.isFinite(+v) ? +v : 0, r2 = n => Math.round(n * 100) / 100, join = a => a.filter(Boolean).join(', '), many = (n, one, more) => n + ' ' + (n == 1 ? one : more || one + 's');

const COL = ['clients', 'projects', 'tasks', 'proposals', 'invoices', 'payments', 'expenses', 'transfers', 'retainers', 'meetings', 'templates', 'services', 'log'];
const D = Object.fromEntries(COL.map(c => [c, {}]));   // everything loaded, by collection and id
let S = {};                                            // agency settings
let db = null, dl = null, live = false, undo = null;

const local = { get(k) { try { return localStorage.getItem('agency-' + k) } catch { return null } }, set(k, v) { try { localStorage.setItem('agency-' + k, v) } catch { } } };
let me = local.get('me') || '';

/* dates: always the local day, never UTC */
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const today = () => iso(new Date()), dt = s => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d) }, isD = s => /^\d{4}-\d\d-\d\d$/.test(s || '');
const plus = (n, from) => { const d = from ? dt(from) : new Date(); d.setDate(d.getDate() + n); return iso(d) }, gap = s => Math.round((dt(s) - dt(today())) / 864e5), dayOf = ms => iso(new Date(num(ms)));
const day = s => !isD(s) ? '' : dt(s).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', ...(s.slice(0, 4) !== today().slice(0, 4) && { year: 'numeric' }) });
const longDay = s => !isD(s) ? '' : dt(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const due = s => { if (!isD(s)) return 'No date'; const n = gap(s); return n < -1 ? -n + ' days late' : n == -1 ? '1 day late' : n == 0 ? 'Today' : n == 1 ? 'Tomorrow' : day(s) };
const clock = ms => new Date(num(ms)).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/* money */
const CUR = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'AUD', 'CAD', 'SGD'], cur = c => CUR.includes(c) ? c : 'INR';
const money = (n, c) => new Intl.NumberFormat(cur(c) == 'INR' ? 'en-IN' : 'en-US', { style: 'currency', currency: cur(c), minimumFractionDigits: 0, maximumFractionDigits: num(n) % 1 ? 2 : 0 }).format(num(n));
const add = (m, c, n) => { c = cur(c); m[c] = r2((m[c] || 0) + num(n)); return m }, sums = m => { const e = Object.entries(m).filter(x => x[1]); return e.length ? e.map(([c, n]) => money(n, c)).join(' + ') : money(0, 'INR') };
const sumBy = (rows, f) => rows.reduce((m, x) => add(m, x.cur, f(x)), {});

/* reading */
const all = c => Object.entries(D[c]).map(([id, d]) => ({ ...d, id })), team = () => Array.isArray(S.members) && S.members.length ? S.members : [], cn = id => D.clients[id]?.name || 'No client';
const of = (c, client) => all(c).filter(x => x.client == client);
const sub = i => r2((i.items || []).reduce((s, x) => s + num(x.a), 0)), afterOff = i => r2(sub(i) * (1 - Math.min(100, num(i.disc)) / 100)), total = i => r2(afterOff(i) * (1 + num(i.tax) / 100));
/* only payments in the invoice's own currency pay it off */
const paysFor = id => all('payments').filter(p => p.invoice == id);
const paid = id => { const c = cur(D.invoices[id]?.cur); let s = 0; for (const k in D.payments) { const p = D.payments[k]; if (p.invoice == id && cur(p.cur) == c) s += num(p.amt) } return r2(s) }, left = i => r2(total(i) - paid(i.id));
const istat = i => left(i) <= 0 ? 'Paid' : isD(i.due) && gap(i.due) < 0 ? 'Overdue' : paid(i.id) ? 'Part paid' : 'Unpaid';
const collect = () => all('invoices').filter(i => left(i) > 0);
const split = () => { const t = team(), s = S.split || {}, set = t.some(m => num(s[m])); return Object.fromEntries(t.map(m => [m, set ? num(s[m]) : 100 / t.length])) };

/* writing: one write at a time per record, one retry, and a plain sentence when it fails */
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7), chain = {};
const say = (t, u) => { undo = u || null; const b = $('toast'); b.firstElementChild.textContent = t; b.lastElementChild.hidden = !u; try { b.hidePopover() } catch { } try { b.showPopover() } catch { } clearTimeout(say.t); say.t = setTimeout(() => { try { b.hidePopover() } catch { } }, u ? 8000 : 3200) };
const bad = e => { say(e?.code == 'invalid_argument' ? 'Not saved: only Editors can change this' : e?.code == 'quota_exceeded' ? 'Not saved: storage is full, delete some old records' : e?.code == 'resource_exhausted' ? 'Not saved: too many changes at once, wait a moment' : e?.code == 'unreadable' ? 'Not saved: the data stored in this browser cannot be read' : 'Not saved: check your connection and try again'); return false };
const write = (path, op, data) => {
  if (!db) { say('Not saved: this page has no connection to its data'); return Promise.resolve(false) }
  const go = () => db.doc(path)[op](...(data ? [data] : []));
  const run = () => go().then(() => true, async e => { if (!['unavailable', 'resource_exhausted'].includes(e?.code)) return bad(e); await new Promise(r => setTimeout(r, 900 + Math.random() * 900)); return go().then(() => true, bad) });
  return chain[path] = (chain[path] || Promise.resolve()).then(run).then(ok => { if (ok) seen2(path, op, data); return ok })
};
/* show a saved change at once, before the live update comes back */
const seen2 = (path, op, data) => { const [c, id] = path.split('/'); if (c == 'settings') { S = op == 'update' ? { ...S, ...data } : { ...data }; return } if (!D[c]) return; if (op == 'delete') delete D[c][id]; else D[c][id] = op == 'update' ? { ...D[c][id], ...data } : { ...data }; later() };
const make = async (c, data, id = uid()) => await write(c + '/' + id, 'set', { ...data, created: Date.now() }) ? id : null;
const log = (client, text, more) => write('log/' + uid(), 'set', { client: client || '', text, by: me || 'Someone', t: Date.now(), ...more });
const del = (c, id, label) => { const old = D[c][id]; return write(c + '/' + id, 'delete').then(ok => { if (ok) say(label + ' deleted', () => write(c + '/' + id, 'set', { ...old })); return ok }) };

/* the browser-only store, used when the page is opened outside Claude */
const browserStore = () => {
  const KEY = 'agency-data', subs = [], cut = p => { const i = p.lastIndexOf('/'); return [p.slice(0, i), p.slice(i + 1)] };
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {} } catch { throw { code: 'unreadable' } } };
  let data = {}; try { data = read() } catch { }
  const one = (c, id) => ({ id, exists: !!data[c]?.[id], data: () => data[c]?.[id], metadata: { fromCache: false } });
  const many = c => ({ docs: Object.keys(data[c] || {}).map(id => one(c, id)), metadata: { fromCache: false } });
  const tell = c => subs.filter(s => !c || s.c == c).forEach(s => setTimeout(() => s.f(s.id ? one(c || s.c, s.id) : many(c || s.c))));
  /* read what is stored now, change it, store it: another tab may have saved since. If it does not fit, nothing changes. */
  const change = (c, f) => { const next = read(); f(next[c] ||= {}); try { localStorage.setItem(KEY, JSON.stringify(next)) } catch { throw { code: 'quota_exceeded' } } data = next; tell(c) };
  addEventListener('storage', e => { if (e.key == KEY || e.key == null) try { data = read(); tell() } catch { } });
  const doc = p => { const [c, id] = cut(p), copy = v => JSON.parse(JSON.stringify(v)); return {
    async get() { data = read(); return one(c, id) }, async acquire() { return { acquired: true } }, async set(v) { change(c, x => x[id] = copy(v)) },
    async update(v) { change(c, x => { if (!x[id]) throw { code: 'invalid_argument' }; x[id] = { ...x[id], ...copy(v) } }) },
    async delete() { change(c, x => delete x[id]) }, onSnapshot(f) { subs.push({ c, id, f }); setTimeout(() => f(one(c, id))) } } };
  return { doc, collection: c => ({ onSnapshot(f) { subs.push({ c, f }); setTimeout(() => f(many(c))) } }) }
};
/* outside Claude, files are saved the ordinary browser way */
const browserDownloads = { async save({ filename, data }) { const a = document.createElement('a'), u = URL.createObjectURL(new Blob([data])); a.href = u; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000) } };
const connect = async () => window.claude?.use ? await window.claude.use('db').catch(() => null) : browserStore();
