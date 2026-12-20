import { beforeEach, describe, expect, it } from 'vitest';
import * as act from '../src/core/actions.js';
import { M, R, areaBy, fwBy, nd, stacked } from '../src/core/state.js';
import { IC } from '../src/core/icons.js';
import { AREA_KIND, PROV, ROLES, TYPES, areaKindLabel } from '../src/core/catalog.js';
import { SETS, searchStencils, setGroups, stencil, stencilLabel, stencilLook } from '../src/core/palette.js';
import { emptyProject, normalize, serialize } from '../src/core/project.js';

const all = () => Object.keys(SETS).flatMap(k => setGroups(k).flatMap(g => g[1]));

describe('catalog and palette are consistent', () => {
  it('every component type has an icon', () => {
    for (const [k, t] of Object.entries(TYPES)) expect(IC[t.icon], k).toBeTruthy();
  });

  it('every stencil refers to a known type, a known kind and an icon', () => {
    for (const [ref, it] of all()) {
      if (Array.isArray(it)) { expect(TYPES[it[0]], ref).toBeTruthy(); expect(it[1], ref).toBeTruthy(); }
      else if (it.k !== 'fw') { expect(AREA_KIND[it.k], ref).toBeTruthy(); if (it.prov) expect(PROV[it.prov], ref).toBeTruthy(); }
      expect(IC[stencilLook(it)[0]], ref).toBeTruthy();
      expect(stencil(ref)).toBe(it);
    }
  });

  it('every role names a kind and a provider and is in the palette', () => {
    const used = new Set(all().map(([, it]) => it.role).filter(Boolean));
    for (const [k, r] of Object.entries(ROLES)) {
      expect(['subzone', 'group', 'cluster'], k).toContain(r.kind);
      expect(PROV[r.prov], k).toBeTruthy();
      expect(used.has(k), k).toBe(true);
    }
  });

  it('knows the common services of the three major clouds', () => {
    const names = key => setGroups(key).flatMap(g => g[1]).map(([, it]) => stencilLabel(it));
    expect(names('azure')).toEqual(expect.arrayContaining(['Resource Group', 'Event Hubs', 'Databricks', 'Key Vault', 'Function App']));
    expect(names('aws')).toEqual(expect.arrayContaining(['VPC', 'Lambda', 'S3', 'EventBridge', 'Redshift']));
    expect(names('gcp')).toEqual(expect.arrayContaining(['Projekt', 'Cloud Run', 'BigQuery', 'Pub/Sub', 'Vertex AI']));
  });

  it('searches name and technology across all sets', () => {
    const hits = searchStencils('event hub');
    expect(hits.map(g => g[0])).toEqual(['Azure']);
    expect(stencilLabel(hits[0][1][0][1])).toBe('Event Hubs');
    expect(searchStencils('databricks').map(g => g[0])).toEqual(['Azure', 'AWS', 'Google Cloud', 'Verbreitete Produkte']);
    expect(searchStencils('  ')).toEqual([]);
    expect(searchStencils('gibtesnicht')).toEqual([]);
  });
});

describe('groups and roles', () => {
  beforeEach(() => act.loadProject(emptyProject()));

  it('a Resource Group only organizes: no network segment of its own', () => {
    const zone = areaBy(act.addArea('zone', 'azure', 500, 400));
    const rg = areaBy(act.addArea('group', null, 500, 400, 'az-rg'));
    expect(rg.kind).toBe('group');
    expect(rg.role).toBe('az-rg');
    expect(rg.seg).toBeUndefined();
    expect(areaKindLabel(rg)).toBe('Resource Group');
    expect(M.segments).toHaveLength(1);
    const n = nd(act.addNode(['stream', 'Event Hubs', 'Azure Event Hubs'], 500, 400));
    expect(n.seg).toBe(zone.seg);     // the component belongs to the zone, not to the group
  });

  it('a subnet is a network segment, a Security Group on its border separates it from the zone', () => {
    const zone = areaBy(act.addArea('zone', 'azure', 500, 400));
    const snet = areaBy(act.addArea('subzone', 'azure', 420, 400, 'az-subnet'));
    expect(snet.seg).toBeTruthy();
    expect(snet.label).toBe('snet-neu');
    const a = act.addNode(['service', 'app', ''], 420, 400), b = act.addNode(['db', 'db', ''], snet.x + snet.w + 60, 400);
    expect(nd(a).seg).toBe(snet.seg);
    expect(nd(b).seg).toBe(zone.seg);
    const c = act.addConn(a, b);
    expect(R.get(c).nopath).toBe(true);
    const fw = fwBy(act.addFw(snet.x + snet.w, 400, {name: 'nsg-neu-01', kind: 'Network Security Group', vendor: 'Azure'}));
    expect(fw.kind).toBe('Network Security Group');
    expect(fw.name).toBe('nsg-neu-01');
    expect(R.get(c).fws).toEqual([fw.id]);
  });

  it('sets and clears the role, rejects an unsuitable one', () => {
    const id = act.addArea('group', null, 0, 0);
    expect(areaBy(id).label).toBe('Gruppe');
    act.setField('area', id, 'role', 'aws-vpc');
    expect(areaBy(id).role).toBe('aws-vpc');
    act.setField('area', id, 'role', 'az-aks');      // the role of a cluster does not fit a group
    expect(areaBy(id).role).toBe('aws-vpc');
    act.setField('area', id, 'role', '');
    expect(areaBy(id).role).toBeUndefined();
  });

  it('draws the enclosing area first, regardless of the order in which they were created', () => {
    const rg = act.addArea('group', null, 500, 400, 'az-rg');
    const sub = act.addArea('group', null, 500, 400, 'az-sub');
    const zone = act.addArea('zone', 'azure', 500, 400);
    expect(stacked().map(a => a.id)).toEqual([zone, sub, rg]);
  });

  it('survives saving and loading, an unknown role is dropped', () => {
    act.addArea('zone', 'intranet', 0, 0);
    act.addArea('group', null, 0, 0, 'gcp-project');
    const again = normalize(JSON.parse(serialize(M))).project;
    expect(again.areas.map(a => [a.kind, a.prov, a.role])).toEqual([['zone', 'intranet', undefined], ['group', undefined, 'gcp-project']]);
    const raw = JSON.parse(serialize(M));
    raw.areas[1].role = 'az-aks';       // does not fit the kind
    raw.areas.push({id: 'x', kind: 'group', label: 'X', role: 'gibt-es-nicht'});
    expect(normalize(raw).project.areas.map(a => a.role)).toEqual([undefined, undefined, undefined]);
  });
});
