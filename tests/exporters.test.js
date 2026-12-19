import { describe, expect, it } from 'vitest';
import { archimateXml, docsMarkdown, rulesCsv } from '../src/core/exporters.js';
import { buildRules, computeRoutes } from '../src/core/routing.js';
import { sample } from './helpers.js';

const M = sample(), R = computeRoutes(M), rules = buildRules(M, R);

describe('Exporte', () => {
  it('CSV: Kopfzeile, eine Zeile je Regel, Semikolon, BOM für Excel', () => {
    const csv = rulesCsv(M, rules);
    expect(csv.charCodeAt(0)).toBe(0xFEFF);
    const lines = csv.slice(1).trimEnd().split('\r\n');
    expect(lines).toHaveLength(rules.length + 1);
    expect(lines[0].split(';')[0]).toBe('Firewall');
    expect(lines[1]).toContain('fw-perimeter-01');
  });

  it('CSV: schützt Trennzeichen und Anführungszeichen', () => {
    const m = sample();
    m.conns[0].purpose = 'A; "B"';
    const csv = rulesCsv(m, buildRules(m, computeRoutes(m)));
    expect(csv).toContain('"A; ""B"""');
  });

  it('Markdown: eine Seite je Komponente und das Regelwerk', () => {
    const md = docsMarkdown(M, R, rules);
    expect(md.startsWith('# Kundenportal')).toBe(true);
    for (const n of M.nodes) expect(md).toContain(`### ${n.name}`);
    expect(md).toContain('allow_kunde_to_waf');
  });

  it('ArchiMate: ein Element je Fläche, Firewall und Baustein, Flüsse je Verbindung', () => {
    const xml = archimateXml(M);
    expect(xml.startsWith('<?xml')).toBe(true);
    expect(xml.match(/<element /g)).toHaveLength(M.areas.length + M.fws.length + M.nodes.length);
    expect(xml.match(/xsi:type="Flow"/g)).toHaveLength(M.conns.length);
    expect(xml).toContain('</model>');
  });

  it('ArchiMate: maskiert Sonderzeichen', () => {
    const m = sample();
    m.nodes[0].name = 'A & B <C>';
    expect(archimateXml(m)).toContain('A &amp; B &lt;C&gt;');
  });
});
