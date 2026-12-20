// Firewall clearances: rule set per firewall, object groups, tickets and zone matrix.
import { $, esc, cut } from '../core/util.js';
import { ico } from '../core/icons.js';
import { tr, trn } from '../core/i18n.js';
import { NO_EXPIRY, ticketStateLabel as stateText } from '../core/routing.js';
import { ST, RANK, RULE_STATUS, pill } from '../core/catalog.js';
import { M, S, R, D, nd, fwBy, cn, connStatus, ticketInfo, fwsOf, segName } from '../core/state.js';
import { fld, fld2, sect, pairsText } from './ui.js';
import { ticketList } from './inspector.js';

const grpBox = g => `<div class="grp"><h4><span>${esc(g.name)}</span><span style="color:var(--ink-2)">${g.m.length}</span></h4><ul>${g.m.map(m => `<li><span>${esc(m[0])}</span><span>${esc(m[1])}</span></li>`).join('') || `<li><span style="color:var(--ink-2)">${tr('firewall.noAddresses')}</span></li>`}</ul></div>`;
const statusOpts = () => RULE_STATUS.map(k => [k, ST[k].l]);
// Processing state of a ticket. The file stores the German word (ticket.state), so these words are ids. What is shown comes from stateText().
const TSTATE = ['', 'In Genehmigung', 'Umgesetzt', 'Abgelehnt', 'Geschlossen'];
const statePill = s => `<span class="pill ${s === 'In Genehmigung' ? 'pend' : s === 'Abgelehnt' ? 'miss' : s === 'Umgesetzt' ? 'ok' : 'exp'}">${esc(stateText(s))}</span>`;
// A rule that does not expire carries a stored value. Only its display is translated.
const validText = v => (v === NO_EXPIRY ? tr('firewall.unlimited') : v);

function ruleDetail(r) {
  const f = fwBy(r.fw), c = r.conn ? cn(r.conn) : null, t = r.ticket ? ticketInfo(r.ticket) : null;
  const head = `<div><div class="eyebrow">${tr(r.conn ? 'firewall.ruleEyebrow' : 'firewall.xruleEyebrow', {id: r.id, fw: esc(f.name)})}</div><h2 class="mono">${esc(r.name).replace(/_/g, '_<wbr>')}</h2><div class="pillrow">${pill(r.status)}</div></div>`;
  const tcard = t ? sect(tr('firewall.ticket'), `<div class="tcard"><span class="chip" style="align-self:flex-start">${esc(t.id)}</span><b>${esc(t.title)}</b><span class="hint">${[stateText(t.state), t.date, t.by].filter(Boolean).map(esc).join(' · ')}</span><button class="btn" data-go="ticket:${esc(t.id)}">${ico('ticket')} ${tr('firewall.ticketEdit')}</button></div>`) : '';
  if (!c) {   // Extra rule: exists only on the firewall, everything freely editable
    const x = r.extra;
    return `${ticketList()}${head}
      ${fld(tr('firewall.ruleName'), 'xrule', x, 'name', r.name, {mono: true})}
      ${fld2(fld(tr('firewall.svc'), 'xrule', x, 'svc', r.svc, {mono: true, ph: 'tcp/443'}), fld(tr('firewall.proto'), 'xrule', x, 'proto', r.proto))}
      ${fld2(fld(tr('firewall.action'), 'xrule', x, 'action', r.action, {options: [['allow', 'allow'], ['deny', 'deny']]}), fld(tr('firewall.valid'), 'xrule', x, 'valid', r.valid))}
      ${fld2(fld(tr('firewall.status'), 'xrule', x, 'status', r.status, {options: statusOpts()}), fld(tr('firewall.ticket'), 'xrule', x, 'ticket', r.ticket || '', {list: 'dl-tickets', ph: tr('firewall.noTicket'), mono: true}))}
      ${fld(tr('firewall.note'), 'xrule', x, 'note', r.note, {rows: 2})}
      <div><h3>${tr('firewall.src')}</h3>${fld(tr('firewall.grpName'), 'xrule', x, 'src.name', r.src.name, {mono: true})}${fld(tr('firewall.addrs'), 'xrule', x, 'src.m', pairsText(r.src.m), {rows: 2, as: 'pairs', mono: true, ph: '10.0.0.10  host-01'})}</div>
      <div><h3>${tr('firewall.dst')}</h3>${fld(tr('firewall.grpName'), 'xrule', x, 'dst.name', r.dst.name, {mono: true})}${fld(tr('firewall.addrs'), 'xrule', x, 'dst.m', pairsText(r.dst.m), {rows: 2, as: 'pairs', mono: true, ph: '10.0.0.20  host-02'})}</div>
      ${tcard}
      <div class="btns"><button class="btn danger" data-act="xrule-del:${x}">${ico('trash')} ${tr('firewall.ruleDelete')}</button></div>`;
  }
  // derived rule: source, destination and service come from the connection. What can be edited is the clearance.
  const multi = fwsOf(c).length > 1, ps = multi ? `per.${r.fw}.status` : 'status', pt = multi ? `per.${r.fw}.ticket` : 'ticket';
  return `${ticketList()}${head}
    <dl class="kv"><dt>${tr('firewall.action')}</dt><dd>${esc(r.action)}</dd><dt>${tr('firewall.svc')}</dt><dd class="mono">${esc(r.svc)} · ${esc(r.proto)}</dd><dt>${tr('firewall.valid')}</dt><dd>${esc(validText(r.valid))}</dd>${r.note ? `<dt>${tr('firewall.purpose')}</dt><dd>${esc(r.note)}</dd>` : ''}</dl>
    ${fld2(fld(tr('firewall.clearance'), 'conn', c.id, ps, r.status, {options: statusOpts()}), fld(tr('firewall.ticket'), 'conn', c.id, pt, r.ticket || '', {list: 'dl-tickets', ph: tr('firewall.noTicket'), mono: true, as: multi ? 'tk' : ''}))}
    ${sect(tr('firewall.src'), grpBox(r.src))}${sect(tr('firewall.dst'), grpBox(r.dst))}
    ${tcard}
    <div class="btns"><button class="btn" data-go="conn:${c.id}" title="${esc(nd(c.from).name)} → ${esc(nd(c.to).name)}">${ico('canvas')} ${tr('firewall.inCanvas')}</button>${r.status === 'missing' ? `<button class="btn" data-act="ticket:${c.id}">${ico('ticket')} ${tr('firewall.ticketCreate')}</button>` : ''}</div>`;
}

function ticketDetail(id) {
  const t = M.tickets[id], info = ticketInfo(id);
  return `<div><div class="eyebrow">${tr('firewall.ticket')}</div><h2 class="mono">${esc(id)}</h2><div class="pillrow">${statePill(info.state)}</div></div>
    ${fld(tr('firewall.ticketId'), 'ticket', id, 'id', id, {mono: true})}
    ${fld(tr('firewall.ticketTitle'), 'ticket', id, 'title', t.title, {rows: 2})}
    ${fld2(fld(tr('firewall.by'), 'ticket', id, 'by', t.by), fld(tr('firewall.date'), 'ticket', id, 'date', t.date, {ph: tr('firewall.datePh')}))}
    ${fld(tr('firewall.ticketState'), 'ticket', id, 'state', t.state || '', {options: TSTATE.map(s => [s, s ? stateText(s) : tr('firewall.ticketStateAuto')])})}
    ${fld(tr('firewall.link'), 'ticket', id, 'url', t.url || '', {ph: M.meta.ticketUrl ? tr('firewall.linkFromProject') : 'https://…', mono: true})}
    ${info.url ? `<p class="hint" style="overflow-wrap:anywhere">${esc(info.url)}</p>` : ''}
    ${sect(tr('firewall.rules'), `<div class="rows">${info.rules.map(r => `<button class="row" data-go="rule:${r.id}"><span class="dot" style="background:var(--${ST[r.status].c})"></span><span class="rt"><b>${esc(r.name)}</b><small>${r.id} · ${esc(fwBy(r.fw).name)}</small></span></button>`).join('') || `<span class="hint">${tr('firewall.ticketNoRules')}</span>`}</div>`, info.rules.length || null)}
    <div class="btns"><button class="btn danger" data-act="ticket-del:${esc(id)}">${ico('trash')} ${tr('firewall.ticketDelete')}</button></div>`;
}

export function renderFw() {
  const of = id => (id === 'all' ? D.rules : D.rules.filter(r => r.fw === id));
  $('#fw-list').innerHTML = [{id: 'all', name: tr('firewall.all'), vendor: trn('firewall.fwCount', M.fws.length)}, ...M.fws].map(f => {
    const rs = of(f.id), p = rs.filter(r => r.status === 'pending').length, m = rs.filter(r => r.status === 'missing' || r.status === 'undoc').length, x = rs.filter(r => r.status === 'expired').length;
    const tip = [p && tr('firewall.tip.pending', {n: p}), m && tr('firewall.tip.missing', {n: m}), x && tr('firewall.tip.expired', {n: x})].filter(Boolean).join(', ');
    return `<button class="fwi${S.fwSel === f.id ? ' on' : ''}" data-fwsel="${f.id}"><span class="fwi-h"><span class="fwi-n${f.id === 'all' ? ' plain' : ''}">${esc(f.name)}</span><span class="fwi-c" title="${tip}">${p ? `<span class="pill pend">${p}</span>` : ''}${m ? `<span class="pill miss">${m}</span>` : ''}${x ? `<span class="pill exp">${x}</span>` : ''}</span></span><span class="fwi-v">${esc(f.vendor)}</span></button>`;
  }).join('');
  const f = S.fwSel === 'all' ? null : fwBy(S.fwSel), all = of(S.fwSel);
  $('#fw-head').innerHTML = f
    ? `<h1 class="mono">${esc(f.name)}</h1><div class="meta">${[f.kind, f.vendor, trn('firewall.ruleCount', all.length)].filter(Boolean).map(esc).join(' · ')}</div>`
    : `<h1>${tr('firewall.all')}</h1><div class="meta">${tr('firewall.rulesOn', {rules: trn('firewall.ruleCount', D.rules.length), fws: trn('firewall.fwCount', M.fws.length)})}</div>`;
  const tabs = ['rules', 'groups', 'tickets', 'matrix'].map(k => [k, tr('firewall.tab.' + k)]);
  const flt = ['all', 'ok', 'pending', 'missing', 'expired'].map(k => [k, tr('firewall.flt.' + k)]);
  $('#fw-bar').innerHTML = `<div class="seg">${tabs.map(([k, l]) => `<button data-fwtab="${k}" aria-pressed="${S.fwTab === k}">${l}</button>`).join('')}</div>`
    + (S.fwTab === 'rules' ? `<div class="seg">${flt.map(([k, l]) => `<button data-fwflt="${k}" aria-pressed="${S.fwFilter === k}">${l}</button>`).join('')}</div><input class="search" id="fw-q" data-k="fw-q" type="search" placeholder="${tr('firewall.searchPh')}" aria-label="${tr('firewall.searchAria')}" value="${esc(S.fwQuery)}">` : '')
    + `<span class="grow"></span>${S.fwTab === 'tickets' ? `<button class="btn" data-act="ticket-add">${ico('plus')} ${tr('firewall.ticket')}</button>` : ''}${f && S.fwTab === 'rules' ? `<button class="btn" data-act="xrule-add:${f.id}" title="${tr('firewall.xruleTitle')}">${ico('plus')} ${tr('firewall.xrule')}</button><button class="btn" data-go="fwnode:${f.id}">${ico('canvas')} ${tr('firewall.inCanvas')}</button>` : ''}<button class="btn" data-cmd="export-csv">${ico('download')} CSV</button>`;
  const body = $('#fw-body');
  if (S.fwTab === 'rules') {
    const q = S.fwQuery.toLowerCase();
    const rs = all.filter(r => (S.fwFilter === 'all' || r.status === S.fwFilter || (S.fwFilter === 'missing' && r.status === 'undoc')) && (!q || [r.id, r.name, r.src.name, r.dst.name, r.ticket, r.svc, r.note].join(' ').toLowerCase().includes(q)));
    body.innerHTML = `<table class="tbl"><thead><tr><th>${tr('firewall.nr')}</th>${f ? '' : `<th>${tr('firewall.fw')}</th>`}<th>${tr('firewall.rule')}</th><th>${tr('firewall.src')}</th><th>${tr('firewall.dst')}</th><th>${tr('firewall.svc')}</th><th>${tr('firewall.ticket')}</th><th>${tr('firewall.status')}</th><th>${tr('firewall.valid')}</th></tr></thead><tbody>${rs.map(r => `<tr data-rule="${r.id}" class="${S.ruleSel === r.id ? 'sel' : ''}"><td class="num">${r.nr}</td>${f ? '' : `<td class="num">${esc(fwBy(r.fw).name)}</td>`}<td><div class="r-name">${esc(r.name).replace(/_/g, '_<wbr>')}</div><div class="r-note">${esc(r.note)}</div></td><td><span class="chip">${esc(r.src.name)}</span></td><td><span class="chip">${esc(r.dst.name)}</span></td><td class="num">${esc(r.svc)}<div class="r-note">${esc(r.proto)}</div></td><td>${r.ticket ? `<span class="chip">${esc(r.ticket)}</span>` : `<span class="r-note">${tr('firewall.noTicket')}</span>`}</td><td>${pill(r.status)}</td><td class="num">${esc(validText(r.valid))}</td></tr>`).join('') || `<tr><td colspan="9" style="padding:24px;color:var(--ink-2)">${tr(all.length ? 'firewall.noMatch' : 'firewall.noRules')}</td></tr>`}</tbody></table>`;
  } else if (S.fwTab === 'groups') {
    const gs = new Map();
    all.forEach(r => [r.src, r.dst].forEach(g => gs.set(g.name, g)));
    body.innerHTML = `<div class="groups">${[...gs.values()].sort((a, b) => a.name.localeCompare(b.name)).map(grpBox).join('') || `<p class="hint">${tr('firewall.noGroups')}</p>`}</div><p class="hint" style="margin:0 16px 16px">${tr('firewall.groupsHint')}</p>`;
  } else if (S.fwTab === 'tickets') {
    const ids = f ? [...new Set(all.map(r => r.ticket).filter(Boolean))] : Object.keys(M.tickets);
    body.innerHTML = `<table class="tbl"><thead><tr><th>${tr('firewall.ticket')}</th><th>${tr('firewall.ticketTitle')}</th><th>${tr('firewall.status')}</th><th>${tr('firewall.date')}</th><th>${tr('firewall.by')}</th><th>${tr('firewall.rules')}</th></tr></thead><tbody>${ids.map(id => { const t = ticketInfo(id);
      return `<tr data-ticket="${esc(id)}" class="${S.ticketSel === id ? 'sel' : ''}"><td><span class="chip">${esc(id)}</span></td><td>${esc(t.title)}</td><td>${statePill(t.state)}</td><td class="num">${esc(t.date)}</td><td>${esc(t.by)}</td><td class="num">${t.rules.map(r => r.id).join(', ') || '—'}</td></tr>`; }).join('') || `<tr><td colspan="6" style="padding:24px;color:var(--ink-2)">${tr('firewall.noTickets')}</td></tr>`}</tbody></table>`;
  } else {
    const zs = M.segments, cell = (a, b) => {
      if (a === b) return '<td class="z">·</td>';
      const cs = M.conns.filter(c => nd(c.from).seg === a && nd(c.to).seg === b);
      if (!cs.length) return '<td class="z"></td>';
      let w = 'ok'; cs.forEach(c => { const s = connStatus(c); if (RANK[s] > RANK[w]) w = s; });
      return `<td class="${w === 'nopath' || w === 'undoc' ? 'missing' : w === 'expired' ? 'pending' : w}" title="${esc(cs.map(c => nd(c.from).name + ' → ' + nd(c.to).name).join(', '))}">${cs.length}</td>`;
    };
    body.innerHTML = zs.length ? `<table class="matrix"><thead><tr><th>${tr('firewall.matrix.corner')}</th>${zs.map(z => `<th>${esc(cut(z.name.replace('Open Telekom Cloud', 'OTC').replace('Google Cloud', 'GCP'), 16))}</th>`).join('')}</tr></thead><tbody>${zs.map(a => `<tr><th>${esc(a.name)}</th>${zs.map(b => cell(a.id, b.id)).join('')}</tr>`).join('')}</tbody></table><p class="hint" style="margin:0 16px 16px">${tr('firewall.matrix.hint')}</p>` : `<p class="hint" style="margin:16px">${tr('firewall.matrix.empty')}</p>`;
  }
  const d = $('#fw-detail'), r = D.rules.find(x => x.id === S.ruleSel);
  // The detail column only appears with a selection. Without a selection the width belongs to the table.
  const html = S.fwTab === 'tickets' ? (S.ticketSel && M.tickets[S.ticketSel] ? ticketDetail(S.ticketSel) : '') : S.fwTab === 'rules' && r ? ruleDetail(r) : '';
  d.innerHTML = html;
  $('#v-fw').classList.toggle('nosel', !html);
}

export function initFw() {
  document.addEventListener('click', e => {
    const q = s => e.target.closest(s);
    let b;
    if ((b = q('[data-fwsel]'))) { S.fwSel = b.dataset.fwsel; S.ruleSel = null; renderFw(); }
    else if ((b = q('[data-fwtab]'))) { S.fwTab = b.dataset.fwtab; renderFw(); }
    else if ((b = q('[data-fwflt]'))) { S.fwFilter = b.dataset.fwflt; renderFw(); }
    else if ((b = q('tr[data-rule]'))) { S.ruleSel = S.ruleSel === b.dataset.rule ? null : b.dataset.rule; S.fwTab = 'rules'; renderFw(); }   // clicking again closes the details
    else if ((b = q('tr[data-ticket]'))) { S.ticketSel = S.ticketSel === b.dataset.ticket ? null : b.dataset.ticket; renderFw(); }
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.id !== 'fw-q') return;
    S.fwQuery = t.value;
    const pos = t.selectionStart;
    renderFw();
    const n = $('#fw-q'); n.focus(); n.setSelectionRange(pos, pos);
  });
}
