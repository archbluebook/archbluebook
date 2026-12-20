// MCP interface: what an AI agent can do with the open project via the Model Context Protocol.
// This module holds the tools and the responses to JSON-RPC messages. The transport (HTTP, access token) is provided by the
// desktop shell in electron/main.cjs. Runs without DOM: whatever needs a window (image, save, confirmation) comes in as host.
// The tools, too, change the model only through actions.js, one undo step per call.
// Everything the server says is English, whatever language the UI is set to: its reader is an AI tool, not the person at the screen.
// The texts are literals in this file. Replies carry the stable ids of the model instead of the UI's labels.
import { M, R, D, nd, fwBy, cn, segBy, connStatus, fwsOf } from './state.js';
import * as act from './actions.js';
import { TYPES, PROV, ROLES, CRIT, W, H } from './catalog.js';
import { trIn } from './i18n.js';
import { emptyProject, serialize, EXT } from './project.js';
import { rulesCsv, docsMarkdown, interfacesMarkdown, archimateXml } from './exporters.js';
import { IFC_SECTIONS, IFC_STATE, interfaceOf } from './interfaces.js';
import { BRAND } from './brand.js';

// Two versions of the protocol: the new one without a handshake (needed for bundled skills) and the older one with initialize.
export const MODERN = ['2026-07-28'];
export const LEGACY = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const NS = 'io.modelcontextprotocol/';
const SKILLS_EXT = NS + 'skills';
const PROJECT_URI = `${BRAND.id}://project`;

class ToolError extends Error {}
class RpcError extends Error { constructor(code, message, data, status = 200) { super(message); this.code = code; this.data = data; this.status = status; } }
const fail = m => { throw new ToolError(m); };

/* ---------- Validate input ---------- */
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const has = (o, k) => o[k] !== undefined && o[k] !== null;
function str(o, k, {req = false, max = 200, def} = {}) {
  if (!has(o, k)) { if (req) fail(`"${k}" is missing.`); return def; }
  if (typeof o[k] !== 'string' && typeof o[k] !== 'number') fail(`"${k}" must be a string.`);
  const s = String(o[k]).trim();
  if (req && !s) fail(`"${k}" must not be empty.`);
  if (s.length > max) fail(`"${k}" is longer than ${max} characters.`);
  return s;
}
function num(o, k, {min = -100000, max = 100000} = {}) {
  if (!has(o, k)) return undefined;
  const v = typeof o[k] === 'number' ? o[k] : NaN;
  if (!Number.isFinite(v) || v < min || v > max) fail(`"${k}" must be a number between ${min} and ${max}.`);
  return v;
}
function pick(o, k, allowed, def) {
  if (!has(o, k)) { if (def === undefined) fail(`"${k}" is missing. Allowed: ${allowed.join(', ')}.`); return def; }
  if (!allowed.includes(o[k])) fail(`"${k}" only accepts: ${allowed.join(', ')}.`);
  return o[k];
}
function items(args, k, max = 200) {
  const l = args[k];
  if (!Array.isArray(l) || !l.length) fail(`"${k}" must be a list with at least one entry.`);
  if (l.length > max) fail(`"${k}" takes at most ${max} entries per call.`);
  if (!l.every(isObj)) fail(`Every entry in "${k}" must be an object.`);
  return l;
}
function only(o, allowed, what) {
  const bad = Object.keys(o).filter(k => !allowed.includes(k));
  if (bad.length) fail(`${what}: unknown field "${bad[0]}". Allowed: ${allowed.join(', ')}.`);
}
function pos(o) {
  const x = num(o, 'x'), y = num(o, 'y');
  if ((x === undefined) !== (y === undefined)) fail('"x" and "y" belong together: give both or neither.');
  return x === undefined ? null : [x, y];
}
function strings(v, k, max = 60) {
  if (!Array.isArray(v) || v.length > max || !v.every(s => typeof s === 'string' && s.length <= 4000)) fail(`"${k}" must be a list of strings.`);
  return v.map(s => s.trim()).filter(Boolean);
}
function pairs(v, k) {
  if (!Array.isArray(v) || v.length > 200) fail(`"${k}" must be a list.`);
  return v.map(e => {
    const p = typeof e === 'string' ? [e, ''] : e;
    if (!Array.isArray(p) || !p.length || p.length > 2 || !p.every(s => typeof s === 'string' && s.length <= 300)) fail(`"${k}": every entry is a string or a pair of two strings.`);
    return [p[0].trim(), (p[1] || '').trim()];
  }).filter(p => p[0]);
}
// omit empty values to keep the response short
const lean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length)));

/* ---------- Lookup: id or unique name ---------- */
function find(list, ref, key, what) {
  if (typeof ref !== 'string' || !ref) fail(`${what}: id or name is missing.`);
  const byId = list.find(o => o.id === ref);
  if (byId) return byId;
  const named = list.filter(o => o[key] === ref);
  if (named.length === 1) return named[0];
  return fail(named.length ? `${what} "${ref}" exists more than once. Use the id from get_model.` : `${what} "${ref}" does not exist. The ids are listed in get_model.`);
}
const areaOf = ref => find(M.areas, ref, 'label', 'Area');
const nodeOf = ref => find(M.nodes, ref, 'name', 'Component');
const fwOf = ref => find(M.fws, ref, 'name', 'Firewall');
const connOf = ref => find(M.conns, ref, 'id', 'Connection');
// Zone, subnet or junction as segment id
function segOf(ref) {
  const named = M.areas.filter(o => o.label === ref), a = M.areas.find(o => o.id === ref) || (named.length === 1 ? named[0] : null);
  if (a) return a.seg || fail(`"${a.label}" is a group, a cluster or a namespace. Crossings exist only between zones, subnets and junctions.`);
  return find([...M.junctions, ...M.segments], ref, 'name', 'Zone').id;
}
const segArea = seg => M.areas.find(a => a.seg === seg);
const zoneId = seg => (seg ? (segArea(seg) || {id: seg}).id : undefined);
// Name of a zone, subnet or junction as the user entered it. Empty if the segment does not exist.
const zoneName = seg => (segBy(seg) || {}).name || '';

/* ---------- Layout ---------- */
const snap5 = v => Math.ceil(v / 5) * 5;
const overlap = (a, b, m = 0) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;
const holds = (o, i) => i.x >= o.x && i.y >= o.y && i.x + i.w <= o.x + o.w && i.y + i.h <= o.y + o.h;
const nodeBox = n => ({x: n.x - W / 2, y: n.y - H / 2, w: W, h: H});
const fwBox = f => ({x: f.x - 24, y: f.y - 24, w: 48, h: 48});
const bySize = (p, q) => p.w * p.h - q.w * q.h;
const parentOf = a => M.areas.filter(o => o !== a && holds(o, a)).sort(bySize)[0];
const childrenOf = a => M.areas.filter(o => o !== a && holds(a, o));
const homeOf = n => M.areas.filter(a => n.x >= a.x && n.x <= a.x + a.w && n.y >= a.y && n.y <= a.y + a.h).sort(bySize)[0];
// Areas start out small and grow with their content
const SIZE = {zone: [240, 160], subzone: [220, 140], group: [240, 160], cluster: [220, 140], ns: [190, 100]};
const HEAD = {zone: 58, subzone: 40, group: 40, cluster: 40, ns: 28}, PAD = 14, GAP = 120;

// free spot for a zone: row by row from the top left, with room for the firewall in between
function zoneSpot(w, h) {
  for (let y = 60; ; y += 20) for (let x = 40; x === 40 || x + w <= 1700; x += 20) {
    const box = {x, y, w, h};
    if (!M.areas.some(a => overlap(a, box, GAP)) && !M.nodes.some(n => overlap(nodeBox(n), box, 40)) && !M.fws.some(f => overlap(fwBox(f), box, 40))) return box;
  }
}
// Enlarge an area. The areas it lies in grow along, and neighbors of a zone move further out.
function grow(a, w, h) {
  const up = parentOf(a), right = a.x + a.w, bottom = a.y + a.h;
  // Before growing, remember what lies next to a on the top level: other areas and whatever sits loose in between
  const tops = up ? [] : M.areas.filter(o => !parentOf(o)), inTop = p => tops.some(o => p.x >= o.x - 2 && p.y >= o.y - 2 && p.x <= o.x + o.w + 2 && p.y <= o.y + o.h + 2);
  const beside = up ? [] : [...tops.filter(o => o !== a).map(o => ['area', o]), ...M.fws.filter(f => !inTop(f)).map(f => ['fw', f]), ...M.nodes.filter(n => !inTop(n)).map(n => ['node', n])].map(([k, o]) => [k, o.id, o.x, o.y]);
  if (w > a.w) act.setField('area', a.id, 'w', snap5(w));
  if (h > a.h) act.setField('area', a.id, 'h', snap5(h));
  if (up) { if (!holds(up, a)) grow(up, Math.max(up.w, a.x + a.w + PAD - up.x), Math.max(up.h, a.y + a.h + PAD - up.y)); return; }
  // What was right of the old edge moves right, what was below it moves down. That way nothing ends up overlapping.
  const dx = a.x + a.w - right, dy = a.y + a.h - bottom;
  for (const [kind, id, x, y] of beside) { const mx = x >= right ? dx : 0, my = y >= bottom ? dy : 0; if (mx || my) act.moveItem(kind, id, x + mx, y + my); }
}
// free spot for an area inside another. m: distance to the areas next to it
function childSpot(p, w, h, m = PAD) {
  for (let i = 0; i < 60; i++) {
    for (let y = p.y + HEAD[p.kind]; y + h <= p.y + p.h - PAD; y += 10) for (let x = p.x + PAD; x + w <= p.x + p.w - PAD; x += 10) {
      const box = {x, y, w, h};
      if (!childrenOf(p).some(c => overlap(c, box, m)) && !M.nodes.some(n => overlap(nodeBox(n), box, PAD))) return box;
    }
    if (p.w < w + 2 * PAD) grow(p, w + 2 * PAD, p.h);
    else if (p.h < h + HEAD[p.kind] + PAD) grow(p, p.w, h + HEAD[p.kind] + PAD);
    else if (p.h > p.w) grow(p, p.w + w + m, p.h);
    else grow(p, p.w, p.h + h + m);
  }
  return fail(`There is no room in "${p.label}". Give "x" and "y".`);
}
// free spot for a component in an area: on the grid, not inside a nested area
function nodeSpot(a) {
  const CW = W + 24, CH = H + 36;
  for (let i = 0; i < 60; i++) {
    for (let y = a.y + HEAD[a.kind] + H / 2; y + H / 2 + PAD <= a.y + a.h; y += CH) for (let x = a.x + PAD + W / 2; x + W / 2 + PAD <= a.x + a.w; x += CW) {
      const box = nodeBox({x, y});
      if (!M.nodes.some(n => overlap(nodeBox(n), box, 16)) && !childrenOf(a).some(c => overlap(c, box, 8)) && !M.fws.some(f => overlap(fwBox(f), box, 8))) return [x, y];
    }
    if (a.w < W + 2 * PAD) grow(a, W + 2 * PAD, a.h);
    else if (a.h < H + HEAD[a.kind] + PAD) grow(a, a.w, H + HEAD[a.kind] + PAD);
    else if ((a.h + CH) * 1.5 > a.w) grow(a, a.w + CW, a.h);
    else grow(a, a.w, a.h + CH);
  }
  return fail(`There is no room in "${a.label}". Give "x" and "y".`);
}
// Spot for a firewall on the edge of an area i that lies inside o: on a side edge, so that the title stays clear.
// First the side with more room to the edge of o, then the height nearest the middle where nothing is in the way.
function edgeSpot(o, i) {
  const roomy = o.x + o.w - (i.x + i.w) >= i.x - o.x, sides = roomy ? [i.x + i.w, i.x] : [i.x, i.x + i.w];
  const lo = i.y + Math.min(HEAD[i.kind] + 24, i.h / 2), hi = Math.max(lo, i.y + i.h - 24), mid = Math.min(hi, Math.max(lo, i.y + i.h / 2));
  const others = M.areas.filter(c => c !== i && !holds(c, i));
  const free = (x, y) => { const box = fwBox({x, y}); return holds(o, box) && !M.nodes.some(n => overlap(nodeBox(n), box, 4)) && !M.fws.some(f => Math.abs(f.x - x) < 60 && Math.abs(f.y - y) < 60) && !others.some(c => overlap(c, box)); };
  for (const x of sides) for (let d = 0; mid + d <= hi || mid - d >= lo; d += 10) for (const y of d ? [mid + d, mid - d] : [mid]) if (y >= lo && y <= hi && free(x, y)) return [x, y];
  return [sides[0], mid];
}
// Spot for a firewall between two segments: in the gap between the areas; for a subnet, on its side edge
function fwSpot(sa, sb) {
  const pa = segArea(sa), qa = segArea(sb);
  let x = 100, y = 100, along = 'x';
  const mid = (a0, a1, b0, b1) => { const lo = Math.max(a0, b0), hi = Math.min(a1, b1); return lo < hi ? (lo + hi) / 2 : (a0 + a1 + b0 + b1) / 4; };
  if (pa && qa) {
    const gx = Math.max(qa.x - pa.x - pa.w, pa.x - qa.x - qa.w), gy = Math.max(qa.y - pa.y - pa.h, pa.y - qa.y - qa.h);
    if (holds(pa, qa) || holds(qa, pa)) { [x, y] = holds(pa, qa) ? edgeSpot(pa, qa) : edgeSpot(qa, pa); along = 'y'; }
    else if (gx >= gy) { x = pa.x < qa.x ? (pa.x + pa.w + qa.x) / 2 : (qa.x + qa.w + pa.x) / 2; y = mid(pa.y, pa.y + pa.h, qa.y, qa.y + qa.h); along = 'y'; }
    else { y = pa.y < qa.y ? (pa.y + pa.h + qa.y) / 2 : (qa.y + qa.h + pa.y) / 2; x = mid(pa.x, pa.x + pa.w, qa.x, qa.x + qa.w); }
  } else if (pa || qa) { const a = pa || qa; x = a.x + a.w / 2; y = a.y - GAP / 2; }
  for (let i = 0; i < 60 && M.fws.some(f => Math.abs(f.x - x) < 60 && Math.abs(f.y - y) < 60); i++) { if (along === 'x') x += 70; else y += 70; }
  return [x, y];
}

/* ---------- Read ---------- */
const q = s => `"${s}"`;
const capped = (list, max) => (list.length > max ? [...list.slice(0, max), `… and ${list.length - max} more.`] : list);
function issues() {
  const out = [];
  M.areas.forEach((a, i) => M.areas.slice(i + 1).forEach(b => { if (overlap(a, b) && !holds(a, b) && !holds(b, a)) out.push(`The areas ${q(a.label)} and ${q(b.label)} overlap. Move or shrink one of them with update.`); }));
  M.nodes.forEach((a, i) => M.nodes.slice(i + 1).forEach(b => { if (overlap(nodeBox(a), nodeBox(b))) out.push(`${q(a.name)} and ${q(b.name)} lie on top of each other.`); }));
  for (const n of M.nodes) if (!homeOf(n)) out.push(zoneName(n.seg) ? `${q(n.name)} lies outside all areas and counts as part of the nearest zone ${q(zoneName(n.seg))}. Put it into an area with update and "in".` : `${q(n.name)} is not in any zone.`);
  for (const f of M.fws) if (!M.transitions.some(t => t.hops.includes(f.id))) out.push(`The firewall ${q(f.name)} is not part of any crossing.`);
  for (const c of M.conns) {
    if (!(R.get(c.id) || {}).nopath) continue;
    const a = nd(c.from), b = nd(c.to), za = zoneName(a.seg), zb = zoneName(b.seg);
    out.push(za && zb ? `${a.name} → ${b.name}: there is no crossing between ${q(za)} and ${q(zb)}. Create a firewall with "between".` : `${a.name} → ${b.name}: there is no route, because ${q((za ? b : a).name)} is not in any zone.`);
  }
  return capped(out, 40);
}

function model() {
  const st = {};
  for (const r of D.rules) st[r.status] = (st[r.status] || 0) + 1;
  return {
    project: lean({...M.meta, file: act.doc.name, unsaved: act.doc.dirty}),
    areas: M.areas.map(a => lean({id: a.id, kind: a.kind, role: a.role, label: a.label, sub: a.sub, prov: a.prov, in: (parentOf(a) || {}).id, x: a.x, y: a.y, w: a.w, h: a.h})),
    junctions: M.junctions.map(j => ({id: j.id, kind: 'junction', label: j.name})),
    nodes: M.nodes.map(n => lean({id: n.id, name: n.name, type: n.type, tech: n.tech, in: (homeOf(n) || {}).id, zone: zoneId(n.seg), x: n.x, y: n.y, external: n.ext || undefined, owner: n.owner, crit: n.crit, desc: n.desc, addresses: n.grp.m})),
    firewalls: M.fws.map(f => lean({id: f.id, name: f.name, kind: f.kind, vendor: f.vendor, mgmt: f.mgmt, x: f.x, y: f.y})),
    transitions: M.transitions.map(t => ({id: t.id, between: [zoneId(t.a), zoneId(t.b)], via: t.hops.filter(h => typeof h === 'string')})),
    connections: M.conns.map(c => lean({id: c.id, from: c.from, to: c.to, proto: c.proto, port: c.port, transport: c.transport, purpose: c.purpose, status: connStatus(c), firewalls: fwsOf(c), ticket: c.ticket, valid: c.valid, per: c.per,
      interface: (interfaceOf(M, c.id) || {}).dir, contract: c.ifc})),
    scenarios: M.scenarios.map(s => ({id: s.id, label: s.label, connections: s.conns})),
    tickets: Object.entries(M.tickets).map(([id, t]) => lean({id, ...t})),
    rules: lean({total: D.rules.length, ...st}),
    issues: issues()
  };
}

// Output with one entry per line: easy to read for humans and models, without much whitespace
function text(o) {
  if (typeof o === 'string') return o;
  const j = v => JSON.stringify(v);
  return '{\n' + Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => (Array.isArray(v) && v.length
    ? ` ${j(k)}: [\n${v.map(x => '  ' + j(x)).join(',\n')}\n ]` : ` ${j(k)}: ${j(v)}`)).join(',\n') + '\n}';
}

/* ---------- Set fields ---------- */
function setNode(n, o) {
  const set = (p, v) => act.setField('node', n.id, p, v);
  if (has(o, 'name')) set('name', str(o, 'name', {req: true, max: 80}));
  if (has(o, 'type')) set('type', pick(o, 'type', Object.keys(TYPES)));
  if (has(o, 'tech')) set('tech', str(o, 'tech', {max: 80}));
  if (has(o, 'external')) { if (typeof o.external !== 'boolean') fail('"external" is true or false.'); set('ext', o.external); }
  if (has(o, 'owner')) set('owner', str(o, 'owner', {max: 120}));
  if (has(o, 'crit')) set('crit', pick(o, 'crit', CRIT));
  if (has(o, 'desc')) set('desc', str(o, 'desc', {max: 4000}));
  if (has(o, 'group')) set('grp.name', str(o, 'group', {req: true, max: 80}));
  if (has(o, 'addresses')) set('grp.m', pairs(o.addresses, 'addresses'));
  if (has(o, 'more')) set('doc.more', strings(o.more, 'more'));
  if (has(o, 'adr')) set('doc.adr', strings(o.adr, 'adr'));
  if (has(o, 'links')) set('doc.links', pairs(o.links, 'links'));
}
function setFw(f, o) {
  const set = (p, v) => act.setField('fw', f.id, p, v);
  if (has(o, 'name')) set('name', str(o, 'name', {req: true, max: 80}));
  for (const k of ['vendor', 'kind', 'mgmt', 'a', 'b']) if (has(o, k)) set(k, str(o, k, {max: 120}));
  if (has(o, 'shape')) set('shape', pick(o, 'shape', ['x', 'y', 'hub']));
  if (has(o, 'labelPos')) set('lblpos', LABEL_POS[pick(o, 'labelPos', Object.keys(LABEL_POS))]);
}
// Position of a firewall's label on the canvas: the name in the MCP interface → the key in FW_LBL of the catalog
const LABEL_POS = {below: 'unten', above: 'oben', right: 'rechts', left: 'links'};
const CONN_STATUS = ['ok', 'pending', 'missing', 'expired'];
// Interface contract: the same fields as in the app's form, plus state and since (valid since)
const IFC_FIELDS = IFC_SECTIONS.flatMap(s => s.fields);
const IFC_KEYS = ['state', 'since', ...IFC_FIELDS.map(f => f[0])];
function setContract(c, v) {
  if (v === null) { act.removeContract(c.id); return; }
  if (!isObj(v)) fail('"contract" is an object with the fields of the contract, or null to remove it.');
  if (!interfaceOf(M, c.id)) fail(`${nd(c.from).name} → ${nd(c.to).name} is not an interface. A contract belongs on a connection between your own system and a neighboring system: first mark exactly one of the two components with "external".`);
  only(v, IFC_KEYS, 'contract');
  act.addContract(c.id);
  const set = (k, x) => act.setField('conn', c.id, 'ifc.' + k, x);
  if (has(v, 'state')) set('state', pick(v, 'state', Object.keys(IFC_STATE)));
  if ('since' in v) set('since', str(v, 'since', {max: 60, def: ''}));
  for (const [k, , , kind] of IFC_FIELDS) if (k in v) set(k, v[k] === null ? '' : kind === 'pairs' ? pairs(v[k], k) : str(v, k, {max: 2000, def: ''}));
}
function setConn(c, o) {
  const set = (p, v) => act.setField('conn', c.id, p, v);
  if (has(o, 'proto')) set('proto', str(o, 'proto', {req: true, max: 60}));
  if (has(o, 'port')) set('port', str(o, 'port', {req: true, max: 60}));
  if (has(o, 'transport')) set('transport', str(o, 'transport', {req: true, max: 20}).toLowerCase());
  if (has(o, 'purpose')) set('purpose', str(o, 'purpose', {max: 300}));
  if (has(o, 'valid')) set('valid', str(o, 'valid', {max: 60}));
  if (has(o, 'status')) set('status', pick(o, 'status', CONN_STATUS));
  if ('ticket' in o) set('ticket', has(o, 'ticket') ? str(o, 'ticket', {max: 60}) : '');
  if (has(o, 'per')) {
    if (!isObj(o.per)) fail('"per" must be an object: {firewall: {status, ticket}}.');
    for (const [ref, v] of Object.entries(o.per)) {
      const f = fwOf(ref);
      if (v === null) { set(`per.${f.id}.status`, ''); set(`per.${f.id}.ticket`, ''); continue; }
      if (!isObj(v)) fail('"per": one object with status and ticket per firewall, or null for "same as the connection".');
      if (has(v, 'status')) set(`per.${f.id}.status`, pick(v, 'status', CONN_STATUS));
      if ('ticket' in v) set(`per.${f.id}.ticket`, has(v, 'ticket') ? str(v, 'ticket', {max: 60}) : '-');
    }
  }
  if ('contract' in o && o.contract !== undefined) setContract(c, o.contract);
}
// Role of an area: fits exactly one kind, empty removes it
function roleFor(o, kind) {
  const fit = Object.keys(ROLES).filter(k => ROLES[k].kind === kind);
  if (!has(o, 'role') || o.role === '') return '';
  if (!fit.length) fail(`"role" is not available for "${kind}".`);
  return pick(o, 'role', fit);
}
function setArea(a, o) {
  const set = (p, v) => act.setField('area', a.id, p, v);
  if ('role' in o) set('role', roleFor(o, a.kind));
  if (has(o, 'label')) set('label', str(o, 'label', {req: true, max: 80}));
  if (has(o, 'sub')) set('sub', str(o, 'sub', {max: 160}));
  if (a.seg && has(o, 'prov')) set('prov', pick(o, 'prov', Object.keys(PROV)));
  if (a.seg && has(o, 'inline')) set('inline', !!o.inline);
  if (has(o, 'w')) set('w', snap5(num(o, 'w', {min: 90, max: 6000})));
  if (has(o, 'h')) set('h', snap5(num(o, 'h', {min: 60, max: 6000})));
}
const META = ['name', 'env', 'modelVersion', 'ticketSystem', 'ticketUrl', 'ticketPrefix'];
const F = {
  area: ['kind', 'role', 'label', 'sub', 'prov', 'in', 'x', 'y', 'w', 'h', 'inline'],
  node: ['type', 'name', 'tech', 'in', 'x', 'y', 'external', 'owner', 'crit', 'desc', 'group', 'addresses', 'more', 'adr', 'links'],
  fw: ['name', 'between', 'x', 'y', 'vendor', 'kind', 'mgmt', 'a', 'b', 'shape', 'labelPos'],
  conn: ['from', 'to', 'proto', 'port', 'transport', 'purpose', 'status', 'ticket', 'valid', 'per', 'contract']
};
const AREA_SET = ['label', 'sub', 'role', 'prov', 'inline', 'x', 'y', 'w', 'h'];
const without = (o, keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));

/* ---------- Tools: create ---------- */
function addAreas(args) {
  const created = [];
  for (const o of items(args, 'areas')) {
    only(o, F.area, 'areas');
    const kind = pick(o, 'kind', ['zone', 'subzone', 'group', 'cluster', 'ns', 'junction'], 'zone'), label = str(o, 'label', {req: true, max: 80});
    if (kind === 'junction') { created.push({id: act.addJunction(label), kind, label}); continue; }
    if (M.areas.some(a => a.label === label)) fail(`An area "${label}" already exists.`);
    const host = has(o, 'in') ? areaOf(o.in) : null, p = pos(o);
    if (kind === 'zone' && host && host.kind !== 'group') fail(`"${label}": a zone lies in a group at most, not in "${host.label}". For a network inside a zone use "subzone".`);
    const role = roleFor(o, kind), mark = role ? ROLES[role].short.length * 7 + 16 : 0;
    // if not given, wide enough for badge and title to fit
    const w = snap5(num(o, 'w', {min: 90, max: 6000}) || Math.max(SIZE[kind][0], (kind === 'zone' ? 90 + label.length * 9 : 60 + label.length * 7) + mark)), h = snap5(num(o, 'h', {min: 60, max: 6000}) || SIZE[kind][1]);
    const box = p ? {x: p[0], y: p[1]} : host ? childSpot(host, w, h, kind === 'zone' ? GAP : PAD) : zoneSpot(w, h);
    const prov = has(o, 'prov') ? pick(o, 'prov', Object.keys(PROV)) : undefined;
    const id = act.addArea(kind, prov, box.x + w / 2, box.y + h / 2, role, {w, h, label, sub: str(o, 'sub', {max: 160, def: ''}), inline: !!o.inline});
    const a = M.areas.find(x => x.id === id);
    created.push(lean({id, kind, role: a.role, label, x: a.x, y: a.y, w: a.w, h: a.h}));
  }
  return {created};
}
function addNodes(args) {
  const created = [];
  for (const o of items(args, 'nodes')) {
    only(o, F.node, 'nodes');
    const type = pick(o, 'type', Object.keys(TYPES), 'service'), name = str(o, 'name', {req: true, max: 80}), p = pos(o);
    const host = has(o, 'in') ? areaOf(o.in) : null;
    if (!p && !host) fail(`"${name}": give "in" (area) or "x" and "y".`);
    const [x, y] = p || nodeSpot(host);
    const n = nd(act.addNode([type, name, str(o, 'tech', {max: 80, def: ''})], x, y));
    setNode(n, without(o, ['name', 'type', 'tech']));
    created.push(lean({id: n.id, name: n.name, zone: zoneId(n.seg), x: n.x, y: n.y}));
  }
  return {created};
}
function addFirewalls(args) {
  const created = [];
  for (const o of items(args, 'firewalls')) {
    only(o, F.fw, 'firewalls');
    const name = str(o, 'name', {req: true, max: 80}), p = pos(o);
    let pair = null;
    if (has(o, 'between')) {
      if (!Array.isArray(o.between) || o.between.length !== 2) fail(`"${name}": "between" names exactly two zones.`);
      pair = o.between.map(segOf);
      if (pair[0] === pair[1]) fail(`"${name}": "between" needs two different zones.`);
    }
    if (!pair && !p) fail(`"${name}": give "between" (two zones) or "x" and "y".`);
    const [x, y] = p || fwSpot(pair[0], pair[1]);
    const f = fwBy(act.addFw(x, y, {name}, pair));
    setFw(f, without(o, ['name']));
    created.push(lean({id: f.id, name: f.name, between: [f.a, f.b].filter(Boolean), x: f.x, y: f.y}));
  }
  return {created};
}
function addConnections(args) {
  const created = [];
  for (const o of items(args, 'connections')) {
    only(o, F.conn, 'connections');
    const a = nodeOf(o.from), b = nodeOf(o.to);
    if (a === b) fail(`"${a.name}": a connection needs two different components.`);
    const existed = M.conns.some(c => c.from === a.id && c.to === b.id), c = cn(act.addConn(a.id, b.id));
    setConn(c, without(o, ['from', 'to']));
    created.push(lean({id: c.id, from: a.name, to: b.name, firewalls: fwsOf(c).map(f => fwBy(f).name), status: connStatus(c), existed: existed || undefined}));
  }
  return {created};
}
function addScenarios(args) {
  const created = [];
  for (const o of items(args, 'scenarios', 50)) {
    only(o, ['label', 'connections'], 'scenarios');
    const label = str(o, 'label', {req: true, max: 80}), conns = Array.isArray(o.connections) ? o.connections.map(r => connOf(r).id) : [];
    created.push({id: act.addScenario(label, [...new Set(conns)]), label});
  }
  return {created};
}

/* ---------- Tools: change, delete ---------- */
const KINDS = ['project', 'area', 'node', 'firewall', 'connection', 'scenario', 'ticket'];
function update(args) {
  const changed = [];
  for (const it of items(args, 'items')) {
    const kind = pick(it, 'kind', KINDS), o = it.set;
    if (!isObj(o) || !Object.keys(o).length) fail('"set" is missing: an object with the fields that change.');
    const p = pos(o);
    if (kind === 'project') { only(o, META, 'project'); act.setMeta(Object.fromEntries(META.filter(k => has(o, k)).map(k => [k, str(o, k, {max: 300})]))); changed.push('project'); continue; }
    if (kind === 'area') {
      const a = areaOf(it.id);
      only(o, AREA_SET, 'area');
      setArea(a, o);
      if (p) act.moveItem('area', a.id, p[0], p[1]);
    } else if (kind === 'node') {
      const n = nodeOf(it.id);
      only(o, F.node, 'node');
      setNode(n, o);
      const to = p || (has(o, 'in') ? nodeSpot(areaOf(o.in)) : null);
      if (to) act.moveItem('node', n.id, to[0], to[1]);
    } else if (kind === 'firewall') {
      const f = fwOf(it.id);
      only(o, F.fw.filter(k => k !== 'between'), 'firewall');
      setFw(f, o);
      if (p) act.moveItem('fw', f.id, p[0], p[1]);
    } else if (kind === 'connection') {
      only(o, F.conn.filter(k => k !== 'from' && k !== 'to'), 'connection');
      const c = connOf(it.id);
      named.add(c.id);
      setConn(c, o);
    } else if (kind === 'scenario') {
      const s = find(M.scenarios, it.id, 'label', 'Scenario');
      only(o, ['label', 'connections'], 'scenario');
      if (has(o, 'label')) act.setField('scen', s.id, 'label', str(o, 'label', {req: true, max: 80}));
      if (has(o, 'connections')) { if (!Array.isArray(o.connections)) fail('"connections" must be a list.'); act.setField('scen', s.id, 'conns', [...new Set(o.connections.map(r => connOf(r).id))]); }
    } else {
      if (!M.tickets[it.id]) fail(`Ticket "${it.id}" does not exist.`);
      only(o, ['title', 'by', 'date', 'state', 'url'], 'ticket');
      for (const k of Object.keys(o)) act.setField('ticket', it.id, k, str(o, k, {max: 300, def: ''}));
    }
    changed.push(`${kind} ${it.id}`);
  }
  return {changed};
}
function remove(args) {
  const removed = [];
  for (const it of items(args, 'items')) {
    const kind = pick(it, 'kind', ['area', 'node', 'firewall', 'connection', 'transition', 'scenario', 'ticket']);
    if (kind === 'area') act.removeItem('area', areaOf(it.id).id);
    else if (kind === 'node') act.removeItem('node', nodeOf(it.id).id);
    else if (kind === 'firewall') act.removeItem('fw', fwOf(it.id).id);
    else if (kind === 'connection') act.removeItem('conn', connOf(it.id).id);
    else if (kind === 'transition') act.removeTransition(find(M.transitions, it.id, 'id', 'Crossing').id);
    else if (kind === 'scenario') act.removeScenario(find(M.scenarios, it.id, 'label', 'Scenario').id);
    else if (M.tickets[it.id]) act.removeTicket(it.id);
    else fail(`Ticket "${it.id}" does not exist.`);
    removed.push(`${kind} ${it.id}`);
  }
  return {removed};
}

/* ---------- Side effects ---------- */
// What a call changed beyond the elements it named: components that now count as part of another zone, connections that take
// another route or got another status. The app tells its user the same in messages, but those are in the UI language.
// So the server derives the notes from the model itself: the state before the call against the state after it.
const named = new Set();   // connections a call changes on purpose; their new status is no side effect
const snapshot = () => ({zone: new Map(M.nodes.map(n => [n.id, n.seg])), conn: new Map(M.conns.map(c => [c.id, {fws: fwsOf(c).join(' '), status: connStatus(c)}]))});
function effects(was) {
  const out = [];
  for (const n of M.nodes) if (was.zone.has(n.id) && was.zone.get(n.id) !== n.seg) out.push(zoneName(n.seg) ? `${q(n.name)} is now in zone ${q(zoneName(n.seg))}.` : `${q(n.name)} is no longer in any zone.`);
  for (const c of M.conns) {
    const w = was.conn.get(c.id), fws = fwsOf(c), status = connStatus(c), who = `${nd(c.from).name} → ${nd(c.to).name} (${c.id})`;
    if (!w) continue;
    if (w.fws !== fws.join(' ')) out.push(status === 'nopath' ? `${who} has no route any more. Status: nopath.` : `${who} now passes ${fws.length ? fws.map(f => fwBy(f).name).join(', ') : 'no firewall'}. Status: ${status}.`);
    else if (w.status !== status && !named.has(c.id)) out.push(`${who} now has status ${status}, before ${w.status}.`);
  }
  return capped(out, 30);
}
const change = fn => args => { const was = snapshot(); named.clear(); const {result} = act.batch(() => fn(args)); return lean({...result, notes: effects(was), issues: issues()}); };

/* ---------- Tool list ---------- */
const S = { str: {type: 'string'}, num: {type: 'number'}, bool: {type: 'boolean'}, list: (item, extra = {}) => ({type: 'array', items: item, ...extra}),
  obj: (properties, required = [], extra = {}) => ({type: 'object', properties, required, ...extra}), of: (values, description) => ({type: 'string', enum: values, ...(description ? {description} : {})}),
  d: (type, description) => ({...type, description}) };
const XY = {x: S.d(S.num, 'Optional fixed position. Without x and y, ArchBluebook picks a free spot.'), y: S.num};
const VIEW = S.of(['canvas', 'context', 'deployment', '3d']);
const STATUS = S.of(CONN_STATUS, 'ok = implemented, pending = requested, missing = ticket missing, expired = expired');
// English label of an entry, whatever the UI language: from the English dictionary, or from the table itself when the name is the same in every language
const enLabel = (key, entry) => { const t = trIn('en', key); return t !== key ? t : (Object.getOwnPropertyDescriptor(entry || {}, 'label') || {}).value; };
const labelled = (id, label) => (label && label.toLowerCase() !== id ? `${id} = ${label}` : id);
const CONN_FIELDS = {proto: S.d(S.str, 'e.g. HTTPS, gRPC, PostgreSQL. Default HTTPS.'), port: S.d(S.str, 'Port of the target, several separated by commas. Default 443.'), transport: S.d(S.str, 'tcp (default) or udp'),
  purpose: S.d(S.str, 'short purpose, e.g. "write orders"'), status: STATUS, ticket: S.d({type: ['string', 'null']}, 'Ticket number of the clearance, only if there is evidence for it'), valid: S.d(S.str, 'Time limit, e.g. "until 31 Dec 2027"'),
  per: S.d({type: 'object'}, 'Different state per firewall: {firewall: {status, ticket}}. null removes the difference.'),
  contract: S.d({type: ['object', 'null']}, `Interface contract. Only on an interface, that is, a connection between your own system and a neighboring system (external). Only the fields given change, an empty string clears a field, null removes the whole contract. state: ${Object.keys(IFC_STATE).join(', ')} (default draft). since = valid since. ${IFC_FIELDS.map(([k, , , kind]) => labelled(k, enLabel(`ifc.field.${k}`)) + (kind === 'pairs' ? ' (pairs)' : '')).join(', ')}. users are pairs [user, permission], links are pairs [title, target].`)};
const NODE_FIELDS = {type: S.of(Object.keys(TYPES), Object.keys(TYPES).map(k => labelled(k, enLabel(`catalog.type.${k}`, TYPES[k]))).join(', ')), name: S.d(S.str, 'about 17 characters at most, otherwise the card cuts it off'), tech: S.d(S.str, 'Technology, about 22 characters at most, e.g. "Spring Boot · EKS"'),
  external: S.d(S.bool, 'true = neighboring system, not part of your own system. Every connection between the system and a neighboring system is an interface. Default by type: actors, external systems and SaaS services are neighboring systems.'),
  owner: S.d(S.str, 'responsible team, only if known'), crit: S.of(CRIT, 'Criticality: hoch = high, mittel = medium, niedrig = low. Default mittel.'), desc: S.d(S.str, 'one to three sentences: what the component is there for'), group: S.d(S.str, 'Name of the object group in the rule set, otherwise derived from zone and name'),
  addresses: S.d(S.list({}), 'Addresses of the object group: strings or pairs [address, label]'), more: S.d(S.list(S.str), 'further paragraphs of the component page'), adr: S.d(S.list(S.str), 'architecture decisions, one sentence each'), links: S.d(S.list({}), 'Pairs [title, target], e.g. ["Repository", "…"]')};
const FW_FIELDS = {name: S.str, vendor: S.d(S.str, 'vendor or product'), kind: S.d(S.str, 'e.g. Firewall, Security Group, Network Policy'), mgmt: S.d(S.str, 'what it is managed with'), a: S.d(S.str, 'Label of one side, otherwise the name of the zone'), b: S.str,
  shape: S.of(['x', 'y', 'hub'], 'Shape in the 3D view'), labelPos: S.of(Object.keys(LABEL_POS), 'Position of the label on the canvas')};
const AREA_FIELDS = {label: S.d(S.str, 'short name, e.g. "AWS Production"'), role: S.of(['', ...Object.keys(ROLES)], `What the area is called at the provider. Shown as a badge in its header, an empty string removes it. ${['subzone', 'group', 'cluster'].map(k => `${k}: ${Object.keys(ROLES).filter(r => ROLES[r].kind === k).map(r => labelled(r, enLabel(`catalog.role.${r}`, ROLES[r]))).join(', ')}`).join('. ')}.`), sub: S.d(S.str, 'Subtitle: region, network name, CIDR'), prov: S.of(Object.keys(PROV), 'Provider, determines color and abbreviation. Only for zone and subzone.'), inline: S.d(S.bool, 'Subtitle next to the title instead of below it'),
  w: S.d(S.num, 'Width. Areas grow when components are put into them without x, y.'), h: S.num};
const REF = S.d(S.str, 'id or unique name');
const EXPORTS = ['markdown', 'interfaces', 'csv', 'archimate', 'svg', 'project'];
const NO_IMAGE = 'This view has no image. The context diagram only exists once there is a first interface.';

function tools(host) {
  const need = (fn, what) => fn || (() => fail(`${what} only works in the desktop app with an open window.`));
  return [
    {name: 'guide', title: 'Guide', readOnly: true, description: 'Read this first: procedure and rules for creating or updating architecture documentation with ArchBluebook.',
      inputSchema: S.obj({}), run: () => host.guide},
    {name: 'get_model', title: 'Read the model', readOnly: true, description: 'Returns the open project: areas, components, firewalls, crossings (under "transitions"), connections with their derived clearance status, scenarios, tickets and, under "issues", what is not right yet. A connection with "interface" (in = inbound, out = outbound) is an interface to a neighboring system, "contract" is its interface contract.',
      inputSchema: S.obj({}), run: () => model()},
    {name: 'add_areas', title: 'Create areas', description: 'Creates zones, subnets, groups, clusters, namespaces and junctions. Work from the outside in: first the enclosing area, then the areas inside it with "in". x, y is the top left corner.',
      inputSchema: S.obj({areas: S.list(S.obj({kind: S.of(['zone', 'subzone', 'group', 'cluster', 'ns', 'junction'], 'zone = network with a boundary of its own (default), subzone = subnet inside a zone, group = organizing area of the provider such as a subscription, account, region or resource group, cluster and ns (namespace) likewise only organize the drawing, junction = junction without an area, such as a transit hub'),
        ...AREA_FIELDS, in: S.d(S.str, 'Area this one lies in (id or name). A zone lies in a group at most.'), ...XY}, ['label']), {minItems: 1})}, ['areas']), run: change(addAreas)},
    {name: 'add_nodes', title: 'Create components', description: 'Creates components. "in" names the area, the zone follows from the position. x, y is the center of the card (156 × 44).',
      inputSchema: S.obj({nodes: S.list(S.obj({...NODE_FIELDS, in: S.d(S.str, 'Area (id or name): zone, subnet, group, cluster or namespace'), ...XY}, ['name']), {minItems: 1})}, ['nodes']), run: change(addNodes)},
    {name: 'add_firewalls', title: 'Create firewalls', description: 'Creates firewalls, security groups or network policies. "between" names the two zones the firewall stands between: the crossing is created along with it, connections between the zones pass through it and get a rule there. If the crossing already exists, the firewall is added in series.',
      inputSchema: S.obj({firewalls: S.list(S.obj({...FW_FIELDS, between: S.d(S.list(S.str, {minItems: 2, maxItems: 2}), 'two zones, subnets or junctions (id or name)'), ...XY}, ['name']), {minItems: 1})}, ['firewalls']), run: change(addFirewalls)},
    {name: 'add_connections', title: 'Create connections', description: 'Creates directed connections from the caller to the target. Between two components there is one connection per direction. The reply names the firewalls on the route and the clearance status.',
      inputSchema: S.obj({connections: S.list(S.obj({from: REF, to: REF, ...CONN_FIELDS}, ['from', 'to']), {minItems: 1})}, ['connections']), run: change(addConnections)},
    {name: 'add_scenarios', title: 'Create scenarios', description: 'Groups connections into a named flow, such as "Sign-in". A scenario can be highlighted on the canvas.',
      inputSchema: S.obj({scenarios: S.list(S.obj({label: S.str, connections: S.list(S.d(S.str, 'id of the connection'))}, ['label']), {minItems: 1})}, ['scenarios']), run: change(addScenarios)},
    {name: 'update', title: 'Change', description: 'Changes fields, moves or resizes. Only the fields given change. Moving an area takes its content along. kind "project" changes the project details and needs no id.',
      inputSchema: S.obj({items: S.list(S.obj({kind: S.of(KINDS), id: REF, set: S.d({type: 'object'}, `Fields per kind. area: ${AREA_SET.join(', ')}. node: ${F.node.join(', ')}. firewall: ${F.fw.filter(k => k !== 'between').join(', ')}. connection: ${F.conn.slice(2).join(', ')}. scenario: label, connections. ticket: title, by, date, state, url. project: ${META.join(', ')}.`)}, ['kind', 'set']), {minItems: 1})}, ['items']), run: change(update)},
    {name: 'remove', title: 'Delete', destructive: true, description: 'Deletes elements. A component takes its connections with it, a firewall its crossings. The content of a deleted area stays where it is.',
      inputSchema: S.obj({items: S.list(S.obj({kind: S.of(['area', 'node', 'firewall', 'connection', 'transition', 'scenario', 'ticket']), id: REF}, ['kind', 'id']), {minItems: 1})}, ['items']), run: change(remove)},
    {name: 'undo', title: 'Undo', description: 'Takes back the last steps. Every changing call is one step, and so is every change the user makes in the app.',
      inputSchema: S.obj({steps: S.d({type: 'integer', minimum: 1, maximum: 20}, 'default 1')}), run: a => { let n = 0; const want = Math.min(20, Math.max(1, Math.trunc(num(a, 'steps', {min: 1, max: 20}) || 1))); while (n < want && act.undo()) n++; return {undone: n, issues: issues()}; }},
    {name: 'get_image', title: 'View as image', readOnly: true, description: 'Returns a view as PNG, to check the layout. Switches the app to that view. context is the context diagram: the system with its neighboring systems and interfaces.',
      inputSchema: S.obj({view: {...VIEW, description: 'default canvas'}}), run: async a => ({image: await need(host.image, 'An image')(pick(a, 'view', VIEW.enum, 'canvas')) || fail(NO_IMAGE)})},
    {name: 'export', title: 'Export', readOnly: true, description: 'Returns an export as text, to write it into the repository: markdown (documentation of all components, interfaces and rules), interfaces (interfaces and their contracts as Markdown), csv (firewall rules), archimate (exchange file), svg (image of a view), project (the project file). Headings and labels in an export are in the language the app is set to, which need not be English.',
      inputSchema: S.obj({format: S.of(EXPORTS), view: {...VIEW, description: 'only for svg, default canvas'}}, ['format']),
      run: async a => ({markdown: () => docsMarkdown(M, R, D.rules), interfaces: () => interfacesMarkdown(M), csv: () => rulesCsv(M, D.rules).replace(/^\uFEFF/, ''), archimate: () => archimateXml(M), project: () => serialize(M),
        svg: () => need(host.svg, 'An image')(pick(a, 'view', VIEW.enum, 'canvas')) || fail(NO_IMAGE)})[pick(a, 'format', EXPORTS)]()},
    {name: 'new_project', title: 'New project', destructive: true, description: 'Replaces the open project with an empty one. If the open project has unsaved changes, the app asks the user.',
      inputSchema: S.obj({name: S.str, env: S.d(S.str, 'Environment, e.g. production')}, ['name']),
      run: async a => {
        const name = str(a, 'name', {req: true, max: 120}), env = str(a, 'env', {max: 80, def: ''});
        if (act.doc.dirty && !(await need(host.guard, 'Asking about unsaved changes')())) fail('Cancelled: the user declined to discard the unsaved changes.');
        const p = emptyProject(name);
        p.meta.env = env;
        act.loadProject(p);
        return {project: M.meta};
      }},
    {name: 'open_project', title: 'Open project', destructive: true, description: `Opens a project file (.${EXT}) from the user's computer. The app asks the user whether it may open the file.`,
      inputSchema: S.obj({path: S.d(S.str, 'absolute path')}, ['path']), run: async a => ((await need(host.open, 'Opening')(str(a, 'path', {req: true, max: 1000}))) ? model() : fail('Not opened: the user declined.'))},
    {name: 'save_project', title: 'Save project', description: `Saves the project. If it has no file yet, the app opens the save dialog and the user confirms the location. "path" suggests a location there, the usual one is docs/architecture.${EXT} in the repository.`,
      inputSchema: S.obj({path: S.d(S.str, 'absolute path as a suggestion for the dialog')}),
      run: async a => { const r = await need(host.save, 'Saving')(str(a, 'path', {max: 1000})); return r ? {saved: r.path || r.name} : fail('Not saved: the user cancelled the dialog.'); }}
  ];
}

/* ---------- Skill ---------- */
function frontmatter(md) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n/.exec(md), fm = {};
  if (m) for (const line of m[1].split(/\r?\n/)) { const i = line.indexOf(':'); if (i > 0) fm[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
  return {fm, body: m ? md.slice(m[0].length).trim() : md.trim()};
}
async function sha256(bytes) {
  const d = new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256', bytes));
  return 'sha256:' + [...d].map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Builds the interface.
 * @param {{version: string, skill: string, host?: object}} o skill: text of skills/architecture-documentation/SKILL.md.
 *   host: {guard(), save(path), open(path), image(view), svg(view)} from the UI
 * @returns {{handle: (msg: object, headers?: object) => Promise<{status: number, body: object|null}>, tools: object[]}}
 */
export function createMcp({version, skill, host = {}}) {
  const {fm, body} = frontmatter(skill), skillUri = `skill://${fm.name}/SKILL.md`;
  const list = tools({...host, guide: body}), byName = new Map(list.map(t => [t.name, t]));
  const serverInfo = {name: BRAND.id, title: BRAND.name, version};
  const capabilities = {tools: {}, prompts: {}, resources: {}};
  const instructions = `${BRAND.name} documents the architecture of systems that span several networks: zones, components, firewalls and connections in one model, and from it the canvas, the deployment view, the firewall clearances and the component pages. `
    + 'The tools change the project that is currently open in the desktop app. The user sees every change immediately. '
    + 'Before the first change, read "guide" and get the current state with "get_model". Order when building: add_areas, add_nodes, add_firewalls, add_connections. Then fix the "issues" in get_model and check the picture with get_image.';
  let entry = null;
  const skillEntry = async () => {
    if (!entry) { const bytes = new TextEncoder().encode(skill); entry = {uri: skillUri, frontmatter: fm, resources: [{uri: skillUri, digest: await sha256(bytes), size: bytes.length}]}; }
    return entry;
  };
  const PROMPTS = [
    {name: 'create-architecture', title: 'Create architecture documentation', description: `Reads the codebase and creates an architecture model from it in ${BRAND.name}.`, task: 'Create the architecture documentation for this codebase from scratch in ArchBluebook.'},
    {name: 'update-architecture', title: 'Update architecture documentation', description: `Compares the model in ${BRAND.name} with the codebase and changes only the differences.`, task: 'Update the architecture documentation in ArchBluebook to match the current state of this codebase.'}
  ].map(p => ({...p, arguments: [{name: 'scope', description: 'Folder or part of the system the task is limited to', required: false}]}));

  const METHODS = {
    initialize: p => ({protocolVersion: LEGACY.includes(p.protocolVersion) ? p.protocolVersion : LEGACY[0], capabilities, serverInfo, instructions}),
    ping: () => ({}),
    'server/discover': () => ({supportedVersions: MODERN, capabilities: {...capabilities, extensions: {[SKILLS_EXT]: {}}}, instructions, cache: 3600000}),
    'tools/list': () => ({tools: list.map(t => ({name: t.name, title: t.title, description: t.description, inputSchema: t.inputSchema,
      annotations: {title: t.title, readOnlyHint: !!t.readOnly, destructiveHint: !!t.destructive, openWorldHint: false}})), cache: 300000}),
    'tools/call': async p => {
      const t = byName.get(p.name);
      if (!t) throw new RpcError(-32602, `Unknown tool: ${p.name}`);
      try {
        const args = p.arguments == null ? {} : p.arguments;
        if (!isObj(args)) fail('The arguments must be an object.');
        const r = await t.run(args);
        return {content: [r && r.image ? {type: 'image', data: r.image.data, mimeType: r.image.mimeType} : {type: 'text', text: text(r)}], isError: false};
      } catch (e) {
        if (!(e instanceof ToolError)) console.error(e);
        return {content: [{type: 'text', text: e instanceof ToolError ? e.message : `That did not work: ${e.message || e}`}], isError: true};
      }
    },
    'prompts/list': () => ({prompts: PROMPTS.map(({task, ...p}) => p), cache: 300000}),
    'prompts/get': p => {
      const pr = PROMPTS.find(x => x.name === p.name);
      if (!pr) throw new RpcError(-32602, `Unknown prompt: ${p.name}`);
      const scope = isObj(p.arguments) && typeof p.arguments.scope === 'string' && p.arguments.scope.trim() ? ` Scope: ${p.arguments.scope.trim().slice(0, 500)}.` : '';
      return {description: pr.description, messages: [{role: 'user', content: {type: 'text', text: `${pr.task}${scope} Follow this guide:\n\n${body}`}}]};
    },
    'resources/list': () => ({resources: [
      {uri: skillUri, name: fm.name, title: 'Skill: architecture documentation', description: fm.description, mimeType: 'text/markdown'},
      {uri: PROJECT_URI, name: 'project', title: 'Open project', description: `The project file (.${EXT}) of the open project as JSON.`, mimeType: 'application/json'}], cache: 300000}),
    'resources/templates/list': () => ({resourceTemplates: [], cache: 300000}),
    'resources/read': (p, modern) => {
      if (p.uri === skillUri) return {contents: [{uri: skillUri, mimeType: 'text/markdown', text: skill}], cache: 300000};
      if (p.uri === PROJECT_URI) return {contents: [{uri: PROJECT_URI, mimeType: 'application/json', text: serialize(M)}], cache: 0};
      throw new RpcError(modern ? -32602 : -32002, `Unknown resource: ${p.uri}`);
    },
    'skills/list': async () => ({skills: [await skillEntry()], cache: 300000}),
    'skills/get': async p => { if (p.uri !== skillUri) throw new RpcError(-32602, `Unknown skill: ${p.uri}`); return {skill: await skillEntry(), cache: 300000}; }
  };

  async function handle(msg, headers = {}) {
    const id = isObj(msg) && (typeof msg.id === 'string' || typeof msg.id === 'number') ? msg.id : null;
    const err = (e, status) => ({status: status || e.status || 200, body: {jsonrpc: '2.0', id, error: lean({code: e.code, message: e.message, data: e.data})}});
    if (!isObj(msg) || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return err(new RpcError(-32600, 'Not a valid JSON-RPC message.'), 400);
    if (id === null) return {status: 202, body: null};   // notification, no response
    const params = isObj(msg.params) ? msg.params : {}, meta = isObj(params._meta) ? params._meta : {}, asked = meta[NS + 'protocolVersion'];
    const modern = typeof asked === 'string';
    try {
      if (modern) {
        if (!MODERN.includes(asked)) throw new RpcError(-32022, 'Unsupported protocol version', {supported: [...MODERN, ...LEGACY], requested: asked}, 400);
        const named = params.name !== undefined ? params.name : params.uri;
        if (headers.version && headers.version !== asked) throw new RpcError(-32020, `Header mismatch: MCP-Protocol-Version '${headers.version}' does not match body value '${asked}'`, undefined, 400);
        if (headers.method && headers.method !== msg.method) throw new RpcError(-32020, `Header mismatch: Mcp-Method '${headers.method}' does not match body value '${msg.method}'`, undefined, 400);
        if (headers.name && typeof named === 'string' && !headers.name.startsWith('=?') && headers.name !== named) throw new RpcError(-32020, `Header mismatch: Mcp-Name header value '${headers.name}' does not match body value '${named}'`, undefined, 400);
      }
      const fn = Object.hasOwn(METHODS, msg.method) && (modern ? msg.method !== 'initialize' && msg.method !== 'ping' : msg.method !== 'server/discover') ? METHODS[msg.method] : null;
      if (!fn) throw new RpcError(-32601, `Unknown method: ${msg.method}`, undefined, modern ? 404 : 200);
      const {cache, ...result} = await fn(params, modern);
      // The new version requires resultType on every result and caching information on lists.
      const body = modern ? {resultType: 'complete', ...result, ...(cache === undefined ? {} : {ttlMs: cache, cacheScope: 'private'}), _meta: {[NS + 'serverInfo']: serverInfo}} : result;
      return {status: 200, body: {jsonrpc: '2.0', id, result: body}};
    } catch (e) {
      if (e instanceof RpcError) return err(e);
      console.error(e);
      return err(new RpcError(-32603, 'Internal error.'));
    }
  }
  return {handle, tools: list};
}
