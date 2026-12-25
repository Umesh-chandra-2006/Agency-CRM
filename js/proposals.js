/* Proposals: built from your packages, sent as a PDF, and turned into a project, tasks and an advance invoice on a yes. */
let P = null, yid = null;   // the proposal being written, and the one being accepted
const packs = () => all('services').sort((a, b) => num(a.order) - num(b.order)), propNo = () => nextNo('P', all('proposals'));
const isMonthly = s => s.monthly || s.per == 'month', lines = t => String(t || '').split('\n').map(s => s.trim()).filter(Boolean);
const adv = p => p.advance === '' || p.advance == null ? 50 : Math.max(0, Math.min(100, num(p.advance)));
const PF = [['title', 'What this is for', 'text', , 1], ['client', 'Client', 'sel', , 1], ['intro', 'Opening paragraph', 'area', , 1], ['ITEMS'], ['scope', 'What we will build, one per line', 'area', , 1], ['out', 'Not included, one per line', 'area', , 1], ['days', 'Days to build', 'number'], ['advance', 'Advance %', 'number'], ['disc', 'Discount %', 'number'], ['tax', 'Tax %', 'number'], ['monthly', 'Monthly plan amount', 'number'], ['monthlyWhat', 'Monthly plan covers'], ['date', 'Date', 'date'], ['valid', 'Valid until', 'date'], ['cur', 'Currency', 'sel'], ['no', 'Number'], ['terms', 'Terms', 'area', , 1]];

const openProp = (id, client, keep) => {
  const old = id && D.proposals[id], c = D.clients[client] || {};
  P = keep || (old ? JSON.parse(JSON.stringify({ ...old, id })) : { id: null, no: propNo(), autoNo: true, client: client || '', title: c.needs ? 'Website and enquiries' : 'A new website', intro: c.needs ? 'You told us what you need: ' + c.needs.replace(/\s+/g, ' ').slice(0, 260) : '', items: [], scope: '', out: '', days: '', advance: S.advance ?? 50, disc: '', tax: S.tax || '', monthly: '', monthlyWhat: '', date: today(), valid: plus(14), cur: cur(c.cur), terms: S.terms ?? TERMS, status: 'Draft', packs: [] });
  if (!P.items.length) P.items = [{ d: '', a: '' }]; drawProp(); $('prop').dataset.v = old && old.status != 'Draft' ? 'paper' : 'edit'; prSeg(); if (!$('prop').open) $('prop').showModal(); $('prop').scrollTop = 0
};
const prSeg = () => [...$('prseg').children].forEach(b => b.setAttribute('aria-pressed', b.dataset.id == $('prop').dataset.v));
const drawProp = () => {
  const list = packs(); $('prname').textContent = P.no;
  $('predit').innerHTML = `${list.length ? `<p class="dim">Tap a package to add it</p><div class="packs">${list.map(s => `<button type="button" data-a="addpack" data-id="${h(s.id)}">${h(s.name)}<small>${money(s.price)}${isMonthly(s) ? ' a month' : ''}</small></button>`).join('')}</div>` : '<p class="hint" style="margin:0 0 16px">You have no packages yet. Add them in Setup and they appear here as one-tap buttons.</p>'}
  ${AI.on ? '<div class="fx" style="margin-bottom:12px"><button type="button" class="lk" data-a="ai-prop">Draft this with Claude from the client’s notes</button></div>' : ''}<p id="prerr" class="late" role="alert" hidden></p><div class="gr">${PF.map(([k, l, t, , w]) => k == 'ITEMS' ? `<div class="w"><p>Price lines</p><div id="pr-items"></div><button type="button" class="lk" data-a="line">Add a line</button></div>` : field([k, l, t, k == 'client' ? pick(byName('clients'), 'Choose a client') : k == 'cur' ? pick(CUR) : null, w], P[k]).replace(/id="f-/, 'id="p-').replace(/(<(?:input|select|textarea) )/, `$1data-p="${k}" `)).join('')}</div>`;
  itemRows(P.items, 'pr-items'); paper(); propActs()
};
const facts = p => { const t = total(p), a = r2(t * adv(p) / 100); return { t, a, b: r2(t - a), s: sub(p), d: r2(sub(p) - afterOff(p)), x: r2(t - afterOff(p)) } };
const paper = () => {
  const c = D.clients[P.client] || {}, f = facts(P), m = n => money(n, P.cur), li = t => `<ul>${lines(t).map(x => `<li>${h(x)}</li>`).join('')}</ul>`, r = (a, b, s) => `<tr><td>${s ? '<b>' : ''}${h(a)}${s ? '</b>' : ''}</td><td>${s ? '<b>' : ''}${b}${s ? '</b>' : ''}</td></tr>`;
  $('prpaper').innerHTML = `<div class="paper"><div class="band"><b>${h(P.title || 'Proposal')}</b><p>For ${h(c.name || 'your client')}${c.contact ? ', ' + h(c.contact) : ''}</p></div>
  <p>${h(join([S.agency || team().join(', '), P.no, longDay(P.date)]))}</p>${P.intro ? `<p style="margin-top:14px">${h(P.intro)}</p>` : ''}
  ${lines(P.scope).length ? '<h3>What we will build</h3>' + li(P.scope) : ''}${lines(P.out).length ? '<h3>Not included</h3>' + li(P.out) : ''}
  <h3>Price</h3><table>${P.items.filter(x => x.d || num(x.a)).map(x => r(x.d || 'Work', m(x.a))).join('')}${f.d ? r('Discount ' + num(P.disc) + '%', '\u2212' + m(f.d)) : ''}${f.x ? r('Tax ' + num(P.tax) + '%', m(f.x)) : ''}${r('Total', m(f.t), 1)}</table>
  <h3>When you pay</h3><table>${adv(P) > 0 ? r('To start, ' + adv(P) + '%', m(f.a)) : ''}${adv(P) < 100 ? r('Before it goes live', m(f.b)) : ''}${num(P.monthly) ? r('Every month after that' + (P.monthlyWhat ? ': ' + P.monthlyWhat : ''), m(P.monthly)) : ''}</table>
  ${num(P.days) ? `<h3>When it is ready</h3><p>${many(num(P.days), 'day')} from the day the advance arrives and we have your logo, photos and text.</p>` : ''}
  ${P.terms ? '<h3>Terms</h3>' + li(P.terms) : ''}${isD(P.valid) ? `<p style="margin-top:20px">This price is valid until ${longDay(P.valid)}.</p>` : ''}<div class="sig"><p>For ${h(S.agency || 'us')}</p><p>For ${h(c.name || 'the client')}</p></div></div>`
};
const propActs = () => {
  const s = P.status, b = [], B = (a, t, c) => b.push(`<button class="${c}" data-a="${a}">${t}</button>`); $('prname').textContent = P.no + (s == 'Draft' ? '' : ', ' + s.toLowerCase());
  if (s == 'Draft') { B('prsave', 'Save draft', 'alt'); B('prsend', 'Save and send', 'go grow') } if (s == 'Sent') { B('pryes', 'They said yes', 'go grow'); B('prno', 'They said no', 'lk'); B('prsave', 'Save changes', 'lk'); B('prsend', 'Message', 'lk') } if (s == 'Accepted' || s == 'Declined') B('prcopy', 'Use as a new proposal', 'alt');
  if (dl) B('prpdf', 'PDF', 'lk'); if (P.id && s != 'Accepted') B('prdel', 'Delete', 'lk late'); $('practs').innerHTML = b.join('')
};
const addPack = id => {
  const s = D.services[id]; if (!s) return;
  if (isMonthly(s)) { P.monthly = num(s.price); P.monthlyWhat = lines(s.what).join(', ') } else {
    P.items = P.items.filter(x => x.d || num(x.a)); P.items.push({ d: s.name, a: num(s.price) }); const has = lines(P.scope); P.scope = [...has, ...lines(s.what).filter(x => !has.includes(x))].join('\n'); P.days = num(P.days) + num(s.days) || ''; if (/^(Website and enquiries|A new website)$/.test(P.title || 'A new website')) P.title = s.name + (cn(P.client) != 'No client' ? ' for ' + cn(P.client) : '')
  } P.packs = [...new Set([...(P.packs || []), id])]; drawProp(); say(s.name + ' added')
};
const cleanProp = () => { const { id, autoNo, ...p } = P; p.items = p.items.filter(x => x.d || num(x.a)).map(x => ({ d: String(x.d).trim(), a: num(x.a) })); return p };
const saveProp = async () => {
  if (saveProp.busy) return null; saveProp.busy = true; try { return await savePropNow() } finally { saveProp.busy = false }
};
const savePropNow = async () => {
  if (!P.id && P.autoNo && all('proposals').some(x => x.no == P.no)) P.no = propNo();
  const w = P, p = cleanProp(), e = t => { $('prerr').textContent = t; $('prerr').hidden = false; $('prop').dataset.v = 'edit'; prSeg(); $('prop').scrollTop = 0; return null };
  if (!p.client) return e('Choose a client.'); if (!p.items.length || total(p) <= 0) return e('Add at least one price line.'); if (!p.no || all('proposals').some(x => x.no == p.no && x.id != P.id)) return e('That number is missing or already used.');
  const id = w.id || uid(); if (p.no != D.proposals[w.id]?.no) { const no = await takeNo('proposals', p.no, id, !w.autoNo || !!w.id); if (no === '') return e('That number is already used.'); if (!no) return null; p.no = w.no = no }
  if (w.id) return await write('proposals/' + w.id, 'set', p) ? w.id : null; if (!await make('proposals', p, id)) return null; { w.id = id; if ($('p-no')) $('p-no').value = p.no; if (P == w) paper(); log(p.client, 'Proposal ' + p.no + ' written for ' + money(total(p), p.cur), { kind: 'money' }) } return id
};
const sendProp = async () => { const id = await saveProp(); if (!id) return; $('prop').close(); const p = D.proposals[id] || cleanProp(); if (!num(D.clients[p.client]?.value)) write('clients/' + p.client, 'update', { value: total(p), cur: p.cur }); openMsg(p.client, 'quote'); if (dl) say('Get the PDF from the proposal and attach it') };

/* a yes: everything that has to happen next, in one tap */
const openYes = async () => {
  const id = await saveProp(); if (!id) return; yid = id; const p = cleanProp(), f = facts(p), t = yesTasks(p);
  $('yname').textContent = cn(p.client) + ' said yes'; const ck = (k, a, b) => `<li class="ln"><input type="checkbox" class="tick" id="y-${k}" checked><label for="y-${k}" class="m" style="padding:11px 0;flex:1;cursor:pointer"><strong>${a}</strong><small>${b}</small></label></li>`;
  $('ybody').innerHTML = `<p class="ttl">${money(f.t, p.cur)}</p><ul>${ck('proj', 'Start the project', h(p.title) + (num(p.days) ? ', due ' + day(plus(num(p.days))) : ''))}${ck('tasks', 'Create ' + many(t.length, 'task'), h(t.slice(0, 3).join(', ')) + (t.length > 3 ? ' and more' : ''))}${adv(p) ? ck('inv', 'Make the advance invoice', adv(p) + '% now, ' + money(f.a, p.cur)) : ''}${num(p.monthly) ? ck('plan', 'Add the monthly plan', money(p.monthly, p.cur) + ' a month, starts when you deliver') : ''}</ul><p class="none">The client moves to Won and the proposal is marked accepted.</p>`;
  $('prop').close(); $('yes').showModal()
};
const yesTasks = p => [...new Set([...FIRST_TASKS, ...(p.packs || []).flatMap(i => lines(D.services[i]?.tasks)), ...LAST_TASKS])];
/* Ids come from the proposal, so trying again after a failure carries on and never makes a second copy.
   The proposal is marked accepted last: until then "They said yes" stays available. */
const doYes = async () => {
  const id = yid, p = D.proposals[id], on = k => $('y-' + k)?.checked; if (!p || doYes.busy) return;
  const f = facts(p), want = { proj: on('proj'), tasks: on('tasks'), inv: on('inv'), plan: on('plan') };
  const keep = async (c, tail, data) => { const x = id + tail; if (D[c][x]) return x; if (!await write(c + '/' + x, 'set', { ...data, created: Date.now() })) throw c; return x };
  const must = async (ok, what) => { if (!await ok) throw what };
  doYes.busy = true; $('yes').close(); say('Setting up the project');
  try {
    const pid = want.proj ? await keep('projects', '-project', { name: p.title, client: p.client, lead: D.clients[p.client]?.owner || me, status: 'In progress', due: num(p.days) ? plus(num(p.days)) : '', price: afterOff(p), tax: num(p.tax), cur: p.cur, scope: p.scope, repo: '', live: '', proposal: id }) : '';
    if (want.tasks) for (const [i, title] of yesTasks(p).entries()) await keep('tasks', '-task' + i, { title, who: '', due: '', project: pid, client: p.client, note: '', done: false, pos: i });
    if (want.inv && !D.invoices[id + '-advance']) { const no = await takeNo('invoices', invNo(), id + '-advance'); if (!no) throw 'invoices'; await keep('invoices', '-advance', { no, client: p.client, cur: p.cur, project: pid, issued: today(), due: plus(3), items: [{ d: p.title + ', advance ' + adv(p) + '%', a: r2(afterOff(p) * adv(p) / 100) }], tax: num(p.tax), terms: '' }) }
    if (want.plan) await keep('retainers', '-plan', { client: p.client, what: p.monthlyWhat || 'Care plan', amt: num(p.monthly), cur: p.cur, day: 1, start: '', active: 'no' });
    await must(setStage(p.client, 'Active', { value: f.t, cur: p.cur, next: today(), nextNote: 'Send the welcome message and the advance invoice' }), 'clients');
    await must(write('proposals/' + id, 'update', { status: 'Accepted', answeredAt: Date.now() }), 'proposals')
  } catch (e) {
    if (typeof e != 'string') throw e;
    return say('Not finished: the ' + ({ projects: 'project', tasks: 'tasks', invoices: 'advance invoice', retainers: 'monthly plan', clients: 'client' }[e] || 'proposal') + ' could not be saved. Open ' + p.no + ' and tap \u201cThey said yes\u201d again to carry on')
  } finally { doYes.busy = false }
  log(p.client, 'Said yes to ' + p.no + ', ' + money(f.t, p.cur), { kind: 'won' }); const got = [want.proj && 'project', want.tasks && 'tasks', want.inv && 'invoice', want.plan && 'monthly plan'].filter(Boolean); say('Won.' + (got.length ? ' Ready: ' + got.join(', ') : '')); openClient(p.client)
};
const noProp = async () => { const id = P.id; if (await write('proposals/' + id, 'update', { status: 'Declined', answeredAt: Date.now() })) { $('prop').close(); log(P.client, 'Said no to ' + P.no); openForm('lost', P.client, { lostWhy: 'Price' }) } };

const propsView = () => {
  const ps = all('proposals').sort((a, b) => num(b.created) - num(a.created)), g = s => ps.filter(p => p.status == s), open = g('Sent'), won = g('Accepted').length, no = g('Declined').length;
  return `<div class="top"><h1>${open.length ? sums(sumBy(open, total)) + ' waiting for an answer.' : ps.length ? 'No proposal is waiting for an answer.' : 'Write your first proposal in a few taps.'}</h1><button class="go" data-a="newprop">Write a proposal</button></div>${won + no ? `<p class="dim">${won} of ${won + no} answered proposals got a yes.</p>` : ''}
  ${ps.length ? [['Sent', 'Waiting for an answer'], ['Draft', 'Drafts'], ['Accepted', 'Accepted'], ['Declined', 'Declined']].map(([s, t]) => g(s).length ? sec(t, '', `<ul>${g(s).map(propLi).join('')}</ul>`) : '').join('') : `<p class="none">Pick a client, tap a package, check the preview and send it. When they say yes, one tap starts the project, creates the tasks and makes the advance invoice.</p>`}
  ${all('clients').some(c => c.stage == 'Proposal' && !of('proposals', c.id).length) ? sec('At the proposal stage with nothing written here', '', `<ul>${all('clients').filter(c => c.stage == 'Proposal' && !of('proposals', c.id).length).map(c => `<li class="ln"><button data-a="client" data-id="${h(c.id)}"><span class="m"><strong>${h(c.name)}</strong><small>${h(join([c.business, num(c.value) && money(c.value, c.cur)]))}</small></span></button><button class="lk" data-a="newprop" data-id="${h(c.id)}">Write it</button></li>`).join('')}</ul>`) : ''}
  ${sec('Your packages', lk('services', 'Add one'), packs().length ? `<ul>${packs().map(s => plain('pack', s.id, s.name, lines(s.what).join(', '), `<b>${money(s.price)}</b><br><small>${isMonthly(s) ? 'a month' : num(s.days) ? many(num(s.days), 'day') : ''}</small>`)).join('')}</ul>` : '<p class="none">Packages save you writing the same scope twice.</p><button class="alt" data-a="starter">Add the five from the client plan</button>')}`
};
