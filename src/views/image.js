// Bildexport: die aktuelle Ansicht als eigenständiges SVG oder als PNG.
// Canvas und 3D-Ansicht hängen an den Stilen der Seite. Für die Datei werden die berechneten Stile in die Elemente geschrieben.
import { $, clamp } from '../core/util.js';
import { S, bounds } from '../core/state.js';
import { deploySvg } from './deploy.js';
import { renderIfc } from './interfaces.js';
import { legendSpace } from './canvas.js';
import sans400 from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2?url';
import sans500 from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-500-normal.woff2?url';
import sans600 from '@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff2?url';
import cond600 from '@fontsource/ibm-plex-sans-condensed/files/ibm-plex-sans-condensed-latin-600-normal.woff2?url';
import cond700 from '@fontsource/ibm-plex-sans-condensed/files/ibm-plex-sans-condensed-latin-700-normal.woff2?url';
import mono400 from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2?url';
import mono500 from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-500-normal.woff2?url';

const FONTS = [['IBM Plex Sans', 400, sans400], ['IBM Plex Sans', 500, sans500], ['IBM Plex Sans', 600, sans600], ['IBM Plex Sans Condensed', 600, cond600], ['IBM Plex Sans Condensed', 700, cond700], ['IBM Plex Mono', 400, mono400], ['IBM Plex Mono', 500, mono500]];
const PROPS = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'stroke-opacity', 'opacity', 'paint-order'];
const TEXT = ['font-family', 'font-size', 'font-weight', 'font-style', 'letter-spacing', 'text-anchor'];
const SKIP = {'fill-opacity': '1', 'stroke-opacity': '1', opacity: '1', 'stroke-dasharray': 'none', 'stroke-linecap': 'butt', 'stroke-linejoin': 'miter', 'paint-order': 'normal', 'font-style': 'normal', 'letter-spacing': 'normal', 'text-anchor': 'start', 'stroke-width': '1px'};
const UI_ONLY = '.rz,.ar-grip,.nd-handle,.ed-hit,.cx-hit,#cv-bg,.rubber';

// color-mix() liefert im Browser color(srgb …). Andere Programme verstehen das oft nicht.
const fixColor = v => v.replace(/color\(srgb ([\d.e+-]+) ([\d.e+-]+) ([\d.e+-]+)(?: \/ ([\d.e+%-]+))?\)/g, (_, r, g, b, a) => {
  const c = x => Math.round(clamp(+x, 0, 1) * 255);
  return a == null ? `rgb(${c(r)},${c(g)},${c(b)})` : `rgba(${c(r)},${c(g)},${c(b)},${a.endsWith('%') ? parseFloat(a) / 100 : +a})`;
});

function inlined(src) {
  const dst = src.cloneNode(true), a = [src, ...src.querySelectorAll('*')], b = [dst, ...dst.querySelectorAll('*')], drop = [];
  a.forEach((el, i) => {
    const cs = getComputedStyle(el);
    if (i && (cs.display === 'none' || el.matches(UI_ONLY))) { drop.push(b[i]); return; }
    if (el.closest('defs') && !el.closest('marker')) return;
    const isText = el.tagName === 'text' || el.tagName === 'tspan';
    let st = '';
    for (const p of isText ? [...PROPS, ...TEXT] : PROPS) { const v = cs.getPropertyValue(p); if (v && SKIP[p] !== v) st += `${p}:${fixColor(v)};`; }
    b[i].setAttribute('style', st);
    b[i].removeAttribute('class');
    for (const at of [...b[i].attributes]) if (at.name.startsWith('data-') || at.name.startsWith('aria-') || at.name === 'role') b[i].removeAttribute(at.name);
  });
  drop.forEach(el => el.remove());
  return dst;
}
function finish(dst, x, y, w, h, bg, title) {
  dst.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  dst.setAttribute('viewBox', `${Math.round(x)} ${Math.round(y)} ${Math.round(w)} ${Math.round(h)}`);
  dst.setAttribute('width', Math.round(w)); dst.setAttribute('height', Math.round(h));
  dst.removeAttribute('id'); dst.removeAttribute('style');
  const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  for (const [k, v] of Object.entries({x: Math.round(x), y: Math.round(y), width: Math.round(w), height: Math.round(h), fill: bg})) r.setAttribute(k, v);
  dst.insertBefore(r, dst.firstChild);
  const t = document.createElementNS('http://www.w3.org/2000/svg', 'title'); t.textContent = title;
  dst.insertBefore(t, dst.firstChild);
  return new XMLSerializer().serializeToString(dst);
}

/** Das Canvas als SVG-Text, auch wenn gerade eine andere Ansicht offen ist. Gezeichnet wird, was im Canvas steht. */
export function canvasSvg(title) {
  const src = $('#cv'), dst = inlined(src), b = bounds(24);
  dst.querySelector('#world').removeAttribute('transform');
  const dots = dst.querySelector('#dots'); if (dots) dots.remove();
  return finish(dst, b.x, b.y, b.w, b.h + Math.max(0, legendSpace() - 24), fixColor(getComputedStyle(src).backgroundColor), title);
}

/** Das Kontextdiagramm als SVG-Text, auch wenn gerade eine andere Ansicht offen ist. Liefert null, solange es keine Schnittstelle gibt. */
export function contextSvg(title) {
  // Das Bild zeigt das Diagramm ohne Auswahl: kurz so zeichnen, danach wieder wie vorher
  const keep = {...S.ifc};
  try {
    Object.assign(S.ifc, {sel: null, tab: 'ctx', edit: false}); renderIfc();
    const src = $('#cx');
    if (!src) return null;
    const b = src.viewBox.baseVal;
    return finish(inlined(src), b.x, b.y, b.width, b.height, fixColor(getComputedStyle(src.parentElement).backgroundColor), title);
  } finally { Object.assign(S.ifc, keep); renderIfc(); }
}

/** Die aktuelle Ansicht als SVG-Text. Liefert null, wenn die Ansicht kein Bild hat. */
export function viewSvg(title) {
  if (S.view === 'deployment') return deploySvg();
  if (S.view === 'canvas') return canvasSvg(title);
  if (S.view === 'schnittstellen') return contextSvg(title);
  if (S.view === 'ansicht-3d') {
    const src = $('#iso'), r = src.getBoundingClientRect();
    return finish(inlined(src), 0, 0, r.width, r.height, fixColor(getComputedStyle(src).backgroundColor), title);
  }
  return null;
}

let fontCss = null;
async function fonts() {
  if (fontCss != null) return fontCss;
  try {
    const faces = await Promise.all(FONTS.map(async ([fam, wt, url]) => {
      const blob = await (await fetch(url)).blob();
      const data = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = rej; fr.readAsDataURL(blob); });
      return `@font-face{font-family:"${fam}";font-weight:${wt};font-style:normal;src:url(${data}) format("woff2")}`;
    }));
    fontCss = faces.join('');
  } catch (e) { fontCss = ''; }   // ohne eingebettete Schrift nimmt das Bild die Systemschrift
  return fontCss;
}

/** Wandelt SVG-Text in ein PNG. Die Schriften werden dafür in das SVG eingebettet. */
export async function svgToPng(svg, scale = 2) {
  const css = await fonts();
  if (css) svg = svg.replace(/(<svg[^>]*>)/, `$1<style>${css}</style>`);
  const url = URL.createObjectURL(new Blob([svg], {type: 'image/svg+xml'}));
  try {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('Das Bild konnte nicht erzeugt werden.')); img.src = url; });
    if (img.decode) await img.decode().catch(() => {});
    const w = img.naturalWidth, h = img.naturalHeight, k = Math.min(scale, 8000 / Math.max(w, h));
    const c = document.createElement('canvas');
    c.width = Math.round(w * k); c.height = Math.round(h * k);
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(res => c.toBlob(res, 'image/png'));
    if (!blob) throw new Error('Das Bild konnte nicht erzeugt werden.');
    return new Uint8Array(await blob.arrayBuffer());
  } finally { URL.revokeObjectURL(url); }
}
