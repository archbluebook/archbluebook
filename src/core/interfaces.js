// Interfaces: connections across the system boundary and their contracts.
// A component with ext does not belong to our own system; it is a neighboring system. Every connection between one of our own
// components and a neighboring system is an interface. Its contract is stored on the connection in conn.ifc.
// Pure functions on the model, no DOM.

// State of a contract, as stored in the file
export const IFC_STATE = {draft: 'Entwurf', agreed: 'Vereinbart', ended: 'Beendet'};
// Display text with color class. none: the interface has no contract yet.
export const IFC_ST = {none: {l: 'Vertrag fehlt', c: 'miss'}, draft: {l: 'Entwurf', c: 'pend'}, agreed: {l: 'Vereinbart', c: 'ok'}, ended: {l: 'Beendet', c: 'exp'}};

// Structure of the contract: sections with fields [key, label, example, kind].
// kind: empty for a single line, 'rows' for multiple lines, 'pairs' for a list of [name, value].
export const IFC_SECTIONS = [
  {key: 'partner', title: 'Partner', fields: [
    ['team', 'Team', 'z. B. SAP Basis'],
    ['contact', 'Ansprechperson', 'Name, Rolle']]},
  {key: 'support', title: 'Support', fields: [
    ['hours', 'Supportzeiten', 'Mo–Fr 8–18 Uhr'],
    ['channel', 'Supportkanal', 'ServiceNow, Gruppe SAP-BASIS'],
    ['escalation', 'Eskalation', 'Rufbereitschaft über den Leitstand']]},
  {key: 'service', title: 'Leistung', fields: [
    ['sla', 'Verfügbarkeit', '99,5 % im Monat'],
    ['latency', 'Antwortzeit', '95 % unter 800 ms'],
    ['maint', 'Wartungsfenster', 'So 2–6 Uhr']]},
  {key: 'load', title: 'Mengen', fields: [
    ['rate', 'Requests', '12 000 am Tag, Spitze 40 je Sekunde'],
    ['volume', 'Datenmenge', 'ca. 2 GB am Tag'],
    ['limit', 'Begrenzung', 'Rate-Limit 100 je Sekunde']]},
  {key: 'data', title: 'Daten', fields: [
    ['data', 'Inhalt und Format', 'Aufträge als JSON, OData v4', 'rows'],
    ['class', 'Schutzbedarf', 'vertraulich, personenbezogen']]},
  {key: 'access', title: 'Zugriff', fields: [
    ['auth', 'Authentifizierung', 'OAuth 2.0 Client Credentials'],
    ['users', 'Benutzer und Berechtigungen', 'svc-portal-sap | Rolle Z_SD_ORDER_CREATE', 'pairs']]},
  {key: 'docs', title: 'Dokumente', fields: [
    ['links', 'Verweise', 'Vertrag | https://wiki.example/vertraege/…', 'pairs'],
    ['note', 'Anmerkung', '', 'rows']]}
];
const FIELDS = IFC_SECTIONS.flatMap(s => s.fields);
export const ifcField = key => FIELDS.find(f => f[0] === key);

const str = v => (v == null ? '' : String(v)).trim();
const pairs = v => (Array.isArray(v) ? v : []).filter(Array.isArray).map(m => [str(m[0]), str(m[1])]).filter(m => m[0] || m[1]);

/** Validates a contract from the file. The file only contains what is filled in. Returns null if there is none. */
export function normalizeContract(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = {state: IFC_STATE[raw.state] ? raw.state : 'draft'};
  const since = str(raw.since);
  if (since) o.since = since;
  for (const [k, , , kind] of FIELDS) {
    const v = kind === 'pairs' ? pairs(raw[k]) : str(raw[k]);
    if (v.length) o[k] = v;
  }
  return o;
}

/** Sets a field of the contract. Empty values disappear from the file again. Returns false for an unknown field. */
export function setContractField(c, key, value) {
  const f = ifcField(key);
  if (!f && key !== 'state' && key !== 'since') return false;
  if (!c.ifc) c.ifc = {state: 'draft'};
  if (key === 'state') { if (IFC_STATE[value]) c.ifc.state = value; return true; }
  const v = f && f[3] === 'pairs' ? pairs(value) : str(value);
  if (v.length) c.ifc[key] = v; else delete c.ifc[key];
  return true;
}

export const isExt = n => !!(n && n.ext);
export const contractState = c => (c.ifc ? (IFC_STATE[c.ifc.state] ? c.ifc.state : 'draft') : 'none');
/** Number of filled-in fields of a section */
export const filledIn = (c, section) => section.fields.filter(f => c.ifc && c.ifc[f[0]] && c.ifc[f[0]].length).length;

/**
 * All interfaces: connections where exactly one end is a neighboring system.
 * dir: 'in' if the neighboring system calls us, otherwise 'out'. ours: our own component, other: the neighboring system.
 */
export function interfacesOf(M) {
  const by = new Map(M.nodes.map(n => [n.id, n])), out = [];
  for (const c of M.conns) {
    const a = by.get(c.from), b = by.get(c.to);
    if (!a || !b || isExt(a) === isExt(b)) continue;
    const dir = isExt(a) ? 'in' : 'out';
    out.push({conn: c, dir, ours: dir === 'in' ? b : a, other: dir === 'in' ? a : b});
  }
  return out;
}
export const interfaceOf = (M, connId) => interfacesOf(M).find(f => f.conn.id === connId) || null;
/** Heading of an interface: its purpose, otherwise the two ends */
export const ifcTitle = f => f.conn.purpose || (f.dir === 'in' ? `${f.other.name} → ${f.ours.name}` : `${f.ours.name} → ${f.other.name}`);
/** Team at the partner: from the contract, otherwise the owner of the neighboring system */
export const ifcTeam = f => (f.conn.ifc && f.conn.ifc.team) || f.other.owner || '';

// Dimensions of the context diagram: box of a neighboring system, row spacing, gap between two neighbors, length of an edge, system in the middle
export const CX = {bw: 180, bh: 48, row: 58, gap: 14, edge: 236, sysw: 260, pad: 28, head: 62, foot: 22, legend: 40};

/**
 * Position of all parts of the context diagram. The system sits in the middle, on the left the neighbors that call it,
 * on the right those it calls itself. Every interface is a horizontal edge in its own row.
 * The layout is computed from the model and not stored.
 */
export function contextLayout(M) {
  const ifs = interfacesOf(M), pos = new Map(M.nodes.map((n, i) => [n.id, i]));
  const groups = new Map();
  for (const f of ifs) { if (!groups.has(f.other.id)) groups.set(f.other.id, {node: f.other, ifs: []}); groups.get(f.other.id).ifs.push(f); }
  const sides = {l: [], r: []};
  for (const g of groups.values()) {
    g.ifs.sort((a, b) => pos.get(a.ours.id) - pos.get(b.ours.id));
    sides[g.ifs.filter(f => f.dir === 'in').length * 2 >= g.ifs.length ? 'l' : 'r'].push(g);
  }
  // Neighbours attached to the same component of ours are stacked vertically
  for (const s of [sides.l, sides.r]) s.sort((a, b) => pos.get(a.ifs[0].ours.id) - pos.get(b.ifs[0].ours.id) || pos.get(a.node.id) - pos.get(b.node.id));
  const gh = g => (g.ifs.length - 1) * CX.row + CX.bh, step = CX.row - CX.bh + CX.gap;
  const height = s => s.reduce((h, g) => h + gh(g), 0) + Math.max(0, s.length - 1) * step;
  const body = Math.max(height(sides.l), height(sides.r), CX.bh);
  const sys = {x: CX.pad + (sides.l.length ? CX.bw + CX.edge : 0), y: CX.pad, w: CX.sysw, h: CX.head + body + CX.foot};
  const boxes = [], rows = [], ports = [];
  for (const side of ['l', 'r']) {
    let y = sys.y + CX.head + (body - height(sides[side])) / 2;
    const bx = side === 'l' ? CX.pad : sys.x + sys.w + CX.edge;
    for (const g of sides[side]) {
      boxes.push({node: g.node, side, x: bx, y, w: CX.bw, h: gh(g), n: g.ifs.length});
      g.ifs.forEach((f, i) => {
        const ry = y + CX.bh / 2 + i * CX.row, last = ports[ports.length - 1];
        rows.push({...f, side, y: ry, x1: side === 'l' ? bx + CX.bw : sys.x + sys.w, x2: side === 'l' ? sys.x : bx});
        // Consecutive rows of the same component of ours share one port
        if (last && last.side === side && last.node === f.ours) last.y1 = ry;
        else ports.push({node: f.ours, side, y0: ry, y1: ry});
      });
      y += gh(g) + step;
    }
  }
  return {w: sys.x + sys.w + (sides.r.length ? CX.edge + CX.bw : 0) + CX.pad, h: sys.y + sys.h + CX.legend + CX.pad / 2, sys, boxes, rows, ports, inner: M.nodes.filter(n => !isExt(n)).length};
}
