/* A client's own page, moving them between stages, and the message composer. */
let cid = null, mid = null;

const setStage = async (id, s, extra) => {
  const c = D.clients[id]; if (!c) return false; const up = { stage: s, top: Math.max(num(c.top), RUN.indexOf(c.stage), RUN.indexOf(s)), ...extra };
  if (s == 'Active' && !c.wonAt) up.wonAt = Date.now(); if (c.stage == 'Lost' && s != 'Lost') up.lostWhy = '';
  if (!await write('clients/' + id, 'update', up)) return false;
  if (c.stage != s) { log(id, 'Moved to ' + stageName(s), { kind: 'stage', to: s }); say(c.name + ' moved to ' + stageName(s)) } return true
};

/* shared rows */
const wh = w => w && w !== me ? `<span class="e dim">${h(w)}</span>` : '', when = s => `<span class="${isD(s) && gap(s) < 0 ? 'late' : ''}">${due(s)}</span>`;
const row = (k, a, id, date, t, s, w, done) => `<li class="ln ${done ? 'off' : ''}">${k ? `<input type="checkbox" class="tick" data-a="tick" data-k="${k}" data-id="${h(id)}" ${done ? 'checked' : ''} aria-label="Done: ${h(t)}">` : ''}<button data-a="${a}" data-id="${h(id)}"><span class="d">${done ? '' : when(date)}</span><span class="m"><strong>${h(t)}</strong><small>${h(s)}</small></span>${wh(w)}</button></li>`;
const taskLi = t => row('task', 'task', t.id, t.due, t.title, join([t.project && D.projects[t.project]?.name, t.client && cn(t.client)]), t.who, t.done);
const meetLi = m => row('meet', 'meeting', m.id, m.date, (m.time ? m.time + ' ' : '') + m.title, join([cn(m.client), m.where]), m.who, m.done);
const plain = (a, id, t, s, e) => `<li class="ln"><button data-a="${a}" data-id="${h(id)}"><span class="m"><strong>${h(t)}</strong><small>${h(s)}</small></span>${e ? `<span class="e">${e}</span>` : ''}</button></li>`;
const sec = (t, b, x) => `<div class="sec"><div class="sh"><h2>${t}</h2>${b || ''}</div>${x}</div>`, lk = (k, t, x = '') => `<button class="lk" data-a="form" data-k="${k}" ${x}>${t}</button>`;
const outLink = (u, t) => /^https:\/\//.test(u || '') ? `<a href="${h(u)}" target="_blank" rel="noopener">${h(t || u.slice(8).replace(/\/$/, ''))}</a>` : h(u);
const invLi = i => { const s = istat(i); return plain('inv', i.id, i.no, cn(i.client) + ', ' + (s == 'Paid' ? 'paid' : s == 'Overdue' ? due(i.due) : 'due ' + day(i.due)), `<b class="${s == 'Overdue' ? 'late' : ''}">${money(s == 'Paid' ? total(i) : left(i), i.cur)}</b><br><small>${s == 'Paid' ? 'Paid' : s == 'Part paid' ? 'left of ' + money(total(i), i.cur) : s}</small>`) };
const PRH = { Draft: 'c0', Sent: 'c3', Accepted: 'c4', Declined: '' }, propLi = p => plain('prop', p.id, p.no + ', ' + cn(p.client), join([p.title, p.status == 'Sent' && isD(p.valid) ? (gap(p.valid) < 0 ? 'expired ' + day(p.valid) : 'valid until ' + day(p.valid)) : '']), `<b>${money(total(p), p.cur)}</b><br><span class="chip ${PRH[p.status] || ''}">${h(p.status)}</span>`);

const openClient = id => { if (!D.clients[id]) return setTimeout(() => D.clients[id] && openClient(id), 300); cid = id; $('notetext').value = ''; sheet(); if (!$('sheet').open) $('sheet').showModal(); $('sheet').scrollTop = 0 };
const sheet = () => {
  const c = D.clients[cid]; if (!c) { if ($('sheet').open) $('sheet').close(); cid = null; return }
  const by = k => of(k, cid), ln = (a, b) => b ? `<dt>${a}</dt><dd>${b}</dd>` : '', tel = callNo(c), n = RUN.indexOf(c.stage), sc = score(c), early = n >= 0 && n < 4;
  const ps = by('projects'), ts = by('tasks').filter(t => !t.project || !D.projects[t.project]).sort((a, b) => !!a.done - !!b.done), iv = by('invoices').sort((a, b) => num(b.created) - num(a.created)), pr = by('proposals').sort((a, b) => num(b.created) - num(a.created)), mt = by('meetings').filter(m => !m.done).sort((a, b) => a.date < b.date ? -1 : 1), rt = by('retainers');
  $('sbody').innerHTML = `<h2 class="ttl" id="sname">${h(c.name)}</h2><p class="dim">${h(join([c.business, c.area, c.city, num(c.value) && money(c.value, c.cur), c.owner && 'handled by ' + c.owner]))}</p>
  <div class="trk" role="group" aria-label="Stage">${RUN.map((s, i) => `<button data-a="put" data-id="${s}" class="${heat(s)} ${i <= n ? 'f' : ''}" aria-pressed="${i == n}">${stageName(s)}</button>`).join('')}</div>
  <div class="fx">${n < 0 ? `<span class="${c.stage == 'Lost' ? 'late' : 'dim'}">${c.stage == 'Lost' ? 'Lost' + (c.lostWhy ? ': ' + h(c.lostWhy.toLowerCase()) : '') + '.' : 'On hold.'} Tap a stage to pick it up again.</span>` : '<button class="lk" data-a="put" data-id="On hold">Put on hold</button><button class="lk" data-a="lost">Mark as lost</button>'}</div>
  ${c.dnc ? '<p class="stop" style="margin-top:12px">They asked not to be contacted, so messages are off. <button class="lk" data-a="undnc" style="color:inherit;min-height:28px">They wrote to us, turn messages on</button></p>' : ''}
  <div class="does">${c.dnc ? '' : '<button class="go" data-a="message">Message</button>'}${tel && !c.dnc ? `<a class="alt" href="tel:+${h(tel)}">Call</a>` : ''}<button class="alt" data-a="form" data-k="meetings">Meeting</button><button class="alt" data-a="ondoc" data-k="discovery">Call notes</button><button class="alt" data-a="newprop">Proposal</button><button class="alt" data-a="form" data-k="invoices">Invoice</button><button class="alt" data-a="form" data-k="tasks">Task</button><button class="alt" data-a="form" data-k="projects">Project</button></div>
  <div class="sec"><div class="sh"><h2>Next step</h2><button class="lk" data-a="next" data-id="${h(cid)}">${isD(c.next) ? 'Change' : 'Decide'}</button></div>${isD(c.next) || mt.length ? `<ul>${isD(c.next) ? row('next', 'next', cid, c.next, c.nextNote || 'Follow up', '') : ''}${mt.map(meetLi).join('')}</ul>` : '<p class="none">Nothing planned.</p>'}</div>
  ${c.check ? `<p class="hint"><b>Check first.</b> ${h(c.check)} <button class="lk" data-a="checked" style="min-height:28px">I checked, it is fine</button></p>` : ''}
  ${c.found || c.opener || c.problem ? sec('What we found', c.problem ? `<span class="chip ${temp(sc.n)[1]}">${h(c.problem)}</span>` : '', `<dl>${ln('Seen', h(c.found))}${ln('Opening line', h(c.opener))}${ln('Pitch first', h(c.pitch))}${ln('Then offer', h(c.upsell))}${early ? ln('Score', sc.n + ' of 100, ' + temp(sc.n)[0].toLowerCase() + '. ' + h(sc.why.map(w => w[1] + ' ' + (w[0] > 0 ? '+' : '\u2212') + Math.abs(w[0])).join(', '))) : ''}</dl>`) : ''}
  ${AI.on ? '<div class="fx"><button class="lk" data-a="ai-brief">Prepare me for the call with Claude</button></div>' : ''}
  ${sec('About', '', `<dl>${ln('Needs', h(c.needs))}${ln('Contact', h(c.contact))}${ln('Phone', h(c.phone) + (c.phone && !tel ? `<br><small>${CODE}</small>` : ''))}${ln('Email', h(c.email))}${ln('Website', c.link ? outLink(c.link) : '')}${ln('Google', c.maps ? outLink(c.maps, 'Open the listing') + (num(c.rating) ? ', ' + h(c.rating) + ' from ' + num(c.reviews).toLocaleString('en-IN') + ' reviews' : '') : '')}${ln('Reach today', h(c.d_flow))}${ln('Goes wrong', h(c.d_pain))}${ln('Worth', h(c.d_money))}${ln('Budget', h(c.d_budget))}${ln('Deadline', h(c.d_when))}${ln('Decides', h(c.d_who))}${ln('Found through', h(c.source))}</dl>`)}
  ${pr.length ? sec('Proposals', '', `<ul>${pr.map(propLi).join('')}</ul>`) : ''}${ps.length || ts.length ? sec('Work', '', ps.map(projRow).join('') + `<ul>${ts.map(taskLi).join('')}</ul>`) : ''}${iv.length || rt.length ? sec('Money', '', `<ul>${iv.map(invLi).join('')}${rt.map(planLi).join('')}</ul>`) : ''}`;
  $('slog').innerHTML = by('log').sort((a, b) => b.t - a.t).slice(0, 120).map(l => `<li>${h(l.text)}<small>${h(l.by)}, ${clock(l.t)}</small></li>`).join('')
};

/* messages: the words */
const bits = {
  contact: c => c.contact ? ' ' + c.contact : '', me: () => me || '[your name]', agency: () => S.agency || 'a small web team in Hyderabad', name: c => c.name, city: c => c.city || 'your city', trade: c => c.business || 'business', problem: c => (c.problem || '').toLowerCase(), pitch: c => c.pitch || '',
  opener: c => c.opener || (c.problem == 'No site found' || c.web == 'none' ? `I looked for ${c.name} on Google and could not find a website. Do you have one?` : `[one line about something you noticed at ${c.name}]`),
  offer: c => /\?/.test(bits.opener(c)) ? 'If this is not useful, just say no and I will not message again.' : `May I send you a one page idea for ${c.name}? If it is not useful, just say no and I will not message again.`,
  meeting: c => { const m = of('meetings', c.id).filter(m => !m.done && m.date >= today()).sort((a, b) => a.date + a.time < b.date + b.time ? -1 : 1)[0]; return m ? `on ${day(m.date)} at ${m.time}${m.link ? ', here: ' + m.link : m.where ? ' (' + m.where.toLowerCase() + ')' : ''}` : '[day and time]' },
  proposal: c => { const p = of('proposals', c.id).filter(p => p.status != 'Declined').sort((a, b) => num(b.created) - num(a.created))[0]; return p ? ` (${p.no}, ${money(total(p), p.cur)}${isD(p.valid) ? ', valid until ' + day(p.valid) : ''})` : '' },
  project: c => of('projects', c.id).sort((a, b) => num(b.created) - num(a.created))[0]?.name || 'your project',
  progress: c => { const ids = of('projects', c.id).map(p => p.id), t = all('tasks').filter(t => ids.includes(t.project)), done = t.filter(x => x.done && num(x.doneAt) > Date.now() - 7 * 864e5), next = t.filter(x => !x.done).slice(0, 3), li = a => a.map(x => '- ' + x.title).join('\n'); return [done.length && 'Done this week:\n' + li(done), next.length && 'Next:\n' + li(next)].filter(Boolean).join('\n\n') || '[what changed this week]' },
  invoices: c => { const u = collect().filter(i => i.client == c.id).sort((a, b) => a.due < b.due ? -1 : 1); return u.length ? u.map(i => `invoice ${i.no} for ${money(left(i), i.cur)}, ${gap(i.due) < 0 ? 'which was due on ' : 'due on '}${day(i.due)}`).join(', and ') : 'your pending invoice' },
  pay: () => { const p = [S.upi && 'UPI: ' + S.upi, S.pay].filter(Boolean).join('\n'); return p ? '\n\n' + p : '' }
};
const fill = (text, c) => String(text || '').replace(/\{(\w+)\}/g, (m, k) => bits[k] ? bits[k](c) : m);
const waLink = (c, text) => { const n = callNo(c); return n ? 'https://wa.me/' + n + '?text=' + encodeURIComponent(text) : '' };
const mailLink = (c, sub, text) => c.email ? 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(c.email) + '&su=' + encodeURIComponent(sub) + '&body=' + encodeURIComponent(text) : '';
const blanks = t => /\[[^\]\n]{3,}\]/.test(t);
const copy = async (t, box) => { try { await navigator.clipboard.writeText(t); say('Copied') } catch { box?.select(); say('Select it all and copy it by hand') } };

/* messages: the dialog, for anyone at any stage */
const openMsg = (id, t) => {
  const c = D.clients[id]; if (!c) return; mid = id; $('mt').innerHTML = tplList().map(([k, v]) => `<option value="${h(k)}">${h(v.name)}</option>`).join('');
  $('mt').value = t || { Lead: 'first', Contacted: 'follow', Talking: 'meet', Proposal: 'nudge', Active: 'update', Done: 'intro' }[c.stage] || 'first'; $('mname').textContent = 'Message to ' + c.name;
  $('mstop').hidden = !c.dnc; $('mt').hidden = $('mx').hidden = !!c.dnc; $('mai').hidden = !AI.on || !!c.dnc; fillMsg(); if (!$('msg').open) $('msg').showModal()
};
const fillMsg = () => { const c = { ...D.clients[mid], id: mid }; $('mx').value = fill(tpl($('mt').value).text || D.templates[$('mt').value]?.text, c); msgActs() };
const msgActs = () => {
  const c = { ...D.clients[mid], id: mid }, x = $('mx').value, w = waLink(c, x), t = tpl($('mt').value), e = mailLink(c, fill(t.subject || 'About {name}', c), x);
  if (!c.dnc && maxed(c)) { $('mp').textContent = many(num(c.sent), 'message') + ' sent and no reply. That is the limit in your contact rules, so this is off until they answer.'; $('macts').innerHTML = `<button class="alt" data-a="replied" data-id="${h(mid)}">They replied</button>`; return }
  $('mp').textContent = c.dnc ? '' : blanks(x) ? 'Fill in the part in [brackets] before you send this.' : w || e ? 'Goes to ' + join([w && c.phone, e && c.email]) + '. Read it once before sending.' : c.phone ? CODE : 'Add a phone number or an email to send this from here.';
  $('macts').innerHTML = c.dnc ? '' : `${w ? `<a class="go grow" href="${h(w)}" target="_blank" rel="noopener">Open WhatsApp</a>` : ''}${e ? `<a class="${w ? 'alt' : 'go grow'}" href="${h(e)}" target="_blank" rel="noopener">Open Gmail</a>` : ''}<button class="lk" data-a="copy-msg">Copy</button><button class="lk" data-a="sent">I sent it</button>`
};
const msgSent = async () => {
  const id = mid, c = D.clients[id], k = $('mt').value; if (c.dnc || maxed(c)) return msgActs(); $('msg').close(); if (isCold(k) && ['Lead', 'Contacted'].includes(c.stage)) return logSent(id, callNo(c) ? 'WhatsApp' : 'email', k);
  const up = !isD(c.next) || gap(c.next) <= 0 ? { next: plus(3), nextNote: 'Check for a reply' } : null; if (k == 'quote') { const p = of('proposals', id).filter(p => p.status == 'Draft').sort((a, b) => num(b.created) - num(a.created))[0]; if (p) await write('proposals/' + p.id, 'update', { status: 'Sent', sentAt: Date.now() }); if (RUN.indexOf(c.stage) < 3) await setStage(id, 'Proposal') }
  if (!up || await write('clients/' + id, 'update', up)) { log(id, 'Sent: ' + tpl(k).name, { kind: 'message' }); say(up ? 'Logged. Next check on ' + day(up.next) : 'Logged') }
};
const calLink = m => { const s = m.date.replace(/-/g, '') + 'T' + (m.time || '11:00').replace(':', '') + '00', e = new Date(dt(m.date).getTime() + (num((m.time || '11:00').slice(0, 2)) * 60 + num((m.time || '11:00').slice(3)) + (num(m.mins) || 30)) * 6e4), p = n => String(n).padStart(2, '0'); return 'https://calendar.google.com/calendar/render?action=TEMPLATE&text=' + encodeURIComponent(m.title + ' with ' + cn(m.client)) + '&dates=' + s + '/' + iso(e).replace(/-/g, '') + 'T' + p(e.getHours()) + p(e.getMinutes()) + '00&details=' + encodeURIComponent([m.note, m.link].filter(Boolean).join('\n')) + '&location=' + encodeURIComponent(m.where || '') };
