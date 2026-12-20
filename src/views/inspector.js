// Inspector: right column in the canvas. Shows and edits whatever is selected.
import { $, esc, cut } from '../core/util.js';
import { ico } from '../core/icons.js';
import { TYPES, PROV, ROLES, ST, RULE_STATUS, AREA_KIND, areaKindLabel, CRIT, critLabel, FW_SHAPE, FW_LBL, fwLblKey, fwLblLabel, pill } from '../core/catalog.js';
import { M, S, R, D, nd, fwBy, cn, areaBy, segName, connStatus, fwsOf, inRect } from '../core/state.js';
import { fld, fld2, fold, sect, pairsText } from './ui.js';
import { interfaceOf } from '../core/interfaces.js';
import { tr, trn } from '../core/i18n.js';

const hopRow = (kind, icon, title, meta) => `<li class="hop ${kind}"><span class="hi">${ico(icon)}</span><div><b>${title}</b><div class="hm">${meta}</div></div></li>`;
const dot = c => `<span class="dot" style="background:var(--${c})"></span>`;
function connRow(c, self) {
  const a = nd(c.from), b = nd(c.to), st = connStatus(c), out = c.from === self, n = fwsOf(c).length;
  const other = self ? (out ? '→ ' + b.name : '← ' + a.name) : `${a.name} → ${b.name}`;
  return `<button class="row" data-go="conn:${c.id}">${dot(ST[st].c)}<span class="rt"><b>${esc(other)}</b><small>${esc(c.proto)} · ${esc(c.port)}${n ? ` · ${trn('inspector.fwCount', n)}` : ''}</small></span></button>`;
}
const statusOpts = () => RULE_STATUS.map(k => [k, ST[k].l]);
export const ticketList = () => `<datalist id="dl-tickets">${Object.entries(M.tickets).map(([id, t]) => `<option value="${esc(id)}">${esc(cut(t.title || '', 60))}</option>`).join('')}</datalist>`;
const del = label => `<button class="btn danger" data-act="delete">${ico('trash')} ${label}</button>`;

// Structure of every view: at the top, what is selected; then the fields that are almost always needed; rarely used things collapsed; the actions last.
function overview() {
  const rs = D.rules, n = k => rs.filter(r => r.status === k).length;
  const open = M.conns.filter(c => ['pending', 'missing', 'nopath'].includes(connStatus(c)));
  const odd = rs.filter(r => r.status === 'expired' || r.status === 'undoc');
  const zones = M.areas.filter(a => a.kind === 'zone');
  const empty = !M.areas.length && !M.nodes.length;
  const pills = [['ok', n('ok')], ['pend', n('pending')], ['miss', n('missing') + n('undoc')], ['exp', n('expired')]].filter(x => x[1]);
  const todo = open.map(c => connRow(c)).join('') + odd.map(r => `<button class="row" data-go="rule:${r.id}">${dot(ST[r.status].c)}<span class="rt"><b>${esc(r.name)}</b><small>${esc(fwBy(r.fw).name)} · ${ST[r.status].l}</small></span></button>`).join('');
  return `<div><div class="eyebrow">${tr('inspector.overview')}</div><h2>${esc(M.meta.name)}${M.meta.env ? ', ' + esc(M.meta.env) : ''}</h2>
      ${empty ? '' : `<p class="meta">${trn('inspector.ov.nodes', M.nodes.length)} · ${trn('inspector.ov.conns', M.conns.length)} · ${trn('inspector.ov.fws', M.fws.length)}</p>`}</div>
    ${pills.length ? sect(tr('inspector.clearances'), `<div class="pills">${pills.map(([c, k]) => `<span class="pill ${c}">${tr('inspector.pill.' + c, {n: k})}</span>`).join('')}</div>`) : ''}
    ${empty ? '' : sect(tr('inspector.todo'), `<div class="rows">${todo || `<span class="hint">${tr('inspector.todoNone')}</span>`}</div>`, todo ? open.length + odd.length : null)}
    ${zones.length ? fold('ov.zones', tr('inspector.zones'), `<div class="rows">${zones.map(a => `<button class="row" data-go="area:${a.id}">${dot('p-' + a.prov)}<span class="rt"><b>${esc(a.label)}</b><small>${esc(a.sub)}</small></span></button>`).join('')}</div>`, zones.length) : ''}
    ${empty ? '' : fold('ov.scen', tr('inspector.scenarios'), `<div class="rows">${M.scenarios.map(s => `<div class="row edit"><input data-o="scen" data-id="${s.id}" data-p="label" data-k="scen:${s.id}:label" value="${esc(s.label)}" aria-label="${tr('inspector.scenName')}"><small>${s.conns.length}</small><button class="ibtn sm" data-act="scen-del:${s.id}" aria-label="${tr('inspector.scenDeleteNamed', {name: esc(s.label)})}" title="${tr('inspector.scenDelete')}">${ico('trash')}</button></div>`).join('')}</div>
      <button class="btn" data-act="scen-add">${ico('plus')} ${tr('inspector.scenAdd')}</button>`, M.scenarios.length)}`;
}

function nodePanel(n) {
  const t = TYPES[n.type], cs = M.conns.filter(c => c.from === n.id || c.to === n.id);
  return `<div class="ihead" style="--cc:var(--c-${t.cat})"><span class="tile">${ico(t.icon)}</span><div><div class="eyebrow">${esc(t.label)} · ${esc(segName(n.seg))}</div><h2>${esc(n.name)}</h2></div></div>
    ${fld(tr('inspector.name'), 'node', n.id, 'name', n.name)}${fld(tr('inspector.tech'), 'node', n.id, 'tech', n.tech)}
    ${fld2(fld(tr('inspector.type'), 'node', n.id, 'type', n.type, {options: Object.entries(TYPES).map(([k, v]) => [k, v.label])}), fld(tr('inspector.criticality'), 'node', n.id, 'crit', n.crit, {options: CRIT.map(c => [c, critLabel(c)])}))}
    ${fld2(fld(tr('inspector.owner'), 'node', n.id, 'owner', n.owner, {ph: tr('inspector.ownerPh')}), fld(tr('inspector.scope'), 'node', n.id, 'ext', n.ext ? '1' : '', {as: 'bool', options: [['', tr('inspector.scopeInside')], ['1', tr('inspector.scopeNeighbor')]]}))}
    ${fld(tr('inspector.desc'), 'node', n.id, 'desc', n.desc, {rows: 3, ph: tr('inspector.descPh')})}
    ${sect(tr('inspector.conns'), `<div class="rows">${cs.map(c => connRow(c, n.id)).join('') || `<span class="hint">${tr('inspector.connsNone')}</span>`}</div>`, cs.length || null)}
    ${fold('node.grp', tr('inspector.objGroup'), fld(tr('inspector.groupName'), 'node', n.id, 'grp.name', n.grp.name, {mono: true})
      + fld(tr('inspector.addresses'), 'node', n.id, 'grp.m', pairsText(n.grp.m), {rows: Math.max(2, n.grp.m.length + 1), as: 'pairs', mono: true, ph: '10.0.0.10  app-01'}), n.grp.m.length)}
    <div class="btns"><button class="btn" data-go="doc:${n.id}">${ico('doc')} ${tr('inspector.docs')}</button><button class="btn" data-act="dup:${n.id}">${ico('plus')} ${tr('inspector.duplicate')}</button>${del(tr('inspector.delete'))}</div>`;
}

function connPanel(c) {
  const a = nd(c.from), b = nd(c.to), st = connStatus(c), r = R.get(c.id), rs = D.rules.filter(x => x.conn === c.id), multi = rs.length > 1;
  const hops = rs.map(x => `<li class="hop f"><span class="hi">${ico('firewall')}</span><div><b class="mono">${esc(fwBy(x.fw).name)}</b><div class="hr">${pill(x.status)}${x.ticket ? `<span class="chip">${esc(x.ticket)}</span>` : ''}</div></div></li>`).join('');
  const per = rs.map(x => { const o = (c.per && c.per[x.fw]) || {};
    return fld2(fld(tr('inspector.statusAt', {fw: esc(fwBy(x.fw).name)}), 'conn', c.id, `per.${x.fw}.status`, o.status || '', {options: [['', tr('inspector.asConn')], ...statusOpts()]}), fld(tr('inspector.ticket'), 'conn', c.id, `per.${x.fw}.ticket`, o.ticket === null ? '-' : o.ticket || '', {list: 'dl-tickets', ph: tr('inspector.asConn'), mono: true})); }).join('');
  const miss = rs.filter(x => x.status === 'missing' || x.status === 'undoc').length;
  const head = st === 'intra' ? `<span class="pill exp">${ST.intra.l}</span>` : pill(st);
  return `${ticketList()}<div><div class="eyebrow">${tr('inspector.conn')}</div><h2>${esc(a.name)} → ${esc(b.name)}</h2><div class="pillrow">${head}</div></div>
    ${r && r.nopath ? `<p class="callout">${tr('inspector.noPath', {a: esc(segName(a.seg)), b: esc(segName(b.seg))})}</p>` : ''}
    ${fld2(fld(tr('inspector.proto'), 'conn', c.id, 'proto', c.proto), fld(tr('inspector.port'), 'conn', c.id, 'port', c.port, {mono: true}))}
    ${fld(tr('inspector.purpose'), 'conn', c.id, 'purpose', c.purpose, {rows: 2, ph: tr('inspector.purposePh')})}
    ${rs.length ? fld2(fld(tr('inspector.clearance'), 'conn', c.id, 'status', c.status || 'missing', {options: statusOpts()}), fld(tr('inspector.ticket'), 'conn', c.id, 'ticket', c.ticket || '', {list: 'dl-tickets', ph: tr('inspector.noTicket'), mono: true})) : ''}
    ${miss ? `<button class="btn pri" data-act="ticket:${c.id}">${ico('ticket')} ${trn('inspector.ticketFor', miss)}</button>` : ''}
    ${sect(tr('inspector.path'), `<ol class="hops">${hopRow('', TYPES[a.type].icon, esc(a.name), esc(segName(a.seg)))}${hops}${hopRow('', TYPES[b.type].icon, esc(b.name), esc(segName(b.seg)))}</ol>`)}
    ${multi ? fold('conn.per', tr('inspector.perFw'), per) : ''}
    ${fold('conn.more', tr('inspector.transportValidity'), fld2(fld(tr('inspector.transport'), 'conn', c.id, 'transport', c.transport || 'tcp', {options: [['tcp', 'TCP'], ['udp', 'UDP'], ['icmp', 'ICMP'], ['ip', 'IP']]}), fld(tr('inspector.valid'), 'conn', c.id, 'valid', c.valid || '', {ph: tr('inspector.validPh')})))}
    ${M.scenarios.length ? fold('conn.scen', tr('inspector.scenarios'), `<div class="checks">${M.scenarios.map(s => `<label><input type="checkbox" data-scn="${s.id}" data-conn="${c.id}"${s.conns.includes(c.id) ? ' checked' : ''}> ${esc(s.label)}</label>`).join('')}</div>`, M.scenarios.filter(s => s.conns.includes(c.id)).length) : ''}
    <div class="btns">${interfaceOf(M, c.id) ? `<button class="btn" data-go="ifc:${c.id}">${ico('context')} ${tr('inspector.ifc')}</button>` : ''}${rs.length ? `<button class="btn" data-go="rule:${rs[0].id}">${ico('table')} ${tr('inspector.inRules')}</button>` : ''}<button class="btn" data-act="swap:${c.id}">${ico('swap')} ${tr('inspector.swap')}</button>${del(tr('inspector.delete'))}</div>`;
}

function fwPanel(f) {
  const rs = D.rules.filter(r => r.fw === f.id), trs = M.transitions.filter(t => t.hops.includes(f.id));
  return `<div class="ihead" style="--cc:var(--fw-ic)"><span class="tile">${ico('firewall')}</span><div><div class="eyebrow">${esc(f.kind)}</div><h2 class="mono">${esc(f.name)}</h2></div></div>
    ${fld(tr('inspector.name'), 'fw', f.id, 'name', f.name, {mono: true})}
    ${fld2(fld(tr('inspector.kind'), 'fw', f.id, 'kind', f.kind), fld(tr('inspector.model'), 'fw', f.id, 'vendor', f.vendor, {ph: tr('inspector.modelPh')}))}
    ${fld(tr('inspector.mgmt'), 'fw', f.id, 'mgmt', f.mgmt, {ph: tr('inspector.mgmtPh')})}
    ${fld2(fld(tr('inspector.sideA'), 'fw', f.id, 'a', f.a), fld(tr('inspector.sideB'), 'fw', f.id, 'b', f.b))}
    ${sect(tr('inspector.crossings'), `<div class="rows">${trs.map(t => { const via = t.hops.filter(h => typeof h === 'string' && h !== f.id).map(h => fwBy(h).name);
      return `<div class="row edit"><span class="rt"><b>${esc(segName(t.a))} ↔ ${esc(segName(t.b))}</b>${via.length ? `<small>${tr('inspector.via', {list: esc(via.join(', '))})}</small>` : ''}</span><button class="ibtn sm" data-act="tr-del:${t.id}" aria-label="${tr('inspector.crossingDelete')}" title="${tr('inspector.crossingDelete')}">${ico('trash')}</button></div>`; }).join('') || `<span class="hint">${tr('inspector.crossingsNone')}</span>`}</div>
      <button class="btn" style="margin-top:6px" data-act="tr-add:${f.id}">${ico('plus')} ${tr('inspector.crossingAdd')}</button>`, trs.length || null)}
    ${rs.length ? fold('fw.rules', tr('inspector.rules'), `<div class="rows">${rs.map(r => `<button class="row" data-go="${r.conn ? 'conn:' + r.conn : 'rule:' + r.id}">${dot(ST[r.status].c)}<span class="rt"><b>${esc(r.src.name)} → ${esc(r.dst.name)}</b><small>${esc(r.svc)} · ${esc(r.ticket || tr('inspector.noTicket'))}</small></span></button>`).join('')}</div>`, rs.length) : ''}
    ${fold('fw.look', tr('inspector.look'), fld2(fld(tr('inspector.shape3d'), 'fw', f.id, 'shape', f.shape, {options: Object.entries(FW_SHAPE)}), fld(tr('inspector.labelPos'), 'fw', f.id, 'lblpos', fwLblKey(f), {options: [...Object.keys(FW_LBL), ...(fwLblKey(f) === 'frei' ? ['frei'] : [])].map(k => [k, fwLblLabel(k)])})))}
    <div class="btns"><button class="btn" data-go="fw:${f.id}">${ico('table')} ${tr('inspector.ruleSet')}</button>${del(tr('inspector.delete'))}</div>`;
}

function areaPanel(a) {
  const inside = M.nodes.filter(n => inRect(a, n.x, n.y)), net = a.kind === 'zone' || a.kind === 'subzone';
  const roles = Object.entries(ROLES).filter(([, r]) => r.kind === a.kind).map(([k, r]) => [k, `${PROV[r.prov].label}: ${r.label}`]);
  return `<div><div class="eyebrow">${esc(areaKindLabel(a))}</div><h2>${esc(a.label)}</h2></div>
    ${fld(tr('inspector.name'), 'area', a.id, 'label', a.label)}
    ${roles.length ? fld(tr('inspector.kind'), 'area', a.id, 'role', a.role || '', {options: [['', AREA_KIND[a.kind]], ...roles]}) : ''}
    ${fld(tr(net ? 'inspector.netSite' : 'inspector.subline'), 'area', a.id, 'sub', a.sub, {mono: true, ph: net ? tr('inspector.subPh') : ''})}
    ${net ? fld2(fld(tr('inspector.provider'), 'area', a.id, 'prov', a.prov, {options: Object.entries(PROV).map(([k, v]) => [k, v.label])}), fld(tr('inspector.segment'), 'seg', a.seg, 'name', segName(a.seg))) : ''}
    ${inside.length ? fold('area.nodes', tr('inspector.nodes'), `<div class="rows">${inside.map(n => `<button class="row" data-go="node:${n.id}">${dot('c-' + TYPES[n.type].cat)}<span class="rt"><b>${esc(n.name)}</b><small>${esc(n.tech)}</small></span></button>`).join('')}</div>`, inside.length) : ''}
    ${fold('area.look', tr('inspector.look'), fld2(fld(tr('inspector.width'), 'area', a.id, 'w', a.w, {as: 'num', num: true}), fld(tr('inspector.height'), 'area', a.id, 'h', a.h, {as: 'num', num: true}))
      + (a.kind === 'zone' ? fld(tr('inspector.subline'), 'area', a.id, 'inline', a.inline ? '1' : '', {as: 'bool', options: [['', tr('inspector.subBelow')], ['1', tr('inspector.subBeside')]]}) : ''))}
    <div class="btns">${del(tr('inspector.delete'))}</div>`;
}

export function renderInsp() {
  const el = $('#insp'), s = S.sel;
  const o = s && {node: nd, conn: cn, fw: fwBy, area: areaBy}[s.t](s.id);
  el.innerHTML = !o ? overview() : s.t === 'node' ? nodePanel(o) : s.t === 'conn' ? connPanel(o) : s.t === 'fw' ? fwPanel(o) : areaPanel(o);
}
