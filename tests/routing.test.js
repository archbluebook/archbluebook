import { describe, expect, it } from 'vitest';
import { buildRules, computeRoutes, statusOf, ticketInfoOf, worst } from '../src/core/routing.js';
import { sample } from './helpers.js';

const setup = (change = () => {}) => {
  const M = sample();
  change(M);
  const R = computeRoutes(M), rules = buildRules(M, R);
  return {M, R, rules, conn: id => M.conns.find(c => c.id === id)};
};

describe('Wegführung', () => {
  it('führt eine Verbindung über die Firewalls der modellierten Übergänge', () => {
    const {R} = setup();
    expect(R.get('c1').fws).toEqual(['fwp']);            // Internet → DMZ
    expect(R.get('c5').fws).toEqual(['fwt', 'anfw']);    // DMZ → Transit-Hub → AWS
  });

  it('braucht innerhalb einer Zone keine Firewall', () => {
    const {R, rules, conn} = setup();
    expect(R.get('c3').fws).toEqual([]);                 // WAF → Reverse Proxy, beide DMZ
    expect(statusOf(conn('c3'), R, rules)).toBe('intra');
  });

  it('meldet Verbindungen zwischen Zonen ohne Übergang', () => {
    const {R, rules, conn} = setup(M => { M.transitions = M.transitions.filter(t => t.id !== 't1'); });
    expect(R.get('c1').nopath).toBe(true);
    expect(statusOf(conn('c1'), R, rules)).toBe('nopath');
    expect(rules.some(r => r.conn === 'c1')).toBe(false);
  });

  it('gibt jeder Route einen zeichenbaren Pfad mit mindestens zwei Punkten', () => {
    const {M, R} = setup();
    for (const c of M.conns) {
      const r = R.get(c.id);
      expect(r.pts.length).toBeGreaterThanOrEqual(2);
      expect(r.d.startsWith('M')).toBe(true);
    }
  });
});

describe('Firewall-Regeln', () => {
  it('leitet je Verbindung und Firewall genau eine Regel ab', () => {
    const {M, R, rules} = setup();
    const expected = M.conns.reduce((n, c) => n + R.get(c.id).fws.length, 0) + M.extraRules.length;
    expect(rules).toHaveLength(expected);
    expect(rules).toHaveLength(25);
    expect(new Set(rules.map(r => r.id)).size).toBe(rules.length);
  });

  it('nummeriert je Firewall in Zehnerschritten', () => {
    const {rules} = setup();
    expect(rules.filter(r => r.fw === 'fwp').map(r => r.nr)).toEqual([10, 20, 30]);
  });

  it('nimmt Quelle und Ziel aus den Objektgruppen der Bausteine', () => {
    const {M, rules} = setup();
    const r = rules.find(x => x.conn === 'c1');
    expect(r.src.name).toBe(M.nodes.find(n => n.id === 'kunde').grp.name);
    expect(r.dst.name).toBe(M.nodes.find(n => n.id === 'waf').grp.name);
    expect(r.svc).toBe('tcp/443');
  });

  it('erlaubt je Firewall einen abweichenden Stand', () => {
    const {rules} = setup(M => { M.conns.find(c => c.id === 'c5').per = {fwt: {status: 'pending', ticket: 'REQ1'}}; });
    expect(rules.find(r => r.conn === 'c5' && r.fw === 'fwt')).toMatchObject({status: 'pending', ticket: 'REQ1'});
    expect(rules.find(r => r.conn === 'c5' && r.fw === 'anfw')).toMatchObject({status: 'ok', ticket: 'CHG0042518'});
  });

  it('der Status einer Verbindung ist der schlechteste ihrer Regeln', () => {
    const {R, rules, conn} = setup(M => { M.conns.find(c => c.id === 'c5').per = {fwt: {status: 'missing', ticket: null}}; });
    expect(statusOf(conn('c5'), R, rules)).toBe('missing');
    expect(worst(['ok', 'pending', 'ok'])).toBe('pending');
    expect(worst([])).toBe('ok');
  });

  it('führt Zusatzregeln ohne Verbindung', () => {
    const {rules} = setup();
    const extra = rules.filter(r => !r.conn);
    expect(extra).toHaveLength(2);
    expect(extra.every(r => r.extra)).toBe(true);
  });

  it('leitet den Ticketstand aus den Regeln ab und baut den Link', () => {
    const {M, rules} = setup(M => { M.meta.ticketUrl = 'https://tickets.example/{id}'; });
    const t = ticketInfoOf(M, rules, 'CHG0041872');
    expect(t.state).toBe('Umgesetzt');
    expect(t.url).toBe('https://tickets.example/CHG0041872');
    expect(ticketInfoOf(M, rules, 'GIBT-ES-NICHT').state).toBe('Ohne Regel');
  });
});
