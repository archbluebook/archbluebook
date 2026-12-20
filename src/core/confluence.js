// Confluence-Export: das Modell als Seitenbaum im Speicherformat von Confluence (XHTML mit ac:-Makros),
// dazu das Paket aus Seiten, Anhängen, Inhaltsverzeichnis (manifest.json) und Hochladeskript.
// Reine Funktionen auf Modell, Wegen und Regeln, ohne DOM. Das Hochladen selbst erledigt scripts/confluence-upload.mjs
// außerhalb der App, denn die App geht zur Laufzeit nicht ins Netz (ADR 0011).
import { TYPES, ST, SLO, areaKindLabel, PROV, RANK } from './catalog.js';
import { statusOf, ticketInfoOf } from './routing.js';
import { IFC_SECTIONS, IFC_ST, interfacesOf, contractState, ifcTitle, ifcTeam } from './interfaces.js';
import { slug } from './util.js';
import { BRAND } from './brand.js';

export const PACKAGE_FORMAT = BRAND.id + '-confluence';
export const PACKAGE_VERSION = 1;
/** Stichwort an jeder erzeugten Seite. Das Hochladeskript erkennt daran, welche Seiten es überschreiben darf. */
export const LABEL = BRAND.id;

/** Vorgabe für den Vorsatz der Seitentitel: Projektname und Umgebung. */
export const defaultPrefix = M => `${M.meta.name}${M.meta.env ? ', ' + M.meta.env : ''}`;

/* ---------- Bausteine des Speicherformats ---------- */
// Zeichen, die XML nicht erlaubt, fallen weg. Sonst weist Confluence die ganze Seite ab.
const x = s => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const cdata = s => `<![CDATA[${String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/]]>/g, ']]]]><![CDATA[>')}]]>`;
const macro = (name, params = {}, body = '') => `<ac:structured-macro ac:name="${name}" ac:schema-version="1">${Object.entries(params).map(([k, v]) => `<ac:parameter ac:name="${k}">${x(v)}</ac:parameter>`).join('')}${body ? `<ac:rich-text-body>${body}</ac:rich-text-body>` : ''}</ac:structured-macro>`;
const COLOUR = {ok: 'Green', pending: 'Yellow', missing: 'Red', undoc: 'Red', nopath: 'Red', expired: 'Grey', intra: 'Blue'};
const status = (st, text) => macro('status', {colour: COLOUR[st] || 'Grey', title: text || ST[st].l});
// Stand eines Schnittstellenvertrags
const IFC_COLOUR = {agreed: 'Green', draft: 'Yellow', none: 'Red', ended: 'Grey'};
const ifcStatus = (st, text) => macro('status', {colour: IFC_COLOUR[st], title: text || IFC_ST[st].l});
const pageLink = (title, text) => `<ac:link><ri:page ri:content-title="${x(title)}"/><ac:plain-text-link-body>${cdata(text)}</ac:plain-text-link-body></ac:link>`;
const fileLink = (file, text) => `<ac:link><ri:attachment ri:filename="${x(file)}"/><ac:plain-text-link-body>${cdata(text)}</ac:plain-text-link-body></ac:link>`;
const image = (file, width) => `<ac:image${width ? ` ac:width="${width}"` : ''}><ri:attachment ri:filename="${x(file)}"/></ac:image>`;
const isUrl = s => /^https?:\/\//i.test(s);
const extLink = (url, text) => (isUrl(url) ? `<a href="${x(url)}">${x(text)}</a>` : x(text));
const code = s => `<code>${x(s)}</code>`;
const list = items => `<ul>${items.map(i => `<li>${i}</li>`).join('')}</ul>`;
// Zellen sind fertiges Speicherformat: Wer sie füllt, maskiert Text aus dem Modell mit x().
const table = (head, rows, empty) => (rows.length ? `<table><tbody><tr>${head.map(h => `<th>${x(h)}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>` : `<p>${x(empty)}</p>`);
const props = pairs => `<table><tbody>${pairs.filter(p => p[1] !== '' && p[1] != null).map(([k, v]) => `<tr><th>${x(k)}</th><td>${v}</td></tr>`).join('')}</tbody></table>`;
const FOOT = `<p><em>Erzeugt mit ${BRAND.name}. Änderungen gehören ins Modell: Der nächste Export überschreibt diese Seite.</em></p>`;
const LAYER = {biz: 'Business', app: 'Application', tech: 'Technology'};
const dmy = d => { const p = n => String(n).padStart(2, '0'); return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`; };

/** Breite und Höhe eines PNG aus seinem Kopf, oder null. */
export function pngSize(d) {
  if (!d || d.length < 24 || d[0] !== 0x89 || d[1] !== 0x50 || d[2] !== 0x4E || d[3] !== 0x47) return null;
  const v = new DataView(d.buffer, d.byteOffset, d.byteLength);
  return {w: v.getUint32(16), h: v.getUint32(20)};
}

/**
 * Der Seitenbaum. Eltern stehen vor ihren Kindern.
 * @param opt prefix (Vorsatz der Titel), date, files: Dateinamen der Anhänge {overview, overviewWidth, context, contextWidth, deployment, deploymentWidth, deploymentSvg, project, csv}
 * @returns {{key: string, parent: string|null, title: string, body: string, labels: string[], attachments: string[]}[]}
 */
export function confluencePages(M, R, rules, opt = {}) {
  const prefix = String(opt.prefix || '').trim() || defaultPrefix(M), f = opt.files || {}, date = opt.date || new Date();
  const pages = [], used = new Set(), titles = {};
  // Titel sind in einem Confluence-Bereich eindeutig, auch ohne Rücksicht auf Groß- und Kleinschreibung
  const claim = (...wishes) => {
    const full = w => `${prefix} – ${w}`.replace(/\s+/g, ' ').trim().slice(0, 240);
    let u = wishes.map(full).find(w => !used.has(w.toLowerCase()));
    for (let i = 2; !u; i++) { const c = `${full(wishes[0])} (${i})`; if (!used.has(c.toLowerCase())) u = c; }
    used.add(u.toLowerCase());
    return u;
  };
  const add = (key, parent, body, o = {}) => pages.push({key, parent, title: titles[key], body, labels: [LABEL, ...(o.labels || [])], attachments: (o.attachments || []).filter(Boolean)});
  const segName = id => ([...M.segments, ...M.junctions].find(s => s.id === id) || {}).name || 'ohne Zone';
  const node = id => M.nodes.find(n => n.id === id), fw = id => M.fws.find(x => x.id === id);
  const zones = M.areas.filter(a => a.seg);
  const tickets = Object.keys(M.tickets);
  const ifs = interfacesOf(M);

  // Erst alle Titel vergeben, damit jede Seite auf jede andere verweisen kann
  titles.root = claim('Architektur');
  titles.deployment = claim('Deployment View');
  titles.zones = claim('Netzwerkzonen');
  titles.nodes = claim('Komponenten');
  titles.conns = claim('Verbindungen');
  if (ifs.length) titles.ifcs = claim('Schnittstellen');
  titles.fws = claim('Firewall-Freigaben');
  if (tickets.length) titles.tickets = claim('Tickets');
  for (const n of M.nodes) titles['node:' + n.id] = claim(n.name, `${n.name} (${segName(n.seg)})`);
  for (const w of M.fws) titles['fw:' + w.id] = claim(w.name, `${w.name} (Firewall)`);
  for (const i of ifs) titles['ifc:' + i.conn.id] = claim(`${i.other.name}: ${ifcTitle(i)}`, `${i.other.name}: ${ifcTitle(i)} (${i.ours.name})`);

  const nodeLink = n => pageLink(titles['node:' + n.id], n.name);
  const fwLink = id => { const w = fw(id); return w ? pageLink(titles['fw:' + id], w.name) : x(id); };
  const ticketCell = id => { if (!id) return '–'; const t = ticketInfoOf(M, rules, id); return isUrl(t.url) ? `<a href="${x(t.url)}">${x(id)}</a>` : code(id); };
  const fwsOf = c => (R.get(c.id) || {fws: []}).fws;
  const connTickets = c => [...new Set(rules.filter(r => r.conn === c.id).map(r => r.ticket).filter(Boolean))];
  const groupText = g => g.m.map(([a, b]) => `${code(a)}${b ? ' ' + x(b) : ''}`).join('<br/>') || 'noch keine Adressen';
  const byStatus = rs => Object.keys(ST).map(k => [k, rs.filter(r => r.status === k).length]).filter(([, n]) => n);

  /* --- Wurzel --- */
  const m = M.meta, crossing = M.conns.filter(c => fwsOf(c).length).length;
  add('root', null,
    macro('info', {}, `<p>Diese Seiten erzeugt ${BRAND.name} aus dem Architekturmodell${m.modelVersion ? ` (Modell v${x(m.modelVersion)})` : ''}, Stand ${dmy(date)}. Änderungen gehören ins Modell: Der nächste Export überschreibt die Seiten.${f.project ? ` Das Modell hängt als ${fileLink(f.project, f.project)} an dieser Seite.` : ''}</p>`)
    + (f.overview ? `<h2>Übersicht</h2><p>${image(f.overview, f.overviewWidth)}</p>` : '')
    + `<h2>Kennzahlen</h2>` + props([
      ['Projekt', x(m.name)], ['Umgebung', x(m.env)], ['Modellversion', x(m.modelVersion)],
      ['Netzwerkzonen', pageLink(titles.zones, String(zones.length))],
      ['Komponenten', pageLink(titles.nodes, String(M.nodes.length))],
      ['Verbindungen', `${pageLink(titles.conns, String(M.conns.length))}, davon ${crossing} über eine Firewall`],
      ['Schnittstellen', ifs.length ? `${pageLink(titles.ifcs, String(ifs.length))} zu ${new Set(ifs.map(i => i.other.id)).size} Nachbarsystemen ${Object.keys(IFC_ST).map(k => [k, ifs.filter(i => contractState(i.conn) === k).length]).filter(([, n]) => n).map(([k, n]) => ifcStatus(k, `${n} ${IFC_ST[k].l}`)).join(' ')}` : ''],
      ['Firewalls', pageLink(titles.fws, String(M.fws.length))],
      ['Firewall-Regeln', `${rules.length}${rules.length ? ' ' + byStatus(rules).map(([k, n]) => status(k, `${n} ${ST[k].l}`)).join(' ') : ''}`]])
    + `<h2>Seiten</h2>` + macro('children', {all: 'true'}),
    {attachments: [f.overview, f.project]});

  /* --- Deployment View --- */
  const cnt = {};
  for (const n of M.nodes) { const [el, layer] = TYPES[n.type].am; cnt[el] = cnt[el] || {n: 0, layer}; cnt[el].n++; }
  const plat = M.areas.filter(a => a.kind === 'cluster' || a.kind === 'ns').length;
  if (plat + M.fws.length) { cnt.Node = cnt.Node || {n: 0, layer: 'tech'}; cnt.Node.n += plat + M.fws.length; }
  add('deployment', 'root',
    (f.deployment ? `<p>${image(f.deployment, f.deploymentWidth)}</p>` : '')
    + `<p>Die Sicht entsteht aus dem Modell und wird nicht getrennt gepflegt. Die Notation lehnt sich an ArchiMate 3.2 an.${f.deploymentSvg ? ` ${fileLink(f.deploymentSvg, 'Blatt als SVG')}` : ''}</p>`
    + `<h2>Elemente</h2>` + table(['ArchiMate-Element', 'Schicht', 'Anzahl'], [...Object.entries(cnt).map(([k, v]) => [x(k), LAYER[v.layer], String(v.n)]), ['Grouping (Zone, Gruppe)', '–', String(M.areas.filter(a => a.kind === 'zone' || a.kind === 'subzone' || a.kind === 'group').length)]], '')
    + `<h2>Beziehungen</h2>` + props([['Flow', String(M.conns.length)], ['Composition', `${plat} (Cluster, Namespaces)`]]) + FOOT,
    {attachments: [f.deployment, f.deploymentSvg]});

  /* --- Netzwerkzonen --- */
  const loose = M.nodes.filter(n => !M.segments.some(s => s.id === n.seg));
  const zoneRows = zones.map(a => [x(a.label), x(areaKindLabel(a)), x((PROV[a.prov] || {}).label || '–'), x(a.sub), M.nodes.filter(n => n.seg === a.seg).map(nodeLink).join(', ') || '–']);
  if (loose.length) zoneRows.push(['ohne Zone', '–', '–', '', loose.map(nodeLink).join(', ')]);
  const trRows = M.transitions.map(t => [x(segName(t.a)), x(segName(t.b)), t.hops.filter(h => typeof h === 'string').map(fwLink).join(' → ')]);
  const segs = M.segments;
  const cell = (a, b) => {
    if (a === b) return '·';
    const cs = M.conns.filter(c => node(c.from).seg === a && node(c.to).seg === b);
    if (!cs.length) return '';
    const w = cs.reduce((acc, c) => { const s = statusOf(c, R, rules); return RANK[s] > RANK[acc] ? s : acc; }, 'ok');
    return status(w, String(cs.length));
  };
  add('zones', 'root',
    table(['Zone', 'Art', 'Anbieter', 'Netz, Standort', 'Komponenten'], zoneRows, 'Noch keine Zonen.')
    + `<h2>Übergänge</h2>` + table(['Zwischen', 'und', 'Firewalls auf dem Weg'], trRows, 'Noch keine Übergänge zwischen Zonen.')
    + (segs.length > 1 ? `<h2>Zonenmatrix</h2><p>Anzahl der Verbindungen von Zeile nach Spalte. Die Farbe zeigt den schlechtesten Freigabestatus im Feld.</p><table><tbody><tr><th>von \\ nach</th>${segs.map(s => `<th>${x(s.name)}</th>`).join('')}</tr>${segs.map(a => `<tr><th>${x(a.name)}</th>${segs.map(b => `<td>${cell(a.id, b.id)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '') + FOOT);

  /* --- Komponenten: Verzeichnis und je Baustein eine Seite --- */
  const groups = [...M.segments.map(s => [s.name, M.nodes.filter(n => n.seg === s.id)]), ['Ohne Zone', loose]].filter(([, ns]) => ns.length);
  add('nodes', 'root',
    (groups.map(([name, ns]) => `<h2>${x(name)}</h2>` + table(['Komponente', 'Typ', 'Technologie', 'Verantwortlich', 'Kritikalität'], ns.map(n => [nodeLink(n), x(TYPES[n.type].label), x(n.tech), x(n.owner || 'noch offen'), x(n.crit)]), '')).join('') || '<p>Noch keine Komponenten.</p>') + FOOT);
  const inRect = (a, px, py) => px >= a.x && px <= a.x + a.w && py >= a.y && py <= a.y + a.h;
  for (const n of M.nodes) {
    const t = TYPES[n.type], cs = M.conns.filter(c => c.from === n.id || c.to === n.id), d = n.doc;
    const host = M.areas.filter(a => !a.seg && inRect(a, n.x, n.y)).sort((p, q) => q.w * q.h - p.w * p.h).map(a => a.label).join(' › ');
    add('node:' + n.id, 'nodes',
      // Das Makro „Seiteneigenschaften“ macht die Angaben in Confluence für Übersichten auswertbar
      macro('details', {}, props([['Typ', x(t.label)], ['Technologie', x(n.tech)], ['Zone', pageLink(titles.zones, segName(n.seg))], ['Laufzeitumgebung', x(host)],
        ['Verantwortlich', x(n.owner || 'noch offen')], ['Kritikalität', x(n.crit)], ['Verfügbarkeit', x(SLO[n.crit] || '')], ['ArchiMate', x(t.am[0])]]))
      + `<h2>Zweck und Verantwortung</h2><p>${x(n.desc || 'Noch nicht beschrieben.')}</p>${d.more.map(p => `<p>${x(p)}</p>`).join('')}`
      + `<h2>Verbindungen</h2>` + table(['Richtung', 'Gegenstelle', 'Protokoll', 'Firewalls', 'Freigabe', 'Zweck'], cs.map(c => {
        const out = c.from === n.id, o = node(out ? c.to : c.from);
        return [out ? 'ausgehend' : 'eingehend', nodeLink(o), `${x(c.proto)} · ${x(c.port)}`, fwsOf(c).map(fwLink).join(', ') || '–', status(statusOf(c, R, rules)), x(c.purpose)];
      }), 'Keine Verbindungen dokumentiert.')
      + `<h2>Objektgruppe</h2>` + props([['Gruppe', code(n.grp.name)], ['Adressen', groupText(n.grp)]])
      + (d.adr.length ? `<h2>Architekturentscheidungen</h2>` + list(d.adr.map(a => { const i = a.indexOf(' · '); return i > 0 ? `<strong>${x(a.slice(0, i))}</strong> ${x(a.slice(i + 3))}` : x(a); })) : '')
      + (d.links.length ? `<h2>Weiterführende Dokumentation</h2>` + list(d.links.map(([k, v]) => (isUrl(v) ? extLink(v, k || v) : `${x(k)}${v ? ': ' + x(v) : ''}`))) : '') + FOOT,
      {labels: [LABEL + '-komponente']});
  }

  /* --- Verbindungen --- */
  const connText = c => `${node(c.from).name} → ${node(c.to).name}`;
  add('conns', 'root',
    table(['Von', 'Nach', 'Protokoll', 'Firewalls', 'Freigabe', 'Ticket', 'Zweck'], M.conns.map(c => [nodeLink(node(c.from)), nodeLink(node(c.to)), `${x(c.proto)} · ${x(c.port)}`,
      fwsOf(c).map(fwLink).join(', ') || '–', status(statusOf(c, R, rules)), connTickets(c).map(ticketCell).join(', ') || '–', x(c.purpose)]), 'Noch keine Verbindungen.')
    + (M.scenarios.length ? `<h2>Szenarien</h2>` + M.scenarios.map(s => `<h3>${x(s.label)}</h3>` + (s.conns.length ? `<ol>${s.conns.map(id => M.conns.find(c => c.id === id)).filter(Boolean).map(c => `<li>${x(connText(c))} (${x(c.proto)} · ${x(c.port)})</li>`).join('')}</ol>` : '<p>Noch keine Verbindungen zugeordnet.</p>')).join('') : '') + FOOT);

  /* --- Schnittstellen: Kontextdiagramm und Verzeichnis, je Schnittstelle eine Seite mit dem Vertrag --- */
  const dirText = i => (i.dir === 'in' ? 'eingehend' : 'ausgehend');
  if (ifs.length) add('ifcs', 'root',
    (f.context ? `<p>${image(f.context, f.contextWidth)}</p>` : '')
    + table(['Nachbarsystem', 'Schnittstelle', 'Richtung', 'Technologie', 'Verfügbarkeit', 'Support', 'Vertrag'], ifs.map(i => {
      const k = i.conn.ifc || {};
      return [nodeLink(i.other), pageLink(titles['ifc:' + i.conn.id], ifcTitle(i)), dirText(i), `${x(i.conn.proto)} · ${x(i.conn.port)}`, x(k.sla || '–'), x([k.hours, k.channel].filter(Boolean).join(', ') || '–'), ifcStatus(contractState(i.conn))];
    }), '')
    + `<p>Schnittstellen sind die Verbindungen zwischen dem System und seinen Nachbarsystemen. Der Vertrag steht auf der Seite der Schnittstelle.</p>` + FOOT,
    {attachments: [f.context]});
  for (const i of ifs) {
    const c = i.conn, k = c.ifc;
    const sections = !k ? '<p>Für diese Schnittstelle gibt es noch keinen Vertrag.</p>' : IFC_SECTIONS.map(s => {
      const rows = [], blocks = [];
      for (const [key, label, , kind] of s.fields) {
        const v = key === 'team' ? ifcTeam(i) : k[key];
        if (!v || !v.length) continue;
        if (key === 'users') blocks.push(table(['Benutzer', 'Berechtigung'], v.map(([name, perm]) => [code(name), x(perm)]), ''));
        else if (kind === 'pairs') blocks.push(list(v.map(([a, b]) => (isUrl(b) ? extLink(b, a || b) : `${x(a)}${b ? ': ' + x(b) : ''}`))));
        else rows.push([label, x(v).replace(/\n/g, '<br/>')]);
      }
      return rows.length || blocks.length ? `<h2>${x(s.title)}</h2>` + (rows.length ? props(rows) : '') + blocks.join('') : '';
    }).join('');
    add('ifc:' + c.id, 'ifcs',
      macro('details', {}, props([['Nachbarsystem', nodeLink(i.other)], ['Eigener Baustein', nodeLink(i.ours)], ['Richtung', dirText(i)], ['Technologie', `${x(c.proto)} · ${x(c.port)}`], ['Zweck', x(c.purpose)],
        ['Firewalls', fwsOf(c).map(fwLink).join(', ')], ['Freigabe', status(statusOf(c, R, rules))], ['Vertrag', ifcStatus(contractState(c))], ['Gültig seit', x(k ? k.since : '')]]))
      + sections + FOOT,
      {labels: [LABEL + '-schnittstelle']});
  }

  /* --- Firewall-Freigaben: Übersicht, je Firewall eine Seite, Tickets --- */
  const num = (rs, ...st) => { const n = rs.filter(r => st.includes(r.status)).length; return n ? status(st[0], String(n)) : '–'; };
  add('fws', 'root',
    table(['Firewall', 'Art', 'Hersteller', 'Zwischen', 'Regeln', 'Umgesetzt', 'Beantragt', 'Ticket fehlt', 'Abgelaufen'], M.fws.map(w => {
      const rs = rules.filter(r => r.fw === w.id);
      return [fwLink(w.id), x(w.kind), x(w.vendor), w.a ? `${x(w.a)} ↔ ${x(w.b)}` : '–', String(rs.length), num(rs, 'ok'), num(rs, 'pending'), num(rs, 'missing', 'undoc'), num(rs, 'expired')];
    }), 'Noch keine Firewalls.')
    + `<p>Die Regeln entstehen aus den Verbindungen des Modells: je Verbindung eine Regel auf jeder Firewall, die auf ihrem Weg liegt.${f.csv ? ` ${fileLink(f.csv, 'Regelwerk als CSV')}` : ''}${titles.tickets ? ` ${pageLink(titles.tickets, 'Tickets')}` : ''}</p>` + FOOT,
    {attachments: [f.csv]});
  for (const w of M.fws) {
    const rs = rules.filter(r => r.fw === w.id), gs = new Map();
    rs.forEach(r => [r.src, r.dst].forEach(g => gs.set(g.name, g)));
    add('fw:' + w.id, 'fws',
      macro('details', {}, props([['Art', x(w.kind)], ['Hersteller', x(w.vendor)], ['Verwaltung', x(w.mgmt)], ['Zwischen', w.a ? `${x(w.a)} ↔ ${x(w.b)}` : ''], ['Regeln', String(rs.length)]]))
      + `<h2>Regeln</h2>` + table(['Nr.', 'Regel', 'Quelle', 'Ziel', 'Dienst', 'Ticket', 'Status', 'Gültig', 'Zweck'],
        rs.map(r => [String(r.nr), code(r.name), code(r.src.name), code(r.dst.name), `${x(r.svc)}${r.proto ? ' · ' + x(r.proto) : ''}`, ticketCell(r.ticket), status(r.status), x(r.valid), x(r.note) + (r.conn ? '' : ' (Zusatzregel ohne Verbindung im Modell)')]), 'Keine Regeln.')
      + (gs.size ? `<h2>Objektgruppen</h2>` + table(['Gruppe', 'Adressen'], [...gs.values()].sort((a, b) => a.name.localeCompare(b.name)).map(g => [code(g.name), groupText(g)]), '') : '') + FOOT,
      {labels: [LABEL + '-firewall']});
  }
  if (tickets.length) add('tickets', 'fws',
    table(['Ticket', 'Titel', 'Stand', 'Datum', 'Antragsteller', 'Regeln'], tickets.map(id => {
      const t = ticketInfoOf(M, rules, id);
      return [ticketCell(id), x(t.title), x(t.state), x(t.date), x(t.by), t.rules.map(r => `${fwLink(r.fw)} ${r.nr}`).join(', ') || '–'];
    }), '') + FOOT);
  return pages;
}

/**
 * Das Exportpaket als Dateiliste für ein ZIP-Archiv.
 * @param opt prefix, date, appVersion, script (Text von scripts/confluence-upload.mjs),
 *            images: {overview?: Uint8Array (PNG), context?: Uint8Array (PNG), deployment?: Uint8Array (PNG), deploymentSvg?: string}, project?: string, csv?: string
 * @returns {{folder: string, files: {name: string, data: string|Uint8Array}[], manifest: object}}
 */
export function confluencePackage(M, R, rules, opt = {}) {
  const base = slug(M.meta.name).replace(/_/g, '-') || 'projekt', folder = `${base}-confluence`, img = opt.images || {}, date = opt.date || new Date();
  const att = [], names = {};
  const attach = (key, name, data) => { if (data == null) return; names[key] = name; att.push({name, data}); };
  // Bilder sind in doppelter Auflösung gerechnet. Angezeigt werden sie höchstens 1200 Pixel breit.
  const width = d => { const s = pngSize(d); return s ? Math.min(1200, Math.round(s.w / 2)) : 0; };
  attach('overview', `${base}-uebersicht.png`, img.overview);
  attach('context', `${base}-kontext.png`, img.context);
  attach('deployment', `${base}-deployment.png`, img.deployment);
  attach('deploymentSvg', `${base}-deployment.svg`, img.deploymentSvg);
  attach('project', `${base}.${BRAND.ext}`, opt.project);
  attach('csv', `${base}-firewall-regeln.csv`, opt.csv);
  const pages = confluencePages(M, R, rules, {prefix: opt.prefix, date, files: {...names, overviewWidth: img.overview ? width(img.overview) : 0, contextWidth: img.context ? width(img.context) : 0, deploymentWidth: img.deployment ? width(img.deployment) : 0}});
  const manifest = {
    format: PACKAGE_FORMAT, version: PACKAGE_VERSION, generator: `${BRAND.name}${opt.appVersion ? ' ' + opt.appVersion : ''}`, created: date.toISOString(),
    project: M.meta.name, env: M.meta.env, modelVersion: M.meta.modelVersion, label: LABEL,
    pages: pages.map((p, i) => ({key: p.key, parent: p.parent, title: p.title, file: `seiten/${String(i + 1).padStart(2, '0')}-${slug(p.key.replace(':', '-')).replace(/_/g, '-') || 'seite'}.xml`, labels: p.labels, attachments: p.attachments.map(a => `anhaenge/${a}`)}))
  };
  const depth = p => (p.parent ? 1 + depth(pages.find(q => q.key === p.parent)) : 0);
  const files = [
    {name: 'LIESMICH.txt', data: readme(manifest, pages.map(p => '  '.repeat(depth(p) + 1) + p.title), dmy(date))},
    {name: 'manifest.json', data: JSON.stringify(manifest, null, 2) + '\n'},
    ...(opt.script ? [{name: 'confluence-upload.mjs', data: opt.script}] : []),
    ...pages.map((p, i) => ({name: manifest.pages[i].file, data: p.body + '\n'})),
    ...att.map(a => ({name: `anhaenge/${a.name}`, data: a.data}))
  ].map(e => ({name: `${folder}/${e.name}`, data: e.data}));
  return {folder, files, manifest};
}

function readme(manifest, tree, date) {
  return `${manifest.pages[0].title}
Confluence-Paket, erzeugt mit ${manifest.generator} am ${date}.

INHALT

  manifest.json           der Seitenbaum: Titel, Reihenfolge, Anhänge
  seiten/                 je Seite eine Datei im Speicherformat von Confluence
  anhaenge/               Diagramme, Projektdatei und Regelwerk
  confluence-upload.mjs   lädt alles nach Confluence

SEITENBAUM

${tree.join('\n')}

HOCHLADEN

Nötig sind Node.js ab Version 18 (https://nodejs.org) und ein Zugangstoken mit Schreibrecht im Bereich.
Das Archiv entpacken und in diesem Ordner aufrufen:

  Confluence Data Center oder Server, mit einem Personal Access Token:

    node confluence-upload.mjs --url https://confluence.example.com --space ARCH --parent "Architektur"

  Confluence Cloud, mit E-Mail-Adresse und API-Token:

    node confluence-upload.mjs --url https://example.atlassian.net --space ARCH --parent "Architektur" --user name@example.com

Das Skript fragt nach dem Token. Ohne Rückfrage geht es mit der Umgebungsvariable CONFLUENCE_TOKEN.

  --space     Schlüssel des Bereichs
  --parent    Titel der Seite, unter der der Baum hängen soll. Ohne die Angabe liegt er auf der obersten Ebene des Bereichs.
  --dry-run   zeigt, was geschehen würde, und ändert nichts
  --adopt     überschreibt auch gleichnamige Seiten, die nicht aus ${manifest.generator.split(' ')[0]} stammen

ERNEUT HOCHLADEN

Ein neues Paket mit denselben Angaben hochladen. Das Skript findet die Seiten über ihren Titel, überschreibt nur,
was sich geändert hat, und legt neue Seiten an. Seiten, deren Komponente, Firewall oder Schnittstelle es im Modell nicht mehr gibt,
löscht es nicht. Es nennt sie am Ende, damit jemand sie in Confluence prüft.

Jede erzeugte Seite trägt das Stichwort „${manifest.label}“. Daran erkennt das Skript, welche Seiten es überschreiben darf.
Änderungen, die jemand in Confluence an diesen Seiten vornimmt, gehen beim nächsten Hochladen verloren.

WENN ES NICHT KLAPPT

  401  Token oder Benutzer stimmen nicht. In der Cloud gehört --user dazu.
  403  Das Konto darf im Bereich keine Seiten anlegen oder ändern.
  404  Adresse oder Bereichsschlüssel stimmen nicht. Liegt Confluence unter einem Pfad, gehört er zur Adresse,
       zum Beispiel https://intranet.example.com/confluence.
  Zertifikatsfehler: Bei einer eigenen Zertifizierungsstelle deren Zertifikat mit NODE_EXTRA_CA_CERTS angeben.
`;
}
