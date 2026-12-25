/* Loads the real scripts into a sandbox with just enough of a page for the logic to run. */
const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const FILES = ['store', 'rules', 'forms', 'client', 'outreach', 'proposals', 'money', 'views', 'ai'];

const memory = (data = {}, full = false) => ({ data, getItem: k => data[k] ?? null, setItem(k, v) { if (full) throw new Error('Quota'); data[k] = v } });

const app = (localStorage = memory()) => {
  const els = {}, handlers = {};
  const el = () => new Proxy({ dataset: {}, value: '', children: [], parentNode: {}, firstElementChild: {}, lastElementChild: {}, open: false },
    { get: (t, k) => k in t ? t[k] : /^(show|hide|close|focus|scroll|querySelector)/.test(String(k)) ? () => [] : undefined });
  const c = { setTimeout: (f, ms) => { const t = setTimeout(f, ms); if (ms > 2000) t.unref(); return t }, clearTimeout, Intl, localStorage, navigator: {}, location: { hash: '' }, scrollTo() { }, addEventListener: (n, f) => handlers[n] = f, document: { getElementById: i => els[i] ??= el(), querySelectorAll: () => [] } };
  c.window = c; vm.createContext(c);
  for (const f of FILES) vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f + '.js'), 'utf8'), c, { filename: f + '.js' });
  vm.runInContext('const later = () => {};', c);
  const run = s => vm.runInContext(s, c);
  /* values cross the sandbox as plain JSON so deepEqual works */
  return { run, json: s => { const v = run(`JSON.stringify(${s})`); return v === undefined ? undefined : JSON.parse(v) }, fire: (n, e) => handlers[n](e), els };
};
module.exports = { app, memory };
