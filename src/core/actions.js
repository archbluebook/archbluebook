// Alle Änderungen am Modell laufen über dieses Modul: anlegen, löschen, Felder setzen, rückgängig, wiederholen.
// Jede abgeschlossene Änderung endet mit commit(). Das legt einen Stand für "Rückgängig" ab und meldet 'change'.
import { M, setM, S, R, D, nd, fwBy, cn, areaBy, segBy, segAt, segName, recompute, emit, fwsOf, inRect } from './state.js';
import { TYPES, PROV, ROLES, FW_LBL } from './catalog.js';
import { nextId, slug, snap, today, setPath } from './util.js';
import { setContractField } from './interfaces.js';

/* ---------- Dokumentzustand und Verlauf ---------- */
// saved: der Stand, der zuletzt geladen oder gespeichert wurde. Daran misst sich, ob es ungespeicherte Änderungen gibt.
export const doc = {dirty: false, path: null, name: null, handle: null, saved: null};
const hist = {undo: [], redo: [], last: '', max: 100};
let held = false;   // ein Stapel läuft: commit() rechnet nur neu, der Rückgängig-Schritt entsteht am Ende
let toastFn = () => {};
export const onToast = fn => { toastFn = fn; };
const toast = msg => toastFn(msg);

export const canUndo = () => hist.undo.length > 0;
export const canRedo = () => hist.redo.length > 0;

/** Schließt eine Änderung ab. */
export function commit(quiet = false) {
  recompute();
  if (held) return;
  const now = JSON.stringify(M);
  if (now === hist.last) { emit(quiet ? 'quiet' : 'change'); return; }
  hist.undo.push(hist.last);
  if (hist.undo.length > hist.max) hist.undo.shift();
  hist.redo.length = 0;
  hist.last = now;
  doc.dirty = now !== doc.saved;
  emit(quiet ? 'quiet' : 'change');
}

function restore(json) {
  setM(JSON.parse(json));
  hist.last = json;
  doc.dirty = json !== doc.saved;
  recompute();
  fixSelection();
  emit('change');
}
export function undo() { if (!hist.undo.length) return false; hist.redo.push(hist.last); restore(hist.undo.pop()); return true; }
export function redo() { if (!hist.redo.length) return false; hist.undo.push(hist.last); restore(hist.redo.pop()); return true; }

/**
 * Führt mehrere Aktionen als einen Rückgängig-Schritt aus. Meldungen werden gesammelt statt angezeigt, die Auswahl bleibt stehen.
 * Wirft fn einen Fehler, bleibt das Modell, wie es war.
 * @returns {{result: any, notes: string[]}}
 */
export function batch(fn) {
  if (held) return {result: fn(), notes: []};
  const notes = [], shown = toastFn, sel = S.sel;
  held = true; toastFn = m => notes.push(m);
  try {
    const result = fn();
    return {result, notes};
  } catch (e) {
    setM(JSON.parse(hist.last));
    throw e;
  } finally {
    held = false; toastFn = shown; S.sel = sel;
    recompute(); fixSelection(); commit();
  }
}

// Auswahl und Merker auf gelöschte Elemente zurücksetzen
function fixSelection() {
  const s = S.sel;
  if (s && !({node: nd, fw: fwBy, conn: cn, area: areaBy}[s.t] || (() => null))(s.id)) S.sel = null;
  if (S.fwSel !== 'all' && !fwBy(S.fwSel)) S.fwSel = 'all';
  if (S.ruleSel && !D.rules.some(r => r.id === S.ruleSel)) S.ruleSel = null;
  if (S.ticketSel && !M.tickets[S.ticketSel]) S.ticketSel = null;
  if (S.docSel && !nd(S.docSel)) S.docSel = null;
  if (S.ifc.sel && !(S.ifc.sel.t === 'conn' ? cn : nd)(S.ifc.sel.id)) { S.ifc.sel = null; S.ifc.edit = false; }
  if (S.iso.pick && !nd(S.iso.pick) && !fwBy(S.iso.pick)) S.iso.pick = null;
  if (S.scen !== 'all' && S.scen !== 'open' && !M.scenarios.some(x => x.id === S.scen)) S.scen = 'all';
}

/** Ersetzt das geladene Projekt. */
export function loadProject(project, file = {}) {
  setM(project);
  Object.assign(S, {sel: null, fitted: false, scen: 'all', fwSel: 'all', fwTab: 'rules', fwFilter: 'all', fwQuery: '', ruleSel: null, ticketSel: null, docSel: null, docEdit: false});
  S.iso.pick = null;
  Object.assign(S.ifc, {sel: null, edit: false});
  hist.undo.length = 0; hist.redo.length = 0;
  recompute();
  hist.last = JSON.stringify(M);
  Object.assign(doc, {dirty: !!file.dirty, path: file.path || null, name: file.name || null, handle: file.handle || null, saved: file.dirty ? file.saved || null : hist.last});
  emit('load');
}
export function markSaved(file = {}) {
  doc.dirty = false; doc.saved = hist.last;
  if (file.path !== undefined) doc.path = file.path;
  if (file.name !== undefined) doc.name = file.name;
  if (file.handle !== undefined) doc.handle = file.handle;
  emit('saved');
}

/* ---------- Freigaben erhalten, wenn sich Wege ändern ---------- */
// Stand je Verbindung und Firewall vor einer Änderung an Lage oder Topologie
function clearancesBefore() {
  const m = new Map();
  for (const r of D.rules) if (r.conn) { if (!m.has(r.conn)) m.set(r.conn, {}); m.get(r.conn)[r.fw] = {status: r.status, ticket: r.ticket}; }
  return m;
}
// Danach: Firewalls, die weiter auf dem Weg liegen, behalten ihre Freigabe. Neue Firewalls brauchen eine.
function keepClearances(before) {
  recompute();
  let changed = 0;
  for (const c of M.conns) {
    const now = fwsOf(c), old = before.get(c.id) || {};
    if ([...now].sort().join() === Object.keys(old).sort().join()) continue;
    if (!now.length) { delete c.per; continue; }
    changed++;
    const per = {};
    for (const f of now) per[f] = old[f] ? {status: old[f].status, ticket: old[f].ticket} : {status: 'missing', ticket: null};
    const v = Object.values(per);
    if (v.every(x => x.status === v[0].status && x.ticket === v[0].ticket)) { c.status = v[0].status; c.ticket = v[0].ticket; delete c.per; }
    else { c.status = 'missing'; c.ticket = null; c.per = per; }
  }
  if (changed) recompute();
  return changed;
}
// Bausteine ihrem Segment zuordnen. Die Zone ergibt sich aus der Lage.
function resegment() {
  let moved = 0;
  for (const n of M.nodes) { const s = segAt(n.x, n.y); if (s !== n.seg) { n.seg = s; moved++; } }
  return moved;
}
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/* ---------- Anlegen ---------- */
function uniqueName(base, list, key = 'name') {
  if (!list.some(o => o[key] === base)) return base;
  let i = 2;
  while (list.some(o => o[key] === `${base} ${i}`)) i++;
  return `${base} ${i}`;
}

/** Legt einen Baustein an. it = [Typ, Name, Technologie] */
export function addNode(it, x, y) {
  const seg = segAt(x, y), id = nextId('n', M.nodes), name = uniqueName(it[1], M.nodes);
  M.nodes.push({id, name, tech: it[2] || TYPES[it[0]].label, type: it[0], ext: TYPES[it[0]].cat === 'ext', seg, x: snap(x), y: snap(y), owner: '', crit: 'mittel', desc: '',
    grp: {name: `G_${slug(seg ? segName(seg) : 'net').toUpperCase()}_${slug(name).toUpperCase()}`, m: []}, doc: {more: [], adr: [], links: []}});
  S.sel = {t: 'node', id};
  commit();
  toast(seg ? `${name} in ${segName(seg)} angelegt. Am blauen Punkt ziehen, um zu verbinden.` : `${name} angelegt. Noch gibt es keine Zone: links eine Zone auf die Fläche ziehen.`);
  return id;
}

export function duplicateNode(id) {
  const n = nd(id); if (!n) return;
  const c = JSON.parse(JSON.stringify(n));
  c.id = nextId('n', M.nodes); c.name = uniqueName(n.name, M.nodes); c.x += 20; c.y += 60; c.seg = segAt(c.x, c.y);
  c.grp.name = uniqueName(n.grp.name, M.nodes.map(o => o.grp));
  M.nodes.push(c);
  S.sel = {t: 'node', id: c.id};
  commit();
}

const AREA_SIZE = {zone: [480, 340], subzone: [280, 170], group: [340, 230], cluster: [320, 200], ns: [180, 110]};
const AREA_NAME = {subzone: 'Teilnetz', group: 'Gruppe', cluster: 'Cluster', ns: 'ns: neu'};
/**
 * Legt eine Fläche an: Zone, Teilnetz, Gruppe, Cluster oder Namespace. x, y ist die Mitte.
 * role: wahlweise eine Rolle aus ROLES, etwa 'az-rg' für eine Resource Group. Sie bestimmt Namen, Größe und Marke im Kopf.
 * opt: {w, h, label, sub, inline} für Flächen mit festen Maßen und fertiger Beschriftung
 */
export function addArea(kind, prov, x, y, role, opt = {}) {
  const ro = ROLES[role] && ROLES[role].kind === kind ? ROLES[role] : null, size = (ro && ro.size) || AREA_SIZE[kind];
  const w = Math.max(90, opt.w || size[0]), h = Math.max(60, opt.h || size[1]), id = nextId('a', M.areas), before = clearancesBefore();
  const a = {id, kind, label: '', sub: opt.sub || '', x: snap(x - w / 2), y: snap(y - h / 2), w, h};
  if (ro) a.role = role;
  if (kind === 'zone' || kind === 'subzone') {
    const host = kind === 'subzone' ? M.areas.filter(o => o.kind === 'zone' && inRect(o, x, y))[0] : null;
    a.prov = PROV[prov] ? prov : host ? host.prov : 'other';
    a.label = opt.label || uniqueName(kind === 'zone' ? PROV[a.prov].label.split(' / ')[0] : ro ? ro.name : AREA_NAME[kind], [...M.areas, ...M.segments.map(s => ({label: s.name}))], 'label');
    a.seg = nextId('s', M.segments);
    M.segments.push({id: a.seg, name: a.label});
    if (opt.inline) a.inline = true;
  } else a.label = opt.label || uniqueName(ro ? ro.name : AREA_NAME[kind], M.areas, 'label');
  // Reihenfolge in der Datei: Zone, Teilnetz und Gruppe, Cluster, Namespace. Gezeichnet wird nach Größe, siehe stacked().
  const rank = {zone: 0, subzone: 1, group: 1, cluster: 2, ns: 3};
  let i = M.areas.length;
  while (i > 0 && rank[M.areas[i - 1].kind] > rank[kind]) i--;
  M.areas.splice(i, 0, a);
  const moved = resegment(), changed = keepClearances(before);
  S.sel = {t: 'area', id};
  commit();
  toast(`${a.label} angelegt.${moved ? ` ${plural(moved, 'Baustein liegt', 'Bausteine liegen')} jetzt darin.` : ''}${changed ? ` ${plural(changed, 'Verbindung braucht', 'Verbindungen brauchen')} neue Freigaben.` : ''} An den Ecken ziehen, um die Größe zu ändern.`);
  return id;
}

// Abstand eines Punkts zu einer Fläche, 0 wenn er darin liegt
const distTo = (a, x, y) => Math.hypot(Math.max(a.x - x, 0, x - a.x - a.w), Math.max(a.y - y, 0, y - a.y - a.h));

/**
 * Legt eine Firewall an. Liegt sie zwischen zwei Zonen oder auf dem Rand eines Teilnetzes, entsteht der Übergang gleich mit.
 * preset: wahlweise {name, kind, vendor}, etwa für eine Network Security Group.
 * between: [Segment, Segment] legt das Paar fest, statt die zwei nächsten Zonen zu nehmen. Gibt es den Übergang schon, kommt die Firewall in Reihe dazu.
 */
export function addFw(x, y, preset = {}, between = null) {
  const id = nextId('fw', M.fws), before = clearancesBefore();
  const f = {id, name: uniqueName(preset.name || 'fw-neu-01', M.fws), vendor: preset.vendor || '', kind: preset.kind || 'Firewall', mgmt: '', a: '', b: '', x: snap(x), y: snap(y), lbl: [...FW_LBL.unten], shape: 'hub'};
  let pair = null;
  if (between) { if (segBy(between[0]) && segBy(between[1]) && between[0] !== between[1]) pair = [between[0], between[1]]; }
  else {
    // die zwei nächsten Segmente in Reichweite
    const near = [];
    for (const a of [...M.areas].filter(o => o.seg).sort((p, q) => distTo(p, f.x, f.y) - distTo(q, f.x, f.y) || p.w * p.h - q.w * q.h)) {
      if (distTo(a, f.x, f.y) > 140 || near.some(o => o.seg === a.seg)) continue;
      near.push(a);
      if (near.length === 2) break;
    }
    if (near.length === 2) pair = [near[0].seg, near[1].seg];
  }
  M.fws.push(f);
  let msg = `${f.name} angelegt. Im Inspektor festlegen, zwischen welchen Zonen sie steht.`;
  const old = pair && M.transitions.find(t => (t.a === pair[0] && t.b === pair[1]) || (t.a === pair[1] && t.b === pair[0]));
  if (pair && (between || !old)) {
    const [p, q] = pair, box = s => M.areas.filter(o => o.seg === s).sort((m, n) => m.w * m.h - n.w * n.h)[0];
    if (!old) M.transitions.push({id: nextId('t', M.transitions), a: p, b: q, hops: [id], sa: null, sb: null});
    else if (old.a === p) old.hops.push(id); else old.hops.unshift(id);
    f.a = segName(p); f.b = segName(q);
    const pa = box(p), qa = box(q), cx = o => o.x + o.w / 2, cy = o => o.y + o.h / 2;
    if (pa && qa) f.shape = Math.abs(cx(pa) - cx(qa)) >= Math.abs(cy(pa) - cy(qa)) ? 'x' : 'y';
    const changed = keepClearances(before);
    msg = `${f.name} steht jetzt zwischen ${f.a} und ${f.b}.${changed ? ` ${plural(changed, 'Verbindung läuft', 'Verbindungen laufen')} hindurch und ${changed === 1 ? 'braucht eine Freigabe' : 'brauchen Freigaben'}.` : ''}`;
  }
  S.sel = {t: 'fw', id};
  commit();
  toast(msg);
  return id;
}

/** Legt eine Verbindung an oder wählt die vorhandene. */
export function addConn(from, to) {
  const ex = M.conns.find(c => c.from === from && c.to === to);
  if (ex) { S.sel = {t: 'conn', id: ex.id}; emit('select'); return ex.id; }
  const a = nd(from), b = nd(to), c = {id: nextId('c', M.conns), from, to, proto: 'HTTPS', port: '443', ticket: null, status: 'missing', purpose: ''};
  M.conns.push(c);
  S.sel = {t: 'conn', id: c.id};
  commit();
  const r = R.get(c.id), fws = r.fws.map(f => fwBy(f).name);
  toast(r.nopath ? `${a.name} und ${b.name} liegen in verschiedenen Zonen, zwischen denen kein Übergang modelliert ist. Eine Firewall dazwischen setzen oder an einer Firewall einen Übergang anlegen.`
    : fws.length ? `${a.name} → ${b.name} passiert ${plural(fws.length, 'Firewall', 'Firewalls')}: ${fws.join(', ')}. Freigaben als Entwurf angelegt.`
    : `${a.name} → ${b.name} bleibt in ${segName(a.seg)}. Keine Firewall-Freigabe nötig.`);
  return c.id;
}

export function swapConn(id) {
  const c = cn(id); if (!c) return;
  if (M.conns.some(o => o.from === c.to && o.to === c.from)) { toast('In Gegenrichtung gibt es schon eine Verbindung.'); return; }
  [c.from, c.to] = [c.to, c.from];
  commit();
}

/** Übergang zwischen zwei Segmenten über eine oder zwei Firewalls */
export function addTransition(a, b, fws) {
  fws = fws.filter(f => fwBy(f));
  if (!segBy(a) || !segBy(b) || a === b || !fws.length) { toast('Ein Übergang braucht zwei verschiedene Zonen und mindestens eine Firewall.'); return; }
  const before = clearancesBefore();
  M.transitions.push({id: nextId('t', M.transitions), a, b, hops: fws, sa: null, sb: null});
  const changed = keepClearances(before);
  commit();
  toast(`Übergang ${segName(a)} ↔ ${segName(b)} angelegt.${changed ? ` ${plural(changed, 'Verbindung nimmt', 'Verbindungen nehmen')} jetzt einen anderen Weg.` : ''}`);
}
export function removeTransition(id) {
  const before = clearancesBefore();
  M.transitions = M.transitions.filter(t => t.id !== id);
  const changed = keepClearances(before);
  commit();
  if (changed) toast(`${plural(changed, 'Verbindung nimmt', 'Verbindungen nehmen')} jetzt einen anderen Weg.`);
}
export function addJunction(name) {
  const id = nextId('j', M.junctions);
  M.junctions.push({id, name: name || 'Verteilerknoten'});
  commit(true);
  return id;
}

/* ---------- Löschen ---------- */
const dropConn = id => { M.conns = M.conns.filter(c => c.id !== id); for (const s of M.scenarios) s.conns = s.conns.filter(c => c !== id); };

export function removeSel() {
  const s = S.sel; if (!s) return;
  if (s.t === 'conn') dropConn(s.id);
  else if (s.t === 'node') {
    M.conns.filter(c => c.from === s.id || c.to === s.id).forEach(c => dropConn(c.id));
    M.nodes = M.nodes.filter(n => n.id !== s.id);
  } else if (s.t === 'fw') {
    const before = clearancesBefore();
    for (const t of M.transitions) t.hops = t.hops.filter(h => h !== s.id);
    M.transitions = M.transitions.filter(t => t.hops.some(h => typeof h === 'string'));
    M.extraRules = M.extraRules.filter(x => x.fw !== s.id);
    M.fws = M.fws.filter(f => f.id !== s.id);
    for (const c of M.conns) if (c.per) { delete c.per[s.id]; if (!Object.keys(c.per).length) delete c.per; }
    const changed = keepClearances(before);
    if (changed) toast(`Firewall gelöscht. ${plural(changed, 'Verbindung nimmt', 'Verbindungen nehmen')} jetzt einen anderen Weg.`);
  } else if (s.t === 'area') {
    const a = areaBy(s.id), before = clearancesBefore();
    M.areas = M.areas.filter(o => o.id !== s.id);
    if (a.seg && !M.areas.some(o => o.seg === a.seg)) {
      M.segments = M.segments.filter(o => o.id !== a.seg);
      M.transitions = M.transitions.filter(t => t.a !== a.seg && t.b !== a.seg);
    }
    resegment();
    const changed = keepClearances(before);
    toast(`${a.label} gelöscht, der Inhalt bleibt stehen.${changed ? ` ${plural(changed, 'Verbindung nimmt', 'Verbindungen nehmen')} jetzt einen anderen Weg.` : ''}`);
  }
  S.sel = null;
  fixSelection();
  commit();
}

/** Löscht ein Element ohne Umweg über die Auswahl. kind: node, fw, conn, area */
export function removeItem(kind, id) {
  if (!({node: nd, fw: fwBy, conn: cn, area: areaBy}[kind] || (() => null))(id)) return false;
  const sel = S.sel;
  S.sel = {t: kind, id};
  removeSel();
  if (sel && !(sel.t === kind && sel.id === id)) { S.sel = sel; fixSelection(); }
  return true;
}

/* ---------- Verschieben ---------- */
/** Verschiebt eine Firewall. Angrenzende Wegpunkte und Knicke ihrer Übergänge wandern mit. */
export function moveFw(f, nx, ny) {
  const dx = nx - f.x, dy = ny - f.y;
  if (!dx && !dy) return;
  for (const t of M.transitions) {
    const i = t.hops.indexOf(f.id);
    if (i < 0) continue;
    for (const j of [i - 1, i + 1]) { const h = t.hops[j]; if (Array.isArray(h)) { if (h[0] === f.x) h[0] += dx; else if (h[1] === f.y) h[1] += dy; } }
    if (i === 0 && t.sa) t.sa.bend += t.sa.ax === 'h' ? dx : dy;
    if (i === t.hops.length - 1 && t.sb) t.sb.bend += t.sb.ax === 'h' ? dx : dy;
  }
  f.x = nx; f.y = ny;
}

/** Was mit einer Fläche zusammen wandert: Flächen und Bausteine darin, Firewalls darin oder auf dem Rand */
export function areaContent(a) {
  const inside = (x, y, pad = 0) => x >= a.x - pad && x <= a.x + a.w + pad && y >= a.y - pad && y <= a.y + a.h + pad;
  return {
    areas: M.areas.filter(o => o !== a && inside(o.x, o.y) && inside(o.x + o.w, o.y + o.h)),
    nodes: M.nodes.filter(n => inside(n.x, n.y)),
    fws: M.fws.filter(f => inside(f.x, f.y, 2))
  };
}

/** Setzt einen Baustein, eine Firewall (Mitte) oder eine Fläche (links oben) an eine Stelle. Eine Fläche nimmt ihren Inhalt mit. */
export function moveItem(kind, id, x, y) {
  const o = ({node: nd, fw: fwBy, area: areaBy}[kind] || (() => null))(id);
  if (!o) return false;
  const before = clearancesBefore(), nx = snap(x), ny = snap(y), dx = nx - o.x, dy = ny - o.y;
  if (kind === 'fw') moveFw(o, nx, ny);
  else if (kind === 'node') { o.x = nx; o.y = ny; }
  else {
    const ct = areaContent(o);
    for (const a of [o, ...ct.areas, ...ct.nodes]) { a.x += dx; a.y += dy; }
    for (const f of ct.fws) moveFw(f, f.x + dx, f.y + dy);
  }
  dragEnd(before, '');
  return true;
}

/** Nach dem Loslassen: Zonen neu zuordnen, Freigaben nachziehen, Änderung abschließen. before = clearancesBefore() vom Beginn */
export const dragStart = () => clearancesBefore();
export function dragEnd(before, what) {
  const moved = resegment(), changed = keepClearances(before);
  commit();
  if (!moved && !changed) return;
  const text = typeof what === 'function' ? what() : what;
  toast(`${text || ''} ${changed ? `${plural(changed, 'Verbindung führt', 'Verbindungen führen')} über andere Firewalls und ${changed === 1 ? 'braucht eine neue Freigabe' : 'brauchen neue Freigaben'}.` : 'Wege neu berechnet.'}`.trim());
}

/* ---------- Felder setzen ---------- */
const OBJ = {
  node: nd, fw: fwBy, area: areaBy, conn: cn, seg: segBy, meta: () => M.meta,
  xrule: id => M.extraRules.find(x => x.id === id), ticket: id => M.tickets[id], scen: id => M.scenarios.find(x => x.id === id)
};

/** Setzt ein Feld eines Modellobjekts. kind: node, fw, area, conn, seg, meta, xrule, ticket, scen */
export function setField(kind, id, path, value) {
  const o = OBJ[kind] && OBJ[kind](id);
  if (!o) return;
  if (kind === 'ticket' && path === 'id') return renameTicket(id, String(value).trim());
  if ((path === 'name' || path === 'label') && kind !== 'meta' && !String(value).trim()) { emit('change'); return; }   // leere Namen verwerfen
  if (kind === 'fw' && path === 'lblpos') { if (FW_LBL[value]) o.lbl = [...FW_LBL[value]]; return commit(); }
  if (kind === 'node' && path === 'type' && !TYPES[value]) return;
  if (kind === 'node' && path === 'ext') { o.ext = !!value; return commit(); }
  if (kind === 'conn' && path.startsWith('ifc.')) { if (setContractField(o, path.slice(4), value)) commit(); return; }
  if (kind === 'conn' && /^per\.[^.]+\.(status|ticket)$/.test(path)) {
    const [, f, k] = path.split('.');
    if (value === '') {   // wie die Verbindung
      if (o.per && o.per[f]) { delete o.per[f][k]; if (!Object.keys(o.per[f]).length) delete o.per[f]; if (!Object.keys(o.per).length) delete o.per; }
      return commit();
    }
    if (k === 'ticket') value = value === '-' ? null : ensureTicket(value, o);
  } else if ((kind === 'conn' || kind === 'xrule') && path === 'ticket') value = value ? ensureTicket(value, kind === 'conn' ? o : null) : null;
  if (kind === 'area' && path === 'label') { const s = segBy(o.seg); if (s && s.name === o.label) s.name = value; }
  if (kind === 'area' && path === 'prov' && !PROV[value]) return;
  if (kind === 'area' && path === 'role') {   // leer heißt: ohne Rolle
    if (value && !(ROLES[value] && ROLES[value].kind === o.kind)) return;
    if (value) o.role = value; else delete o.role;
    return commit();
  }
  if (kind === 'area' && (path === 'w' || path === 'h')) {
    if (value == null) { emit('change'); return; }
    const before = clearancesBefore();
    o[path] = Math.max(path === 'w' ? 90 : 60, value);
    resegment(); keepClearances(before);
    return commit();
  }
  setPath(o, path, value);
  commit();
}

function ensureTicket(id, c) {
  id = String(id).trim();
  if (id && !M.tickets[id]) M.tickets[id] = {title: c ? `Freigabe ${nd(c.from).name} → ${nd(c.to).name}` : 'Freigabe', by: c ? nd(c.from).owner : '', date: today()};
  return id || null;
}

/* ---------- Schnittstellenverträge ---------- */
/** Legt für eine Verbindung einen leeren Vertrag als Entwurf an. */
export function addContract(connId) {
  const c = cn(connId); if (!c) return;
  if (!c.ifc) c.ifc = {state: 'draft'};
  commit();
}
export function removeContract(connId) {
  const c = cn(connId); if (!c || !c.ifc) return;
  delete c.ifc;
  commit();
  toast('Vertrag entfernt. Die Schnittstelle selbst bleibt bestehen.');
}

/* ---------- Tickets ---------- */
function nextTicketId() {
  const p = M.meta.ticketPrefix || 'REQ';
  const nums = Object.keys(M.tickets).filter(k => k.startsWith(p)).map(k => parseInt(k.slice(p.length), 10)).filter(Number.isFinite);
  return p + String((nums.length ? Math.max(...nums) : 1000) + 1).padStart(7, '0');
}

/** Legt ein Ticket für alle noch offenen Freigaben einer Verbindung an. */
/** Projektangaben in einem Schritt ändern. values: {name, env, modelVersion, ticketSystem, ticketUrl, ticketPrefix} */
export function setMeta(values) {
  for (const [k, v] of Object.entries(values)) if (k in M.meta) M.meta[k] = String(v).trim();
  if (!M.meta.name) M.meta.name = 'Projekt';
  commit();
}

export function makeTicket(connId) {
  const c = cn(connId); if (!c) return;
  const a = nd(c.from), b = nd(c.to), id = nextTicketId(), open = D.rules.filter(r => r.conn === c.id && (r.status === 'missing' || r.status === 'undoc'));
  if (!open.length) return;
  M.tickets[id] = {title: `Freigabe ${a.name} → ${b.name} (${c.transport || 'tcp'}/${c.port})`, by: a.owner, date: today()};
  if (c.per) for (const r of open) c.per[r.fw] = {status: 'pending', ticket: id};
  else { c.ticket = id; c.status = 'pending'; }
  commit();
  toast(`${id} angelegt und mit ${plural(open.length, 'Regel', 'Regeln')} verknüpft. Der Antrag selbst wird im Ticketsystem gestellt${M.meta.ticketSystem ? ` (${M.meta.ticketSystem})` : ''}.`);
  return id;
}
export function addTicket() {
  const id = nextTicketId();
  M.tickets[id] = {title: 'Neues Ticket', by: '', date: today()};
  S.ticketSel = id;
  commit();
  return id;
}
function renameTicket(id, to) {
  if (!to || to === id) { emit('change'); return; }
  if (M.tickets[to]) { toast(`Das Ticket ${to} gibt es schon.`); emit('change'); return; }
  M.tickets = Object.fromEntries(Object.entries(M.tickets).map(([k, v]) => [k === id ? to : k, v]));
  const fix = o => { if (o.ticket === id) o.ticket = to; };
  for (const c of M.conns) { fix(c); if (c.per) Object.values(c.per).forEach(fix); }
  M.extraRules.forEach(fix);
  if (S.ticketSel === id) S.ticketSel = to;
  commit();
}
export function removeTicket(id) {
  delete M.tickets[id];
  const fix = o => { if (o.ticket === id) { o.ticket = null; if (o.status === 'ok' || o.status === 'pending') o.status = 'missing'; } };
  for (const c of M.conns) { fix(c); if (c.per) Object.values(c.per).forEach(fix); }
  M.extraRules.forEach(o => { if (o.ticket === id) { o.ticket = null; o.status = 'undoc'; } });
  S.ticketSel = null;
  commit();
  toast(`${id} gelöscht. Verknüpfte Regeln stehen wieder auf „Ticket fehlt“.`);
}

/* ---------- Zusatzregeln und Szenarien ---------- */
export function addExtraRule(fw) {
  if (!fwBy(fw)) return;
  const id = nextId('x', M.extraRules);
  M.extraRules.push({id, fw, name: 'neue_regel', src: {name: 'QUELLE', m: []}, dst: {name: 'ZIEL', m: []}, svc: 'tcp/443', proto: 'HTTPS', action: 'allow', ticket: null, status: 'undoc', valid: 'unbefristet', conn: null, note: ''});
  recompute();
  const r = D.rules.find(x => x.extra === id);
  S.fwTab = 'rules'; S.fwFilter = 'all'; S.fwQuery = ''; S.ruleSel = r ? r.id : null;
  commit();
}
export function removeExtraRule(id) {
  M.extraRules = M.extraRules.filter(x => x.id !== id);
  S.ruleSel = null;
  commit();
}
export function addScenario(label, conns = []) {
  const id = nextId('sc', M.scenarios);
  M.scenarios.push({id, label: label || 'Neues Szenario', conns: [...conns]});
  commit();
  return id;
}
export function removeScenario(id) {
  M.scenarios = M.scenarios.filter(s => s.id !== id);
  if (S.scen === id) S.scen = 'all';
  commit();
}
export function toggleScenarioConn(scenId, connId, on) {
  const s = M.scenarios.find(x => x.id === scenId); if (!s) return;
  s.conns = s.conns.filter(c => c !== connId);
  if (on) s.conns.push(connId);
  commit();
}
