import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parse, serialize, EXT } from '../src/core/project.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const TEXT = {de: read('../src/data/sample.json'), en: read('../src/data/sample.en.json')};
const load = lang => parse(TEXT[lang]);
const LISTS = ['segments', 'junctions', 'areas', 'nodes', 'fws', 'transitions', 'conns', 'extraRules', 'scenarios'];

// Stored value of a rule that does not expire. Like the processing state of a ticket (tickets[id].state) it is a German word
// that the file keeps in every language; the UI translates it for display.
const NO_EXPIRY = 'unbefristet';

/**
 * Passes every text a person typed through fn and stores the result: names, labels, descriptions, purposes, contract texts.
 * Everything else is a stored id, a number or a technical name and must be the same in every language.
 */
function mapText(p, fn) {
  const members = g => { for (const m of g.m) m[1] = fn(m[1]); };
  const pairs = l => { for (const m of l) { m[0] = fn(m[0]); m[1] = fn(m[1]); } };
  for (const k of ['name', 'env']) p.meta[k] = fn(p.meta[k]);
  for (const s of [...p.segments, ...p.junctions]) s.name = fn(s.name);
  for (const a of p.areas) { a.label = fn(a.label); a.sub = fn(a.sub); }
  for (const n of p.nodes) {
    for (const k of ['name', 'tech', 'owner', 'desc']) n[k] = fn(n[k]);
    members(n.grp); n.doc.more = n.doc.more.map(fn); n.doc.adr = n.doc.adr.map(fn); pairs(n.doc.links);
  }
  for (const f of p.fws) for (const k of ['kind', 'a', 'b']) f[k] = fn(f[k]);
  for (const c of p.conns) {
    c.purpose = fn(c.purpose);
    if (c.valid && c.valid !== NO_EXPIRY) c.valid = fn(c.valid);
    for (const k of Object.keys(c.ifc || {})) {
      if (k === 'state' || k === 'since') continue;
      if (Array.isArray(c.ifc[k])) pairs(c.ifc[k]); else c.ifc[k] = fn(c.ifc[k]);
    }
  }
  for (const x of p.extraRules) { members(x.src); members(x.dst); if (x.valid !== NO_EXPIRY) x.valid = fn(x.valid); x.note = fn(x.note); }
  for (const t of Object.values(p.tickets)) { t.title = fn(t.title); t.by = fn(t.by); }
  for (const s of p.scenarios) s.label = fn(s.label);
  return p;
}
const texts = p => { const out = []; mapText(p, s => { out.push(s); return s; }); return out; };
const skeleton = p => mapText(p, () => '');

// Technical names that stay as they are in every language although they contain a German word
const PROPER = ['vpc-archiv', 'sg-archiv'];
// German words that must not be left in the English sample. Whole words, upper and lower case alike.
const GERMAN = ['und', 'oder', 'für', 'nicht', 'mit', 'über', 'aus', 'auf', 'bei', 'von', 'zum', 'zur', 'der', 'das', 'dem', 'den', 'ein', 'eine', 'ist', 'sind', 'wird',
  'nur', 'je', 'im', 'Uhr', 'Monat', 'Spitze', 'Gruppe', 'Regel', 'Netz', 'Zugriff', 'Verkehr', 'Anmeldung', 'Mitarbeiter', 'Archiv', 'Vertrag', 'Betrieb', 'Schnittstellen'];
// Beginnings of German words, such as Kunde, Kunden, Kundenportal or Bestell-DB, Bestellung
const GERMAN_STEMS = ['Kunde', 'Bestell', 'Auftr', 'Ereignis', 'Altbest', 'Beleg', 'Zahlung'];

describe('built-in samples', () => {
  it.each(['de', 'en'])('the %s sample loads without messages and without dropped entries', lang => {
    const raw = JSON.parse(TEXT[lang]);
    const {project, warnings} = load(lang);
    expect(warnings).toEqual([]);
    for (const l of LISTS) expect(project[l].map(x => x.id), l).toEqual(raw[l].map(x => x.id));
    expect(Object.keys(project.tickets)).toEqual(Object.keys(raw.tickets));
    expect(project.scenarios.map(s => s.conns)).toEqual(raw.scenarios.map(s => s.conns));
    expect(project.conns.filter(c => c.ifc)).toHaveLength(raw.conns.filter(c => c.ifc).length);
    expect(project.nodes).toHaveLength(22);
    expect(project.conns).toHaveLength(24);
  });

  it('both samples have the same ids in every list', () => {
    const de = load('de').project, en = load('en').project;
    for (const l of LISTS) expect(en[l].map(x => x.id), l).toEqual(de[l].map(x => x.id));
    expect(Object.keys(en.tickets)).toEqual(Object.keys(de.tickets));
  });

  it('both samples have the same positions and sizes', () => {
    const de = load('de').project, en = load('en').project;
    const box = l => l.map(o => [o.id, o.x, o.y, o.w, o.h]);
    expect(box(en.areas)).toEqual(box(de.areas));
    expect(box(en.nodes)).toEqual(box(de.nodes));
    expect(en.fws.map(f => [f.id, f.x, f.y, f.lbl, f.shape])).toEqual(de.fws.map(f => [f.id, f.x, f.y, f.lbl, f.shape]));
    expect(en.transitions).toEqual(de.transitions);
  });

  it('both samples have the same stored ids: kind, provider, role, type, status, criticality, contract and ticket state', () => {
    const de = load('de').project, en = load('en').project;
    const pick = (l, keys) => l.map(o => [o.id, ...keys.map(k => o[k])]);
    expect(pick(en.areas, ['kind', 'prov', 'role', 'seg', 'inline'])).toEqual(pick(de.areas, ['kind', 'prov', 'role', 'seg', 'inline']));
    expect(pick(en.nodes, ['type', 'ext', 'seg', 'crit'])).toEqual(pick(de.nodes, ['type', 'ext', 'seg', 'crit']));
    expect(pick(en.conns, ['from', 'to', 'status', 'ticket', 'per'])).toEqual(pick(de.conns, ['from', 'to', 'status', 'ticket', 'per']));
    expect(en.conns.map(c => c.ifc && c.ifc.state)).toEqual(de.conns.map(c => c.ifc && c.ifc.state));
    expect(pick(en.extraRules, ['fw', 'status', 'action', 'ticket'])).toEqual(pick(de.extraRules, ['fw', 'status', 'action', 'ticket']));
    expect(Object.values(en.tickets).map(t => t.state)).toEqual(Object.values(de.tickets).map(t => t.state));
    expect(en.extraRules.map(x => x.valid === NO_EXPIRY)).toEqual(de.extraRules.map(x => x.valid === NO_EXPIRY));
  });

  it('the samples differ in nothing but the texts a person typed', () => {
    // Covers everything else: addresses, ports, protocols, group and rule names, firewall names and vendors, dates
    expect(skeleton(load('en').project)).toEqual(skeleton(load('de').project));
    expect(texts(load('en').project)).toHaveLength(texts(load('de').project).length);
  });

  it('the English sample has no German left in its texts', () => {
    const all = texts(load('en').project);
    expect(all.filter(s => /[äöüÄÖÜß]/.test(s))).toEqual([]);
    const word = new RegExp(`(?<![\\p{L}\\p{N}])(${GERMAN.join('|')})(?![\\p{L}\\p{N}])`, 'iu');
    const stem = new RegExp(`(?<![\\p{L}\\p{N}])(${GERMAN_STEMS.join('|')})`, 'iu');
    const clean = s => PROPER.reduce((t, name) => t.split(name).join(''), s);
    expect(all.filter(s => word.test(clean(s)) || stem.test(clean(s)))).toEqual([]);
    // The check finds something in the German sample, so it is not blind
    expect(texts(load('de').project).filter(s => word.test(s) || stem.test(s)).length).toBeGreaterThan(100);
  });

  it('the English sample is laid out like the German one, one entry per line', () => {
    const de = TEXT.de.split('\n'), en = TEXT.en.split('\n');
    expect(en).toHaveLength(de.length);
    const start = l => l.slice(0, l.search(/[{[]|$/));
    expect(en.map(start)).toEqual(de.map(start));
  });

  it('the example files in examples/ match the samples', () => {
    expect(read(`../examples/kundenportal.${EXT}`)).toBe(serialize(load('de').project));
    expect(read(`../examples/customer-portal.${EXT}`)).toBe(serialize(load('en').project));
  });
});
