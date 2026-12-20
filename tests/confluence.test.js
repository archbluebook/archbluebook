import { describe, expect, it } from 'vitest';
import { confluencePackage, confluencePages, defaultPrefix, pngSize, LABEL } from '../src/core/confluence.js';
import { buildRules, computeRoutes } from '../src/core/routing.js';
import { interfacesOf } from '../src/core/interfaces.js';
import { setLang } from '../src/core/i18n.js';
import { sample } from './helpers.js';

const derive = m => { const R = computeRoutes(m); return [m, R, buildRules(m, R)]; };
const [M, R, rules] = derive(sample());
const date = new Date(2026, 11, 19, 12, 0, 0);

// Checks that a page body is well-formed: tags close in the right order, no stray & or <.
function wellFormed(body) {
  const stack = [], text = body.replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '');
  const rest = text.replace(/<(\/?)([A-Za-z][\w:.-]*)((?:\s+[\w:.-]+="[^"<]*")*)\s*(\/?)>/g, (_, close, name, _attrs, self) => {
    if (self) return '';
    if (close) { if (stack.pop() !== name) throw new Error(`Marke </${name}> schließt falsch`); } else stack.push(name);
    return '';
  });
  if (stack.length) throw new Error(`Offene Marken: ${stack.join(', ')}`);
  if (/</.test(rest)) throw new Error('Loses < im Text');
  if (/&(?!(amp|lt|gt|quot|#39);)/.test(text)) throw new Error('Loses & im Text');
  return true;
}

describe('Confluence export: page tree', () => {
  const pages = confluencePages(M, R, rules, {date});
  const by = Object.fromEntries(pages.map(p => [p.key, p]));

  it('root, sections, one page per component and per firewall', () => {
    expect(pages[0]).toMatchObject({key: 'root', parent: null, title: 'Kundenportal, Produktion – Architektur'});
    for (const k of ['deployment', 'zones', 'nodes', 'conns', 'fws']) expect(by[k].parent).toBe('root');
    for (const n of M.nodes) expect(by['node:' + n.id]).toMatchObject({parent: 'nodes', title: `Kundenportal, Produktion – ${n.name}`});
    for (const f of M.fws) expect(by['fw:' + f.id].parent).toBe('fws');
    expect(by.tickets.parent).toBe('fws');
    expect(pages).toHaveLength(8 + M.nodes.length + M.fws.length + interfacesOf(M).length);
  });

  it('parents come before their children, titles are unique', () => {
    const seen = new Set();
    for (const p of pages) { if (p.parent) expect(seen.has(p.parent)).toBe(true); seen.add(p.key); }
    expect(new Set(pages.map(p => p.title.toLowerCase())).size).toBe(pages.length);
  });

  it('every page is well-formed and carries the label', () => {
    for (const p of pages) { expect(wellFormed(p.body), p.title).toBe(true); expect(p.labels).toContain(LABEL); }
    expect(by['node:' + M.nodes[0].id].labels).toContain(LABEL + '-komponente');
  });

  it('component page: description, connections linking to peer and firewall, status as a macro', () => {
    const c = M.conns.find(x => (R.get(x.id) || {fws: []}).fws.length), n = M.nodes.find(x => x.id === c.from), o = M.nodes.find(x => x.id === c.to);
    const body = by['node:' + n.id].body;
    expect(body).toContain('ac:name="details"');
    expect(body).toContain(`<ri:page ri:content-title="${by['node:' + o.id].title}"/>`);
    expect(body).toContain(`<ri:page ri:content-title="${by['fw:' + R.get(c.id).fws[0]].title}"/>`);
    expect(body).toContain('ac:name="status"');
    expect(body).toContain(n.grp.name);
  });

  it('interfaces: index with context diagram, one page per interface with the contract', () => {
    const ifs = interfacesOf(M), sap = ifs.find(i => i.other.name === 'SAP S/4HANA'), open = ifs.find(i => !i.conn.ifc);
    expect(by.ifcs).toMatchObject({parent: 'root', title: 'Kundenportal, Produktion – Schnittstellen'});
    for (const i of ifs) {
      expect(by['ifc:' + i.conn.id]).toMatchObject({parent: 'ifcs'});
      expect(by['ifc:' + i.conn.id].labels).toContain(LABEL + '-schnittstelle');
      expect(by.ifcs.body).toContain(`<ri:page ri:content-title="${by['ifc:' + i.conn.id].title}"/>`);
    }
    expect(by.root.body).toContain(`<ri:page ri:content-title="${by.ifcs.title}"/>`);
    // the contract: details from the model at the top, then the sections, users as a table
    const body = by['ifc:' + sap.conn.id].body;
    expect(by['ifc:' + sap.conn.id].title).toBe('Kundenportal, Produktion – SAP S/4HANA: Aufträge in SAP anlegen');
    expect(body).toContain('ac:name="details"');
    expect(body).toContain(`<ri:page ri:content-title="${by['node:' + sap.other.id].title}"/>`);
    expect(body).toContain(`<ri:page ri:content-title="${by['node:' + sap.ours.id].title}"/>`);
    for (const h of ['Partner', 'Support', 'Leistung', 'Mengen', 'Daten', 'Zugriff', 'Dokumente']) expect(body).toContain(`<h2>${h}</h2>`);
    expect(body).toContain('<th>Supportkanal</th><td>ServiceNow, Gruppe SAP-BASIS</td>');
    expect(body).toContain('<td><code>SVC_PORTAL_ERP</code></td>');
    expect(body).toContain('<ac:parameter ac:name="title">Vereinbart</ac:parameter>');
    // without a contract the page stays, the state is red
    expect(by['ifc:' + open.conn.id].body).toContain('noch keinen Vertrag');
    expect(by['ifc:' + open.conn.id].body).toContain('<ac:parameter ac:name="colour">Red</ac:parameter><ac:parameter ac:name="title">Vertrag fehlt</ac:parameter>');
  });

  it('without a neighboring system there is no „Schnittstellen“ page', () => {
    const m = sample();
    for (const n of m.nodes) n.ext = false;
    const ps = confluencePages(...derive(m), {date});
    expect(ps.some(p => p.key === 'ifcs' || p.key.startsWith('ifc:'))).toBe(false);
    expect(ps[0].body).not.toContain('<th>Schnittstellen</th>');
  });

  it('firewall page lists every rule of the firewall', () => {
    const f = M.fws[0], body = by['fw:' + f.id].body;
    for (const r of rules.filter(x => x.fw === f.id)) expect(body).toContain(`<code>${r.name}</code>`);
  });

  it('links only to pages that exist in the package', () => {
    const titles = new Set(pages.map(p => p.title));
    for (const p of pages) for (const m of p.body.matchAll(/ri:content-title="([^"]*)"/g)) expect(titles.has(m[1].replace(/&amp;/g, '&')), `${p.title} → ${m[1]}`).toBe(true);
  });

  it('escapes text from the model, also in links', () => {
    const m = sample();
    m.nodes[0].name = 'A & B <b>"C"</b> ]]>';
    m.nodes[0].desc = '<script>alert(1)</script>\u0001';
    const ps = confluencePages(...derive(m), {date});
    for (const p of ps) expect(wellFormed(p.body), p.title).toBe(true);
    const page = ps.find(p => p.key === 'node:' + m.nodes[0].id);
    expect(page.body).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(page.body).not.toContain('\u0001');
    expect(ps.find(p => p.key === 'nodes').body).toContain('ri:content-title="Kundenportal, Produktion – A &amp; B &lt;b&gt;&quot;C&quot;&lt;/b&gt; ]]&gt;"');
  });

  it('identical names get distinguishable titles', () => {
    const m = sample();
    m.nodes[1].name = m.nodes[0].name; m.nodes[2].name = 'Komponenten';
    const ps = confluencePages(...derive(m), {date});
    expect(new Set(ps.map(p => p.title.toLowerCase())).size).toBe(ps.length);
    expect(ps.find(p => p.key === 'nodes').title).toBe('Kundenportal, Produktion – Komponenten');
  });

  it('custom prefix and empty project', () => {
    expect(confluencePages(M, R, rules, {prefix: ' KP '})[0].title).toBe('KP – Architektur');
    const e = {...sample(), nodes: [], conns: [], fws: [], areas: [], segments: [], junctions: [], transitions: [], extraRules: [], tickets: {}, scenarios: []};
    const ps = confluencePages(...derive(e), {date});
    expect(ps.map(p => p.key)).toEqual(['root', 'deployment', 'zones', 'nodes', 'conns', 'fws']);
    for (const p of ps) expect(wellFormed(p.body)).toBe(true);
    expect(defaultPrefix({meta: {name: 'X', env: ''}})).toBe('X');
  });
});

describe('Confluence export: package', () => {
  // smallest PNG: only the header matters for the size
  const png = (w, h) => { const d = new Uint8Array(33); d.set([0x89, 0x50, 0x4E, 0x47, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]); new DataView(d.buffer).setUint32(16, w); new DataView(d.buffer).setUint32(20, h); return d; };
  const pack = confluencePackage(M, R, rules, {date, appVersion: '1.2.3', script: '// skript', project: '{}', csv: 'a;b',
    images: {overview: png(3000, 1600), context: png(2296, 1100), deployment: png(1800, 900), deploymentSvg: '<svg/>'}});
  const file = name => pack.files.find(f => f.name === `kundenportal-confluence/${name}`);

  it('names its language and carries the German instructions', () => {
    expect(JSON.parse(file('manifest.json').data).lang).toBe('de');
    expect(pack.readme).toBe('LIESMICH.txt');
    expect(file('README.txt')).toBeUndefined();
  });

  it('reads the image size from the PNG header', () => {
    expect(pngSize(png(640, 480))).toEqual({w: 640, h: 480});
    expect(pngSize(new Uint8Array(10))).toBe(null);
  });

  it('contains instructions, manifest, script, pages and attachments in one folder', () => {
    expect(pack.folder).toBe('kundenportal-confluence');
    for (const n of ['LIESMICH.txt', 'manifest.json', 'confluence-upload.mjs', 'anhaenge/kundenportal-uebersicht.png', 'anhaenge/kundenportal-deployment.png', 'anhaenge/kundenportal-deployment.svg', 'anhaenge/kundenportal.archbluebook', 'anhaenge/kundenportal-firewall-regeln.csv']) expect(file(n), n).toBeTruthy();
    expect(pack.files.every(f => f.name.startsWith('kundenportal-confluence/'))).toBe(true);
    expect(file('LIESMICH.txt').data).toContain('    Kundenportal, Produktion – Komponenten');
  });

  it('the manifest names file, parent page and attachments for every page, all present in the package', () => {
    const m = JSON.parse(file('manifest.json').data);
    expect(m).toMatchObject({format: 'archbluebook-confluence', version: 1, generator: 'ArchBluebook 1.2.3', label: LABEL});
    expect(m.pages[0].attachments).toEqual(['anhaenge/kundenportal-uebersicht.png', 'anhaenge/kundenportal.archbluebook']);
    for (const p of m.pages) { expect(file(p.file), p.file).toBeTruthy(); for (const a of p.attachments) expect(file(a), a).toBeTruthy(); }
    expect(new Set(m.pages.map(p => p.file)).size).toBe(m.pages.length);
  });

  it('images appear on the page with limited width', () => {
    const m = JSON.parse(file('manifest.json').data);
    expect(file(m.pages[0].file).data).toContain('<ac:image ac:width="1200"><ri:attachment ri:filename="kundenportal-uebersicht.png"/></ac:image>');
    expect(file(m.pages.find(p => p.key === 'deployment').file).data).toContain('<ac:image ac:width="900"><ri:attachment ri:filename="kundenportal-deployment.png"/></ac:image>');
    const ifcs = m.pages.find(p => p.key === 'ifcs');
    expect(ifcs.attachments).toEqual(['anhaenge/kundenportal-kontext.png']);
    expect(file(ifcs.file).data).toContain('<ac:image ac:width="1148"><ri:attachment ri:filename="kundenportal-kontext.png"/></ac:image>');
  });

  it('the package stays valid without images and script', () => {
    const p = confluencePackage(M, R, rules, {date});
    expect(p.files.some(f => f.name.includes('anhaenge/'))).toBe(false);
    expect(p.manifest.pages[0].attachments).toEqual([]);
    expect(p.files.find(f => f.name.endsWith('01-root.xml')).data).not.toContain('ac:image');
  });
});

describe('Confluence export in English', () => {
  const english = () => { setLang('en'); const pages = confluencePages(M, R, rules, {date}); return {pages, by: Object.fromEntries(pages.map(p => [p.key, p]))}; };

  it('page titles, labels and headings follow the language, names from the model stay', () => {
    const {pages, by} = english();
    expect(pages[0].title).toBe('Kundenportal, Produktion – Architecture');
    expect(['deployment', 'zones', 'nodes', 'conns', 'ifcs', 'fws', 'tickets'].map(k => by[k].title.split(' – ')[1])).toEqual(['Deployment view', 'Network zones', 'Components', 'Connections', 'Interfaces', 'Firewall clearances', 'Tickets']);
    for (const n of M.nodes) expect(by['node:' + n.id].title).toBe(`Kundenportal, Produktion – ${n.name}`);
    expect(by['node:' + M.nodes[0].id].labels).toEqual([LABEL, LABEL + '-component']);
    expect(by['ifc:' + interfacesOf(M)[0].conn.id].labels).toEqual([LABEL, LABEL + '-interface']);
    expect(by['fw:' + M.fws[0].id].labels).toEqual([LABEL, LABEL + '-firewall']);
    expect(by.root.body).toContain('ArchBluebook generates these pages from the architecture model (model v1.4), as of 2026-12-19.');
    for (const h of ['Key figures', 'Pages']) expect(by.root.body).toContain(`<h2>${h}</h2>`);
    expect(by.root.body).toContain('<th>Firewall rules</th>');
    expect(by.zones.body).toContain('<th>Zone</th><th>Kind</th><th>Provider</th><th>Network, location</th><th>Components</th>');
    for (const p of pages) { expect(wellFormed(p.body), p.title).toBe(true); expect(p.body, p.title).not.toMatch(/Erzeugt mit|Änderungen gehören/); }
    const titles = new Set(pages.map(p => p.title));
    for (const p of pages) for (const m of p.body.matchAll(/ri:content-title="([^"]*)"/g)) expect(titles.has(m[1].replace(/&amp;/g, '&')), `${p.title} → ${m[1]}`).toBe(true);
  });

  it('stored German values are shown in English: criticality, validity, ticket state, status', () => {
    const {by} = english();
    const n = M.nodes.find(x => x.crit === 'hoch');
    expect(by['node:' + n.id].body).toContain('<th>Criticality</th><td>high</td>');
    expect(by.nodes.body).toContain('<td>high</td>');
    expect(by.nodes.body).not.toMatch(/<td>(hoch|mittel|niedrig)<\/td>/);
    const fw = by['fw:' + M.fws[0].id].body;
    expect(fw).toContain('<td>no expiry</td>');
    expect(fw).not.toContain('unbefristet');
    expect(fw).toContain('<ac:parameter ac:name="title">Implemented</ac:parameter>');
    expect(by.tickets.body).toContain('<th>Ticket</th><th>Title</th><th>State</th><th>Date</th><th>Requested by</th><th>Rules</th>');
    expect(by.tickets.body).toMatch(/<td>(Implemented|In approval|Expired|No rule)<\/td>/);
    expect(by.tickets.body).not.toMatch(/<td>(Umgesetzt|In Genehmigung|Abgelaufen|Ohne Regel)<\/td>/);
    expect(by.fws.body).toContain('<th>Rules</th><th>Implemented</th><th>Requested</th><th>Ticket missing</th><th>Expired</th>');
  });

  it('the package names its language, with English instructions and file names', () => {
    setLang('en');
    const pack = confluencePackage(M, R, rules, {date, appVersion: '1.2.3', script: '// script', project: '{}', csv: 'a;b', images: {overview: new Uint8Array(3), context: new Uint8Array(3), deployment: new Uint8Array(3), deploymentSvg: '<svg/>'}});
    const file = name => pack.files.find(f => f.name === `kundenportal-confluence/${name}`);
    expect(pack.manifest.lang).toBe('en');
    expect(JSON.parse(file('manifest.json').data).lang).toBe('en');
    expect(pack.readme).toBe('README.txt');
    expect(file('LIESMICH.txt')).toBeUndefined();
    expect(file('README.txt').data).toContain('Kundenportal, Produktion – Architecture\nConfluence package, generated with ArchBluebook 1.2.3 on 2026-12-19.\n');
    expect(file('README.txt').data).toContain('    Kundenportal, Produktion – Components');
    expect(file('README.txt').data).toContain('Every generated page carries the label "archbluebook".');
    for (const n of ['attachments/kundenportal-overview.png', 'attachments/kundenportal-context.png', 'attachments/kundenportal-deployment.png', 'attachments/kundenportal-firewall-rules.csv', 'attachments/kundenportal.archbluebook', 'pages/01-root.xml']) expect(file(n), n).toBeTruthy();
    expect(pack.manifest.pages[0]).toMatchObject({file: 'pages/01-root.xml', attachments: ['attachments/kundenportal-overview.png', 'attachments/kundenportal.archbluebook']});
    expect(pack.files.some(f => /seiten\/|anhaenge\//.test(f.name))).toBe(false);
  });
});
