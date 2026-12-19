// Schnittstellen: Verbindungen über die Systemgrenze und ihre Verträge.
// Ein Baustein mit ext gehört nicht zum eigenen System, er ist ein Nachbarsystem. Jede Verbindung zwischen einem eigenen
// Baustein und einem Nachbarsystem ist eine Schnittstelle. Der Vertrag dazu steht an der Verbindung in conn.ifc.
// Reine Funktionen auf dem Modell, ohne DOM.

// Stand eines Vertrags, so wie er in der Datei steht
export const IFC_STATE = {draft: 'Entwurf', agreed: 'Vereinbart', ended: 'Beendet'};
// Anzeige samt Farbklasse. none: Für die Schnittstelle gibt es noch keinen Vertrag.
export const IFC_ST = {none: {l: 'Vertrag fehlt', c: 'miss'}, draft: {l: 'Entwurf', c: 'pend'}, agreed: {l: 'Vereinbart', c: 'ok'}, ended: {l: 'Beendet', c: 'exp'}};

// Aufbau des Vertrags: Abschnitte mit Feldern [Schlüssel, Beschriftung, Beispiel, Art].
// Art: leer für eine Zeile, 'rows' für mehrere Zeilen, 'pairs' für eine Liste aus [Name, Angabe].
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

/** Prüft einen Vertrag aus der Datei. In der Datei steht nur, was ausgefüllt ist. Liefert null, wenn es keinen gibt. */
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

/** Setzt ein Feld des Vertrags. Leere Angaben verschwinden wieder aus der Datei. Liefert false bei einem unbekannten Feld. */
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
/** Zahl der ausgefüllten Felder eines Abschnitts */
export const filledIn = (c, section) => section.fields.filter(f => c.ifc && c.ifc[f[0]] && c.ifc[f[0]].length).length;

/**
 * Alle Schnittstellen: Verbindungen, bei denen genau ein Ende ein Nachbarsystem ist.
 * dir: 'in', wenn das Nachbarsystem uns aufruft, sonst 'out'. ours: der eigene Baustein, other: das Nachbarsystem.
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
/** Überschrift einer Schnittstelle: ihr Zweck, sonst die beiden Enden */
export const ifcTitle = f => f.conn.purpose || (f.dir === 'in' ? `${f.other.name} → ${f.ours.name}` : `${f.ours.name} → ${f.other.name}`);
/** Team beim Partner: aus dem Vertrag, sonst der Verantwortliche des Nachbarsystems */
export const ifcTeam = f => (f.conn.ifc && f.conn.ifc.team) || f.other.owner || '';

// Maße des Kontextdiagramms: Kasten eines Nachbarsystems, Zeilenabstand, Abstand zwischen zwei Nachbarn, Länge einer Kante, System in der Mitte
export const CX = {bw: 180, bh: 48, row: 58, gap: 14, edge: 236, sysw: 260, pad: 28, head: 62, foot: 22, legend: 40};

/**
 * Lage aller Teile des Kontextdiagramms. Das System steht in der Mitte, links die Nachbarn, die es aufrufen,
 * rechts die, die es selbst aufruft. Jede Schnittstelle ist eine waagerechte Kante in ihrer eigenen Zeile.
 * Die Lage wird aus dem Modell berechnet und nicht gespeichert.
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
  // Nachbarn, die am selben eigenen Baustein hängen, stehen untereinander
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
        // Aufeinanderfolgende Zeilen desselben eigenen Bausteins teilen sich einen Anschluss
        if (last && last.side === side && last.node === f.ours) last.y1 = ry;
        else ports.push({node: f.ours, side, y0: ry, y1: ry});
      });
      y += gh(g) + step;
    }
  }
  return {w: sys.x + sys.w + (sides.r.length ? CX.edge + CX.bw : 0) + CX.pad, h: sys.y + sys.h + CX.legend + CX.pad / 2, sys, boxes, rows, ports, inner: M.nodes.filter(n => !isExt(n)).length};
}
