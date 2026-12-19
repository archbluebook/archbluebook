// 3D-Ansicht: dieselben Daten als frei drehbare Parallelprojektion, gezeichnet als SVG.
// Drehung um die Hochachse: 0° = von vorne, 90° = von rechts. Neigung: 0° = Seitenansicht, 90° = Draufsicht.
import { $, $$, esc, clamp, f1 } from '../core/util.js';
import { IC, ico } from '../core/icons.js';
import { TYPES } from '../core/catalog.js';
import { M, S, R, D, nd, fwBy, connStatus, fwsOf, segName, bounds } from '../core/state.js';
import { roundPath } from '../core/routing.js';

export const ISO_VIEWS = {front: [0, 35], iso: [32, 38], top: [0, 90], left: [-90, 35], back: [180, 35], right: [90, 35]};
const IBW = 34, IBD = 22;   // halbe Grundfläche eines Blocks
const wrapDeg = a => ((a + 180) % 360 + 360) % 360 - 180;
// Die 2D-Route endet an der Kartenkante. Im 3D-Bild läuft die Leitung bis unter den Block weiter, damit sie sichtbar angeschlossen ist.
const isoSide = (p, n) => Math.abs(p[0] - n.x) > IBW + 4;
const isoEnd = (p, n) => (isoSide(p, n) ? [n.x, p[1]] : [p[0], n.y]);
const isoPort = (p, n) => (isoSide(p, n) ? [n.x + Math.sign(p[0] - n.x) * IBW, p[1]] : [p[0], n.y + (p[1] >= n.y ? 1 : -1) * IBD]);
let isoCtx = null, isoRaf = 0, isoAnim = 0;

export function renderIso() {
  const svg = $('#iso'), bb = svg.getBoundingClientRect();
  if (!bb.width) return;
  const o = S.iso, th = o.th * Math.PI / 180, ph = o.ph * Math.PI / 180, ct = Math.cos(th), st = Math.sin(th), sp = Math.sin(ph), cp = Math.cos(ph);
  const B = bounds(), CX = B.x + B.w / 2, CY = B.y + B.h / 2, TH = 10, s = o.spread;
  const raw = (x, y, z) => [(x - CX) * ct - (y - CY) * st, ((x - CX) * st + (y - CY) * ct) * sp - z * cp];
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const [x, y] of [[B.x, B.y], [B.x + B.w, B.y], [B.x + B.w, B.y + B.h + 90], [B.x, B.y + B.h + 90]]) for (const z of [0, TH + s + 60]) { const p = raw(x, y, z); x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
  const k = Math.min((bb.width - 48) / (x1 - x0), (bb.height - 72) / (y1 - y0)) * o.zoom;
  const ox = bb.width / 2 + o.px - (x0 + x1) / 2 * k, oy = bb.height / 2 + o.py - (y0 + y1) / 2 * k;
  const pt = (x, y, z) => { const p = raw(x, y, z); return [ox + p[0] * k, oy + p[1] * k]; };
  const P = (x, y, z) => { const p = pt(x, y, z); return f1(p[0]) + ',' + f1(p[1]); };
  const mat = z => `matrix(${(ct * k).toFixed(4)} ${(st * sp * k).toFixed(4)} ${(-st * k).toFixed(4)} ${(ct * sp * k).toFixed(4)} ${(ox - (CX * ct - CY * st) * k).toFixed(2)} ${(oy - ((CX * st + CY * ct) * sp + z * cp) * k).toFixed(2)})`;
  const depth = (x, y) => x * st + y * ct;
  // Sichtbar sind die beiden Seitenflächen, die zum Betrachter zeigen. Das Licht kommt im Bild von links.
  const fx = st >= 0, fy = ct >= 0, shade = v => Math.round(clamp(86 - 16 * v, 60, 100));
  const shx = shade(fx ? ct : -ct), shy = shade(fy ? -st : st);
  const box = (a, b, c, d, z0, z1, cls, attr) => { const X = fx ? c : a, Y = fy ? d : b;
    return `<g class="bx ${cls}" ${attr}><polygon class="f-s" style="--sh:${shy}%" points="${P(a, Y, z0)} ${P(c, Y, z0)} ${P(c, Y, z1)} ${P(a, Y, z1)}"/><polygon class="f-s" style="--sh:${shx}%" points="${P(X, b, z0)} ${P(X, d, z0)} ${P(X, d, z1)} ${P(X, b, z1)}"/><polygon class="f-t" points="${P(a, b, z1)} ${P(c, b, z1)} ${P(c, d, z1)} ${P(a, d, z1)}"/></g>`; };
  // Text auf dem Boden dreht in 90°-Schritten mit, damit er aus jeder Blickrichtung lesbar bleibt
  const ta = -Math.round(o.th / 90) * 90, tr = ta * Math.PI / 180, ux = Math.round(Math.cos(tr)), uy = Math.round(Math.sin(tr)), vx = -uy, vy = ux;
  const fade = f1(clamp((sp - .12) / .22, 0, 1));
  // Bodentext sucht sich in seiner Fläche eine freie Ecke: erst vorne, wo kein Block davor steht, sonst hinten
  const U = (x, y) => x * ux + y * uy, V = (x, y) => x * vx + y * vy;
  const uv = r => { const a = U(r[0], r[1]), b = U(r[2], r[3]), c = V(r[0], r[1]), d = V(r[2], r[3]); return [Math.min(a, b), Math.min(c, d), Math.max(a, b), Math.max(c, d)]; };
  const plates = M.areas.filter(a => a.kind === 'cluster' || a.kind === 'subzone');
  // Hindernisse mit Sichtschatten: was aus der Blickrichtung hinter einem Block liegt, ist im Bild verdeckt
  const cot = cp / Math.max(sp, .25);
  const shadow = (r, hgt) => { const q = uv(r), L = Math.min(hgt * cot, 150), du = U(-st * L, -ct * L), dv = V(-st * L, -ct * L); return [Math.min(q[0], q[0] + du) - 3, Math.min(q[1], q[1] + dv) - 1, Math.max(q[2], q[2] + du) + 3, Math.max(q[3], q[3] + dv) + 1]; };
  const fwDim = f => (f.shape === 'x' ? [8, 30, 44] : f.shape === 'y' ? [30, 8, 44] : [20, 20, 58]);
  const blocks = [...M.nodes.map(n => shadow([n.x - IBW, n.y - IBD, n.x + IBW, n.y + IBD], TYPES[n.type].h)), ...M.fws.map(f => { const [w, d, hh] = fwDim(f); return shadow([f.x - w, f.y - d, f.x + w, f.y + d], hh); })];
  const plateBoxes = plates.map(a => uv([a.x, a.y, a.x + a.w, a.y + a.h]));
  const ftxt = (a, cls, pu, pv, size, cw, str, obst) => {
    const z = uv([a.x, a.y, a.x + a.w, a.y + a.h]), want = Math.min(str.length * cw, z[2] - z[0] - 2 * pu);
    // freie Länge ab der Ecke, bis im Textband das erste Hindernis kommt
    const room = (u, end, v0, v1) => { let m = want; for (const r of obst) { if (v0 >= r[3] || v1 <= r[1]) continue; if (end ? r[0] < u : r[2] > u) m = Math.min(m, end ? u - r[2] : r[0] - u); } return Math.max(0, m); };
    const cand = [[z[0] + pu, z[3] - pv, 0], [z[2] - pu, z[3] - pv, 1], [z[0] + pu, z[1] + pv + size * .74, 0], [z[2] - pu, z[1] + pv + size * .74, 1]].map(c => [...c, room(c[0], c[2], c[1] - size, c[1] + 2)]);
    const c = cand.find(q => q[3] >= want * .68) || cand[2], len = Math.max(c[3], want * .68), fs = f1(size * len / Math.max(1, str.length * cw));
    const x = f1(c[0] * ux + c[1] * vx), y = f1(c[0] * uy + c[1] * vy);
    return `<text class="${cls}" style="font-size:${fs}px;opacity:${fade}${c[2] ? ';text-anchor:end' : ''}" transform="rotate(${ta} ${x} ${y})" x="${x}" y="${y}">${esc(str)}</text>`;
  };
  const gx0 = Math.ceil((B.x - 340) / 100) * 100, gx1 = Math.floor((B.x + B.w + 420) / 100) * 100, gy0 = Math.ceil((B.y - 360) / 100) * 100, gy1 = Math.floor((B.y + B.h + 420) / 100) * 100;
  let h = `<g class="iso-grid" transform="${mat(0)}">`;
  for (let x = gx0; x <= gx1; x += 100) h += `<path d="M${x},${gy0}V${gy1}"/>`;
  for (let y = gy0; y <= gy1; y += 100) h += `<path d="M${gx0},${y}H${gx1}"/>`;
  const fy0 = B.y + B.h + 62;
  h += `</g><g class="iso-front" transform="${mat(0)}" style="opacity:${fade}"><text x="${f1(CX)}" y="${fy0}">VORNE</text><path d="M${f1(CX - 22)},${fy0 + 12}l22,13 22,-13"/></g>`;
  const zones = M.areas.filter(a => a.kind === 'zone').sort((a, b) => depth(a.x + a.w / 2, a.y + a.h / 2) - depth(b.x + b.w / 2, b.y + b.h / 2));
  for (const a of zones) h += box(a.x, a.y, a.x + a.w, a.y + a.h, 0, TH, 'zn', `style="--pc:var(--p-${a.prov})"`);
  h += `<g transform="${mat(TH + s * .5)}">${plates.map(a => `<rect class="iso-plate k-${a.kind}" x="${a.x}" y="${a.y}" width="${a.w}" height="${a.h}" rx="10"/>${ftxt(a, 'iso-pt', 12, 9, 13, 7.2, a.label, blocks)}`).join('')}</g>`;
  h += `<g transform="${mat(TH)}">${zones.map(a => ftxt(a, 'iso-zt', 14, 12, 19, 12.6, a.label.toUpperCase(), [...blocks, ...plateBoxes])).join('')}</g>`;
  const zc = TH + s, pn = nd(o.pick), pf = fwBy(o.pick), hl = new Set();
  if (pn) M.conns.forEach(c => { if (c.from === pn.id || c.to === pn.id) hl.add(c.id); });
  else if (pf) M.conns.forEach(c => { if (fwsOf(c).includes(pf.id)) hl.add(c.id); });
  let low = '', top = '', ports = '';
  for (const c of M.conns) {
    const r = R.get(c.id);
    if (!r || !r.pts.length) continue;
    const a = nd(c.from), b = nd(c.to), p0 = r.pts[0], p1 = r.pts[r.pts.length - 1];
    const d = roundPath([isoEnd(p0, a), ...r.pts, isoEnd(p1, b)]), on = hl.has(c.id), cls = `st-${connStatus(c)}${on ? ' hl' : hl.size ? ' dim' : ''}`;
    const g = `<path class="ie ${cls}" d="${d}"/><path class="ie-f ${cls}" d="${d}"/>`;
    if (on) top += g; else low += g;
    for (const [p, n] of [[p0, a], [p1, b]]) { const q = isoPort(p, n); ports += `<circle class="iso-port ${cls}" cx="${f1(q[0])}" cy="${f1(q[1])}" r="4.2"/>`; }
  }
  h += `<g class="${o.flow ? 'anim' : ''}" transform="${mat(zc + .5)}">${low}${top}${ports}</g>`;
  const items = [], labs = [], up = (w, d) => (w * Math.abs(st) + d * Math.abs(ct)) * sp * k + 5;
  for (const n of M.nodes) {
    const t = TYPES[n.type], z1 = zc + t.h, pick = o.pick === n.id;
    let g = '';
    if (s > 8) { const a = pt(n.x, n.y, TH), b = pt(n.x, n.y, zc); g += `<line class="iso-stem" x1="${f1(a[0])}" y1="${f1(a[1])}" x2="${f1(b[0])}" y2="${f1(b[1])}"/>`; }
    g += box(n.x - IBW, n.y - IBD, n.x + IBW, n.y + IBD, zc, z1, 'nb' + (pick ? ' pick' : ''), `data-n3="${n.id}" style="--bc:var(--c-${t.cat})"`);
    g += `<g transform="${mat(z1)}"><g class="iso-ic" transform="rotate(${ta} ${n.x} ${n.y}) translate(${n.x - 13},${n.y - 13}) scale(1.08)">${IC[t.icon]}</g></g>`;
    items.push({d: depth(n.x, n.y), g});
    labs.push({d: depth(n.x, n.y), p: pt(n.x, n.y, z1), off: up(IBW, IBD), t: n.name, fw: 0, cls: pick ? ' on' : ''});
  }
  for (const f of M.fws) {
    const [w, d2, hh] = fwDim(f), z1 = zc + hh, pick = o.pick === f.id;
    items.push({d: depth(f.x, f.y), g: box(f.x - w, f.y - d2, f.x + w, f.y + d2, zc, z1, 'fb' + (pick ? ' pick' : ''), `data-f3="${f.id}"`)});
    labs.push({d: depth(f.x, f.y), p: pt(f.x, f.y, z1), off: up(w, d2), t: f.name, fw: 1, cls: ' f' + (pick ? ' on' : '')});
  }
  items.sort((a, b) => a.d - b.d);
  // Beschriftungen: vorne zuerst setzen, verdeckte nach oben ausweichen lassen
  let lh = '';
  if (o.labels) {
    const placed = [];
    isoCtx = isoCtx || document.createElement('canvas').getContext('2d');
    labs.sort((a, b) => a.fw - b.fw || b.d - a.d);   // Komponenten vor Firewalls, vorne vor hinten
    for (const l of labs) {
      isoCtx.font = l.fw ? '500 10px "IBM Plex Mono", monospace' : '600 11px "IBM Plex Sans", sans-serif';
      const w = isoCtx.measureText(l.t).width / 2 + 2, x = l.p[0];
      let y = l.p[1] - l.off, n = 0;
      while (n < 5 && placed.some(r => x - w < r[1] && x + w > r[0] && y - 11 < r[3] && y + 1 > r[2])) { y -= 12; n++; }
      placed.push([x - w, x + w, y - 11, y + 1]);
      if (n) lh += `<line class="iso-lead" x1="${f1(x)}" y1="${f1(l.p[1] - l.off + 2)}" x2="${f1(x)}" y2="${f1(y + 1)}"/>`;
      lh += `<text class="iso-lb${l.cls}" x="${f1(x)}" y="${f1(y - 3)}">${esc(l.t)}</text>`;
    }
  }
  svg.innerHTML = h + items.map(i => i.g).join('') + lh;
  const c3 = $('#card3');
  if (pn) c3.innerHTML = `<div class="eyebrow">${esc(TYPES[pn.type].label)} · ${esc(segName(pn.seg))}</div><b style="font:600 16px var(--f-disp)">${esc(pn.name)}</b><span class="hint">${esc(pn.tech)} · ${hl.size} Verbindungen, im Bild hervorgehoben</span><button class="btn" data-go="node:${pn.id}">${ico('canvas')} Im Canvas zeigen</button>`;
  else if (pf) { const rs = D.rules.filter(r => r.fw === pf.id); c3.innerHTML = `<div class="eyebrow">${esc(pf.kind)}</div><b class="mono" style="font-size:14px">${esc(pf.name)}</b><span class="hint">${esc(pf.vendor)} · ${rs.length} Regeln · ${hl.size} Verbindungen laufen hindurch</span><button class="btn" data-go="fw:${pf.id}">${ico('table')} Regelwerk öffnen</button>`; }
  else c3.innerHTML = `<div class="eyebrow">Gleiche Daten, andere Sicht</div><span class="hint">Blöcke sind Komponenten, orangefarbene Wände sind Firewalls. Die Punkte laufen in Flussrichtung, gelb und rot markieren offene Freigaben. Ein Klick auf einen Block hebt seine Verbindungen hervor.</span><button class="btn" data-cmd="export-png">${ico('download')} Bild als PNG</button>`;
  isoSync();
}
function isoSync() {
  const o = S.iso, r = Math.round(o.th), deg = v => String(v).replace('-', '−') + '°';
  $('#iso-rot').value = r; $('#iso-tilt').value = Math.round(o.ph);
  $('#iso-rot-o').textContent = deg(Math.abs(r) === 180 ? 180 : r); $('#iso-tilt-o').textContent = deg(Math.round(o.ph));
  $('#iso-zoom').textContent = Math.round(o.zoom * 100) + ' %';
  $$('[data-v3]').forEach(b => { const v = ISO_VIEWS[b.dataset.v3]; b.setAttribute('aria-pressed', Math.abs(wrapDeg(o.th - v[0])) < .6 && Math.abs(o.ph - v[1]) < .6); });
}
const isoSchedule = () => { if (!isoRaf) isoRaf = requestAnimationFrame(() => { isoRaf = 0; renderIso(); }); };
// Blickrichtung weich anfahren, auf dem kürzeren Drehweg
function isoTo(th, ph, reset) {
  cancelAnimationFrame(isoAnim);
  const o = S.iso, a0 = o.th, p0 = o.ph, da = wrapDeg(th - a0), z0 = o.zoom, px = o.px, py = o.py, t0 = performance.now();
  const dur = matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden ? 0 : 420;
  const step = now => {
    const t = dur ? clamp((now - t0) / dur, 0, 1) : 1, e = 1 - Math.pow(1 - t, 3);
    o.th = t === 1 ? wrapDeg(th) : wrapDeg(a0 + da * e); o.ph = p0 + (ph - p0) * e;
    if (reset) { o.zoom = z0 + (1 - z0) * e; o.px = px * (1 - e); o.py = py * (1 - e); }
    renderIso();
    if (t < 1) isoAnim = requestAnimationFrame(step);
  };
  step(t0);
}
function isoZoom(f, mx, my) {
  const o = S.iso, bb = $('#iso').getBoundingClientRect(), z = clamp(o.zoom * f, .6, 6);
  f = z / o.zoom;
  if (mx == null) { mx = bb.width / 2; my = bb.height / 2; }
  o.px = (mx - bb.width / 2) * (1 - f) + o.px * f; o.py = (my - bb.height / 2) * (1 - f) + o.py * f; o.zoom = z;
  isoSchedule();
}

export function initIso() {
  const el = $('#iso');
  let drag = null;
  el.addEventListener('pointerdown', e => {
    cancelAnimationFrame(isoAnim);
    drag = {x: e.clientX, y: e.clientY, th: S.iso.th, ph: S.iso.ph, px: S.iso.px, py: S.iso.py, pan: e.shiftKey || e.button > 0, moved: false, t: e.target};
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
    if (!drag.moved) return;
    el.classList.add('drag');
    if (drag.pan) { S.iso.px = drag.px + dx; S.iso.py = drag.py + dy; }
    else { S.iso.th = wrapDeg(drag.th - dx * .35); S.iso.ph = clamp(drag.ph + dy * .25, 0, 90); }
    isoSchedule();
  });
  const up = e => {
    const d = drag; drag = null;
    el.classList.remove('drag');
    if (!d || d.moved || e.type === 'pointercancel') return;
    const b = d.t.closest ? d.t.closest('[data-n3],[data-f3]') : null;
    S.iso.pick = b ? (b.dataset.n3 || b.dataset.f3) : null; renderIso();
  };
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('contextmenu', e => e.preventDefault());
  el.addEventListener('dblclick', () => isoTo(ISO_VIEWS.iso[0], ISO_VIEWS.iso[1], true));
  el.addEventListener('wheel', e => { e.preventDefault(); const r = el.getBoundingClientRect(); isoZoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), e.clientX - r.left, e.clientY - r.top); }, {passive: false});
  $('#iso-spread').addEventListener('input', e => { S.iso.spread = +e.target.value; isoSchedule(); });
  $('#iso-rot').addEventListener('input', e => { cancelAnimationFrame(isoAnim); S.iso.th = wrapDeg(+e.target.value); isoSchedule(); });
  $('#iso-tilt').addEventListener('input', e => { cancelAnimationFrame(isoAnim); S.iso.ph = +e.target.value; isoSchedule(); });
  $('#iso-flow').addEventListener('change', e => { S.iso.flow = e.target.checked; renderIso(); });
  $('#iso-lbl').addEventListener('change', e => { S.iso.labels = e.target.checked; renderIso(); });
  $('[data-z3="fit"]').innerHTML = ico('fit');
  document.addEventListener('click', e => {
    let b;
    if ((b = e.target.closest('[data-v3]'))) { const v = ISO_VIEWS[b.dataset.v3]; isoTo(v[0], v[1], true); }
    else if ((b = e.target.closest('[data-z3]'))) { const z = b.dataset.z3; if (z === 'fit') isoTo(S.iso.th, S.iso.ph, true); else isoZoom(z === '+' ? 1.25 : .8); }
  });
}
