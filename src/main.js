// Einstieg: Kopfzeile, Ansichten, Befehle (Datei, Export, Rückgängig) und die Verdrahtung zwischen Modell und Oberfläche.
import '@fontsource/ibm-plex-sans/latin-400.css';
import '@fontsource/ibm-plex-sans/latin-500.css';
import '@fontsource/ibm-plex-sans/latin-600.css';
import '@fontsource/ibm-plex-sans-condensed/latin-500.css';
import '@fontsource/ibm-plex-sans-condensed/latin-600.css';
import '@fontsource/ibm-plex-sans-condensed/latin-700.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import './styles/app.css';
import './styles/editor.css';
import { BRAND } from './core/brand.js';
import { $, esc, slug } from './core/util.js';
import { ico } from './core/icons.js';
import { M, S, R, D, on, fwBy } from './core/state.js';
import * as act from './core/actions.js';
import { emptyProject, normalize, parse, serialize, EXT } from './core/project.js';
import { rulesCsv, docsMarkdown, interfacesMarkdown, archimateXml } from './core/exporters.js';
import { confluencePackage, defaultPrefix } from './core/confluence.js';
import { zip } from './core/zip.js';
import * as io from './platform/io.js';
import { toast, formDialog, confirmDialog, popMenu, convert } from './views/ui.js';
import { initCanvas, renderCanvasView, renderCanvas, fit } from './views/canvas.js';
import { renderDeploy, deploySvg } from './views/deploy.js';
import { initFw, renderFw } from './views/firewall.js';
import { initDocs, renderDocs } from './views/docs.js';
import { initIfc, renderIfc } from './views/interfaces.js';
import { initIso, renderIso } from './views/iso.js';
import { viewSvg, canvasSvg, contextSvg, svgToPng } from './views/image.js';
import { mcpDialog } from './views/mcp.js';
import { createMcp } from './core/mcp.js';
import uploadScript from '../scripts/confluence-upload.mjs?raw';
import sample from './data/sample.json';
import skill from '../skills/architekturdokumentation/SKILL.md?raw';

// Kennung (auch im Adress-Hash), Titel, Symbol, Abschnitt, Zeichenfunktion, Kurztitel für schmale Fenster
const VIEWS = [['canvas', 'Canvas', 'canvas', 'v-canvas', renderCanvasView, 'Canvas'], ['schnittstellen', 'Schnittstellen', 'context', 'v-ifc', renderIfc, 'Kontext'], ['deployment', 'Deployment View', 'sheet', 'v-deploy', renderDeploy, 'Deployment'], ['firewall', 'Firewall-Freigaben', 'firewall', 'v-fw', renderFw, 'Firewall'], ['komponenten', 'Komponenten', 'doc', 'v-docs', renderDocs, 'Doku'], ['ansicht-3d', '3D-Ansicht', 'cube', 'v-3d', renderIso, '3D']];
const KEY = BRAND.id + '.autosave', THEME = BRAND.id + '.theme';
const MOD = io.isMac ? '⌘' : 'Strg+';
let started = false, raf = 0;

/* ---------- Zeichnen ---------- */
function render() {
  // Das Feld, in dem gerade der Cursor steht, übersteht das Neuzeichnen
  const a = document.activeElement, k = a && a.dataset ? a.dataset.k : null;
  const pos = k && typeof a.selectionStart === 'number' ? [a.selectionStart, a.selectionEnd] : null;
  VIEWS.find(v => v[0] === S.view)[4]();
  renderTop();
  if (k) {
    const n = document.querySelector(`[data-k="${CSS.escape(k)}"]`);
    if (n && n !== document.activeElement) { n.focus(); if (pos && n.setSelectionRange) { try { n.setSelectionRange(pos[0], pos[1]); } catch (e) { /* Feldtyp ohne Textauswahl */ } } }
  }
}
// Kurz verzögert, damit ein Feldwechsel (blur, change, focus) erst abgeschlossen ist. Ein Timer statt requestAnimationFrame,
// weil der auch läuft, wenn das Fenster gerade nicht sichtbar ist.
const schedule = () => { if (!raf) raf = setTimeout(() => { raf = 0; render(); }, 0); };

function renderTop() {
  $('#proj').innerHTML = `<b>${esc(M.meta.name)}</b>${M.meta.env ? ' · ' + esc(M.meta.env) : ''}`;
  const st = $('#savest');
  st.textContent = act.doc.dirty ? 'Nicht gespeichert' : '';
  st.classList.toggle('dirty', act.doc.dirty);
  $('#b-undo').disabled = !act.canUndo(); $('#b-redo').disabled = !act.canRedo();
  const title = `${act.doc.dirty ? '• ' : ''}${M.meta.name} – ${BRAND.name}`;
  document.title = title;
  if (io.desktop) io.desktop.setState({title, dirty: act.doc.dirty});
}

function show(view, push = true) {
  if (!VIEWS.some(v => v[0] === view)) view = 'canvas';
  S.view = view;
  $('#tabs').innerHTML = VIEWS.map(v => `<button class="tab" role="tab" data-view="${v[0]}" aria-selected="${v[0] === view}" title="${v[1]}">${ico(v[2])}<span class="tx-l">${v[1]}</span><span class="tx-s">${v[5]}</span></button>`).join('');
  VIEWS.forEach(v => $('#' + v[3]).classList.toggle('on', v[0] === view));
  render();
  if (push && location.hash !== '#' + view) { try { history.replaceState(null, '', '#' + view); } catch (e) { location.hash = view; } }
}

function go(target) {
  const i = target.indexOf(':'), t = target.slice(0, i), id = target.slice(i + 1);
  const rules = () => Object.assign(S, {fwTab: 'rules', fwFilter: 'all', fwQuery: ''});
  if (t === 'conn' || t === 'node' || t === 'area') { S.sel = {t, id}; show('canvas'); }
  else if (t === 'fwnode') { S.sel = {t: 'fw', id}; show('canvas'); }
  else if (t === 'rule') { const r = D.rules.find(x => x.id === id); rules(); S.ruleSel = id; if (r && S.fwSel !== 'all') S.fwSel = r.fw; show('firewall'); const row = document.querySelector('tr.sel'); if (row) row.scrollIntoView({block: 'nearest'}); }
  else if (t === 'fw') { rules(); S.fwSel = id; S.ruleSel = null; show('firewall'); }
  else if (t === 'ticket') { S.fwTab = 'tickets'; S.fwSel = 'all'; S.ticketSel = id; show('firewall'); const row = document.querySelector('tr.sel'); if (row) row.scrollIntoView({block: 'nearest'}); }
  else if (t === 'doc') { S.docSel = id; show('komponenten'); }
  else if (t === 'ifc') { S.ifc.sel = {t: 'conn', id}; show('schnittstellen'); }
}

/* ---------- Datei ---------- */
const fileName = () => act.doc.name || `${slug(M.meta.name).replace(/_/g, '-') || 'projekt'}.${EXT}`;
const baseName = () => slug(M.meta.name).replace(/_/g, '-') || 'projekt';

// Vor dem Verwerfen des aktuellen Stands nachfragen. Liefert false, wenn der Vorgang abgebrochen wird.
async function guard() {
  if (!act.doc.dirty) return true;
  const a = await confirmDialog({title: 'Änderungen speichern?', intro: `„${esc(M.meta.name)}“ hat ungespeicherte Änderungen.`, ok: 'Speichern', alt: 'Verwerfen'});
  if (a === 'ok') return save(false);
  return a === 'alt';
}
// suggest: ein Ort, den ein MCP-Werkzeug vorschlägt und der Mensch im Dialog bestätigt
async function save(saveAs, suggest) {
  const res = await io.saveFile({text: serialize(M), name: fileName(), path: act.doc.path, handle: act.doc.handle, saveAs, suggest});
  if (!res) return false;
  act.markSaved(res);
  toast(`Gespeichert: ${res.name}`);
  return true;
}
function load(text, file) {
  const {project, warnings} = parse(text);
  act.loadProject(project, file);
  toast(warnings.length ? `${file.name} geöffnet. ${warnings.length} Eintrag${warnings.length > 1 ? 'e' : ''} übersprungen: ${warnings[0]}` : `${file.name} geöffnet.`);
}
async function openProject() {
  if (!(await guard())) return;
  const f = await io.openFile();
  if (f) load(f.text, {name: f.name, path: f.path, handle: f.handle});
}
async function newProject() {
  if (!(await guard())) return;
  const v = await formDialog({title: 'Neues Projekt', ok: 'Anlegen',
    fields: [{name: 'name', label: 'Projektname', value: 'Neues Projekt'}, {name: 'env', label: 'Umgebung', value: '', ph: 'z. B. Produktion'}]});
  if (!v) return;
  const p = emptyProject(v.name.trim() || 'Neues Projekt');
  p.meta.env = v.env.trim();
  act.loadProject(p);
}
async function loadSample() {
  if (!(await guard())) return;
  act.loadProject(normalize(structuredClone(sample)).project);
  toast('Beispiel „Kundenportal“ geladen.');
}
async function editProject() {
  const m = M.meta;
  const v = await formDialog({title: 'Projektangaben', fields: [
    {name: 'name', label: 'Projektname', value: m.name}, {name: 'env', label: 'Umgebung', value: m.env, ph: 'z. B. Produktion'},
    {name: 'modelVersion', label: 'Modellversion', value: m.modelVersion, ph: '1.0'},
    {name: 'ticketSystem', label: 'Ticketsystem', value: m.ticketSystem, ph: 'z. B. ServiceNow, Jira'},
    {name: 'ticketUrl', label: 'Adresse eines Tickets', value: m.ticketUrl, ph: 'https://tickets.example/{id}', hint: '{id} wird durch die Ticketnummer ersetzt.'},
    {name: 'ticketPrefix', label: 'Vorsatz für neue Tickets', value: m.ticketPrefix, ph: 'REQ'}]});
  if (!v) return;
  act.setMeta(v);
}

/* ---------- Export ---------- */
async function exportImage(kind) {
  const svg = viewSvg(M.meta.name);
  if (!svg) { toast('Diese Ansicht hat kein Bild. Bitte Canvas, Kontextdiagramm, Deployment View oder 3D-Ansicht öffnen.'); return; }
  const name = `${baseName()}-${S.view}.${kind}`;
  const ok = kind === 'svg' ? await io.exportFile({name, data: svg, mime: 'image/svg+xml', label: 'SVG-Grafik', ext: 'svg'})
    : await io.exportFile({name, data: await svgToPng(svg), mime: 'image/png', label: 'PNG-Bild', ext: 'png'});
  if (ok) toast(`Exportiert: ${name}`);
}
async function exportText(suffix, ext, mime, label, data, fixed) {
  const name = fixed || `${baseName()}-${suffix}.${ext}`;
  if (await io.exportFile({name, data, mime, label, ext})) toast(`Exportiert: ${name}`);
}
// Das Canvas für ein Dokument: hell, alle Ebenen, ohne Auswahl und Szenario. Danach steht wieder, was vorher zu sehen war.
function overviewSvg() {
  const el = document.documentElement, keep = {sel: S.sel, scen: S.scen, layers: {...S.layers}, theme: el.dataset.theme};
  try {
    Object.assign(S, {sel: null, scen: 'all'});
    Object.assign(S.layers, {zones: true, plat: true, nodes: true, fws: true, conns: true});
    el.dataset.theme = 'light';
    renderCanvas();
    return canvasSvg(M.meta.name);
  } finally {
    Object.assign(S, {sel: keep.sel, scen: keep.scen}); Object.assign(S.layers, keep.layers);
    if (keep.theme) el.dataset.theme = keep.theme; else delete el.dataset.theme;
    renderCanvas();
  }
}
// Das Kontextdiagramm für den Export: hell wie die Übersicht, gleich welches Farbschema gerade gilt
function contextImage() {
  const el = document.documentElement, theme = el.dataset.theme;
  try { el.dataset.theme = 'light'; return contextSvg(M.meta.name); }
  finally { if (theme) el.dataset.theme = theme; else delete el.dataset.theme; }
}
async function exportConfluence() {
  const std = defaultPrefix(M);
  const v = await formDialog({title: 'Confluence-Paket', intro: 'Ein ZIP-Archiv mit allen Seiten, den Diagrammen und einem Skript, das daraus den Seitenbaum in Confluence anlegt.', ok: 'Exportieren',
    fields: [{name: 'prefix', label: 'Vorsatz der Seitentitel', value: M.meta.confluencePrefix || std, hint: 'Titel müssen in einem Confluence-Bereich eindeutig sein.'}]});
  if (!v) return;
  const prefix = v.prefix.trim() || std, stored = prefix === std ? '' : prefix;
  if (stored !== M.meta.confluencePrefix) act.setMeta({confluencePrefix: stored});
  const deployment = deploySvg(), context = contextImage();
  const pack = confluencePackage(M, R, D.rules, {prefix, appVersion: __APP_VERSION__, script: uploadScript, project: serialize(M), csv: rulesCsv(M, D.rules),
    images: {overview: M.nodes.length || M.areas.length ? await svgToPng(overviewSvg()) : null, context: context ? await svgToPng(context) : null, deployment: await svgToPng(deployment), deploymentSvg: deployment}});
  const name = `${pack.folder}.zip`;
  if (await io.exportFile({name, data: zip(pack.files), mime: 'application/zip', label: 'ZIP-Archiv', ext: 'zip'})) toast(`Exportiert: ${name}. Das Hochladen beschreibt LIESMICH.txt im Archiv.`);
}
function print() {
  if (S.view === 'canvas' || S.view === 'ansicht-3d') { toast('Zum Drucken bitte die Deployment View, die Firewall-Freigaben oder die Komponenten öffnen. Canvas und 3D-Ansicht lassen sich als PNG oder SVG exportieren.'); return; }
  window.print();
}
/* ---------- MCP: was die Werkzeuge aus src/core/mcp.js von der Oberfläche brauchen ---------- */
function mcpSvg(view) {
  show({canvas: 'canvas', context: 'schnittstellen', deployment: 'deployment', '3d': 'ansicht-3d'}[view]);
  return viewSvg(M.meta.name);
}
const mcp = createMcp({version: __APP_VERSION__, skill, host: {
  guard,
  svg: mcpSvg,
  // als PNG, längste Seite höchstens 2000 Bildpunkte
  image: async view => {
    const svg = mcpSvg(view);
    if (!svg) return null;
    const side = Math.max(...[/ width="(\d+)"/, / height="(\d+)"/].map(re => +(re.exec(svg) || [0, 1600])[1]));
    const png = await svgToPng(svg, Math.min(1.5, 2000 / side));
    let bin = '';
    for (let i = 0; i < png.length; i += 0x8000) bin += String.fromCharCode(...png.subarray(i, i + 0x8000));
    return {data: btoa(bin), mimeType: 'image/png'};
  },
  save: async path => ((await save(!!path && path !== act.doc.path, path)) ? {name: act.doc.name, path: act.doc.path} : null),
  open: async path => {
    if (!(await guard())) return false;
    const f = await io.desktop.openPath(path);
    if (f) load(f.text, {name: f.name, path: f.path});
    return !!f;
  }
}});
// Nachrichten nacheinander abarbeiten, damit ein Aufruf mit Rückfrage den nächsten nicht überholt
let mcpChain = Promise.resolve();
function onMcp(id, msg, headers) {
  mcpChain = mcpChain.then(() => mcp.handle(msg, headers))
    .catch(e => ({status: 500, body: {jsonrpc: '2.0', id: null, error: {code: -32603, message: String((e && e.message) || e)}}}))
    .then(r => io.desktop.mcpReply(id, r));
}
const saveSkill = () => exportText('skill', 'md', 'text/markdown;charset=utf-8', 'Skill (Markdown)', skill, 'SKILL.md');

function toggleTheme() {
  const el = document.documentElement, dark = el.dataset.theme ? el.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  el.dataset.theme = dark ? 'light' : 'dark';
  try { localStorage.setItem(THEME, el.dataset.theme); } catch (e) { /* ohne Speicher gilt die Wahl nur für diese Sitzung */ }
  if (S.view === 'ansicht-3d') renderIso();
}
const inField = () => /INPUT|TEXTAREA/.test(document.activeElement.tagName);

// Bedienung der Zeichenfläche: steht hinter dem Fragezeichen der Werkzeugleiste statt dauerhaft in der Seitenleiste
const HELP = {
  canvas: [['Mausrad', 'zoomen'], ['Freie Fläche ziehen', 'Ansicht verschieben'], ['Blauer Punkt am Baustein', 'Verbindung ziehen'], ['Kopfzeile einer Zone', 'Zone samt Inhalt verschieben'], ['Griffe einer Zone', 'Größe ändern'], ['Firewall zwischen zwei Zonen', 'legt den Übergang an'], ['Firewall auf dem Rand eines Teilnetzes', 'trennt es von der Zone darum'],
    ['Pfeiltasten', 'Auswahl rücken, mit Umschalt weiter'], ['Entf', 'Auswahl löschen'], [MOD + 'D', 'Baustein duplizieren'], ['V, H, C', 'Auswahl, Verschieben, Verbinden']],
  'ansicht-3d': [['Ziehen', 'frei drehen'], ['Mausrad', 'zoomen'], ['Umschalt + Ziehen', 'verschieben'], ['Doppelklick', 'Ansicht zurücksetzen'], ['Klick auf einen Block', 'seine Verbindungen hervorheben'],
    ['Orangefarbene Wände', 'Firewalls'], ['Gelbe und rote Punkte', 'offene Freigaben']]
};
function help() {
  const rows = HELP[S.view] || HELP.canvas;
  return formDialog({title: 'Bedienung', body: `<dl class="kv">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`, ok: 'Schließen', cancel: false});
}

const COMMANDS = {
  new: newProject, open: openProject, sample: loadSample, save: () => save(false), 'save-as': () => save(true), project: editProject,
  undo: () => { if (inField()) document.execCommand('undo'); else if (!act.undo()) toast('Nichts rückgängig zu machen.'); },
  redo: () => { if (inField()) document.execCommand('redo'); else if (!act.redo()) toast('Nichts zu wiederholen.'); },
  'export-svg': () => exportImage('svg'), 'export-png': () => exportImage('png'),
  'export-csv': () => exportText('firewall-regeln', 'csv', 'text/csv;charset=utf-8', 'CSV-Tabelle', rulesCsv(M, D.rules)),
  'export-md': () => exportText('dokumentation', 'md', 'text/markdown;charset=utf-8', 'Markdown', docsMarkdown(M, R, D.rules)),
  'export-ifc': () => exportText('schnittstellen', 'md', 'text/markdown;charset=utf-8', 'Markdown', interfacesMarkdown(M)),
  'export-archimate': () => exportText('archimate', 'xml', 'application/xml', 'ArchiMate-Austauschdatei', archimateXml(M)),
  'export-confluence': exportConfluence,
  mcp: () => (io.isDesktop ? mcpDialog({desktop: io.desktop, saveSkill, toast}) : toast('Den MCP-Server gibt es nur in der Desktop-App.')),
  print, theme: toggleTheme, help, fit: () => { if (S.view === 'canvas') fit(); },
  about: () => formDialog({title: BRAND.name, intro: `Version ${__APP_VERSION__}. Architekturdokumentation für hybride Enterprise-Systeme: Netzwerkzonen, Komponenten, Firewall-Freigaben und Deployment-Sicht aus einem Modell.<br><br>Freie Software unter der Apache-Lizenz 2.0.`, ok: 'Schließen', cancel: false}),
  // nur aus der Desktop-App
  'open-data': f => guard().then(ok => { if (ok) load(f.text, {name: f.name, path: f.path}); }),
  'request-close': async () => { if (await guard()) { if (act.doc.dirty) discardAutosave(); io.desktop.closeNow(); } else io.desktop.cancelClose(); }
};
async function run(cmd, arg) {
  if (cmd.startsWith('view:')) { show(cmd.slice(5)); return; }
  const fn = COMMANDS[cmd];
  if (!fn) return;
  try { await fn(arg); } catch (e) { console.error(e); toast(`Das hat nicht geklappt: ${e.message || e}`); }
}
function openMenu(anchor) {
  popMenu(anchor, [
    {head: 'Datei'}, {cmd: 'new', label: 'Neues Projekt …'}, {cmd: 'open', label: 'Öffnen …', key: MOD + 'O'}, {cmd: 'sample', label: 'Beispiel laden'},
    {cmd: 'save', label: 'Speichern', key: MOD + 'S'}, {cmd: 'save-as', label: 'Speichern unter …', key: (io.isMac ? '⇧⌘' : 'Strg+Umschalt+') + 'S'}, '-',
    {head: 'Exportieren'}, {cmd: 'export-svg', label: 'Ansicht als SVG'}, {cmd: 'export-png', label: 'Ansicht als PNG'}, {cmd: 'export-csv', label: 'Firewall-Regeln als CSV'},
    {cmd: 'export-md', label: 'Dokumentation als Markdown'}, {cmd: 'export-ifc', label: 'Schnittstellen als Markdown'}, {cmd: 'export-confluence', label: 'Confluence-Paket …'}, {cmd: 'export-archimate', label: 'ArchiMate-Austauschdatei'}, {cmd: 'print', label: 'Drucken, PDF …'}, '-',
    {cmd: 'project', label: 'Projektangaben …'}, {cmd: 'theme', label: 'Hell oder dunkel'}, ...(io.isDesktop ? [{cmd: 'mcp', label: 'MCP-Verbindung …'}] : []), {cmd: 'about', label: `Über ${BRAND.name}`}
  ], run);
}

/* ---------- Zwischenspeicher: der Stand übersteht Neustart und Neuladen ---------- */
let saveT = 0, warned = false;
function autosave() {
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    try { localStorage.setItem(KEY, JSON.stringify({project: M, file: {name: act.doc.name, path: act.doc.path}, dirty: act.doc.dirty, saved: act.doc.dirty ? act.doc.saved : null})); }
    catch (e) { if (!warned) { warned = true; toast('Der Zwischenspeicher ist voll oder gesperrt. Bitte das Projekt als Datei speichern.'); } }
  }, 500);
}
// "Verwerfen" beim Schließen: beim nächsten Start gilt wieder der zuletzt gespeicherte Stand
function discardAutosave() {
  clearTimeout(saveT);
  try {
    if (act.doc.saved) localStorage.setItem(KEY, JSON.stringify({project: JSON.parse(act.doc.saved), file: {name: act.doc.name, path: act.doc.path}, dirty: false}));
    else localStorage.removeItem(KEY);
  } catch (e) { /* nichts zu retten */ }
}
function restore() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return false;
    const s = JSON.parse(raw);
    act.loadProject(normalize(s.project).project, {...s.file, dirty: !!s.dirty, saved: s.saved || null});
    return true;
  } catch (e) { console.warn('Zwischenspeicher nicht lesbar, starte mit dem Beispiel.', e); return false; }
}

/* ---------- Ereignisse ---------- */
on(type => {
  if (type === 'load') { S.fitted = false; if (started) render(); }
  else if (type === 'change') schedule();
  else if (type === 'select') render();
  else renderTop();
  if (type !== 'select') autosave();
});

document.addEventListener('click', async e => {
  const q = s => e.target.closest(s);
  let b;
  if ((b = q('[data-view]'))) show(b.dataset.view);
  else if ((b = q('[data-cmd]'))) run(b.dataset.cmd);
  else if ((b = q('#b-menu'))) openMenu(b);
  else if ((b = q('[data-go]'))) go(b.dataset.go);
  else if ((b = q('[data-act]'))) {
    const i = b.dataset.act.indexOf(':'), a = i < 0 ? b.dataset.act : b.dataset.act.slice(0, i), id = i < 0 ? '' : b.dataset.act.slice(i + 1);
    if (a === 'delete') act.removeSel();
    else if (a === 'dup') act.duplicateNode(id);
    else if (a === 'swap') act.swapConn(id);
    else if (a === 'ticket') act.makeTicket(id);
    else if (a === 'ticket-add') act.addTicket();
    else if (a === 'ticket-del') { if (await confirmDialog({title: `Ticket ${id} löschen?`, intro: 'Verknüpfte Regeln stehen danach wieder auf „Ticket fehlt“.', ok: 'Löschen', danger: true})) act.removeTicket(id); }
    else if (a === 'xrule-add') act.addExtraRule(id);
    else if (a === 'xrule-del') act.removeExtraRule(id);
    else if (a === 'tr-del') act.removeTransition(id);
    else if (a === 'tr-add') addTransitionDialog(id);
    else if (a === 'scen-add') { const v = await formDialog({title: 'Neues Szenario', intro: 'Ein Szenario fasst Verbindungen zu einem Ablauf zusammen. Zugeordnet wird an der Verbindung.', ok: 'Anlegen', fields: [{name: 'label', label: 'Name', value: '', ph: 'z. B. Anmeldung'}]}); if (v && v.label.trim()) act.addScenario(v.label.trim()); }
    else if (a === 'scen-del') act.removeScenario(id);
    else if (a === 'doc-edit') { S.docEdit = !S.docEdit; render(); }
    else if (a === 'ifc-edit') { S.ifc.edit = !S.ifc.edit; render(); }
    else if (a === 'ifc-add') { S.ifc.edit = true; act.addContract(id); }
    else if (a === 'ifc-del') { if (await confirmDialog({title: 'Vertrag entfernen?', intro: 'Alle Angaben zum Vertrag gehen verloren. Die Schnittstelle selbst bleibt bestehen.', ok: 'Entfernen', danger: true})) { S.ifc.edit = false; act.removeContract(id); } }
  }
});

async function addTransitionDialog(fwId) {
  const f = fwBy(fwId), ends = [...M.segments, ...M.junctions].map(s => [s.id, s.name]);
  if (ends.length < 1) { toast('Erst mindestens eine Zone anlegen.'); return; }
  const v = await formDialog({title: `Übergang über ${f.name}`, intro: 'Zwischen welchen zwei Zonen steht diese Firewall? Verbindungen zwischen ihnen laufen dann hindurch.', ok: 'Anlegen', fields: [
    {name: 'a', label: 'Von', options: ends, value: ends[0][0]},
    {name: 'b', label: 'Nach', options: [...ends, ['+', 'Neuer Verteilerknoten …']], value: (ends[1] || ends[0])[0]},
    {name: 'hub', label: 'Name des neuen Verteilerknotens', value: '', ph: 'nur bei „Neuer Verteilerknoten“', hint: 'Ein Punkt ohne eigene Komponenten, etwa ein Transit-Hub.'},
    {name: 'via', label: 'Danach weitere Firewall auf dem Weg', options: [['', 'keine'], ...M.fws.filter(x => x.id !== fwId).map(x => [x.id, x.name])], value: ''}]});
  if (!v) return;
  const b = v.b === '+' ? act.addJunction(v.hub.trim() || 'Verteilerknoten') : v.b;
  act.addTransition(v.a, b, [fwId, v.via].filter(Boolean));
}

// Aufgeklappte Abschnitte überstehen das Neuzeichnen. toggle steigt nicht auf, deshalb in der Fangphase.
document.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.fold; if (k) S.open[k] = e.target.open; }, true);

// Formularfelder schreiben beim Verlassen oder mit Enter in das Modell zurück
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.scn) { act.toggleScenarioConn(t.dataset.scn, t.dataset.conn, t.checked); return; }
  if (!t.dataset.o) return;
  const as = t.dataset.as;
  act.setField(t.dataset.o, t.dataset.id, t.dataset.p, as === 'tk' ? t.value.trim() || '-' : convert(as, t.value));
});

// Im Browser fängt die Seite die Tastenkürzel. In der Desktop-App kommen sie aus dem Menü.
if (!io.isDesktop) window.addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]')) return;
  const mod = e.metaKey || e.ctrlKey, k = e.key.toLowerCase();
  if (mod && k === 's') { e.preventDefault(); run(e.shiftKey ? 'save-as' : 'save'); }
  else if (mod && k === 'o') { e.preventDefault(); run('open'); }
  else if (mod && k === 'z' && !inField()) { e.preventDefault(); run(e.shiftKey ? 'redo' : 'undo'); }
  else if (mod && k === 'y' && !inField()) { e.preventDefault(); run('redo'); }
  else if (e.altKey && /^[1-6]$/.test(e.key)) { e.preventDefault(); show(VIEWS[+e.key - 1][0]); }
});
window.addEventListener('hashchange', () => show(location.hash.slice(1), false));
window.addEventListener('resize', () => { if (S.view === 'canvas') fit(); else if (S.view === 'ansicht-3d') renderIso(); else S.fitted = false; });

/* ---------- Start ---------- */
function start() {
  try { const t = localStorage.getItem(THEME); if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; } catch (e) { /* Standard: wie das System */ }
  $('#brand').textContent = BRAND.name;
  $('#b-undo').innerHTML = ico('undo'); $('#b-redo').innerHTML = ico('redo'); $('#b-save').innerHTML = ico('save'); $('#b-menu').innerHTML = ico('menu');
  act.onToast(toast);
  initCanvas(); initFw(); initDocs(); initIfc(); initIso();
  if (!restore()) act.loadProject(normalize(structuredClone(sample)).project);
  started = true;
  show(location.hash.slice(1) || 'canvas', false);
  if (io.desktop) { io.desktop.onMenu(run); io.desktop.onMcp(onMcp); io.desktop.ready(); }
}
start();
// Nur im Entwicklungsserver: Zugriff auf Modell und Aktionen aus der Browser-Konsole
if (import.meta.env.DEV) window.__app = {get M() { return M; }, S, R, D, act, run, mcp, viewSvg, contextImage, svgToPng, serialize, parse, rulesCsv, docsMarkdown, interfacesMarkdown, archimateXml, confluencePackage, zip, overviewSvg};
