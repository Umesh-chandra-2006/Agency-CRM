const test = require('node:test'), assert = require('node:assert/strict'), { app } = require('./harness');
const usd = `D.clients = { c: { name: 'C' }, d: { name: 'D' } }; D.invoices = { i: { no: 'A', client: 'c', cur: 'USD', items: [{ a: 1000 }] } };`;
const refuses = (a, s, why) => assert.throws(() => a.run(s), e => why.test(e));

test('a payment in another currency does not pay off an invoice', () => {
  const a = app(); a.run(usd + `D.payments = { p: { invoice: 'i', client: 'c', amt: 1000, cur: 'INR' } }`);
  assert.equal(a.run(`left({ ...D.invoices.i, id: 'i' })`), 1000);
  a.run(`D.payments.p.cur = 'USD'`); assert.equal(a.run(`istat({ ...D.invoices.i, id: 'i' })`), 'Paid');
});
test('the payment form refuses the wrong currency or client', () => {
  const a = app(); a.run(usd + `F = { fields: [] }`); const pay = o => `check('payments', null, ${JSON.stringify({ client: 'c', amt: 5, cur: 'USD', date: '2026-01-01', invoice: 'i', ...o })})`;
  a.run(pay({})); a.run(pay({ invoice: '', cur: 'INR' }));
  refuses(a, pay({ cur: 'INR' }), /is in USD/); refuses(a, pay({ client: 'd' }), /different client/);
});
test('an invoice with payments keeps its currency', () => {
  const a = app(); a.run(usd + `F = { fields: [] }; D.payments = { p: { invoice: 'i', amt: 1, cur: 'USD' } }`);
  const edit = c => `check('invoices', 'i', { no: 'A', client: 'c', cur: '${c}', issued: '2026-01-01', items: [{ d: 'x', a: 1000 }] })`;
  a.run(edit('USD')); refuses(a, edit('INR'), /currency cannot change/);
});
test('the payment form offers invoices', () => {
  const a = app(); a.run(usd); assert.deepEqual(a.json(`FORMS.payments()[1][0].slice(0, 1).concat(invoicePick().map(x => x[0]))`), ['invoice', '', 'i']);
});
test('money held by a former partner stays visible and can be settled', () => {
  const a = app(); a.run(`S = { members: ['New', 'B'] }; D.payments = { p: { amt: 1000, to: 'Old' } }`);
  assert.deepEqual(a.json(`shareOut('INR').rows`), [{ who: 'New', share: 500, has: 0 }, { who: 'B', share: 500, has: 0 }, { who: 'Old', share: 0, has: 1000, gone: true }]);
  assert.match(a.run('moneyView()'), /not a partner now/); assert.ok(a.json('holders()').some(x => x[0] == 'Old'));
  a.run(`D.transfers = { t: { from: 'Old', to: 'New', amt: 1000 } }`); assert.equal(a.json(`shareOut('INR').rows`).length, 2);
});
test('tax is not profit, and handing it over is not a cost', () => {
  const a = app(); a.run(`S = { members: ['A', 'B'] }; D.invoices = { i: { items: [{ a: 1000 }], tax: 18 } }; D.payments = { p: { invoice: 'i', amt: 1180, to: 'A' } }`);
  let o = a.json(`shareOut('INR')`); assert.equal(o.net, 1000); assert.equal(o.tax, 180);
  a.run(`D.expenses = { e: { amt: 180, who: 'A', kind: 'tax' }, f: { amt: 100, who: 'B' } }`);
  o = a.json(`shareOut('INR')`); assert.equal(o.net, 900); assert.equal(o.tax, 0);
  assert.equal(o.rows.reduce((s, r) => s + r.share - r.has, 0), 0);
});
