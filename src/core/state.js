// Shared state: the loaded project (M), derived data (R, D) and the UI state (S).
import { emptyProject } from './project.js';
import { W, H } from './catalog.js';
import { computeRoutes, buildRules, statusOf, ticketInfoOf } from './routing.js';
import { tr } from './i18n.js';

export let M = emptyProject();
export const setM = m => { M = m; };

export const R = new Map();        // route per connection: {pts, fws, d, nopath}
export const D = {rules: []};      // firewall rules derived from connections and routes

export const S = {
  view: 'canvas', sel: null, cam: {x: 0, y: 0, k: 1}, fitted: false, tool: 'select',
  layers: {zones: true, plat: true, nodes: true, fws: true, conns: true, labels: false},
  scen: 'all', set: 'gen', stq: '', fwSel: 'all', fwTab: 'rules', fwFilter: 'all', fwQuery: '', ruleSel: null, docSel: null, docEdit: false,
  iso: {th: 32, ph: 38, spread: 0, zoom: 1, px: 0, py: 0, flow: true, labels: true, pick: null},
  ifc: {tab: 'ctx', sel: null, edit: false},   // interfaces: tab, selection {t: 'conn' | 'node', id}, contract being edited
  // expanded sections of the sidebars, by key. The sections of the contract form start out open.
  open: {'ifc.partner': true, 'ifc.support': true, 'ifc.service': true, 'ifc.load': true, 'ifc.data': true, 'ifc.access': true, 'ifc.docs': true}
};

export const nd = id => M.nodes.find(n => n.id === id);
export const fwBy = id => M.fws.find(f => f.id === id);
export const cn = id => M.conns.find(c => c.id === id);
export const areaBy = id => M.areas.find(a => a.id === id);
export const segBy = id => M.segments.find(s => s.id === id) || M.junctions.find(s => s.id === id);
export const segName = id => (segBy(id) || {}).name || tr('core.noZone');
export const isSel = (t, id) => !!S.sel && S.sel.t === t && S.sel.id === id;
export const inRect = (a, x, y) => x >= a.x && x <= a.x + a.w && y >= a.y && y <= a.y + a.h;

// Areas in the order in which they are stacked: from large to small.
// That way an area always lies above the one enclosing it, whatever its kind and whenever it was created.
export const stacked = (areas = M.areas) => [...areas].sort((a, b) => b.w * b.h - a.w * a.h);

// Segment at a position: the smallest zone or subnet containing the point, otherwise the nearest zone
export function segAt(x, y) {
  let best = null, size = Infinity;
  for (const a of M.areas) { if (!a.seg || !inRect(a, x, y)) continue; if (a.w * a.h < size) { size = a.w * a.h; best = a.seg; } }
  if (best) return best;
  let bd = Infinity;
  for (const a of M.areas) {
    if (a.kind !== 'zone') continue;
    const d = Math.hypot(Math.max(a.x - x, 0, x - a.x - a.w), Math.max(a.y - y, 0, y - a.y - a.h));
    if (d < bd) { bd = d; best = a.seg; }
  }
  return best;
}

// Bounding box of the whole model in world coordinates
export function bounds(pad = 0) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const add = (ax, ay, bx, by) => { x0 = Math.min(x0, ax); y0 = Math.min(y0, ay); x1 = Math.max(x1, bx); y1 = Math.max(y1, by); };
  for (const a of M.areas) add(a.x, a.y, a.x + a.w, a.y + a.h);
  for (const n of M.nodes) add(n.x - W / 2, n.y - H / 2, n.x + W / 2, n.y + H / 2);
  for (const f of M.fws) add(f.x - 24, f.y - 24, f.x + 24, f.y + 24);
  if (x0 === Infinity) { x0 = 0; y0 = 0; x1 = 1200; y1 = 760; }
  return {x: x0 - pad, y: y0 - pad, w: x1 - x0 + 2 * pad, h: y1 - y0 + 2 * pad};
}

// Recompute derived data. Call after every change to the model.
export function recompute() {
  R.clear();
  for (const [k, v] of computeRoutes(M)) R.set(k, v);
  D.rules = buildRules(M, R);
}
export const connStatus = c => statusOf(c, R, D.rules);
export const ticketInfo = id => ticketInfoOf(M, D.rules, id);
export const fwsOf = c => (R.get(c.id) || {fws: []}).fws;

// Events: 'load' (different project), 'change' (model changed), 'quiet' (changed, form stays as it is), 'select', 'view'
const subs = new Set();
export const on = fn => { subs.add(fn); return () => subs.delete(fn); };
export const emit = (type, data) => { for (const fn of [...subs]) fn(type, data); };

export function select(t, id) {
  S.sel = t ? {t, id} : null;
  emit('select');
}
