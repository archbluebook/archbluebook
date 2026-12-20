// Language layer: every text the product shows goes through tr(). The texts live in src/i18n/<lang>/<namespace>.js.
// Runs without a DOM. The language is module state: set it once at startup and again when the user switches.
import { de } from '../i18n/de.js';
import { en } from '../i18n/en.js';

/** Available languages: code → name in that language. */
export const LANGS = {de: 'Deutsch', en: 'English'};
const DICT = {de, en};
const FALLBACK = 'en';
let lang = FALLBACK;

export const getLang = () => lang;
/** Sets the language. Unknown codes fall back to English. Returns the language now in effect. */
export function setLang(code) { lang = DICT[code] ? code : FALLBACK; return lang; }
/** Picks the language for a locale such as "de-AT" or "en_US". */
export const langOf = locale => { const c = String(locale || '').slice(0, 2).toLowerCase(); return DICT[c] ? c : FALLBACK; };

/**
 * Text for a key in the current language. Placeholders {name} are filled from vars.
 * A key missing in the current language falls back to English, a key missing everywhere is returned as is.
 */
export const tr = (key, vars) => trIn(lang, key, vars);
/** Like tr(), but in the given language regardless of the current one. For output that must not follow the UI, such as MCP replies. */
export function trIn(code, key, vars) {
  let s = (DICT[code] || DICT[FALLBACK])[key];
  if (s === undefined) s = DICT[FALLBACK][key];
  if (s === undefined) return key;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
}
/** Like tr(), but picks "<key>.one" for n === 1 and "<key>.other" otherwise. n is available as {n}. */
export const trn = (key, n, vars) => tr(`${key}.${n === 1 ? 'one' : 'other'}`, {n, ...vars});
/** True if the key exists in the current language or in the fallback. */
export const hasKey = key => key in DICT[lang] || key in DICT[FALLBACK];

/**
 * Object whose properties are looked up on access, so that tables defined at module level follow the language:
 * lazyMap('status', ['ok', 'pending']).ok is tr('status.ok') at the time it is read.
 */
export function lazyMap(prefix, ids) {
  const o = {};
  for (const id of ids) Object.defineProperty(o, id, {get: () => tr(`${prefix}.${id}`), enumerable: true});
  return o;
}
/**
 * Gives every entry of a table a property that is looked up on access:
 * localize(TYPES, 'label', 'type') makes TYPES.db.label read tr('type.db').
 */
export function localize(table, prop, prefix) {
  for (const [id, entry] of Object.entries(table)) Object.defineProperty(entry, prop, {get: () => tr(`${prefix}.${id}`), enumerable: true, configurable: true});
  return table;
}
/** All dictionaries, for tests. */
export const DICTS = DICT;
