// Inspector: right column in the canvas. Shows and edits whatever is selected.
import { $, esc, cut } from '../core/util.js';
import { ico } from '../core/icons.js';
import { TYPES, PROV, ROLES, ST, RULE_STATUS, AREA_KIND, areaKindLabel, CRIT, FW_SHAPE, FW_LBL, fwLblKey, pill } from '../core/catalog.js';
import { M, S, R, D, nd, fwBy, cn, areaBy, segName, connStatus, fwsOf, inRect } from '../core/state.js';
import { fld, fld2, fold, sect, pairsText } from './ui.js';
import { interfaceOf } from '../core/interfaces.js';

const hopRow = (kind, icon, title, meta) => `<li class="hop ${kind}"><span class="hi">${ico(icon)}</span><div><b>${title}</b><div class="hm">${meta}</div></div></li>`;
const dot = c => `<span class="dot" style="background:var(--${c})"></span>`;
function connRow(c, self) {
  const a = nd(c.from), b = nd(c.to), st = connStatus(c), out = c.from === self, n = fwsOf(c).length;
  const other = self ? (out ? '→ ' + b.name : '← ' + a.name) : `${a.name} → ${b.name}`;
  return `<button class="row" data-go="conn:${c.id}">${dot(ST[st].c)}<span class="rt"><b>${esc(other)}</b><small>${esc(c.proto)} · ${esc(c.port)}${n ? ` · ${n} Firewall${n > 1 ? 's' : ''}` : ''}</small></span></button>`;
}
const statusOpts = RULE_STATUS.map(k => [k, ST[k].l]);
export const ticketList = () => `<datalist id="dl-tickets">${Object.entries(M.tickets).map(([id, t]) => `<option value="${esc(id)}">${esc(cut(t.title || '', 60))}</option>`).join('')}</datalist>`;
const del = label => `<button class="btn danger" data-act="delete">${ico('trash')} ${label}</button>`;

// Structure of every view: at the top, what is selected; then the fields that are almost always needed; rarely used things collapsed; the actions last.
function overview() {
  const rs = D.rules, n = k => rs.filter(r => r.status === k).length;
  const open = M.conns.filter(c => ['pending', 'missing', 'nopath'].includes(connStatus(c)));
  const odd = rs.filter(r => r.status === 'expired' || r.status === 'undoc');
  const zones = M.areas.filter(a => a.kind === 'zone');
  const empty = !M.areas.length && !M.nodes.length;
  const pills = [['ok', n('ok'), 'umgesetzt'], ['pend', n('pending'), 'beantragt'], ['miss', n('missing') + n('undoc'), 'ohne Ticket'], ['exp', n('expired'), 'abgelaufen']].filter(x => x[1]);
  const todo = open.map(c => connRow(c)).join('') + odd.map(r => `<button class="row" data-go="rule:${r.id}">${dot(ST[r.status].c)}<span class="rt"><b>${esc(r.name)}</b><small>${esc(fwBy(r.fw).name)} · ${ST[r.status].l}</small></span></button>`).join('');
  return `<div><div class="eyebrow">Übersicht</div><h2>${esc(M.meta.name)}${M.meta.env ? ', ' + esc(M.meta.env) : ''}</h2>
      ${empty ? '' : `<p class="meta">${M.nodes.length} Komponenten · ${M.conns.length} Verbindungen · ${M.fws.length} Firewalls</p>`}</div>
    ${pills.length ? sect('Freigaben', `<div class="pills">${pills.map(([c, k, l]) => `<span class="pill ${c}">${k} ${l}</span>`).join('')}</div>`) : ''}
    ${empty ? '' : sect('Offene Punkte', `<div class="rows">${todo || '<span class="hint">Keine offenen Punkte.</span>'}</div>`, todo ? open.length + odd.length : null)}
    ${zones.length ? fold('ov.zones', 'Zonen', `<div class="rows">${zones.map(a => `<button class="row" data-go="area:${a.id}">${dot('p-' + a.prov)}<span class="rt"><b>${esc(a.label)}</b><small>${esc(a.sub)}</small></span></button>`).join('')}</div>`, zones.length) : ''}
    ${empty ? '' : fold('ov.scen', 'Szenarien', `<div class="rows">${M.scenarios.map(s => `<div class="row edit"><input data-o="scen" data-id="${s.id}" data-p="label" data-k="scen:${s.id}:label" value="${esc(s.label)}" aria-label="Name des Szenarios"><small>${s.conns.length}</small><button class="ibtn sm" data-act="scen-del:${s.id}" aria-label="Szenario ${esc(s.label)} löschen" title="Szenario löschen">${ico('trash')}</button></div>`).join('')}</div>
      <button class="btn" data-act="scen-add">${ico('plus')} Szenario</button>`, M.scenarios.length)}`;
}

function nodePanel(n) {
  const t = TYPES[n.type], cs = M.conns.filter(c => c.from === n.id || c.to === n.id);
  return `<div class="ihead" style="--cc:var(--c-${t.cat})"><span class="tile">${ico(t.icon)}</span><div><div class="eyebrow">${esc(t.label)} · ${esc(segName(n.seg))}</div><h2>${esc(n.name)}</h2></div></div>
    ${fld('Name', 'node', n.id, 'name', n.name)}${fld('Technologie', 'node', n.id, 'tech', n.tech)}
    ${fld2(fld('Typ', 'node', n.id, 'type', n.type, {options: Object.entries(TYPES).map(([k, v]) => [k, v.label])}), fld('Kritikalität', 'node', n.id, 'crit', n.crit, {options: CRIT.map(c => [c, c])}))}
    ${fld2(fld('Verantwortlich', 'node', n.id, 'owner', n.owner, {ph: 'Team oder Person'}), fld('Zugehörigkeit', 'node', n.id, 'ext', n.ext ? '1' : '', {as: 'bool', options: [['', 'Teil des Systems'], ['1', 'Nachbarsystem']]}))}
    ${fld('Beschreibung', 'node', n.id, 'desc', n.desc, {rows: 3, ph: 'Was macht diese Komponente?'})}
    ${sect('Verbindungen', `<div class="rows">${cs.map(c => connRow(c, n.id)).join('') || '<span class="hint">Noch keine. Am blauen Punkt ziehen.</span>'}</div>`, cs.length || null)}
    ${fold('node.grp', 'Objektgruppe', fld('Gruppenname', 'node', n.id, 'grp.name', n.grp.name, {mono: true})
      + fld('Adressen', 'node', n.id, 'grp.m', pairsText(n.grp.m), {rows: Math.max(2, n.grp.m.length + 1), as: 'pairs', mono: true, ph: '10.0.0.10  app-01'}), n.grp.m.length)}
    <div class="btns"><button class="btn" data-go="doc:${n.id}">${ico('doc')} Dokumentation</button><button class="btn" data-act="dup:${n.id}">${ico('plus')} Duplizieren</button>${del('Löschen')}</div>`;
}

function connPanel(c) {
  const a = nd(c.from), b = nd(c.to), st = connStatus(c), r = R.get(c.id), rs = D.rules.filter(x => x.conn === c.id), multi = rs.length > 1;
  const hops = rs.map(x => `<li class="hop f"><span class="hi">${ico('firewall')}</span><div><b class="mono">${esc(fwBy(x.fw).name)}</b><div class="hr">${pill(x.status)}${x.ticket ? `<span class="chip">${esc(x.ticket)}</span>` : ''}</div></div></li>`).join('');
  const per = rs.map(x => { const o = (c.per && c.per[x.fw]) || {};
    return fld2(fld(`Status ${esc(fwBy(x.fw).name)}`, 'conn', c.id, `per.${x.fw}.status`, o.status || '', {options: [['', 'wie Verbindung'], ...statusOpts]}), fld('Ticket', 'conn', c.id, `per.${x.fw}.ticket`, o.ticket === null ? '-' : o.ticket || '', {list: 'dl-tickets', ph: 'wie Verbindung', mono: true})); }).join('');
  const miss = rs.filter(x => x.status === 'missing' || x.status === 'undoc').length;
  const head = st === 'intra' ? '<span class="pill exp">Zonenintern</span>' : pill(st);
  return `${ticketList()}<div><div class="eyebrow">Verbindung</div><h2>${esc(a.name)} → ${esc(b.name)}</h2><div class="pillrow">${head}</div></div>
    ${r && r.nopath ? `<p class="callout">Zwischen ${esc(segName(a.seg))} und ${esc(segName(b.seg))} ist kein Übergang modelliert. Eine Firewall zwischen die Zonen setzen oder an einer Firewall einen Übergang anlegen.</p>` : ''}
    ${fld2(fld('Protokoll', 'conn', c.id, 'proto', c.proto), fld('Port', 'conn', c.id, 'port', c.port, {mono: true}))}
    ${fld('Zweck', 'conn', c.id, 'purpose', c.purpose, {rows: 2, ph: 'Wozu wird die Verbindung gebraucht?'})}
    ${rs.length ? fld2(fld('Freigabe', 'conn', c.id, 'status', c.status || 'missing', {options: statusOpts}), fld('Ticket', 'conn', c.id, 'ticket', c.ticket || '', {list: 'dl-tickets', ph: 'kein Ticket', mono: true})) : ''}
    ${miss ? `<button class="btn pri" data-act="ticket:${c.id}">${ico('ticket')} Ticket für ${miss} Freigabe${miss > 1 ? 'n' : ''} anlegen</button>` : ''}
    ${sect('Netzwerkpfad', `<ol class="hops">${hopRow('', TYPES[a.type].icon, esc(a.name), esc(segName(a.seg)))}${hops}${hopRow('', TYPES[b.type].icon, esc(b.name), esc(segName(b.seg)))}</ol>`)}
    ${multi ? fold('conn.per', 'Abweichend je Firewall', per) : ''}
    ${fold('conn.more', 'Transport und Gültigkeit', fld2(fld('Transport', 'conn', c.id, 'transport', c.transport || 'tcp', {options: [['tcp', 'TCP'], ['udp', 'UDP'], ['icmp', 'ICMP'], ['ip', 'IP']]}), fld('Gültig', 'conn', c.id, 'valid', c.valid || '', {ph: 'unbefristet'})))}
    ${M.scenarios.length ? fold('conn.scen', 'Szenarien', `<div class="checks">${M.scenarios.map(s => `<label><input type="checkbox" data-scn="${s.id}" data-conn="${c.id}"${s.conns.includes(c.id) ? ' checked' : ''}> ${esc(s.label)}</label>`).join('')}</div>`, M.scenarios.filter(s => s.conns.includes(c.id)).length) : ''}
    <div class="btns">${interfaceOf(M, c.id) ? `<button class="btn" data-go="ifc:${c.id}">${ico('context')} Schnittstelle</button>` : ''}${rs.length ? `<button class="btn" data-go="rule:${rs[0].id}">${ico('table')} Im Regelwerk</button>` : ''}<button class="btn" data-act="swap:${c.id}">${ico('swap')} Umkehren</button>${del('Löschen')}</div>`;
}

function fwPanel(f) {
  const rs = D.rules.filter(r => r.fw === f.id), trs = M.transitions.filter(t => t.hops.includes(f.id));
  return `<div class="ihead" style="--cc:var(--fw-ic)"><span class="tile">${ico('firewall')}</span><div><div class="eyebrow">${esc(f.kind)}</div><h2 class="mono">${esc(f.name)}</h2></div></div>
    ${fld('Name', 'fw', f.id, 'name', f.name, {mono: true})}
    ${fld2(fld('Art', 'fw', f.id, 'kind', f.kind), fld('Modell', 'fw', f.id, 'vendor', f.vendor, {ph: 'Hersteller, Typ'}))}
    ${fld('Verwaltung', 'fw', f.id, 'mgmt', f.mgmt, {ph: 'z. B. Panorama, Terraform'})}
    ${fld2(fld('Seite A', 'fw', f.id, 'a', f.a), fld('Seite B', 'fw', f.id, 'b', f.b))}
    ${sect('Übergänge', `<div class="rows">${trs.map(t => { const via = t.hops.filter(h => typeof h === 'string' && h !== f.id).map(h => fwBy(h).name);
      return `<div class="row edit"><span class="rt"><b>${esc(segName(t.a))} ↔ ${esc(segName(t.b))}</b>${via.length ? `<small>mit ${esc(via.join(', '))}</small>` : ''}</span><button class="ibtn sm" data-act="tr-del:${t.id}" aria-label="Übergang löschen" title="Übergang löschen">${ico('trash')}</button></div>`; }).join('') || '<span class="hint">Ohne Übergang läuft keine Verbindung durch diese Firewall.</span>'}</div>
      <button class="btn" style="margin-top:6px" data-act="tr-add:${f.id}">${ico('plus')} Übergang</button>`, trs.length || null)}
    ${rs.length ? fold('fw.rules', 'Regeln', `<div class="rows">${rs.map(r => `<button class="row" data-go="${r.conn ? 'conn:' + r.conn : 'rule:' + r.id}">${dot(ST[r.status].c)}<span class="rt"><b>${esc(r.src.name)} → ${esc(r.dst.name)}</b><small>${esc(r.svc)} · ${esc(r.ticket || 'kein Ticket')}</small></span></button>`).join('')}</div>`, rs.length) : ''}
    ${fold('fw.look', 'Darstellung', fld2(fld('Form in 3D', 'fw', f.id, 'shape', f.shape, {options: Object.entries(FW_SHAPE)}), fld('Beschriftung', 'fw', f.id, 'lblpos', fwLblKey(f), {options: [...Object.keys(FW_LBL).map(k => [k, k]), ...(fwLblKey(f) === 'frei' ? [['frei', 'frei gesetzt']] : [])]})))}
    <div class="btns"><button class="btn" data-go="fw:${f.id}">${ico('table')} Regelwerk</button>${del('Löschen')}</div>`;
}

function areaPanel(a) {
  const inside = M.nodes.filter(n => inRect(a, n.x, n.y)), net = a.kind === 'zone' || a.kind === 'subzone';
  const roles = Object.entries(ROLES).filter(([, r]) => r.kind === a.kind).map(([k, r]) => [k, `${PROV[r.prov].label}: ${r.label}`]);
  return `<div><div class="eyebrow">${esc(areaKindLabel(a))}</div><h2>${esc(a.label)}</h2></div>
    ${fld('Name', 'area', a.id, 'label', a.label)}
    ${roles.length ? fld('Art', 'area', a.id, 'role', a.role || '', {options: [['', AREA_KIND[a.kind]], ...roles]}) : ''}
    ${fld(net ? 'Netz, Standort' : 'Unterzeile', 'area', a.id, 'sub', a.sub, {mono: true, ph: net ? 'Region · Netz 10.0.0.0/16' : ''})}
    ${net ? fld2(fld('Anbieter', 'area', a.id, 'prov', a.prov, {options: Object.entries(PROV).map(([k, v]) => [k, v.label])}), fld('Netzsegment', 'seg', a.seg, 'name', segName(a.seg))) : ''}
    ${inside.length ? fold('area.nodes', 'Komponenten', `<div class="rows">${inside.map(n => `<button class="row" data-go="node:${n.id}">${dot('c-' + TYPES[n.type].cat)}<span class="rt"><b>${esc(n.name)}</b><small>${esc(n.tech)}</small></span></button>`).join('')}</div>`, inside.length) : ''}
    ${fold('area.look', 'Darstellung', fld2(fld('Breite', 'area', a.id, 'w', a.w, {as: 'num', num: true}), fld('Höhe', 'area', a.id, 'h', a.h, {as: 'num', num: true}))
      + (a.kind === 'zone' ? fld('Unterzeile', 'area', a.id, 'inline', a.inline ? '1' : '', {as: 'bool', options: [['', 'unter dem Titel'], ['1', 'neben dem Titel']]}) : ''))}
    <div class="btns">${del('Löschen')}</div>`;
}

export function renderInsp() {
  const el = $('#insp'), s = S.sel;
  const o = s && {node: nd, conn: cn, fw: fwBy, area: areaBy}[s.t](s.id);
  el.innerHTML = !o ? overview() : s.t === 'node' ? nodePanel(o) : s.t === 'conn' ? connPanel(o) : s.t === 'fw' ? fwPanel(o) : areaPanel(o);
}
