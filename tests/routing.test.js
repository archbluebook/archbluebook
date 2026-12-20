import { describe, expect, it } from 'vitest';
import { buildRules, computeRoutes, statusOf, ticketInfoOf, worst } from '../src/core/routing.js';
import { sample } from './helpers.js';

const setup = (change = () => {}) => {
  const M = sample();
  change(M);
  const R = computeRoutes(M), rules = buildRules(M, R);
  return {M, R, rules, conn: id => M.conns.find(c => c.id === id)};
};

describe('routing', () => {
  it('routes a connection through the firewalls of the modeled crossings', () => {
    const {R} = setup();
    expect(R.get('c1').fws).toEqual(['fwp']);            // Internet → DMZ
    expect(R.get('c5').fws).toEqual(['fwt', 'anfw']);    // DMZ → transit hub → AWS
  });

  it('needs no firewall within a zone', () => {
    const {R, rules, conn} = setup();
    expect(R.get('c3').fws).toEqual([]);                 // WAF → reverse proxy, both in the DMZ
    expect(statusOf(conn('c3'), R, rules)).toBe('intra');
  });

  it('reports connections between zones without a crossing', () => {
    const {R, rules, conn} = setup(M => { M.transitions = M.transitions.filter(t => t.id !== 't1'); });
    expect(R.get('c1').nopath).toBe(true);
    expect(statusOf(conn('c1'), R, rules)).toBe('nopath');
    expect(rules.some(r => r.conn === 'c1')).toBe(false);
  });

  it('gives every route a drawable path with at least two points', () => {
    const {M, R} = setup();
    for (const c of M.conns) {
      const r = R.get(c.id);
      expect(r.pts.length).toBeGreaterThanOrEqual(2);
      expect(r.d.startsWith('M')).toBe(true);
    }
  });
});

describe('firewall rules', () => {
  it('derives exactly one rule per connection and firewall', () => {
    const {M, R, rules} = setup();
    const expected = M.conns.reduce((n, c) => n + R.get(c.id).fws.length, 0) + M.extraRules.length;
    expect(rules).toHaveLength(expected);
    expect(rules).toHaveLength(25);
    expect(new Set(rules.map(r => r.id)).size).toBe(rules.length);
  });

  it('numbers per firewall in steps of ten', () => {
    const {rules} = setup();
    expect(rules.filter(r => r.fw === 'fwp').map(r => r.nr)).toEqual([10, 20, 30]);
  });

  it('takes source and destination from the object groups of the components', () => {
    const {M, rules} = setup();
    const r = rules.find(x => x.conn === 'c1');
    expect(r.src.name).toBe(M.nodes.find(n => n.id === 'kunde').grp.name);
    expect(r.dst.name).toBe(M.nodes.find(n => n.id === 'waf').grp.name);
    expect(r.svc).toBe('tcp/443');
  });

  it('allows a differing state per firewall', () => {
    const {rules} = setup(M => { M.conns.find(c => c.id === 'c5').per = {fwt: {status: 'pending', ticket: 'REQ1'}}; });
    expect(rules.find(r => r.conn === 'c5' && r.fw === 'fwt')).toMatchObject({status: 'pending', ticket: 'REQ1'});
    expect(rules.find(r => r.conn === 'c5' && r.fw === 'anfw')).toMatchObject({status: 'ok', ticket: 'CHG0042518'});
  });

  it('the status of a connection is the worst of its rules', () => {
    const {R, rules, conn} = setup(M => { M.conns.find(c => c.id === 'c5').per = {fwt: {status: 'missing', ticket: null}}; });
    expect(statusOf(conn('c5'), R, rules)).toBe('missing');
    expect(worst(['ok', 'pending', 'ok'])).toBe('pending');
    expect(worst([])).toBe('ok');
  });

  it('lists extra rules without a connection', () => {
    const {rules} = setup();
    const extra = rules.filter(r => !r.conn);
    expect(extra).toHaveLength(2);
    expect(extra.every(r => r.extra)).toBe(true);
  });

  it('derives the ticket state from the rules and builds the link', () => {
    const {M, rules} = setup(M => { M.meta.ticketUrl = 'https://tickets.example/{id}'; });
    const t = ticketInfoOf(M, rules, 'CHG0041872');
    expect(t.state).toBe('Umgesetzt');
    expect(t.url).toBe('https://tickets.example/CHG0041872');
    expect(ticketInfoOf(M, rules, 'GIBT-ES-NICHT').state).toBe('Ohne Regel');
  });
});
