// Firewall-Freigaben: Regelwerk je Firewall, Objektgruppen, Tickets und Zonenmatrix.
import { $, esc, cut } from '../core/util.js';
import { ico } from '../core/icons.js';
import { ST, RANK, RULE_STATUS, pill } from '../core/catalog.js';
import { M, S, R, D, nd, fwBy, cn, connStatus, ticketInfo, fwsOf, segName } from '../core/state.js';
import { fld, fld2, pairsText } from './ui.js';
import { ticketList } from './inspector.js';

const grpBox = g => `<div class="grp"><h4><span>${esc(g.name)}</span><span style="color:var(--ink-2)">${g.m.length}</span></h4><ul>${g.m.map(m => `<li><span>${esc(m[0])}</span><span>${esc(m[1])}</span></li>`).join('') || '<li><span style="color:var(--ink-2)">noch keine Adressen</span></li>'}</ul></div>`;
const statusOpts = RULE_STATUS.map(k => [k, ST[k].l]);
const TSTATE = ['', 'In Genehmigung', 'Umgesetzt', 'Abgelehnt', 'Geschlossen'];
const statePill = s => `<span class="pill ${s === 'In Genehmigung' ? 'pend' : s === 'Abgelehnt' ? 'miss' : s === 'Umgesetzt' ? 'ok' : 'exp'}">${esc(s)}</span>`;

function ruleDetail(r) {
  const f = fwBy(r.fw), c = r.conn ? cn(r.conn) : null, t = r.ticket ? ticketInfo(r.ticket) : null;
  const head = `<div><div class="eyebrow">Regel ${r.id} auf ${esc(f.name)}</div><h2 class="mono" style="font-size:15px">${esc(r.name)}</h2><div style="margin-top:7px">${pill(r.status)}</div></div>`;
  const tcard = t ? `<div class="tcard"><div style="display:flex;justify-content:space-between;gap:8px;align-items:center"><span class="chip">${esc(t.id)}</span><span style="font-size:11.5px;color:var(--ink-2)">${esc(t.sys)}</span></div><b>${esc(t.title)}</b><dl class="kv"><dt>Status</dt><dd>${esc(t.state)}</dd><dt>Datum</dt><dd>${esc(t.date)}</dd><dt>Antrag</dt><dd>${esc(t.by)}</dd></dl><button class="btn" data-go="ticket:${esc(t.id)}">${ico('ticket')} Ticket bearbeiten</button></div>` : `<p class="hint" style="margin:0">Für diese Regel ist kein Ticket hinterlegt.</p>`;
  if (!c) {   // Zusatzregel: steht nur auf der Firewall, alles frei bearbeitbar
    const x = r.extra;
    return `${ticketList()}${head}
      ${fld('Regelname', 'xrule', x, 'name', r.name, {mono: true})}
      ${fld2(fld('Dienst', 'xrule', x, 'svc', r.svc, {mono: true, ph: 'tcp/443'}), fld('Protokoll', 'xrule', x, 'proto', r.proto))}
      ${fld2(fld('Aktion', 'xrule', x, 'action', r.action, {options: [['allow', 'allow'], ['deny', 'deny']]}), fld('Gültig', 'xrule', x, 'valid', r.valid))}
      ${fld2(fld('Status', 'xrule', x, 'status', r.status, {options: statusOpts}), fld('Ticket', 'xrule', x, 'ticket', r.ticket || '', {list: 'dl-tickets', ph: 'kein Ticket', mono: true}))}
      ${fld('Zweck, Anmerkung', 'xrule', x, 'note', r.note, {rows: 2})}
      <div><h3>Quelle</h3>${fld('Gruppenname', 'xrule', x, 'src.name', r.src.name, {mono: true})}${fld('Adressen', 'xrule', x, 'src.m', pairsText(r.src.m), {rows: 2, as: 'pairs', mono: true, ph: '10.0.0.10  host-01'})}</div>
      <div><h3>Ziel</h3>${fld('Gruppenname', 'xrule', x, 'dst.name', r.dst.name, {mono: true})}${fld('Adressen', 'xrule', x, 'dst.m', pairsText(r.dst.m), {rows: 2, as: 'pairs', mono: true, ph: '10.0.0.20  host-02'})}</div>
      <div><h3>Ticket</h3>${tcard}</div>
      <p class="hint" style="margin:0">Zu dieser Regel gibt es keine Verbindung im Modell. Sie steht nur auf der Firewall und ist ein Kandidat für die Bereinigung.</p>
      <div class="btns"><button class="btn danger" data-act="xrule-del:${x}">${ico('trash')} Regel löschen</button></div>`;
  }
  // abgeleitete Regel: Quelle, Ziel und Dienst kommen aus der Verbindung. Bearbeitbar ist die Freigabe.
  const multi = fwsOf(c).length > 1, ps = multi ? `per.${r.fw}.status` : 'status', pt = multi ? `per.${r.fw}.ticket` : 'ticket';
  return `${ticketList()}${head}
    <dl class="kv"><dt>Aktion</dt><dd>${esc(r.action)}</dd><dt>Dienst</dt><dd class="mono">${esc(r.svc)} · ${esc(r.proto)}</dd><dt>Gültig</dt><dd>${esc(r.valid)}</dd>${r.note ? `<dt>Zweck</dt><dd>${esc(r.note)}</dd>` : ''}</dl>
    <div><h3>Freigabe</h3>${fld2(fld('Status', 'conn', c.id, ps, r.status, {options: statusOpts}), fld('Ticket', 'conn', c.id, pt, r.ticket || '', {list: 'dl-tickets', ph: 'kein Ticket', mono: true, as: multi ? 'tk' : ''}))}</div>
    <div><h3>Quelle</h3>${grpBox(r.src)}</div><div><h3>Ziel</h3>${grpBox(r.dst)}</div>
    <div><h3>Ticket</h3>${tcard}</div>
    <button class="btn pri" data-go="conn:${c.id}">${ico('canvas')} ${esc(nd(c.from).name)} → ${esc(nd(c.to).name)} im Canvas zeigen</button>
    ${r.status === 'missing' ? `<button class="btn" data-act="ticket:${c.id}">${ico('ticket')} Ticket anlegen</button>` : ''}
    <p class="hint" style="margin:0">Quelle, Ziel und Dienst folgen der Verbindung im Modell und den Objektgruppen der Komponenten.</p>`;
}

function ticketDetail(id) {
  const t = M.tickets[id], info = ticketInfo(id);
  return `<div><div class="eyebrow">Ticket</div><h2 class="mono" style="font-size:16px">${esc(id)}</h2><div style="margin-top:7px">${statePill(info.state)}</div></div>
    ${fld('Ticketnummer', 'ticket', id, 'id', id, {mono: true})}
    ${fld('Titel', 'ticket', id, 'title', t.title, {rows: 2})}
    ${fld2(fld('Antragsteller', 'ticket', id, 'by', t.by), fld('Datum', 'ticket', id, 'date', t.date, {ph: 'TT.MM.JJJJ'}))}
    ${fld('Bearbeitungsstand', 'ticket', id, 'state', t.state || '', {options: TSTATE.map(s => [s, s || 'automatisch aus den Regeln'])})}
    ${fld('Link', 'ticket', id, 'url', t.url || '', {ph: M.meta.ticketUrl ? 'aus den Projektangaben' : 'https://…', mono: true})}
    ${info.url ? `<p class="hint" style="margin:0;overflow-wrap:anywhere">Adresse: ${esc(info.url)}</p>` : ''}
    <div><h3>Verknüpfte Regeln (${info.rules.length})</h3><div class="rows">${info.rules.map(r => `<button class="row" data-go="rule:${r.id}"><span class="dot" style="background:var(--${ST[r.status].c})"></span><span class="rt"><b>${esc(r.name)}</b><small>${r.id} · ${esc(fwBy(r.fw).name)}</small></span></button>`).join('') || '<span class="hint">Mit keiner Regel verknüpft.</span>'}</div></div>
    <div class="btns"><button class="btn danger" data-act="ticket-del:${esc(id)}">${ico('trash')} Ticket löschen</button></div>`;
}

export function renderFw() {
  const of = id => (id === 'all' ? D.rules : D.rules.filter(r => r.fw === id));
  $('#fw-list').innerHTML = [{id: 'all', name: 'Alle Freigaben', vendor: `${M.fws.length} Firewalls und Security Groups`}, ...M.fws].map(f => {
    const rs = of(f.id), p = rs.filter(r => r.status === 'pending').length, m = rs.filter(r => r.status === 'missing' || r.status === 'undoc').length, x = rs.filter(r => r.status === 'expired').length;
    return `<button class="fwi${S.fwSel === f.id ? ' on' : ''}" data-fwsel="${f.id}"><span class="fwi-n">${esc(f.name)}</span><span class="fwi-v">${esc(f.vendor)}${f.a ? ' · ' + esc(f.a) + ' ↔ ' + esc(f.b) : ''}</span><span class="fwi-c"><span>${rs.length} Regeln</span>${p ? `<span class="pill pend">${p}</span>` : ''}${m ? `<span class="pill miss">${m}</span>` : ''}${x ? `<span class="pill exp">${x}</span>` : ''}</span></button>`;
  }).join('');
  const f = S.fwSel === 'all' ? null : fwBy(S.fwSel), all = of(S.fwSel);
  $('#fw-head').innerHTML = f
    ? `<div><div class="eyebrow">${esc(f.kind)}</div><h1>${esc(f.name)}</h1></div><div class="meta"><span>${esc(f.vendor)}</span>${f.mgmt ? `<span>Verwaltung: ${esc(f.mgmt)}</span>` : ''}${f.a ? `<span>${esc(f.a)} ↔ ${esc(f.b)}</span>` : ''}<span>${all.length} Regeln</span></div>`
    : `<div><div class="eyebrow">Regelwerk</div><h1 style="font-family:var(--f-disp);font-size:22px">Alle Freigaben</h1></div><div class="meta"><span>${D.rules.length} Regeln auf ${M.fws.length} Firewalls</span><span>abgeleitet aus ${M.conns.filter(c => fwsOf(c).length).length} zonenübergreifenden Verbindungen</span></div>`;
  const tabs = [['rules', 'Regeln'], ['groups', 'Objektgruppen'], ['tickets', 'Tickets'], ['matrix', 'Zonenmatrix']];
  const flt = [['all', 'Alle'], ['ok', 'Umgesetzt'], ['pending', 'Beantragt'], ['missing', 'Ohne Ticket'], ['expired', 'Abgelaufen']];
  $('#fw-bar').innerHTML = `<div class="seg">${tabs.map(([k, l]) => `<button data-fwtab="${k}" aria-pressed="${S.fwTab === k}">${l}</button>`).join('')}</div>`
    + (S.fwTab === 'rules' ? `<div class="seg">${flt.map(([k, l]) => `<button data-fwflt="${k}" aria-pressed="${S.fwFilter === k}">${l}</button>`).join('')}</div><input class="search" id="fw-q" data-k="fw-q" type="search" placeholder="Regel, Gruppe, Ticket suchen" aria-label="Regeln durchsuchen" value="${esc(S.fwQuery)}">` : '')
    + `<span class="grow"></span>${S.fwTab === 'tickets' ? `<button class="btn" data-act="ticket-add">${ico('plus')} Ticket</button>` : ''}${f && S.fwTab === 'rules' ? `<button class="btn" data-act="xrule-add:${f.id}" title="Regel, die auf der Firewall steht, aber zu keiner Verbindung im Modell gehört">${ico('plus')} Zusatzregel</button><button class="btn" data-go="fwnode:${f.id}">${ico('canvas')} Im Canvas</button>` : ''}<button class="btn" data-cmd="export-csv">${ico('download')} CSV</button>`;
  const body = $('#fw-body');
  if (S.fwTab === 'rules') {
    const q = S.fwQuery.toLowerCase();
    const rs = all.filter(r => (S.fwFilter === 'all' || r.status === S.fwFilter || (S.fwFilter === 'missing' && r.status === 'undoc')) && (!q || [r.id, r.name, r.src.name, r.dst.name, r.ticket, r.svc, r.note].join(' ').toLowerCase().includes(q)));
    body.innerHTML = `<table class="tbl"><thead><tr><th>Nr.</th>${f ? '' : '<th>Firewall</th>'}<th>Regel</th><th>Quelle</th><th>Ziel</th><th>Dienst</th><th>Ticket</th><th>Status</th><th>Gültig</th></tr></thead><tbody>${rs.map(r => `<tr data-rule="${r.id}" class="${S.ruleSel === r.id ? 'sel' : ''}"><td class="num">${r.nr}</td>${f ? '' : `<td class="num">${esc(fwBy(r.fw).name)}</td>`}<td><div class="r-name">${esc(r.name).replace(/_/g, '_<wbr>')}</div><div class="r-note">${esc(r.note)}</div></td><td><span class="chip">${esc(r.src.name)}</span></td><td><span class="chip">${esc(r.dst.name)}</span></td><td class="num">${esc(r.svc)}<div class="r-note">${esc(r.proto)}</div></td><td>${r.ticket ? `<span class="chip">${esc(r.ticket)}</span>` : '<span class="r-note">kein Ticket</span>'}</td><td>${pill(r.status)}</td><td class="num">${esc(r.valid)}</td></tr>`).join('') || `<tr><td colspan="9" style="padding:24px;color:var(--ink-2)">${all.length ? 'Keine Regel passt zu Filter und Suche.' : 'Noch keine Regeln. Sie entstehen, sobald eine Verbindung im Canvas eine Firewall passiert.'}</td></tr>`}</tbody></table>`;
  } else if (S.fwTab === 'groups') {
    const gs = new Map();
    all.forEach(r => [r.src, r.dst].forEach(g => gs.set(g.name, g)));
    body.innerHTML = `<div class="groups">${[...gs.values()].sort((a, b) => a.name.localeCompare(b.name)).map(grpBox).join('') || '<p class="hint">Noch keine Objektgruppen in Regeln verwendet.</p>'}</div><p class="hint" style="margin:0 16px 16px;max-width:70ch">Objektgruppen gehören zu den Komponenten und werden dort im Inspektor oder in der Dokumentation gepflegt.</p>`;
  } else if (S.fwTab === 'tickets') {
    const ids = f ? [...new Set(all.map(r => r.ticket).filter(Boolean))] : Object.keys(M.tickets);
    body.innerHTML = `<table class="tbl"><thead><tr><th>Ticket</th><th>Titel</th><th>Status</th><th>Datum</th><th>Antragsteller</th><th>Regeln</th></tr></thead><tbody>${ids.map(id => { const t = ticketInfo(id);
      return `<tr data-ticket="${esc(id)}" class="${S.ticketSel === id ? 'sel' : ''}"><td><span class="chip">${esc(id)}</span></td><td>${esc(t.title)}</td><td>${statePill(t.state)}</td><td class="num">${esc(t.date)}</td><td>${esc(t.by)}</td><td class="num">${t.rules.map(r => r.id).join(', ') || '—'}</td></tr>`; }).join('') || '<tr><td colspan="6" style="padding:24px;color:var(--ink-2)">Noch keine Tickets.</td></tr>'}</tbody></table>`;
  } else {
    const zs = M.segments, cell = (a, b) => {
      if (a === b) return '<td class="z">·</td>';
      const cs = M.conns.filter(c => nd(c.from).seg === a && nd(c.to).seg === b);
      if (!cs.length) return '<td class="z"></td>';
      let w = 'ok'; cs.forEach(c => { const s = connStatus(c); if (RANK[s] > RANK[w]) w = s; });
      return `<td class="${w === 'nopath' || w === 'undoc' ? 'missing' : w === 'expired' ? 'pending' : w}" title="${esc(cs.map(c => nd(c.from).name + ' → ' + nd(c.to).name).join(', '))}">${cs.length}</td>`;
    };
    body.innerHTML = zs.length ? `<table class="matrix"><thead><tr><th>von \\ nach</th>${zs.map(z => `<th>${esc(cut(z.name.replace('Open Telekom Cloud', 'OTC').replace('Google Cloud', 'GCP'), 16))}</th>`).join('')}</tr></thead><tbody>${zs.map(a => `<tr><th>${esc(a.name)}</th>${zs.map(b => cell(a.id, b.id)).join('')}</tr>`).join('')}</tbody></table><p class="hint" style="margin:0 16px 16px;max-width:70ch">Anzahl dokumentierter Verbindungen je Zonenübergang. Die Farbe zeigt den schlechtesten Freigabestatus im Feld.</p>` : '<p class="hint" style="margin:16px">Noch keine Zonen.</p>';
  }
  const d = $('#fw-detail'), r = D.rules.find(x => x.id === S.ruleSel);
  if (S.fwTab === 'tickets') d.innerHTML = S.ticketSel && M.tickets[S.ticketSel] ? ticketDetail(S.ticketSel) : `<div><div class="eyebrow">Ticket</div><h2>Kein Ticket gewählt</h2></div><p class="hint" style="margin:0">Eine Zeile anklicken, um Titel, Antragsteller, Stand und Link zu bearbeiten. ${esc(M.meta.ticketSystem ? 'Ticketsystem: ' + M.meta.ticketSystem + '.' : 'Das Ticketsystem lässt sich in den Projektangaben hinterlegen.')}</p>`;
  else d.innerHTML = r ? ruleDetail(r) : `<div><div class="eyebrow">Regeldetails</div><h2>Keine Regel gewählt</h2></div><p class="hint" style="margin:0">Eine Zeile anklicken, um Objektgruppen, Ticket und die zugehörige Verbindung im Diagramm zu sehen.</p>`;
}

export function initFw() {
  document.addEventListener('click', e => {
    const q = s => e.target.closest(s);
    let b;
    if ((b = q('[data-fwsel]'))) { S.fwSel = b.dataset.fwsel; S.ruleSel = null; renderFw(); }
    else if ((b = q('[data-fwtab]'))) { S.fwTab = b.dataset.fwtab; renderFw(); }
    else if ((b = q('[data-fwflt]'))) { S.fwFilter = b.dataset.fwflt; renderFw(); }
    else if ((b = q('tr[data-rule]'))) { S.ruleSel = b.dataset.rule; S.fwTab = 'rules'; renderFw(); }
    else if ((b = q('tr[data-ticket]'))) { S.ticketSel = b.dataset.ticket; renderFw(); }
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
