import { beforeEach, describe, expect, it } from 'vitest';
import * as act from '../src/core/actions.js';
import { M, S, cn, nd } from '../src/core/state.js';
import { CX, IFC_SECTIONS, IFC_ST, IFC_STATE, contextLayout, contractState, ifcField, ifcTeam, interfacesOf, normalizeContract } from '../src/core/interfaces.js';
import { setLang } from '../src/core/i18n.js';
import { FORMAT, normalize, parse, serialize } from '../src/core/project.js';
import { sample } from './helpers.js';

beforeEach(() => act.loadProject(sample()));

describe('interfaces across the system boundary', () => {
  it('are exactly the connections with a neighboring system at one end', () => {
    const ifs = interfacesOf(M);
    expect(ifs.map(f => f.conn.id)).toEqual(['c1', 'c2', 'c17', 'c18', 'c19', 'c20', 'c22', 'c23']);
    expect(ifs.find(f => f.conn.id === 'c2')).toMatchObject({dir: 'in', ours: nd('waf'), other: nd('partner')});
    expect(ifs.find(f => f.conn.id === 'c17')).toMatchObject({dir: 'out', ours: nd('erp'), other: nd('sap')});
    // Pub/Sub and BigQuery are both neighbors: the connection between them is not an interface of the system
    expect(ifs.some(f => f.conn.id === 'c21')).toBe(false);
  });

  it('follow whether a component belongs to the system', () => {
    act.setField('node', 'sap', 'ext', false);
    expect(interfacesOf(M).some(f => f.conn.id === 'c17')).toBe(false);
    act.setField('node', 'kafka', 'ext', true);
    expect(interfacesOf(M).filter(f => f.other.id === 'kafka').map(f => [f.conn.id, f.dir])).toEqual([['c15', 'out'], ['c16', 'in']]);
    act.undo(); act.undo();
    expect(interfacesOf(M)).toHaveLength(8);
  });

  it('new actors and external systems are neighbors from the start, services are not', () => {
    expect(nd(act.addNode(['partner', 'Lieferant', ''], 100, 400)).ext).toBe(true);
    expect(nd(act.addNode(['service', 'Dienst', ''], 400, 400)).ext).toBe(false);
  });
});

describe('interface contract', () => {
  it('is created as a draft with the first field', () => {
    expect(contractState(cn('c23'))).toBe('none');
    act.setField('conn', 'c23', 'ifc.sla', ' 99,0 % im Monat ');
    expect(cn('c23').ifc).toEqual({state: 'draft', sla: '99,0 % im Monat'});
    expect(contractState(cn('c23'))).toBe('draft');
    act.undo();
    expect(cn('c23').ifc).toBeUndefined();
  });

  it('keeps only filled-in fields', () => {
    act.setField('conn', 'c17', 'ifc.limit', '');
    act.setField('conn', 'c17', 'ifc.users', [['SVC_PORTAL_ERP', 'lesen'], ['', '']]);
    expect(cn('c17').ifc.limit).toBeUndefined();
    expect(cn('c17').ifc.users).toEqual([['SVC_PORTAL_ERP', 'lesen']]);
  });

  it('accepts only known fields and states', () => {
    const before = serialize(M);
    act.setField('conn', 'c17', 'ifc.gibtesnicht', 'x');
    act.setField('conn', 'c17', 'ifc.state', 'unsinn');
    expect(serialize(M)).toBe(before);
    act.setField('conn', 'c17', 'ifc.state', 'ended');
    expect(contractState(cn('c17'))).toBe('ended');
  });

  it('can be created and removed again, the connection stays', () => {
    act.addContract('c23');
    expect(cn('c23').ifc).toEqual({state: 'draft'});
    act.removeContract('c23');
    expect(cn('c23')).toBeTruthy();
    expect(cn('c23').ifc).toBeUndefined();
  });

  it('names the owner of the neighboring system as the team as long as the contract names none', () => {
    const f = interfacesOf(M).find(x => x.conn.id === 'c23');
    expect(ifcTeam(f)).toBe(nd('obs').owner);
    act.setField('conn', 'c23', 'ifc.team', 'Archivbetrieb');
    expect(ifcTeam(interfacesOf(M).find(x => x.conn.id === 'c23'))).toBe('Archivbetrieb');
  });

  it('survives writing and reading', () => {
    const again = parse(serialize(M)).project;
    expect(again.conns.find(c => c.id === 'c2').ifc).toEqual(cn('c2').ifc);
    expect(again.nodes.find(n => n.id === 'sap').ext).toBe(true);
  });

  it('is validated on load: unknown fields and empty values are dropped', () => {
    expect(normalizeContract({state: 'x', sla: ' 99 % ', fremd: 1, users: [['a', 'b'], 'kaputt', ['', '']], note: ''})).toEqual({state: 'draft', sla: '99 %', users: [['a', 'b']]});
    expect(normalizeContract(null)).toBeNull();
    expect(normalizeContract('text')).toBeNull();
  });

  it('the selection in the view disappears with the connection', () => {
    S.ifc.sel = {t: 'conn', id: 'c23'};
    S.sel = {t: 'conn', id: 'c23'};
    act.removeSel();
    expect(S.ifc.sel).toBeNull();
  });
});

describe('older files without the ext field', () => {
  it('read actors, external systems and SaaS services as neighboring systems', () => {
    const {project} = normalize({format: FORMAT, version: 1, nodes: [{id: 'a', type: 'actor'}, {id: 'b', type: 'saas'}, {id: 'c', type: 'db'}, {id: 'd', type: 'partner', ext: false}]});
    expect(project.nodes.map(n => n.ext)).toEqual([true, true, false, false]);
  });
});

describe('context diagram', () => {
  it('places callers to the left and callees to the right of the system, one row per interface', () => {
    const L = contextLayout(M);
    expect(L.rows).toHaveLength(8);
    expect(L.boxes.filter(b => b.side === 'l').map(b => b.node.id)).toEqual(['kunde', 'partner']);
    expect(L.boxes.filter(b => b.side === 'r').map(b => b.node.id)).toEqual(['ad', 'entra', 'sentinel', 'pubsub', 'sap', 'obs']);
    for (const b of L.boxes) {
      if (b.side === 'l') expect(b.x + b.w).toBeLessThan(L.sys.x); else expect(b.x).toBeGreaterThan(L.sys.x + L.sys.w);
      expect(b.y).toBeGreaterThanOrEqual(L.sys.y);
      expect(b.y + b.h).toBeLessThanOrEqual(L.sys.y + L.sys.h);
    }
    for (const r of L.rows) expect(Math.abs(r.x2 - r.x1)).toBe(CX.edge);
    expect(L.inner).toBe(M.nodes.length - 9);
  });

  it('merges rows of the same own component into one port', () => {
    const L = contextLayout(M);
    const kc = L.ports.filter(p => p.node.id === 'kc');
    expect(kc).toHaveLength(1);
    expect(kc[0].y1 - kc[0].y0).toBe(2 * (CX.row + CX.gap));
    expect(L.ports.filter(p => p.node.id === 'waf')).toHaveLength(1);
  });

  it('a neighbor with several interfaces gets a taller box and no overlap', () => {
    act.addConn('erp', 'ad');
    act.addConn('ad', 'kc');
    const L = contextLayout(M), ad = L.boxes.find(b => b.node.id === 'ad');
    expect(ad.n).toBe(3);
    expect(ad.h).toBe(2 * CX.row + CX.bh);
    const right = L.boxes.filter(b => b.side === 'r').sort((a, b) => a.y - b.y);
    for (let i = 1; i < right.length; i++) expect(right[i].y).toBeGreaterThanOrEqual(right[i - 1].y + right[i - 1].h + CX.gap);
  });

  it('works without interfaces and without a left side', () => {
    for (const id of ['kunde', 'partner']) act.setField('node', id, 'ext', false);
    const L = contextLayout(M);
    expect(L.boxes.every(b => b.side === 'r')).toBe(true);
    expect(L.sys.x).toBe(CX.pad);
    for (const n of M.nodes) if (n.ext) act.setField('node', n.id, 'ext', false);
    const E = contextLayout(M);
    expect(E.rows).toEqual([]);
    expect(E.w).toBe(CX.sysw + 2 * CX.pad);
  });
});

describe('texts of the contract', () => {
  it('follow the language while the stored keys stay', () => {
    const [key, label, example, kind] = ifcField('users');
    expect([key, label, example, kind]).toEqual(['users', 'Benutzer und Berechtigungen', 'svc-portal-sap | Rolle Z_SD_ORDER_CREATE', 'pairs']);
    expect(IFC_SECTIONS[2]).toMatchObject({key: 'service', title: 'Leistung'});
    expect(Object.entries(IFC_STATE)).toEqual([['draft', 'Entwurf'], ['agreed', 'Vereinbart'], ['ended', 'Beendet']]);
    expect(IFC_ST.none).toMatchObject({l: 'Vertrag fehlt', c: 'miss'});
    const keys = JSON.stringify(IFC_SECTIONS.map(s => [s.key, s.fields.map(f => [f[0], f[3]])]));
    setLang('en');
    expect(ifcField('users').slice(0, 2)).toEqual(['users', 'Users and permissions']);
    expect(IFC_SECTIONS[2].title).toBe('Service level');
    expect(Object.entries(IFC_STATE)).toEqual([['draft', 'Draft'], ['agreed', 'Agreed'], ['ended', 'Ended']]);
    expect(IFC_ST.none).toMatchObject({l: 'Contract missing', c: 'miss'});
    expect(ifcField('note')[2]).toBe('');
    expect(JSON.stringify(IFC_SECTIONS.map(s => [s.key, s.fields.map(f => [f[0], f[3]])]))).toBe(keys);
  });
});
