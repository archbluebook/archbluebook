// Exports as text: rule set (CSV), documentation (Markdown), ArchiMate exchange file (XML).
// Pure functions on model, routes and rules, no DOM.
import { TYPES, ST, SLO, areaKindLabel, critLabel, roleOf } from './catalog.js';
import { statusOf, validLabel } from './routing.js';
import { IFC_SECTIONS, IFC_ST, contractState, ifcTeam, ifcTitle, interfacesOf } from './interfaces.js';
import { tr, trn, getLang } from './i18n.js';

// Every text follows the language that is current when the export runs.
/** Header of a Markdown table with its separator row. */
const mdHead = (...keys) => `| ${keys.map(k => tr('exporters.col.' + k)).join(' | ')} |\n|${'---|'.repeat(keys.length)}\n`;

/** Rule set as CSV with semicolons, as Excel expects it with German regional settings. The separator does not follow the language. */
export function rulesCsv(M, rules) {
  const q = v => { const s = String(v == null ? '' : v); return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const addr = g => g.m.map(m => m[0]).join(', ');
  const fw = id => (M.fws.find(f => f.id === id) || {}).name || id;
  const head = ['fw', 'nr', 'rule', 'src', 'srcAddr', 'dst', 'dstAddr', 'svc', 'proto', 'action', 'ticket', 'status', 'valid', 'purpose', 'inModel'].map(k => tr('exporters.csv.' + k));
  const rows = rules.map(r => [fw(r.fw), r.nr, r.name, r.src.name, addr(r.src), r.dst.name, addr(r.dst), r.svc, r.proto, r.action, r.ticket || '', ST[r.status].l, validLabel(r.valid), r.note, tr(r.conn ? 'exporters.yes' : 'exporters.no')]);
  return '\uFEFF' + [head, ...rows].map(r => r.map(q).join(';')).join('\r\n') + '\r\n';
}

/** Documentation of all components and the rule set as Markdown. */
export function docsMarkdown(M, R, rules) {
  const cell = s => String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const node = id => M.nodes.find(n => n.id === id), fw = id => (M.fws.find(f => f.id === id) || {}).name || id;
  const count = {nodes: trn('exporters.count.nodes', M.nodes.length), conns: trn('exporters.count.conns', M.conns.length), fws: trn('exporters.count.fws', M.fws.length), rules: trn('exporters.count.rules', rules.length)};
  let md = `# ${M.meta.name}${M.meta.env ? ', ' + M.meta.env : ''}\n\n${tr(M.meta.modelVersion ? 'exporters.docs.introVersion' : 'exporters.docs.intro', {v: M.meta.modelVersion, ...count})}\n`;
  md += `\n## ${tr('exporters.docs.zones')}\n\n${mdHead('zone', 'kind', 'net', 'components')}`;
  for (const a of M.areas.filter(a => a.seg)) md += `| ${cell(a.label)} | ${areaKindLabel(a)} | ${cell(a.sub)} | ${M.nodes.filter(n => n.seg === a.seg).length} |\n`;
  md += `\n## ${tr('exporters.docs.components')}\n`;
  const groups = [...M.segments.map(s => [s.name, M.nodes.filter(n => n.seg === s.id)]), [tr('exporters.docs.noZone'), M.nodes.filter(n => !M.segments.some(s => s.id === n.seg))]];
  for (const [name, ns] of groups) {
    if (!ns.length) continue;
    md += `\n### ${name}\n`;
    for (const n of ns) {
      const t = TYPES[n.type], cs = M.conns.filter(c => c.from === n.id || c.to === n.id);
      md += `\n#### ${n.name}\n\n${t.label}${n.tech ? ' · ' + n.tech : ''}\n\n${n.desc || tr('exporters.docs.noDesc')}\n`;
      for (const p of n.doc.more) md += `\n${p}\n`;
      md += `\n- ${tr('exporters.label.owner')}: ${n.owner || tr('exporters.open')}\n- ${tr('exporters.label.crit')}: ${critLabel(n.crit)}${SLO[n.crit] ? ` (${SLO[n.crit]})` : ''}\n- ArchiMate: ${t.am[0]}\n- ${tr('exporters.label.group')}: \`${n.grp.name}\`${n.grp.m.length ? ' (' + n.grp.m.map(m => m[0]).join(', ') + ')' : ''}\n`;
      if (cs.length) {
        md += `\n${mdHead('dir', 'peer', 'proto', 'fws', 'clearance', 'purpose')}`;
        for (const c of cs) { const out = c.from === n.id, o = node(out ? c.to : c.from), st = statusOf(c, R, rules), r = R.get(c.id);
          md += `| ${tr(out ? 'exporters.dir.out' : 'exporters.dir.in')} | ${cell(o.name)} | ${cell(c.proto)} · ${cell(c.port)} | ${r && r.fws.length ? r.fws.map(fw).map(cell).join(', ') : '–'} | ${ST[st].l} | ${cell(c.purpose)} |\n`; }
      }
      if (n.doc.adr.length) md += `\n${tr('exporters.docs.adr')}:\n\n${n.doc.adr.map(a => `- ${a}`).join('\n')}\n`;
      if (n.doc.links.length) md += `\n${tr('exporters.docs.links')}:\n\n${n.doc.links.map(([k, v]) => `- ${k}: ${v}`).join('\n')}\n`;
    }
  }
  md += interfacesMarkdown(M, 2);
  md += `\n## ${tr('exporters.docs.rules')}\n`;
  for (const f of M.fws) {
    const rs = rules.filter(r => r.fw === f.id);
    md += `\n### ${f.name}\n\n${[f.kind, f.vendor, f.mgmt && `${tr('exporters.label.mgmt')}: ${f.mgmt}`, f.a && `${f.a} ↔ ${f.b}`].filter(Boolean).join(' · ')}\n`;
    if (!rs.length) { md += `\n${tr('exporters.docs.noRules')}\n`; continue; }
    md += `\n${mdHead('nr', 'rule', 'src', 'dst', 'svc', 'ticket', 'status', 'valid')}`;
    for (const r of rs) md += `| ${r.nr} | \`${cell(r.name)}\` | ${cell(r.src.name)} | ${cell(r.dst.name)} | ${cell(r.svc)} | ${cell(r.ticket || '–')} | ${ST[r.status].l} | ${cell(validLabel(r.valid))} |\n`;
  }
  const tk = Object.entries(M.tickets);
  if (tk.length) {
    md += `\n## ${tr('exporters.docs.tickets')}\n\n${mdHead('ticket', 'title', 'by', 'date')}`;
    for (const [id, t] of tk) md += `| ${cell(id)} | ${cell(t.title)} | ${cell(t.by)} | ${cell(t.date)} |\n`;
  }
  return md;
}

/**
 * Interfaces across the system boundary: index and the contract per interface, as Markdown.
 * level 1 yields a standalone document, level 2 a section of the overall documentation.
 */
export function interfacesMarkdown(M, level = 1) {
  const cell = s => String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const h = '#'.repeat(level), ifs = interfacesOf(M);
  let md = level === 1 ? `# ${tr('exporters.ifc.title', {name: `${M.meta.name}${M.meta.env ? ', ' + M.meta.env : ''}`})}\n` : `\n## ${tr('exporters.ifc.heading')}\n`;
  if (!ifs.length) return md + `\n${tr('exporters.ifc.none')}\n`;
  md += `\n${mdHead('other', 'ifc', 'dir', 'tech', 'sla', 'contract')}`;
  for (const f of ifs) md += `| ${cell(f.other.name)} | ${cell(ifcTitle(f))} | ${tr(f.dir === 'in' ? 'exporters.dir.in' : 'exporters.dir.out')} | ${cell(f.conn.proto)} · ${cell(f.conn.port)} | ${cell((f.conn.ifc || {}).sla || '–')} | ${IFC_ST[contractState(f.conn)].l} |\n`;
  for (const f of ifs) {
    const k = f.conn.ifc, st = contractState(f.conn);
    md += `\n${h}# ${f.other.name}: ${ifcTitle(f)}\n\n`;
    md += `- ${tr('exporters.col.dir')}: ${tr(f.dir === 'in' ? 'exporters.ifc.dirIn' : 'exporters.ifc.dirOut', {other: f.other.name, ours: f.ours.name})}\n- ${tr('exporters.col.tech')}: ${tr('exporters.ifc.tech', {proto: f.conn.proto, port: f.conn.port})}\n- ${tr('exporters.col.contract')}: ${k && k.since ? tr('exporters.ifc.since', {state: IFC_ST[st].l, since: k.since}) : IFC_ST[st].l}\n`;
    if (!k) continue;
    for (const s of IFC_SECTIONS) {
      const rows = s.fields.map(([key, label, , kind]) => {
        const v = key === 'team' ? ifcTeam(f) : k[key];
        if (!v || !v.length) return '';
        return kind === 'pairs' ? `- ${label}:\n${v.map(([a, b]) => `  - ${key === 'users' ? '`' + a + '`' : a}${b ? ': ' + b : ''}`).join('\n')}\n` : `- ${label}: ${String(v).replace(/\n/g, ' ')}\n`;
      }).join('');
      if (rows) md += `\n**${s.title}**\n\n${rows}`;
    }
  }
  return md;
}

const xml = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'}[c]));
const xid = (p, id) => 'id-' + p + '-' + String(id).replace(/[^A-Za-z0-9_-]/g, '_');

/**
 * ArchiMate Model Exchange File (Open Group, format 3.x): elements and relationships, no diagrams.
 * Experimental: not validated against the schema or another tool.
 */
export function archimateXml(M) {
  const lang = getLang(), el = [], rel = [], inside = (a, x, y) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h;
  const E = (id, type, name, doc) => el.push(`    <element identifier="${id}" xsi:type="${type}">\n      <name xml:lang="${lang}">${xml(name)}</name>${doc ? `\n      <documentation xml:lang="${lang}">${xml(doc)}</documentation>` : ''}\n    </element>`);
  const Rl = (id, type, s, t, name) => rel.push(`    <relationship identifier="${id}" source="${s}" target="${t}" xsi:type="${type}">${name ? `\n      <name xml:lang="${lang}">${xml(name)}</name>\n    ` : ''}</relationship>`);
  for (const a of M.areas) E(xid('a', a.id), a.seg || a.kind === 'group' ? 'Grouping' : 'Node', a.label, [roleOf(a) && roleOf(a).label, a.sub].filter(Boolean).join(', '));
  for (const f of M.fws) E(xid('f', f.id), 'Node', f.name, [f.kind, f.vendor].filter(Boolean).join(', '));
  for (const n of M.nodes) E(xid('n', n.id), TYPES[n.type].am[0].replace(/ /g, ''), n.name, [n.tech, n.desc].filter(Boolean).join('. '));
  // Containment: every area and every component hangs off the smallest area that encloses it
  const host = (x, y, self) => M.areas.filter(a => a !== self && inside(a, x, y) && (!self || (inside(a, self.x + self.w, self.y + self.h) && a.w * a.h > self.w * self.h))).sort((p, q) => p.w * p.h - q.w * q.h)[0];
  let k = 0;
  for (const a of M.areas) { const h = host(a.x, a.y, a); if (h) Rl(xid('r', ++k), h.seg || h.kind === 'group' ? 'Aggregation' : 'Composition', xid('a', h.id), xid('a', a.id)); }
  for (const n of M.nodes) { const h = host(n.x, n.y); if (h) Rl(xid('r', ++k), h.seg || h.kind === 'group' ? 'Aggregation' : 'Association', xid('a', h.id), xid('n', n.id)); }
  for (const c of M.conns) Rl(xid('c', c.id), 'Flow', xid('n', c.from), xid('n', c.to), `${c.proto} ${c.port}`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<model xmlns="http://www.opengroup.org/xsd/archimate/3.0/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengroup.org/xsd/archimate/3.0/ http://www.opengroup.org/xsd/archimate/3.1/archimate3_Model.xsd" identifier="${xid('model', M.meta.name || tr('exporters.archimate.model'))}">\n  <name xml:lang="${lang}">${xml(M.meta.name)}${M.meta.env ? ', ' + xml(M.meta.env) : ''}</name>\n  <elements>\n${el.join('\n')}\n  </elements>\n  <relationships>\n${rel.join('\n')}\n  </relationships>\n</model>\n`;
}
