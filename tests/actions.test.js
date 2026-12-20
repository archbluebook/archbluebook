import { beforeEach, describe, expect, it } from 'vitest';
import * as act from '../src/core/actions.js';
import { D, M, R, S, cn, connStatus, fwBy, nd } from '../src/core/state.js';
import { serialize } from '../src/core/project.js';
import { sample } from './helpers.js';
import { setLang } from '../src/core/i18n.js';

beforeEach(() => act.loadProject(sample()));

describe('undo and unsaved changes', () => {
  it('is unchanged after loading', () => {
    expect(act.doc.dirty).toBe(false);
    expect(act.canUndo()).toBe(false);
  });

  it('undoes a change and redoes it', () => {
    act.setField('node', 'waf', 'name', 'WAF Cluster');
    expect(nd('waf').name).toBe('WAF Cluster');
    expect(act.doc.dirty).toBe(true);
    expect(act.undo()).toBe(true);
    expect(nd('waf').name).toBe('WAF');
    expect(act.doc.dirty).toBe(false);     // the saved state again
    expect(act.redo()).toBe(true);
    expect(nd('waf').name).toBe('WAF Cluster');
    expect(act.undo()).toBe(true);
    expect(act.undo()).toBe(false);
  });

  it('remembers the state on save', () => {
    act.setField('node', 'waf', 'tech', 'F5 BIG-IP');
    act.markSaved({name: 'x.json', path: '/tmp/x.json'});
    expect(act.doc.dirty).toBe(false);
    act.undo();
    expect(act.doc.dirty).toBe(true);      // older than the file
  });
});

describe('editing', () => {
  it('renames the derived rule along with the component', () => {
    act.setField('node', 'waf', 'name', 'Edge WAF');
    expect(D.rules.find(r => r.conn === 'c1').name).toBe('allow_kunde_to_edge_waf');
  });

  it('rejects empty names', () => {
    act.setField('node', 'waf', 'name', '   ');
    expect(nd('waf').name).toBe('WAF');
  });

  it('assigns a new component to the zone at its position', () => {
    const waf = nd('waf');
    const id = act.addNode(['db', 'Datenbank', ''], waf.x, waf.y + 60);
    expect(nd(id).seg).toBe('dmz');
    expect(S.sel).toEqual({t: 'node', id});
  });

  it('creates draft rules for a connection across zones', () => {
    const before = D.rules.length;
    const id = act.addConn('kunde', 'rproxy');
    expect(R.get(id).fws).toEqual(['fwp']);
    expect(D.rules.length).toBe(before + 1);
    expect(connStatus(cn(id))).toBe('missing');
  });

  it('does not create a duplicate connection', () => {
    expect(act.addConn('kunde', 'waf')).toBe('c1');
    expect(M.conns).toHaveLength(24);
  });

  it('creates a ticket and sets the clearance to requested', () => {
    const id = act.addConn('kunde', 'rproxy');
    act.makeTicket(id);
    const c = cn(id);
    expect(c.ticket).toMatch(/^REQ/);
    expect(M.tickets[c.ticket]).toBeTruthy();
    expect(connStatus(c)).toBe('pending');
  });

  it('deletes a component together with its connections and rules', () => {
    S.sel = {t: 'node', id: 'waf'};
    act.removeSel();
    expect(nd('waf')).toBeUndefined();
    expect(M.conns.some(c => c.from === 'waf' || c.to === 'waf')).toBe(false);
    expect(D.rules.some(r => r.conn === 'c1')).toBe(false);
  });

  it('renames a ticket everywhere', () => {
    act.setField('ticket', 'CHG0041872', 'id', 'CHG9999999');
    expect(M.tickets.CHG0041872).toBeUndefined();
    expect(M.tickets.CHG9999999).toBeTruthy();
    expect(cn('c1').ticket).toBe('CHG9999999');
  });
});

describe('clearances are kept when routes change', () => {
  it('a new firewall on the route needs a clearance, the old one keeps its own', () => {
    // new zone below, a component inside, connection to SAP: no route without a crossing
    act.addArea('zone', 'aws', 520, 1420);
    const zone = M.areas.find(a => a.label === 'AWS 2' || (a.kind === 'zone' && a.y > 1200));
    const node = act.addNode(['service', 'Batch', ''], zone.x + zone.w / 2, zone.y + zone.h / 2);
    const conn = act.addConn(node, 'sap');
    expect(connStatus(cn(conn))).toBe('nopath');

    // firewall between the new zone and on-premises: the crossing is created along with it
    const fw = act.addFw(zone.x + zone.w / 2, zone.y - 100);
    expect(fwBy(fw).a).toBeTruthy();
    expect(R.get(conn).fws).toContain(fw);
    expect(D.rules.filter(r => r.conn === conn).every(r => r.status === 'missing')).toBe(true);

    // grant the clearance at the new firewall, then remove the crossing again
    act.setField('conn', conn, `per.${fw}.status`, 'ok');
    const tr = M.transitions.find(t => t.hops.includes(fw));
    act.removeTransition(tr.id);
    expect(connStatus(cn(conn))).toBe('nopath');
    expect(cn(conn).per).toBeUndefined();
  });

  it('existing connections keep status and ticket when a firewall is moved', () => {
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

describe('language', () => {
  it('names new objects in the current language and keeps the names afterwards', () => {
    const notes = []; act.onToast(m => notes.push(m));
    const de = act.addArea('subzone', '', 2000, 2000);
    setLang('en');
    const en = act.addArea('subzone', '', 2600, 2000), sc = act.addScenario(), tk = act.addTicket();
    act.onToast(() => {});
    expect(M.areas.find(a => a.id === de).label).toBe('Teilnetz');
    expect(M.areas.find(a => a.id === en).label).toBe('Subnet');
    expect(M.scenarios.find(s => s.id === sc).label).toBe('New scenario');
    expect(M.tickets[tk].title).toBe('New ticket');
    expect(notes[0]).toMatch(/^Teilnetz angelegt\./);
    expect(notes[1]).toMatch(/^Subnet created\./);
  });

  it('stores ids and dates the same in every language', () => {
    setLang('en');
    const id = act.addNode(['service', 'Shop', ''], 400, 400);
    expect(nd(id).crit).toBe('mittel');
    act.addExtraRule('fwp');
    expect(M.extraRules.at(-1)).toMatchObject({name: 'new_rule', valid: 'unbefristet', status: 'undoc'});
    expect(M.tickets[act.addTicket()].date).toMatch(/^\d\d\.\d\d\.\d{4}$/);
  });
});
