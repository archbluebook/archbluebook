// Kleine Helfer ohne Abhängigkeiten. DOM-Zugriffe passieren erst beim Aufruf,
// damit die Kernmodule auch unter Node (Tests) ladbar bleiben.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
export const cut = (s, n) => (s = String(s == null ? '' : s)).length > n ? s.slice(0, n - 1) + '…' : s;
export const slug = s => String(s || '').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const f1 = v => Math.round(v * 10) / 10;
export const snap = v => Math.round(v / 5) * 5;
export const clone = o => JSON.parse(JSON.stringify(o));
export const today = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`; };

// Nächste freie Kennung mit Präfix, z. B. nextId('c', conns) -> "c25"
export function nextId(prefix, list) {
  let max = 0;
  for (const o of list) { const m = new RegExp('^' + prefix + '(\\d+)$').exec(o.id || o); if (m) max = Math.max(max, +m[1]); }
  return prefix + (max + 1);
}

// Verschachtelte Felder lesen und schreiben: getPath(o, 'grp.name')
export const getPath = (o, path) => path.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
export function setPath(o, path, v) {
  const ks = path.split('.'), last = ks.pop();
  let a = o;
  for (const k of ks) { if (a[k] == null || typeof a[k] !== 'object') a[k] = {}; a = a[k]; }
  a[last] = v;
}
