const test = require('node:test'), assert = require('node:assert/strict'), { app } = require('./harness');
const setup = `db = browserStore(); D.clients = { c: { name: 'C', stage: 'Contacted', sent: 1, phone: '9999999999' } }; mid = 'c'; $('mt').value = 'follow';`;

test('the message dialog stops at the follow-up limit', async () => {
  const a = app(); a.run(setup); await a.run(`db.doc('clients/c').set(D.clients.c)`);
  await a.run('msgSent()'); assert.equal(a.run('D.clients.c.sent'), 2);
  await a.run('msgSent()'); assert.equal(a.run('D.clients.c.sent'), 2);
  a.run('msgActs()'); assert.doesNotMatch(a.els.macts.innerHTML, /wa\.me/); assert.match(a.els.macts.innerHTML, /They replied/);
  a.run(`D.clients.c.stage = 'Talking'; msgActs()`); assert.match(a.els.macts.innerHTML, /wa\.me/);
});
test('moving someone back to Lead does not put them in the queue again', () => {
  const a = app(); a.run(setup + `D.clients.c.stage = 'Lead'; D.clients.c.sent = 2`); assert.equal(a.run('queue().length'), 0);
});
test('a country is assumed only when it is safe', () => {
  const a = app(), d = (p, c) => a.run(`digits(${JSON.stringify(p)}, ${JSON.stringify(c)})`);
  assert.equal(d('98765 43210'), '919876543210'); assert.equal(d('040 2345 6789'), '914023456789'); assert.equal(d('+1 415 555 0123'), '14155550123'); assert.equal(d('00971501234567'), '971501234567'); assert.equal(d('919876543210'), '919876543210');
  assert.equal(d('415 555 0123'), ''); assert.equal(d('917 555 0123', 'USD'), ''); assert.equal(d('2345678'), '');
});
test('exported clients come back whole', async () => {
  const a = app(); a.run(`S = { members: ['A'] }; var got; const sample = { name: 'Shop, "One"', business: 'Curtains', area: 'X', city: 'Hyd', stage: 'Talking', owner: 'A', value: 500, cur: 'USD', problem: 'Hacked', rating: 4.5, reviews: 20, contact: 'P', phone: '+14155550123', email: 'a@b.c', link: 'https://x.in', source: 'Friend', next: '2027-01-02', nextNote: 'Call', needs: 'Site', found: 'F', opener: 'O', pitch: 'Pi', upsell: 'U', check: 'Ck', maps: 'https://maps.x' };
    db = { doc: () => ({ set: async v => got = v }) }; const q = s => '"' + String(s ?? '').replace(/"/g, '""') + '"', sheetOf = r => ({ name: 'f.csv', text: async () => [CSV, CSV.map(k => r[k])].map(x => x.map(q).join(',')).join('\\r\\n') })`);
  const wait = () => new Promise(r => setTimeout(r, 30));
  await a.run('importCsv(sheetOf(sample))'); await wait(); const got = a.json('got'), want = a.json('sample'); for (const k in want) assert.equal(got[k], want[k], k);
  a.run(`D.clients = {}`); await a.run(`importCsv(sheetOf({ ...sample, name: 'No', dnc: true }))`); await wait(); assert.equal(a.run('got.dnc'), true); assert.equal(a.run('got.stage'), 'Lost');
  a.run(`D.clients = {}`); await a.run(`importCsv({ name: 'g.csv', text: async () => 'Business,Category,City\\nAcme,Tiles,Pune' })`); await wait(); assert.deepEqual(a.json('[got.name, got.business, got.stage]'), ['Acme', 'Tiles', 'Lead']);
});
