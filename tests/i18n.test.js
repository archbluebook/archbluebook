import { afterEach, describe, expect, it } from 'vitest';
import { DICTS, LANGS, getLang, langOf, lazyMap, localize, setLang, tr, trn } from '../src/core/i18n.js';

const holes = s => [...String(s).matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');

describe('dictionaries', () => {
  it('exist for every offered language', () => {
    expect(Object.keys(DICTS).sort()).toEqual(Object.keys(LANGS).sort());
  });
  it('have the same keys in every language', () => {
    const en = Object.keys(DICTS.en).sort();
    for (const l of Object.keys(DICTS)) {
      const keys = Object.keys(DICTS[l]).sort();
      expect(keys.filter(k => !(k in DICTS.en)), `only in ${l}`).toEqual([]);
      expect(en.filter(k => !(k in DICTS[l])), `missing in ${l}`).toEqual([]);
    }
  });
  it('use the same placeholders in every language', () => {
    const off = Object.keys(DICTS.en).filter(k => Object.keys(DICTS).some(l => k in DICTS[l] && holes(DICTS[l][k]) !== holes(DICTS.en[k])));
    expect(off).toEqual([]);
  });
  it('contain only non-empty text', () => {
    for (const l of Object.keys(DICTS)) expect(Object.entries(DICTS[l]).filter(([, v]) => typeof v !== 'string' || !v).map(([k]) => k), l).toEqual([]);
  });
  it('prefix every key with its namespace', () => {
    expect(Object.keys(DICTS.en).filter(k => !/^[a-z][a-zA-Z0-9]*\.[\w.-]+$/.test(k))).toEqual([]);
  });
});

describe('tr', () => {
  afterEach(() => setLang('de'));
  it('returns the key if no language knows it', () => {
    expect(tr('nothing.here')).toBe('nothing.here');
  });
  it('falls back to English for unknown languages', () => {
    expect(setLang('xx')).toBe('en');
    expect(getLang()).toBe('en');
  });
  it('maps locales to languages', () => {
    expect(langOf('de-AT')).toBe('de');
    expect(langOf('en_US')).toBe('en');
    expect(langOf('fr-FR')).toBe('en');
    expect(langOf(undefined)).toBe('en');
  });
  it('follows the language in lazy tables', () => {
    const key = Object.keys(DICTS.en).find(k => DICTS.en[k] !== DICTS.de[k] && !holes(DICTS.en[k]));
    if (!key) return;
    const [ns, ...rest] = key.split('.'), id = rest.join('.');
    const map = lazyMap(ns, [id]), table = localize({[id]: {}}, 'label', ns);
    setLang('de'); expect(map[id]).toBe(DICTS.de[key]); expect(table[id].label).toBe(DICTS.de[key]);
    setLang('en'); expect(map[id]).toBe(DICTS.en[key]); expect(table[id].label).toBe(DICTS.en[key]);
  });
  it('picks singular and plural', () => {
    expect(trn('nothing.here', 1)).toBe('nothing.here.one');
    expect(trn('nothing.here', 2)).toBe('nothing.here.other');
  });
});
