/* How the agency works: stages, lead scoring, contact rules, starter messages and starter packages. Change the business here. */
const RUN = ['Lead', 'Contacted', 'Talking', 'Proposal', 'Active', 'Done'], STAGES = [...RUN, 'On hold', 'Lost'];
const SHOW = { Lead: 'New leads', Active: 'Won', Done: 'Delivered' }, stageName = s => SHOW[s] || s, heat = s => 'c' + Math.max(0, RUN.indexOf(s));
const CHANCE = { Lead: .03, Contacted: .1, Talking: .3, Proposal: .5 };
const PROBLEMS = { Hacked: 34, 'Domain lost': 32, 'Site down': 30, 'Broken site': 24, 'Outdated site': 20, 'Borrowed address': 16, 'Social page only': 14, 'No site found': 12, 'Confirm first': 6 };
const PST = ['Planned', 'In progress', 'In review', 'Delivered', 'Paused'], LOST = ['Said no, do not contact', 'Price', 'Bad timing', 'Chose someone else', 'No reply', 'Not a fit'];
const RULES = { cap: () => num(S.cap) || 10, gap: () => num(S.gap) || 3, follow: () => S.follow === 0 || S.follow === '0' ? 0 : num(S.follow) || 1 };

/* Score: a clear fault to point at, proof the business is busy, and a way to reach them. Out of 100, with the reasons. */
const score = c => {
  const why = [], put = (n, t) => { if (n) why.push([n, t]); return n };
  let s = put(PROBLEMS[c.problem] ?? (c.web == 'none' ? 12 : c.web == 'outdated' ? 20 : 0), c.problem || 'Website needs work');
  if (num(c.reviews)) s += put(Math.min(30, Math.round(Math.log10(1 + num(c.reviews)) * 9)), num(c.reviews).toLocaleString('en-IN') + ' Google reviews');
  if (num(c.rating) >= 4.5) s += put(num(c.rating) >= 4.8 ? 12 : 8, 'Rated ' + num(c.rating));
  if (callNo(c)) s += put(14, 'Phone number on file'); else if (c.email) s += put(8, 'Email on file');
  if (c.check) s += put(-12, 'Needs a check first');
  if (['Talking', 'Proposal'].includes(c.stage)) s += put(20, 'Already talking to you');
  return { n: Math.max(0, Math.min(100, s)), why }
};
const temp = n => n >= 70 ? ['Hot', 'c4'] : n >= 58 ? ['Warm', 'c3'] : n >= 40 ? ['Cool', 'c1'] : ['Cold', 'c0'];
/* A number with its country code, or '' when the country is not certain, so nobody messages a stranger by mistake.
   Without a code, only Indian numbers are assumed, and only for clients billed in rupees. */
const digits = (p, c) => {
  const s = String(p || '').trim(), n = s.replace(/\D/g, ''), home = cur(c) == 'INR';
  if (s.startsWith('+')) return n.length < 8 ? '' : n; if (n.startsWith('00')) return n.length < 10 ? '' : n.slice(2);
  if (n[0] == '0') return home && n.length == 11 ? '91' + n.slice(1) : ''; if (n.length == 10) return home && /^[6-9]/.test(n) ? '91' + n : ''; return n.length > 10 ? n : ''
};
const callNo = c => digits(c.phone, c.cur), CODE = 'Add the country code to the phone number, like +91 or +1.';

/* Starter messages. Edit them in Outreach, Messages: your version is saved and used by all partners.
   {opener} is the line written for that one business, so no two first messages are the same. */
const TPL = {
  first: { name: 'First message', group: 'Outreach', text: 'Hello{contact}, I am {me} from {agency}. {opener}\n\n{offer}' },
  telugu: { name: 'First message in Telugu', group: 'Outreach', text: 'నమస్కారం, నేను {me}. మేము హైదరాబాద్‌లో వ్యాపారాలకు వెబ్‌సైట్లు తయారు చేస్తాము. Google లో మీ రివ్యూలు చూశాను, చాలా బాగున్నాయి. కానీ మీ వెబ్‌సైట్ కనిపించలేదు. మీకు వెబ్‌సైట్ ఉందా?\n\nమీలాంటి వ్యాపారం కోసం ఒక శాంపిల్ పేజీ తయారు చేశాం. లింక్ పంపమంటారా? అవసరం లేదంటే చెప్పండి, మళ్ళీ మెసేజ్ చేయను.' },
  email: { name: 'First email', group: 'Outreach', subject: 'About the {name} website', text: 'Hello{contact},\n\nI am {me} from {agency}. {opener}\n\n{offer}\n\n{me}' },
  follow: { name: 'The one follow-up', group: 'Outreach', text: 'Hello{contact}, {me} here from {agency}. A quick note about the message I sent for {name}. Shall I send the idea over, or is this not the right time? Either answer is fine.' },
  yes: { name: 'When they say yes', group: 'Outreach', text: 'Thank you{contact}. Here is the sample: [paste your link]\n\nTry the enquiry button, that message would reach your WhatsApp. Can we talk for ten minutes tomorrow, before you get busy?' },
  intro: { name: 'Ask a past client for an introduction', group: 'Outreach', text: 'Hello{contact}, I hope everything we built for {name} is working well. Three of us now take on this work as a team, and most owners trust another owner more than an advert. Is there one person you know who has been meaning to get this done? An introduction on WhatsApp would help us a lot, and we will look after them properly.' },
  partner: { name: 'Offer to a referral partner', group: 'Outreach', text: 'Hello{contact}, your clients often need a website, an app or some automation. If you introduce one and they sign with us, we pay you 10% of the project once their advance arrives. May I send two samples of our work?' },
  meet: { name: 'Confirm the call', group: 'Closing', text: 'Hello{contact}, confirming our call {meeting}. I will ask how customers reach {name} today and what you want to change. It takes about 20 minutes. If the time does not suit you, tell me what does.' },
  quote: { name: 'Send the proposal', group: 'Closing', text: 'Hello{contact}, thank you for your time. Here is our proposal for {name}{proposal}.\n\nIt lists what we will build, what is not included, the price and the dates. If something should be added or removed, tell me and I will change it. If it looks right, reply yes and we will start.' },
  nudge: { name: 'Check in on the proposal', group: 'Closing', text: 'Hello{contact}, did you get a chance to look at the proposal for {name}{proposal}? If the price is the worry, we can start with fewer pages and add the rest later. Is there anything you want me to explain?' },
  welcome: { name: 'Welcome, what we need', group: 'Delivery', text: 'Hello{contact}, we are glad to be working with {name}. To start, please send us:\n\n1. Your logo\n2. Photos of your work or products\n3. The phone, address and timings you want shown\n4. Who should approve the design\n\nThe domain and hosting will be in your name. You will get a working link early, so you can watch it take shape.' },
  update: { name: 'Project update', group: 'Delivery', text: 'Hello{contact}, a quick update on {project}.\n\n{progress}\n\nIf anything looks wrong, tell me now and we will fix it before moving on.' },
  pay: { name: 'Payment reminder', group: 'Money', text: 'Hello{contact}, hope all is well at {name}. A quick reminder about {invoices}.{pay}\n\nIf you have already paid, please ignore this and send me the reference. Thank you.' },
  review: { name: 'Ask for a review', group: 'Delivery', text: 'Hello{contact}, now that {project} is live, would you write two lines about working with us? It helps other owners decide. If something could have gone better, tell me directly, I want to know.' }
};
const tpl = k => ({ ...TPL[k], ...D.templates[k] }), tplList = () => [...Object.keys(TPL).map(k => [k, tpl(k)]), ...all('templates').filter(t => !TPL[t.id]).map(t => [t.id, t])];
const SCRIPT = ['“Is this a good time, or are customers waiting?”', null, '“When someone finds you on Google at night, what can they see today?” Then wait.', '“What do customers ask most often before they visit?” Write the answer down, because it becomes the home page.', '“Shall we send you a one page plan with a price?”'];
const CONTACT_RULES = ['One business, one personal message, from a real person’s number.', 'Ask before you send a link, and send it only after a yes.', 'One follow-up at most. A no is final, and this page stops you messaging them again.', 'No broadcast lists, no auto dialers, no bought numbers.'];

/* Packages come from your client plan. They are saved as records, so edit them in Setup, not here. */
const STARTER = [
  { name: 'Site repair', price: 15000, days: 5, order: 1, what: 'Listed faults fixed\nGoogle website button corrected\nOne round of content updates', tasks: 'Agree the list of faults\nBack up the current site\nFix each fault\nCorrect the Google listing\nUpdate the content' },
  { name: 'Catalogue', price: 45000, days: 10, order: 2, what: '5 to 6 pages\nUp to 40 products\nWhatsApp enquiry button\nOwn domain\nGoogle listing corrected', tasks: 'Collect logo, photos and product list\nBuy the domain in the client’s name\nDesign the home and product pages\nAdd products\nSet up WhatsApp enquiry\nCorrect the Google listing' },
  { name: 'Catalogue with admin', price: 75000, days: 21, order: 3, what: '5 to 6 pages\nUp to 40 products\nWhatsApp enquiry button\nOwn domain\nGoogle listing corrected\nColour and size tool\nLogin to change products and prices\nTelugu and English\nEnquiry log', tasks: 'Collect logo, photos and product list\nBuy the domain in the client’s name\nDesign the pages\nBuild the admin login\nBuild the colour and size tool\nAdd Telugu and English\nTrain the staff on the admin' },
  { name: 'Online store', price: 150000, days: 35, order: 4, what: 'Product pages, cart and checkout\nUPI and card payments\nOrders and delivery status\nAdmin for products and orders', tasks: 'Collect products, prices and policies\nOpen the payment account in the client’s name\nDesign the store\nBuild cart and checkout\nConnect payments\nBuild order and delivery status\nPlace test orders\nTrain the staff' },
  { name: 'Care plan', price: 4000, monthly: true, days: 0, order: 5, what: 'New products and small changes\nBackups\nMonthly enquiry count', tasks: '' }
];
const FIRST_TASKS = ['Send the welcome message and collect what we need'], LAST_TASKS = ['Share the first working link', 'Client review and fixes', 'Test on phones', 'Go live', 'Show the staff how to use it', 'Ask for a review and an introduction'];
const TERMS = 'Work starts when the advance arrives. The balance is due before the site goes live.\nIf you want something new, we price it before we build it.\nWe hand over the code, and the domain and hosting accounts are in your name.';
