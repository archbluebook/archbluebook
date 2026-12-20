import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import * as act from '../src/core/actions.js';
import { D, M, R, cn, connStatus, nd } from '../src/core/state.js';
import { emptyProject, serialize } from '../src/core/project.js';
import { createMcp, LEGACY, MODERN } from '../src/core/mcp.js';
import { sample } from './helpers.js';

const skill = readFileSync(new URL('../skills/architekturdokumentation/SKILL.md', import.meta.url), 'utf8');
const mcp = createMcp({version: '9.9.9', skill});
let nr = 0;
const rpc = async (method, params = {}, headers) => mcp.handle({jsonrpc: '2.0', id: ++nr, method, params}, headers);
const META = {'io.modelcontextprotocol/protocolVersion': MODERN[0], 'io.modelcontextprotocol/clientCapabilities': {}};
// Ein Werkzeug aufrufen: liefert das Ergebnis als Objekt, bei einem Fehler {error: Text}
async function call(name, args = {}) {
  const {body} = await rpc('tools/call', {name, arguments: args}), r = body.result, t = r.content[0].text;
  if (r.isError) return {error: t};
  try { return JSON.parse(t); } catch { return t; }
}

beforeEach(() => act.loadProject(emptyProject('Test')));

describe('Protokoll', () => {
  it('antwortet auf initialize in der Fassung des Clients', async () => {
    const {status, body} = await rpc('initialize', {protocolVersion: '2025-06-18', capabilities: {}, clientInfo: {name: 't', version: '1'}});
    expect(status).toBe(200);
    expect(body.result.protocolVersion).toBe('2025-06-18');
    expect(body.result.serverInfo).toMatchObject({name: 'archbluebook', version: '9.9.9'});
    expect(body.result.capabilities).toHaveProperty('tools');
    expect(body.result.instructions.length).toBeLessThan(4096);
    expect((await rpc('initialize', {protocolVersion: '1999-01-01'})).body.result.protocolVersion).toBe(LEGACY[0]);
  });

  it('nimmt Mitteilungen ohne Antwort an', async () => {
    expect(await mcp.handle({jsonrpc: '2.0', method: 'notifications/initialized'})).toEqual({status: 202, body: null});
  });

  it('lehnt Unbrauchbares und Unbekanntes ab', async () => {
    expect((await mcp.handle([1, 2])).status).toBe(400);
    expect((await rpc('gibt/es/nicht')).body.error.code).toBe(-32601);
    expect((await rpc('tools/call', {name: 'nix'})).body.error.code).toBe(-32602);
    expect((await rpc('resources/read', {uri: 'x://y'})).body.error.code).toBe(-32002);
  });

  it('nennt jedes Werkzeug mit Schema', async () => {
    const {tools} = (await rpc('tools/list')).body.result;
    expect(tools.map(t => t.name)).toEqual(['guide', 'get_model', 'add_areas', 'add_nodes', 'add_firewalls', 'add_connections', 'add_scenarios', 'update', 'remove', 'undo', 'get_image', 'export', 'new_project', 'open_project', 'save_project']);
    for (const t of tools) { expect(t.description.length).toBeGreaterThan(20); expect(t.inputSchema.type).toBe('object'); }
  });

  it('spricht die Fassung ohne Handshake', async () => {
    const d = await rpc('server/discover', {_meta: META}, {version: MODERN[0], method: 'server/discover'});
    expect(d.status).toBe(200);
    expect(d.body.result).toMatchObject({resultType: 'complete', supportedVersions: MODERN, cacheScope: 'private'});
    expect(d.body.result.capabilities.extensions).toHaveProperty(['io.modelcontextprotocol/skills']);
    expect(d.body.result._meta['io.modelcontextprotocol/serverInfo'].name).toBe('archbluebook');
    const l = (await rpc('tools/list', {_meta: META})).body.result;
    expect(l).toMatchObject({resultType: 'complete', ttlMs: 300000});
    expect((await rpc('tools/call', {_meta: META, name: 'get_model'})).body.result.resultType).toBe('complete');
    // initialize gehört zur alten Fassung, eine fremde Version und ein falscher Kopf werden abgewiesen
    expect((await rpc('initialize', {_meta: META})).status).toBe(404);
    const old = await rpc('tools/list', {_meta: {...META, 'io.modelcontextprotocol/protocolVersion': '2031-01-01'}});
    expect(old.status).toBe(400);
    expect(old.body.error).toMatchObject({code: -32022, data: {requested: '2031-01-01'}});
    expect((await rpc('tools/call', {_meta: META, name: 'get_model'}, {name: 'remove'})).body.error.code).toBe(-32020);
    expect((await rpc('resources/read', {_meta: META, uri: 'x://y'})).body.error.code).toBe(-32602);
  });
});

describe('Skill', () => {
  it('liefert den Skill als Werkzeug, Vorlage, Ressource und über die Skills-Erweiterung', async () => {
    expect(await call('guide')).toContain('# Architekturdokumentation mit ArchBluebook');
    const {prompts} = (await rpc('prompts/list')).body.result;
    expect(prompts.map(p => p.name)).toEqual(['architektur-erstellen', 'architektur-aktualisieren']);
    const msg = (await rpc('prompts/get', {name: 'architektur-erstellen', arguments: {umfang: 'services/'}})).body.result.messages[0].content.text;
    expect(msg).toContain('Umfang: services/.');
    expect(msg).toContain('## Neu erstellen');

    const {skills} = (await rpc('skills/list', {_meta: META})).body.result, s = skills[0];
    expect(s.uri).toBe('skill://architekturdokumentation/SKILL.md');
    expect(s.frontmatter.name).toBe('architekturdokumentation');
    expect(s.frontmatter.description).toMatch(/^Architekturdokumentation in ArchBluebook/);
    expect(s.resources).toHaveLength(1);
    expect(s.resources[0].digest).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(s.resources[0].size).toBe(Buffer.byteLength(skill));
    expect((await rpc('skills/get', {_meta: META, uri: s.uri})).body.result.skill).toEqual(s);
    const read = (await rpc('resources/read', {_meta: META, uri: s.uri})).body.result;
    expect(read.contents[0]).toEqual({uri: s.uri, mimeType: 'text/markdown', text: skill});
    expect((await rpc('resources/list')).body.result.resources.map(r => r.uri)).toEqual([s.uri, 'archbluebook://project']);
  });

  it('nennt in der Anleitung nur Werkzeuge, die es gibt', () => {
    const names = new Set(mcp.tools.map(t => t.name));
    const used = [...skill.matchAll(/`((?:get|add|new|open|save)_[a-z]+|update|remove|undo|export)`/g)].map(m => m[1]);
    expect(used.length).toBeGreaterThan(10);
    for (const u of used) expect(names.has(u), u).toBe(true);
  });
});

describe('Ein Modell aufbauen', () => {
  // Internet → DMZ → AWS, mit einem Cluster in AWS
  async function build() {
    const areas = await call('add_areas', {areas: [
      {kind: 'zone', prov: 'inet', label: 'Internet', w: 220, h: 200}, {kind: 'zone', prov: 'dmz', label: 'DMZ', sub: '10.10.0.0/24'},
      {kind: 'zone', prov: 'aws', label: 'AWS Produktion'}, {kind: 'cluster', label: 'EKS', in: 'AWS Produktion'}]});
    const nodes = await call('add_nodes', {nodes: [
      {type: 'actor', name: 'Kunde', in: 'Internet'}, {type: 'waf', name: 'WAF', in: 'DMZ', desc: 'Filtert Angriffe.', addresses: [['10.10.0.5', 'waf-01'], '10.10.0.6']},
      {type: 'service', name: 'Shop-API', tech: 'Spring Boot', in: 'EKS', owner: 'Team Shop', crit: 'hoch'}, {type: 'db', name: 'Shop-DB', in: 'AWS Produktion'}]});
    const fws = await call('add_firewalls', {firewalls: [{name: 'fw-perimeter', between: ['Internet', 'DMZ'], vendor: 'Palo Alto'}, {name: 'sg-shop', kind: 'Security Group', between: ['DMZ', 'AWS Produktion']}]});
    const conns = await call('add_connections', {connections: [
      {from: 'Kunde', to: 'WAF', purpose: 'Kundenzugriff'}, {from: 'WAF', to: 'Shop-API', port: '8443'}, {from: 'Shop-API', to: 'Shop-DB', proto: 'PostgreSQL', port: '5432'}]});
    return {areas, nodes, fws, conns};
  }

  it('legt Zonen, Komponenten, Firewalls und Verbindungen an und leitet die Regeln ab', async () => {
    const {areas, nodes, fws, conns} = await build();
    expect(areas.created.map(a => a.kind)).toEqual(['zone', 'zone', 'zone', 'cluster']);
    expect(nodes.created.map(n => n.zone)).toEqual([areas.created[0].id, areas.created[1].id, areas.created[2].id, areas.created[2].id]);
    expect(fws.created[0].between).toEqual(['Internet', 'DMZ']);
    expect(fws.notes.join(' ')).toContain('fw-perimeter steht jetzt zwischen Internet und DMZ');
    expect(conns.created.map(c => c.firewalls)).toEqual([['fw-perimeter'], ['sg-shop'], undefined]);
    expect(conns.created.map(c => c.status)).toEqual(['missing', 'missing', 'intra']);
    expect(conns.notes.join(' ')).toContain('Freigaben als Entwurf');
    expect(D.rules).toHaveLength(2);
    expect(M.nodes.find(n => n.name === 'WAF')).toMatchObject({desc: 'Filtert Angriffe.', grp: {m: [['10.10.0.5', 'waf-01'], ['10.10.0.6', '']]}});
    expect(M.nodes.find(n => n.name === 'Shop-API')).toMatchObject({owner: 'Team Shop', crit: 'hoch', tech: 'Spring Boot'});
    expect(cn(conns.created[2].id)).toMatchObject({proto: 'PostgreSQL', port: '5432'});
  });

  it('ordnet ohne Koordinaten überschneidungsfrei an', async () => {
    await build();
    const m = await call('get_model');
    expect(m.issues).toEqual([]);
    const zones = M.areas.filter(a => a.kind === 'zone');
    for (const a of zones) for (const b of zones) if (a !== b) expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
    const eks = M.areas.find(a => a.label === 'EKS'), aws = M.areas.find(a => a.label === 'AWS Produktion'), api = M.nodes.find(n => n.name === 'Shop-API'), db = M.nodes.find(n => n.name === 'Shop-DB');
    expect(eks.x >= aws.x && eks.y >= aws.y && eks.x + eks.w <= aws.x + aws.w && eks.y + eks.h <= aws.y + aws.h).toBe(true);
    expect(api.x > eks.x && api.x < eks.x + eks.w && api.y > eks.y && api.y < eks.y + eks.h).toBe(true);
    expect(db.x > eks.x && db.x < eks.x + eks.w && db.y > eks.y && db.y < eks.y + eks.h).toBe(false);   // nicht versehentlich im Cluster
    // die Firewall steht in der Lücke zwischen den Zonen
    const [inet, dmz] = zones, fw = M.fws[0];
    expect(fw.x).toBeGreaterThan(inet.x + inet.w);
    expect(fw.x).toBeLessThan(dmz.x);
  });

  it('lässt Flächen wachsen, wenn Komponenten nicht mehr hineinpassen', async () => {
    await call('add_areas', {areas: [{label: 'Klein', w: 200, h: 120}]});
    const r = await call('add_nodes', {nodes: Array.from({length: 7}, (_, i) => ({name: `Dienst ${i + 1}`, in: 'Klein'}))});
    expect(r.error).toBeUndefined();
    const a = M.areas[0];
    expect(M.nodes.every(n => n.seg === a.seg && n.x - 78 >= a.x && n.x + 78 <= a.x + a.w && n.y + 22 <= a.y + a.h)).toBe(true);
    expect((await call('get_model')).issues).toEqual([]);
  });

  it('rückt Nachbarn weiter, wenn eine Zone wächst', async () => {
    await call('add_areas', {areas: [{label: 'Links'}, {label: 'Rechts'}, {label: 'Unten', x: 40, y: 400}]});
    await call('add_firewalls', {firewalls: [{name: 'fw', between: ['Links', 'Rechts']}]});
    const [l, r, u] = M.areas, gap = r.x - l.x - l.w, fw = M.fws[0], off = fw.x - l.x - l.w, below = u.y - l.y - l.h;
    const res = await call('add_nodes', {nodes: Array.from({length: 9}, (_, i) => ({name: `Dienst ${i + 1}`, in: 'Links'}))});
    expect(res.issues).toBeUndefined();
    expect(l.w).toBeGreaterThan(400);
    expect(r.x - l.x - l.w).toBe(gap);          // Abstand zur rechten Zone wie vorher
    expect(fw.x - l.x - l.w).toBe(off);         // die Firewall steht weiter in der Lücke
    expect(u.y - l.y - l.h).toBe(below);
    expect(M.nodes.every(n => n.seg === l.seg)).toBe(true);
  });

  it('macht aus einem Aufruf einen Rückgängig-Schritt', async () => {
    await build();
    const before = serialize(M);
    await call('add_nodes', {nodes: [{name: 'A', in: 'DMZ'}, {name: 'B', in: 'DMZ'}, {name: 'C', in: 'DMZ'}]});
    expect(M.nodes).toHaveLength(7);
    expect(await call('undo')).toMatchObject({undone: 1});
    expect(serialize(M)).toBe(before);
  });

  it('ändert bei einem Fehler nichts', async () => {
    await build();
    const before = serialize(M), steps = act.canUndo();
    const r = await call('add_nodes', {nodes: [{name: 'Gut', in: 'DMZ'}, {name: 'Schlecht', in: 'Gibt es nicht'}]});
    expect(r.error).toContain('„Gibt es nicht“ gibt es nicht');
    expect(serialize(M)).toBe(before);
    expect(act.canUndo()).toBe(steps);
    expect((await call('add_nodes', {nodes: [{name: 'X', zone: 'DMZ'}]})).error).toContain('unbekanntes Feld „zone“');
    expect((await call('add_connections', {connections: [{from: 'Kunde', to: 'WAF', status: 'fertig'}]})).error).toContain('kennt nur');
    expect(serialize(M)).toBe(before);
  });

  it('meldet, was noch nicht stimmt', async () => {
    await call('add_areas', {areas: [{label: 'A'}, {label: 'B'}]});
    await call('add_nodes', {nodes: [{name: 'Eins', in: 'A'}, {name: 'Zwei', in: 'B'}, {name: 'Lose', x: 5000, y: 5000}]});
    const r = await call('add_connections', {connections: [{from: 'Eins', to: 'Zwei'}]});
    expect(r.created[0].status).toBe('nopath');
    expect(r.issues.join('\n')).toContain('gibt es keinen Übergang');
    expect(r.issues.join('\n')).toContain('„Lose“ liegt außerhalb aller Flächen');
    await call('add_firewalls', {firewalls: [{name: 'fw', between: ['A', 'B']}]});
    expect(connStatus(M.conns[0])).toBe('missing');
  });

  it('ändert, verschiebt und löscht', async () => {
    const {nodes, conns} = await build();
    const waf = nd(nodes.created[1].id), dmz = M.areas.find(a => a.label === 'DMZ'), x0 = waf.x, ax = dmz.x;
    const r = await call('update', {items: [
      {kind: 'project', set: {env: 'Produktion', modelVersion: '1.1'}},
      {kind: 'node', id: 'WAF', set: {name: 'Edge WAF', tech: 'F5'}},
      {kind: 'area', id: 'DMZ', set: {x: dmz.x, y: dmz.y + 400, sub: 'RZ'}},
      {kind: 'connection', id: conns.created[0].id, set: {status: 'ok', ticket: 'CHG0000001'}}]});
    expect(r.error).toBeUndefined();
    expect(M.meta).toMatchObject({env: 'Produktion', modelVersion: '1.1'});
    expect(waf).toMatchObject({name: 'Edge WAF', tech: 'F5', x: x0});
    expect(dmz.x).toBe(ax);
    expect(nd(waf.id).y).toBeGreaterThan(400);                    // die Komponente ist mit der Zone gewandert
    expect(M.tickets.CHG0000001).toBeTruthy();
    expect(connStatus(cn(conns.created[0].id))).toBe('ok');
    expect(R.get(conns.created[0].id).fws).toHaveLength(1);
    await call('remove', {items: [{kind: 'node', id: 'Edge WAF'}, {kind: 'firewall', id: 'sg-shop'}]});
    expect(M.nodes).toHaveLength(3);
    expect(M.conns).toHaveLength(1);
    expect(M.fws.map(f => f.name)).toEqual(['fw-perimeter']);
  });

  it('hängt mehrere Zonen an einen Verteilerknoten', async () => {
    await call('add_areas', {areas: [{label: 'A'}, {label: 'B'}, {label: 'C'}, {kind: 'junction', label: 'Transit'}]});
    await call('add_nodes', {nodes: [{name: 'a', in: 'A'}, {name: 'c', in: 'C'}]});
    await call('add_firewalls', {firewalls: ['A', 'B', 'C'].map(z => ({name: 'fw-' + z.toLowerCase(), between: [z, 'Transit']}))});
    const r = await call('add_connections', {connections: [{from: 'a', to: 'c'}]});
    expect(r.created[0].firewalls).toEqual(['fw-a', 'fw-c']);
  });

  it('legt Gruppen mit Rolle an, um Zonen herum und in einer Zone', async () => {
    const r = await call('add_areas', {areas: [
      {kind: 'group', role: 'az-sub', label: 'sub-shop-prod'}, {kind: 'zone', prov: 'azure', label: 'vnet-hub', in: 'sub-shop-prod'}, {kind: 'zone', prov: 'azure', label: 'vnet-shop', in: 'sub-shop-prod'},
      {kind: 'subzone', role: 'az-subnet', label: 'snet-app', in: 'vnet-shop'}, {kind: 'group', role: 'az-rg', label: 'rg-shop', in: 'vnet-shop'}]});
    expect(r.error).toBeUndefined();
    expect(r.created.map(a => a.role)).toEqual(['az-sub', undefined, undefined, 'az-subnet', 'az-rg']);
    await call('add_nodes', {nodes: [{name: 'Shop-API', in: 'rg-shop'}, {name: 'Bastion', in: 'vnet-hub'}]});
    const fw = await call('add_firewalls', {firewalls: [{name: 'fw-hub', between: ['vnet-hub', 'vnet-shop']}]});
    expect(fw.error).toBeUndefined();
    const m = await call('get_model'), by = Object.fromEntries(m.areas.map(a => [a.label, a]));
    expect(by['rg-shop']).toMatchObject({kind: 'group', role: 'az-rg', in: by['vnet-shop'].id});
    expect(by['vnet-shop'].in).toBe(by['sub-shop-prod'].id);
    // Die Gruppe ist keine Netzgrenze: Die Komponente darin zählt zur Zone
    expect(m.nodes.find(n => n.name === 'Shop-API').zone).toBe(by['vnet-shop'].id);
    expect(m.issues).toEqual([]);
    // Eine Rolle passt zu genau einer Art, und eine Zone liegt nicht in einer Zone
    expect((await call('add_areas', {areas: [{kind: 'cluster', role: 'az-rg', label: 'falsch'}]})).error).toMatch(/role/);
    expect((await call('add_areas', {areas: [{kind: 'zone', label: 'innen', in: 'vnet-hub'}]})).error).toMatch(/Gruppe/);
    expect((await call('add_firewalls', {firewalls: [{name: 'fw-x', between: ['rg-shop', 'vnet-hub']}]})).error).toMatch(/Gruppe/);
    expect((await call('update', {items: [{kind: 'area', id: 'rg-shop', set: {role: ''}}]})).error).toBeUndefined();
    expect(M.areas.find(a => a.label === 'rg-shop').role).toBeUndefined();
  });

  it('kennzeichnet Nachbarsysteme und schreibt Schnittstellenverträge', async () => {
    const {conns} = await build(), db = conns.created[2].id;
    const set = contract => call('update', {items: [{kind: 'connection', id: db, set: {contract}}]});
    // Der Akteur ist von Haus aus ein Nachbarsystem, seine Verbindung also eine Schnittstelle.
    let m = await call('get_model');
    expect(m.nodes.find(n => n.name === 'Kunde').external).toBe(true);
    expect(m.nodes.find(n => n.name === 'WAF').external).toBeUndefined();
    expect(m.connections.map(c => c.interface)).toEqual(['in', undefined, undefined]);
    // Ein Vertrag gehört nur an eine Schnittstelle.
    expect((await set({sla: '99,9 %'})).error).toContain('keine Schnittstelle');
    expect(cn(db).ifc).toBeFalsy();
    // In einem Aufruf: die Datenbank zum Nachbarsystem machen und den Vertrag schreiben.
    const users = [['svc-shop', 'lesen'], ['svc-shop', 'schreiben']], links = [['Vertrag', 'https://wiki.example/vertrag']];
    const r = await call('update', {items: [{kind: 'node', id: 'Shop-DB', set: {external: true}},
      {kind: 'connection', id: db, set: {contract: {state: 'agreed', since: '01.01.2026', team: 'DBA-Team', sla: '99,9 % im Monat', users, links}}}]});
    expect(r.error).toBeUndefined();
    expect(nd(cn(db).to).ext).toBe(true);
    expect(cn(db).ifc).toEqual({state: 'agreed', since: '01.01.2026', team: 'DBA-Team', sla: '99,9 % im Monat', users, links});
    m = await call('get_model');
    expect(m.connections.find(c => c.id === db)).toMatchObject({interface: 'out', contract: {state: 'agreed', team: 'DBA-Team'}});
    // Nur die genannten Felder ändern sich, ein leerer Text leert ein Feld.
    await set({sla: '', hours: 'Mo–Fr 8–18 Uhr'});
    expect(cn(db).ifc).toMatchObject({state: 'agreed', team: 'DBA-Team', hours: 'Mo–Fr 8–18 Uhr'});
    expect(cn(db).ifc.sla).toBeUndefined();
    // Unbekanntes und Unpassendes ändert nichts.
    expect((await set({preis: '1'})).error).toContain('unbekanntes Feld „preis“');
    expect((await set({state: 'fertig'})).error).toContain('draft, agreed, ended');
    expect((await set({hours: 'rund um die Uhr', users: 'svc'})).error).toContain('„users“');
    expect(cn(db).ifc.hours).toBe('Mo–Fr 8–18 Uhr');
    expect(await call('export', {format: 'interfaces'})).toContain('DBA-Team');
    // null nimmt den Vertrag weg, die Schnittstelle bleibt. Ein Schritt zurück bringt ihn wieder.
    await set(null);
    expect(cn(db).ifc).toBeFalsy();
    expect((await call('get_model')).connections.find(c => c.id === db).interface).toBe('out');
    await call('undo');
    expect(cn(db).ifc).toMatchObject({team: 'DBA-Team', hours: 'Mo–Fr 8–18 Uhr'});
    expect((await call('update', {items: [{kind: 'node', id: 'Shop-DB', set: {external: 'ja'}}]})).error).toContain('true oder false');
  });

  it('setzt die Firewall eines Teilnetzes auf dessen Seitenkante', async () => {
    await call('add_areas', {areas: [{label: 'Zone'}, {kind: 'subzone', label: 'Netz A', in: 'Zone'}, {kind: 'subzone', label: 'Netz B', in: 'Zone'}]});
    await call('add_nodes', {nodes: [{name: 'a1', in: 'Netz A'}, {name: 'a2', in: 'Netz A'}, {name: 'b', in: 'Netz B'}, {name: 'z', in: 'Zone'}]});
    const r = await call('add_firewalls', {firewalls: [{name: 'sg-a', between: ['Zone', 'Netz A']}, {name: 'sg-b', between: ['Netz B', 'Zone']}, {name: 'sg-a2', between: ['Zone', 'Netz A']}]});
    expect(r.error).toBeUndefined();
    const area = l => M.areas.find(a => a.label === l), fw = n => M.fws.find(f => f.name === n), zone = area('Zone');
    for (const [name, label] of [['sg-a', 'Netz A'], ['sg-b', 'Netz B'], ['sg-a2', 'Netz A']]) {
      const f = fw(name), a = area(label);
      // auf der linken oder rechten Kante, unterhalb des Titels
      expect(Math.min(Math.abs(f.x - a.x), Math.abs(f.x - a.x - a.w))).toBeLessThanOrEqual(5);
      expect(f.y).toBeGreaterThanOrEqual(a.y + 30);
      expect(f.y).toBeLessThanOrEqual(a.y + a.h);
      // in der Zone, auf keiner Komponente und auf keinem anderen Teilnetz
      expect(f.x - 24 >= zone.x && f.x + 24 <= zone.x + zone.w).toBe(true);
      expect(M.nodes.some(n => Math.abs(n.x - f.x) < 78 + 24 && Math.abs(n.y - f.y) < 22 + 24)).toBe(false);
      const other = area(label === 'Netz A' ? 'Netz B' : 'Netz A');
      expect(f.x + 24 > other.x && f.x - 24 < other.x + other.w && f.y + 24 > other.y && f.y - 24 < other.y + other.h).toBe(false);
    }
    expect(Math.abs(fw('sg-a').x - fw('sg-a2').x) >= 60 || Math.abs(fw('sg-a').y - fw('sg-a2').y) >= 60).toBe(true);
    expect((await call('get_model')).issues).toEqual([]);
  });

  it('liest das Beispielprojekt und exportiert', async () => {
    act.loadProject(sample());
    const m = await call('get_model');
    expect(m.nodes).toHaveLength(M.nodes.length);
    expect(m.connections.find(c => c.id === 'c1')).toMatchObject({from: 'kunde', to: 'waf', status: 'ok', firewalls: ['fwp']});
    expect(m.rules.total).toBe(D.rules.length);
    expect(m.connections.find(c => c.id === 'c17')).toMatchObject({interface: 'out', contract: {state: 'agreed', team: 'SAP Basis'}});
    expect(await call('export', {format: 'interfaces'})).toContain('# Schnittstellen Kundenportal');
    expect(await call('export', {format: 'markdown'})).toContain('# Kundenportal');
    expect(JSON.parse(JSON.stringify(await call('export', {format: 'project'}))).format).toBe('archbluebook');
    expect((await call('export', {format: 'svg'})).error).toContain('nur in der Desktop-App');
    expect((await call('get_image')).error).toContain('nur in der Desktop-App');
  });

  it('fragt vor einem neuen Projekt, wenn Änderungen ungespeichert sind', async () => {
    let answer = false, asked = 0;
    const m2 = createMcp({version: '1', skill, host: {guard: async () => { asked++; return answer; }}});
    const run = async (name, args) => (await m2.handle({jsonrpc: '2.0', id: 1, method: 'tools/call', params: {name, arguments: args}})).body.result;
    await run('add_areas', {areas: [{label: 'A'}]});
    expect((await run('new_project', {name: 'Neu'})).isError).toBe(true);
    expect(M.areas).toHaveLength(1);
    answer = true;
    expect((await run('new_project', {name: 'Neu', env: 'Test'})).isError).toBe(false);
    expect(asked).toBe(2);
    expect(M.meta).toMatchObject({name: 'Neu', env: 'Test'});
    expect(M.areas).toHaveLength(0);
  });
});
