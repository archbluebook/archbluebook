// Entry point: header, views, commands (file, export, undo) and the wiring between model and UI.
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
import { LANGS, tr, trn, getLang, setLang, langOf } from './core/i18n.js';
import { rulesCsv, docsMarkdown, interfacesMarkdown, archimateXml } from './core/exporters.js';
import { confluencePackage, defaultPrefix } from './core/confluence.js';
import { zip } from './core/zip.js';
import * as io from './platform/io.js';
import { toast, formDialog, confirmDialog, popMenu, closeMenu, convert } from './views/ui.js';
import { initCanvas, renderCanvasView, renderCanvas, renderTools, fit } from './views/canvas.js';
import { renderDeploy, deploySvg } from './views/deploy.js';
import { initFw, renderFw } from './views/firewall.js';
import { initDocs, renderDocs } from './views/docs.js';
import { initIfc, renderIfc } from './views/interfaces.js';
import { initIso, renderIso } from './views/iso.js';
import { viewSvg, canvasSvg, contextSvg, svgToPng } from './views/image.js';
import { mcpDialog } from './views/mcp.js';
import { createMcp } from './core/mcp.js';
import uploadScript from '../scripts/confluence-upload.mjs?raw';
import sampleDe from './data/sample.json';
import sampleEn from './data/sample.en.json';
import skill from '../skills/architecture-documentation/SKILL.md?raw';

// Id (also in the URL hash and in the keys of the title, app.view.<id>, and of the short title for narrow windows, app.viewShort.<id>),
// icon, section, render function
const VIEWS = [['canvas', 'canvas', 'v-canvas', renderCanvasView], ['schnittstellen', 'context', 'v-ifc', renderIfc], ['deployment', 'sheet', 'v-deploy', renderDeploy], ['firewall', 'firewall', 'v-fw', renderFw], ['komponenten', 'doc', 'v-docs', renderDocs], ['ansicht-3d', 'cube', 'v-3d', renderIso]];
const KEY = BRAND.id + '.autosave', THEME = BRAND.id + '.theme', LANG = BRAND.id + '.lang';
// The built-in sample per language
const SAMPLES = {de: sampleDe, en: sampleEn};
const mod = () => (io.isMac ? '⌘' : tr('app.key.ctrl'));
let started = false, raf = 0;

/* ---------- Rendering ---------- */
function render() {
  // The field that currently holds the cursor survives the re-render
  const a = document.activeElement, k = a && a.dataset ? a.dataset.k : null;
  const pos = k && typeof a.selectionStart === 'number' ? [a.selectionStart, a.selectionEnd] : null;
  VIEWS.find(v => v[0] === S.view)[3]();
  renderTop();
  if (k) {
    const n = document.querySelector(`[data-k="${CSS.escape(k)}"]`);
    if (n && n !== document.activeElement) { n.focus(); if (pos && n.setSelectionRange) { try { n.setSelectionRange(pos[0], pos[1]); } catch (e) { /* field type without text selection */ } } }
  }
}
// Slightly delayed so that a field change (blur, change, focus) completes first. A timer instead of requestAnimationFrame,
// because it also runs while the window is not visible.
const schedule = () => { if (!raf) raf = setTimeout(() => { raf = 0; render(); }, 0); };

function renderTop() {
  $('#proj').innerHTML = `<b>${esc(M.meta.name)}</b>${M.meta.env ? ' · ' + esc(M.meta.env) : ''}`;
  const st = $('#savest');
  st.textContent = act.doc.dirty ? tr('app.unsaved') : '';
  st.classList.toggle('dirty', act.doc.dirty);
  $('#b-undo').disabled = !act.canUndo(); $('#b-redo').disabled = !act.canRedo();
  const title = `${act.doc.dirty ? '• ' : ''}${M.meta.name} – ${BRAND.name}`;
  document.title = title;
  if (io.desktop) io.desktop.setState({title, dirty: act.doc.dirty, lang: getLang()});
}

function renderTabs() {
  $('#tabs').innerHTML = VIEWS.map(v => { const title = tr('app.view.' + v[0]); return `<button class="tab" role="tab" data-view="${v[0]}" aria-selected="${v[0] === S.view}" title="${title}">${ico(v[1])}<span class="tx-l">${title}</span><span class="tx-s">${tr('app.viewShort.' + v[0])}</span></button>`; }).join('');
}
function show(view, push = true) {
  if (!VIEWS.some(v => v[0] === view)) view = 'canvas';
  S.view = view;
  renderTabs();
  VIEWS.forEach(v => $('#' + v[2]).classList.toggle('on', v[0] === view));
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

/* ---------- File ---------- */
const baseName = () => slug(M.meta.name).replace(/_/g, '-') || tr('app.fileBase');
const fileName = () => act.doc.name || `${baseName()}.${EXT}`;

// Ask before discarding the current state. Returns false if the operation is canceled.
async function guard() {
  if (!act.doc.dirty) return true;
  const a = await confirmDialog({title: tr('app.guard.title'), intro: tr('app.guard.intro', {name: esc(M.meta.name)}), ok: tr('app.save'), alt: tr('app.discard')});
  if (a === 'ok') return save(false);
  return a === 'alt';
}
// suggest: a location that an MCP tool proposes and the user confirms in the dialog
async function save(saveAs, suggest) {
  const res = await io.saveFile({text: serialize(M), name: fileName(), path: act.doc.path, handle: act.doc.handle, saveAs, suggest});
  if (!res) return false;
  act.markSaved(res);
  toast(tr('app.saved', {name: res.name}));
  return true;
}
function load(text, file) {
  const {project, warnings} = parse(text);
  act.loadProject(project, file);
  toast(warnings.length ? trn('app.openedSkipped', warnings.length, {name: file.name, first: warnings[0]}) : tr('app.opened', {name: file.name}));
}
async function openProject() {
  if (!(await guard())) return;
  const f = await io.openFile();
  if (f) load(f.text, {name: f.name, path: f.path, handle: f.handle});
}
async function newProject() {
  if (!(await guard())) return;
  const v = await formDialog({title: tr('app.newProject.title'), ok: tr('app.create'),
    fields: [{name: 'name', label: tr('app.project.name'), value: tr('app.newProject.name')}, {name: 'env', label: tr('app.project.env'), value: '', ph: tr('app.project.envPh')}]});
  if (!v) return;
  const p = emptyProject(v.name.trim() || tr('app.newProject.name'));
  p.meta.env = v.env.trim();
  act.loadProject(p);
}
// The built-in sample in the given language
const builtin = (code = getLang()) => normalize(structuredClone(SAMPLES[code] || sampleEn)).project;
// Language of the built-in sample if it is open untouched (no file, no changes), otherwise null
function sampleLang() {
  if (act.doc.dirty || act.doc.name || act.doc.path || act.doc.handle) return null;
  const text = serialize(M);
  return Object.keys(SAMPLES).find(code => serialize(builtin(code)) === text) || null;
}
async function loadSample() {
  if (!(await guard())) return;
  act.loadProject(builtin());
  toast(tr('app.sampleLoaded', {name: M.meta.name}));
}
async function editProject() {
  const m = M.meta;
  const v = await formDialog({title: tr('app.project.title'), fields: [
    {name: 'name', label: tr('app.project.name'), value: m.name}, {name: 'env', label: tr('app.project.env'), value: m.env, ph: tr('app.project.envPh')},
    {name: 'modelVersion', label: tr('app.project.modelVersion'), value: m.modelVersion, ph: '1.0'},
    {name: 'ticketSystem', label: tr('app.project.ticketSystem'), value: m.ticketSystem, ph: tr('app.project.ticketSystemPh')},
    {name: 'ticketUrl', label: tr('app.project.ticketUrl'), value: m.ticketUrl, ph: 'https://tickets.example/{id}', hint: tr('app.project.ticketUrlHint')},
    {name: 'ticketPrefix', label: tr('app.project.ticketPrefix'), value: m.ticketPrefix, ph: 'REQ'}]});
  if (!v) return;
  act.setMeta(v);
}

/* ---------- Export ---------- */
async function exportImage(kind) {
  const svg = viewSvg(M.meta.name);
  if (!svg) { toast(tr('app.noImage')); return; }
  const name = `${baseName()}-${tr('app.file.view.' + S.view)}.${kind}`;
  const ok = kind === 'svg' ? await io.exportFile({name, data: svg, mime: 'image/svg+xml', label: tr('app.type.svg'), ext: 'svg'})
    : await io.exportFile({name, data: await svgToPng(svg), mime: 'image/png', label: tr('app.type.png'), ext: 'png'});
  if (ok) toast(tr('app.exported', {name}));
}
async function exportText(suffix, ext, mime, label, data, fixed) {
  const name = fixed || `${baseName()}-${suffix}.${ext}`;
  if (await io.exportFile({name, data, mime, label, ext})) toast(tr('app.exported', {name}));
}
// The canvas for a document: light, all layers, no selection and no scenario. Afterwards it shows again what was visible before.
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
// The context diagram for the export: light like the overview, whichever color scheme is currently active
function contextImage() {
  const el = document.documentElement, theme = el.dataset.theme;
  try { el.dataset.theme = 'light'; return contextSvg(M.meta.name); }
  finally { if (theme) el.dataset.theme = theme; else delete el.dataset.theme; }
}
async function exportConfluence() {
  const std = defaultPrefix(M);
  const v = await formDialog({title: tr('app.confluence.title'), intro: tr('app.confluence.intro'), ok: tr('app.export'),
    fields: [{name: 'prefix', label: tr('app.confluence.prefix'), value: M.meta.confluencePrefix || std, hint: tr('app.confluence.prefixHint')}]});
  if (!v) return;
  const prefix = v.prefix.trim() || std, stored = prefix === std ? '' : prefix;
  if (stored !== M.meta.confluencePrefix) act.setMeta({confluencePrefix: stored});
  const deployment = deploySvg(), context = contextImage();
  const pack = confluencePackage(M, R, D.rules, {prefix, appVersion: __APP_VERSION__, script: uploadScript, project: serialize(M), csv: rulesCsv(M, D.rules),
    images: {overview: M.nodes.length || M.areas.length ? await svgToPng(overviewSvg()) : null, context: context ? await svgToPng(context) : null, deployment: await svgToPng(deployment), deploymentSvg: deployment}});
  const name = `${pack.folder}.zip`;
  if (await io.exportFile({name, data: zip(pack.files), mime: 'application/zip', label: tr('app.type.zip'), ext: 'zip'})) toast(tr('app.confluence.exported', {name, readme: pack.readme}));
}
function print() {
  if (S.view === 'canvas' || S.view === 'ansicht-3d') { toast(tr('app.printHint')); return; }
  window.print();
}
/* ---------- MCP: what the tools from src/core/mcp.js need from the UI ---------- */
function mcpSvg(view) {
  show({canvas: 'canvas', context: 'schnittstellen', deployment: 'deployment', '3d': 'ansicht-3d'}[view]);
  return viewSvg(M.meta.name);
}
const mcp = createMcp({version: __APP_VERSION__, skill, host: {
  guard,
  svg: mcpSvg,
  // as PNG, longest side at most 2000 pixels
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
// Process messages one after another so that a call with a confirmation prompt is not overtaken by the next one
let mcpChain = Promise.resolve();
function onMcp(id, msg, headers) {
  mcpChain = mcpChain.then(() => mcp.handle(msg, headers))
    .catch(e => ({status: 500, body: {jsonrpc: '2.0', id: null, error: {code: -32603, message: String((e && e.message) || e)}}}))
    .then(r => io.desktop.mcpReply(id, r));
}
const saveSkill = () => exportText('skill', 'md', 'text/markdown;charset=utf-8', tr('app.type.skill'), skill, 'SKILL.md');

/* ---------- Language ---------- */
// Texts that index.html holds in its markup: data-i18n (text), data-i18n-title, data-i18n-aria (aria-label), data-i18n-ph (placeholder)
function applyLang() {
  document.documentElement.lang = getLang();
  const each = (attr, fn) => { for (const n of document.querySelectorAll(`[${attr}]`)) fn(n, tr(n.getAttribute(attr))); };
  // An element with a control in front of its text (label with a checkbox) keeps the control: only the text after it changes
  each('data-i18n', (n, t) => { if (!n.firstElementChild) n.textContent = t; else if (n.lastChild.nodeType === 3) n.lastChild.textContent = ' ' + t; else n.append(' ' + t); });
  each('data-i18n-title', (n, t) => { n.title = t; });
  each('data-i18n-aria', (n, t) => n.setAttribute('aria-label', t));
  each('data-i18n-ph', (n, t) => { n.placeholder = t; });
}
// Switches the language of the UI without a reload. The untouched built-in sample is replaced by the one in the new language,
// any other project stays as it is.
function switchLang(code) {
  if (!Object.hasOwn(LANGS, code) || code === getLang()) return;
  const swap = !!sampleLang();
  setLang(code);
  try { localStorage.setItem(LANG, code); } catch (e) { /* without storage the choice only applies to this session */ }
  closeMenu(); applyLang(); renderTabs(); renderTools();
  if (swap) act.loadProject(builtin()); else render();
}
async function chooseLang() {
  const v = await formDialog({title: tr('app.lang'), fields: [{name: 'lang', label: tr('app.lang'), options: Object.entries(LANGS), value: getLang()}]});
  if (v) switchLang(v.lang);
}

function toggleTheme() {
  const el = document.documentElement, dark = el.dataset.theme ? el.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  el.dataset.theme = dark ? 'light' : 'dark';
  try { localStorage.setItem(THEME, el.dataset.theme); } catch (e) { /* without storage the choice only applies to this session */ }
  if (S.view === 'ansicht-3d') renderIso();
}
const inField = () => /INPUT|TEXTAREA/.test(document.activeElement.tagName);

// How to use the canvas: sits behind the question mark in the toolbar instead of permanently in the sidebar
// Each row is a pair of texts: <key>.key (what to do) and <key>.does (what it does)
const HELP = {
  canvas: ['wheel', 'drag', 'handle', 'zoneHead', 'zoneGrips', 'fwBetween', 'fwSubnet', 'arrows', 'del', 'dup', 'tools'].map(k => 'app.help.canvas.' + k),
  'ansicht-3d': ['drag', 'wheel', 'shiftDrag', 'dblClick', 'block', 'walls', 'dots'].map(k => 'app.help.iso.' + k)
};
function help() {
  const rows = HELP[S.view] || HELP.canvas;
  return formDialog({title: tr('app.help.title'), body: `<dl class="kv">${rows.map(k => `<dt>${tr(k + '.key', {mod: mod()})}</dt><dd>${tr(k + '.does')}</dd>`).join('')}</dl>`, ok: tr('app.close'), cancel: false});
}

const COMMANDS = {
  new: newProject, open: openProject, sample: loadSample, save: () => save(false), 'save-as': () => save(true), project: editProject,
  undo: () => { if (inField()) document.execCommand('undo'); else if (!act.undo()) toast(tr('app.nothingToUndo')); },
  redo: () => { if (inField()) document.execCommand('redo'); else if (!act.redo()) toast(tr('app.nothingToRedo')); },
  'export-svg': () => exportImage('svg'), 'export-png': () => exportImage('png'),
  'export-csv': () => exportText(tr('app.file.rules'), 'csv', 'text/csv;charset=utf-8', tr('app.type.csv'), rulesCsv(M, D.rules)),
  'export-md': () => exportText(tr('app.file.docs'), 'md', 'text/markdown;charset=utf-8', tr('app.type.md'), docsMarkdown(M, R, D.rules)),
  'export-ifc': () => exportText(tr('app.file.interfaces'), 'md', 'text/markdown;charset=utf-8', tr('app.type.md'), interfacesMarkdown(M)),
  'export-archimate': () => exportText('archimate', 'xml', 'application/xml', tr('app.type.archimate'), archimateXml(M)),
  'export-confluence': exportConfluence,
  mcp: () => (io.isDesktop ? mcpDialog({desktop: io.desktop, saveSkill, toast}) : toast(tr('app.mcpDesktopOnly'))),
  print, theme: toggleTheme, lang: chooseLang, help, fit: () => { if (S.view === 'canvas') fit(); },
  about: () => formDialog({title: BRAND.name, intro: tr('app.about.text', {version: __APP_VERSION__}), ok: tr('app.close'), cancel: false}),
  // only from the desktop app
  'open-data': f => guard().then(ok => { if (ok) load(f.text, {name: f.name, path: f.path}); }),
  'request-close': async () => { if (await guard()) { if (act.doc.dirty) discardAutosave(); io.desktop.closeNow(); } else io.desktop.cancelClose(); }
};
async function run(cmd, arg) {
  if (cmd.startsWith('view:')) { show(cmd.slice(5)); return; }
  if (cmd.startsWith('lang:')) { switchLang(cmd.slice(5)); return; }
  const fn = COMMANDS[cmd];
  if (!fn) return;
  try { await fn(arg); } catch (e) { console.error(e); toast(tr('app.failed', {error: e.message || e})); }
}
function openMenu(anchor) {
  popMenu(anchor, [
    {head: tr('app.menu.file')}, {cmd: 'new', label: tr('app.menu.new')}, {cmd: 'open', label: tr('app.menu.open'), key: mod() + 'O'}, {cmd: 'sample', label: tr('app.menu.sample')},
    {cmd: 'save', label: tr('app.save'), key: mod() + 'S'}, {cmd: 'save-as', label: tr('app.menu.saveAs'), key: (io.isMac ? '⇧⌘' : tr('app.key.ctrlShift')) + 'S'}, '-',
    {head: tr('app.export')}, {cmd: 'export-svg', label: tr('app.menu.exportSvg')}, {cmd: 'export-png', label: tr('app.menu.exportPng')}, {cmd: 'export-csv', label: tr('app.menu.exportCsv')},
    {cmd: 'export-md', label: tr('app.menu.exportMd')}, {cmd: 'export-ifc', label: tr('app.menu.exportIfc')}, {cmd: 'export-confluence', label: tr('app.menu.exportConfluence')}, {cmd: 'export-archimate', label: tr('app.menu.exportArchimate')}, {cmd: 'print', label: tr('app.menu.print')}, '-',
    {cmd: 'project', label: tr('app.menu.project')}, {cmd: 'theme', label: tr('app.menu.theme')}, {cmd: 'lang', label: tr('app.menu.lang')}, ...(io.isDesktop ? [{cmd: 'mcp', label: tr('app.menu.mcp')}] : []), {cmd: 'about', label: tr('app.menu.about', {name: BRAND.name})}
  ], run);
}

/* ---------- Autosave: the state survives restart and reload ---------- */
let saveT = 0, warned = false;
function autosave() {
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    try { localStorage.setItem(KEY, JSON.stringify({project: M, file: {name: act.doc.name, path: act.doc.path}, dirty: act.doc.dirty, saved: act.doc.dirty ? act.doc.saved : null})); }
    catch (e) { if (!warned) { warned = true; toast(tr('app.storageFull')); } }
  }, 500);
}
// "Discard" on close: the next start goes back to the last saved state
function discardAutosave() {
  clearTimeout(saveT);
  try {
    if (act.doc.saved) localStorage.setItem(KEY, JSON.stringify({project: JSON.parse(act.doc.saved), file: {name: act.doc.name, path: act.doc.path}, dirty: false}));
    else localStorage.removeItem(KEY);
  } catch (e) { /* nothing to rescue */ }
}
function restore() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return false;
    const s = JSON.parse(raw);
    act.loadProject(normalize(s.project).project, {...s.file, dirty: !!s.dirty, saved: s.saved || null});
    return true;
  } catch (e) { console.warn('Autosave not readable, starting with the sample.', e); return false; }
}

/* ---------- Events ---------- */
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
    else if (a === 'ticket-del') { if (await confirmDialog({title: tr('app.ticketDel.title', {id}), intro: tr('app.ticketDel.intro'), ok: tr('app.delete'), danger: true})) act.removeTicket(id); }
    else if (a === 'xrule-add') act.addExtraRule(id);
    else if (a === 'xrule-del') act.removeExtraRule(id);
    else if (a === 'tr-del') act.removeTransition(id);
    else if (a === 'tr-add') addTransitionDialog(id);
    else if (a === 'scen-add') { const v = await formDialog({title: tr('app.scenAdd.title'), intro: tr('app.scenAdd.intro'), ok: tr('app.create'), fields: [{name: 'label', label: tr('app.name'), value: '', ph: tr('app.scenAdd.ph')}]}); if (v && v.label.trim()) act.addScenario(v.label.trim()); }
    else if (a === 'scen-del') act.removeScenario(id);
    else if (a === 'doc-edit') { S.docEdit = !S.docEdit; render(); }
    else if (a === 'ifc-edit') { S.ifc.edit = !S.ifc.edit; render(); }
    else if (a === 'ifc-add') { S.ifc.edit = true; act.addContract(id); }
    else if (a === 'ifc-del') { if (await confirmDialog({title: tr('app.ifcDel.title'), intro: tr('app.ifcDel.intro'), ok: tr('app.remove'), danger: true})) { S.ifc.edit = false; act.removeContract(id); } }
  }
});

async function addTransitionDialog(fwId) {
  const f = fwBy(fwId), ends = [...M.segments, ...M.junctions].map(s => [s.id, s.name]);
  if (ends.length < 1) { toast(tr('app.crossing.needZone')); return; }
  const v = await formDialog({title: tr('app.crossing.title', {name: f.name}), intro: tr('app.crossing.intro'), ok: tr('app.create'), fields: [
    {name: 'a', label: tr('app.crossing.from'), options: ends, value: ends[0][0]},
    {name: 'b', label: tr('app.crossing.to'), options: [...ends, ['+', tr('app.crossing.newHub')]], value: (ends[1] || ends[0])[0]},
    {name: 'hub', label: tr('app.crossing.hubName'), value: '', ph: tr('app.crossing.hubPh'), hint: tr('app.crossing.hubHint')},
    {name: 'via', label: tr('app.crossing.via'), options: [['', tr('app.crossing.none')], ...M.fws.filter(x => x.id !== fwId).map(x => [x.id, x.name])], value: ''}]});
  if (!v) return;
  const b = v.b === '+' ? act.addJunction(v.hub.trim() || tr('app.crossing.hub')) : v.b;
  act.addTransition(v.a, b, [fwId, v.via].filter(Boolean));
}

// Expanded sections survive the re-render. toggle does not bubble, hence the capture phase.
document.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.fold; if (k) S.open[k] = e.target.open; }, true);

// Form fields write back to the model on blur or on Enter
document.addEventListener('change', e => {
  const t = e.target;
  if (t.dataset.scn) { act.toggleScenarioConn(t.dataset.scn, t.dataset.conn, t.checked); return; }
  if (!t.dataset.o) return;
  const as = t.dataset.as;
  act.setField(t.dataset.o, t.dataset.id, t.dataset.p, as === 'tk' ? t.value.trim() || '-' : convert(as, t.value));
});

// In the browser the page catches the keyboard shortcuts. In the desktop app they come from the menu.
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
  try { const t = localStorage.getItem(THEME); if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; } catch (e) { /* default: follow the system */ }
  let stored = null;
  try { stored = localStorage.getItem(LANG); } catch (e) { /* default: follow the system */ }
  setLang(Object.hasOwn(LANGS, stored || '') ? stored : langOf(navigator.language));
  applyLang();
  $('#brand').textContent = BRAND.name;
  $('#b-undo').innerHTML = ico('undo'); $('#b-redo').innerHTML = ico('redo'); $('#b-save').innerHTML = ico('save'); $('#b-menu').innerHTML = ico('menu');
  act.onToast(toast);
  initCanvas(); initFw(); initDocs(); initIfc(); initIso();
  // Without a stored state the sample, and the sample in the UI language if the stored state is the untouched sample in another one
  if (!restore() || (sampleLang() || getLang()) !== getLang()) act.loadProject(builtin());
  started = true;
  show(location.hash.slice(1) || 'canvas', false);
  if (io.desktop) { io.desktop.onMenu(run); io.desktop.onMcp(onMcp); io.desktop.ready(); }
}
start();
// Dev server only: access to model and actions from the browser console
if (import.meta.env.DEV) window.__app = {get M() { return M; }, S, R, D, act, run, tr, getLang, setLang: switchLang, mcp, viewSvg, contextImage, svgToPng, serialize, parse, rulesCsv, docsMarkdown, interfacesMarkdown, archimateXml, confluencePackage, zip, overviewSvg};
