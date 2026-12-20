// Small helpers. DOM access only happens at call time,
// so that the core modules can also be loaded under Node (tests).
import { tr } from './i18n.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
export const cut = (s, n) => (s = String(s == null ? '' : s)).length > n ? s.slice(0, n - 1) + '…' : s;
export const slug = s => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const f1 = v => Math.round(v * 10) / 10;
export const snap = v => Math.round(v / 5) * 5;
export const clone = o => JSON.parse(JSON.stringify(o));
const ymd = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return {y: d.getFullYear(), m: p(d.getMonth() + 1), d: p(d.getDate())}; };
/** Today's date for display, in the form of the current language (core.date): dd.mm.yyyy in German, yyyy-mm-dd in English. */
export const today = () => tr('core.date', ymd());
/** Today's date as the project file stores it (tickets[id].date): dd.mm.yyyy in every language. */
export const todayStored = () => { const t = ymd(); return `${t.d}.${t.m}.${t.y}`; };

// Next free id with prefix, e.g. nextId('c', conns) -> "c25"
export function nextId(prefix, list) {
  let max = 0;
  for (const o of list) { const m = new RegExp('^' + prefix + '(\\d+)$').exec(o.id || o); if (m) max = Math.max(max, +m[1]); }
  return prefix + (max + 1);
}

// Read and write nested fields: getPath(o, 'grp.name')
export const getPath = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
export function setPath(o, path, v) {
  const ks = path.split('.'), last = ks.pop();
  let a = o;
  for (const k of ks) { if (a[k] == null || typeof a[k] !== 'object') a[k] = {}; a = a[k]; }
  a[last] = v;
}
