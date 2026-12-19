// Komponenten-Dokumentation: je Baustein eine Seite, gespeist aus dem Modell und ergänzt um freie Texte.
import { $, esc } from '../core/util.js';
import { ico } from '../core/icons.js';
import { TYPES, CRIT, SLO, pill } from '../core/catalog.js';
import { M, S, nd, fwBy, connStatus, fwsOf, segName, inRect } from '../core/state.js';
import { fld, fld2, pairsText, linksText } from './ui.js';

const grpBox = g => `<div class="grp"><h4><span>${esc(g.name)}</span><span style="color:var(--ink-2)">${g.m.length}</span></h4><ul>${g.m.map(m => `<li><span>${esc(m[0])}</span><span>${esc(m[1])}</span></li>`).join('') || '<li><span style="color:var(--ink-2)">noch keine Adressen</span></li>'}</ul></div>`;
const isUrl = s => /^https?:\/\//i.test(s);

export function renderDocs() {
  if (!nd(S.docSel)) S.docSel = M.nodes.length ? M.nodes[0].id : null;
  const groups = [...M.segments.map(s => [s.name, M.nodes.filter(n => n.seg === s.id)]), ['ohne Zone', M.nodes.filter(n => !M.segments.some(s => s.id === n.seg))]];
  $('#doc-list').innerHTML = groups.map(([name, ns]) => (ns.length ? `<div class="dgrp">${esc(name)}</div>` + ns.map(n => `<button class="di${S.docSel === n.id ? ' on' : ''}" data-doc="${n.id}" style="--cc:var(--c-${TYPES[n.type].cat})">${ico(TYPES[n.type].icon)}${esc(n.name)}</button>`).join('') : '')).join('');
  const n = nd(S.docSel), body = $('#doc-body');
  if (!n) { body.innerHTML = `<div class="docin"><article><h1>Noch keine Komponenten</h1><p>Im Canvas Bausteine auf die Zeichenfläche ziehen. Jede Komponente bekommt hier ihre eigene Seite.</p></article></div>`; return; }
  const t = TYPES[n.type], cs = M.conns.filter(c => c.from === n.id || c.to === n.id), ed = S.docEdit, d = n.doc;
  const host = M.areas.filter(a => (a.kind === 'cluster' || a.kind === 'ns') && inRect(a, n.x, n.y)).map(a => a.label).join(' › ') || 'eigenständig';
  const purpose = ed
    ? fld('Kurzbeschreibung', 'node', n.id, 'desc', n.desc, {rows: 3}) + fld('Weitere Absätze', 'node', n.id, 'doc.more', d.more.join('\n\n'), {rows: 6, as: 'paras', hint: 'Absätze durch eine Leerzeile trennen.'})
    : `<p>${esc(n.desc || 'Noch nicht beschrieben.')}</p>${d.more.map(p => `<p>${esc(p)}</p>`).join('')}`;
  const ops = ed
    ? fld2(fld('Technologie', 'node', n.id, 'tech', n.tech), fld('Verantwortlich', 'node', n.id, 'owner', n.owner)) + fld('Kritikalität', 'node', n.id, 'crit', n.crit, {options: CRIT.map(c => [c, `${c} · ${SLO[c]}`])})
    : `<dl class="kv" style="grid-template-columns:140px minmax(0,1fr);font-size:13.5px"><dt>Laufzeitumgebung</dt><dd>${esc(host)}</dd><dt>Technologie</dt><dd>${esc(n.tech)}</dd><dt>Verfügbarkeit</dt><dd>${SLO[n.crit] || '—'}</dd><dt>Verantwortlich</dt><dd>${esc(n.owner || 'noch offen')}</dd></dl>`;
  const adr = ed
    ? `<h2>Architekturentscheidungen</h2>${fld('Je Zeile eine Entscheidung', 'node', n.id, 'doc.adr', d.adr.join('\n'), {rows: 4, as: 'lines', ph: 'ADR-012 · Sitzungen liegen in Redis, nicht im Pod', hint: 'Kennung und Text mit „ · “ trennen.'})}`
    : d.adr.length ? `<h2>Architekturentscheidungen</h2>${d.adr.map(a => { const i = a.indexOf(' · '); return `<p style="font-size:13.5px">${i > 0 ? `<span class="chip">${esc(a.slice(0, i))}</span> ${esc(a.slice(i + 3))}` : esc(a)}</p>`; }).join('')}` : '';
  const links = ed
    ? `<h2>Weiterführende Dokumentation</h2>${fld('Je Zeile ein Verweis', 'node', n.id, 'doc.links', linksText(d.links), {rows: 5, as: 'links', ph: 'Runbook | https://wiki.example/betrieb/…', hint: 'Bezeichnung und Ziel mit „|“ trennen.'})}`
    : d.links.length ? `<h2>Weiterführende Dokumentation</h2><dl class="lnk">${d.links.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${isUrl(v) ? `<a href="${esc(v)}" target="_blank" rel="noopener noreferrer">${esc(v)}</a>` : esc(v)}</dd>`).join('')}</dl>` : '';
  body.innerHTML = `<div class="docin"><article>
    <div class="ihead" style="--cc:var(--c-${t.cat})"><span class="tile">${ico(t.icon)}</span><div><div class="eyebrow">${esc(t.label)} · ${esc(segName(n.seg))}</div><h1>${esc(n.name)}</h1><div class="lead">${esc(n.tech)}</div></div></div>
    <h2>Zweck und Verantwortung</h2>${purpose}
    <h2>Betrieb</h2>${ops}
    <h2>Schnittstellen</h2><div style="overflow-x:auto"><table class="tbl"><thead><tr><th>Richtung</th><th>Gegenstelle</th><th>Protokoll</th><th>Firewalls</th><th>Freigabe</th></tr></thead><tbody>${cs.map(c => { const out = c.from === n.id, o = nd(out ? c.to : c.from), st = connStatus(c);
      return `<tr data-go="conn:${c.id}"><td>${out ? 'ausgehend' : 'eingehend'}</td><td><b style="font-weight:600">${esc(o.name)}</b><div class="r-note">${esc(c.purpose || '')}</div></td><td class="num">${esc(c.proto)} · ${esc(c.port)}</td><td class="num">${fwsOf(c).map(f => esc(fwBy(f).name)).join('<br>') || '—'}</td><td>${st === 'intra' ? '<span class="pill exp">zonenintern</span>' : pill(st)}</td></tr>`; }).join('') || '<tr><td colspan="5" style="color:var(--ink-2)">Keine Verbindungen dokumentiert.</td></tr>'}</tbody></table></div>
    ${adr}${links}
    </article>
    <aside><div class="box"><div class="eyebrow">Auf einen Blick</div><dl class="kv" style="grid-template-columns:86px minmax(0,1fr)"><dt>Zone</dt><dd>${esc(segName(n.seg))}</dd><dt>Kritikalität</dt><dd>${esc(n.crit)}</dd><dt>ArchiMate</dt><dd>${esc(t.am[0])}</dd><dt>Verbindungen</dt><dd>${cs.length}</dd></dl>
      <button class="btn${ed ? ' pri' : ''}" data-act="doc-edit">${ico(ed ? 'check' : 'edit')} ${ed ? 'Bearbeiten beenden' : 'Seite bearbeiten'}</button><button class="btn" data-go="node:${n.id}">${ico('canvas')} Im Canvas zeigen</button><button class="btn" data-cmd="export-md">${ico('download')} Alle Seiten als Markdown</button></div>
    <div class="box"><div class="eyebrow">Objektgruppe</div>${ed ? fld('Gruppenname', 'node', n.id, 'grp.name', n.grp.name, {mono: true}) + fld('Adressen', 'node', n.id, 'grp.m', pairsText(n.grp.m), {rows: Math.max(2, n.grp.m.length + 1), as: 'pairs', mono: true, ph: '10.0.0.10  app-01'}) : grpBox(n.grp)}<span class="hint">Diese Gruppe erscheint als Quelle oder Ziel in den Firewall-Regeln.</span></div></aside></div>`;
}

export function initDocs() {
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-doc]');
    if (b) { S.docSel = b.dataset.doc; renderDocs(); $('#doc-body').scrollTop = 0; }
  });
}
