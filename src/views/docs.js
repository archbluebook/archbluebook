// Component documentation: one page per component, fed from the model and supplemented with free text.
import { $, esc } from '../core/util.js';
import { ico } from '../core/icons.js';
import { tr } from '../core/i18n.js';
import { TYPES, CRIT, SLO, critLabel, pill } from '../core/catalog.js';
import { M, S, nd, fwBy, connStatus, fwsOf, segName, inRect, stacked } from '../core/state.js';
import { fld, fld2, pairsText, linksText } from './ui.js';

const grpBox = g => `<div class="grp"><h4><span>${esc(g.name)}</span><span style="color:var(--ink-2)">${g.m.length}</span></h4><ul>${g.m.map(m => `<li><span>${esc(m[0])}</span><span>${esc(m[1])}</span></li>`).join('') || `<li><span style="color:var(--ink-2)">${tr('docs.noAddresses')}</span></li>`}</ul></div>`;
const isUrl = s => /^https?:\/\//i.test(s);

export function renderDocs() {
  if (!nd(S.docSel)) S.docSel = M.nodes.length ? M.nodes[0].id : null;
  const groups = [...M.segments.map(s => [s.name, M.nodes.filter(n => n.seg === s.id)]), [tr('docs.noZone'), M.nodes.filter(n => !M.segments.some(s => s.id === n.seg))]];
  $('#doc-list').innerHTML = groups.map(([name, ns]) => (ns.length ? `<div class="dgrp">${esc(name)}</div>` + ns.map(n => `<button class="di${S.docSel === n.id ? ' on' : ''}" data-doc="${n.id}" style="--cc:var(--c-${TYPES[n.type].cat})">${ico(TYPES[n.type].icon)}${esc(n.name)}</button>`).join('') : '')).join('');
  const n = nd(S.docSel), body = $('#doc-body');
  if (!n) { body.innerHTML = `<div class="docin"><article><h1>${tr('docs.empty.title')}</h1><p>${tr('docs.empty.text')}</p></article></div>`; return; }
  const t = TYPES[n.type], cs = M.conns.filter(c => c.from === n.id || c.to === n.id), ed = S.docEdit, d = n.doc;
  const host = stacked().filter(a => !a.seg && inRect(a, n.x, n.y)).map(a => a.label).join(' › ') || tr('docs.standalone');
  const purpose = ed
    ? fld(tr('docs.desc'), 'node', n.id, 'desc', n.desc, {rows: 3}) + fld(tr('docs.more'), 'node', n.id, 'doc.more', d.more.join('\n\n'), {rows: 6, as: 'paras', hint: tr('docs.moreHint')})
    : `<p>${esc(n.desc || tr('docs.noDesc'))}</p>${d.more.map(p => `<p>${esc(p)}</p>`).join('')}`;
  const ops = ed
    ? fld2(fld(tr('docs.tech'), 'node', n.id, 'tech', n.tech), fld(tr('docs.owner'), 'node', n.id, 'owner', n.owner)) + fld(tr('docs.criticality'), 'node', n.id, 'crit', n.crit, {options: CRIT.map(c => [c, `${critLabel(c)} · ${SLO[c]}`])})
    : `<dl class="kv" style="grid-template-columns:140px minmax(0,1fr)"><dt>${tr('docs.runtime')}</dt><dd>${esc(host)}</dd><dt>${tr('docs.tech')}</dt><dd>${esc(n.tech)}</dd><dt>${tr('docs.availability')}</dt><dd>${SLO[n.crit] || '—'}</dd><dt>${tr('docs.owner')}</dt><dd>${esc(n.owner || tr('docs.ownerOpen'))}</dd></dl>`;
  const adr = ed
    ? `<h2>${tr('docs.adr')}</h2>${fld(tr('docs.adrLabel'), 'node', n.id, 'doc.adr', d.adr.join('\n'), {rows: 4, as: 'lines', ph: tr('docs.adrPh')})}`
    : d.adr.length ? `<h2>${tr('docs.adr')}</h2>${d.adr.map(a => { const i = a.indexOf(' · '); return `<p>${i > 0 ? `<span class="chip">${esc(a.slice(0, i))}</span> ${esc(a.slice(i + 3))}` : esc(a)}</p>`; }).join('')}` : '';
  const links = ed
    ? `<h2>${tr('docs.links')}</h2>${fld(tr('docs.linksLabel'), 'node', n.id, 'doc.links', linksText(d.links), {rows: 5, as: 'links', ph: tr('docs.linksPh')})}`
    : d.links.length ? `<h2>${tr('docs.links')}</h2><dl class="lnk">${d.links.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${isUrl(v) ? `<a href="${esc(v)}" target="_blank" rel="noopener noreferrer">${esc(v)}</a>` : esc(v)}</dd>`).join('')}</dl>` : '';
  body.innerHTML = `<div class="docin"><article>
    <div class="ihead" style="--cc:var(--c-${t.cat})"><span class="tile">${ico(t.icon)}</span><div><div class="eyebrow">${esc(t.label)} · ${esc(segName(n.seg))}</div><h1>${esc(n.name)}</h1><div class="lead">${esc(n.tech)}</div></div></div>
    <h2>${tr('docs.purpose')}</h2>${purpose}
    <h2>${tr('docs.ops')}</h2>${ops}
    <h2>${tr('docs.conns')}</h2><div style="overflow-x:auto"><table class="tbl"><thead><tr><th>${tr('docs.direction')}</th><th>${tr('docs.peer')}</th><th>${tr('docs.proto')}</th><th>${tr('docs.fws')}</th><th>${tr('docs.clearance')}</th></tr></thead><tbody>${cs.map(c => { const out = c.from === n.id, o = nd(out ? c.to : c.from), st = connStatus(c);
      return `<tr data-go="conn:${c.id}"><td>${tr(out ? 'docs.dir.out' : 'docs.dir.in')}</td><td><b style="font-weight:600">${esc(o.name)}</b><div class="r-note">${esc(c.purpose || '')}</div></td><td class="num">${esc(c.proto)} · ${esc(c.port)}</td><td class="num">${fwsOf(c).map(f => esc(fwBy(f).name)).join('<br>') || '—'}</td><td>${st === 'intra' ? `<span class="pill exp">${tr('docs.intra')}</span>` : pill(st)}</td></tr>`; }).join('') || `<tr><td colspan="5" style="color:var(--ink-2)">${tr('docs.noConns')}</td></tr>`}</tbody></table></div>
    ${adr}${links}
    </article>
    <aside><div class="box"><dl class="kv" style="grid-template-columns:86px minmax(0,1fr)"><dt>${tr('docs.zone')}</dt><dd>${esc(segName(n.seg))}</dd><dt>${tr('docs.criticality')}</dt><dd>${esc(critLabel(n.crit))}</dd><dt>ArchiMate</dt><dd>${esc(t.am[0])}</dd><dt>${tr('docs.conns')}</dt><dd>${cs.length}</dd></dl>
      <button class="btn${ed ? ' pri' : ''}" data-act="doc-edit">${ico(ed ? 'check' : 'edit')} ${tr(ed ? 'docs.done' : 'docs.edit')}</button><button class="btn" data-go="node:${n.id}">${ico('canvas')} ${tr('docs.inCanvas')}</button><button class="btn" data-cmd="export-md" title="${tr('docs.exportTitle')}">${ico('download')} Markdown</button></div>
    <div class="box"><div class="eyebrow">${tr('docs.objectGroup')}</div>${ed ? fld(tr('docs.grpName'), 'node', n.id, 'grp.name', n.grp.name, {mono: true}) + fld(tr('docs.addrs'), 'node', n.id, 'grp.m', pairsText(n.grp.m), {rows: Math.max(2, n.grp.m.length + 1), as: 'pairs', mono: true, ph: '10.0.0.10  app-01'}) : grpBox(n.grp)}</div></aside></div>`;
}

export function initDocs() {
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-doc]');
    if (b) { S.docSel = b.dataset.doc; renderDocs(); $('#doc-body').scrollTop = 0; }
  });
}
