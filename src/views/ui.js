// Gemeinsame Bausteine der Oberfläche: Formularfelder mit Modellbindung, Dialoge, Hinweise.
import { $, esc } from '../core/util.js';
import { S } from '../core/state.js';

let toastT;
export function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 5200);
}

/**
 * Formularfeld, das an ein Feld im Modell gebunden ist.
 * Die Bindung steht in data-o (Art), data-id und data-p (Pfad). Ein zentraler change-Handler schreibt den Wert zurück.
 * opt: options [[wert, text]], rows (Textfeld), as (Umwandlung: pairs, links, paras, lines), ph, hint, mono
 */
export function fld(label, o, id, p, v, opt = {}) {
  const k = `${o}:${id}:${p}`, fid = 'f-' + k.replace(/[^a-z0-9]+/gi, '-');
  const bind = `id="${fid}" data-o="${o}" data-id="${esc(id)}" data-p="${esc(p)}" data-k="${esc(k)}"${opt.as ? ` data-as="${opt.as}"` : ''}`;
  const val = v == null ? '' : v;
  let input;
  if (opt.options) input = `<select ${bind}>${opt.options.map(([x, l]) => `<option value="${esc(x)}"${String(x) === String(val) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  else if (opt.rows) input = `<textarea ${bind} rows="${opt.rows}" placeholder="${esc(opt.ph || '')}" spellcheck="false"${opt.mono ? ' class="mono"' : ''}>${esc(val)}</textarea>`;
  else input = `<input ${bind} value="${esc(val)}" placeholder="${esc(opt.ph || '')}" autocomplete="off" spellcheck="false"${opt.mono ? ' class="mono"' : ''}${opt.list ? ` list="${opt.list}"` : ''}${opt.num ? ' inputmode="numeric"' : ''}>`;
  return `<div class="fld"><label for="${fid}">${label}</label>${input}${opt.hint ? `<span class="hint">${opt.hint}</span>` : ''}</div>`;
}
export const fld2 = (...f) => `<div class="fld2">${f.join('')}</div>`;

/**
 * Einklappbarer Abschnitt für alles, was selten gebraucht wird. Zu Beginn geschlossen.
 * Der Zustand hängt am Schlüssel, nicht am Objekt: Wer „Objektgruppe“ einmal öffnet, sieht sie bei jedem Baustein.
 */
export const fold = (key, title, body, count = null) => `<details class="fold" data-fold="${key}"${S.open[key] ? ' open' : ''}><summary><span>${title}${count == null ? '' : `<span class="n">${count}</span>`}</span></summary><div class="fold-b">${body}</div></details>`;
/** Abschnitt mit Beschriftung, immer sichtbar. */
export const sect = (title, body, count = null) => `<div><h3>${title}${count == null ? '' : `<span class="n">${count}</span>`}</h3>${body}</div>`;

// Listen als Text bearbeiten: eine Zeile je Eintrag
export const pairsText = m => (m || []).map(([a, b]) => (b ? `${a}  ${b}` : a)).join('\n');
export const linksText = m => (m || []).map(([a, b]) => `${a} | ${b}`).join('\n');
export function convert(as, v) {
  const lines = () => v.split('\n').map(l => l.trim()).filter(Boolean);
  if (as === 'pairs') return lines().map(l => { const m = /^(\S+)\s+(.*)$/.exec(l); return m ? [m[1], m[2].trim()] : [l, '']; });
  if (as === 'links') return lines().map(l => { const i = l.indexOf('|'); return i < 0 ? [l, ''] : [l.slice(0, i).trim(), l.slice(i + 1).trim()]; });
  if (as === 'paras') return v.split(/\n\s*\n/).map(l => l.trim()).filter(Boolean);
  if (as === 'lines') return lines();
  if (as === 'bool') return v === '1';
  if (as === 'num') { const n = Math.round(parseFloat(String(v).replace(',', '.'))); return Number.isFinite(n) ? n : null; }
  return typeof v === 'string' ? v.trim() : v;
}

/**
 * Dialog mit Formular. Liefert die Feldwerte oder null bei Abbruch.
 * fields: [{name, label, value, options, rows, ph, hint}], body: fertiges HTML zwischen Einleitung und Feldern, cancel: false für reine Hinweise
 */
export function formDialog({title, intro = '', body = '', fields = [], ok = 'Übernehmen', alt = '', danger = false, cancel = true}) {
  const d = document.createElement('dialog');
  d.className = 'dlg';
  d.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2>${intro ? `<p>${intro}</p>` : ''}${body}${fields.map((f, i) => {
    const id = 'dlg-' + i, val = f.value == null ? '' : f.value;
    const input = f.options ? `<select id="${id}" name="${f.name}">${f.options.map(([x, l]) => `<option value="${esc(x)}"${String(x) === String(val) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`
      : f.rows ? `<textarea id="${id}" name="${f.name}" rows="${f.rows}" placeholder="${esc(f.ph || '')}">${esc(val)}</textarea>`
      : `<input id="${id}" name="${f.name}" value="${esc(val)}" placeholder="${esc(f.ph || '')}" autocomplete="off">`;
    return `<div class="fld"><label for="${id}">${esc(f.label)}</label>${input}${f.hint ? `<span class="hint">${f.hint}</span>` : ''}</div>`;
  }).join('')}<div class="dlg-b">${cancel ? '<button class="btn" value="cancel" formnovalidate>Abbrechen</button>' : ''}${alt ? `<button class="btn" value="alt" formnovalidate>${esc(alt)}</button>` : ''}<button class="btn pri${danger ? ' danger' : ''}" value="ok">${esc(ok)}</button></div></form>`;
  document.body.appendChild(d);
  d.showModal();
  const first = d.querySelector('input,select,textarea');
  if (first) { first.focus(); if (first.select) first.select(); } else d.querySelector('.btn.pri').focus();
  return new Promise(res => d.addEventListener('close', () => {
    const v = d.returnValue === 'ok' ? Object.fromEntries(new FormData(d.querySelector('form'))) : d.returnValue === 'alt' ? 'alt' : null;
    d.remove(); res(v);
  }, {once: true}));
}
/** Rückfrage. Liefert 'ok', 'alt' oder null. */
export const confirmDialog = async o => { const v = await formDialog(o); return v === 'alt' ? 'alt' : v ? 'ok' : null; };

// Auswahlmenü an einem Knopf
export function popMenu(anchor, items, onPick) {
  closeMenu();
  const m = document.createElement('div');
  m.className = 'menu'; m.setAttribute('role', 'menu');
  m.innerHTML = items.map(it => it === '-' ? '<hr>' : it.head ? `<div class="menu-h">${esc(it.head)}</div>` : `<button role="menuitem" data-pick="${it.cmd}"${it.off ? ' disabled' : ''}><span>${esc(it.label)}</span>${it.key ? `<kbd>${esc(it.key)}</kbd>` : ''}</button>`).join('');
  document.body.appendChild(m);
  const r = anchor.getBoundingClientRect();
  m.style.top = r.bottom + 6 + 'px';
  m.style.left = Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 8)) + 'px';
  // data-pick statt data-cmd: sonst führte der allgemeine Klick-Handler in main.js den Befehl ein zweites Mal aus
  m.addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (b && !b.disabled) { closeMenu(); onPick(b.dataset.pick); } });
  setTimeout(() => document.addEventListener('pointerdown', outside, true));
  const first = m.querySelector('button:not([disabled])'); if (first) first.focus();
  m.addEventListener('keydown', e => {
    const bs = [...m.querySelectorAll('button:not([disabled])')], i = bs.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { bs[(i + 1) % bs.length].focus(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { bs[(i - 1 + bs.length) % bs.length].focus(); e.preventDefault(); }
    else if (e.key === 'Escape') { closeMenu(); anchor.focus(); }
  });
}
function outside(e) { if (!e.target.closest('.menu')) closeMenu(); }
export function closeMenu() {
  document.removeEventListener('pointerdown', outside, true);
  for (const m of document.querySelectorAll('.menu')) m.remove();
}
