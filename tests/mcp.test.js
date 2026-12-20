import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it } from 'vitest';
import * as act from '../src/core/actions.js';
import { D, M, R, cn, connStatus, nd } from '../src/core/state.js';
import { emptyProject, serialize } from '../src/core/project.js';
import { createMcp, LEGACY, MODERN } from '../src/core/mcp.js';
import { FW_LBL, ROLES, TYPES } from '../src/core/catalog.js';
import { setLang } from '../src/core/i18n.js';
import { sample } from './helpers.js';

const skill = readFileSync(new URL('../skills/architecture-documentation/SKILL.md', import.meta.url), 'utf8');
const mcp = createMcp({version: '9.9.9', skill});
let nr = 0;
const rpc = async (method, params = {}, headers) => mcp.handle({jsonrpc: '2.0', id: ++nr, method, params}, headers);
const META = {'io.modelcontextprotocol/protocolVersion': MODERN[0], 'io.modelcontextprotocol/clientCapabilities': {}};
// Call a tool: returns the result as an object, on an error {error: text}
async function call(name, args = {}) {
  const {body} = await rpc('tools/call', {name, arguments: args}), r = body.result, t = r.content[0].text;
  if (r.isError) return {error: t};
  try { return JSON.parse(t); } catch { return t; }
}

beforeEach(() => act.loadProject(emptyProject('Test')));

describe('protocol', () => {
  it('replies to initialize in the protocol version of the client', async () => {
    const {status, body} = await rpc('initialize', {protocolVersion: '2025-06-18', capabilities: {}, clientInfo: {name: 't', version: '1'}});
    expect(status).toBe(200);
    expect(body.result.protocolVersion).toBe('2025-06-18');
    expect(body.result.serverInfo).toMatchObject({name: 'archbluebook', version: '9.9.9'});
    expect(body.result.capabilities).toHaveProperty('tools');
    expect(body.result.instructions.length).toBeLessThan(4096);
    expect((await rpc('initialize', {protocolVersion: '1999-01-01'})).body.result.protocolVersion).toBe(LEGACY[0]);
  });

  it('accepts notifications without a reply', async () => {
    expect(await mcp.handle({jsonrpc: '2.0', method: 'notifications/initialized'})).toEqual({status: 202, body: null});
  });

  it('rejects invalid and unknown requests', async () => {
    expect((await mcp.handle([1, 2])).status).toBe(400);
    expect((await rpc('gibt/es/nicht')).body.error.code).toBe(-32601);
    expect((await rpc('tools/call', {name: 'nix'})).body.error.code).toBe(-32602);
    expect((await rpc('resources/read', {uri: 'x://y'})).body.error.code).toBe(-32002);
  });

  it('lists every tool with a schema', async () => {
    const {tools} = (await rpc('tools/list')).body.result;
    expect(tools.map(t => t.name)).toEqual(['guide', 'get_model', 'add_areas', 'add_nodes', 'add_firewalls', 'add_connections', 'add_scenarios', 'update', 'remove', 'undo', 'get_image', 'export', 'new_project', 'open_project', 'save_project']);
    for (const t of tools) { expect(t.description.length).toBeGreaterThan(20); expect(t.inputSchema.type).toBe('object'); }
  });

  it('speaks the protocol version without a handshake', async () => {
    const d = await rpc('server/discover', {_meta: META}, {version: MODERN[0], method: 'server/discover'});
    expect(d.status).toBe(200);
    expect(d.body.result).toMatchObject({resultType: 'complete', supportedVersions: MODERN, cacheScope: 'private'});
    expect(d.body.result.capabilities.extensions).toHaveProperty(['io.modelcontextprotocol/skills']);
    expect(d.body.result._meta['io.modelcontextprotocol/serverInfo'].name).toBe('archbluebook');
    const l = (await rpc('tools/list', {_meta: META})).body.result;
    expect(l).toMatchObject({resultType: 'complete', ttlMs: 300000});
    expect((await rpc('tools/call', {_meta: META, name: 'get_model'})).body.result.resultType).toBe('complete');
    // initialize belongs to the old version; an unknown version and a wrong header are rejected
    expect((await rpc('initialize', {_meta: META})).status).toBe(404);
    const old = await rpc('tools/list', {_meta: {...META, 'io.modelcontextprotocol/protocolVersion': '2031-01-01'}});
    expect(old.status).toBe(400);
    expect(old.body.error).toMatchObject({code: -32022, data: {requested: '2031-01-01'}});
    expect((await rpc('tools/call', {_meta: META, name: 'get_model'}, {name: 'remove'})).body.error.code).toBe(-32020);
    expect((await rpc('resources/read', {_meta: META, uri: 'x://y'})).body.error.code).toBe(-32602);
  });
});

describe('skill', () => {
  it('provides the skill as a tool, prompt, resource and through the skills extension', async () => {
    expect(await call('guide')).toContain('# Architecture documentation with ArchBluebook');
    const {prompts} = (await rpc('prompts/list')).body.result;
    expect(prompts.map(p => p.name)).toEqual(['create-architecture', 'update-architecture']);
    expect(prompts.map(p => p.arguments.map(a => a.name))).toEqual([['scope'], ['scope']]);
    const msg = (await rpc('prompts/get', {name: 'create-architecture', arguments: {scope: 'services/'}})).body.result.messages[0].content.text;
    expect(msg).toContain('Scope: services/.');
    expect(msg).toContain('## Creating from scratch');
    expect((await rpc('prompts/get', {name: 'architektur-erstellen'})).body.error.code).toBe(-32602);

    const {skills} = (await rpc('skills/list', {_meta: META})).body.result, s = skills[0];
    expect(s.uri).toBe('skill://architecture-documentation/SKILL.md');
    expect(s.frontmatter.name).toBe('architecture-documentation');
    expect(s.frontmatter.description).toMatch(/^Create or update architecture documentation in ArchBluebook/);
    // German trigger phrases stay, so that the skill still triggers for German-speaking users
    expect(s.frontmatter.description).toContain('„Architekturdokumentation aktualisieren“');
    expect(s.resources).toHaveLength(1);
    expect(s.resources[0].digest).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(s.resources[0].size).toBe(Buffer.byteLength(skill));
    expect((await rpc('skills/get', {_meta: META, uri: s.uri})).body.result.skill).toEqual(s);
    const read = (await rpc('resources/read', {_meta: META, uri: s.uri})).body.result;
    expect(read.contents[0]).toEqual({uri: s.uri, mimeType: 'text/markdown', text: skill});
    expect((await rpc('resources/list')).body.result.resources.map(r => r.uri)).toEqual([s.uri, 'archbluebook://project']);
  });

  it('mentions only existing tools in the instructions', () => {
    const names = new Set(mcp.tools.map(t => t.name));
    const used = [...skill.matchAll(/`((?:get|add|new|open|save)_[a-z]+|update|remove|undo|export)`/g)].map(m => m[1]);
    expect(used.length).toBeGreaterThan(10);
    for (const u of used) expect(names.has(u), u).toBe(true);
  });
});

describe('building a model', () => {
  // Internet → DMZ → AWS, with a cluster in AWS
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

  it('creates zones, components, firewalls and connections and derives the rules', async () => {
    const {areas, nodes, fws, conns} = await build();
    expect(areas.created.map(a => a.kind)).toEqual(['zone', 'zone', 'zone', 'cluster']);
    expect(nodes.created.map(n => n.zone)).toEqual([areas.created[0].id, areas.created[1].id, areas.created[2].id, areas.created[2].id]);
    expect(fws.created[0].between).toEqual(['Internet', 'DMZ']);
    expect(fws.notes).toBeUndefined();          // nothing that existed before took another route
    expect(conns.created.map(c => c.firewalls)).toEqual([['fw-perimeter'], ['sg-shop'], undefined]);
    expect(conns.created.map(c => c.status)).toEqual(['missing', 'missing', 'intra']);
    expect(conns.notes).toBeUndefined();
    expect(D.rules).toHaveLength(2);
    expect(M.nodes.find(n => n.name === 'WAF')).toMatchObject({desc: 'Filtert Angriffe.', grp: {m: [['10.10.0.5', 'waf-01'], ['10.10.0.6', '']]}});
    expect(M.nodes.find(n => n.name === 'Shop-API')).toMatchObject({owner: 'Team Shop', crit: 'hoch', tech: 'Spring Boot'});
    expect(cn(conns.created[2].id)).toMatchObject({proto: 'PostgreSQL', port: '5432'});
  });

  it('lays out without overlaps when no coordinates are given', async () => {
    await build();
    const m = await call('get_model');
    expect(m.issues).toEqual([]);
    const zones = M.areas.filter(a => a.kind === 'zone');
    for (const a of zones) for (const b of zones) if (a !== b) expect(a.x + a.w <= b.x || b.x + b.w <= a.x || a.y + a.h <= b.y || b.y + b.h <= a.y).toBe(true);
    const eks = M.areas.find(a => a.label === 'EKS'), aws = M.areas.find(a => a.label === 'AWS Produktion'), api = M.nodes.find(n => n.name === 'Shop-API'), db = M.nodes.find(n => n.name === 'Shop-DB');
    expect(eks.x >= aws.x && eks.y >= aws.y && eks.x + eks.w <= aws.x + aws.w && eks.y + eks.h <= aws.y + aws.h).toBe(true);
    expect(api.x > eks.x && api.x < eks.x + eks.w && api.y > eks.y && api.y < eks.y + eks.h).toBe(true);
    expect(db.x > eks.x && db.x < eks.x + eks.w && db.y > eks.y && db.y < eks.y + eks.h).toBe(false);   // not accidentally inside the cluster
    // the firewall sits in the gap between the zones
    const [inet, dmz] = zones, fw = M.fws[0];
    expect(fw.x).toBeGreaterThan(inet.x + inet.w);
    expect(fw.x).toBeLessThan(dmz.x);
  });

  it('grows areas when components no longer fit', async () => {
    await call('add_areas', {areas: [{label: 'Klein', w: 200, h: 120}]});
    const r = await call('add_nodes', {nodes: Array.from({length: 7}, (_, i) => ({name: `Dienst ${i + 1}`, in: 'Klein'}))});
    expect(r.error).toBeUndefined();
    const a = M.areas[0];
    expect(M.nodes.every(n => n.seg === a.seg && n.x - 78 >= a.x && n.x + 78 <= a.x + a.w && n.y + 22 <= a.y + a.h)).toBe(true);
    expect((await call('get_model')).issues).toEqual([]);
  });

  it('shifts neighbors when a zone grows', async () => {
    await call('add_areas', {areas: [{label: 'Links'}, {label: 'Rechts'}, {label: 'Unten', x: 40, y: 400}]});
    await call('add_firewalls', {firewalls: [{name: 'fw', between: ['Links', 'Rechts']}]});
    const [l, r, u] = M.areas, gap = r.x - l.x - l.w, fw = M.fws[0], off = fw.x - l.x - l.w, below = u.y - l.y - l.h;
    const res = await call('add_nodes', {nodes: Array.from({length: 9}, (_, i) => ({name: `Dienst ${i + 1}`, in: 'Links'}))});
    expect(res.issues).toBeUndefined();
    expect(l.w).toBeGreaterThan(400);
    expect(r.x - l.x - l.w).toBe(gap);          // gap to the right zone as before
    expect(fw.x - l.x - l.w).toBe(off);         // the firewall still sits in the gap
    expect(u.y - l.y - l.h).toBe(below);
    expect(M.nodes.every(n => n.seg === l.seg)).toBe(true);
  });

  it('turns one call into one undo step', async () => {
    await build();
    const before = serialize(M);
    await call('add_nodes', {nodes: [{name: 'A', in: 'DMZ'}, {name: 'B', in: 'DMZ'}, {name: 'C', in: 'DMZ'}]});
    expect(M.nodes).toHaveLength(7);
    expect(await call('undo')).toMatchObject({undone: 1});
    expect(serialize(M)).toBe(before);
  });

  it('changes nothing on an error', async () => {
    await build();
    const before = serialize(M), steps = act.canUndo();
    const r = await call('add_nodes', {nodes: [{name: 'Gut', in: 'DMZ'}, {name: 'Schlecht', in: 'Gibt es nicht'}]});
    expect(r.error).toContain('Area "Gibt es nicht" does not exist');
    expect(serialize(M)).toBe(before);
    expect(act.canUndo()).toBe(steps);
    expect((await call('add_nodes', {nodes: [{name: 'X', zone: 'DMZ'}]})).error).toContain('unknown field "zone"');
    expect((await call('add_connections', {connections: [{from: 'Kunde', to: 'WAF', status: 'fertig'}]})).error).toContain('"status" only accepts: ok, pending, missing, expired');
    expect(serialize(M)).toBe(before);
  });

  it('reports what is not right yet', async () => {
    await call('add_areas', {areas: [{label: 'A'}, {label: 'B'}]});
    await call('add_nodes', {nodes: [{name: 'Eins', in: 'A'}, {name: 'Zwei', in: 'B'}, {name: 'Lose', x: 5000, y: 5000}]});
    const r = await call('add_connections', {connections: [{from: 'Eins', to: 'Zwei'}]});
    expect(r.created[0].status).toBe('nopath');
    expect(r.issues.join('\n')).toContain('Eins → Zwei: there is no crossing between "A" and "B"');
    expect(r.issues.join('\n')).toContain('"Lose" lies outside all areas');
    const fw = await call('add_firewalls', {firewalls: [{name: 'fw', between: ['A', 'B']}]});
    expect(connStatus(M.conns[0])).toBe('missing');
    // the firewall changed the route of a connection that existed before: the reply says so
    expect(fw.notes).toEqual([`Eins → Zwei (${M.conns[0].id}) now passes fw. Status: missing.`]);
    expect(fw.issues.join('\n')).not.toContain('no crossing');
  });

  it('updates, moves and deletes', async () => {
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
    expect(nd(waf.id).y).toBeGreaterThan(400);                    // the component moved along with the zone
    expect(M.tickets.CHG0000001).toBeTruthy();
    expect(connStatus(cn(conns.created[0].id))).toBe('ok');
    expect(R.get(conns.created[0].id).fws).toHaveLength(1);
    await call('remove', {items: [{kind: 'node', id: 'Edge WAF'}, {kind: 'firewall', id: 'sg-shop'}]});
    expect(M.nodes).toHaveLength(3);
    expect(M.conns).toHaveLength(1);
    expect(M.fws.map(f => f.name)).toEqual(['fw-perimeter']);
  });

  it('attaches several zones to a junction', async () => {
    await call('add_areas', {areas: [{label: 'A'}, {label: 'B'}, {label: 'C'}, {kind: 'junction', label: 'Transit'}]});
    await call('add_nodes', {nodes: [{name: 'a', in: 'A'}, {name: 'c', in: 'C'}]});
    await call('add_firewalls', {firewalls: ['A', 'B', 'C'].map(z => ({name: 'fw-' + z.toLowerCase(), between: [z, 'Transit']}))});
    const r = await call('add_connections', {connections: [{from: 'a', to: 'c'}]});
    expect(r.created[0].firewalls).toEqual(['fw-a', 'fw-c']);
  });

  it('creates groups with a role, around zones and inside a zone', async () => {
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
    // The group is not a network boundary: the component inside counts as part of the zone
    expect(m.nodes.find(n => n.name === 'Shop-API').zone).toBe(by['vnet-shop'].id);
    expect(m.issues).toEqual([]);
    // A role fits exactly one kind, and a zone does not lie inside a zone
    expect((await call('add_areas', {areas: [{kind: 'cluster', role: 'az-rg', label: 'falsch'}]})).error).toMatch(/role/);
    expect((await call('add_areas', {areas: [{kind: 'zone', label: 'innen', in: 'vnet-hub'}]})).error).toMatch(/a zone lies in a group at most/);
    expect((await call('add_firewalls', {firewalls: [{name: 'fw-x', between: ['rg-shop', 'vnet-hub']}]})).error).toMatch(/"rg-shop" is a group/);
    expect((await call('update', {items: [{kind: 'area', id: 'rg-shop', set: {role: ''}}]})).error).toBeUndefined();
    expect(M.areas.find(a => a.label === 'rg-shop').role).toBeUndefined();
  });

  it('marks neighboring systems and writes interface contracts', async () => {
    const {conns} = await build(), db = conns.created[2].id;
    const set = contract => call('update', {items: [{kind: 'connection', id: db, set: {contract}}]});
    // The actor is a neighboring system by default, so its connection is an interface.
    let m = await call('get_model');
    expect(m.nodes.find(n => n.name === 'Kunde').external).toBe(true);
    expect(m.nodes.find(n => n.name === 'WAF').external).toBeUndefined();
    expect(m.connections.map(c => c.interface)).toEqual(['in', undefined, undefined]);
    // A contract belongs only on an interface.
    expect((await set({sla: '99,9 %'})).error).toContain('is not an interface');
    expect(cn(db).ifc).toBeFalsy();
    // In one call: turn the database into a neighboring system and write the contract.
    const users = [['svc-shop', 'lesen'], ['svc-shop', 'schreiben']], links = [['Vertrag', 'https://wiki.example/vertrag']];
    const r = await call('update', {items: [{kind: 'node', id: 'Shop-DB', set: {external: true}},
      {kind: 'connection', id: db, set: {contract: {state: 'agreed', since: '01.01.2026', team: 'DBA-Team', sla: '99,9 % im Monat', users, links}}}]});
    expect(r.error).toBeUndefined();
    expect(nd(cn(db).to).ext).toBe(true);
    expect(cn(db).ifc).toEqual({state: 'agreed', since: '01.01.2026', team: 'DBA-Team', sla: '99,9 % im Monat', users, links});
    m = await call('get_model');
    expect(m.connections.find(c => c.id === db)).toMatchObject({interface: 'out', contract: {state: 'agreed', team: 'DBA-Team'}});
    // Only the named fields change; an empty string clears a field.
    await set({sla: '', hours: 'Mo–Fr 8–18 Uhr'});
    expect(cn(db).ifc).toMatchObject({state: 'agreed', team: 'DBA-Team', hours: 'Mo–Fr 8–18 Uhr'});
    expect(cn(db).ifc.sla).toBeUndefined();
    // Unknown and unsuitable input changes nothing.
    expect((await set({preis: '1'})).error).toContain('unknown field "preis"');
    expect((await set({state: 'fertig'})).error).toContain('draft, agreed, ended');
    expect((await set({hours: 'rund um die Uhr', users: 'svc'})).error).toContain('"users"');
    expect(cn(db).ifc.hours).toBe('Mo–Fr 8–18 Uhr');
    expect(await call('export', {format: 'interfaces'})).toContain('DBA-Team');
    // null removes the contract, the interface stays. One undo step brings it back.
    await set(null);
    expect(cn(db).ifc).toBeFalsy();
    expect((await call('get_model')).connections.find(c => c.id === db).interface).toBe('out');
    await call('undo');
    expect(cn(db).ifc).toMatchObject({team: 'DBA-Team', hours: 'Mo–Fr 8–18 Uhr'});
    expect((await call('update', {items: [{kind: 'node', id: 'Shop-DB', set: {external: 'ja'}}]})).error).toContain('"external" is true or false');
  });

  it('places the firewall of a subnet on its side edge', async () => {
    await call('add_areas', {areas: [{label: 'Zone'}, {kind: 'subzone', label: 'Netz A', in: 'Zone'}, {kind: 'subzone', label: 'Netz B', in: 'Zone'}]});
    await call('add_nodes', {nodes: [{name: 'a1', in: 'Netz A'}, {name: 'a2', in: 'Netz A'}, {name: 'b', in: 'Netz B'}, {name: 'z', in: 'Zone'}]});
    const r = await call('add_firewalls', {firewalls: [{name: 'sg-a', between: ['Zone', 'Netz A']}, {name: 'sg-b', between: ['Netz B', 'Zone']}, {name: 'sg-a2', between: ['Zone', 'Netz A']}]});
    expect(r.error).toBeUndefined();
    const area = l => M.areas.find(a => a.label === l), fw = n => M.fws.find(f => f.name === n), zone = area('Zone');
    for (const [name, label] of [['sg-a', 'Netz A'], ['sg-b', 'Netz B'], ['sg-a2', 'Netz A']]) {
      const f = fw(name), a = area(label);
      // on the left or right edge, below the title
      expect(Math.min(Math.abs(f.x - a.x), Math.abs(f.x - a.x - a.w))).toBeLessThanOrEqual(5);
      expect(f.y).toBeGreaterThanOrEqual(a.y + 30);
      expect(f.y).toBeLessThanOrEqual(a.y + a.h);
      // inside the zone, not on any component and not on any other subnet
      expect(f.x - 24 >= zone.x && f.x + 24 <= zone.x + zone.w).toBe(true);
      expect(M.nodes.some(n => Math.abs(n.x - f.x) < 78 + 24 && Math.abs(n.y - f.y) < 22 + 24)).toBe(false);
      const other = area(label === 'Netz A' ? 'Netz B' : 'Netz A');
      expect(f.x + 24 > other.x && f.x - 24 < other.x + other.w && f.y + 24 > other.y && f.y - 24 < other.y + other.h).toBe(false);
    }
    expect(Math.abs(fw('sg-a').x - fw('sg-a2').x) >= 60 || Math.abs(fw('sg-a').y - fw('sg-a2').y) >= 60).toBe(true);
    expect((await call('get_model')).issues).toEqual([]);
  });

  it('reads the sample project and exports', async () => {
    act.loadProject(sample());
    const m = await call('get_model');
    expect(m.nodes).toHaveLength(M.nodes.length);
    expect(m.connections.find(c => c.id === 'c1')).toMatchObject({from: 'kunde', to: 'waf', status: 'ok', firewalls: ['fwp']});
    expect(m.rules.total).toBe(D.rules.length);
    expect(m.connections.find(c => c.id === 'c17')).toMatchObject({interface: 'out', contract: {state: 'agreed', team: 'SAP Basis'}});
    expect(await call('export', {format: 'interfaces'})).toContain('# Schnittstellen Kundenportal');
    expect(await call('export', {format: 'markdown'})).toContain('# Kundenportal');
    expect(JSON.parse(JSON.stringify(await call('export', {format: 'project'}))).format).toBe('archbluebook');
    expect((await call('export', {format: 'svg'})).error).toContain('only works in the desktop app');
    expect((await call('get_image')).error).toContain('only works in the desktop app');
  });

  it('asks before a new project when there are unsaved changes', async () => {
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

describe('replies', () => {
  const zones = () => call('add_areas', {areas: [{label: 'A'}, {label: 'B'}, {label: 'C'}]});

  it('name under notes what a call changed beyond the elements it named', async () => {
    await zones();
    await call('add_nodes', {nodes: [{name: 'Eins', in: 'A'}, {name: 'Zwei', in: 'B'}, {name: 'Drei', in: 'B'}]});
    await call('add_firewalls', {firewalls: [{name: 'fw-ab', between: ['A', 'B']}, {name: 'fw-bc', between: ['B', 'C']}]});
    const {created: [c1, c2]} = await call('add_connections', {connections: [{from: 'Eins', to: 'Zwei'}, {from: 'Zwei', to: 'Drei'}]});
    // Setting the status of a connection is no side effect, the ticket that comes with it neither
    const ok = await call('update', {items: [{kind: 'connection', id: c1.id, set: {status: 'ok', ticket: 'CHG0000001'}}]});
    expect(ok.notes).toBeUndefined();
    // Moving a component into another zone changes its zone and the routes of its connections
    const moved = await call('update', {items: [{kind: 'node', id: 'Zwei', set: {in: 'C'}}]});
    expect(moved.notes).toEqual(['"Zwei" is now in zone "C".', `Eins → Zwei (${c1.id}) now passes fw-ab, fw-bc. Status: missing.`, `Zwei → Drei (${c2.id}) now passes fw-bc. Status: missing.`]);
    // Deleting a ticket puts the clearances that hang on it back to missing
    await call('undo');
    expect(connStatus(cn(c1.id))).toBe('ok');
    const gone = await call('remove', {items: [{kind: 'ticket', id: 'CHG0000001'}]});
    expect(gone.notes).toEqual([`Eins → Zwei (${c1.id}) now has status missing, before ok.`]);
    // Without the firewall there is no route any more
    const cut = await call('remove', {items: [{kind: 'firewall', id: 'fw-ab'}]});
    expect(cut.notes).toEqual([`Eins → Zwei (${c1.id}) has no route any more. Status: nopath.`]);
    expect(cut.issues.join('\n')).toContain('there is no crossing between "A" and "B"');
  });

  it('take the position of a firewall label in English', async () => {
    await zones();
    await call('add_firewalls', {firewalls: [{name: 'fw', between: ['A', 'B'], labelPos: 'above'}]});
    expect(M.fws[0].lbl).toEqual(FW_LBL.oben);
    for (const [pos, key] of [['below', 'unten'], ['right', 'rechts'], ['left', 'links']]) {
      expect((await call('update', {items: [{kind: 'firewall', id: 'fw', set: {labelPos: pos}}]})).error).toBeUndefined();
      expect(M.fws[0].lbl).toEqual(FW_LBL[key]);
    }
    expect((await call('update', {items: [{kind: 'firewall', id: 'fw', set: {labelPos: 'oben'}}]})).error).toContain('"labelPos" only accepts: below, above, right, left');
  });

  it('explain every type and role in English', async () => {
    const {tools} = (await rpc('tools/list')).body.result, of = (tool, list) => tools.find(t => t.name === tool).inputSchema.properties[list].items.properties;
    const type = of('add_nodes', 'nodes').type, role = of('add_areas', 'areas').role;
    expect(type.enum).toEqual(Object.keys(TYPES));
    expect(role.enum).toEqual(['', ...Object.keys(ROLES)]);
    for (const id of type.enum) expect(type.description).toMatch(new RegExp(`(^|, )${id}( = [A-Z][^,]*)?(, |$)`));
    for (const id of Object.keys(ROLES)) expect(role.description).toContain(`${id} = `);
    expect(type.description).toContain('db = Database');
    expect(role.description).toContain('az-rg = Resource Group');
    expect(role.description).toContain('gcp-project = Project');
    expect(of('add_connections', 'connections').contract.description).toContain('contact = Contact person');
    expect(JSON.stringify(tools)).not.toMatch(/catalog\.|ifc\./);          // no dictionary key left unresolved
  });

  it('are the same whatever language the UI is set to', async () => {
    const run = async lang => {
      setLang(lang);
      act.loadProject(emptyProject('Test'));
      const server = createMcp({version: '9.9.9', skill});
      const ask = async (method, params = {}) => (await server.handle({jsonrpc: '2.0', id: 1, method, params})).body;
      const tool = (name, args = {}) => ask('tools/call', {name, arguments: args});
      // Everything is named here: names the app makes up itself follow the UI language on purpose
      return {
        hello: await ask('initialize', {protocolVersion: LEGACY[0]}),
        tools: await ask('tools/list'),
        prompts: await ask('prompts/list'),
        prompt: await ask('prompts/get', {name: 'update-architecture', arguments: {scope: 'services/'}}),
        resources: await ask('resources/list'),
        areas: await tool('add_areas', {areas: [{kind: 'group', role: 'gcp-project', label: 'prj'}, {label: 'A', prov: 'gcp', in: 'prj'}, {label: 'B', prov: 'onprem'}, {kind: 'subzone', role: 'gcp-subnet', label: 'sn', in: 'A'}]}),
        nodes: await tool('add_nodes', {nodes: [{name: 'Eins', tech: 'Go', in: 'sn'}, {type: 'db', name: 'Zwei', tech: 'PostgreSQL', in: 'B'}, {type: 'actor', name: 'Lose', tech: 'Browser', x: 5000, y: 5000}]}),
        conns: await tool('add_connections', {connections: [{from: 'Eins', to: 'Zwei', purpose: 'read'}, {from: 'Lose', to: 'Zwei', contract: {team: 'Ops'}}]}),
        fws: await tool('add_firewalls', {firewalls: [{name: 'fw', kind: 'Firewall', between: ['A', 'B']}, {name: 'sg', kind: 'Security Group', between: ['sn', 'A']}]}),
        model: await tool('get_model'),
        unknown: await tool('add_nodes', {nodes: [{name: 'X', zone: 'A'}]}),
        missing: await tool('update', {items: [{kind: 'node', id: 'Niemand', set: {crit: 'hoch'}}]}),
        noWindow: await tool('get_image'),
        removed: await tool('remove', {items: [{kind: 'firewall', id: 'fw'}]}),
        undone: await tool('undo'),
        method: await ask('nothing/here')
      };
    };
    const de = await run('de'), en = await run('en');
    for (const k of Object.keys(en)) expect(en[k], k).toEqual(de[k]);
    // the run touched what it should: issues, notes and errors, and none of it is German
    const got = r => JSON.parse(r.result.content[0].text);
    expect(got(de.model).issues.join('\n')).toContain('"Lose" lies outside all areas');
    expect(got(de.fws).notes).toEqual(['Eins → Zwei (c1) now passes sg, fw. Status: missing.']);
    expect(got(de.removed).notes).toEqual(['Eins → Zwei (c1) has no route any more. Status: nopath.']);
    expect([de.unknown, de.missing, de.noWindow].map(r => r.result.isError)).toEqual([true, true, true]);
    // only the description of the skill carries German words: the phrases it triggers on
    const {resources, ...rest} = de;
    expect(JSON.stringify(rest)).not.toMatch(/[äöüß„“]/i);
    expect(JSON.stringify(resources)).toContain('„Architekturdiagramm erstellen“');
  });
});
