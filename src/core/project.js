// Project file: a JSON document with the whole architecture model.
// This module holds the empty project, the validation on load and the writing.
import { TYPES, PROV, ROLES, AREA_KIND, FW_LBL, RULE_STATUS } from './catalog.js';
import { BRAND } from './brand.js';
import { normalizeContract } from './interfaces.js';
import { NO_EXPIRY } from './routing.js';
import { tr } from './i18n.js';

export const FORMAT = BRAND.id;
export const VERSION = 1;
export const EXT = BRAND.ext;

/** An empty project. Without a name it gets the default name in the current language. */
export function emptyProject(name = tr('core.name.project')) {
  return {
    format: FORMAT, version: VERSION,
    meta: {name, env: '', modelVersion: '0.1', ticketSystem: '', ticketUrl: '', ticketPrefix: 'REQ', confluencePrefix: ''},
    segments: [],     // Network segments: {id, name}. Every zone and every subnet belongs to a segment.
    junctions: [],    // virtual nodes without components, e.g. a transit hub: {id, name}
    areas: [],        // Areas: zone, subnet, group, cluster, namespace
    nodes: [],        // Components. ext: neighboring system outside our own system
    fws: [],          // Firewalls and security groups
    transitions: [],  // Crossings between segments: {id, a, b, hops, sa, sb}
    conns: [],        // Connections between components. ifc: interface contract if one end is a neighboring system
    extraRules: [],   // Rules that sit on a firewall but belong to no connection
    tickets: {},      // Tickets: {id: {title, by, date, state, url}}
    scenarios: []     // named flows: {id, label, conns}
  };
}

const str = (v, d = '') => (v == null ? d : String(v));
const num = (v, d = 0) => (Number.isFinite(+v) ? +v : d);
const list = v => (Array.isArray(v) ? v : []);
const pairs = v => list(v).filter(Array.isArray).map(m => [str(m[0]), str(m[1])]);
const group = (g, fallback) => ({name: str(g && g.name, fallback), m: pairs(g && g.m)});
const side = s => (s && (s.ax === 'h' || s.ax === 'v') && Number.isFinite(+s.bend) ? {ax: s.ax, bend: +s.bend} : null);

/**
 * Validates a loaded object and fills in missing fields.
 * Throws an error with an understandable message if the file is unusable. Messages, warnings and the names filled in
 * for entries without one are in the current language; ids and field values are read the same in every language.
 * @returns {{project: object, warnings: string[]}}
 */
export function normalize(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error(tr('core.load.notProject', {brand: BRAND.name}));
  if (raw.format !== FORMAT) throw new Error(tr('core.load.badFormat', {brand: BRAND.name}));
  if (!(raw.version >= 1)) throw new Error(tr('core.load.noVersion'));
  if (raw.version > VERSION) throw new Error(tr('core.load.newer', {v: raw.version, max: VERSION, brand: BRAND.name}));
  const warnings = [], p = emptyProject();
  const seen = new Set();
  // what: kind of entry, also the key of its warning (core.load.noId.<what>)
  const uniq = (id, what) => { id = str(id); if (!id || seen.has(what + ' ' + id)) { warnings.push(tr(`core.load.noId.${what}`)); return null; } seen.add(what + ' ' + id); return id; };

  p.meta = {...p.meta, ...(raw.meta && typeof raw.meta === 'object' ? Object.fromEntries(Object.entries(raw.meta).map(([k, v]) => [k, str(v)])) : {})};
  for (const s of list(raw.segments)) { const id = uniq(s.id, 'segment'); if (id) p.segments.push({id, name: str(s.name, id)}); }
  for (const s of list(raw.junctions)) { const id = uniq(s.id, 'junction'); if (id) p.junctions.push({id, name: str(s.name, id)}); }
  const segs = new Set([...p.segments, ...p.junctions].map(s => s.id));

  for (const a of list(raw.areas)) {
    const id = uniq(a.id, 'area'); if (!id) continue;
    const kind = AREA_KIND[a.kind] ? a.kind : 'zone';
    const o = {id, kind, label: str(a.label, id), sub: str(a.sub), x: num(a.x), y: num(a.y), w: Math.max(40, num(a.w, 300)), h: Math.max(40, num(a.h, 200))};
    if (kind === 'zone' || kind === 'subzone') {
      o.prov = PROV[a.prov] ? a.prov : 'other';
      o.seg = str(a.seg, id);
      if (!segs.has(o.seg)) { p.segments.push({id: o.seg, name: o.label}); segs.add(o.seg); }
      if (a.inline) o.inline = true;
    }
    if (ROLES[a.role] && ROLES[a.role].kind === kind) o.role = a.role;
    p.areas.push(o);
  }
  for (const n of list(raw.nodes)) {
    const id = uniq(n.id, 'node'); if (!id) continue;
    const d = n.doc || {};
    const type = TYPES[n.type] ? n.type : 'service';
    // ext is missing in older files: actors, external systems and SaaS services then count as neighboring systems
    p.nodes.push({id, name: str(n.name, id), tech: str(n.tech), type, ext: n.ext == null ? TYPES[type].cat === 'ext' : !!n.ext, seg: segs.has(n.seg) ? n.seg : null, x: num(n.x), y: num(n.y),
      owner: str(n.owner), crit: str(n.crit, 'mittel'), desc: str(n.desc), grp: group(n.grp, 'G_' + id.toUpperCase()),
      doc: {more: list(d.more).map(x => str(x)), adr: list(d.adr).map(x => str(x)), links: pairs(d.links)}});
  }
  const nodeIds = new Set(p.nodes.map(n => n.id));
  for (const f of list(raw.fws)) {
    const id = uniq(f.id, 'fw'); if (!id) continue;
    const lbl = Array.isArray(f.lbl) && f.lbl.length === 3 ? [num(f.lbl[0]), num(f.lbl[1]), ['s', 'm', 'e'].includes(f.lbl[2]) ? f.lbl[2] : 'm'] : [...FW_LBL.unten];
    p.fws.push({id, name: str(f.name, id), vendor: str(f.vendor), kind: str(f.kind, 'Firewall'), mgmt: str(f.mgmt), a: str(f.a), b: str(f.b), x: num(f.x), y: num(f.y), lbl, shape: ['x', 'y', 'hub'].includes(f.shape) ? f.shape : 'hub'});
  }
  const fwIds = new Set(p.fws.map(f => f.id));
  for (const t of list(raw.transitions)) {
    const id = uniq(t.id, 'transition'); if (!id) continue;
    const hops = list(t.hops).map(h => (Array.isArray(h) ? [num(h[0]), num(h[1])] : str(h))).filter(h => Array.isArray(h) || fwIds.has(h));
    if (!segs.has(t.a) || !segs.has(t.b) || !hops.some(h => typeof h === 'string')) { warnings.push(tr('core.load.transitionSkipped', {id})); continue; }
    p.transitions.push({id, a: t.a, b: t.b, hops, sa: side(t.sa), sb: side(t.sb)});
  }
  for (const c of list(raw.conns)) {
    const id = uniq(c.id, 'conn'); if (!id) continue;
    if (!nodeIds.has(c.from) || !nodeIds.has(c.to)) { warnings.push(tr('core.load.connSkipped', {id})); continue; }
    const o = {id, from: c.from, to: c.to, proto: str(c.proto, 'HTTPS'), port: str(c.port, '443'), ticket: c.ticket ? str(c.ticket) : null, status: RULE_STATUS.includes(c.status) ? c.status : (c.status ? 'missing' : undefined), purpose: str(c.purpose)};
    if (o.status === undefined) delete o.status;
    if (c.transport && c.transport !== 'tcp') o.transport = str(c.transport);
    if (c.valid) o.valid = str(c.valid);
    if (Number.isInteger(c.lane)) o.lane = c.lane;
    if (c.per && typeof c.per === 'object') {
      o.per = {};
      for (const [f, v] of Object.entries(c.per)) if (fwIds.has(f) && v && typeof v === 'object') o.per[f] = {...(v.ticket !== undefined ? {ticket: v.ticket ? str(v.ticket) : null} : {}), ...(RULE_STATUS.includes(v.status) ? {status: v.status} : {})};
    }
    const ifc = normalizeContract(c.ifc);
    if (ifc) o.ifc = ifc;
    p.conns.push(o);
  }
  const connIds = new Set(p.conns.map(c => c.id));
  for (const x of list(raw.extraRules)) {
    const id = uniq(x.id, 'rule'); if (!id) continue;
    if (!fwIds.has(x.fw)) { warnings.push(tr('core.load.ruleSkipped', {id})); continue; }
    p.extraRules.push({id, fw: x.fw, name: str(x.name, tr('core.name.ruleOf', {id})), src: group(x.src, tr('core.name.src')), dst: group(x.dst, tr('core.name.dst')), svc: str(x.svc, 'tcp/443'), proto: str(x.proto), action: str(x.action, 'allow'),
      ticket: x.ticket ? str(x.ticket) : null, status: RULE_STATUS.includes(x.status) ? x.status : 'undoc', valid: str(x.valid, NO_EXPIRY), conn: null, note: str(x.note)});
  }
  if (raw.tickets && typeof raw.tickets === 'object') {
    for (const [id, t] of Object.entries(raw.tickets)) if (t && typeof t === 'object') p.tickets[id] = {title: str(t.title), by: str(t.by), date: str(t.date), ...(t.state ? {state: str(t.state)} : {}), ...(t.url ? {url: str(t.url)} : {})};
  }
  for (const s of list(raw.scenarios)) { const id = uniq(s.id, 'scenario'); if (id) p.scenarios.push({id, label: str(s.label, id), conns: list(s.conns).filter(c => connIds.has(c))}); }
  return {project: p, warnings};
}

/** Reads the text of a project file. */
export function parse(text) {
  let raw;
  try { raw = JSON.parse(text); } catch (e) { throw new Error(tr('core.load.badJson', {msg: e.message})); }
  return normalize(raw);
}

/**
 * Writes the project as JSON, one entry per line.
 * This keeps changes easy to read in a version control system such as Git.
 */
export function serialize(M) {
  const line = v => JSON.stringify(v);
  const arr = (k, l) => `  ${JSON.stringify(k)}: [${l.length ? '\n' + l.map(x => '    ' + line(x)).join(',\n') + '\n  ' : ''}]`;
  const tk = Object.entries(M.tickets);
  return '{\n' + [
    `  "format": ${line(FORMAT)}`, `  "version": ${VERSION}`, `  "meta": ${line(M.meta)}`,
    arr('segments', M.segments), arr('junctions', M.junctions), arr('areas', M.areas), arr('nodes', M.nodes), arr('fws', M.fws),
    arr('transitions', M.transitions), arr('conns', M.conns), arr('extraRules', M.extraRules),
    `  "tickets": {${tk.length ? '\n' + tk.map(([k, v]) => `    ${JSON.stringify(k)}: ${line(v)}`).join(',\n') + '\n  ' : ''}}`,
    arr('scenarios', M.scenarios)
  ].join(',\n') + '\n}\n';
}
