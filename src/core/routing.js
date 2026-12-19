// Routing und Regelableitung. Reine Funktionen auf dem Projektmodell, ohne DOM.
// Segmente sind über Übergänge verbunden. Ein Übergang nennt die Firewalls, die auf dem Weg passiert werden.
// Aus Verbindung und Weg ergeben sich die nötigen Firewall-Regeln.
import { W, H, RANK } from './catalog.js';
import { slug, f1 } from './util.js';

export const LANES = [0, 1, -1, 2, -2, 3, -3];   // Versatz paralleler Leitungen auf derselben Trasse

function graph(M) {
  const G = {};
  for (const t of M.transitions) {
    (G[t.a] = G[t.a] || []).push({to: t.b, hops: t.hops, side: t.sa, sideTo: t.sb});
    (G[t.b] = G[t.b] || []).push({to: t.a, hops: [...t.hops].reverse(), side: t.sb, sideTo: t.sa});
  }
  return G;
}

// Kürzester Weg (wenigste Übergänge) von Segment a nach Segment b
function route(G, fwPos, cache, a, b) {
  const key = a + '>' + b;
  if (key in cache) return cache[key];
  const prev = {[a]: null}, q = [a];
  while (q.length) {
    const u = q.shift();
    if (u === b) break;
    for (const e of G[u] || []) if (!(e.to in prev)) { prev[e.to] = {from: u, e}; q.push(e.to); }
  }
  if (!(b in prev)) return (cache[key] = null);
  const edges = [];
  for (let cur = b; prev[cur]; cur = prev[cur].from) edges.unshift(prev[cur].e);
  const res = [], fws = [];
  for (const e of edges) for (const h of e.hops) {
    let p;
    if (typeof h === 'string') { const f = fwPos.get(h); if (!f) continue; p = {x: f.x, y: f.y, fw: h}; } else p = {x: h[0], y: h[1]};
    const l = res[res.length - 1];
    if (l && l.x === p.x && l.y === p.y) { if (p.fw && !l.fw) l.fw = p.fw; }
    else {
      if (l && l.x !== p.x && l.y !== p.y) res.push({x: l.x, y: p.y});   // rechtwinklig bleiben
      res.push(p);
    }
    if (p.fw && !fws.includes(p.fw)) fws.push(p.fw);
  }
  if (!res.length) return (cache[key] = null);
  return (cache[key] = {hops: res, fws, sa: edges[0].side, sb: edges[edges.length - 1].sideTo});
}

// Kleinste Zone oder kleinstes Teilnetz des eigenen Segments, in dem der Baustein liegt
function homeBox(M, n) {
  let best = null;
  for (const a of M.areas) if (a.seg && a.seg === n.seg && n.x >= a.x && n.x <= a.x + a.w && n.y >= a.y && n.y <= a.y + a.h && (!best || a.w * a.h < best.w * best.h)) best = a;
  return best || {x: n.x - W / 2, y: n.y - H / 2, w: W, h: H};
}

// Ohne festen Knick: Die Leitungen einer Zone sammeln sich kurz vor ihrer Grenze und laufen gebündelt zur Firewall.
export function autoSide(M, n, hop) {
  const b = homeBox(M, n), [hx, hy] = hop;
  const gx = Math.max(b.x - hx, hx - b.x - b.w, 0), gy = Math.max(b.y - hy, hy - b.y - b.h, 0);
  const horizontal = gx > 0 || gy > 0 ? gx >= gy : Math.min(hx - b.x, b.x + b.w - hx) <= Math.min(hy - b.y, b.y + b.h - hy);
  if (horizontal) {
    const far = hx >= b.x + b.w / 2, edge = far ? b.x + b.w : b.x, gap = far ? hx - edge : edge - hx;
    return {ax: 'h', bend: gap > 24 ? (edge + hx) / 2 : edge + (far ? -40 : 40)};
  }
  const far = hy >= b.y + b.h / 2, edge = far ? b.y + b.h : b.y, gap = far ? hy - edge : edge - hy;
  return {ax: 'v', bend: gap > 24 ? (edge + hy) / 2 : edge + (far ? -40 : 40)};
}

// Weg vom Baustein zum ersten Wegpunkt: an der Kartenkante heraus, am Knick abbiegen
export function attach(n, hop, side, d) {
  if (side.ax === 'h') {
    const dir = hop[0] >= n.x ? 1 : -1, y = n.y + d, p0 = [n.x + dir * W / 2, y];
    if (Math.abs(y - hop[1]) < .5) return [p0];
    return [p0, [side.bend + d, y], [side.bend + d, hop[1]]];
  }
  const dir = hop[1] >= n.y ? 1 : -1, x = n.x + d, p0 = [x, n.y + dir * H / 2];
  if (Math.abs(x - hop[0]) < .5) return [p0];
  return [p0, [x, side.bend + d], [hop[0], side.bend + d]];
}

// Direkte Verbindung zweier Bausteine in derselben Zone
export function elbow(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y;
  if (Math.abs(dx) < W - 8 || Math.abs(dy) > Math.abs(dx) * 1.6) {
    const dir = dy >= 0 ? 1 : -1, p0 = [a.x, a.y + dir * H / 2], p3 = [b.x, b.y - dir * H / 2], my = (p0[1] + p3[1]) / 2;
    return [p0, [a.x, my], [b.x, my], p3];
  }
  const dir = dx >= 0 ? 1 : -1, p0 = [a.x + dir * W / 2, a.y], p3 = [b.x - dir * W / 2, b.y], mx = (p0[0] + p3[0]) / 2;
  return [p0, [mx, a.y], [mx, b.y], p3];
}

// SVG-Pfad mit abgerundeten Ecken
export function roundPath(pts, r = 11) {
  const p = [];
  for (const q of pts) { const l = p[p.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > .5) p.push(q); }
  if (!p.length) return '';
  let d = `M${f1(p[0][0])},${f1(p[0][1])}`;
  for (let i = 1; i < p.length - 1; i++) {
    const a = p[i - 1], b = p[i], c = p[i + 1];
    const l1 = Math.hypot(b[0] - a[0], b[1] - a[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const rr = Math.min(r, l1 / 2, l2 / 2);
    d += `L${f1(b[0] - (b[0] - a[0]) / l1 * rr)},${f1(b[1] - (b[1] - a[1]) / l1 * rr)}Q${f1(b[0])},${f1(b[1])} ${f1(b[0] + (c[0] - b[0]) / l2 * rr)},${f1(b[1] + (c[1] - b[1]) / l2 * rr)}`;
  }
  const e = p[p.length - 1];
  return p.length > 1 ? d + `L${f1(e[0])},${f1(e[1])}` : d;
}

export function pointAt(pts, f) {
  const seg = []; let L = 0;
  for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); L += l; }
  let t = L * f;
  for (let i = 0; i < seg.length; i++) {
    if (t <= seg[i] || i === seg.length - 1) { const k = seg[i] ? Math.min(1, t / seg[i]) : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k]; }
    t -= seg[i];
  }
  return pts[0];
}

// Ruhige Beschriftung: auf dem ersten oder letzten Teilstück, das nur dieser Verbindung gehört
export function quietSpot(pts, i) {
  if (pts.length < 2) return pts[0];
  const len = k => Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]), n = pts.length - 2;
  const k = len(0) >= 60 ? 0 : len(n) >= 60 ? n : len(0) >= len(n) ? 0 : n, f = len(k) >= 60 ? .25 + (i % 3) * .25 : .5;
  return [pts[k][0] + (pts[k + 1][0] - pts[k][0]) * f, pts[k][1] + (pts[k + 1][1] - pts[k][1]) * f];
}

/**
 * Berechnet für jede Verbindung den Weg.
 * @returns {Map<string, {pts: number[][], fws: string[], d: string, lane: number, nopath?: boolean}>}
 */
export function computeRoutes(M) {
  const R = new Map(), G = graph(M), cache = {}, used = {};
  const nodes = new Map(M.nodes.map(n => [n.id, n])), fwPos = new Map(M.fws.map(f => [f.id, f]));
  M.conns.forEach(c => {
    const a = nodes.get(c.from), b = nodes.get(c.to);
    if (!a || !b) return;
    const r = a.seg === b.seg ? null : route(G, fwPos, cache, a.seg, b.seg);
    if (!r) { const pts = elbow(a, b); R.set(c.id, {pts, fws: [], d: roundPath(pts), lane: 0, nopath: a.seg !== b.seg}); return; }
    // freie Spur auf allen Firewalls des Wegs, sonst die am wenigsten belegte
    const load = l => Math.max(...r.fws.map(f => (used[f] && used[f][l]) || 0));
    const lane = Number.isInteger(c.lane) ? c.lane : LANES.reduce((best, l) => (load(l) < load(best) ? l : best), LANES[0]);
    r.fws.forEach(f => { used[f] = used[f] || {}; used[f][lane] = (used[f][lane] || 0) + 1; });
    const d = lane * 4, hp = r.hops.map(h => [h.x + d, h.y + d]);
    const sa = r.sa || autoSide(M, a, hp[0]), sb = r.sb || autoSide(M, b, hp[hp.length - 1]);
    const pts = [...attach(a, hp[0], sa, d), ...hp, ...attach(b, hp[hp.length - 1], sb, d).reverse()];
    R.set(c.id, {pts, fws: r.fws, d: roundPath(pts), lane});
  });
  return R;
}

/** Leitet aus Verbindungen und Wegen die Firewall-Regeln ab und hängt die Zusatzregeln an. */
export function buildRules(M, R) {
  const rules = [], cnt = {}, nodes = new Map(M.nodes.map(n => [n.id, n]));
  for (const c of M.conns) {
    const r = R.get(c.id);
    if (!r || !r.fws.length) continue;
    const a = nodes.get(c.from), b = nodes.get(c.to);
    for (const fid of r.fws) {
      const nr = (cnt[fid] = (cnt[fid] || 0) + 10), o = (c.per && c.per[fid]) || {};
      rules.push({id: `${fid}-${nr}`, fw: fid, nr, name: `allow_${slug(a.name)}_to_${slug(b.name)}`, src: a.grp, dst: b.grp, svc: `${c.transport || 'tcp'}/${c.port}`, proto: c.proto, action: 'allow',
        ticket: o.ticket !== undefined ? o.ticket : (c.ticket || null), status: o.status || c.status || 'missing', valid: c.valid || 'unbefristet', conn: c.id, note: c.purpose || ''});
    }
  }
  for (const x of M.extraRules) { const nr = (cnt[x.fw] = (cnt[x.fw] || 0) + 10); rules.push({...x, id: `${x.fw}-${nr}`, nr, extra: x.id, conn: null}); }
  return rules;
}

/** Status einer Verbindung: der schlechteste Status ihrer Regeln. */
export function statusOf(c, R, rules) {
  const r = R.get(c.id);
  if (r && r.nopath) return 'nopath';
  if (!r || !r.fws.length) return 'intra';
  let w = 'ok';
  for (const x of rules) if (x.conn === c.id && RANK[x.status] > RANK[w]) w = x.status;
  return w;
}

export const worst = list => list.reduce((w, s) => (RANK[s] > RANK[w] ? s : w), 'ok');

/** Angaben zu einem Ticket, ergänzt um einen aus den Regeln abgeleiteten Bearbeitungsstand. */
export function ticketInfoOf(M, rules, id) {
  const t = M.tickets[id] || {}, rs = rules.filter(r => r.ticket === id);
  const state = t.state || (rs.some(r => r.status === 'pending') ? 'In Genehmigung' : rs.length && rs.every(r => r.status === 'expired') ? 'Abgelaufen' : rs.length ? 'Umgesetzt' : 'Ohne Regel');
  return {id, title: t.title || 'Freigabe', by: t.by || '—', date: t.date || '—', state, url: t.url || (M.meta.ticketUrl ? M.meta.ticketUrl.replace('{id}', encodeURIComponent(id)) : ''), sys: M.meta.ticketSystem || 'Ticketsystem', rules: rs};
}
