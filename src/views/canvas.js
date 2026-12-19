// Canvas: Zeichenfläche mit Zonen, Bausteinen, Firewalls und Verbindungen. Zeichnen und Bedienung.
import { $, $$, esc, cut, clamp, f1, snap } from '../core/util.js';
import { IC, ico } from '../core/icons.js';
import { TYPES, PROV, ST, W, H, roleOf } from '../core/catalog.js';
import { SETS, setGroups, stencil, stencilLabel, stencilLook, searchStencils } from '../core/palette.js';
import { M, S, R, D, nd, fwBy, cn, areaBy, isSel, select, recompute, connStatus, bounds, fwsOf, segName, stacked } from '../core/state.js';
import { pointAt, quietSpot, worst } from '../core/routing.js';
import * as act from '../core/actions.js';
import { renderInsp } from './inspector.js';

const OPEN = ['pending', 'missing', 'undoc', 'nopath'];
let world, cv;

/* ---------- Zeichnen ---------- */
function hlSets() {
  const conns = new Set(), nodes = new Set(), fws = new Set();
  const add = c => { conns.add(c.id); nodes.add(c.from); nodes.add(c.to); fwsOf(c).forEach(f => fws.add(f)); };
  const s = S.sel;
  let active = false;
  if (s && s.t === 'node') { nodes.add(s.id); M.conns.filter(c => c.from === s.id || c.to === s.id).forEach(add); active = conns.size > 0; }
  else if (s && s.t === 'conn') { const c = cn(s.id); if (c) { add(c); active = true; } }
  else if (s && s.t === 'fw') { fws.add(s.id); M.conns.filter(c => fwsOf(c).includes(s.id)).forEach(add); active = true; }
  else if (!s && S.scen !== 'all') {
    const sc = M.scenarios.find(x => x.id === S.scen);
    const list = S.scen === 'open' ? M.conns.filter(c => OPEN.includes(connStatus(c))) : sc ? sc.conns.map(cn).filter(Boolean) : [];
    list.forEach(add); active = true;
  }
  return {active, conns, nodes, fws};
}
// Farbe einer Fläche: der Anbieter der Zone, sonst der Anbieter ihrer Rolle (Resource Group -> Azure)
const provOf = a => a.prov || (roleOf(a) || {}).prov || 'onprem';
const areaStyle = a => `style="--pc:var(--p-${provOf(a)});--pt:${(PROV[provOf(a)] || {}).pt || '#fff'}"`;
// Marke im Kopf einer Fläche, etwa „RESOURCE GROUP“. Liefert das SVG und die Stelle, an der der Titel beginnt.
function badge(a, x) {
  const ro = roleOf(a);
  if (!ro) return ['', x];
  const bw = ro.short.length * 6.6 + 12;
  return [`<rect class="ar-badge" x="${x}" y="${a.y + 8}" width="${f1(bw)}" height="17" rx="4"/><text class="ar-badge-t" x="${f1(x + bw / 2)}" y="${a.y + 20}">${ro.short}</text>`, x + bw + 8];
}
function areaBox(a) {
  const r = a.kind === 'zone' ? 14 : a.kind === 'ns' ? 8 : 11;
  return `<g class="ar ar-${a.kind} p-${a.prov || 'x'}${isSel('area', a.id) ? ' sel' : ''}" data-area="${a.id}" ${areaStyle(a)}><rect class="ar-box" x="${a.x}" y="${a.y}" width="${a.w}" height="${a.h}" rx="${r}"/><rect class="ar-grip" data-grip="${a.id}" x="${a.x}" y="${a.y}" width="${a.w}" height="${a.kind === 'ns' ? 22 : 32}" rx="${r}"/></g>`;
}
function areaLabel(a) {
  if (a.kind === 'zone') {
    const P = PROV[a.prov] || PROV.other, bw = P.short.length * 6.6 + 12, tx = a.x + 12 + bw + 8, title = a.label.toUpperCase();
    const sub = a.inline ? `<text class="ar-sub" x="${tx + title.length * 8.7 + 12}" y="${a.y + 24}">${esc(a.sub)}</text>` : `<text class="ar-sub" x="${a.x + 13}" y="${a.y + 42}">${esc(a.sub)}</text>`;
    return `<g class="al al-zone" ${areaStyle(a)}><rect class="ar-badge" x="${a.x + 12}" y="${a.y + 11}" width="${bw}" height="17" rx="4"/><text class="ar-badge-t" x="${a.x + 12 + bw / 2}" y="${a.y + 23}">${P.short}</text><text class="ar-title" x="${tx}" y="${a.y + 24.5}">${esc(title)}</text>${sub}</g>`;
  }
  const sub = `<text class="ar-sub" x="${a.x + a.w - 10}" y="${a.y + 20.5}" text-anchor="end">${esc(a.sub)}</text>`;
  if (a.kind === 'cluster') { const [b, tx] = badge(a, a.x + 34); return `<g class="al al-cluster" ${areaStyle(a)}><g class="ar-cicon" transform="translate(${a.x + 10},${a.y + 7}) scale(.78)">${IC.cluster}</g>${b}<text class="ar-ctitle" x="${f1(tx)}" y="${a.y + 20.5}">${esc(a.label)}</text>${sub}</g>`; }
  if (a.kind === 'subzone') { const [b, tx] = badge(a, a.x + 10); return `<g class="al al-subzone" ${areaStyle(a)}>${b}<text class="ar-title" style="font-size:11.5px" x="${f1(b ? tx : a.x + 12)}" y="${a.y + 21}">${esc(a.label.toUpperCase())}</text>${sub}</g>`; }
  if (a.kind === 'group') { const [b, tx] = badge(a, a.x + 10); return `<g class="al al-group" ${areaStyle(a)}>${b}<text class="ar-ctitle" x="${f1(b ? tx : a.x + 12)}" y="${a.y + 20.5}">${esc(a.label)}</text>${sub}</g>`; }
  return `<g class="al al-ns"><text class="ar-ns-t" x="${a.x + 8}" y="${a.y + 15}">${esc(a.label)}</text></g>`;
}
function nodeSVG(n, rel) {
  const t = TYPES[n.type] || TYPES.service;
  return `<g class="nd${n.ext ? ' ext' : ''}${isSel('node', n.id) ? ' sel' : ''}${rel ? ' rel' : ''}" data-node="${n.id}" transform="translate(${n.x - W / 2},${n.y - H / 2})" style="--cc:var(--c-${t.cat})"><rect class="nd-box" width="${W}" height="${H}" rx="9"/><rect class="nd-ic" x="7" y="7" width="30" height="30" rx="7"/><g class="nd-icon" transform="translate(10,10)">${IC[t.icon]}</g><text class="nd-name" x="45" y="19.5">${esc(cut(n.name, 17))}</text><text class="nd-tech" x="45" y="33">${esc(cut(n.tech || t.label, 22))}</text><circle class="nd-handle" data-handle="${n.id}" cx="${W}" cy="${H / 2}" r="6.5"/></g>`;
}
function fwSVG(f, rel) {
  const w = worst(D.rules.filter(r => r.fw === f.id).map(r => r.status));
  const lw = f.name.length * 6.1 + 12, [lx, ly, an] = f.lbl, rx = an === 'e' ? lx - lw : an === 'm' ? lx - lw / 2 : lx;
  return `<g class="fw${isSel('fw', f.id) ? ' sel' : ''}${rel ? ' rel' : ''}" data-fw="${f.id}" transform="translate(${f.x},${f.y})"><rect class="fw-box" x="-20" y="-20" width="40" height="40" rx="8"/><g class="fw-icon" transform="translate(-12,-12)">${IC.firewall}</g>${w !== 'ok' ? `<circle class="fw-dot" cx="18" cy="-18" r="5.5" fill="var(--${ST[w].c})"/>` : ''}<g class="fw-lbl"><rect x="${rx}" y="${ly - 9}" width="${lw}" height="18" rx="5"/><text x="${rx + 6}" y="${ly + 3.5}">${esc(f.name)}</text></g></g>`;
}
// Legende als eine Zeile unter der Zeichnung, damit sie auch im Export steht.
// Sie erklärt Linien und das Firewall-Zeichen: Solange es weder Verbindungen noch Firewalls gibt, fehlt sie,
// und sie nennt nur, was in der Zeichnung vorkommt.
const LEGEND = [['st-ok', 'Freigabe umgesetzt', ['ok']], ['st-pending', 'beantragt', ['pending']], ['st-missing', 'Ticket fehlt', ['missing', 'undoc']], ['st-expired', 'abgelaufen', ['expired']],
  ['st-nopath', 'kein Übergang', ['nopath']], ['st-intra', 'zonenintern', ['intra']]];
const LEGEND_GAP = 64;   // Abstand zur Zeichnung
function legendRows() {
  const seen = new Set(M.conns.map(connStatus));
  return LEGEND.filter(l => l[2].some(s => seen.has(s)));
}
/** Platz, den die Legende unter der Zeichnung braucht. 0, wenn es keine gibt. */
export const legendSpace = () => (legendRows().length || M.fws.length ? LEGEND_GAP + 20 : 0);
function legendSVG() {
  const rows = legendRows();
  if (!rows.length && !M.fws.length) return '';
  const b = bounds();
  let x = 78, h = '';
  for (const [cls, label] of rows) { h += `<g class="${cls}"><path class="ed-line" d="M${x},0H${x + 30}"/></g><text class="lg-l" x="${x + 38}" y="4">${label}</text>`; x += 52 + label.length * 5.9; }
  if (M.fws.length) h += `<rect class="fw-box" x="${x}" y="-8" width="16" height="16" rx="4"/><text class="lg-l" x="${x + 24}" y="4">Firewall, Security Group</text>`;
  return `<g class="legend" transform="translate(${b.x + 4},${b.y + b.h + LEGEND_GAP})"><text class="lg-t" y="4">LEGENDE</text>${h}</g>`;
}
function handles(a) {
  const s = clamp(9 / S.cam.k, 5, 30), mx = a.x + a.w / 2, my = a.y + a.h / 2, x1 = a.x + a.w, y1 = a.y + a.h;
  const pts = {nw: [a.x, a.y], n: [mx, a.y], ne: [x1, a.y], e: [x1, my], se: [x1, y1], s: [mx, y1], sw: [a.x, y1], w: [a.x, my]};
  return Object.entries(pts).map(([d, [x, y]]) => `<rect class="rz rz-${d}" data-rz="${d}" x="${f1(x - s / 2)}" y="${f1(y - s / 2)}" width="${f1(s)}" height="${f1(s)}" rx="${f1(s / 4)}"/>`).join('');
}

export function renderCanvas() {
  const {active, conns, nodes, fws} = hlSets();
  world.classList.toggle('has-sel', active);
  const empty = !M.areas.length && !M.nodes.length && !M.fws.length;
  $('#cv-empty').hidden = !empty;
  const areas = stacked();
  $('#g-areas').innerHTML = areas.map(areaBox).join('') + legendSVG();
  $('#g-alabels').innerHTML = areas.map(areaLabel).join('');
  let top = '', back = '', front = '', i = 0;
  for (const c of M.conns) {
    const r = R.get(c.id);
    if (!r) continue;
    const st = connStatus(c), hl = conns.has(c.id);
    const mk = st === 'pending' ? 'pend' : ['missing', 'undoc', 'nopath'].includes(st) ? 'miss' : hl ? 'acc' : 'edge';
    const g = `<g class="ed st-${st}${hl ? ' hl' : ''}" data-conn="${c.id}"><path class="ed-hit" d="${r.d}"/><path class="ed-line" d="${r.d}" marker-end="url(#mk-${mk})"/>${hl && active ? `<path class="ed-flow" d="${r.d}"/>` : ''}</g>`;
    if (hl) front += g; else back += g;
    if ((hl && active) || S.layers.labels) {
      const loud = hl && active, txt = `${c.proto} · ${c.port}`, w = txt.length * 6.1 + 12;
      const p = loud ? pointAt(r.pts, S.sel && S.sel.t !== 'conn' ? .3 + (i++ % 5) * .1 : .5) : quietSpot(r.pts, i++);
      top += `<g class="el${loud ? '' : ' q'}" transform="translate(${f1(p[0])},${f1(p[1])})"><rect x="${-w / 2}" y="-9" width="${w}" height="18" rx="5"/><text y="3.5">${esc(txt)}</text></g>`;
    }
  }
  const sa = S.sel && S.sel.t === 'area' ? areaBy(S.sel.id) : null;
  $('#g-edges').innerHTML = back + front;
  $('#g-fws').innerHTML = M.fws.map(f => fwSVG(f, fws.has(f.id))).join('');
  $('#g-nodes').innerHTML = M.nodes.map(n => nodeSVG(n, nodes.has(n.id))).join('');
  $('#g-top').innerHTML = top + (sa ? handles(sa) : '');
  for (const k of ['zones', 'plat', 'nodes', 'fws', 'conns']) world.classList.toggle('hide-' + k, !S.layers[k]);
  renderMini();
}
function renderMini() {
  const r = cv.getBoundingClientRect(), k = S.cam.k || 1, b = bounds(20);
  const vx = -S.cam.x / k, vy = -S.cam.y / k, vw = r.width / k, vh = r.height / k, sw = Math.max(b.w, b.h) / 200;
  const mini = $('#mini');
  mini.setAttribute('viewBox', `${f1(b.x)} ${f1(b.y)} ${f1(b.w)} ${f1(b.h)}`);
  mini.innerHTML = M.areas.filter(a => a.kind === 'zone').map(a => `<rect x="${a.x}" y="${a.y}" width="${a.w}" height="${a.h}" rx="12" fill="color-mix(in srgb,var(--p-${a.prov}) 30%,var(--panel))" stroke="var(--p-${a.prov})" stroke-width="${f1(sw * .6)}"/>`).join('')
    + M.nodes.map(n => `<rect x="${n.x - 40}" y="${n.y - 14}" width="80" height="28" rx="6" fill="var(--ink-2)"/>`).join('')
    + `<rect x="${f1(vx)}" y="${f1(vy)}" width="${f1(vw)}" height="${f1(vh)}" fill="color-mix(in srgb,var(--accent) 12%,transparent)" stroke="var(--accent)" stroke-width="${f1(sw)}" rx="8"/>`;
}
function applyCam() {
  const {x, y, k} = S.cam;
  world.setAttribute('transform', `translate(${f1(x)},${f1(y)}) scale(${k.toFixed(4)})`);
  $('#dots').setAttribute('patternTransform', `translate(${f1(x)},${f1(y)}) scale(${k.toFixed(4)})`);
  const z = $('#zoomv'); if (z) z.textContent = Math.round(k * 100) + ' %';
  renderMini();
}
export function fit() {
  const r = cv.getBoundingClientRect();
  if (!r.width) return;
  const b = bounds(10), bw = b.w, bh = b.h + legendSpace(), padT = 52, padB = 58, pad = 18;
  const k = clamp(Math.min((r.width - 2 * pad) / bw, (r.height - padT - padB) / bh), .15, 1.6);
  S.cam = {k, x: (r.width - bw * k) / 2 - b.x * k, y: padT + Math.min(24, (r.height - padT - padB - bh * k) / 2) - b.y * k};
  S.fitted = true;
  applyCam();
}
const toWorld = (cx, cy) => { const r = cv.getBoundingClientRect(); return [(cx - r.left - S.cam.x) / S.cam.k, (cy - r.top - S.cam.y) / S.cam.k]; };
function zoomAt(cx, cy, f) {
  const r = cv.getBoundingClientRect(), px = cx - r.left, py = cy - r.top, k0 = S.cam.k, k1 = clamp(k0 * f, .15, 3);
  S.cam.x = px - (px - S.cam.x) * k1 / k0; S.cam.y = py - (py - S.cam.y) * k1 / k0; S.cam.k = k1;
  applyCam();
  if (S.sel && S.sel.t === 'area') renderCanvas();   // Griffe behalten ihre Größe auf dem Bildschirm
}

/* ---------- Leisten und Palette ---------- */
export function renderScen() {
  const b = (k, l) => `<button class="sc" data-scen="${k}" aria-pressed="${S.scen === k && !S.sel}">${esc(l)}</button>`;
  $('#scen').innerHTML = '<span class="eyebrow">Szenario</span>' + b('all', 'Alle') + M.scenarios.map(s => b(s.id, s.label)).join('') + b('open', 'Offene Freigaben');
}
export function renderTools() {
  const tl = (k, icon, label, key) => `<button class="tl" data-tool="${k}" aria-pressed="${S.tool === k}" title="${label} (${key})" aria-label="${label}">${ico(icon)}</button>`;
  $('#tools').innerHTML = tl('select', 'cursor', 'Auswahl', 'V') + tl('hand', 'hand', 'Verschieben', 'H') + tl('connect', 'link', 'Verbinden', 'C')
    + '<span class="sep"></span><button class="tl" data-zoom="-" title="Verkleinern" aria-label="Verkleinern">−</button><span class="zoomv" id="zoomv"></span><button class="tl" data-zoom="+" title="Vergrößern" aria-label="Vergrößern">+</button>'
    + `<button class="tl" data-zoom="fit" title="Alles einpassen" aria-label="Alles einpassen">${ico('fit')}</button><span class="sep"></span><button class="tl" data-cmd="help" title="Bedienung" aria-label="Bedienung">?</button>`;
  cv.classList.toggle('tool-hand', S.tool === 'hand'); cv.classList.toggle('tool-connect', S.tool === 'connect');
  applyCam();
}
// Ein Satz für die Bedienung als Tooltip statt als stehender Hinweis
const stencilTip = it => (Array.isArray(it) ? `${it[2] || TYPES[it[0]].label}. Auf die Zeichenfläche ziehen oder anklicken.`
  : it.k === 'fw' ? 'Zwischen zwei Zonen oder auf den Rand eines Teilnetzes ziehen: Der Übergang entsteht mit.'
  : it.k === 'zone' || it.k === 'subzone' ? 'Auf die Zeichenfläche ziehen. Ein eigenes Netzsegment: Verbindungen hinein und hinaus brauchen einen Übergang.'
  : 'Auf die Zeichenfläche ziehen. Ordnet nur, ohne eigenes Netzsegment.');
export function renderPalette() {
  $('#sets').innerHTML = Object.entries(SETS).map(([k, v]) => `<option value="${k}"${S.set === k ? ' selected' : ''}>${v.label}</option>`).join('');
  const q = S.stq.trim(), groups = q ? searchStencils(q) : setGroups(S.set);
  $('#stencils').innerHTML = groups.map(([label, items]) => `<div class="st-g">${esc(label)}</div>` + items.map(([ref, it]) => { const [icon, color] = stencilLook(it);
    return `<button class="st" data-st="${ref}" title="${esc(stencilTip(it))}" style="--cc:var(--${color})"><i>${ico(icon)}</i><span>${esc(stencilLabel(it))}</span></button>`; }).join('')).join('')
    || '<span class="hint">Nichts gefunden.</span>';
  const L = [['zones', 'Zonen und Netze'], ['plat', 'Gruppen und Cluster'], ['fws', 'Firewalls'], ['nodes', 'Komponenten'], ['conns', 'Verbindungen'], ['labels', 'Protokoll und Port']];
  $('#layers').innerHTML = L.map(([k, l]) => `<button class="layer" data-layer="${k}" aria-pressed="${S.layers[k]}">${ico(S.layers[k] ? 'eye' : 'eyeoff')}<span class="lname">${l}</span></button>`).join('');
}
function addStencil(it, x, y) {
  if (Array.isArray(it)) act.addNode(it, x, y);
  else if (it.k === 'fw') act.addFw(x, y, it);
  else act.addArea(it.k, it.prov, x, y, it.role);
}

/** Zeichnet die ganze Canvas-Ansicht. */
export function renderCanvasView() {
  if (!S.fitted) fit();
  renderCanvas(); renderInsp(); renderScen(); renderPalette();
  cv.setAttribute('aria-label', `Architekturdiagramm ${M.meta.name} mit Netzwerkzonen, Komponenten, Firewalls und Verbindungen`);
}

/* ---------- Bedienung ---------- */
export function initCanvas() {
  world = $('#world'); cv = $('#cv');
  let drag = null, raf = 0;
  const schedule = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; recompute(); renderCanvas(); }); };

  cv.addEventListener('pointerdown', e => {
    if (e.button > 1) return;
    const t = e.target, q = s => t.closest(s);
    const rz = q('[data-rz]'), h = q('[data-handle]'), n = q('[data-node]'), f = q('[data-fw]'), c = q('[data-conn]'), grip = q('[data-grip]'), a = q('[data-area]');
    const [wx, wy] = toWorld(e.clientX, e.clientY);
    const pan = () => ({t: 'pan', sx: e.clientX, sy: e.clientY, cx: S.cam.x, cy: S.cam.y, area: a ? a.dataset.area : null, moved: false});
    if (S.tool === 'hand' || e.button === 1) drag = {...pan(), area: null, moved: true};
    else if (rz && S.sel && S.sel.t === 'area') { const o = areaBy(S.sel.id); drag = {t: 'resize', id: o.id, dir: rz.dataset.rz, box: {x: o.x, y: o.y, w: o.w, h: o.h}, before: act.dragStart(), moved: false}; }
    else if (h || (S.tool === 'connect' && n)) drag = {t: 'conn', from: h ? h.dataset.handle : n.dataset.node};
    else if (n) { const o = nd(n.dataset.node); drag = {t: 'node', id: o.id, ox: wx - o.x, oy: wy - o.y, before: act.dragStart(), seg: o.seg, moved: false}; if (!isSel('node', o.id)) select('node', o.id); }
    else if (f) { const o = fwBy(f.dataset.fw); drag = {t: 'fw', id: o.id, ox: wx - o.x, oy: wy - o.y, before: act.dragStart(), moved: false}; if (!isSel('fw', o.id)) select('fw', o.id); }
    else if (c) { select('conn', c.dataset.conn); return; }
    else if (grip || (a && isSel('area', a.dataset.area))) {
      const o = areaBy((grip || a).dataset[grip ? 'grip' : 'area']), ct = act.areaContent(o);
      drag = {t: 'area', id: o.id, wx, wy, before: act.dragStart(), moved: false, areas: [o, ...ct.areas].map(x => [x, x.x, x.y]), nodes: ct.nodes.map(x => [x, x.x, x.y]), fws: ct.fws.map(x => [x, x.x, x.y])};
    }
    else drag = pan();
    cv.setPointerCapture(e.pointerId);
    e.preventDefault();
  });
  cv.addEventListener('pointermove', e => {
    if (!drag) return;
    const [wx, wy] = toWorld(e.clientX, e.clientY);
    if (drag.t === 'pan') {
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.moved = true;
      if (drag.moved) { S.cam.x = drag.cx + dx; S.cam.y = drag.cy + dy; applyCam(); }
    } else if (drag.t === 'node' || drag.t === 'fw') {
      const o = drag.t === 'node' ? nd(drag.id) : fwBy(drag.id), nx = snap(wx - drag.ox), ny = snap(wy - drag.oy);
      if (nx === o.x && ny === o.y) return;
      if (drag.t === 'fw') act.moveFw(o, nx, ny); else { o.x = nx; o.y = ny; }
      drag.moved = true; schedule();
    } else if (drag.t === 'area') {
      const dx = snap(wx - drag.wx), dy = snap(wy - drag.wy);
      if (!drag.moved && !dx && !dy) return;
      for (const [o, x, y] of drag.areas) { o.x = x + dx; o.y = y + dy; }
      for (const [o, x, y] of drag.nodes) { o.x = x + dx; o.y = y + dy; }
      for (const [o, x, y] of drag.fws) act.moveFw(o, x + dx, y + dy);
      drag.moved = true; schedule();
    } else if (drag.t === 'resize') {
      const o = areaBy(drag.id), b = drag.box, d = drag.dir, minW = 90, minH = 60;
      let x0 = b.x, y0 = b.y, x1 = b.x + b.w, y1 = b.y + b.h;
      if (d.includes('w')) x0 = Math.min(snap(wx), x1 - minW);
      if (d.includes('e')) x1 = Math.max(snap(wx), x0 + minW);
      if (d.includes('n')) y0 = Math.min(snap(wy), y1 - minH);
      if (d.includes('s')) y1 = Math.max(snap(wy), y0 + minH);
      if (o.x === x0 && o.y === y0 && o.w === x1 - x0 && o.h === y1 - y0) return;
      Object.assign(o, {x: x0, y: y0, w: x1 - x0, h: y1 - y0});
      drag.moved = true; schedule();
    } else if (drag.t === 'conn') {
      const a = nd(drag.from), el = document.elementFromPoint(e.clientX, e.clientY), n = el && el.closest ? el.closest('[data-node]') : null;
      drag.over = n && n.dataset.node !== drag.from ? n.dataset.node : null;
      const b = drag.over ? nd(drag.over) : null;
      $('#g-top').innerHTML = `<path class="rubber" d="M${a.x + W / 2},${a.y}L${b ? b.x : f1(wx)},${b ? b.y : f1(wy)}"/>`;
      $$('.nd.drop').forEach(x => x.classList.remove('drop'));
      if (n && drag.over) n.classList.add('drop');
    }
  });
  const endDrag = () => {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.t === 'pan' && !d.moved) select(d.area ? 'area' : null, d.area);
    else if (d.t === 'node' && d.moved) { const o = nd(d.id); act.dragEnd(d.before, () => (o.seg !== d.seg ? `${o.name} liegt jetzt in ${segName(o.seg)}.` : '')); }
    else if (d.t === 'fw' && d.moved) act.dragEnd(d.before, '');
    else if (d.t === 'area') { if (d.moved) act.dragEnd(d.before, () => `${areaBy(d.id).label} verschoben.`); else if (!isSel('area', d.id)) select('area', d.id); }
    else if (d.t === 'resize' && d.moved) act.dragEnd(d.before, () => `Größe von ${areaBy(d.id).label} geändert.`);
    else if (d.t === 'conn') { if (d.over) act.addConn(d.from, d.over); else renderCanvas(); }
  };
  cv.addEventListener('pointerup', endDrag);
  cv.addEventListener('pointercancel', endDrag);
  cv.addEventListener('wheel', e => {
    e.preventDefault();
    const dy = e.deltaMode ? e.deltaY * 32 : e.deltaY;
    zoomAt(e.clientX, e.clientY, Math.exp(-clamp(dy, -120, 120) * (e.ctrlKey ? .01 : .0022)));
  }, {passive: false});
  $('#mini').addEventListener('click', e => {
    const r = e.currentTarget.getBoundingClientRect(), b = bounds(20);
    const sc = Math.min(r.width / b.w, r.height / b.h), ox = (r.width - b.w * sc) / 2, oy = (r.height - b.h * sc) / 2;
    const wx = b.x + (e.clientX - r.left - ox) / sc, wy = b.y + (e.clientY - r.top - oy) / sc, c = cv.getBoundingClientRect();
    S.cam.x = c.width / 2 - wx * S.cam.k; S.cam.y = c.height / 2 - wy * S.cam.k; applyCam();
  });

  // Palette: ziehen oder klicken
  let pd = null;
  $('#stencils').addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-st]'); if (!b) return;
    const it = stencil(b.dataset.st); if (!it) return;
    pd = {it, label: stencilLabel(it), sx: e.clientX, sy: e.clientY, ghost: null};
    e.preventDefault();
  });
  window.addEventListener('pointermove', e => {
    if (!pd) return;
    if (!pd.ghost && Math.hypot(e.clientX - pd.sx, e.clientY - pd.sy) > 5) { pd.ghost = document.createElement('div'); pd.ghost.className = 'ghost'; pd.ghost.textContent = pd.label; document.body.appendChild(pd.ghost); }
    if (pd.ghost) { pd.ghost.style.left = e.clientX + 'px'; pd.ghost.style.top = e.clientY + 'px'; }
  });
  window.addEventListener('pointerup', e => {
    if (!pd) return;
    const p = pd; pd = null;
    const r = cv.getBoundingClientRect();
    if (p.ghost) {
      p.ghost.remove();
      if (e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) addStencil(p.it, ...toWorld(e.clientX, e.clientY));
    } else {
      const k = (M.nodes.length + M.areas.length + M.fws.length) % 6;
      addStencil(p.it, ...toWorld(r.left + r.width / 2 + k * 14, r.top + r.height / 2 + k * 14));
    }
  });

  window.addEventListener('keydown', e => {
    if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) || S.view !== 'canvas' || document.querySelector('dialog[open]')) return;
    const k = e.key.toLowerCase(), mod = e.metaKey || e.ctrlKey;
    if (mod && k === 'd' && S.sel && S.sel.t === 'node') { act.duplicateNode(S.sel.id); e.preventDefault(); return; }
    if (mod) return;
    if (k === 'delete' || k === 'backspace') { act.removeSel(); e.preventDefault(); }
    else if (k === 'escape') select(null);
    else if (k === 'v' || k === 'h' || k === 'c') { S.tool = {v: 'select', h: 'hand', c: 'connect'}[k]; renderTools(); }
    else if (k.startsWith('arrow') && S.sel && S.sel.t !== 'conn') {
      const st = e.shiftKey ? 20 : 5, dx = k === 'arrowleft' ? -st : k === 'arrowright' ? st : 0, dy = k === 'arrowup' ? -st : k === 'arrowdown' ? st : 0, before = act.dragStart();
      if (S.sel.t === 'node') { const o = nd(S.sel.id); o.x += dx; o.y += dy; }
      else if (S.sel.t === 'fw') { const o = fwBy(S.sel.id); act.moveFw(o, o.x + dx, o.y + dy); }
      else { const o = areaBy(S.sel.id), ct = act.areaContent(o); [o, ...ct.areas, ...ct.nodes].forEach(x => { x.x += dx; x.y += dy; }); ct.fws.forEach(x => act.moveFw(x, x.x + dx, x.y + dy)); }
      act.dragEnd(before, '');
      e.preventDefault();
    }
  });

  document.addEventListener('click', e => {
    const q = s => e.target.closest(s);
    let b;
    if ((b = q('[data-scen]'))) { S.scen = b.dataset.scen; select(null); }
    else if ((b = q('[data-tool]'))) { S.tool = b.dataset.tool; renderTools(); }
    else if ((b = q('[data-zoom]'))) { const r = cv.getBoundingClientRect(), z = b.dataset.zoom; if (z === 'fit') fit(); else zoomAt(r.left + r.width / 2, r.top + r.height / 2, z === '+' ? 1.25 : .8); }
    else if ((b = q('[data-layer]'))) { const k = b.dataset.layer; S.layers[k] = !S.layers[k]; renderPalette(); renderCanvas(); }
  });
  $('#sets').addEventListener('change', e => { S.set = e.target.value; S.stq = ''; $('#st-q').value = ''; renderPalette(); });
  $('#st-q').addEventListener('input', e => { S.stq = e.target.value; renderPalette(); });
  renderTools();
}
