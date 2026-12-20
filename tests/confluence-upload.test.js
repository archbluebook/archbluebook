import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer } from 'node:http';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { confluencePackage } from '../src/core/confluence.js';
import { buildRules, computeRoutes } from '../src/core/routing.js';
import { parseArgs, pickLang, upload } from '../scripts/confluence-upload.mjs';
import { setLang } from '../src/core/i18n.js';
import { sample } from './helpers.js';

// The packages here are built in German (tests/setup.js), so their manifest asks the script for German messages.
// A mock Confluence with exactly the parts of the REST API the script uses.
// It checks the script's assumptions against each other, not against a real Confluence.
function fakeConfluence() {
  const db = {pages: new Map(), next: 100, calls: [], auth: new Set()};
  const view = p => ({id: p.id, type: 'page', title: p.title, version: {number: p.version, message: p.message}, ancestors: p.parent ? [{id: p.parent}] : [],
    metadata: {labels: {results: p.labels.map(name => ({name}))}}, body: {storage: {value: p.body, representation: 'storage'}}, _links: {webui: `/pages/${p.id}`}});
  const server = createServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c);
    const raw = Buffer.concat(chunks), url = new URL(req.url, 'http://x'), p = url.pathname.replace(/^\/rest\/api/, ''), q = url.searchParams;
    const send = (code, data) => { res.writeHead(code, {'Content-Type': 'application/json'}); res.end(JSON.stringify(data)); };
    db.calls.push(`${req.method} ${p}`); db.auth.add(req.headers.authorization);
    if (req.headers.authorization !== 'Bearer geheim') return send(401, {message: 'nicht angemeldet'});
    let m;
    if (req.method === 'GET' && p === '/space/ARCH') return send(200, {key: 'ARCH'});
    if (req.method === 'GET' && p.startsWith('/space/')) return send(404, {message: 'kein Bereich'});
    if (req.method === 'GET' && p === '/content') return send(200, {results: [...db.pages.values()].filter(x => x.title.toLowerCase() === q.get('title').toLowerCase()).map(view)});
    if (req.method === 'GET' && p === '/content/search') return send(200, {results: [...db.pages.values()].filter(x => x.labels.includes('archbluebook')).map(view)});
    if (req.method === 'POST' && p === '/content') {
      const b = JSON.parse(raw);
      if ([...db.pages.values()].some(x => x.title.toLowerCase() === b.title.toLowerCase())) return send(400, {message: 'Titel schon vergeben'});
      const page = {id: String(db.next++), title: b.title, version: 1, message: '', parent: b.ancestors ? String(b.ancestors[0].id) : '', labels: [], body: b.body.storage.value, files: new Map()};
      db.pages.set(page.id, page);
      return send(200, view(page));
    }
    if ((m = /^\/content\/(\d+)$/.exec(p)) && req.method === 'PUT') {
      const page = db.pages.get(m[1]), b = JSON.parse(raw);
      if (!page) return send(404, {message: 'keine Seite'});
      if (b.version.number !== page.version + 1) return send(409, {message: 'falsche Version'});
      Object.assign(page, {title: b.title, version: b.version.number, message: b.version.message, body: b.body.storage.value, parent: b.ancestors ? String(b.ancestors[0].id) : page.parent});
      return send(200, view(page));
    }
    if ((m = /^\/content\/(\d+)\/label$/.exec(p)) && req.method === 'POST') { const page = db.pages.get(m[1]); for (const l of JSON.parse(raw)) if (!page.labels.includes(l.name)) page.labels.push(l.name); return send(200, {results: []}); }
    if ((m = /^\/content\/(\d+)\/child\/attachment(?:\/(\d+)\/data)?$/.exec(p))) {
      const page = db.pages.get(m[1]);
      if (req.method === 'GET') { const f = page.files.get(q.get('filename')); return send(200, {results: f ? [{id: f.id, title: f.name, metadata: {comment: f.comment}, version: {number: f.version}}] : []}); }
      if (req.headers['x-atlassian-token'] !== 'nocheck') return send(403, {message: 'XSRF'});
      const form = await new Response(raw, {headers: {'content-type': req.headers['content-type']}}).formData(), file = form.get('file');
      const old = page.files.get(file.name);
      if (!!old !== !!m[2]) return send(400, {message: old ? 'Anhang gibt es schon' : 'Anhang fehlt'});
      page.files.set(file.name, {id: old ? old.id : String(db.next++), name: file.name, comment: form.get('comment'), version: old ? old.version + 1 : 1, size: file.size, type: file.type});
      return send(200, {results: []});
    }
    send(404, {message: `unbekannt: ${req.method} ${p}`});
  });
  return {db, server, listen: () => new Promise(r => server.listen(0, '127.0.0.1', () => r(`http://127.0.0.1:${server.address().port}`)))};
}

function unpack(m, prefix) {
  const R = computeRoutes(m), pack = confluencePackage(m, R, buildRules(m, R), {prefix, date: new Date(2026, 11, 19), script: '', project: '{"x":1}', csv: 'a;b',
    images: {overview: new Uint8Array([1, 2, 3]), deployment: new Uint8Array([4, 5]), deploymentSvg: '<svg/>'}});
  const root = mkdtempSync(path.join(tmpdir(), 'abb-conf-'));
  for (const f of pack.files) { const file = path.join(root, f.name); mkdirSync(path.dirname(file), {recursive: true}); writeFileSync(file, f.data); }
  return {dir: path.join(root, pack.folder), pack};
}

describe('Confluence upload script', () => {
  const fake = fakeConfluence();
  let url, first;
  const opts = extra => ({url, space: 'ARCH', token: 'geheim', ...extra});
  beforeAll(async () => { url = await fake.listen(); first = unpack(sample()); });
  afterAll(() => new Promise(r => fake.server.close(r)));

  it('reads the command line and the environment', () => {
    expect(parseArgs(['--url', 'https://a.example', '--space=ARCH', '--parent', 'Eine Seite', '--dry-run'], {CONFLUENCE_TOKEN: 't'})).toMatchObject({url: 'https://a.example', space: 'ARCH', parent: 'Eine Seite', dryRun: true, token: 't', adopt: false});
    expect(() => parseArgs(['--lang', 'de', '--adpot'])).toThrow(/Unbekannte Option/);
    expect(() => parseArgs(['--lang=de', '--url'])).toThrow(/fehlt der Wert/);
    expect(() => parseArgs(['--url'], {}, 'de')).toThrow(/fehlt der Wert/);
  });

  it('takes the language from --lang, then from the package, and rejects unknown ones', () => {
    expect(parseArgs(['--lang', 'en']).lang).toBe('en');
    expect(parseArgs(['--lang=de']).lang).toBe('de');
    expect(parseArgs([]).lang).toBe('');
    expect(() => parseArgs(['--lang', 'en', '--adpot'])).toThrow(/Unknown option: --adpot\. --help lists the options\./);
    expect(() => parseArgs(['--adpot', '--lang=en'])).toThrow(/Unknown option/);
    expect(() => parseArgs(['--adpot'], {}, 'en')).toThrow(/Unknown option/);
    expect(() => parseArgs(['--lang', 'en', '--url'])).toThrow(/The value after --url is missing/);
    expect(() => parseArgs(['--lang', 'fr'], {}, 'en')).toThrow(/--lang accepts only de and en, not "fr"/);
    expect(() => parseArgs(['--lang=fr'], {}, 'de')).toThrow(/--lang kennt nur de und en/);
    expect(pickLang('en', 'de')).toBe('en');
    expect(pickLang('', 'de')).toBe('de');
    expect(pickLang('xx', undefined, 'en')).toBe('en');
    expect(['de', 'en']).toContain(pickLang());
  });

  it('requires https, except on the local machine', async () => {
    await expect(upload({url: 'http://confluence.example.com', space: 'ARCH', token: 't', dir: first.dir})).rejects.toThrow(/https/);
  });

  it('a dry run changes nothing', async () => {
    const r = await upload(opts({dir: first.dir, dryRun: true}));
    expect(r.created).toHaveLength(first.pack.manifest.pages.length);
    expect(fake.db.pages.size).toBe(0);
    expect(fake.db.calls.every(c => c.startsWith('GET'))).toBe(true);
  });

  it('creates the page tree with labels, marker and attachments', async () => {
    const r = await upload(opts({dir: first.dir}));
    const pages = [...fake.db.pages.values()], by = t => pages.find(p => p.title === t), m = first.pack.manifest;
    expect(r.created).toHaveLength(m.pages.length);
    expect(r.warnings).toEqual([]);
    expect(pages).toHaveLength(m.pages.length);
    const root = by(m.pages[0].title);
    expect(root.parent).toBe('');
    for (const p of m.pages.slice(1)) expect(by(p.title).parent, p.title).toBe(by(m.pages.find(x => x.key === p.parent).title).id);
    for (const p of m.pages) { expect(by(p.title).labels).toEqual(expect.arrayContaining(p.labels)); expect(by(p.title).body).toMatch(/ac:name="anchor".*archbluebook-[0-9a-f]{16}/); }
    expect(by(m.pages[0].title).body).toContain(readFileSync(path.join(first.dir, m.pages[0].file), 'utf8'));
    expect([...root.files.keys()]).toEqual(['kundenportal-uebersicht.png', 'kundenportal.archbluebook']);
    expect(root.files.get('kundenportal-uebersicht.png')).toMatchObject({size: 3, type: 'image/png'});
    expect(r.files.uploaded).toHaveLength(5);
    expect(r.rootUrl).toBe(`${url}/pages/${root.id}`);
    expect([...fake.db.auth]).toEqual(['Bearer geheim']);
  });

  it('a second run with the same package changes nothing', async () => {
    const before = fake.db.calls.length;
    const r = await upload(opts({dir: first.dir}));
    expect(r.created).toEqual([]); expect(r.updated).toEqual([]);
    expect(r.unchanged).toHaveLength(first.pack.manifest.pages.length);
    expect(r.files.uploaded).toEqual([]);
    expect(fake.db.calls.slice(before).every(c => c.startsWith('GET'))).toBe(true);
  });

  it('after a model change: only affected pages are updated, removed ones are reported, new ones created', async () => {
    const m = sample();
    m.nodes[0].desc = 'Neu beschrieben.';
    const gone = m.nodes.find(n => !m.conns.some(c => c.from === n.id || c.to === n.id)) || m.nodes.at(-1);
    m.conns = m.conns.filter(c => c.from !== gone.id && c.to !== gone.id);
    m.nodes = m.nodes.filter(n => n !== gone);
    m.nodes.push({...structuredClone(m.nodes[0]), id: 'neu1', name: 'Ganz neuer Dienst'});
    const next = unpack(m), version = t => [...fake.db.pages.values()].find(p => p.title === t).version;
    const r = await upload(opts({dir: next.dir}));
    expect(r.created).toEqual(['Kundenportal, Produktion – Ganz neuer Dienst']);
    expect(r.updated).toContain(`Kundenportal, Produktion – ${m.nodes[0].name}`);
    expect(r.updated).toContain('Kundenportal, Produktion – Komponenten');
    // exactly what has the same text in the new package as in the old one stays unchanged
    const text = (pk, p) => readFileSync(path.join(pk.dir, p.file), 'utf8');
    const same = next.pack.manifest.pages.filter(p => { const old = first.pack.manifest.pages.find(x => x.title === p.title); return old && text(first, old) === text(next, p); }).map(p => p.title);
    expect(same.length).toBeGreaterThan(5);
    expect(r.unchanged).toEqual(same);
    // removed: the page of the component and that of its interface
    const stale = first.pack.manifest.pages.map(p => p.title).filter(t => !next.pack.manifest.pages.some(p => p.title === t));
    expect(stale).toContain(`Kundenportal, Produktion – ${gone.name}`);
    expect(r.stale).toEqual(stale);
    expect(version(`Kundenportal, Produktion – ${m.nodes[0].name}`)).toBe(3);
    expect(version(same[0])).toBe(2);
    expect(r.files.uploaded).toEqual([]);
  });

  it('attaches the tree below the given parent page and moves it there if needed', async () => {
    const res = await fetch(`${url}/rest/api/content`, {method: 'POST', headers: {Authorization: 'Bearer geheim', 'Content-Type': 'application/json'}, body: JSON.stringify({type: 'page', title: 'Architektur', space: {key: 'ARCH'}, body: {storage: {value: '', representation: 'storage'}}})});
    const parent = await res.json();
    const r = await upload(opts({dir: first.dir, parent: 'Architektur'}));
    expect([...fake.db.pages.values()].find(p => p.title === first.pack.manifest.pages[0].title).parent).toBe(parent.id);
    expect(r.updated).toContain(first.pack.manifest.pages[0].title);
    await expect(upload(opts({dir: first.dir, parent: 'Gibt es nicht'}))).rejects.toThrow(/Elternseite/);
  });

  it('does not overwrite a foreign page with the same title, except with --adopt', async () => {
    const other = unpack(sample(), 'Fremd');
    const title = other.pack.manifest.pages[2].title, auth = {Authorization: 'Bearer geheim', 'Content-Type': 'application/json'};
    await fetch(`${url}/rest/api/content`, {method: 'POST', headers: auth, body: JSON.stringify({type: 'page', title, space: {key: 'ARCH'}, body: {storage: {value: '<p>von Hand</p>', representation: 'storage'}}})});
    const count = fake.db.pages.size;
    await expect(upload(opts({dir: other.dir}))).rejects.toThrow(new RegExp(`nicht aus ArchBluebook stammen:\\n  ${title}`));
    expect(fake.db.pages.size).toBe(count);
    const r = await upload(opts({dir: other.dir, adopt: true}));
    expect(r.updated).toEqual([title]);
    expect([...fake.db.pages.values()].find(p => p.title === title).body).not.toContain('von Hand');
  });

  it('reports a wrong token, a missing space and a missing package clearly', async () => {
    await expect(upload(opts({dir: first.dir, token: 'falsch'}))).rejects.toThrow(/401 Token oder Benutzer stimmen nicht/);
    await expect(upload(opts({dir: first.dir, space: 'NIX'}))).rejects.toThrow(/Bereich „NIX“ gibt es/);
    await expect(upload(opts({dir: tmpdir()}))).rejects.toThrow(/manifest\.json/);
    await expect(upload({url, space: 'ARCH', dir: first.dir})).rejects.toThrow(/Token fehlt/);
  });

  it('speaks English for a package exported in English, and German again with --lang de', async () => {
    setLang('en');
    const en = unpack(sample(), 'EN');
    expect(en.pack.manifest.lang).toBe('en');
    expect(en.pack.manifest.pages[0].title).toBe('EN – Architecture');
    const lines = [], log = l => lines.push(l);
    const r = await upload(opts({dir: en.dir, dryRun: true}), {log});
    expect(r.created).toHaveLength(en.pack.manifest.pages.length);
    expect(lines[0]).toBe(`Confluence: ${url} (Data Center or Server), space ARCH, dry run without changes`);
    expect(lines[1]).toBe('  new        EN – Architecture');
    await expect(upload(opts({dir: en.dir, token: 'falsch'}))).rejects.toThrow(/401 Token or user is wrong/);
    await expect(upload(opts({dir: en.dir, space: 'NIX'}))).rejects.toThrow(/The space "NIX" does not exist/);
    await expect(upload(opts({dir: en.dir, parent: 'Gibt es nicht'}))).rejects.toThrow(/The parent page "Gibt es nicht" does not exist in the space ARCH/);
    await expect(upload({url, space: 'ARCH', dir: en.dir})).rejects.toThrow(/The token is missing/);
    await expect(upload({url: 'http://confluence.example.com', space: 'ARCH', token: 't', dir: en.dir})).rejects.toThrow(/must start with https:\/\//);
    // --lang wins over the language of the package, in both directions
    await expect(upload(opts({dir: en.dir, space: 'NIX', lang: 'de'}))).rejects.toThrow(/Bereich „NIX“ gibt es/);
    await expect(upload(opts({dir: first.dir, space: 'NIX', lang: 'en'}))).rejects.toThrow(/The space "NIX" does not exist/);
    const german = [];
    await upload(opts({dir: en.dir, dryRun: true, lang: 'de'}), {log: l => german.push(l)});
    expect(german[0]).toBe(`Confluence: ${url} (Data Center oder Server), Bereich ARCH, Probelauf ohne Änderungen`);
    expect(german[1]).toBe('  neu        EN – Architecture');
  });

  it('an English export of a model that is already in Confluence in German: translated titles become new pages, the others move', async () => {
    setLang('en');
    const en = unpack(sample()), m = en.pack.manifest, page = t => [...fake.db.pages.values()].find(p => p.title === t), full = t => `Kundenportal, Produktion – ${t}`;
    const sections = ['Architecture', 'Network zones', 'Components', 'Connections', 'Interfaces', 'Firewall clearances'].map(full), count = fake.db.pages.size;
    const before = page(full('Architektur')).version, node = sample().nodes[0].name;
    const r = await upload(opts({dir: en.dir}));
    expect(r.created).toEqual(sections);
    expect(r.unchanged).toEqual([]);
    expect(r.updated).toHaveLength(m.pages.length - sections.length);
    expect(fake.db.pages.size).toBe(count + sections.length);
    // same title in both languages: updated in place and moved below the English parent, with the labels of both languages
    expect(page(full(node)).parent).toBe(page(full('Components')).id);
    expect(page(full(node)).labels).toEqual(expect.arrayContaining(['archbluebook-komponente', 'archbluebook-component']));
    expect(page(full('Tickets')).parent).toBe(page(full('Firewall clearances')).id);
    // a title that differs only in case is the same page for Confluence: renamed in place
    expect(page(full('Deployment View'))).toBeUndefined();
    expect(page(full('Deployment view')).parent).toBe(page(full('Architecture')).id);
    // the German section pages stay as they were and are not reported
    for (const t of ['Architektur', 'Netzwerkzonen', 'Komponenten', 'Verbindungen', 'Schnittstellen', 'Firewall-Freigaben']) expect(page(full(t)), t).toBeTruthy();
    expect(page(full('Architektur')).version).toBe(before);
    expect(r.stale).toEqual([]);
    expect(r.warnings).toEqual([]);
  });
});
