// Inspektor: rechte Spalte im Canvas. Zeigt und bearbeitet, was ausgewählt ist.
import { $, esc, cut } from '../core/util.js';
import { ico } from '../core/icons.js';
import { TYPES, PROV, ST, RULE_STATUS, AREA_KIND, CRIT, FW_SHAPE, FW_LBL, fwLblKey, pill } from '../core/catalog.js';
import { M, S, R, D, nd, fwBy, cn, areaBy, segName, connStatus, fwsOf, inRect } from '../core/state.js';
import { fld, fld2, pairsText } from './ui.js';

const hopRow = (kind, icon, title, meta, extra = '') => `<li class="hop ${kind}"><span class="hi">${ico(icon)}</span><div><b>${title}</b><div class="hm">${meta}</div>${extra}</div></li>`;
const dot = c => `<span class="dot" style="background:var(--${c})"></span>`;
function connRow(c, self) {
  const a = nd(c.from), b = nd(c.to), st = connStatus(c), out = c.from === self, n = fwsOf(c).length;
  const other = self ? (out ? '→ ' + b.name : '← ' + a.name) : `${a.name} → ${b.name}`;
  return `<button class="row" data-go="conn:${c.id}">${dot(ST[st].c)}<span class="rt"><b>${esc(other)}</b><small>${esc(c.proto)} · ${esc(c.port)}${n ? ` · ${n} Firewall${n > 1 ? 's' : ''}` : ''}</small></span></button>`;
}
const statusOpts = RULE_STATUS.map(k => [k, ST[k].l]);
export const ticketList = () => `<datalist id="dl-tickets">${Object.entries(M.tickets).map(([id, t]) => `<option value="${esc(id)}">${esc(cut(t.title || '', 60))}</option>`).join('')}</datalist>`;
const del = label => `<button class="btn danger" data-act="delete">${ico('trash')} ${label}</button>`;

function overview() {
  const rs = D.rules, n = k => rs.filter(r => r.status === k).length;
  const open = M.conns.filter(c => ['pending', 'missing', 'nopath'].includes(connStatus(c)));
  const odd = rs.filter(r => r.status === 'expired' || r.status === 'undoc');
  const zones = M.areas.filter(a => a.kind === 'zone');
  const empty = !M.areas.length && !M.nodes.length;
  return `<div><div class="eyebrow">Gesamtübersicht</div><h2>${esc(M.meta.name)}${M.meta.env ? ', ' + esc(M.meta.env) : ''}</h2></div>
    <p class="hint" style="margin:0">${empty ? 'Das Projekt ist noch leer. Links unter „Struktur“ eine Zone auf die Zeichenfläche ziehen, dann Bausteine hineinlegen und verbinden.' : 'Ein Modell, mehrere Sichten: Was hier gezeichnet wird, speist Deployment-Sicht, Firewall-Regelwerk, Komponenten-Doku und 3D-Ansicht.'}</p>
    <div class="stats"><div class="stat"><b>${M.nodes.length}</b><span>Komponenten</span></div><div class="stat"><b>${M.conns.length}</b><span>Verbindungen</span></div><div class="stat"><b>${M.fws.length}</b><span>Firewalls</span></div><div class="stat"><b>${rs.length}</b><span>Firewall-Regeln</span></div></div>
    <div><h3>Freigaben nach Status</h3><div class="pills"><span class="pill ok">${n('ok')} umgesetzt</span><span class="pill pend">${n('pending')} beantragt</span><span class="pill miss">${n('missing') + n('undoc')} ohne Ticket</span><span class="pill exp">${n('expired')} abgelaufen</span></div></div>
    <div><h3>Offene Punkte</h3><div class="rows">${open.map(c => connRow(c)).join('')}${odd.map(r => `<button class="row" data-go="rule:${r.id}">${dot(ST[r.status].c)}<span class="rt"><b>${esc(r.name)}</b><small>${esc(fwBy(r.fw).name)} · ${ST[r.status].l}</small></span></button>`).join('') || (open.length ? '' : '<span class="hint">Keine offenen Punkte.</span>')}</div></div>
    ${zones.length ? `<div><h3>Zonen</h3><div class="rows">${zones.map(a => `<button class="row" data-go="area:${a.id}">${dot('p-' + a.prov)}<span class="rt"><b>${esc(a.label)}</b><small>${esc(a.sub)}</small></span></button>`).join('')}</div></div>` : ''}
    <div><h3>Szenarien</h3><div class="rows">${M.scenarios.map(s => `<div class="row edit"><input data-o="scen" data-id="${s.id}" data-p="label" data-k="scen:${s.id}:label" value="${esc(s.label)}" aria-label="Name des Szenarios"><small>${s.conns.length}</small><button class="ibtn sm" data-act="scen-del:${s.id}" aria-label="Szenario ${esc(s.label)} löschen" title="Szenario löschen">${ico('trash')}</button></div>`).join('') || '<span class="hint">Ein Szenario ist eine benannte Folge von Verbindungen, zum Beispiel „Anmeldung“.</span>'}</div>
      <button class="btn" style="margin-top:6px" data-act="scen-add">${ico('plus')} Szenario anlegen</button></div>
    <button class="btn" data-cmd="project">${ico('edit')} Projektangaben bearbeiten</button>`;
}

function nodePanel(n) {
  const t = TYPES[n.type], cs = M.conns.filter(c => c.from === n.id || c.to === n.id);
  return `<div class="ihead" style="--cc:var(--c-${t.cat})"><span class="tile">${ico(t.icon)}</span><div><div class="eyebrow">${esc(t.label)} · ${esc(segName(n.seg))}</div><h2>${esc(n.name)}</h2></div></div>
    ${fld('Name', 'node', n.id, 'name', n.name)}${fld('Technologie', 'node', n.id, 'tech', n.tech)}
    ${fld2(fld('Typ', 'node', n.id, 'type', n.type, {options: Object.entries(TYPES).map(([k, v]) => [k, v.label])}), fld('Kritikalität', 'node', n.id, 'crit', n.crit, {options: CRIT.map(c => [c, c])}))}
    ${fld('Verantwortlich', 'node', n.id, 'owner', n.owner, {ph: 'Team oder Person'})}
    ${fld('Beschreibung', 'node', n.id, 'desc', n.desc, {rows: 3, ph: 'Was macht diese Komponente?'})}
    <div><h3>Objektgruppe für Firewall-Regeln</h3>${fld('Gruppenname', 'node', n.id, 'grp.name', n.grp.name, {mono: true})}
      ${fld('Adressen', 'node', n.id, 'grp.m', pairsText(n.grp.m), {rows: Math.max(2, n.grp.m.length + 1), as: 'pairs', mono: true, ph: '10.0.0.10  app-01', hint: 'Je Zeile eine Adresse oder ein Netz, dahinter eine Bezeichnung.'})}</div>
    <dl class="kv"><dt>Zone</dt><dd>${esc(segName(n.seg))}</dd><dt>ArchiMate</dt><dd>${esc(t.am[0])}</dd></dl>
    <div><h3>Verbindungen (${cs.length})</h3><div class="rows">${cs.map(c => connRow(c, n.id)).join('') || '<span class="hint">Noch keine. Am blauen Punkt ziehen, um zu verbinden.</span>'}</div></div>
    <div class="btns"><button class="btn" data-go="doc:${n.id}">${ico('doc')} Dokumentation</button><button class="btn" data-act="dup:${n.id}">${ico('plus')} Duplizieren</button>${del('Löschen')}</div>`;
}

function connPanel(c) {
  const a = nd(c.from), b = nd(c.to), st = connStatus(c), r = R.get(c.id), rs = D.rules.filter(x => x.conn === c.id), multi = rs.length > 1;
  const hops = rs.map(x => { const f = fwBy(x.fw), o = (c.per && c.per[x.fw]) || {};
    return hopRow('f', 'firewall', esc(f.name), `Regel ${x.id} · ${esc(x.src.name)} → ${esc(x.dst.name)} · ${esc(x.svc)}`,
      `<div class="hr">${x.ticket ? `<span class="chip">${esc(x.ticket)}</span>` : ''}${pill(x.status)}</div>${multi ? `<div class="fld2 tight">${fld('Status hier', 'conn', c.id, `per.${x.fw}.status`, o.status || '', {options: [['', 'wie Verbindung'], ...statusOpts]})}${fld('Ticket hier', 'conn', c.id, `per.${x.fw}.ticket`, o.ticket === null ? '-' : o.ticket || '', {list: 'dl-tickets', ph: 'wie Verbindung', mono: true})}</div>` : ''}`); }).join('');
  const miss = rs.filter(x => x.status === 'missing' || x.status === 'undoc').length;
  const head = st === 'intra' ? '<span class="pill exp">Zonenintern, keine Firewall</span>' : pill(st);
  return `${ticketList()}<div><div class="eyebrow">Verbindung</div><h2>${esc(a.name)} → ${esc(b.name)}</h2><div style="margin-top:7px">${head}</div></div>
    ${r && r.nopath ? `<p class="callout">Zwischen ${esc(segName(a.seg))} und ${esc(segName(b.seg))} ist kein Übergang modelliert. Eine Firewall zwischen die Zonen setzen oder an einer Firewall einen Übergang anlegen.</p>` : ''}
    ${fld2(fld('Protokoll', 'conn', c.id, 'proto', c.proto), fld('Port', 'conn', c.id, 'port', c.port, {mono: true}))}
    ${fld2(fld('Transport', 'conn', c.id, 'transport', c.transport || 'tcp', {options: [['tcp', 'TCP'], ['udp', 'UDP'], ['icmp', 'ICMP'], ['ip', 'IP']]}), fld('Gültig', 'conn', c.id, 'valid', c.valid || '', {ph: 'unbefristet'}))}
    ${fld('Zweck', 'conn', c.id, 'purpose', c.purpose, {rows: 2, ph: 'Wozu wird die Verbindung gebraucht?'})}
    ${rs.length ? `<div><h3>Freigabe${multi ? ' (gilt für alle Firewalls, sofern unten nichts anderes steht)' : ''}</h3>${fld2(fld('Status', 'conn', c.id, 'status', c.status || 'missing', {options: statusOpts}), fld('Ticket', 'conn', c.id, 'ticket', c.ticket || '', {list: 'dl-tickets', ph: 'kein Ticket', mono: true}))}</div>` : ''}
    <div><h3>Netzwerkpfad</h3><ol class="hops">${hopRow('', TYPES[a.type].icon, esc(a.name), esc(segName(a.seg)) + ' · ' + esc(a.grp.name))}${hops}${hopRow('', TYPES[b.type].icon, esc(b.name), esc(segName(b.seg)) + ' · ' + esc(b.grp.name))}</ol></div>
    ${M.scenarios.length ? `<div><h3>Teil der Szenarien</h3><div class="checks">${M.scenarios.map(s => `<label><input type="checkbox" data-scn="${s.id}" data-conn="${c.id}"${s.conns.includes(c.id) ? ' checked' : ''}> ${esc(s.label)}</label>`).join('')}</div></div>` : ''}
    ${miss ? `<button class="btn pri" data-act="ticket:${c.id}">${ico('ticket')} Ticket für ${miss} Freigabe${miss > 1 ? 'n' : ''} anlegen</button>` : ''}
    <div class="btns">${rs.length ? `<button class="btn" data-go="rule:${rs[0].id}">${ico('table')} Im Regelwerk</button>` : ''}<button class="btn" data-act="swap:${c.id}">${ico('swap')} Richtung umkehren</button>${del('Löschen')}</div>`;
}

function fwPanel(f) {
  const rs = D.rules.filter(r => r.fw === f.id), trs = M.transitions.filter(t => t.hops.includes(f.id));
  return `<div class="ihead" style="--cc:var(--fw-ic)"><span class="tile">${ico('firewall')}</span><div><div class="eyebrow">${esc(f.kind)}</div><h2 class="mono" style="font-size:16px">${esc(f.name)}</h2></div></div>
    ${fld('Name', 'fw', f.id, 'name', f.name, {mono: true})}
    ${fld2(fld('Art', 'fw', f.id, 'kind', f.kind), fld('Modell', 'fw', f.id, 'vendor', f.vendor, {ph: 'Hersteller, Typ'}))}
    ${fld('Verwaltung', 'fw', f.id, 'mgmt', f.mgmt, {ph: 'z. B. Panorama, Terraform'})}
    ${fld2(fld('Seite A', 'fw', f.id, 'a', f.a), fld('Seite B', 'fw', f.id, 'b', f.b))}
    ${fld2(fld('Form in 3D', 'fw', f.id, 'shape', f.shape, {options: Object.entries(FW_SHAPE)}), fld('Beschriftung', 'fw', f.id, 'lblpos', fwLblKey(f), {options: [...Object.keys(FW_LBL).map(k => [k, k]), ...(fwLblKey(f) === 'frei' ? [['frei', 'frei gesetzt']] : [])]}))}
    <div><h3>Übergänge über diese Firewall (${trs.length})</h3><div class="rows">${trs.map(t => { const via = t.hops.filter(h => typeof h === 'string' && h !== f.id).map(h => fwBy(h).name);
      return `<div class="row edit"><span class="rt"><b>${esc(segName(t.a))} ↔ ${esc(segName(t.b))}</b>${via.length ? `<small>zusammen mit ${esc(via.join(', '))}</small>` : ''}</span><button class="ibtn sm" data-act="tr-del:${t.id}" aria-label="Übergang löschen" title="Übergang löschen">${ico('trash')}</button></div>`; }).join('') || '<span class="hint">Noch kein Übergang. Ohne Übergang läuft keine Verbindung durch diese Firewall.</span>'}</div>
      <button class="btn" style="margin-top:6px" data-act="tr-add:${f.id}">${ico('plus')} Übergang hinzufügen</button></div>
    <div><h3>Regeln (${rs.length})</h3><div class="rows">${rs.map(r => `<button class="row" data-go="${r.conn ? 'conn:' + r.conn : 'rule:' + r.id}">${dot(ST[r.status].c)}<span class="rt"><b>${esc(r.src.name)} → ${esc(r.dst.name)}</b><small>${r.id} · ${esc(r.svc)} · ${esc(r.ticket || 'kein Ticket')}</small></span></button>`).join('')}</div></div>
    <div class="btns"><button class="btn" data-go="fw:${f.id}">${ico('table')} Regelwerk öffnen</button>${del('Löschen')}</div>`;
}

function areaPanel(a) {
  const inside = M.nodes.filter(n => inRect(a, n.x, n.y)), ids = new Set(inside.map(n => n.id));
  const cross = M.conns.filter(c => ids.has(c.from) !== ids.has(c.to)), net = a.kind === 'zone' || a.kind === 'subzone';
  return `<div><div class="eyebrow">${AREA_KIND[a.kind]}</div><h2>${esc(a.label)}</h2></div>
    ${fld('Name', 'area', a.id, 'label', a.label)}
    ${fld(net ? 'Netz, Standort' : 'Unterzeile', 'area', a.id, 'sub', a.sub, {mono: true, ph: net ? 'Region · Netz 10.0.0.0/16' : ''})}
    ${net ? fld2(fld('Anbieter', 'area', a.id, 'prov', a.prov, {options: Object.entries(PROV).map(([k, v]) => [k, v.label])}), fld('Netzsegment', 'seg', a.seg, 'name', segName(a.seg), {hint: 'Name in Regeln und Zonenmatrix'})) : ''}
    ${fld2(fld('Breite', 'area', a.id, 'w', a.w, {as: 'num', num: true}), fld('Höhe', 'area', a.id, 'h', a.h, {as: 'num', num: true}))}
    ${a.kind === 'zone' ? fld('Unterzeile', 'area', a.id, 'inline', a.inline ? '1' : '', {as: 'bool', options: [['', 'unter dem Titel'], ['1', 'neben dem Titel']]}) : ''}
    <dl class="kv"><dt>Komponenten</dt><dd>${inside.length}</dd><dt>Übergänge</dt><dd>${cross.length} Verbindungen über die Grenze</dd></dl>
    <p class="hint" style="margin:0">An der Kopfzeile ziehen, um die Fläche samt Inhalt zu verschieben. An den Griffen ziehen, um die Größe zu ändern.</p>
    ${inside.length ? `<div><h3>Enthaltene Komponenten</h3><div class="rows">${inside.map(n => `<button class="row" data-go="node:${n.id}">${dot('c-' + TYPES[n.type].cat)}<span class="rt"><b>${esc(n.name)}</b><small>${esc(n.tech)}</small></span></button>`).join('')}</div></div>` : ''}
    <div class="btns">${del('Fläche löschen')}</div>`;
}

export function renderInsp() {
  const el = $('#insp'), s = S.sel;
  const o = s && {node: nd, conn: cn, fw: fwBy, area: areaBy}[s.t](s.id);
  el.innerHTML = !o ? overview() : s.t === 'node' ? nodePanel(o) : s.t === 'conn' ? connPanel(o) : s.t === 'fw' ? fwPanel(o) : areaPanel(o);
}
