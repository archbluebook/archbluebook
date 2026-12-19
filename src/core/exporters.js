// Exporte als Text: Regelwerk (CSV), Dokumentation (Markdown), ArchiMate-Austauschdatei (XML).
// Reine Funktionen auf Modell, Wegen und Regeln, ohne DOM.
import { TYPES, ST, SLO, areaKindLabel, roleOf } from './catalog.js';
import { statusOf } from './routing.js';
import { IFC_SECTIONS, IFC_ST, contractState, ifcTeam, ifcTitle, interfacesOf } from './interfaces.js';

/** Regelwerk als CSV mit Semikolon, so wie Excel es in deutscher Einstellung erwartet. */
export function rulesCsv(M, rules) {
  const q = v => { const s = String(v == null ? '' : v); return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const addr = g => g.m.map(m => m[0]).join(', ');
  const fw = id => (M.fws.find(f => f.id === id) || {}).name || id;
  const head = ['Firewall', 'Nr', 'Regel', 'Quelle', 'Quelladressen', 'Ziel', 'Zieladressen', 'Dienst', 'Protokoll', 'Aktion', 'Ticket', 'Status', 'Gültig', 'Zweck', 'Im Modell'];
  const rows = rules.map(r => [fw(r.fw), r.nr, r.name, r.src.name, addr(r.src), r.dst.name, addr(r.dst), r.svc, r.proto, r.action, r.ticket || '', ST[r.status].l, r.valid, r.note, r.conn ? 'ja' : 'nein']);
  return '\uFEFF' + [head, ...rows].map(r => r.map(q).join(';')).join('\r\n') + '\r\n';
}

/** Dokumentation aller Komponenten und das Regelwerk als Markdown. */
export function docsMarkdown(M, R, rules) {
  const cell = s => String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const node = id => M.nodes.find(n => n.id === id), fw = id => (M.fws.find(f => f.id === id) || {}).name || id;
  let md = `# ${M.meta.name}${M.meta.env ? ', ' + M.meta.env : ''}\n\nArchitekturdokumentation${M.meta.modelVersion ? `, Modell v${M.meta.modelVersion}` : ''}. ${M.nodes.length} Komponenten, ${M.conns.length} Verbindungen, ${M.fws.length} Firewalls, ${rules.length} Firewall-Regeln.\n`;
  md += `\n## Netzwerkzonen\n\n| Zone | Art | Netz, Standort | Komponenten |\n|---|---|---|---|\n`;
  for (const a of M.areas.filter(a => a.seg)) md += `| ${cell(a.label)} | ${areaKindLabel(a)} | ${cell(a.sub)} | ${M.nodes.filter(n => n.seg === a.seg).length} |\n`;
  md += `\n## Komponenten\n`;
  const groups = [...M.segments.map(s => [s.name, M.nodes.filter(n => n.seg === s.id)]), ['Ohne Zone', M.nodes.filter(n => !M.segments.some(s => s.id === n.seg))]];
  for (const [name, ns] of groups) {
    if (!ns.length) continue;
    md += `\n### ${name}\n`;
    for (const n of ns) {
      const t = TYPES[n.type], cs = M.conns.filter(c => c.from === n.id || c.to === n.id);
      md += `\n#### ${n.name}\n\n${t.label}${n.tech ? ' · ' + n.tech : ''}\n\n${n.desc || 'Noch nicht beschrieben.'}\n`;
      for (const p of n.doc.more) md += `\n${p}\n`;
      md += `\n- Verantwortlich: ${n.owner || 'noch offen'}\n- Kritikalität: ${n.crit}${SLO[n.crit] ? ` (${SLO[n.crit]})` : ''}\n- ArchiMate: ${t.am[0]}\n- Objektgruppe: \`${n.grp.name}\`${n.grp.m.length ? ' (' + n.grp.m.map(m => m[0]).join(', ') + ')' : ''}\n`;
      if (cs.length) {
        md += `\n| Richtung | Gegenstelle | Protokoll | Firewalls | Freigabe | Zweck |\n|---|---|---|---|---|---|\n`;
        for (const c of cs) { const out = c.from === n.id, o = node(out ? c.to : c.from), st = statusOf(c, R, rules), r = R.get(c.id);
          md += `| ${out ? 'ausgehend' : 'eingehend'} | ${cell(o.name)} | ${cell(c.proto)} · ${cell(c.port)} | ${r && r.fws.length ? r.fws.map(fw).map(cell).join(', ') : '–'} | ${ST[st].l} | ${cell(c.purpose)} |\n`; }
      }
      if (n.doc.adr.length) md += `\nArchitekturentscheidungen:\n\n${n.doc.adr.map(a => `- ${a}`).join('\n')}\n`;
      if (n.doc.links.length) md += `\nWeiterführend:\n\n${n.doc.links.map(([k, v]) => `- ${k}: ${v}`).join('\n')}\n`;
    }
  }
  md += interfacesMarkdown(M, 2);
  md += `\n## Firewall-Regeln\n`;
  for (const f of M.fws) {
    const rs = rules.filter(r => r.fw === f.id);
    md += `\n### ${f.name}\n\n${[f.kind, f.vendor, f.mgmt && 'Verwaltung: ' + f.mgmt, f.a && `${f.a} ↔ ${f.b}`].filter(Boolean).join(' · ')}\n`;
    if (!rs.length) { md += `\nKeine Regeln.\n`; continue; }
    md += `\n| Nr. | Regel | Quelle | Ziel | Dienst | Ticket | Status | Gültig |\n|---|---|---|---|---|---|---|---|\n`;
    for (const r of rs) md += `| ${r.nr} | \`${cell(r.name)}\` | ${cell(r.src.name)} | ${cell(r.dst.name)} | ${cell(r.svc)} | ${cell(r.ticket || '–')} | ${ST[r.status].l} | ${cell(r.valid)} |\n`;
  }
  const tk = Object.entries(M.tickets);
  if (tk.length) {
    md += `\n## Tickets\n\n| Ticket | Titel | Antragsteller | Datum |\n|---|---|---|---|\n`;
    for (const [id, t] of tk) md += `| ${cell(id)} | ${cell(t.title)} | ${cell(t.by)} | ${cell(t.date)} |\n`;
  }
  return md;
}

/**
 * Schnittstellen über die Systemgrenze: Verzeichnis und je Schnittstelle der Vertrag, als Markdown.
 * level 1 liefert ein eigenes Dokument, level 2 einen Abschnitt der Gesamtdokumentation.
 */
export function interfacesMarkdown(M, level = 1) {
  const cell = s => String(s == null ? '' : s).replace(/\|/g, '\\|').replace(/\n/g, ' ');
  const h = '#'.repeat(level), ifs = interfacesOf(M);
  let md = level === 1 ? `# Schnittstellen ${M.meta.name}${M.meta.env ? ', ' + M.meta.env : ''}\n` : `\n## Schnittstellen\n`;
  if (!ifs.length) return md + `\nKeine Schnittstellen zu Nachbarsystemen dokumentiert.\n`;
  md += `\n| Nachbarsystem | Schnittstelle | Richtung | Technologie | Verfügbarkeit | Vertrag |\n|---|---|---|---|---|---|\n`;
  for (const f of ifs) md += `| ${cell(f.other.name)} | ${cell(ifcTitle(f))} | ${f.dir === 'in' ? 'eingehend' : 'ausgehend'} | ${cell(f.conn.proto)} · ${cell(f.conn.port)} | ${cell((f.conn.ifc || {}).sla || '–')} | ${IFC_ST[contractState(f.conn)].l} |\n`;
  for (const f of ifs) {
    const k = f.conn.ifc, st = contractState(f.conn);
    md += `\n${h}# ${f.other.name}: ${ifcTitle(f)}\n\n`;
    md += `- Richtung: ${f.dir === 'in' ? `eingehend, ${f.other.name} ruft ${f.ours.name} auf` : `ausgehend, ${f.ours.name} ruft ${f.other.name} auf`}\n- Technologie: ${f.conn.proto}, Port ${f.conn.port}\n- Vertrag: ${IFC_ST[st].l}${k && k.since ? `, gültig seit ${k.since}` : ''}\n`;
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
 * ArchiMate Model Exchange File (Open Group, Format 3.x): Elemente und Beziehungen, ohne Diagramme.
 * Experimentell: nicht gegen das Schema oder ein anderes Werkzeug geprüft.
 */
export function archimateXml(M) {
  const el = [], rel = [], inside = (a, x, y) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h;
  const E = (id, type, name, doc) => el.push(`    <element identifier="${id}" xsi:type="${type}">\n      <name xml:lang="de">${xml(name)}</name>${doc ? `\n      <documentation xml:lang="de">${xml(doc)}</documentation>` : ''}\n    </element>`);
  const Rl = (id, type, s, t, name) => rel.push(`    <relationship identifier="${id}" source="${s}" target="${t}" xsi:type="${type}">${name ? `\n      <name xml:lang="de">${xml(name)}</name>\n    ` : ''}</relationship>`);
  for (const a of M.areas) E(xid('a', a.id), a.seg || a.kind === 'group' ? 'Grouping' : 'Node', a.label, [roleOf(a) && roleOf(a).label, a.sub].filter(Boolean).join(', '));
  for (const f of M.fws) E(xid('f', f.id), 'Node', f.name, [f.kind, f.vendor].filter(Boolean).join(', '));
  for (const n of M.nodes) E(xid('n', n.id), TYPES[n.type].am[0].replace(/ /g, ''), n.name, [n.tech, n.desc].filter(Boolean).join('. '));
  // Enthaltensein: jede Fläche und jeder Baustein hängt an der kleinsten Fläche, die ihn umschließt
  const host = (x, y, self) => M.areas.filter(a => a !== self && inside(a, x, y) && (!self || (inside(a, self.x + self.w, self.y + self.h) && a.w * a.h > self.w * self.h))).sort((p, q) => p.w * p.h - q.w * q.h)[0];
  let k = 0;
  for (const a of M.areas) { const h = host(a.x, a.y, a); if (h) Rl(xid('r', ++k), h.seg || h.kind === 'group' ? 'Aggregation' : 'Composition', xid('a', h.id), xid('a', a.id)); }
  for (const n of M.nodes) { const h = host(n.x, n.y); if (h) Rl(xid('r', ++k), h.seg || h.kind === 'group' ? 'Aggregation' : 'Association', xid('a', h.id), xid('n', n.id)); }
  for (const c of M.conns) Rl(xid('c', c.id), 'Flow', xid('n', c.from), xid('n', c.to), `${c.proto} ${c.port}`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<model xmlns="http://www.opengroup.org/xsd/archimate/3.0/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:schemaLocation="http://www.opengroup.org/xsd/archimate/3.0/ http://www.opengroup.org/xsd/archimate/3.1/archimate3_Model.xsd" identifier="${xid('model', M.meta.name || 'modell')}">\n  <name xml:lang="de">${xml(M.meta.name)}${M.meta.env ? ', ' + xml(M.meta.env) : ''}</name>\n  <elements>\n${el.join('\n')}\n  </elements>\n  <relationships>\n${rel.join('\n')}\n  </relationships>\n</model>\n`;
}
