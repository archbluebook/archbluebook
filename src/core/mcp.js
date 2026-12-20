// MCP-Schnittstelle: was ein KI-Agent über das Model Context Protocol mit dem offenen Projekt tun kann.
// Hier stehen die Werkzeuge und die Antworten auf JSON-RPC-Nachrichten. Den Transport (HTTP, Zugangsschlüssel) stellt die
// Desktop-Hülle in electron/main.cjs. Läuft ohne DOM: Was ein Fenster braucht (Bild, Speichern, Rückfrage), kommt als host herein.
// Das Modell ändern auch die Werkzeuge nur über actions.js, je Aufruf als ein Rückgängig-Schritt.
import { M, R, D, nd, fwBy, cn, segName, connStatus, fwsOf } from './state.js';
import * as act from './actions.js';
import { TYPES, PROV, ROLES, CRIT, W, H, FW_LBL } from './catalog.js';
import { emptyProject, serialize, EXT } from './project.js';
import { rulesCsv, docsMarkdown, interfacesMarkdown, archimateXml } from './exporters.js';
import { IFC_SECTIONS, IFC_STATE, interfaceOf } from './interfaces.js';
import { BRAND } from './brand.js';

// Zwei Fassungen des Protokolls: die neue ohne Handshake (nötig für mitgelieferte Skills) und die ältere mit initialize.
export const MODERN = ['2026-07-28'];
export const LEGACY = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const NS = 'io.modelcontextprotocol/';
const SKILLS_EXT = NS + 'skills';
const PROJECT_URI = `${BRAND.id}://project`;

class ToolError extends Error {}
class RpcError extends Error { constructor(code, message, data, status = 200) { super(message); this.code = code; this.data = data; this.status = status; } }
const fail = m => { throw new ToolError(m); };

/* ---------- Eingaben prüfen ---------- */
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
const has = (o, k) => o[k] !== undefined && o[k] !== null;
function str(o, k, {req = false, max = 200, def} = {}) {
  if (!has(o, k)) { if (req) fail(`„${k}“ fehlt.`); return def; }
  if (typeof o[k] !== 'string' && typeof o[k] !== 'number') fail(`„${k}“ muss Text sein.`);
  const s = String(o[k]).trim();
  if (req && !s) fail(`„${k}“ darf nicht leer sein.`);
  if (s.length > max) fail(`„${k}“ ist länger als ${max} Zeichen.`);
  return s;
}
function num(o, k, {min = -100000, max = 100000} = {}) {
  if (!has(o, k)) return undefined;
  const v = typeof o[k] === 'number' ? o[k] : NaN;
  if (!Number.isFinite(v) || v < min || v > max) fail(`„${k}“ muss eine Zahl zwischen ${min} und ${max} sein.`);
  return v;
}
function pick(o, k, allowed, def) {
  if (!has(o, k)) { if (def === undefined) fail(`„${k}“ fehlt. Möglich: ${allowed.join(', ')}.`); return def; }
  if (!allowed.includes(o[k])) fail(`„${k}“ kennt nur: ${allowed.join(', ')}.`);
  return o[k];
}
function items(args, k, max = 200) {
  const l = args[k];
  if (!Array.isArray(l) || !l.length) fail(`„${k}“ muss eine Liste mit mindestens einem Eintrag sein.`);
  if (l.length > max) fail(`„${k}“ nimmt höchstens ${max} Einträge je Aufruf.`);
  if (!l.every(isObj)) fail(`Jeder Eintrag in „${k}“ muss ein Objekt sein.`);
  return l;
}
function only(o, allowed, what) {
  const bad = Object.keys(o).filter(k => !allowed.includes(k));
  if (bad.length) fail(`${what}: unbekanntes Feld „${bad[0]}“. Möglich: ${allowed.join(', ')}.`);
}
function pos(o) {
  const x = num(o, 'x'), y = num(o, 'y');
  if ((x === undefined) !== (y === undefined)) fail('„x“ und „y“ gehören zusammen.');
  return x === undefined ? null : [x, y];
}
function strings(v, k, max = 60) {
  if (!Array.isArray(v) || v.length > max || !v.every(s => typeof s === 'string' && s.length <= 4000)) fail(`„${k}“ muss eine Liste von Texten sein.`);
  return v.map(s => s.trim()).filter(Boolean);
}
function pairs(v, k) {
  if (!Array.isArray(v) || v.length > 200) fail(`„${k}“ muss eine Liste sein.`);
  return v.map(e => {
    const p = typeof e === 'string' ? [e, ''] : e;
    if (!Array.isArray(p) || !p.length || p.length > 2 || !p.every(s => typeof s === 'string' && s.length <= 300)) fail(`„${k}“: jeder Eintrag ist ein Text oder ein Paar aus zwei Texten.`);
    return [p[0].trim(), (p[1] || '').trim()];
  }).filter(p => p[0]);
}
// leere Angaben weglassen, damit die Antwort kurz bleibt
const lean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length)));

/* ---------- Nachschlagen: Kennung oder eindeutiger Name ---------- */
function find(list, ref, key, what) {
  if (typeof ref !== 'string' || !ref) fail(`${what}: Kennung oder Name fehlt.`);
  const byId = list.find(o => o.id === ref);
  if (byId) return byId;
  const named = list.filter(o => o[key] === ref);
  if (named.length === 1) return named[0];
  return fail(named.length ? `${what} „${ref}“ gibt es mehrfach. Bitte die Kennung aus get_model nehmen.` : `${what} „${ref}“ gibt es nicht. Kennungen stehen in get_model.`);
}
const areaOf = ref => find(M.areas, ref, 'label', 'Die Fläche');
const nodeOf = ref => find(M.nodes, ref, 'name', 'Die Komponente');
const fwOf = ref => find(M.fws, ref, 'name', 'Die Firewall');
const connOf = ref => find(M.conns, ref, 'id', 'Die Verbindung');
// Zone, Teilnetz oder Verteilerknoten als Segmentkennung
function segOf(ref) {
  const named = M.areas.filter(o => o.label === ref), a = M.areas.find(o => o.id === ref) || (named.length === 1 ? named[0] : null);
  if (a) return a.seg || fail(`„${a.label}“ ist eine Gruppe, ein Cluster oder ein Namespace. Übergänge gibt es nur zwischen Zonen, Teilnetzen und Verteilerknoten.`);
  return find([...M.junctions, ...M.segments], ref, 'name', 'Die Zone').id;
}
const segArea = seg => M.areas.find(a => a.seg === seg);
const zoneId = seg => (seg ? (segArea(seg) || {id: seg}).id : undefined);

/* ---------- Anordnen ---------- */
const snap5 = v => Math.ceil(v / 5) * 5;
const overlap = (a, b, m = 0) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;
const holds = (o, i) => i.x >= o.x && i.y >= o.y && i.x + i.w <= o.x + o.w && i.y + i.h <= o.y + o.h;
const nodeBox = n => ({x: n.x - W / 2, y: n.y - H / 2, w: W, h: H});
const fwBox = f => ({x: f.x - 24, y: f.y - 24, w: 48, h: 48});
const bySize = (p, q) => p.w * p.h - q.w * q.h;
const parentOf = a => M.areas.filter(o => o !== a && holds(o, a)).sort(bySize)[0];
const childrenOf = a => M.areas.filter(o => o !== a && holds(a, o));
const homeOf = n => M.areas.filter(a => n.x >= a.x && n.x <= a.x + a.w && n.y >= a.y && n.y <= a.y + a.h).sort(bySize)[0];
// Flächen beginnen knapp und wachsen mit ihrem Inhalt
const SIZE = {zone: [240, 160], subzone: [220, 140], group: [240, 160], cluster: [220, 140], ns: [190, 100]};
const HEAD = {zone: 58, subzone: 40, group: 40, cluster: 40, ns: 28}, PAD = 14, GAP = 120;

// freie Stelle für eine Zone: zeilenweise von links oben, mit Abstand für die Firewall dazwischen
function zoneSpot(w, h) {
  for (let y = 60; ; y += 20) for (let x = 40; x === 40 || x + w <= 1700; x += 20) {
    const box = {x, y, w, h};
    if (!M.areas.some(a => overlap(a, box, GAP)) && !M.nodes.some(n => overlap(nodeBox(n), box, 40)) && !M.fws.some(f => overlap(fwBox(f), box, 40))) return box;
  }
}
// Eine Fläche vergrößern. Die Flächen, in denen sie liegt, wachsen mit, und Nachbarn einer Zone rücken weiter.
function grow(a, w, h) {
  const up = parentOf(a), right = a.x + a.w, bottom = a.y + a.h;
  // Vor dem Wachsen merken, was auf der obersten Ebene neben a liegt: andere Flächen und was lose dazwischen steht
  const tops = up ? [] : M.areas.filter(o => !parentOf(o)), inTop = p => tops.some(o => p.x >= o.x - 2 && p.y >= o.y - 2 && p.x <= o.x + o.w + 2 && p.y <= o.y + o.h + 2);
  const beside = up ? [] : [...tops.filter(o => o !== a).map(o => ['area', o]), ...M.fws.filter(f => !inTop(f)).map(f => ['fw', f]), ...M.nodes.filter(n => !inTop(n)).map(n => ['node', n])].map(([k, o]) => [k, o.id, o.x, o.y]);
  if (w > a.w) act.setField('area', a.id, 'w', snap5(w));
  if (h > a.h) act.setField('area', a.id, 'h', snap5(h));
  if (up) { if (!holds(up, a)) grow(up, Math.max(up.w, a.x + a.w + PAD - up.x), Math.max(up.h, a.y + a.h + PAD - up.y)); return; }
  // Was rechts von der alten Kante lag, rückt nach rechts, was darunter lag, nach unten. So schiebt sich nichts übereinander.
  const dx = a.x + a.w - right, dy = a.y + a.h - bottom;
  for (const [kind, id, x, y] of beside) { const mx = x >= right ? dx : 0, my = y >= bottom ? dy : 0; if (mx || my) act.moveItem(kind, id, x + mx, y + my); }
}
// freie Stelle für eine Fläche in einer anderen. m: Abstand zu den Flächen daneben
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
  return fail(`In „${p.label}“ ist kein Platz. Bitte „x“ und „y“ angeben.`);
}
// freie Stelle für eine Komponente in einer Fläche: im Raster, nicht in einer Fläche darin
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
  return fail(`In „${a.label}“ ist kein Platz. Bitte „x“ und „y“ angeben.`);
}
// Stelle für eine Firewall auf dem Rand einer Fläche i, die in o liegt: auf einer Seitenkante, damit der Titel frei bleibt.
// Zuerst die Seite mit mehr Platz bis zum Rand von o, darauf die Höhe nächst der Mitte, auf der nichts im Weg liegt.
function edgeSpot(o, i) {
  const roomy = o.x + o.w - (i.x + i.w) >= i.x - o.x, sides = roomy ? [i.x + i.w, i.x] : [i.x, i.x + i.w];
  const lo = i.y + Math.min(HEAD[i.kind] + 24, i.h / 2), hi = Math.max(lo, i.y + i.h - 24), mid = Math.min(hi, Math.max(lo, i.y + i.h / 2));
  const others = M.areas.filter(c => c !== i && !holds(c, i));
  const free = (x, y) => { const box = fwBox({x, y}); return holds(o, box) && !M.nodes.some(n => overlap(nodeBox(n), box, 4)) && !M.fws.some(f => Math.abs(f.x - x) < 60 && Math.abs(f.y - y) < 60) && !others.some(c => overlap(c, box)); };
  for (const x of sides) for (let d = 0; mid + d <= hi || mid - d >= lo; d += 10) for (const y of d ? [mid + d, mid - d] : [mid]) if (y >= lo && y <= hi && free(x, y)) return [x, y];
  return [sides[0], mid];
}
// Stelle für eine Firewall zwischen zwei Segmenten: in der Lücke zwischen den Flächen, bei einem Teilnetz auf dessen Seitenkante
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

/* ---------- Lesen ---------- */
function issues() {
  const out = [], q = s => `„${s}“`;
  M.areas.forEach((a, i) => M.areas.slice(i + 1).forEach(b => { if (overlap(a, b) && !holds(a, b) && !holds(b, a)) out.push(`Die Flächen ${q(a.label)} und ${q(b.label)} überlappen sich. Eine davon mit update verschieben oder verkleinern.`); }));
  M.nodes.forEach((a, i) => M.nodes.slice(i + 1).forEach(b => { if (overlap(nodeBox(a), nodeBox(b))) out.push(`${q(a.name)} und ${q(b.name)} liegen übereinander.`); }));
  for (const n of M.nodes) if (!homeOf(n)) out.push(n.seg ? `${q(n.name)} liegt außerhalb aller Flächen und zählt zur nächsten Zone ${q(segName(n.seg))}. Mit update und „in“ in eine Fläche setzen.` : `${q(n.name)} liegt in keiner Zone.`);
  for (const f of M.fws) if (!M.transitions.some(t => t.hops.includes(f.id))) out.push(`Die Firewall ${q(f.name)} steht in keinem Übergang.`);
  for (const c of M.conns) {
    if (!(R.get(c.id) || {}).nopath) continue;
    const a = nd(c.from), b = nd(c.to);
    out.push(`${a.name} → ${b.name}: Zwischen ${q(segName(a.seg))} und ${q(segName(b.seg))} gibt es keinen Übergang. Eine Firewall mit „between“ anlegen.`);
  }
  return out.length > 40 ? [...out.slice(0, 40), `… und ${out.length - 40} weitere.`] : out;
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

// Ausgabe mit einem Eintrag je Zeile: für Menschen und Modelle gut lesbar, ohne viel Leerraum
function text(o) {
  if (typeof o === 'string') return o;
  const j = v => JSON.stringify(v);
  return '{\n' + Object.entries(o).filter(([, v]) => v !== undefined).map(([k, v]) => (Array.isArray(v) && v.length
    ? ` ${j(k)}: [\n${v.map(x => '  ' + j(x)).join(',\n')}\n ]` : ` ${j(k)}: ${j(v)}`)).join(',\n') + '\n}';
}

/* ---------- Felder setzen ---------- */
function setNode(n, o) {
  const set = (p, v) => act.setField('node', n.id, p, v);
  if (has(o, 'name')) set('name', str(o, 'name', {req: true, max: 80}));
  if (has(o, 'type')) set('type', pick(o, 'type', Object.keys(TYPES)));
  if (has(o, 'tech')) set('tech', str(o, 'tech', {max: 80}));
  if (has(o, 'external')) { if (typeof o.external !== 'boolean') fail('„external“ ist true oder false.'); set('ext', o.external); }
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
  if (has(o, 'labelPos')) set('lblpos', pick(o, 'labelPos', Object.keys(FW_LBL)));
}
const CONN_STATUS = ['ok', 'pending', 'missing', 'expired'];
// Schnittstellenvertrag: dieselben Felder wie im Formular der App, dazu Stand und „gültig seit“
const IFC_FIELDS = IFC_SECTIONS.flatMap(s => s.fields);
const IFC_KEYS = ['state', 'since', ...IFC_FIELDS.map(f => f[0])];
function setContract(c, v) {
  if (v === null) { act.removeContract(c.id); return; }
  if (!isObj(v)) fail('„contract“ ist ein Objekt mit den Feldern des Vertrags, oder null, um ihn zu entfernen.');
  if (!interfaceOf(M, c.id)) fail(`${nd(c.from).name} → ${nd(c.to).name} ist keine Schnittstelle. Ein Vertrag gehört an eine Verbindung zwischen dem eigenen System und einem Nachbarsystem: zuerst genau eine der beiden Komponenten mit „external“ kennzeichnen.`);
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
    if (!isObj(o.per)) fail('„per“ muss ein Objekt sein: {Firewall: {status, ticket}}.');
    for (const [ref, v] of Object.entries(o.per)) {
      const f = fwOf(ref);
      if (v === null) { set(`per.${f.id}.status`, ''); set(`per.${f.id}.ticket`, ''); continue; }
      if (!isObj(v)) fail('„per“: je Firewall ein Objekt mit status und ticket, oder null für „wie die Verbindung“.');
      if (has(v, 'status')) set(`per.${f.id}.status`, pick(v, 'status', CONN_STATUS));
      if ('ticket' in v) set(`per.${f.id}.ticket`, has(v, 'ticket') ? str(v, 'ticket', {max: 60}) : '-');
    }
  }
  if ('contract' in o && o.contract !== undefined) setContract(c, o.contract);
}
// Rolle einer Fläche: passt zu genau einer Art, leer nimmt sie weg
function roleFor(o, kind) {
  const fit = Object.keys(ROLES).filter(k => ROLES[k].kind === kind);
  if (!has(o, 'role') || o.role === '') return '';
  if (!fit.length) fail(`„role“ gibt es bei „${kind}“ nicht.`);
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

/* ---------- Werkzeuge: anlegen ---------- */
function addAreas(args) {
  const created = [];
  for (const o of items(args, 'areas')) {
    only(o, F.area, 'areas');
    const kind = pick(o, 'kind', ['zone', 'subzone', 'group', 'cluster', 'ns', 'junction'], 'zone'), label = str(o, 'label', {req: true, max: 80});
    if (kind === 'junction') { created.push({id: act.addJunction(label), kind, label}); continue; }
    if (M.areas.some(a => a.label === label)) fail(`Eine Fläche „${label}“ gibt es schon.`);
    const host = has(o, 'in') ? areaOf(o.in) : null, p = pos(o);
    if (kind === 'zone' && host && host.kind !== 'group') fail(`„${label}“: Eine Zone liegt höchstens in einer Gruppe, nicht in „${host.label}“. Für ein Netz in einer Zone „subzone“ nehmen.`);
    const role = roleFor(o, kind), mark = role ? ROLES[role].short.length * 7 + 16 : 0;
    // ohne Angabe so breit, dass Marke und Titel hineinpassen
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
    if (!p && !host) fail(`„${name}“: „in“ (Fläche) oder „x“ und „y“ angeben.`);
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
      if (!Array.isArray(o.between) || o.between.length !== 2) fail(`„${name}“: „between“ nennt genau zwei Zonen.`);
      pair = o.between.map(segOf);
      if (pair[0] === pair[1]) fail(`„${name}“: „between“ braucht zwei verschiedene Zonen.`);
    }
    if (!pair && !p) fail(`„${name}“: „between“ (zwei Zonen) oder „x“ und „y“ angeben.`);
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
    if (a === b) fail(`„${a.name}“: Eine Verbindung braucht zwei verschiedene Komponenten.`);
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

/* ---------- Werkzeuge: ändern, löschen ---------- */
const KINDS = ['project', 'area', 'node', 'firewall', 'connection', 'scenario', 'ticket'];
function update(args) {
  const changed = [];
  for (const it of items(args, 'items')) {
    const kind = pick(it, 'kind', KINDS), o = it.set;
    if (!isObj(o) || !Object.keys(o).length) fail('„set“ fehlt: ein Objekt mit den Feldern, die sich ändern.');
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
      setConn(connOf(it.id), o);
    } else if (kind === 'scenario') {
      const s = find(M.scenarios, it.id, 'label', 'Das Szenario');
      only(o, ['label', 'connections'], 'scenario');
      if (has(o, 'label')) act.setField('scen', s.id, 'label', str(o, 'label', {req: true, max: 80}));
      if (has(o, 'connections')) { if (!Array.isArray(o.connections)) fail('„connections“ muss eine Liste sein.'); act.setField('scen', s.id, 'conns', [...new Set(o.connections.map(r => connOf(r).id))]); }
    } else {
      if (!M.tickets[it.id]) fail(`Das Ticket „${it.id}“ gibt es nicht.`);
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
    else if (kind === 'transition') act.removeTransition(find(M.transitions, it.id, 'id', 'Der Übergang').id);
    else if (kind === 'scenario') act.removeScenario(find(M.scenarios, it.id, 'label', 'Das Szenario').id);
    else if (M.tickets[it.id]) act.removeTicket(it.id);
    else fail(`Das Ticket „${it.id}“ gibt es nicht.`);
    removed.push(`${kind} ${it.id}`);
  }
  return {removed};
}

// Hinweise der Oberfläche sammeln. Was nur die Bedienung mit der Maus erklärt, bleibt weg.
const tidy = notes => notes.map(n => n.replace(/ ?(Am blauen Punkt|An den Ecken|Im Inspektor)[^.]*\./g, '').trim()).filter(n => n && !/^[^.]* angelegt\.$/.test(n)).slice(0, 30);
const change = fn => args => { const {result, notes} = act.batch(() => fn(args)); return lean({...result, notes: tidy(notes), issues: issues()}); };

/* ---------- Werkzeugliste ---------- */
const S = { str: {type: 'string'}, num: {type: 'number'}, bool: {type: 'boolean'}, list: (item, extra = {}) => ({type: 'array', items: item, ...extra}),
  obj: (properties, required = [], extra = {}) => ({type: 'object', properties, required, ...extra}), of: (values, description) => ({type: 'string', enum: values, ...(description ? {description} : {})}),
  d: (type, description) => ({...type, description}) };
const XY = {x: S.d(S.num, 'Wahlweise feste Lage. Ohne x und y sucht ArchBluebook eine freie Stelle.'), y: S.num};
const VIEW = S.of(['canvas', 'context', 'deployment', '3d']);
const STATUS = S.of(CONN_STATUS, 'ok = umgesetzt, pending = beantragt, missing = Ticket fehlt, expired = abgelaufen');
const CONN_FIELDS = {proto: S.d(S.str, 'z. B. HTTPS, gRPC, PostgreSQL. Vorgabe HTTPS.'), port: S.d(S.str, 'Port des Ziels, mehrere mit Komma. Vorgabe 443.'), transport: S.d(S.str, 'tcp (Vorgabe) oder udp'),
  purpose: S.d(S.str, 'kurzer Zweck, z. B. „Bestellungen schreiben“'), status: STATUS, ticket: S.d({type: ['string', 'null']}, 'Ticketnummer der Freigabe, nur wenn belegt'), valid: S.d(S.str, 'Befristung, z. B. „bis 31.12.2027“'),
  per: S.d({type: 'object'}, 'Abweichender Stand je Firewall: {Firewall: {status, ticket}}, null hebt die Abweichung auf'),
  contract: S.d({type: ['object', 'null']}, `Schnittstellenvertrag. Nur an einer Schnittstelle, also einer Verbindung zwischen dem eigenen System und einem Nachbarsystem (external). Nur die genannten Felder ändern sich, ein leerer Text leert ein Feld, null entfernt den ganzen Vertrag. state: ${Object.entries(IFC_STATE).map(([k, l]) => `${k} = ${l}`).join(', ')} (Vorgabe draft). since = gültig seit. ${IFC_FIELDS.map(([k, l, , kind]) => `${k} = ${l}${kind === 'pairs' ? ' (Paare)' : ''}`).join(', ')}. users sind Paare [Benutzer, Berechtigung], links Paare [Titel, Ziel].`)};
const NODE_FIELDS = {type: S.of(Object.keys(TYPES), Object.entries(TYPES).map(([k, t]) => `${k} = ${t.label}`).join(', ')), name: S.d(S.str, 'höchstens etwa 17 Zeichen, sonst kürzt die Karte'), tech: S.d(S.str, 'Technik, höchstens etwa 22 Zeichen, z. B. „Spring Boot · EKS“'),
  external: S.d(S.bool, 'true = Nachbarsystem, gehört nicht zum eigenen System. Jede Verbindung zwischen dem System und einem Nachbarsystem ist eine Schnittstelle. Vorgabe je Typ: Akteure, externe Systeme und SaaS-Dienste sind Nachbarsysteme.'),
  owner: S.d(S.str, 'verantwortliches Team, nur wenn bekannt'), crit: S.of(CRIT, 'Kritikalität, Vorgabe mittel'), desc: S.d(S.str, 'ein bis drei Sätze: wozu es die Komponente gibt'), group: S.d(S.str, 'Name der Objektgruppe im Regelwerk, sonst aus Zone und Name gebildet'),
  addresses: S.d(S.list({}), 'Adressen der Objektgruppe: Texte oder Paare [Adresse, Bezeichnung]'), more: S.d(S.list(S.str), 'weitere Absätze der Komponentenseite'), adr: S.d(S.list(S.str), 'Architekturentscheidungen, je ein Satz'), links: S.d(S.list({}), 'Paare [Titel, Ziel], z. B. ["Repository", "…"]')};
const FW_FIELDS = {name: S.str, vendor: S.d(S.str, 'Hersteller oder Produkt'), kind: S.d(S.str, 'z. B. Firewall, Security Group, Network Policy'), mgmt: S.d(S.str, 'womit sie verwaltet wird'), a: S.d(S.str, 'Beschriftung der einen Seite, sonst der Zonenname'), b: S.str,
  shape: S.of(['x', 'y', 'hub'], 'Form in der 3D-Ansicht'), labelPos: S.of(Object.keys(FW_LBL), 'Lage der Beschriftung im Canvas')};
const AREA_FIELDS = {label: S.d(S.str, 'kurzer Name, z. B. „AWS Produktion“'), role: S.of(['', ...Object.keys(ROLES)], `wie die Fläche beim Anbieter heißt, erscheint als Marke im Kopf, leer nimmt sie weg. ${['subzone', 'group', 'cluster'].map(k => `${k}: ${Object.keys(ROLES).filter(r => ROLES[r].kind === k).map(r => `${r} = ${ROLES[r].label}`).join(', ')}`).join('. ')}`), sub: S.d(S.str, 'Unterzeile: Region, Netzname, CIDR'), prov: S.of(Object.keys(PROV), 'Anbieter, bestimmt Farbe und Kürzel. Nur bei zone und subzone.'), inline: S.d(S.bool, 'Unterzeile neben dem Titel statt darunter'),
  w: S.d(S.num, 'Breite. Flächen wachsen mit, wenn Komponenten ohne x, y hineinkommen.'), h: S.num};
const REF = S.d(S.str, 'Kennung oder eindeutiger Name');
const EXPORTS = ['markdown', 'interfaces', 'csv', 'archimate', 'svg', 'project'];
const NO_IMAGE = 'Diese Ansicht hat kein Bild. Das Kontextdiagramm gibt es erst mit der ersten Schnittstelle.';

function tools(host) {
  const need = (fn, what) => fn || (() => fail(`${what} geht nur in der Desktop-App mit offenem Fenster.`));
  return [
    {name: 'guide', title: 'Anleitung', readOnly: true, description: 'Zuerst lesen: Vorgehen und Regeln, um mit ArchBluebook eine Architekturdokumentation zu erstellen oder zu aktualisieren.',
      inputSchema: S.obj({}), run: () => host.guide},
    {name: 'get_model', title: 'Modell lesen', readOnly: true, description: 'Das offene Projekt: Flächen, Komponenten, Firewalls, Übergänge, Verbindungen mit abgeleitetem Freigabestatus, Szenarien, Tickets und unter „issues“, was noch nicht stimmt. Eine Verbindung mit „interface“ (in = eingehend, out = ausgehend) ist eine Schnittstelle zu einem Nachbarsystem, „contract“ ist ihr Vertrag.',
      inputSchema: S.obj({}), run: () => model()},
    {name: 'add_areas', title: 'Flächen anlegen', description: 'Legt Zonen, Teilnetze, Gruppen, Cluster, Namespaces und Verteilerknoten an. Von außen nach innen: erst die umschließende Fläche, danach mit „in“ die Flächen darin. x, y ist die linke obere Ecke.',
      inputSchema: S.obj({areas: S.list(S.obj({kind: S.of(['zone', 'subzone', 'group', 'cluster', 'ns', 'junction'], 'zone = Netz mit eigener Grenze (Vorgabe), subzone = Teilnetz in einer Zone, group = ordnende Fläche des Anbieters wie Subscription, Account, Region oder Resource Group, cluster und ns gliedern ebenfalls nur die Zeichnung, junction = Verteilerknoten ohne Fläche wie ein Transit-Hub'),
        ...AREA_FIELDS, in: S.d(S.str, 'Fläche, in der diese liegt (Kennung oder Name). Eine zone liegt höchstens in einer group.'), ...XY}, ['label']), {minItems: 1})}, ['areas']), run: change(addAreas)},
    {name: 'add_nodes', title: 'Komponenten anlegen', description: 'Legt Komponenten an. „in“ nennt die Fläche, die Zone ergibt sich aus der Lage. x, y ist die Mitte der Karte (156 × 44).',
      inputSchema: S.obj({nodes: S.list(S.obj({...NODE_FIELDS, in: S.d(S.str, 'Fläche (Kennung oder Name): Zone, Teilnetz, Gruppe, Cluster oder Namespace'), ...XY}, ['name']), {minItems: 1})}, ['nodes']), run: change(addNodes)},
    {name: 'add_firewalls', title: 'Firewalls anlegen', description: 'Legt Firewalls, Security Groups oder Network Policies an. „between“ nennt die zwei Zonen, zwischen denen sie steht: Der Übergang entsteht mit, Verbindungen zwischen den Zonen laufen hindurch und bekommen dort eine Regel. Gibt es den Übergang schon, kommt die Firewall in Reihe dazu.',
      inputSchema: S.obj({firewalls: S.list(S.obj({...FW_FIELDS, between: S.d(S.list(S.str, {minItems: 2, maxItems: 2}), 'zwei Zonen, Teilnetze oder Verteilerknoten (Kennung oder Name)'), ...XY}, ['name']), {minItems: 1})}, ['firewalls']), run: change(addFirewalls)},
    {name: 'add_connections', title: 'Verbindungen anlegen', description: 'Legt gerichtete Verbindungen vom Aufrufer zum Ziel an. Je Richtung gibt es zwischen zwei Komponenten eine Verbindung. Die Antwort nennt die Firewalls auf dem Weg und den Freigabestatus.',
      inputSchema: S.obj({connections: S.list(S.obj({from: REF, to: REF, ...CONN_FIELDS}, ['from', 'to']), {minItems: 1})}, ['connections']), run: change(addConnections)},
    {name: 'add_scenarios', title: 'Szenarien anlegen', description: 'Fasst Verbindungen zu einem benannten Ablauf zusammen, etwa „Anmeldung“. Im Canvas lässt sich ein Szenario hervorheben.',
      inputSchema: S.obj({scenarios: S.list(S.obj({label: S.str, connections: S.list(S.d(S.str, 'Kennung der Verbindung'))}, ['label']), {minItems: 1})}, ['scenarios']), run: change(addScenarios)},
    {name: 'update', title: 'Ändern', description: 'Ändert Felder, verschiebt oder ändert die Größe. Nur die genannten Felder ändern sich. Eine Fläche zu verschieben nimmt ihren Inhalt mit. kind „project“ ändert die Projektangaben und braucht keine id.',
      inputSchema: S.obj({items: S.list(S.obj({kind: S.of(KINDS), id: REF, set: S.d({type: 'object'}, `Felder je Art. area: ${AREA_SET.join(', ')}. node: ${F.node.join(', ')}. firewall: ${F.fw.filter(k => k !== 'between').join(', ')}. connection: ${F.conn.slice(2).join(', ')}. scenario: label, connections. ticket: title, by, date, state, url. project: ${META.join(', ')}.`)}, ['kind', 'set']), {minItems: 1})}, ['items']), run: change(update)},
    {name: 'remove', title: 'Löschen', destructive: true, description: 'Löscht Elemente. Mit einer Komponente gehen ihre Verbindungen, mit einer Firewall ihre Übergänge. Der Inhalt einer gelöschten Fläche bleibt stehen.',
      inputSchema: S.obj({items: S.list(S.obj({kind: S.of(['area', 'node', 'firewall', 'connection', 'transition', 'scenario', 'ticket']), id: REF}, ['kind', 'id']), {minItems: 1})}, ['items']), run: change(remove)},
    {name: 'undo', title: 'Rückgängig', description: 'Nimmt die letzten Schritte zurück. Jeder ändernde Aufruf ist ein Schritt, ebenso jede Änderung des Menschen in der App.',
      inputSchema: S.obj({steps: S.d({type: 'integer', minimum: 1, maximum: 20}, 'Vorgabe 1')}), run: a => { let n = 0; const want = Math.min(20, Math.max(1, Math.trunc(num(a, 'steps', {min: 1, max: 20}) || 1))); while (n < want && act.undo()) n++; return {undone: n, issues: issues()}; }},
    {name: 'get_image', title: 'Ansicht als Bild', readOnly: true, description: 'Zeigt eine Ansicht als PNG, um die Anordnung zu prüfen. Schaltet die App auf diese Ansicht. context ist das Kontextdiagramm: das System mit seinen Nachbarsystemen und Schnittstellen.',
      inputSchema: S.obj({view: {...VIEW, description: 'Vorgabe canvas'}}), run: async a => ({image: await need(host.image, 'Ein Bild')(pick(a, 'view', VIEW.enum, 'canvas')) || fail(NO_IMAGE)})},
    {name: 'export', title: 'Exportieren', readOnly: true, description: 'Liefert einen Export als Text, um ihn ins Repository zu schreiben: markdown (Dokumentation aller Komponenten, Schnittstellen und Regeln), interfaces (Schnittstellen und ihre Verträge als Markdown), csv (Firewall-Regeln), archimate (Austauschdatei), svg (Bild einer Ansicht), project (die Projektdatei).',
      inputSchema: S.obj({format: S.of(EXPORTS), view: {...VIEW, description: 'nur bei svg, Vorgabe canvas'}}, ['format']),
      run: async a => ({markdown: () => docsMarkdown(M, R, D.rules), interfaces: () => interfacesMarkdown(M), csv: () => rulesCsv(M, D.rules).replace(/^\uFEFF/, ''), archimate: () => archimateXml(M), project: () => serialize(M),
        svg: () => need(host.svg, 'Ein Bild')(pick(a, 'view', VIEW.enum, 'canvas')) || fail(NO_IMAGE)})[pick(a, 'format', EXPORTS)]()},
    {name: 'new_project', title: 'Neues Projekt', destructive: true, description: 'Ersetzt das offene Projekt durch ein leeres. Hat das offene Projekt ungespeicherte Änderungen, fragt die App den Menschen.',
      inputSchema: S.obj({name: S.str, env: S.d(S.str, 'Umgebung, z. B. Produktion')}, ['name']),
      run: async a => {
        const name = str(a, 'name', {req: true, max: 120}), env = str(a, 'env', {max: 80, def: ''});
        if (act.doc.dirty && !(await need(host.guard, 'Die Rückfrage zu ungespeicherten Änderungen')())) fail('Abgebrochen: Der Mensch hat das Verwerfen der ungespeicherten Änderungen abgelehnt.');
        const p = emptyProject(name);
        p.meta.env = env;
        act.loadProject(p);
        return {project: M.meta};
      }},
    {name: 'open_project', title: 'Projekt öffnen', destructive: true, description: `Öffnet eine Projektdatei (.${EXT}) vom Rechner des Menschen. Die App fragt den Menschen, ob sie die Datei öffnen darf.`,
      inputSchema: S.obj({path: S.d(S.str, 'absoluter Pfad')}, ['path']), run: async a => ((await need(host.open, 'Öffnen')(str(a, 'path', {req: true, max: 1000}))) ? model() : fail('Nicht geöffnet: Der Mensch hat abgelehnt.'))},
    {name: 'save_project', title: 'Projekt speichern', description: `Speichert das Projekt. Hat es noch keine Datei, öffnet die App den Speichern-Dialog, und der Mensch bestätigt den Ort. „path“ schlägt dort einen Ort vor, üblich ist docs/architektur.${EXT} im Repository.`,
      inputSchema: S.obj({path: S.d(S.str, 'absoluter Pfad als Vorschlag für den Dialog')}),
      run: async a => { const r = await need(host.save, 'Speichern')(str(a, 'path', {max: 1000})); return r ? {saved: r.path || r.name} : fail('Nicht gespeichert: Der Mensch hat den Dialog abgebrochen.'); }}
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
 * Baut die Schnittstelle.
 * @param {{version: string, skill: string, host?: object}} o skill: Text von skills/architekturdokumentation/SKILL.md.
 *   host: {guard(), save(path), open(path), image(view), svg(view)} aus der Oberfläche
 * @returns {{handle: (msg: object, headers?: object) => Promise<{status: number, body: object|null}>, tools: object[]}}
 */
export function createMcp({version, skill, host = {}}) {
  const {fm, body} = frontmatter(skill), skillUri = `skill://${fm.name}/SKILL.md`;
  const list = tools({...host, guide: body}), byName = new Map(list.map(t => [t.name, t]));
  const serverInfo = {name: BRAND.id, title: BRAND.name, version};
  const capabilities = {tools: {}, prompts: {}, resources: {}};
  const instructions = `${BRAND.name} dokumentiert die Architektur von Systemen über mehrere Netze: Zonen, Komponenten, Firewalls und Verbindungen in einem Modell, daraus Canvas, Deployment View, Firewall-Freigaben und Komponentenseiten. `
    + 'Die Werkzeuge ändern das Projekt, das in der Desktop-App gerade offen ist. Der Mensch sieht jede Änderung sofort. '
    + 'Vor der ersten Änderung „guide“ lesen und mit „get_model“ den Stand holen. Reihenfolge beim Aufbau: add_areas, add_nodes, add_firewalls, add_connections. Danach „issues“ in get_model beheben und mit get_image das Bild prüfen.';
  let entry = null;
  const skillEntry = async () => {
    if (!entry) { const bytes = new TextEncoder().encode(skill); entry = {uri: skillUri, frontmatter: fm, resources: [{uri: skillUri, digest: await sha256(bytes), size: bytes.length}]}; }
    return entry;
  };
  const PROMPTS = [
    {name: 'architektur-erstellen', title: 'Architekturdokumentation neu erstellen', description: `Liest die Codebasis und legt daraus in ${BRAND.name} ein Architekturmodell an.`, task: 'Erstelle für diese Codebasis die Architekturdokumentation in ArchBluebook neu.'},
    {name: 'architektur-aktualisieren', title: 'Architekturdokumentation aktualisieren', description: `Gleicht das Modell in ${BRAND.name} mit der Codebasis ab und ändert nur die Unterschiede.`, task: 'Aktualisiere die Architekturdokumentation in ArchBluebook nach dem Stand dieser Codebasis.'}
  ].map(p => ({...p, arguments: [{name: 'umfang', description: 'Ordner oder Teil des Systems, auf den sich die Aufgabe beschränkt', required: false}]}));

  const METHODS = {
    initialize: p => ({protocolVersion: LEGACY.includes(p.protocolVersion) ? p.protocolVersion : LEGACY[0], capabilities, serverInfo, instructions}),
    ping: () => ({}),
    'server/discover': () => ({supportedVersions: MODERN, capabilities: {...capabilities, extensions: {[SKILLS_EXT]: {}}}, instructions, cache: 3600000}),
    'tools/list': () => ({tools: list.map(t => ({name: t.name, title: t.title, description: t.description, inputSchema: t.inputSchema,
      annotations: {title: t.title, readOnlyHint: !!t.readOnly, destructiveHint: !!t.destructive, openWorldHint: false}})), cache: 300000}),
    'tools/call': async p => {
      const t = byName.get(p.name);
      if (!t) throw new RpcError(-32602, `Unbekanntes Werkzeug: ${p.name}`);
      try {
        const args = p.arguments == null ? {} : p.arguments;
        if (!isObj(args)) fail('Die Argumente müssen ein Objekt sein.');
        const r = await t.run(args);
        return {content: [r && r.image ? {type: 'image', data: r.image.data, mimeType: r.image.mimeType} : {type: 'text', text: text(r)}], isError: false};
      } catch (e) {
        if (!(e instanceof ToolError)) console.error(e);
        return {content: [{type: 'text', text: e instanceof ToolError ? e.message : `Das hat nicht geklappt: ${e.message || e}`}], isError: true};
      }
    },
    'prompts/list': () => ({prompts: PROMPTS.map(({task, ...p}) => p), cache: 300000}),
    'prompts/get': p => {
      const pr = PROMPTS.find(x => x.name === p.name);
      if (!pr) throw new RpcError(-32602, `Unbekannte Vorlage: ${p.name}`);
      const scope = isObj(p.arguments) && typeof p.arguments.umfang === 'string' && p.arguments.umfang.trim() ? ` Umfang: ${p.arguments.umfang.trim().slice(0, 500)}.` : '';
      return {description: pr.description, messages: [{role: 'user', content: {type: 'text', text: `${pr.task}${scope} Halte dich an diese Anleitung:\n\n${body}`}}]};
    },
    'resources/list': () => ({resources: [
      {uri: skillUri, name: fm.name, title: 'Skill: Architekturdokumentation', description: fm.description, mimeType: 'text/markdown'},
      {uri: PROJECT_URI, name: 'project', title: 'Offenes Projekt', description: `Die Projektdatei (.${EXT}) des offenen Projekts als JSON.`, mimeType: 'application/json'}], cache: 300000}),
    'resources/templates/list': () => ({resourceTemplates: [], cache: 300000}),
    'resources/read': (p, modern) => {
      if (p.uri === skillUri) return {contents: [{uri: skillUri, mimeType: 'text/markdown', text: skill}], cache: 300000};
      if (p.uri === PROJECT_URI) return {contents: [{uri: PROJECT_URI, mimeType: 'application/json', text: serialize(M)}], cache: 0};
      throw new RpcError(modern ? -32602 : -32002, `Unbekannte Ressource: ${p.uri}`);
    },
    'skills/list': async () => ({skills: [await skillEntry()], cache: 300000}),
    'skills/get': async p => { if (p.uri !== skillUri) throw new RpcError(-32602, `Unbekannter Skill: ${p.uri}`); return {skill: await skillEntry(), cache: 300000}; }
  };

  async function handle(msg, headers = {}) {
    const id = isObj(msg) && (typeof msg.id === 'string' || typeof msg.id === 'number') ? msg.id : null;
    const err = (e, status) => ({status: status || e.status || 200, body: {jsonrpc: '2.0', id, error: lean({code: e.code, message: e.message, data: e.data})}});
    if (!isObj(msg) || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return err(new RpcError(-32600, 'Keine gültige JSON-RPC-Nachricht.'), 400);
    if (id === null) return {status: 202, body: null};   // Mitteilung ohne Antwort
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
      if (!fn) throw new RpcError(-32601, `Unbekannte Methode: ${msg.method}`, undefined, modern ? 404 : 200);
      const {cache, ...result} = await fn(params, modern);
      // Die neue Fassung verlangt an jedem Ergebnis resultType und an Listen eine Angabe zur Zwischenspeicherung.
      const body = modern ? {resultType: 'complete', ...result, ...(cache === undefined ? {} : {ttlMs: cache, cacheScope: 'private'}), _meta: {[NS + 'serverInfo']: serverInfo}} : result;
      return {status: 200, body: {jsonrpc: '2.0', id, result: body}};
    } catch (e) {
      if (e instanceof RpcError) return err(e);
      console.error(e);
      return err(new RpcError(-32603, 'Interner Fehler.'));
    }
  }
  return {handle, tools: list};
}
