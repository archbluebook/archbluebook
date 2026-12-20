// Deployment view: a drawing sheet in ArchiMate-like notation, generated from the model.
import { $, esc, cut, today } from '../core/util.js';
import { IC, ico } from '../core/icons.js';
import { TYPES, AMC, GLY, W, H, roleOf } from '../core/catalog.js';
import { M, R, bounds, stacked } from '../core/state.js';
import { fold, sect } from './ui.js';

// The styles live in the SVG itself so that the sheet looks the same as a file as it does on screen.
const SANS = '"IBM Plex Sans",system-ui,sans-serif', COND = '"IBM Plex Sans Condensed","IBM Plex Sans",system-ui,sans-serif', MONO = '"IBM Plex Mono",ui-monospace,Menlo,Consolas,monospace';
const STYLE = `.sh-g{font:700 12px ${COND};letter-spacing:.07em;fill:#1b1f27}.sh-s{font:9.5px ${MONO};fill:#4b5563}.sh-l text{paint-order:stroke;stroke:#fff;stroke-width:4px;stroke-linejoin:round}.sh-e{fill:none;stroke:#1f2937;stroke-width:1.1;stroke-dasharray:6 3}.sh-st{font:italic 9px ${SANS};fill:#374151}.sh-n{font:600 11.5px ${SANS};fill:#111827}.sh-gl{fill:none;stroke:#111827;stroke-width:.9}.sh-ic{fill:none;stroke:#111827;stroke-width:1.7;stroke-linejoin:round;stroke-linecap:round}.sh-fl{font:500 9.5px ${MONO};fill:#111827}.tb-l{font:600 8px ${COND};letter-spacing:.12em;fill:#6b7280}.tb-v{font:600 12px ${COND};fill:#111827}`;

/** The sheet as a standalone SVG. */
export function deploySvg() {
  let box = '', lab = '', edges = '', nodes = '';
  for (const a of stacked()) {
    if (a.kind === 'group') {   // Group without its own network: grouping without fill, the role as stereotype
      const ro = roleOf(a);
      box += `<rect x="${a.x}" y="${a.y}" width="${a.w}" height="${a.h}" fill="none" stroke="#6B7280" stroke-dasharray="3 3"/>`;
      lab += `<text class="sh-n" x="${a.x + 8}" y="${a.y + 17}">${ro ? `<tspan class="sh-st">«${esc(ro.label)}» </tspan>` : ''}${esc(a.label)}</text>`;
    } else if (a.kind === 'zone' || a.kind === 'subzone') {
      const inl = a.inline || a.kind === 'subzone';
      box += `<rect x="${a.x}" y="${a.y}" width="${a.w}" height="${a.h}" fill="${a.kind === 'zone' ? '#FAFAFA' : '#fff'}" stroke="#374151" stroke-dasharray="8 4"/>`;
      lab += `<text class="sh-g" x="${a.x + 10}" y="${a.y + 19}">${esc(a.label.toUpperCase())}</text><text class="sh-s" x="${inl ? a.x + 22 + a.label.length * 8.6 : a.x + 10}" y="${inl ? a.y + 19 : a.y + 34}">${esc(a.sub)}</text>`;
    } else {
      box += `<rect x="${a.x}" y="${a.y}" width="${a.w}" height="${a.h}" fill="${a.kind === 'cluster' ? '#E4F3DA' : '#D5EBC6'}" stroke="#111827" stroke-width=".9"/><g class="sh-gl" transform="translate(${a.x + a.w - 18},${a.y + 5})">${GLY.node}</g>`;
      lab += `<text class="sh-n" x="${a.x + 8}" y="${a.y + (a.kind === 'cluster' ? 18 : 15)}" style="font-size:${a.kind === 'cluster' ? 11.5 : 10}px">${esc(a.label)}</text>`;
    }
  }
  for (const c of M.conns) { const r = R.get(c.id); if (r) edges += `<path class="sh-e" d="${r.d}" marker-end="url(#mk-sh)"/>`; }
  for (const f of M.fws) {
    const lw = f.name.length * 5.9 + 10, [lx, ly, an] = f.lbl, rx = an === 'e' ? lx - lw : an === 'm' ? lx - lw / 2 : lx;
    nodes += `<g transform="translate(${f.x},${f.y})"><rect x="-20" y="-20" width="40" height="40" fill="${AMC.tech}" stroke="#111827" stroke-width=".9"/><g class="sh-ic" transform="translate(-10,-9) scale(.84)">${IC.firewall}</g><rect x="${rx}" y="${ly - 8}" width="${lw}" height="16" fill="#fff" stroke="#9CA3AF" stroke-width=".6"/><text class="sh-fl" x="${rx + 5}" y="${ly + 3.5}">${esc(f.name)}</text></g>`;
  }
  for (const n of M.nodes) {
    const [el, layer, g] = TYPES[n.type].am;
    nodes += `<g transform="translate(${n.x - W / 2},${n.y - H / 2})"><rect width="${W}" height="${H}" rx="${g === 'tsvc' ? 13 : 0}" fill="${AMC[layer]}" stroke="#111827" stroke-width=".9"/><text class="sh-st" x="${W / 2 - 6}" y="15" text-anchor="middle">«${el}»</text><text class="sh-n" x="${W / 2}" y="32" text-anchor="middle">${esc(cut(n.name, 22))}</text><g class="sh-gl" transform="translate(${W - 18},5)">${GLY[g]}</g></g>`;
  }
  // Sheet frame around the model, room at the bottom for legend and title block
  const b = bounds(), fw = Math.max(b.w + 32, 1010), F = {x: b.x - 16 - (fw - b.w - 32) / 2, y: b.y - 16, w: fw, h: b.h + 120};
  const bx = F.x + F.w - 556, by = F.y + F.h - 80, ly = F.y + F.h - 72;
  const cell = (x, y, w, l, v) => `<rect x="${x}" y="${y}" width="${w}" height="34" fill="#fff" stroke="#111827" stroke-width=".9"/><text class="tb-l" x="${x + 7}" y="${y + 12}">${l}</text><text class="tb-v" x="${x + 7}" y="${y + 27}">${esc(cut(v, Math.floor(w / 7.2)))}</text>`;
  const tb = cell(bx, by, 300, 'PROJEKT', M.meta.name + (M.meta.env ? ', ' + M.meta.env : '')) + cell(bx + 300, by, 240, 'SICHT', 'Deployment (Technology Layer)')
    + cell(bx, by + 34, 200, 'NOTATION', 'angelehnt an ArchiMate 3.2') + cell(bx + 200, by + 34, 100, 'MODELL', M.meta.modelVersion ? 'v' + M.meta.modelVersion : '–') + cell(bx + 300, by + 34, 140, 'STAND', today()) + cell(bx + 440, by + 34, 100, 'BLATT', '1 / 1');
  const lg = `<g transform="translate(${F.x + 16},${ly})"><text class="tb-l" y="0">LEGENDE</text>
    <rect y="10" width="26" height="15" fill="${AMC.biz}" stroke="#111827" stroke-width=".8"/><text class="sh-s" x="33" y="21">Business</text>
    <rect x="100" y="10" width="26" height="15" fill="${AMC.app}" stroke="#111827" stroke-width=".8"/><text class="sh-s" x="133" y="21">Application</text>
    <rect x="216" y="10" width="26" height="15" fill="${AMC.tech}" stroke="#111827" stroke-width=".8"/><text class="sh-s" x="249" y="21">Technology</text>
    <path class="sh-e" d="M0,44H26" marker-end="url(#mk-sh)"/><text class="sh-s" x="33" y="47">Flow-Beziehung</text>
    <rect x="140" y="36" width="26" height="15" fill="#FAFAFA" stroke="#374151" stroke-dasharray="5 3"/><text class="sh-s" x="173" y="47">Grouping: Netzwerkzone</text></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${F.x - 10} ${F.y - 10} ${F.w + 20} ${F.h + 20}" width="${F.w + 20}" height="${F.h + 20}" role="img" aria-label="Deployment-Sicht ${esc(M.meta.name)} in ArchiMate-naher Notation"><style>${STYLE}</style><defs><marker id="mk-sh" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,1 L9,5 L0,9z" fill="#111827"/></marker></defs><rect x="${F.x - 10}" y="${F.y - 10}" width="${F.w + 20}" height="${F.h + 20}" fill="#fff"/><rect x="${F.x}" y="${F.y}" width="${F.w}" height="${F.h}" fill="none" stroke="#111827" stroke-width="1.4"/>${box}${edges}<g class="sh-l">${lab}</g>${nodes}${tb}${lg}</svg>`;
}

export function renderDeploy() {
  $('#sheet').innerHTML = deploySvg();
  const cnt = {};
  M.nodes.forEach(n => { const [el, layer] = TYPES[n.type].am; cnt[el] = cnt[el] || {n: 0, layer}; cnt[el].n++; });
  const plat = M.areas.filter(a => a.kind === 'cluster' || a.kind === 'ns').length;
  if (plat + M.fws.length) { cnt['Node'] = cnt['Node'] || {n: 0, layer: 'tech'}; cnt['Node'].n += plat + M.fws.length; }
  $('#deploy-side').innerHTML = `<div><div class="eyebrow">Blatt</div><h2>${esc(M.meta.name)}</h2></div>
    <div class="btns"><button class="btn" data-cmd="export-svg">${ico('download')} SVG</button><button class="btn" data-cmd="export-png">${ico('download')} PNG</button><button class="btn" data-cmd="print">${ico('print')} Drucken</button></div>
    ${sect('Elemente', `<div class="cnt">${Object.entries(cnt).map(([k, v]) => `<i style="background:${AMC[v.layer]}"></i><span>${k}</span><b>${v.n}</b>`).join('')}<i style="background:#FAFAFA;border-style:dashed"></i><span>Grouping (Zone, Gruppe)</span><b>${M.areas.filter(a => a.kind === 'zone' || a.kind === 'subzone' || a.kind === 'group').length}</b></div>`)}
    ${fold('dep.about', 'Einordnung', `<p class="hint">Das Blatt entsteht aus dem Modell. Die Darstellung lehnt sich an ArchiMate 3.2 an, ist aber nicht normgeprüft. Inhaltlich entspricht sie dem Networked Computing/Hardware Diagram aus TOGAF Phase D.</p>
      <p class="hint" style="margin-top:8px">Noch nicht umgesetzt: Environments and Locations, Network and Communications, Platform Decomposition.</p>`)}
    ${fold('dep.am', 'ArchiMate-Austausch', `<p class="hint">Experimentell: Elemente und Beziehungen ohne Diagrammlayout, noch nicht gegen Archi geprüft.</p><button class="btn" data-cmd="export-archimate">${ico('download')} Austauschdatei</button>`)}`;
}
