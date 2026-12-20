import { describe, expect, it } from 'vitest';
import { archimateXml, docsMarkdown, interfacesMarkdown, rulesCsv } from '../src/core/exporters.js';
import { interfacesOf } from '../src/core/interfaces.js';
import { setLang } from '../src/core/i18n.js';
import { buildRules, computeRoutes } from '../src/core/routing.js';
import { sample } from './helpers.js';

const M = sample(), R = computeRoutes(M), rules = buildRules(M, R);

describe('exports', () => {
  it('CSV: header row, one row per rule, semicolon, BOM for Excel', () => {
    const csv = rulesCsv(M, rules);
    expect(csv.charCodeAt(0)).toBe(0xFEFF);
    const lines = csv.slice(1).trimEnd().split('\r\n');
    expect(lines).toHaveLength(rules.length + 1);
    expect(lines[0].split(';')[0]).toBe('Firewall');
    expect(lines[1]).toContain('fw-perimeter-01');
  });

  it('CSV: escapes separators and quotes', () => {
    const m = sample();
    m.conns[0].purpose = 'A; "B"';
    const csv = rulesCsv(m, buildRules(m, computeRoutes(m)));
    expect(csv).toContain('"A; ""B"""');
  });

  it('Markdown: one page per component and the rule set', () => {
    const md = docsMarkdown(M, R, rules);
    expect(md.startsWith('# Kundenportal')).toBe(true);
    for (const n of M.nodes) expect(md).toContain(`### ${n.name}`);
    expect(md).toContain('allow_kunde_to_waf');
  });

  it('ArchiMate: one element per area, firewall and component, flows per connection', () => {
    const xml = archimateXml(M);
    expect(xml.startsWith('<?xml')).toBe(true);
    expect(xml.match(/<element /g)).toHaveLength(M.areas.length + M.fws.length + M.nodes.length);
    expect(xml.match(/xsi:type="Flow"/g)).toHaveLength(M.conns.length);
    expect(xml).toContain('</model>');
  });

  it('ArchiMate: escapes special characters', () => {
    const m = sample();
    m.nodes[0].name = 'A & B <C>';
    expect(archimateXml(m)).toContain('A &amp; B &lt;C&gt;');
  });

  it('ArchiMate: names carry the language of the export', () => {
    expect(archimateXml(M)).toContain('<name xml:lang="de">Kundenportal, Produktion</name>');
    setLang('en');
    const xml = archimateXml(M);
    expect(xml).toContain('<name xml:lang="en">Kundenportal, Produktion</name>');
    expect(xml).not.toContain('xml:lang="de"');
  });
});

describe('exports in English', () => {
  it('CSV: column headers, yes and no, validity', () => {
    setLang('en');
    const lines = rulesCsv(M, rules).slice(1).trimEnd().split('\r\n');
    expect(lines[0]).toBe('Firewall;No;Rule;Source;Source addresses;Destination;Destination addresses;Service;Protocol;Action;Ticket;Status;Valid;Purpose;In model');
    expect(lines[1].split(';').slice(-5)).toEqual(['CHG0041872', 'Implemented', 'no expiry', 'Kundenzugriff auf Portal und App-API', 'yes']);
    expect(lines.some(l => l.endsWith(';no'))).toBe(true);
    expect(lines.join('\n')).not.toMatch(/unbefristet|;ja$|;nein$/m);
  });

  it('Markdown: headings, table headers, criticality and validity', () => {
    setLang('en');
    const md = docsMarkdown(M, R, rules);
    expect(md).toContain(`\nArchitecture documentation, model v1.4. ${M.nodes.length} components, ${M.conns.length} connections, ${M.fws.length} firewalls, ${rules.length} firewall rules.\n`);
    for (const h of ['Network zones', 'Components', 'Interfaces', 'Firewall rules', 'Tickets']) expect(md).toContain(`\n## ${h}\n`);
    expect(md).toContain('| Direction | Peer | Protocol | Firewalls | Clearance | Purpose |\n|---|---|---|---|---|---|\n');
    expect(md).toContain('- Owner: Fachbereich Vertrieb\n- Criticality: high (');
    expect(md).toContain('| CHG0041872 | Implemented | no expiry |');
    expect(md).not.toMatch(/Kritikalität|Verantwortlich|unbefristet|\| (eingehend|ausgehend) \|/);
  });

  it('Markdown: singular for a single component', () => {
    setLang('en');
    const m = sample();
    m.nodes = m.nodes.slice(0, 1); m.conns = [];
    const r = computeRoutes(m);
    expect(docsMarkdown(m, r, buildRules(m, r))).toContain(' 1 component, 0 connections, ');
  });

  it('interfaces as Markdown: title, index and contract', () => {
    setLang('en');
    const md = interfacesMarkdown(M);
    expect(md.startsWith('# Interfaces Kundenportal, Produktion\n')).toBe(true);
    expect(md).toContain('| Neighboring system | Interface | Direction | Technology | Availability | Contract |');
    expect(md.match(/^\| .* \| (inbound|outbound) \|/gm)).toHaveLength(interfacesOf(M).length);
    expect(md).toContain('- Direction: outbound, erp-adapter calls SAP S/4HANA\n- Technology: HTTPS (OData), port 44300\n- Contract: Agreed, valid since 01.09.2025\n');
    expect(md).toContain('Contract: Contract missing');
    const empty = sample();
    for (const n of empty.nodes) n.ext = false;
    expect(interfacesMarkdown(empty)).toBe('# Interfaces Kundenportal, Produktion\n\nNo interfaces to neighboring systems documented.\n');
  });
});

describe('interfaces as Markdown', () => {
  it('lists every interface in the index and describes its contract', () => {
    const md = interfacesMarkdown(M);
    expect(md.startsWith('# Schnittstellen Kundenportal')).toBe(true);
    expect(md.match(/^\| .* \| (eingehend|ausgehend) \|/gm)).toHaveLength(interfacesOf(M).length);
    expect(md).toContain('## SAP S/4HANA: Aufträge in SAP anlegen');
    expect(md).toContain('- Supportkanal: ServiceNow, Gruppe SAP-BASIS');
    expect(md).toContain('  - `SVC_PORTAL_ERP`: Rolle Z_SD_ORDER_CREATE');
    expect(md).toContain('Vertrag: Vertrag fehlt');
  });

  it('appears as a section in the full documentation', () => {
    const md = docsMarkdown(M, R, rules);
    expect(md).toContain('\n## Schnittstellen\n');
    expect(md).toContain('### Partner-Systeme: Partner-API mit Client-Zertifikat');
  });

  it('without a contract does not present the team of the neighboring system as contract content', () => {
    const m = sample();
    delete m.conns.find(c => c.id === 'c17').ifc;
    expect(interfacesMarkdown(m)).not.toContain('SAP-BASIS');
  });
});
