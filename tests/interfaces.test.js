import { beforeEach, describe, expect, it } from 'vitest';
import * as act from '../src/core/actions.js';
import { M, S, cn, nd } from '../src/core/state.js';
import { CX, contextLayout, contractState, ifcTeam, interfacesOf, normalizeContract } from '../src/core/interfaces.js';
import { FORMAT, normalize, parse, serialize } from '../src/core/project.js';
import { sample } from './helpers.js';

beforeEach(() => act.loadProject(sample()));

describe('Schnittstellen über die Systemgrenze', () => {
  it('sind genau die Verbindungen mit einem Nachbarsystem an einem Ende', () => {
    const ifs = interfacesOf(M);
    expect(ifs.map(f => f.conn.id)).toEqual(['c1', 'c2', 'c17', 'c18', 'c19', 'c20', 'c22', 'c23']);
    expect(ifs.find(f => f.conn.id === 'c2')).toMatchObject({dir: 'in', ours: nd('waf'), other: nd('partner')});
    expect(ifs.find(f => f.conn.id === 'c17')).toMatchObject({dir: 'out', ours: nd('erp'), other: nd('sap')});
    // Pub/Sub und BigQuery sind beide Nachbarn: die Verbindung zwischen ihnen ist keine Schnittstelle des Systems
    expect(ifs.some(f => f.conn.id === 'c21')).toBe(false);
  });

  it('folgen der Zugehörigkeit eines Bausteins', () => {
    act.setField('node', 'sap', 'ext', false);
    expect(interfacesOf(M).some(f => f.conn.id === 'c17')).toBe(false);
    act.setField('node', 'kafka', 'ext', true);
    expect(interfacesOf(M).filter(f => f.other.id === 'kafka').map(f => [f.conn.id, f.dir])).toEqual([['c15', 'out'], ['c16', 'in']]);
    act.undo(); act.undo();
    expect(interfacesOf(M)).toHaveLength(8);
  });

  it('neue Akteure und externe Systeme sind von Anfang an Nachbarn, Dienste nicht', () => {
    expect(nd(act.addNode(['partner', 'Lieferant', ''], 100, 400)).ext).toBe(true);
    expect(nd(act.addNode(['service', 'Dienst', ''], 400, 400)).ext).toBe(false);
  });
});

describe('Schnittstellenvertrag', () => {
  it('entsteht mit dem ersten Feld als Entwurf', () => {
    expect(contractState(cn('c23'))).toBe('none');
    act.setField('conn', 'c23', 'ifc.sla', ' 99,0 % im Monat ');
    expect(cn('c23').ifc).toEqual({state: 'draft', sla: '99,0 % im Monat'});
    expect(contractState(cn('c23'))).toBe('draft');
    act.undo();
    expect(cn('c23').ifc).toBeUndefined();
  });

  it('behält nur ausgefüllte Felder', () => {
    act.setField('conn', 'c17', 'ifc.limit', '');
    act.setField('conn', 'c17', 'ifc.users', [['SVC_PORTAL_ERP', 'lesen'], ['', '']]);
    expect(cn('c17').ifc.limit).toBeUndefined();
    expect(cn('c17').ifc.users).toEqual([['SVC_PORTAL_ERP', 'lesen']]);
  });

  it('nimmt nur bekannte Felder und Zustände an', () => {
    const before = serialize(M);
    act.setField('conn', 'c17', 'ifc.gibtesnicht', 'x');
    act.setField('conn', 'c17', 'ifc.state', 'unsinn');
    expect(serialize(M)).toBe(before);
    act.setField('conn', 'c17', 'ifc.state', 'ended');
    expect(contractState(cn('c17'))).toBe('ended');
  });

  it('lässt sich anlegen und wieder entfernen, die Verbindung bleibt', () => {
    act.addContract('c23');
    expect(cn('c23').ifc).toEqual({state: 'draft'});
    act.removeContract('c23');
    expect(cn('c23')).toBeTruthy();
    expect(cn('c23').ifc).toBeUndefined();
  });

  it('nennt als Team den Verantwortlichen des Nachbarsystems, solange der Vertrag keines nennt', () => {
    const f = interfacesOf(M).find(x => x.conn.id === 'c23');
    expect(ifcTeam(f)).toBe(nd('obs').owner);
    act.setField('conn', 'c23', 'ifc.team', 'Archivbetrieb');
    expect(ifcTeam(interfacesOf(M).find(x => x.conn.id === 'c23'))).toBe('Archivbetrieb');
  });

  it('übersteht Schreiben und Lesen', () => {
    const again = parse(serialize(M)).project;
    expect(again.conns.find(c => c.id === 'c2').ifc).toEqual(cn('c2').ifc);
    expect(again.nodes.find(n => n.id === 'sap').ext).toBe(true);
  });

  it('wird beim Laden geprüft: unbekannte Felder und leere Angaben fallen weg', () => {
    expect(normalizeContract({state: 'x', sla: ' 99 % ', fremd: 1, users: [['a', 'b'], 'kaputt', ['', '']], note: ''})).toEqual({state: 'draft', sla: '99 %', users: [['a', 'b']]});
    expect(normalizeContract(null)).toBeNull();
    expect(normalizeContract('text')).toBeNull();
  });

  it('die Auswahl in der Ansicht verschwindet mit der Verbindung', () => {
    S.ifc.sel = {t: 'conn', id: 'c23'};
    S.sel = {t: 'conn', id: 'c23'};
    act.removeSel();
    expect(S.ifc.sel).toBeNull();
  });
});

describe('Ältere Dateien ohne Zugehörigkeit', () => {
  it('lesen Akteure, externe Systeme und SaaS-Dienste als Nachbarsysteme', () => {
    const {project} = normalize({format: FORMAT, version: 1, nodes: [{id: 'a', type: 'actor'}, {id: 'b', type: 'saas'}, {id: 'c', type: 'db'}, {id: 'd', type: 'partner', ext: false}]});
    expect(project.nodes.map(n => n.ext)).toEqual([true, true, false, false]);
  });
});

describe('Kontextdiagramm', () => {
  it('stellt Aufrufer links und Aufgerufene rechts neben das System, eine Zeile je Schnittstelle', () => {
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

  it('fasst Zeilen desselben eigenen Bausteins zu einem Anschluss zusammen', () => {
    const L = contextLayout(M);
    const kc = L.ports.filter(p => p.node.id === 'kc');
    expect(kc).toHaveLength(1);
    expect(kc[0].y1 - kc[0].y0).toBe(2 * (CX.row + CX.gap));
    expect(L.ports.filter(p => p.node.id === 'waf')).toHaveLength(1);
  });

  it('ein Nachbar mit mehreren Schnittstellen bekommt einen höheren Kasten und keine Überlappung', () => {
    act.addConn('erp', 'ad');
    act.addConn('ad', 'kc');
    const L = contextLayout(M), ad = L.boxes.find(b => b.node.id === 'ad');
    expect(ad.n).toBe(3);
    expect(ad.h).toBe(2 * CX.row + CX.bh);
    const right = L.boxes.filter(b => b.side === 'r').sort((a, b) => a.y - b.y);
    for (let i = 1; i < right.length; i++) expect(right[i].y).toBeGreaterThanOrEqual(right[i - 1].y + right[i - 1].h + CX.gap);
  });

  it('kommt ohne Schnittstellen und ohne linke Seite aus', () => {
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
