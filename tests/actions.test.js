import { beforeEach, describe, expect, it } from 'vitest';
import * as act from '../src/core/actions.js';
import { D, M, R, S, cn, connStatus, fwBy, nd } from '../src/core/state.js';
import { serialize } from '../src/core/project.js';
import { sample } from './helpers.js';

beforeEach(() => act.loadProject(sample()));

describe('Rückgängig und ungespeicherte Änderungen', () => {
  it('ist nach dem Laden unverändert', () => {
    expect(act.doc.dirty).toBe(false);
    expect(act.canUndo()).toBe(false);
  });

  it('nimmt eine Änderung zurück und stellt sie wieder her', () => {
    act.setField('node', 'waf', 'name', 'WAF Cluster');
    expect(nd('waf').name).toBe('WAF Cluster');
    expect(act.doc.dirty).toBe(true);
    expect(act.undo()).toBe(true);
    expect(nd('waf').name).toBe('WAF');
    expect(act.doc.dirty).toBe(false);     // wieder der gespeicherte Stand
    expect(act.redo()).toBe(true);
    expect(nd('waf').name).toBe('WAF Cluster');
    expect(act.undo()).toBe(true);
    expect(act.undo()).toBe(false);
  });

  it('merkt sich beim Speichern den Stand', () => {
    act.setField('node', 'waf', 'tech', 'F5 BIG-IP');
    act.markSaved({name: 'x.json', path: '/tmp/x.json'});
    expect(act.doc.dirty).toBe(false);
    act.undo();
    expect(act.doc.dirty).toBe(true);      // älter als die Datei
  });
});

describe('Bearbeiten', () => {
  it('benennt mit dem Baustein auch die abgeleitete Regel um', () => {
    act.setField('node', 'waf', 'name', 'Edge WAF');
    expect(D.rules.find(r => r.conn === 'c1').name).toBe('allow_kunde_to_edge_waf');
  });

  it('lehnt leere Namen ab', () => {
    act.setField('node', 'waf', 'name', '   ');
    expect(nd('waf').name).toBe('WAF');
  });

  it('ordnet einen neuen Baustein der Zone an seiner Position zu', () => {
    const waf = nd('waf');
    const id = act.addNode(['db', 'Datenbank', ''], waf.x, waf.y + 60);
    expect(nd(id).seg).toBe('dmz');
    expect(S.sel).toEqual({t: 'node', id});
  });

  it('legt für eine zonenübergreifende Verbindung Regeln als Entwurf an', () => {
    const before = D.rules.length;
    const id = act.addConn('kunde', 'rproxy');
    expect(R.get(id).fws).toEqual(['fwp']);
    expect(D.rules.length).toBe(before + 1);
    expect(connStatus(cn(id))).toBe('missing');
  });

  it('legt keine doppelte Verbindung an', () => {
    expect(act.addConn('kunde', 'waf')).toBe('c1');
    expect(M.conns).toHaveLength(24);
  });

  it('legt ein Ticket an und setzt die Freigabe auf beantragt', () => {
    const id = act.addConn('kunde', 'rproxy');
    act.makeTicket(id);
    const c = cn(id);
    expect(c.ticket).toMatch(/^REQ/);
    expect(M.tickets[c.ticket]).toBeTruthy();
    expect(connStatus(c)).toBe('pending');
  });

  it('löscht mit einem Baustein seine Verbindungen und Regeln', () => {
    S.sel = {t: 'node', id: 'waf'};
    act.removeSel();
    expect(nd('waf')).toBeUndefined();
    expect(M.conns.some(c => c.from === 'waf' || c.to === 'waf')).toBe(false);
    expect(D.rules.some(r => r.conn === 'c1')).toBe(false);
  });

  it('benennt ein Ticket überall um', () => {
    act.setField('ticket', 'CHG0041872', 'id', 'CHG9999999');
    expect(M.tickets.CHG0041872).toBeUndefined();
    expect(M.tickets.CHG9999999).toBeTruthy();
    expect(cn('c1').ticket).toBe('CHG9999999');
  });
});

describe('Freigaben bleiben erhalten, wenn sich Wege ändern', () => {
  it('eine neue Firewall auf dem Weg braucht eine Freigabe, die alte behält ihre', () => {
    // neue Zone unterhalb, Baustein hinein, Verbindung zu SAP: ohne Übergang kein Weg
    act.addArea('zone', 'aws', 520, 1420);
    const zone = M.areas.find(a => a.label === 'AWS 2' || (a.kind === 'zone' && a.y > 1200));
    const node = act.addNode(['service', 'Batch', ''], zone.x + zone.w / 2, zone.y + zone.h / 2);
    const conn = act.addConn(node, 'sap');
    expect(connStatus(cn(conn))).toBe('nopath');

    // Firewall zwischen die neue Zone und On-Premises: der Übergang entsteht mit
    const fw = act.addFw(zone.x + zone.w / 2, zone.y - 100);
    expect(fwBy(fw).a).toBeTruthy();
    expect(R.get(conn).fws).toContain(fw);
    expect(D.rules.filter(r => r.conn === conn).every(r => r.status === 'missing')).toBe(true);

    // Freigabe an der neuen Firewall erteilen, dann den Übergang wieder entfernen
    act.setField('conn', conn, `per.${fw}.status`, 'ok');
    const tr = M.transitions.find(t => t.hops.includes(fw));
    act.removeTransition(tr.id);
    expect(connStatus(cn(conn))).toBe('nopath');
    expect(cn(conn).per).toBeUndefined();
  });

  it('bestehende Verbindungen behalten Status und Ticket, wenn eine Firewall verschoben wird', () => {
    const before = serialize(M);
    const f = fwBy('fwp'), start = act.dragStart();
    act.moveFw(f, f.x, f.y + 40);
    act.dragEnd(start, 'Firewall verschoben');
    expect(cn('c1')).toMatchObject({status: 'ok', ticket: 'CHG0041872'});
    expect(R.get('c1').fws).toEqual(['fwp']);
    act.undo();
    expect(serialize(M)).toBe(before);
  });
});
