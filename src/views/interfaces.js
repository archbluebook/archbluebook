// Interfaces: context diagram of the system with its neighboring systems, directory and the contract for each interface.
// The diagram is computed from the model: neighboring systems are components with ext, interfaces are the connections to them.
import { $, esc, cut } from '../core/util.js';
import { IC, ico } from '../core/icons.js';
import { tr, trn } from '../core/i18n.js';
import { TYPES, pill } from '../core/catalog.js';
import { M, S, nd, connStatus } from '../core/state.js';
import { CX, IFC_SECTIONS, IFC_ST, IFC_STATE, contextLayout, contractState, filledIn, ifcTeam, ifcTitle, interfacesOf } from '../core/interfaces.js';
import { fld, fld2, fold, sect, linksText } from './ui.js';

const statePill = st => `<span class="pill ${IFC_ST[st].c}">${IFC_ST[st].l}</span>`;
const dirText = f => tr(f.dir === 'in' ? 'ifcview.dir.in' : 'ifcview.dir.out');
const isUrl = s => /^https?:\/\//i.test(s);
const isSel = (t, id) => !!S.ifc.sel && S.ifc.sel.t === t && S.ifc.sel.id === id;

/* ---------- Context diagram ---------- */
function contextSvg(L) {
  const s = L.sys, sel = S.ifc.sel, cx = s.x + s.w / 2;
  const rel = r => !sel || (sel.t === 'conn' ? r.conn.id === sel.id : r.other.id === sel.id);
  const hot = new Set(L.rows.filter(rel).map(r => r.other.id));
  const mk = k => `<marker id="cx-mk-${k}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="cx-mk st-${k}" d="M0,1 L9,5 L0,9z"/></marker>`;
  const boxes = L.boxes.map(b => {
    const n = b.node, t = TYPES[n.type] || TYPES.service, iy = (b.h - 30) / 2;
    return `<g class="cx-nb${isSel('node', n.id) ? ' sel' : ''}${hot.has(n.id) ? ' rel' : ''}" data-ifsel="node:${n.id}" transform="translate(${b.x},${b.y})" style="--cc:var(--c-${t.cat})"><rect class="nd-box" width="${b.w}" height="${b.h}" rx="9"/><rect class="nd-ic" x="9" y="${iy}" width="30" height="30" rx="7"/><g class="nd-icon" transform="translate(12,${iy + 3})">${IC[t.icon]}</g><text class="nd-name" x="48" y="${b.h / 2 - 2.5}">${esc(cut(n.name, 18))}</text><text class="nd-tech" x="48" y="${b.h / 2 + 12}">${esc(cut(n.owner || n.tech || t.label, 25))}</text></g>`;
  }).join('');
  const edges = L.rows.map(r => {
    const st = contractState(r.conn), on = isSel('conn', r.conn.id);
    const nb = r.side === 'l' ? r.x1 : r.x2, sys = r.side === 'l' ? r.x2 : r.x1, gap = r.side === 'l' ? 3 : -3;
    const from = r.dir === 'in' ? nb + gap : sys - gap, to = r.dir === 'in' ? sys - gap : nb + gap, mid = (r.x1 + r.x2) / 2;
    return `<g class="cx-if st-${st}${on ? ' sel' : ''}${rel(r) ? ' rel' : ''}" data-ifsel="conn:${r.conn.id}"><rect class="cx-hit" x="${Math.min(r.x1, r.x2)}" y="${r.y - CX.row / 2}" width="${CX.edge}" height="${CX.row}"/><path class="cx-line" d="M${from},${r.y}H${to}" marker-end="url(#cx-mk-${on && st === 'agreed' ? 'acc' : st})"/><text class="cx-what" x="${mid}" y="${r.y - 8}">${esc(cut(ifcTitle(r), 37))}</text><text class="cx-tech" x="${mid}" y="${r.y + 16}">${esc(cut(r.conn.proto, 32))}</text></g>`;
  }).join('');
  // Ports: at which of our own components the interfaces arrive
  const ports = L.ports.map(p => {
    const l = p.side === 'l', x = l ? s.x : s.x + s.w;
    return `<rect class="cx-port" x="${x - 3}" y="${p.y0 - 10}" width="6" height="${p.y1 - p.y0 + 20}" rx="3"/><text class="cx-portname" x="${l ? x + 14 : x - 14}" y="${(p.y0 + p.y1) / 2 + 4}" text-anchor="${l ? 'start' : 'end'}">${esc(cut(p.node.name, 18))}</text>`;
  }).join('');
  // Legend: only the states that occur in the diagram
  let lx = 0, legend = '';
  for (const k of ['agreed', 'draft', 'none', 'ended']) {
    if (!L.rows.some(r => contractState(r.conn) === k)) continue;
    const label = k === 'agreed' ? tr('ifcview.legendAgreed') : IFC_ST[k].l;
    legend += `<g class="cx-if st-${k}"><path class="cx-line" d="M${lx},0H${lx + 30}"/></g><text class="lg-l" x="${lx + 38}" y="4">${label}</text>`;
    lx += 62 + label.length * 5.9;
  }
  const meta = [M.meta.env, trn('ifcview.componentCount', L.inner)].filter(Boolean).join(' · ');
  return `<svg class="cx${sel ? ' has-sel' : ''}" id="cx" viewBox="0 0 ${L.w} ${L.h}" style="max-width:${L.w}px;min-width:${Math.round(L.w * .86)}px" role="img" aria-label="${tr('ifcview.ctxAria', {name: esc(M.meta.name)})}"><defs>${['agreed', 'draft', 'none', 'ended', 'acc'].map(mk).join('')}</defs>
    <g data-ifsel=""><rect class="cx-sysbox" x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="12"/><text class="cx-sysname" x="${cx}" y="${s.y + 30}">${esc(cut(M.meta.name, 26))}</text><text class="cx-sysmeta" x="${cx}" y="${s.y + 47}">${esc(meta)}</text></g>
    ${edges}${ports}${boxes}<g class="cx-legend" transform="translate(${CX.pad + 2},${s.y + s.h + 26})">${legend}</g></svg>`;
}

/* ---------- Contract ---------- */
// What follows from the model and appears at the top of every contract
function facts(f) {
  const st = connStatus(f.conn);
  return `<dl class="kv ifkv"><dt>${tr('ifcview.neighbor')}</dt><dd>${esc(f.other.name)}</dd><dt>${tr('ifcview.ours')}</dt><dd>${esc(f.ours.name)}</dd><dt>${tr('ifcview.tech')}</dt><dd class="mono">${esc(f.conn.proto)} · ${esc(f.conn.port)}</dd>${st === 'intra' ? '' : `<dt>${tr('ifcview.clearance')}</dt><dd>${pill(st)}</dd>`}</dl>`;
}
// The contract for reading: only filled-in details, by section
function contractBody(f) {
  const k = f.conn.ifc;
  if (!k) return '';
  return IFC_SECTIONS.map(s => {
    const parts = [];   // in field order: single details as a list, users and links as blocks of their own
    for (const [key, label, , kind] of s.fields) {
      const v = key === 'team' ? ifcTeam(f) : k[key];
      if (!v || !v.length) continue;
      if (key === 'users') {   // one box per user, several permissions of the same user stacked below each other
        const by = new Map();
        for (const [name, perm] of v) by.set(name, [...(by.get(name) || []), perm]);
        parts.push(`<div class="accs">${[...by].map(([name, perms]) => `<div class="acc"><b>${esc(name)}</b>${perms.filter(Boolean).map(p => `<span>${esc(p)}</span>`).join('')}</div>`).join('')}</div>`);
      } else if (kind === 'pairs') parts.push(`<dl class="lnk iflnk">${v.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${isUrl(b) ? `<a href="${esc(b)}" target="_blank" rel="noopener noreferrer">${esc(b)}</a>` : esc(b)}</dd>`).join('')}</dl>`);
      else if (Array.isArray(parts[parts.length - 1])) parts[parts.length - 1].push(`<dt>${label}</dt><dd>${esc(v)}</dd>`);
      else parts.push([`<dt>${label}</dt><dd>${esc(v)}</dd>`]);
    }
    return parts.length ? sect(s.title, `<div class="ifparts">${parts.map(p => (Array.isArray(p) ? `<dl class="kv ifkv">${p.join('')}</dl>` : p)).join('')}</div>`) : '';
  }).join('');
}
// The contract as a form
function contractForm(f) {
  const c = f.conn, k = c.ifc || {};
  const field = ([key, label, ph, kind]) => {
    const p = `ifc.${key}`;
    if (kind === 'pairs') return fld(label, 'conn', c.id, p, linksText(k[key]), {rows: Math.max(2, (k[key] || []).length * 2), as: 'links', ph, mono: key === 'users'});
    return fld(label, 'conn', c.id, p, k[key] || '', {ph: key === 'team' && f.other.owner ? f.other.owner : ph, ...(kind === 'rows' ? {rows: 2} : {})});
  };
  return `${fld(tr('ifcview.purpose'), 'conn', c.id, 'purpose', c.purpose, {ph: tr('ifcview.purposePh')})}
    ${fld2(fld(tr('ifcview.contract'), 'conn', c.id, 'ifc.state', k.state || 'draft', {options: Object.entries(IFC_STATE)}), fld(tr('ifcview.since'), 'conn', c.id, 'ifc.since', k.since || '', {ph: tr('ifcview.datePh')}))}
    ${IFC_SECTIONS.map(s => fold(`ifc.${s.key}`, s.title, s.fields.map(field).join(''), filledIn(c, s) || null)).join('')}`;
}

function ifcPanel(f) {
  const c = f.conn, st = contractState(c), ed = S.ifc.edit;
  const head = `<div><div class="eyebrow">${tr('ifcview.eyebrow', {dir: dirText(f)})}</div><h2>${esc(ifcTitle(f))}</h2><div class="pillrow">${statePill(st)}${c.ifc && c.ifc.since ? `<span class="since">${tr('ifcview.sinceDate', {date: esc(c.ifc.since)})}</span>` : ''}</div></div>`;
  const canvas = `<button class="btn" data-go="conn:${c.id}">${ico('canvas')} ${tr('ifcview.inCanvas')}</button>`;
  if (ed) return `${head}${facts(f)}${contractForm(f)}
    <div class="btns"><button class="btn pri" data-act="ifc-edit">${ico('check')} ${tr('ifcview.done')}</button>${c.ifc ? `<button class="btn danger" data-act="ifc-del:${c.id}">${ico('trash')} ${tr('ifcview.contractRemove')}</button>` : ''}</div>`;
  return `${head}${facts(f)}${contractBody(f)}
    <div class="btns">${c.ifc ? `<button class="btn" data-act="ifc-edit">${ico('edit')} ${tr('ifcview.edit')}</button>` : `<button class="btn pri" data-act="ifc-add:${c.id}">${ico('plus')} ${tr('ifcview.contractCreate')}</button>`}${canvas}</div>`;
}

function neighbourPanel(n, ifs) {
  const t = TYPES[n.type] || TYPES.service;
  return `<div class="ihead" style="--cc:var(--c-${t.cat})"><span class="tile">${ico(t.icon)}</span><div><div class="eyebrow">${tr('ifcview.neighborEyebrow', {type: esc(t.label)})}</div><h2>${esc(n.name)}</h2></div></div>
    ${fld(tr('ifcview.owner'), 'node', n.id, 'owner', n.owner, {ph: tr('ifcview.ownerPh')})}
    ${sect(tr('ifcview.title'), `<div class="rows">${ifs.map(f => `<button class="row" data-ifsel="conn:${f.conn.id}"><span class="dot" style="background:var(--${IFC_ST[contractState(f.conn)].c})"></span><span class="rt"><b>${esc(ifcTitle(f))}</b><small>${esc(f.conn.proto)} · ${dirText(f)}</small></span></button>`).join('')}</div>`, ifs.length)}
    <div class="btns"><button class="btn" data-go="node:${n.id}">${ico('canvas')} ${tr('ifcview.inCanvas')}</button><button class="btn" data-go="doc:${n.id}">${ico('doc')} ${tr('ifcview.documentation')}</button></div>`;
}

/* ---------- View ---------- */
export function renderIfc() {
  const ifs = interfacesOf(M), sel = S.ifc.sel;
  const f = sel && sel.t === 'conn' ? ifs.find(x => x.conn.id === sel.id) : null;
  const n = sel && sel.t === 'node' && ifs.some(x => x.other.id === sel.id) ? nd(sel.id) : null;
  if (sel && !f && !n) S.ifc.sel = null;   // the selection is no longer an interface, e.g. after a change in the canvas
  const count = k => ifs.filter(x => contractState(x.conn) === k).length, others = new Set(ifs.map(x => x.other.id)).size;
  $('#if-head').innerHTML = `<h1>${tr('ifcview.title')}</h1><div class="meta">${[trn('ifcview.neighborCount', others), count('none') && tr('ifcview.noContract', {n: count('none')}), count('draft') && tr('ifcview.inDraft', {n: count('draft')})].filter(Boolean).join(' · ')}</div>`;
  $('#if-bar').innerHTML = `<div class="seg">${[['ctx', tr('ifcview.tab.ctx')], ['list', tr('ifcview.tab.list')]].map(([k, l]) => `<button data-iftab="${k}" aria-pressed="${S.ifc.tab === k}">${l}</button>`).join('')}</div><span class="grow"></span><button class="btn" data-cmd="export-ifc" title="${tr('ifcview.exportTitle')}">${ico('download')} Markdown</button>`;
  const body = $('#if-body');
  if (!ifs.length) body.innerHTML = `<div class="if-empty"><div><b>${tr('ifcview.empty.title')}</b><span>${tr('ifcview.empty.text')}</span></div></div>`;
  else if (S.ifc.tab === 'list') body.innerHTML = `<table class="tbl"><thead><tr><th>${tr('ifcview.neighbor')}</th><th>${tr('ifcview.interface')}</th><th>${tr('ifcview.direction')}</th><th>${tr('ifcview.tech')}</th><th>${tr('ifcview.availability')}</th><th>${tr('ifcview.support')}</th><th>${tr('ifcview.contract')}</th></tr></thead><tbody>${ifs.map(x => { const k = x.conn.ifc || {};
    return `<tr data-ifsel="conn:${x.conn.id}" class="${isSel('conn', x.conn.id) ? 'sel' : ''}"><td><b style="font-weight:600">${esc(x.other.name)}</b><div class="r-note">${esc(ifcTeam(x))}</div></td><td>${esc(ifcTitle(x))}<div class="r-note">${esc(x.ours.name)}</div></td><td>${dirText(x)}</td><td class="num">${esc(x.conn.proto)} · ${esc(x.conn.port)}</td><td>${esc(k.sla || '—')}</td><td>${esc(k.hours || '—')}<div class="r-note">${esc(k.channel || '')}</div></td><td>${statePill(contractState(x.conn))}</td></tr>`; }).join('')}</tbody></table>`;
  else {   // The diagram does not shrink indefinitely: in a narrow window it scrolls, and the scroll position is kept on re-render.
    const old = body.querySelector('.cxwrap'), at = old ? [old.scrollLeft, old.scrollTop] : [0, 0];
    body.innerHTML = `<div class="cxwrap">${contextSvg(contextLayout(M))}</div>`;
    body.firstChild.scrollTo(at[0], at[1]);
  }
  // Print only: all contracts one after another so that the view turns into an interface document
  $('#if-print').innerHTML = ifs.map(x => `<section class="insp if-doc"><div><h2>${esc(x.other.name)}: ${esc(ifcTitle(x))}</h2><div class="pillrow">${statePill(contractState(x.conn))}</div></div>${facts(x)}${contractBody(x)}</section>`).join('');
  const html = f ? ifcPanel(f) : n ? neighbourPanel(n, ifs.filter(x => x.other.id === n.id)) : '';
  $('#if-detail').innerHTML = html;
  $('#v-ifc').classList.toggle('nosel', !html);
  // Only now is the width known: scroll the selection and its neighboring system into view
  if (S.ifc.sel) for (const el of body.querySelectorAll('.cx-nb.rel, .cx-if.sel')) el.scrollIntoView({block: 'nearest', inline: 'nearest'});
}

export function initIfc() {
  document.addEventListener('click', e => {
    const q = s => e.target.closest(s);
    let b;
    if ((b = q('[data-iftab]'))) { S.ifc.tab = b.dataset.iftab; renderIfc(); }
    else if ((b = q('[data-ifsel]'))) {
      const v = b.dataset.ifsel, i = v.indexOf(':'), t = v.slice(0, i), id = v.slice(i + 1);
      S.ifc.sel = !v || isSel(t, id) ? null : {t, id};   // a click on the system or again on the selection closes the details
      renderIfc();
      $('#if-detail').parentElement.scrollTop = 0;
    }
  });
}
