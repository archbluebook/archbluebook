// Confluence export: the model as a page tree in Confluence storage format (XHTML with ac: macros),
// plus the package of pages, attachments, table of contents (manifest.json) and upload script.
// Pure functions on model, routes and rules, no DOM. The upload itself is done by scripts/confluence-upload.mjs
// outside the app, because the app does not access the network at runtime (ADR 0011).
// Every text follows the language that is current when the export runs: titles, headings, labels, file names in the package.
import { TYPES, ST, SLO, areaKindLabel, critLabel, PROV, RANK } from './catalog.js';
import { statusOf, ticketInfoOf, validLabel } from './routing.js';
import { IFC_SECTIONS, IFC_ST, interfacesOf, contractState, ifcTitle, ifcTeam } from './interfaces.js';
import { slug } from './util.js';
import { BRAND } from './brand.js';
import { tr, trn, getLang } from './i18n.js';

export const PACKAGE_FORMAT = BRAND.id + '-confluence';
export const PACKAGE_VERSION = 1;
/** Label on every generated page. The upload script uses it to tell which pages it may overwrite. */
export const LABEL = BRAND.id;

/** Default for the page title prefix: project name and environment. */
export const defaultPrefix = M => `${M.meta.name}${M.meta.env ? ', ' + M.meta.env : ''}`;

/* ---------- Building blocks of the storage format ---------- */
// Characters that XML does not allow are dropped. Otherwise Confluence rejects the whole page.
const x = s => String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const cdata = s => `<![CDATA[${String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/]]>/g, ']]]]><![CDATA[>')}]]>`;
const macro = (name, params = {}, body = '') => `<ac:structured-macro ac:name="${name}" ac:schema-version="1">${Object.entries(params).map(([k, v]) => `<ac:parameter ac:name="${k}">${x(v)}</ac:parameter>`).join('')}${body ? `<ac:rich-text-body>${body}</ac:rich-text-body>` : ''}</ac:structured-macro>`;
const COLOUR = {ok: 'Green', pending: 'Yellow', missing: 'Red', undoc: 'Red', nopath: 'Red', expired: 'Grey', intra: 'Blue'};
const status = (st, text) => macro('status', {colour: COLOUR[st] || 'Grey', title: text || ST[st].l});
// State of an interface contract
const IFC_COLOUR = {agreed: 'Green', draft: 'Yellow', none: 'Red', ended: 'Grey'};
const ifcStatus = (st, text) => macro('status', {colour: IFC_COLOUR[st], title: text || IFC_ST[st].l});
const pageLink = (title, text) => `<ac:link><ri:page ri:content-title="${x(title)}"/><ac:plain-text-link-body>${cdata(text)}</ac:plain-text-link-body></ac:link>`;
const fileLink = (file, text) => `<ac:link><ri:attachment ri:filename="${x(file)}"/><ac:plain-text-link-body>${cdata(text)}</ac:plain-text-link-body></ac:link>`;
const image = (file, width) => `<ac:image${width ? ` ac:width="${width}"` : ''}><ri:attachment ri:filename="${x(file)}"/></ac:image>`;
const isUrl = s => /^https?:\/\//i.test(s);
const extLink = (url, text) => (isUrl(url) ? `<a href="${x(url)}">${x(text)}</a>` : x(text));
const code = s => `<code>${x(s)}</code>`;
const list = items => `<ul>${items.map(i => `<li>${i}</li>`).join('')}</ul>`;
// Cells are finished storage format: whoever fills them escapes text from the model with x().
const table = (head, rows, empty) => (rows.length ? `<table><tbody><tr>${head.map(h => `<th>${x(h)}</th>`).join('')}</tr>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>` : `<p>${x(empty)}</p>`);
const props = pairs => `<table><tbody>${pairs.filter(p => p[1] !== '' && p[1] != null).map(([k, v]) => `<tr><th>${x(k)}</th><td>${v}</td></tr>`).join('')}</tbody></table>`;
const foot = () => `<p><em>${tr('confluence.foot', {app: BRAND.name})}</em></p>`;
const LAYER = {biz: 'Business', app: 'Application', tech: 'Technology'};
const fmtDate = d => { const p = n => String(n).padStart(2, '0'); return tr('confluence.date', {d: p(d.getDate()), m: p(d.getMonth() + 1), y: d.getFullYear()}); };
// Texts by key: column and property names, headings
const cols = (...keys) => keys.map(k => tr('confluence.col.' + k));
const col = key => tr('confluence.col.' + key);
const h2 = key => `<h2>${tr('confluence.h.' + key)}</h2>`;

/** Width and height of a PNG from its header, or null. */
export function pngSize(d) {
  if (!d || d.length < 24 || d[0] !== 0x89 || d[1] !== 0x50 || d[2] !== 0x4E || d[3] !== 0x47) return null;
  const v = new DataView(d.buffer, d.byteOffset, d.byteLength);
  return {w: v.getUint32(16), h: v.getUint32(20)};
}

/**
 * The page tree. Parents come before their children.
 * @param opt prefix (prefix of the titles), date, files: file names of the attachments {overview, overviewWidth, context, contextWidth, deployment, deploymentWidth, deploymentSvg, project, csv}
 * @returns {{key: string, parent: string|null, title: string, body: string, labels: string[], attachments: string[]}[]}
 */
export function confluencePages(M, R, rules, opt = {}) {
  const prefix = String(opt.prefix || '').trim() || defaultPrefix(M), f = opt.files || {}, date = opt.date || new Date();
  const pages = [], used = new Set(), titles = {};
  // Titles are unique within a Confluence space, even when case is ignored
  const claim = (...wishes) => {
    const full = w => `${prefix} – ${w}`.replace(/\s+/g, ' ').trim().slice(0, 240);
    let u = wishes.map(full).find(w => !used.has(w.toLowerCase()));
    for (let i = 2; !u; i++) { const c = `${full(wishes[0])} (${i})`; if (!used.has(c.toLowerCase())) u = c; }
    used.add(u.toLowerCase());
    return u;
  };
  const add = (key, parent, body, o = {}) => pages.push({key, parent, title: titles[key], body, labels: [LABEL, ...(o.labels || [])], attachments: (o.attachments || []).filter(Boolean)});
  const segName = id => ([...M.segments, ...M.junctions].find(s => s.id === id) || {}).name || tr('confluence.noZone');
  const node = id => M.nodes.find(n => n.id === id), fw = id => M.fws.find(x => x.id === id);
  const zones = M.areas.filter(a => a.seg);
  const tickets = Object.keys(M.tickets);
  const ifs = interfacesOf(M);

  // Assign all titles first, so that every page can link to every other
  titles.root = claim(tr('confluence.title.root'));
  titles.deployment = claim(tr('confluence.title.deployment'));
  titles.zones = claim(tr('confluence.title.zones'));
  titles.nodes = claim(tr('confluence.title.nodes'));
  titles.conns = claim(tr('confluence.title.conns'));
  if (ifs.length) titles.ifcs = claim(tr('confluence.title.ifcs'));
  titles.fws = claim(tr('confluence.title.fws'));
  if (tickets.length) titles.tickets = claim(tr('confluence.title.tickets'));
  for (const n of M.nodes) titles['node:' + n.id] = claim(n.name, `${n.name} (${segName(n.seg)})`);
  for (const w of M.fws) titles['fw:' + w.id] = claim(w.name, `${w.name} (Firewall)`);
  for (const i of ifs) titles['ifc:' + i.conn.id] = claim(`${i.other.name}: ${ifcTitle(i)}`, `${i.other.name}: ${ifcTitle(i)} (${i.ours.name})`);

  const nodeLink = n => pageLink(titles['node:' + n.id], n.name);
  const fwLink = id => { const w = fw(id); return w ? pageLink(titles['fw:' + id], w.name) : x(id); };
  const ticketCell = id => { if (!id) return '–'; const t = ticketInfoOf(M, rules, id); return isUrl(t.url) ? `<a href="${x(t.url)}">${x(id)}</a>` : code(id); };
  const fwsOf = c => (R.get(c.id) || {fws: []}).fws;
  const connTickets = c => [...new Set(rules.filter(r => r.conn === c.id).map(r => r.ticket).filter(Boolean))];
  const groupText = g => g.m.map(([a, b]) => `${code(a)}${b ? ' ' + x(b) : ''}`).join('<br/>') || tr('confluence.noAddr');
  const byStatus = rs => Object.keys(ST).map(k => [k, rs.filter(r => r.status === k).length]).filter(([, n]) => n);

  /* --- Root --- */
  const m = M.meta, crossing = M.conns.filter(c => fwsOf(c).length).length;
  add('root', null,
    macro('info', {}, `<p>${tr(m.modelVersion ? 'confluence.root.infoVersion' : 'confluence.root.info', {app: BRAND.name, v: x(m.modelVersion), date: fmtDate(date)})}${f.project ? ` ${tr('confluence.root.attached', {file: fileLink(f.project, f.project)})}` : ''}</p>`)
    + (f.overview ? `${h2('overview')}<p>${image(f.overview, f.overviewWidth)}</p>` : '')
    + h2('figures') + props([
      [col('project'), x(m.name)], [col('env'), x(m.env)], [col('modelVersion'), x(m.modelVersion)],
      [col('zones'), pageLink(titles.zones, String(zones.length))],
      [col('components'), pageLink(titles.nodes, String(M.nodes.length))],
      [col('conns'), tr('confluence.root.crossing', {link: pageLink(titles.conns, String(M.conns.length)), n: crossing})],
      [col('ifcs'), ifs.length ? `${trn('confluence.root.neighbors', new Set(ifs.map(i => i.other.id)).size, {link: pageLink(titles.ifcs, String(ifs.length))})} ${Object.keys(IFC_ST).map(k => [k, ifs.filter(i => contractState(i.conn) === k).length]).filter(([, n]) => n).map(([k, n]) => ifcStatus(k, `${n} ${IFC_ST[k].l}`)).join(' ')}` : ''],
      [col('fws'), pageLink(titles.fws, String(M.fws.length))],
      [col('fwRules'), `${rules.length}${rules.length ? ' ' + byStatus(rules).map(([k, n]) => status(k, `${n} ${ST[k].l}`)).join(' ') : ''}`]])
    + h2('pages') + macro('children', {all: 'true'}),
    {attachments: [f.overview, f.project]});

  /* --- Deployment View --- */
  const cnt = {};
  for (const n of M.nodes) { const [el, layer] = TYPES[n.type].am; cnt[el] = cnt[el] || {n: 0, layer}; cnt[el].n++; }
  const plat = M.areas.filter(a => a.kind === 'cluster' || a.kind === 'ns').length;
  if (plat + M.fws.length) { cnt.Node = cnt.Node || {n: 0, layer: 'tech'}; cnt.Node.n += plat + M.fws.length; }
  add('deployment', 'root',
    (f.deployment ? `<p>${image(f.deployment, f.deploymentWidth)}</p>` : '')
    + `<p>${tr('confluence.deploy.note')}${f.deploymentSvg ? ` ${fileLink(f.deploymentSvg, tr('confluence.deploy.svg'))}` : ''}</p>`
    + h2('elements') + table(cols('amElement', 'layer', 'count'), [...Object.entries(cnt).map(([k, v]) => [x(k), LAYER[v.layer], String(v.n)]), [tr('confluence.deploy.grouping'), '–', String(M.areas.filter(a => a.kind === 'zone' || a.kind === 'subzone' || a.kind === 'group').length)]], '')
    + h2('relations') + props([['Flow', String(M.conns.length)], ['Composition', tr('confluence.deploy.composition', {n: plat})]]) + foot(),
    {attachments: [f.deployment, f.deploymentSvg]});

  /* --- Network zones --- */
  const loose = M.nodes.filter(n => !M.segments.some(s => s.id === n.seg));
  const zoneRows = zones.map(a => [x(a.label), x(areaKindLabel(a)), x((PROV[a.prov] || {}).label || '–'), x(a.sub), M.nodes.filter(n => n.seg === a.seg).map(nodeLink).join(', ') || '–']);
  if (loose.length) zoneRows.push([tr('confluence.noZone'), '–', '–', '', loose.map(nodeLink).join(', ')]);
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
    table(cols('zone', 'kind', 'prov', 'net', 'components'), zoneRows, tr('confluence.zones.none'))
    + h2('crossings') + table(cols('between', 'and', 'fwsOnRoute'), trRows, tr('confluence.zones.noCrossings'))
    + (segs.length > 1 ? `${h2('matrix')}<p>${tr('confluence.zones.matrixNote')}</p><table><tbody><tr><th>${tr('confluence.zones.fromTo')}</th>${segs.map(s => `<th>${x(s.name)}</th>`).join('')}</tr>${segs.map(a => `<tr><th>${x(a.name)}</th>${segs.map(b => `<td>${cell(a.id, b.id)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '') + foot());

  /* --- Components: index and one page per component --- */
  const groups = [...M.segments.map(s => [s.name, M.nodes.filter(n => n.seg === s.id)]), [tr('confluence.noZoneHeading'), loose]].filter(([, ns]) => ns.length);
  add('nodes', 'root',
    (groups.map(([name, ns]) => `<h2>${x(name)}</h2>` + table(cols('component', 'type', 'tech', 'owner', 'crit'), ns.map(n => [nodeLink(n), x(TYPES[n.type].label), x(n.tech), x(n.owner || tr('confluence.open')), x(critLabel(n.crit))]), '')).join('') || `<p>${tr('confluence.nodes.none')}</p>`) + foot());
  const inRect = (a, px, py) => px >= a.x && px <= a.x + a.w && py >= a.y && py <= a.y + a.h;
  for (const n of M.nodes) {
    const t = TYPES[n.type], cs = M.conns.filter(c => c.from === n.id || c.to === n.id), d = n.doc;
    const host = M.areas.filter(a => !a.seg && inRect(a, n.x, n.y)).sort((p, q) => q.w * q.h - p.w * p.h).map(a => a.label).join(' › ');
    add('node:' + n.id, 'nodes',
      // The “Page Properties” macro makes these details usable for overview reports in Confluence
      macro('details', {}, props([[col('type'), x(t.label)], [col('tech'), x(n.tech)], [col('zone'), pageLink(titles.zones, segName(n.seg))], [col('host'), x(host)],
        [col('owner'), x(n.owner || tr('confluence.open'))], [col('crit'), x(critLabel(n.crit))], [col('sla'), x(SLO[n.crit] || '')], ['ArchiMate', x(t.am[0])]]))
      + `${h2('purpose')}<p>${x(n.desc || tr('confluence.noDesc'))}</p>${d.more.map(p => `<p>${x(p)}</p>`).join('')}`
      + h2('conns') + table(cols('dir', 'peer', 'proto', 'fws', 'clearance', 'purpose'), cs.map(c => {
        const out = c.from === n.id, o = node(out ? c.to : c.from);
        return [tr(out ? 'confluence.dir.out' : 'confluence.dir.in'), nodeLink(o), `${x(c.proto)} · ${x(c.port)}`, fwsOf(c).map(fwLink).join(', ') || '–', status(statusOf(c, R, rules)), x(c.purpose)];
      }), tr('confluence.node.noConns'))
      + h2('group') + props([[col('group'), code(n.grp.name)], [col('addr'), groupText(n.grp)]])
      + (d.adr.length ? h2('adr') + list(d.adr.map(a => { const i = a.indexOf(' · '); return i > 0 ? `<strong>${x(a.slice(0, i))}</strong> ${x(a.slice(i + 3))}` : x(a); })) : '')
      + (d.links.length ? h2('links') + list(d.links.map(([k, v]) => (isUrl(v) ? extLink(v, k || v) : `${x(k)}${v ? ': ' + x(v) : ''}`))) : '') + foot(),
      {labels: [`${LABEL}-${tr('confluence.label.component')}`]});
  }

  /* --- Connections --- */
  const connText = c => `${node(c.from).name} → ${node(c.to).name}`;
  add('conns', 'root',
    table(cols('from', 'to', 'proto', 'fws', 'clearance', 'ticket', 'purpose'), M.conns.map(c => [nodeLink(node(c.from)), nodeLink(node(c.to)), `${x(c.proto)} · ${x(c.port)}`,
      fwsOf(c).map(fwLink).join(', ') || '–', status(statusOf(c, R, rules)), connTickets(c).map(ticketCell).join(', ') || '–', x(c.purpose)]), tr('confluence.conns.none'))
    + (M.scenarios.length ? h2('scenarios') + M.scenarios.map(s => `<h3>${x(s.label)}</h3>` + (s.conns.length ? `<ol>${s.conns.map(id => M.conns.find(c => c.id === id)).filter(Boolean).map(c => `<li>${x(connText(c))} (${x(c.proto)} · ${x(c.port)})</li>`).join('')}</ol>` : `<p>${tr('confluence.conns.noneAssigned')}</p>`)).join('') : '') + foot());

  /* --- Interfaces: context diagram and index, one page per interface with the contract --- */
  const dirText = i => tr(i.dir === 'in' ? 'confluence.dir.in' : 'confluence.dir.out');
  if (ifs.length) add('ifcs', 'root',
    (f.context ? `<p>${image(f.context, f.contextWidth)}</p>` : '')
    + table(cols('other', 'ifc', 'dir', 'tech', 'sla', 'support', 'contract'), ifs.map(i => {
      const k = i.conn.ifc || {};
      return [nodeLink(i.other), pageLink(titles['ifc:' + i.conn.id], ifcTitle(i)), dirText(i), `${x(i.conn.proto)} · ${x(i.conn.port)}`, x(k.sla || '–'), x([k.hours, k.channel].filter(Boolean).join(', ') || '–'), ifcStatus(contractState(i.conn))];
    }), '')
    + `<p>${tr('confluence.ifcs.note')}</p>` + foot(),
    {attachments: [f.context]});
  for (const i of ifs) {
    const c = i.conn, k = c.ifc;
    const sections = !k ? `<p>${tr('confluence.ifc.noContract')}</p>` : IFC_SECTIONS.map(s => {
      const rows = [], blocks = [];
      for (const [key, label, , kind] of s.fields) {
        const v = key === 'team' ? ifcTeam(i) : k[key];
        if (!v || !v.length) continue;
        if (key === 'users') blocks.push(table(cols('user', 'perm'), v.map(([name, perm]) => [code(name), x(perm)]), ''));
        else if (kind === 'pairs') blocks.push(list(v.map(([a, b]) => (isUrl(b) ? extLink(b, a || b) : `${x(a)}${b ? ': ' + x(b) : ''}`))));
        else rows.push([label, x(v).replace(/\n/g, '<br/>')]);
      }
      return rows.length || blocks.length ? `<h2>${x(s.title)}</h2>` + (rows.length ? props(rows) : '') + blocks.join('') : '';
    }).join('');
    add('ifc:' + c.id, 'ifcs',
      macro('details', {}, props([[col('other'), nodeLink(i.other)], [col('ours'), nodeLink(i.ours)], [col('dir'), dirText(i)], [col('tech'), `${x(c.proto)} · ${x(c.port)}`], [col('purpose'), x(c.purpose)],
        [col('fws'), fwsOf(c).map(fwLink).join(', ')], [col('clearance'), status(statusOf(c, R, rules))], [col('contract'), ifcStatus(contractState(c))], [col('since'), x(k ? k.since : '')]]))
      + sections + foot(),
      {labels: [`${LABEL}-${tr('confluence.label.ifc')}`]});
  }

  /* --- Firewall clearances: overview, one page per firewall, tickets --- */
  const num = (rs, ...st) => { const n = rs.filter(r => st.includes(r.status)).length; return n ? status(st[0], String(n)) : '–'; };
  add('fws', 'root',
    table([...cols('fw', 'kind', 'vendor', 'between', 'rules'), ST.ok.l, ST.pending.l, ST.missing.l, ST.expired.l], M.fws.map(w => {
      const rs = rules.filter(r => r.fw === w.id);
      return [fwLink(w.id), x(w.kind), x(w.vendor), w.a ? `${x(w.a)} ↔ ${x(w.b)}` : '–', String(rs.length), num(rs, 'ok'), num(rs, 'pending'), num(rs, 'missing', 'undoc'), num(rs, 'expired')];
    }), tr('confluence.fws.none'))
    + `<p>${tr('confluence.fws.note')}${f.csv ? ` ${fileLink(f.csv, tr('confluence.fws.csv'))}` : ''}${titles.tickets ? ` ${pageLink(titles.tickets, tr('confluence.title.tickets'))}` : ''}</p>` + foot(),
    {attachments: [f.csv]});
  for (const w of M.fws) {
    const rs = rules.filter(r => r.fw === w.id), gs = new Map();
    rs.forEach(r => [r.src, r.dst].forEach(g => gs.set(g.name, g)));
    add('fw:' + w.id, 'fws',
      macro('details', {}, props([[col('kind'), x(w.kind)], [col('vendor'), x(w.vendor)], [col('mgmt'), x(w.mgmt)], [col('between'), w.a ? `${x(w.a)} ↔ ${x(w.b)}` : ''], [col('rules'), String(rs.length)]]))
      + h2('rules') + table(cols('nr', 'rule', 'src', 'dst', 'svc', 'ticket', 'status', 'valid', 'purpose'),
        rs.map(r => [String(r.nr), code(r.name), code(r.src.name), code(r.dst.name), `${x(r.svc)}${r.proto ? ' · ' + x(r.proto) : ''}`, ticketCell(r.ticket), status(r.status), x(validLabel(r.valid)), x(r.note) + (r.conn ? '' : ` ${tr('confluence.fw.extra')}`)]), tr('confluence.fw.noRules'))
      + (gs.size ? h2('groups') + table(cols('group', 'addr'), [...gs.values()].sort((a, b) => a.name.localeCompare(b.name)).map(g => [code(g.name), groupText(g)]), '') : '') + foot(),
      {labels: [`${LABEL}-${tr('confluence.label.fw')}`]});
  }
  if (tickets.length) add('tickets', 'fws',
    table(cols('ticket', 'title', 'state', 'date', 'by', 'rules'), tickets.map(id => {
      const t = ticketInfoOf(M, rules, id);
      return [ticketCell(id), x(t.title), x(t.stateLabel), x(t.date), x(t.by), t.rules.map(r => `${fwLink(r.fw)} ${r.nr}`).join(', ') || '–'];
    }), '') + foot());
  return pages;
}

/**
 * The export package as a file list for a ZIP archive.
 * @param opt prefix, date, appVersion, script (text of scripts/confluence-upload.mjs),
 *            images: {overview?: Uint8Array (PNG), context?: Uint8Array (PNG), deployment?: Uint8Array (PNG), deploymentSvg?: string}, project?: string, csv?: string
 * @returns {{folder: string, files: {name: string, data: string|Uint8Array}[], manifest: object, readme: string}} readme: name of the instructions file in the folder
 */
export function confluencePackage(M, R, rules, opt = {}) {
  const file = key => tr('confluence.file.' + key), pagesDir = file('pages'), attDir = file('attachments'), readmeName = file('readme');
  const base = slug(M.meta.name).replace(/_/g, '-') || file('project'), folder = `${base}-confluence`, img = opt.images || {}, date = opt.date || new Date();
  const att = [], names = {};
  const attach = (key, name, data) => { if (data == null) return; names[key] = name; att.push({name, data}); };
  // Images are rendered at double resolution. They are displayed at most 1200 pixels wide.
  const width = d => { const s = pngSize(d); return s ? Math.min(1200, Math.round(s.w / 2)) : 0; };
  attach('overview', `${base}-${file('overview')}.png`, img.overview);
  attach('context', `${base}-${file('context')}.png`, img.context);
  attach('deployment', `${base}-deployment.png`, img.deployment);
  attach('deploymentSvg', `${base}-deployment.svg`, img.deploymentSvg);
  attach('project', `${base}.${BRAND.ext}`, opt.project);
  attach('csv', `${base}-${file('rules')}.csv`, opt.csv);
  const pages = confluencePages(M, R, rules, {prefix: opt.prefix, date, files: {...names, overviewWidth: img.overview ? width(img.overview) : 0, contextWidth: img.context ? width(img.context) : 0, deploymentWidth: img.deployment ? width(img.deployment) : 0}});
  const manifest = {
    format: PACKAGE_FORMAT, version: PACKAGE_VERSION, generator: `${BRAND.name}${opt.appVersion ? ' ' + opt.appVersion : ''}`, created: date.toISOString(), lang: getLang(),
    project: M.meta.name, env: M.meta.env, modelVersion: M.meta.modelVersion, label: LABEL,
    pages: pages.map((p, i) => ({key: p.key, parent: p.parent, title: p.title, file: `${pagesDir}/${String(i + 1).padStart(2, '0')}-${slug(p.key.replace(':', '-')).replace(/_/g, '-') || file('page')}.xml`, labels: p.labels, attachments: p.attachments.map(a => `${attDir}/${a}`)}))
  };
  const depth = p => (p.parent ? 1 + depth(pages.find(q => q.key === p.parent)) : 0);
  const files = [
    {name: readmeName, data: tr('confluence.readme', {title: manifest.pages[0].title, generator: manifest.generator, date: fmtDate(date), tree: pages.map(p => '  '.repeat(depth(p) + 1) + p.title).join('\n'), app: BRAND.name, label: manifest.label})},
    {name: 'manifest.json', data: JSON.stringify(manifest, null, 2) + '\n'},
    ...(opt.script ? [{name: 'confluence-upload.mjs', data: opt.script}] : []),
    ...pages.map((p, i) => ({name: manifest.pages[i].file, data: p.body + '\n'})),
    ...att.map(a => ({name: `${attDir}/${a.name}`, data: a.data}))
  ].map(e => ({name: `${folder}/${e.name}`, data: e.data}));
  return {folder, files, manifest, readme: readmeName};
}
