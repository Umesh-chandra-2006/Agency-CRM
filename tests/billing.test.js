const test = require('node:test'), assert = require('node:assert/strict'), { app } = require('./harness');

/* one database shared by several people, slow enough for their saves to overlap, with leases like the real one */
const shared = () => {
  const data = {}, lease = {}, nap = () => new Promise(r => setTimeout(r, 1 + Math.random() * 4));
  const doc = p => ({
    async get() { await nap(); const v = data[p]; return { exists: !!v, data: () => v } },
    async set(v) { await nap(); data[p] = JSON.parse(JSON.stringify(v)) }, async update(v) { await nap(); data[p] = { ...data[p], ...v } }, async delete() { await nap(); delete data[p] },
    async acquire({ holder, ttlMs }) { await nap(); const l = lease[p]; if (l && l.holder != holder && l.until > Date.now()) return { acquired: false }; lease[p] = { holder, until: Date.now() + Math.min(ttlMs, 300) }; return { acquired: true } }
  });
  return { data, doc, invoices: () => Object.entries(data).filter(([k]) => k.startsWith('invoices/')).map(([, v]) => v) };
};
const partner = db => { const a = app(); a.run('var useDb = d => db = d; useDb')(db); a.run(`D.clients = { c: { name: 'C' } }`); return a };
const on = (a, day) => a.run(`{ const Real = Date, t = new Real(${JSON.stringify(day + 'T10:00:00')}).getTime(); Date = class extends Real { constructor(...x) { x.length ? super(...x) : super(t) } static now() { return t } } }`);
const owed = (a, r) => a.json(`owedMonths(${JSON.stringify({ active: 'yes', day: 1, ...r })})`);

test('partners saving at the same moment get different numbers', async () => {
  const db = shared(), ps = [partner(db), partner(db), partner(db)];
  const got = await Promise.all(ps.map((a, i) => a.run(`takeNo('invoices', invNo(), 'inv${i}').then(async no => { await make('invoices', { no, client: 'c' }, 'inv${i}'); return no })`)));
  assert.equal(new Set(got).size, 3); assert.deepEqual(got.map(n => +n.slice(-3)).sort(), [1, 2, 3]);
});
test('a typed number that is taken is refused, and a freed one can be used again', async () => {
  const db = shared(), a = partner(db), b = partner(db);
  assert.equal(await a.run(`takeNo('invoices', 'X/7', 'one', true)`), 'X/7'); await a.run(`make('invoices', { no: 'X/7' }, 'one')`);
  assert.equal(await b.run(`takeNo('invoices', 'X/7', 'two', true)`), ''); assert.equal(await a.run(`takeNo('invoices', 'X/7', 'one', true)`), 'X/7');
  await a.run(`write('invoices/one', 'update', { no: 'X/8' })`); assert.equal(await b.run(`takeNo('invoices', 'X/7', 'two', true)`), 'X/7');
});
test('two people accepting proposals at once get two invoice numbers', async () => {
  const db = shared(), ps = ['p', 'q'].map(id => { const a = partner(db); a.run(`D.clients.c.stage = 'Proposal'; D.proposals = { ${id}: { no: 'P', client: 'c', title: 'T', items: [{ a: 100 }], status: 'Sent', cur: 'INR' } }; yid = '${id}'; $('y-inv').checked = true`); return a });
  await Promise.all(ps.map(a => a.run('doYes()'))); const nos = db.invoices().map(i => i.no); assert.equal(nos.length, 2); assert.equal(new Set(nos).size, 2);
});
test('every missed month is owed, oldest first', () => {
  const a = app(); on(a, '2027-02-10');
  assert.deepEqual(owed(a, { last: '2026-10' }), ['2026-11', '2026-12', '2027-01', '2027-02']);
  assert.deepEqual(owed(a, { last: '2026-12', day: 15 }), ['2027-01']); assert.deepEqual(owed(a, { last: '2027-02' }), []);
});
test('months before the plan, or while it was paused, are not owed', () => {
  const a = app(); on(a, '2027-02-10'); const created = new Date('2027-01-05T10:00:00').getTime();
  assert.deepEqual(owed(a, { start: '2026-06-01', created }), ['2027-01', '2027-02']); assert.deepEqual(owed(a, { start: '2027-02-20', created }), []);
  assert.deepEqual(owed(a, { last: '2026-10', from: '2027-02' }), ['2027-02']); assert.deepEqual(owed(a, { last: '2026-10', active: 'no' }), []);
});
test('a late month stays on Today and is billed once, whoever presses', async () => {
  const db = shared(), ps = [partner(db), partner(db)], plan = { client: 'c', what: 'Care', amt: 4000, day: 1, active: 'yes', last: '2026-10', cur: 'INR' };
  db.data['retainers/r'] = plan; ps.forEach(a => { on(a, '2026-12-10'); a.run(`D.retainers = { r: ${JSON.stringify(plan)} }`) });
  assert.match(ps[0].run('dueRows().map(r => r[1]).join()'), /Bill November 2026.*2 months to bill/);
  await ps[0].run(`billPlan('r')`); await ps[1].run(`billPlan('r')`); assert.equal(db.invoices().length, 1); assert.equal(db.invoices()[0].items[0].d, 'Care, November 2026');
  await ps[0].run(`billPlan('r')`); assert.equal(db.invoices().length, 2); assert.equal(ps[0].json(`owedMonths(D.retainers.r)`).length, 0); assert.equal(new Set(db.invoices().map(i => i.no)).size, 2);
});
