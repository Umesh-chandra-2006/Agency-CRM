const test = require('node:test'), assert = require('node:assert/strict'), { app, memory } = require('./harness');

test('two open tabs keep each other’s work', async () => {
  const m = memory(), a = app(m), b = app(m); a.run('db = browserStore()'); b.run('db = browserStore()');
  await a.run(`write('clients/one', 'set', { name: 'one' })`); await b.run(`write('clients/two', 'set', { name: 'two' })`);
  assert.deepEqual(Object.keys(JSON.parse(m.data['agency-data']).clients), ['one', 'two']);
  a.fire('storage', { key: 'agency-data' }); assert.equal((await a.run(`db.doc('clients/two').get()`)).exists, true);
});
test('full storage is reported and changes nothing', async () => {
  const a = app(memory({}, true)); a.run('db = browserStore()');
  assert.equal(await a.run(`write('clients/one', 'set', { name: 'one' })`), false);
  assert.match(a.els.toast.firstElementChild.textContent, /storage is full/); assert.equal((await a.run(`db.doc('clients/one').get()`)).exists, false);
});
test('unreadable stored data is never overwritten', async () => {
  const m = memory({ 'agency-data': '{broken' }), a = app(m); a.run('db = browserStore()');
  assert.equal(await a.run(`write('clients/one', 'set', { name: 'one' })`), false); assert.equal(m.data['agency-data'], '{broken');
});

const yes = `var stop = '', D0 = { set: async () => {}, update: async () => {}, delete: async () => {}, get: async () => ({ exists: false }), acquire: async () => ({ acquired: true }) };
  db = { doc: p => stop && p.startsWith(stop) ? { set: async () => { throw { code: 'quota_exceeded' } }, update: async () => { throw { code: 'quota_exceeded' } } } : D0 };
  D.clients = { c: { name: 'C', stage: 'Proposal' } }; D.proposals = { p: { no: 'P1', client: 'c', title: 'T', items: [{ a: 100 }], status: 'Sent', cur: 'INR', monthly: 10 } };
  yid = 'p'; ['proj', 'tasks', 'inv', 'plan'].forEach(k => $('y-' + k).checked = true);`;
for (const part of ['projects', 'tasks', 'invoices', 'retainers', 'clients', 'proposals']) test(`a yes that fails at ${part} says so and can be finished without copies`, async () => {
  const a = app(); a.run(yes); a.run(`stop = '${part}'`); await a.run('doYes()');
  assert.match(a.els.toast.firstElementChild.textContent, /^Not finished/); assert.equal(a.run('D.proposals.p.status'), 'Sent');
  a.run(`stop = ''`); await a.run('doYes()');
  assert.equal(a.run('D.proposals.p.status'), 'Accepted'); assert.match(a.els.toast.firstElementChild.textContent, /^Won/);
  assert.deepEqual(a.json(`['projects', 'invoices', 'retainers', 'tasks'].map(k => all(k).length)`), [1, 1, 1, a.run('yesTasks(D.proposals.p).length')]);
  assert.ok(a.json(`all('tasks')`).every(t => t.project == 'p-project'));
});
