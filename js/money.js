/* Invoices, payments, expenses, monthly plans, the partner split, and both PDFs. The split and the ledger work the same as in Agency desk. */
let iid = null;
const openInv = id => { iid = id; bill(); if (iid && !$('inv').open) $('inv').showModal() };
const upiUrl = (amt, note) => S.upi ? 'upi://pay?pa=' + encodeURIComponent(S.upi) + '&pn=' + encodeURIComponent(S.agency || team()[0] || '') + '&am=' + num(amt).toFixed(2) + '&cu=INR&tn=' + encodeURIComponent(note) : '';
const load = (u, ok) => ok() ? Promise.resolve() : new Promise((y, n) => { const s = document.createElement('script'); s.src = u; s.onload = y; s.onerror = n; document.head.append(s) });
const qrOf = async url => { await load('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js', () => window.qrcode); const q = qrcode(0, 'M'); q.addData(url); q.make(); return q };
const bill = () => {
  const i = { ...D.invoices[iid], id: iid }; if (!i.no) { if ($('inv').open) $('inv').close(); iid = null; return } const s = istat(i), pd = paid(iid), pays = paysFor(iid), lf = left(i) > 0, b = [], B = (a, l, g) => b.push(`<button data-a="${a}" data-id="${h(iid)}" class="${g ? 'go grow' : 'lk'}">${l}</button>`), qr = lf && S.upi && cur(i.cur) == 'INR';
  $('iname').textContent = i.no; if (lf) { B('pay', 'Record payment', 1); B('remind', 'Remind') } if (dl) B('pdf', 'PDF'); $('iacts').innerHTML = b.join(''); $('iacts').hidden = !b.length;
  $('ibody').innerHTML = `<p class="ttl">${money(lf ? left(i) : total(i), i.cur)}${lf ? ' left' : ''}</p><p><b>${h(cn(i.client))}</b>, ${lf ? s == 'Overdue' ? `<span class="late">${due(i.due)}</span>` : 'due ' + h(day(i.due)) : 'fully paid'}</p><div class="bar c4" style="margin:14px 0 4px;--w:${total(i) ? Math.min(100, pd / total(i) * 100) : 0}%"><i></i></div><small>${money(pd, i.cur)} received of ${money(total(i), i.cur)}</small>
  <table style="margin-top:14px">${(i.items || []).map(x => `<tr><td>${h(x.d || 'Services')}</td><td>${money(x.a, i.cur)}</td></tr>`).join('')}${num(i.tax) ? `<tr><td class="dim">Tax ${num(i.tax)}%</td><td>${money(r2(total(i) - sub(i)), i.cur)}</td></tr>` : ''}<tr><td><b>Total</b></td><td><b>${money(total(i), i.cur)}</b></td></tr></table>${qr ? '<div class="sec"><div class="sh"><h2>Scan to pay with any UPI app</h2></div><div id="iqr"></div></div>' : ''}
  ${pays.length ? sec('Payments', '', `<table>${pays.map(p => `<tr><td><button data-a="flow" data-k="payments" data-id="${h(p.id)}">${h(day(p.date) + ', ' + p.how + ' to ' + p.to)}</button></td><td>${money(p.amt, p.cur)}</td></tr>`).join('')}</table>`) : ''}`;
  if (qr) { const at = iid; qrOf(upiUrl(left(i), i.no)).then(q => { if (iid == at && $('iqr')) { const n = q.getModuleCount(); let p = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) p += `M${x} ${y}h1v1h-1z`; $('iqr').innerHTML = `<svg class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="UPI QR code"><path fill="#15172f" d="${p}"/></svg><p class="dim">${h(S.upi)}</p>` } }).catch(() => { if ($('iqr')) $('iqr').innerHTML = `<p class="none">Pay to ${h(S.upi)}</p>` }) }
};

/* monthly plans */
const ym = () => today().slice(0, 7), nextMonth = m => { const [y, n] = m.split('-').map(Number); return iso(new Date(y, n, 1)).slice(0, 7) }, monthName = m => dt(m + '-01').toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
const billDay = (r, m) => m + '-' + String(Math.max(1, Math.min(28, num(r.day) || 1))).padStart(2, '0');
/* Every month that should have been billed by now and was not, oldest first. Months before the plan was added, or while it was paused, do not count. */
const owedMonths = r => {
  if (r.active != 'yes' || isD(r.start) && r.start > today()) return [];
  const from = [r.last ? nextMonth(r.last) : '', isD(r.start) ? r.start.slice(0, 7) : '', !r.last && r.created ? dayOf(r.created).slice(0, 7) : '', r.from || ''].sort().at(-1) || ym(), out = [];
  for (let m = from; m <= ym() && out.length < 60; m = nextMonth(m)) if (billDay(r, m) <= today()) out.push(m); return out
};
const planLi = r => { const o = owedMonths(r); return `<li class="ln"><button data-a="flow" data-k="retainers" data-id="${h(r.id)}"><span class="m"><strong>${h(cn(r.client))}</strong><small>${h(r.what)}, ${r.active == 'yes' ? 'billed on day ' + num(r.day) : 'not running yet'}${o.length > 1 ? `. <span class="late">${o.length} months to bill</span>` : ''}</small></span><span class="e"><b>${money(r.amt, r.cur)}</b><br><small>a month</small></span></button>${o.length ? `<button class="lk" data-a="planbill" data-id="${h(r.id)}">Bill ${monthName(o[0]).split(' ')[0]}</button>` : ''}</li>` };
/* Bills the oldest month owed. The invoice id comes from the plan and the month, so a month is never billed twice. */
const billPlan = async id => {
  const r = D.retainers[id], m = r && owedMonths(r)[0]; if (!m || billPlan.busy) return; billPlan.busy = true;
  try {
    const n = id + '-' + m; let there; try { there = (await db.doc('invoices/' + n).get()).exists } catch (e) { return bad(e) }
    if (!there) { const no = await takeNo('invoices', invNo(), n); if (!no || !await make('invoices', { no, client: r.client, cur: cur(r.cur), project: '', issued: today(), due: plus(5), items: [{ d: r.what + ', ' + monthName(m), a: num(r.amt) }], tax: S.tax || 0, terms: '' }, n)) return; log(r.client, no + ' made for ' + monthName(m), { kind: 'money' }) }
    if (!await write('retainers/' + id, 'update', { last: m })) return;
    const more = owedMonths(D.retainers[id]).length; openInv(n); say((there ? monthName(m) + ' was already billed' : 'Invoice made for ' + monthName(m)) + (more ? '. ' + many(more, 'more month') + ' to bill' : ''))
  } finally { billPlan.busy = false }
};
const inMonth = (c, m) => all(c).filter(x => String(x.date).slice(0, 7) == m);

/* Who is owed what in one currency. Tax collected on invoices is kept out of the profit until it is handed over. */
const shareOut = c => {
  const sp = split(), hold = {}, by = k => all(k).filter(x => cur(x.cur) == c), move = (who, n) => { who ||= 'Not set'; hold[who] = (hold[who] || 0) + n };
  let net = 0, tax = 0;
  by('payments').forEach(p => { const amt = num(p.amt), t = num(D.invoices[p.invoice]?.tax), part = r2(amt * t / (100 + t)); net += amt - part; tax += part; move(p.to, amt) });
  by('expenses').forEach(e => { if (e.kind == 'tax') tax -= num(e.amt); else net -= num(e.amt); move(e.who, -num(e.amt)) });
  by('transfers').forEach(t => { move(t.from, -num(t.amt)); move(t.to, num(t.amt)) });
  if (tax < 0) { net += tax; tax = 0 }   // more tax paid than collected is a cost
  const has = m => Math.round(hold[m] || 0), gone = Object.keys(hold).filter(m => m != SHARED && !team().includes(m) && has(m));
  return { net: r2(net), tax: r2(tax), shared: r2(hold[SHARED] || 0), rows: [...team().map(m => ({ who: m, share: Math.round(net * sp[m] / 100), has: has(m) })), ...gone.map(m => ({ who: m, share: 0, has: has(m), gone: true }))] }
};

const moneyView = () => {
  const ord = ['Overdue', 'Part paid', 'Unpaid', 'Paid'], bills = all('invoices').sort((a, b) => ord.indexOf(istat(a)) - ord.indexOf(istat(b)) || num(b.created) - num(a.created)), plans = all('retainers').sort((a, b) => (b.active == 'yes') - (a.active == 'yes'));
  const flow = [...all('payments').map(x => ['payments', x, cn(x.client), 'to ' + x.to, 1]), ...all('expenses').map(x => ['expenses', x, x.what, 'paid by ' + x.who, -1]), ...all('transfers').map(x => ['transfers', x, x.from + ' to ' + x.to, 'between partners', 0])].sort((a, b) => a[1].date < b[1].date ? 1 : a[1].date > b[1].date ? -1 : num(b[1].created) - num(a[1].created));
  const cs = [...new Set(flow.map(f => cur(f[1].cur)))].sort((a, b) => (b == 'INR') - (a == 'INR')), sg = (n, c) => Math.abs(n) < 1 ? 'Settled' : n > 0 ? 'gets ' + money(n, c) : `<span class="late">owes ${money(-n, c)}</span>`;
  const shares = cs.map(c => {
    const o = shareOut(c), extra = (t, n) => Math.abs(n) >= 1 ? `<tr><td>${t}</td><td></td><td>${money(Math.round(n), c)}</td><td></td></tr>` : '';
    return `<table><tr><th>Profit ${money(o.net, c)}</th><th>Share</th><th>Has now</th><th></th></tr>${o.rows.map(r => `<tr><td><b>${h(r.who)}</b>${r.gone ? '<br><small>not a partner now</small>' : ''}</td><td>${money(r.share, c)}</td><td>${money(r.has, c)}</td><td><b>${sg(r.share - r.has, c)}</b></td></tr>`).join('')}${extra(SHARED, o.shared)}${extra('Tax to hand over, not profit', o.tax)}</table>`
  }).join('');
  const mc = cs[0] || 'INR', ms = [...Array(6)].map((_, i) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - i); const k = iso(d).slice(0, 7), s = c => inMonth(c, k).filter(x => cur(x.cur) == mc).reduce((t, x) => t + num(x.amt), 0); return [d.toLocaleDateString('en-GB', { month: 'short' }).slice(0, 3), s('payments'), s('expenses')] }).filter(m => m[1] || m[2]), mx = Math.max(1, ...ms.flatMap(m => [m[1], m[2]]));
  const cl = sumBy(collect(), left), mrr = sumBy(plans.filter(r => r.active == 'yes'), r => r.amt), pin = sumBy(inMonth('payments', ym()), x => x.amt), pout = sumBy(inMonth('expenses', ym()), x => x.amt), tg = num(S.target), got = num(pin.INR);
  return `<div class="top"><h1>${Object.keys(cl).length ? sums(cl) + ' to collect.' : 'Nobody owes you anything.'}</h1><div class="fx">${lk('invoices', 'Write an invoice').replace('class="lk"', 'class="go"')}${lk('payments', 'Add a payment')}${lk('expenses', 'Add an expense')}</div></div>
  <div class="fig"><p><b>${sums(pin)}</b><span>in this month</span></p><p><b>${sums(pout)}</b><span>out this month</span></p><p><b>${sums(mrr)}</b><span>from monthly plans</span></p>${tg ? `<p><b>${Math.round(got / tg * 100)}%</b><span>of the ${money(tg)} target</span></p>` : ''}</div>${tg ? `<div class="bar c4" style="--w:${Math.min(100, got / tg * 100)}%"><i></i></div>` : `<button class="lk" data-a="form" data-k="targets" data-id="main">Set a monthly target</button>`}
  <div class="two" style="margin-top:30px"><div>${sec('Invoices', '', bills.length ? `<ul>${bills.map(invLi).join('')}</ul>` : '<p class="none">When a proposal gets a yes, its advance invoice appears here by itself.</p>')}${sec('Monthly plans', lk('retainers', 'Add one'), plans.length ? `<ul>${plans.map(planLi).join('')}</ul>` : '<p class="none">Care plans are what keep the agency steady. Add one and you get a reminder to bill it every month.</p>')}</div>
  <div>${sec('Who gets what', lk('settings', 'Change split', 'data-id="main"'), shares ? shares + lk('transfers', 'Record a transfer') : `<p class="none">Add a payment or an expense and this works out what each partner is owed. The split is ${team().map(m => h(m) + ' ' + r2(split()[m]) + '%').join(', ') || 'not set'}.</p>`)}${ms.length ? sec('By month, ' + mc, '', ms.map(m => `<div class="mo"><span>${m[0]}</span><p style="--w:${m[1] / mx * 60}%"><i></i>${money(m[1], mc)} in</p>${m[2] ? `<p class="o" style="--w:${m[2] / mx * 60}%"><i></i>${money(m[2], mc)} out</p>` : ''}</div>`).join('')) : ''}
  ${sec('In and out', '', flow.length ? `<table>${flow.slice(0, 80).map(([k, x, t, s, g]) => `<tr><td><button data-a="flow" data-k="${k}" data-id="${h(x.id)}"><b>${h(t)}</b><br><small>${h(day(x.date) + ', ' + s)}</small></button></td><td>${g > 0 ? '+' : g < 0 ? '\u2212' : ''}${money(x.amt, x.cur)}</td></tr>`).join('')}</table>` : '<p class="none">Nothing recorded yet.</p>')}</div></div>`
};

/* PDFs */
const save = async (filename, data) => { try { await dl.save({ filename, data }); say('Saved ' + filename) } catch { say('Download cancelled') } };
const pdfPage = async () => {
  say('Making the PDF'); try { await load('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js', () => window.jspdf) } catch { say('Could not load the PDF maker, try again'); return null }
  const p = new jspdf.jsPDF({ unit: 'pt', format: 'a4' }), o = { p, y: 64, L: 48, R: 547 }, plain = s => String(s ?? '').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u2212/g, '-').replace(/₹\s?/g, 'INR ');
  o.tx = (s, x, a = {}) => { p.setFont('helvetica', a.b ? 'bold' : 'normal'); p.setFontSize(a.s || 10.5); p.setTextColor(...(a.c || [21, 23, 47])); const ls = p.splitTextToSize(plain(s), a.w || 240); p.text(ls, x, a.y ?? o.y, { align: a.a || 'left', lineHeightFactor: 1.35 }); return ls.length * (a.s || 10.5) * 1.35 };
  o.page = n => { if (o.y + n > 790) { p.addPage(); o.y = 64 } }; o.head = t => { o.page(60); o.y += 12; o.y += o.tx(t, o.L, { b: 1, s: 13 }) + 3 }; o.list = t => lines(t).forEach(x => { o.page(34); p.setFillColor(255, 95, 74); p.rect(o.L, o.y - 6, 4, 4, 'F'); o.y += o.tx(x, o.L + 14, { w: 480 }) + 2 });
  o.rows = (rows, m) => rows.forEach(([a, b, bold]) => { o.page(30); o.tx(b, o.R, { a: 'right', b: bold }); o.y += o.tx(a, o.L, { w: 370, b: bold }); p.setDrawColor(220, 221, 233); p.setLineWidth(.75); p.line(o.L, o.y - 4, o.R, o.y - 4); o.y += 11 }); return o
};
const amount = c => n => cur(c) + ' ' + num(n).toLocaleString(cur(c) == 'INR' ? 'en-IN' : 'en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const invPdf = async id => {
  const i = { ...D.invoices[id], id }, c = D.clients[i.client] || {}, o = await pdfPage(); if (!o) return; const { p, tx, L, R } = o, m = amount(i.cur);
  p.setFillColor(255, 95, 74); p.rect(0, 0, 595, 92, 'F'); o.y = 58; tx('Invoice', L, { b: 1, s: 28 }); tx(i.no, R, { a: 'right', b: 1, s: 13 }); o.y = 132;
  const col = (x, t, a) => { let q = o.y; q += tx(t, x, { y: q, c: [90, 93, 122] }); a.filter(Boolean).forEach((s, n) => q += tx(s, x, { y: q, b: !n })); return q };
  o.y = Math.max(col(L, 'From', [S.agency || team().join(', '), S.address, S.email, S.phone, S.taxid && 'Tax no. ' + S.taxid]), col(310, 'To', [c.name, c.contact, join([c.area, c.city]), c.email, c.phone])) + 14; tx('Date: ' + longDay(i.issued), L); if (isD(i.due)) tx('Pay by: ' + longDay(i.due), 310); o.y += 34;
  o.rows((i.items || []).map(x => [x.d || 'Services', m(x.a)])); o.y += 6; const pd = paid(id); o.rows([...(num(i.tax) ? [['Subtotal', m(sub(i))], ['Tax ' + num(i.tax) + '%', m(total(i) - sub(i))]] : []), ['Total', m(total(i)), 1], ...(pd ? [['Received', m(pd)], ['Balance due', m(Math.max(0, left(i))), 1]] : [])]);
  if (S.upi && cur(i.cur) == 'INR' && left(i) > 0) try { const q = await qrOf(upiUrl(left(i), i.no)), n = q.getModuleCount(), z = 104 / n; o.page(150); o.head('Scan to pay with any UPI app'); p.setFillColor(21, 23, 47); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) p.rect(L + x * z, o.y + y * z, z + .15, z + .15, 'F'); o.y += 122; o.y += tx(S.upi, L) } catch { }
  if (S.pay) { o.head('How to pay'); o.y += tx(S.pay, L, { w: 480 }) } if (i.terms) { o.head('Note'); o.y += tx(i.terms, L, { w: 480 }) } save(String(i.no).replace(/[^\w-]/g, '-') + '.pdf', p.output('blob'))
};
const propPdf = async v => {
  const c = D.clients[v.client] || {}, o = await pdfPage(); if (!o) return; const { p, tx, L, R } = o, m = amount(v.cur), f = facts(v);
  p.setFont('helvetica', 'bold'); p.setFontSize(27); const tl = p.splitTextToSize(v.title || 'Proposal', 480).length; p.setFillColor(255, 95, 74); p.rect(0, 0, 595, 100 + tl * 36, 'F'); o.y = 66; o.y += tx(v.title || 'Proposal', L, { b: 1, s: 27, w: 480 }) - 8; tx('For ' + join([c.name, c.contact]), L, { s: 13, w: 480 }); o.y = 132 + tl * 36;
  o.y += tx(join([S.agency || team().join(', '), v.no, longDay(v.date)]), L, { w: 480, c: [90, 93, 122] }) + 6; if (v.intro) o.y += tx(v.intro, L, { w: 490, s: 11.5 }) + 4; if (lines(v.scope).length) { o.head('What we will build'); o.list(v.scope) } if (lines(v.out).length) { o.head('Not included'); o.list(v.out) }
  o.head('Price'); o.y += 4; o.rows([...v.items.filter(x => x.d || num(x.a)).map(x => [x.d || 'Work', m(x.a)]), ...(f.d ? [['Discount ' + num(v.disc) + '%', '-' + m(f.d)]] : []), ...(f.x ? [['Tax ' + num(v.tax) + '%', m(f.x)]] : []), ['Total', m(f.t), 1]]); o.head('When you pay'); o.y += 4;
  o.rows([...(adv(v) > 0 ? [['To start, ' + adv(v) + '%', m(f.a)]] : []), ...(adv(v) < 100 ? [['Before it goes live', m(f.b)]] : []), ...(num(v.monthly) ? [['Every month after that' + (v.monthlyWhat ? ': ' + v.monthlyWhat : ''), m(v.monthly)]] : [])]);
  if (num(v.days)) { o.head('When it is ready'); o.y += tx(many(num(v.days), 'day') + ' from the day the advance arrives and we have your logo, photos and text.', L, { w: 490 }) } if (v.terms) { o.head('Terms'); o.list(v.terms) } if (isD(v.valid)) { o.page(30); o.y += 10; o.y += tx('This price is valid until ' + longDay(v.valid) + '.', L, { w: 490 }) }
  o.page(90); o.y += 56; p.setDrawColor(21, 23, 47); p.line(L, o.y, 270, o.y); p.line(325, o.y, R, o.y); o.y += 16; tx('For ' + (S.agency || team().join(', ')), L, { w: 220 }); tx('For ' + (c.name || 'the client'), 325, { w: 220 }); save(String(v.no).replace(/[^\w-]/g, '-') + '.pdf', p.output('blob'))
};
