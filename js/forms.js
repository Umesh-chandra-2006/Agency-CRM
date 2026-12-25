/* One form engine for every record. A field is [key, label, type, options, wide, under "More details"]. */
let F = null;
const pick = (a, none) => [...(none ? [['', none]] : []), ...a.map(x => Array.isArray(x) ? x : [x, x])], byName = c => all(c).sort((a, b) => String(a.name).localeCompare(b.name)).map(x => [x.id, x.name]);
const SHARED = 'Shared account';
/* people who still appear in the money records but are no longer listed as partners */
const former = () => [...new Set([...all('payments').map(p => p.to), ...all('expenses').map(e => e.who), ...all('transfers').flatMap(t => [t.from, t.to])])].filter(n => n && n != SHARED && !team().includes(n));
const holders = () => pick([...team(), SHARED, ...former()]);
const invoicePick = () => pick(all('invoices').map(i => ({ ...i, l: left(i) })).sort((a, b) => (b.l > 0) - (a.l > 0) || num(b.created) - num(a.created)).map(i => [i.id, join([i.no, cn(i.client), i.l > 0 ? money(i.l, i.cur) + ' left' : 'paid'])]), 'Not for an invoice');
const FORMS = {
  clients: () => ['client', [['name', 'Name', 'text', , 1], ['business', 'What they do'], ['city', 'City'], ['area', 'Area'], ['phone', 'Phone or WhatsApp', 'tel'], ['contact', 'Contact person'], ['email', 'Email', 'email'], ['stage', 'Stage', 'sel', STAGES.map(s => [s, stageName(s)])], ['owner', 'Who handles them', 'sel', pick(team(), 'Nobody yet')], ['value', 'Expected value', 'number'], ['cur', 'Currency', 'sel', pick(CUR)], ['needs', 'What they need', 'area', , 1],
    ['problem', 'Problem you can see', 'sel', pick(Object.keys(PROBLEMS), 'Not checked'), , 1], ['link', 'Website', 'url', , , 1], ['found', 'What you found', 'area', , 1, 1], ['opener', 'Opening line, written for this business only', 'area', , 1, 1], ['pitch', 'Pitch first', 'text', , , 1], ['upsell', 'Then offer', 'text', , , 1], ['check', 'Check before messaging', 'text', , 1, 1], ['rating', 'Google rating', 'number', , , 1], ['reviews', 'Google reviews', 'number', , , 1], ['maps', 'Google Maps link', 'url', , , 1], ['source', 'How you found them', 'text', , , 1], ['next', 'Next step on', 'date', , , 1], ['nextNote', 'Next step', 'text', , , 1]], { stage: 'Lead', cur: 'INR', owner: me }],
  projects: () => ['project', [['name', 'Project name', 'text', , 1], ['client', 'Client', 'sel', pick(byName('clients'), 'No client')], ['lead', 'Lead', 'sel', pick(team(), 'Nobody yet')], ['status', 'Status', 'sel', pick(PST)], ['due', 'Deadline', 'date'], ['price', 'Agreed price, before tax', 'number'], ['cur', 'Currency', 'sel', pick(CUR)], ['scope', 'Scope', 'area', , 1, 1], ['repo', 'Repo link', 'url', , , 1], ['live', 'Live link', 'url', , , 1]], { status: 'Planned', cur: 'INR', lead: me }],
  tasks: () => ['task', [['title', 'Task', 'text', , 1], ['who', 'Who does it', 'sel', pick(team(), 'Nobody yet')], ['due', 'Due', 'date'], ['project', 'Project', 'sel', pick(byName('projects'), 'No project')], ['client', 'Client', 'sel', pick(byName('clients'), 'No client')], ['note', 'Details', 'area', , 1]], { who: me }],
  meetings: () => ['call or meeting', [['title', 'What it is about', 'text', , 1], ['client', 'With', 'sel', pick(byName('clients'), 'Choose a client'), 1], ['date', 'Date', 'date'], ['time', 'Time', 'time'], ['mins', 'Minutes', 'number'], ['who', 'Who goes', 'sel', pick(team(), 'Nobody yet')], ['where', 'Where', 'sel', pick(['Phone call', 'Google Meet', 'At their place', 'WhatsApp call', 'Our place'])], ['link', 'Meeting link', 'url'], ['note', 'Agenda', 'area', , 1]], { title: 'First call', date: plus(1), time: '11:00', mins: 20, where: 'Phone call', who: me }],
  invoices: () => ['invoice', [['no', 'Number'], ['client', 'Client', 'sel', pick(byName('clients'), 'Choose a client')], ['cur', 'Currency', 'sel', pick(CUR)], ['project', 'Project', 'sel', pick(byName('projects'), 'No project')], ['issued', 'Date', 'date'], ['due', 'Pay by', 'date'], ['items', 'Lines', 'items', , 1], ['tax', 'Tax %', 'number'], ['terms', 'Note on the PDF', 'area', , 1]], { cur: 'INR', issued: today(), due: plus(7), tax: S.tax || 0, items: [{ d: '', a: '' }] }],
  payments: () => ['payment', [['invoice', 'Which invoice it pays', 'sel', invoicePick(), 1], ['client', 'From', 'sel', pick(byName('clients'), 'Choose a client'), 1], ['amt', 'Amount', 'number'], ['cur', 'Currency', 'sel', pick(CUR)], ['date', 'Date', 'date'], ['to', 'Who received it', 'sel', holders()], ['how', 'How', 'sel', pick(['UPI', 'Bank transfer', 'Cash', 'Card', 'Other'])]], { cur: 'INR', date: today(), to: me || team()[0], how: 'UPI' }],
  expenses: () => ['expense', [['what', 'What for', 'text', , 1], ['amt', 'Amount', 'number'], ['cur', 'Currency', 'sel', pick(CUR)], ['date', 'Date', 'date'], ['who', 'Who paid', 'sel', holders()], ['kind', 'Type', 'sel', [['', 'Business cost'], ['tax', 'Tax handed to the government']]], ['project', 'Project', 'sel', pick(byName('projects'), 'Whole agency'), 1]], { cur: 'INR', date: today(), who: me || team()[0] }],
  transfers: () => ['transfer between partners', [['from', 'From', 'sel', holders()], ['to', 'To', 'sel', holders()], ['amt', 'Amount', 'number'], ['cur', 'Currency', 'sel', pick(CUR)], ['date', 'Date', 'date']], { cur: 'INR', date: today(), from: team()[0], to: team()[1] }],
  retainers: () => ['monthly plan', [['client', 'Client', 'sel', pick(byName('clients'), 'Choose a client'), 1], ['what', 'What it covers', 'text', , 1], ['amt', 'Amount a month', 'number'], ['cur', 'Currency', 'sel', pick(CUR)], ['day', 'Bill on day of month', 'number'], ['start', 'Starts', 'date'], ['active', 'Status', 'sel', [['yes', 'Running'], ['no', 'Not running']]]], { what: 'Care plan', cur: 'INR', day: 1, start: today(), active: 'yes' }],
  services: () => ['package', [['name', 'Name', 'text', , 1], ['price', 'Price', 'number'], ['per', 'Charged', 'sel', [['', 'Once'], ['month', 'Every month']]], ['days', 'Days to build', 'number'], ['order', 'Position in the list', 'number'], ['what', 'What the client gets, one per line', 'area', , 1], ['tasks', 'Tasks to create when it is sold, one per line', 'area', , 1]], { order: all('services').length + 1 }],
  templates: () => ['message', [['name', 'Name', 'text', , 1], ['group', 'Used for', 'sel', pick(['Outreach', 'Closing', 'Delivery', 'Money'])], ['subject', 'Email subject'], ['text', 'Message', 'area', , 1]], { group: 'Outreach' }, 'These fill in by themselves: {contact} {me} {agency} {name} {city} {trade} {problem} {opener} {offer} {pitch} {meeting} {proposal} {project} {progress} {invoices} {pay}'],
  next: () => ['next step', [['nextNote', 'What', 'text', , 1], ['next', 'When', 'date', , 1]], { next: plus(2) }],
  lost: () => ['why it was lost', [['lostWhy', 'Reason', 'sel', pick(LOST), 1]], { lostWhy: LOST[1] }, 'Pick “Said no, do not contact” and nobody on the team can message them from here again.'],
  discovery: () => ['call notes', [['d_flow', 'How do customers find and reach them today?', 'area', , 1], ['d_pain', 'What goes wrong or takes too long?', 'area', , 1], ['needs', 'What do they want built?', 'area', , 1], ['d_money', 'What is one new customer worth to them?'], ['d_budget', 'Budget they mentioned'], ['d_when', 'When do they need it?'], ['d_who', 'Who decides?']], {}, 'Fill this in while you talk. The proposal builder uses it.'],
  settings: () => ['agency details', [['agency', 'Agency name', 'text', , 1], ['members', 'Partners, separated by commas', 'text', , 1], ...team().map(m => ['split.' + m, m + '’s share %', 'number']), ['email', 'Email', 'email'], ['phone', 'Phone', 'tel'], ['address', 'Address', 'area', , 1], ['site', 'Website', 'url'], ['taxid', 'Tax number, if registered'], ['upi', 'UPI ID, prints a QR on invoices'], ['pay', 'Other ways to pay you, printed on invoices', 'area', , 1], ['terms', 'Terms, printed on proposals', 'area', , 1]], {}],
  targets: () => ['targets and contact rules', [['target', 'Money in each month', 'number'], ['cap', 'New messages each person sends a day', 'number'], ['gap', 'Days before the follow-up', 'number'], ['follow', 'Follow-ups allowed', 'sel', [['1', 'One'], ['0', 'None'], ['2', 'Two']]], ['tax', 'Usual tax % on invoices', 'number'], ['advance', 'Advance % to start work', 'number']], { cap: 10, gap: 3, follow: '1', tax: 0, advance: 50 }],
  paste: () => ['Paste a list of leads', [['lines', 'One per line: name, what they do, city, phone', 'area', , 1], ['problem', 'Problem you can see', 'sel', pick(Object.keys(PROBLEMS), 'Not checked')], ['owner', 'Who handles them', 'sel', pick(team(), 'Nobody yet')], ['source', 'How you found them', 'text', , 1]], { owner: '', problem: '' }]
};
const LABEL = { invoices: 'Invoice', projects: 'Project', tasks: 'Task', payments: 'Payment', expenses: 'Expense', transfers: 'Transfer', retainers: 'Monthly plan', services: 'Package', templates: 'Message', meetings: 'Meeting', proposals: 'Proposal' };
const ONDOC = { next: 1, lost: 1, discovery: 1 };   // forms that change part of a client

const nextNo = (pre, rows) => { const p = pre + '-' + today().slice(0, 4) + '-', n = Math.max(0, ...rows.map(i => String(i.no).startsWith(p) ? num(String(i.no).slice(p.length)) : 0)); return p + String(n + 1).padStart(3, '0') };
const invNo = () => nextNo('INV', all('invoices'));

/* Numbers are reserved in the shared data before they are used, so two people saving at the same moment never get the same one.
   A reservation is ignored when its record was never saved, was deleted, or now has another number. */
const TAB = uid(), wait = ms => new Promise(r => setTimeout(r, ms));
const reserve = async (c, no, id) => {
  const ref = db.doc('numbers/' + c + '-' + no.replace(/[^\w-]/g, x => '~' + x.codePointAt(0).toString(16)));
  for (let i = 0; i < 8; i++) {
    if (!(await ref.acquire({ holder: TAB, ttlMs: 5000 })).acquired) { await wait(800 + Math.random() * 400); continue }
    const s = await ref.get(), o = s.exists ? s.data() : {};
    if (o.for && o.for != id) { const x = await db.doc(c + '/' + o.for).get(); if (x.exists ? x.data().no == no : Date.now() - num(o.at) < 6e4) return false }
    await ref.set({ for: id, at: Date.now() }); return true
  }
  throw { code: 'unavailable' }
};
/* the number to save under: `no` if it is free, else the next free one. With `only`, that number or ''. Null when it could not be checked. */
const takeNo = async (c, no, id, only) => {
  if (!db) { say('Not saved: this page has no connection to its data'); return null }
  try {
    for (let i = 0; i < 50; i++) {
      if (!all(c).some(x => x.no == no && x.id != id) && await reserve(c, no, id)) return no; if (only) return '';
      const [, pre, n] = /^(.*?)(\d+)$/.exec(no) || [, no + '-', '0']; no = pre + String(num(n) + 1).padStart(n.length, '0')
    }
  } catch (e) { bad(e); return null }
  say('Not saved: no free number was found'); return null
};
const field = ([k, l, t = 'text', o, w], v) => {
  const id = 'f-' + k.replace(/\W/g, '_'), val = h(v);
  if (t == 'items') return `<div class="w"><p>Lines</p><div id="f-items"></div><div class="fx" style="justify-content:space-between"><button type="button" class="lk" data-a="line">Add a line</button><b id="itot"></b></div></div>`;
  return `<label class="${w ? 'wide' : ''}"><span>${h(l)}</span>${t == 'sel' ? `<select id="${id}">${o.map(([a, b]) => `<option value="${h(a)}"${a == (v ?? '') ? ' selected' : ''}>${h(b)}</option>`).join('')}</select>` : t == 'area' ? `<textarea id="${id}">${val}</textarea>` : `<input id="${id}" type="${t == 'url' ? 'text' : t}" ${t == 'number' ? 'inputmode="decimal" step="any" min="0"' : t == 'url' ? 'inputmode="url"' : ''} value="${val}">`}</label>`
};
const itemRows = (items, box) => $(box).innerHTML = items.map((x, i) => `<div class="items"><input id="${box}-d${i}" data-i="${i}" data-f="d" value="${h(x.d)}" placeholder="What you will do" aria-label="Line ${i + 1}"><input id="${box}-a${i}" data-i="${i}" data-f="a" type="number" inputmode="decimal" step="any" min="0" value="${h(x.a)}" placeholder="Amount" aria-label="Amount ${i + 1}"><button type="button" data-a="unline" data-id="${i}" aria-label="Remove line ${i + 1}">&times;</button></div>`).join('');
const tot = () => { if (F?.items && $('itot')) $('itot').textContent = 'Total ' + money(total({ items: F.items, tax: $('f-tax').value }), $('f-cur').value) };
const drawItems = () => { itemRows(F.items, 'f-items'); tot() };

const openForm = (k, id, preset, vals) => {
  const [name, fields, def, help] = FORMS[k](), old = k == 'settings' || k == 'targets' ? S : ONDOC[k] ? D.clients[id] : k == 'templates' && id ? tpl(id) : D[k]?.[id];
  const v = { ...def, ...(old || {}), ...preset, ...vals };
  if (k == 'settings') { v.members = vals?.members ?? team().join(', '); const s = split(); team().forEach(m => v['split.' + m] ??= r2(s[m])); v.terms ??= TERMS }
  if (k == 'next' && !isD(v.next)) v.next = plus(2); if (k == 'invoices' && !v.no) v.no = v.autoNo = invNo(); if (k == 'lost' && !v.lostWhy) v.lostWhy = LOST[1];
  F = { k, id: id || null, preset: preset || {}, fields }; if (k == 'invoices') { F.items = (v.items || []).map(x => ({ ...x })); F.autoNo = v.autoNo }
  const mk = f => f.map(x => field(x, v[x[0]])).join(''), more = fields.filter(f => f[5]);
  $('fname').textContent = ['paste', 'settings', 'targets', 'lost', 'discovery'].includes(k) ? name[0].toUpperCase() + name.slice(1) : (old && k != 'next' ? 'Edit ' : k == 'next' ? 'Set ' : 'New ') + name;
  $('ferr').hidden = true; $('fhelp').hidden = !help; $('fhelp').textContent = help || '';
  $('fdel').hidden = !id || ['settings', 'targets'].includes(k) || !!ONDOC[k] || (k == 'templates' && !D.templates[id]); $('fdel').textContent = k == 'templates' && TPL[id] ? 'Reset' : 'Delete';
  $('fbody').innerHTML = mk(fields.filter(f => !f[5])) + (more.length ? `<details class="more" ${k == 'clients' && old || more.some(f => v[f[0]]) ? 'open' : ''}><summary>More details</summary><div class="gr">${mk(more)}</div></details>` : '');
  if (F.items) drawItems(); if (!$('form').open) $('form').showModal(); $('form').scrollTop = 0
};
const readForm = () => { const o = {}; for (const [k, , t = 'text'] of F.fields) { if (t == 'items') { o.items = F.items; continue } const e = $('f-' + k.replace(/\W/g, '_')); o[k] = t == 'number' ? (e.value === '' ? '' : num(e.value)) : e.value.trim() } return o };
const err = t => { $('ferr').textContent = t; $('ferr').hidden = false; $('form').scrollTop = 0 };
const cleanUrl = u => { u = String(u || '').trim(); return u ? 'https://' + u.replace(/^https?:\/\//i, '') : '' };

/* what must be true before each kind of record is saved */
const check = (k, id, v) => {
  const need = (c, t) => { if (!c) throw t };
  if (['clients', 'projects', 'services', 'templates'].includes(k)) need(v.name, 'Give it a name.'); if (k == 'clients' && v.phone && (!id || v.phone != D.clients[id]?.phone || v.cur != D.clients[id]?.cur)) need(digits(v.phone, v.cur), CODE);
  if (k == 'tasks' || k == 'meetings') need(v.title, 'Write what it is about.'); if (k == 'expenses') need(v.what, 'Say what it was for.'); if (k == 'templates') need(v.text, 'Write the message.');
  if ('amt' in v) need(v.amt > 0, 'Enter an amount above zero.'); if (['payments', 'retainers', 'meetings', 'invoices'].includes(k)) need(v.client, 'Choose a client.'); if (k == 'transfers') need(v.from != v.to, 'Choose two different people.');
  if (k == 'next') need(v.nextNote, 'Write the next step.'); for (const d of ['date', 'issued']) if (d in v) need(isD(v[d]), 'Pick a date.');
  if (k == 'retainers') { v.day = Math.max(1, Math.min(28, num(v.day) || 1)) } if (k == 'services') v.monthly = v.per == 'month';
  if (k == 'invoices') { need(v.no, 'Give it a number.'); v.items = v.items.filter(x => x.d || num(x.a)).map(x => ({ d: String(x.d).trim(), a: num(x.a) })); need(v.items.length && total(v) > 0, 'Add at least one line with an amount.'); need(!all('invoices').some(i => i.no == v.no && i.id != id), 'That number is already used.'); need(!id || cur(v.cur) == cur(D.invoices[id]?.cur) || !paysFor(id).length, 'This invoice has payments, so its currency cannot change.') }
  if (k == 'payments' && v.invoice) { const i = D.invoices[v.invoice] || {}; need(i.client == v.client, 'That invoice belongs to a different client.'); need(cur(i.cur) == cur(v.cur), 'That invoice is in ' + cur(i.cur) + '. Enter the payment in ' + cur(i.cur) + '.') }
  for (const [f, , t] of F.fields) if (t == 'url') v[f] = cleanUrl(v[f])
};
const submit = async () => {
  const { k, id, preset } = F, v = readForm(), auto = !id && k == 'invoices' && v.no && v.no == F.autoNo; if (submit.busy) return;
  if (auto && all('invoices').some(i => i.no == v.no)) v.no = invNo();   // someone used it while this form was open
  try { check(k, id, v) } catch (e) { if (typeof e != 'string') throw e; return err(e) }
  if (k == 'targets') { $('form').close(); if (await write('settings/main', 'set', { ...S, ...v })) say('Saved'); return }
  if (k == 'settings') {
    const mem = [...new Set(v.members.split(',').map(s => s.trim()).filter(Boolean))], sp = {}; if (!mem.length) return err('Add at least one partner.');
    const same = mem.length == team().length && mem.every(m => team().includes(m));
    if (same) { mem.forEach(m => sp[m] = num(v['split.' + m])); const t = Object.values(sp).reduce((a, b) => a + b, 0); if (Math.abs(t - 100) > .05) return err('Shares add up to ' + r2(t) + '%. They need to make 100%.') }
    $('form').close(); const o = { ...S, members: mem, split: sp };['agency', 'email', 'phone', 'address', 'site', 'taxid', 'upi', 'pay', 'terms'].forEach(f => o[f] = v[f]);
    if (await write('settings/main', 'set', o)) say(same ? 'Saved' : 'Saved. Shares are equal again, change them if needed'); return
  }
  if (k == 'paste') { const rows = v.lines.split('\n').map(l => { const [name, business = '', city = '', phone = ''] = l.split(/\t|,/).map(s => s.trim()); return { name, business, city, phone, problem: v.problem, owner: v.owner, source: v.source } }); return addLeads(rows, err) }
  const nid = id || uid();
  if (k == 'invoices' && v.no != D.invoices[id]?.no) {
    submit.busy = true; const no = await takeNo('invoices', v.no, nid, !auto); submit.busy = false;
    if (no === '') return err('That number is already used.'); if (!no) return; v.no = no
  }
  $('form').close();
  if (k == 'lost') { const no = v.lostWhy == LOST[0]; if (await setStage(id, 'Lost', { ...v, dnc: no, next: '', nextNote: '' })) say(no ? 'Marked. Nobody can message them from here' : 'Marked as lost'); return }
  if (ONDOC[k]) { if (await write('clients/' + id, 'update', v)) { say(k == 'next' ? 'Next step set' : 'Call notes saved'); if (k == 'discovery') log(id, 'Wrote call notes') } return }
  if (k == 'templates' && id) { if (await write('templates/' + id, 'set', v)) say('Saved for the whole team'); return }
  if (id) { const old = D[k][id] || {}, ch = {}; for (const f in v) if (JSON.stringify(v[f]) != JSON.stringify(old[f] ?? '')) ch[f] = v[f]; if (!Object.keys(ch).length) return; if (k == 'retainers' && ch.active == 'yes') ch.from = ym(); if (k == 'clients' && ch.stage) { const { stage, ...rest } = ch; if (Object.keys(rest).length) await write('clients/' + id, 'update', rest); return setStage(id, stage) } if (await write(k + '/' + id, 'update', ch)) say('Saved'); return }
  if (!await make(k, { ...preset, ...v }, nid)) return; say(auto && v.no != F.autoNo ? 'Saved as ' + v.no + ', because ' + F.autoNo + ' was just used' : 'Saved');
  if (k == 'payments') log(v.client, 'Paid ' + money(v.amt, v.cur), { kind: 'money' }); if (k == 'invoices') log(v.client, 'Invoice ' + v.no + ' made for ' + money(total(v), v.cur), { kind: 'money' });
  if (k == 'meetings') { log(v.client, v.title + ' set for ' + day(v.date) + ' at ' + v.time); const c = D.clients[v.client]; if (c && ['Lead', 'Contacted'].includes(c.stage)) setStage(v.client, 'Talking') }
  if (k == 'clients') openClient(nid)
};

/* adding many leads at once: from a pasted list, a CSV file, or a search. Same name in the same city is skipped. */
const leadKey = c => (c.name + '|' + (c.city || '')).toLowerCase().trim();
const addLeads = async (rows, fail) => {
  const seen = new Set(all('clients').map(leadKey)), out = []; let dup = 0;
  for (const r of rows) { if (!r.name) continue; const key = leadKey(r); if (seen.has(key)) { dup++; continue } seen.add(key); out.push({ business: '', city: '', phone: '', owner: '', value: '', ...r, stage: STAGES.includes(r.stage) ? r.stage : 'Lead', cur: cur(r.cur) }) }
  if (!out.length) return fail(dup ? 'All of these are already in your list.' : 'There is no name on any line.'); if (out.length > 300) return fail('That is ' + out.length + ' leads. Add up to 300 at a time.');
  if ($('form').open) $('form').close(); let n = 0; for (const r of out) { if (!await make('clients', r)) break; n++; if (n % 10 == 0) say('Adding ' + n + ' of ' + out.length) }
  say(many(n, 'lead') + ' added' + (dup ? ', ' + dup + ' already there' : '')); return n
};
const parseCsv = t => { const rows = [[]]; let c = '', q = false; for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x == '"') { if (t[i + 1] == '"') { c += '"'; i++ } else q = false } else c += x } else if (x == '"') q = true; else if (x == ',') { rows.at(-1).push(c); c = '' } else if (x == '\n') { rows.at(-1).push(c.replace(/\r$/, '')); c = ''; rows.push([]) } else c += x } rows.at(-1).push(c.replace(/\r$/, '')); return rows.filter(r => r.some(Boolean)) };
/* our own export, in order. Importing it brings every column back. */
const CSV = ['name', 'business', 'area', 'city', 'stage', 'owner', 'value', 'cur', 'problem', 'rating', 'reviews', 'contact', 'phone', 'email', 'link', 'source', 'next', 'nextNote', 'needs', 'found', 'opener', 'pitch', 'upsell', 'check', 'maps', 'dnc'];
const HEADS = { name: /^(name|business|store|company|shop)$/, business: /^(trade|category|type|what they do|industry)$/, city: /^city$/, area: /^(area|address|location)$/, phone: /^(phone|mobile|whatsapp|number)/, email: /e-?mail/, contact: /^(contact|owner name|person)/, link: /^(site|website|url|site found)$/, maps: /maps/, rating: /^rating/, reviews: /^reviews?/, found: /^what i found|^notes?$/, opener: /^opening/, problem: /^(problem|web presence)/, pitch: /^pitch/, upsell: /^then offer/ };
const importCsv = async file => {
  const rows = parseCsv((await file.text()).replace(/^\ufeff/, '')), hi = rows.findIndex(r => r.some(c => HEADS.name.test(c.trim().toLowerCase())) && r.filter(Boolean).length > 1); if (hi < 0) return say('That file needs a header row with a Name column');
  const map = {}, heads = rows[hi].map(c => c.trim().toLowerCase()); heads.forEach((t, i) => { const own = CSV.find(f => f.toLowerCase() == t); if (own && map[own] == null && (own != 'business' || heads.includes('name'))) { map[own] = i; return } for (const f in HEADS) if (map[f] == null && HEADS[f].test(t)) { map[f] = i; break } });
  addLeads(rows.slice(hi + 1).map(r => { const o = { source: 'Imported from ' + file.name }; for (const f in map) { const x = String(r[map[f]] || '').trim().replace(/^'(?=[=+@-])/, ''); if (x || f != 'source') o[f] = x } if (o.link) o.link = /\./.test(o.link) ? cleanUrl(o.link) : ''; if (o.maps) o.maps = /^https:/.test(o.maps) ? o.maps : '';['rating', 'reviews', 'value'].forEach(f => o[f] && (o[f] = num(o[f].replace(/,/g, '')))); if (o.problem && !(o.problem in PROBLEMS)) o.problem = ''; if (o.owner && !team().includes(o.owner)) o.owner = ''; if (!isD(o.next)) delete o.next; o.dnc = o.dnc == 'true'; if (o.dnc) o.stage = 'Lost'; return o }), say)
};
