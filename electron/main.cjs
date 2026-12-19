// Desktop-Hülle (Electron-Hauptprozess): Fenster, natives Menü, Dateidialoge.
// Die Oberfläche läuft abgeschottet (contextIsolation, sandbox) und erreicht das Dateisystem nur über die
// wenigen Kanäle unten. Schreiben darf sie nur in Pfade, die der Mensch in einem Dialog gewählt hat.
'use strict';
const { app, BrowserWindow, Menu, dialog, ipcMain, shell, protocol, net, session, nativeTheme } = require('electron');
const path = require('node:path');
const fs = require('node:fs/promises');
const { mkdtempSync } = require('node:fs');
const os = require('node:os');
const { pathToFileURL } = require('node:url');

// Gleiche Angaben wie in src/core/brand.js und package.json. tests/brand.test.js prüft, dass sie übereinstimmen.
const NAME = 'ArchBluebook';
const EXT = 'archbluebook';

const DIST = path.join(__dirname, '..', 'dist');
const ORIGIN = 'app://bundle';
const MAX_FILE = 64 * 1024 * 1024;
const FILTERS = [{name: `${NAME}-Projekt`, extensions: [EXT, 'json']}];
const args = process.argv.slice(app.isPackaged ? 1 : 2);
const SMOKE = args.includes('--smoke');
const DEV_URL = devUrl();
const isMac = process.platform === 'darwin';

let win = null;
let dirty = false;           // die Oberfläche meldet ungespeicherte Änderungen
let closing = false;         // die Oberfläche hat das Schließen bestätigt
let quitAfterClose = false;  // Beenden wurde verlangt, wartet aber auf die Rückfrage im Fenster
let ready = false;           // die Oberfläche hat ihre Befehle angemeldet
let pendingFile = fileArg(args);
const pendingCmds = [];
const approved = new Set();  // Pfade, die in einem Dialog gewählt oder vom Betriebssystem übergeben wurden
const errors = [];

// Nur im Entwicklungsmodus und nur vom eigenen Rechner: Oberfläche vom Vite-Server statt aus dist/ laden
function devUrl() {
  if (app.isPackaged || !process.env.DEV_SERVER_URL) return '';
  try {
    const u = new URL(process.env.DEV_SERVER_URL);
    return u.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(u.hostname) ? u.origin : '';
  } catch { return ''; }
}
function fileArg(list) {
  return list.find(a => !a.startsWith('-') && new RegExp(`\\.(${EXT}|json)$`, 'i').test(a)) || null;
}

if (SMOKE) app.setPath('userData', mkdtempSync(path.join(os.tmpdir(), `${EXT}-smoke-`)));
else if (!app.requestSingleInstanceLock()) app.quit();

protocol.registerSchemesAsPrivileged([{scheme: 'app', privileges: {standard: true, secure: true, supportFetchAPI: true}}]);

// app://bundle/… liefert ausschließlich Dateien aus dist/
function serve(request) {
  const url = new URL(request.url);
  if (url.host !== 'bundle') return new Response('Not found', {status: 404});
  let rel;
  try { rel = decodeURIComponent(url.pathname); } catch { return new Response('Bad request', {status: 400}); }
  if (rel === '/') rel = '/index.html';
  const file = path.join(DIST, rel);
  if (!file.startsWith(DIST + path.sep)) return new Response('Forbidden', {status: 403});
  return net.fetch(pathToFileURL(file).toString());
}

function openExternal(url) {
  try {
    const u = new URL(url);
    if (u.protocol === 'https:' || u.protocol === 'http:') shell.openExternal(u.toString());
  } catch { /* keine gültige Adresse */ }
}
const ownPage = url => url.startsWith(ORIGIN + '/') || (!!DEV_URL && url.startsWith(DEV_URL + '/'));
const trusted = e => !!win && e.sender === win.webContents && !!e.senderFrame && ownPage(e.senderFrame.url);

function send(cmd, arg) {
  if (!win) { pendingCmds.push([cmd, arg]); createWindow(); return; }
  if (!ready) { pendingCmds.push([cmd, arg]); return; }
  win.webContents.send('menu', cmd, arg);
}

function createWindow() {
  ready = false; dirty = false; closing = false;
  win = new BrowserWindow({
    width: 1480, height: 940, minWidth: 940, minHeight: 600, show: false, title: NAME,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0C1117' : '#EEF1F5',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true, sandbox: true, nodeIntegration: false, webviewTag: false, spellcheck: false
    }
  });
  const wc = win.webContents;
  wc.setWindowOpenHandler(({url}) => { openExternal(url); return {action: 'deny'}; });
  wc.on('will-navigate', (e, url) => { if (!ownPage(url)) { e.preventDefault(); openExternal(url); } });
  wc.on('console-message', e => { if (e.level === 'error') errors.push(String(e.message)); });
  wc.on('did-fail-load', (_e, code, desc, url) => errors.push(`Laden fehlgeschlagen: ${desc} (${code}) ${url}`));
  wc.on('preload-error', (_e, _p, err) => errors.push(`Preload: ${err && err.message}`));
  wc.on('render-process-gone', (_e, d) => errors.push(`Oberfläche beendet: ${d.reason}`));
  win.once('ready-to-show', () => { if (!SMOKE) win.show(); });
  win.on('close', e => {
    if (closing || !dirty || wc.isCrashed()) return;
    e.preventDefault();
    if (win.isMinimized()) win.restore();
    win.focus();
    send('request-close');
  });
  win.on('closed', () => {
    win = null; ready = false; dirty = false; closing = false;
    if (quitAfterClose) app.quit();
  });
  win.loadURL(DEV_URL ? DEV_URL + '/' : ORIGIN + '/index.html');
}

/* ---------- Dateien ---------- */
async function readProject(file) {
  const st = await fs.stat(file);
  if (!st.isFile()) throw new Error('Das ist keine Datei.');
  if (st.size > MAX_FILE) throw new Error('Die Datei ist größer als 64 MB.');
  const text = await fs.readFile(file, 'utf8');
  approved.add(file);
  app.addRecentDocument(file);
  return {text, name: path.basename(file), path: file};
}
// Erst daneben schreiben, dann umbenennen: ein Absturz mitten im Schreiben lässt die alte Datei unversehrt.
async function writeSafe(file, data) {
  const tmp = `${file}.${process.pid}.tmp`;
  try { await fs.writeFile(tmp, data); await fs.rename(tmp, file); }
  catch { await fs.rm(tmp, {force: true}).catch(() => {}); await fs.writeFile(file, data); }
}
async function openPath(file) {
  if (!app.isReady()) { pendingFile = file; return; }
  if (!win) { pendingFile = file; createWindow(); return; }
  if (!ready) { pendingFile = file; return; }
  try {
    const data = await readProject(path.resolve(file));
    if (win.isMinimized()) win.restore();
    win.show(); win.focus();
    send('open-data', data);
  } catch (err) { dialog.showErrorBox('Die Datei ließ sich nicht öffnen', String((err && err.message) || err)); }
}

ipcMain.handle('file:open', async e => {
  if (!trusted(e)) return null;
  const r = await dialog.showOpenDialog(win, {title: 'Projekt öffnen', properties: ['openFile'], filters: FILTERS});
  if (r.canceled || !r.filePaths[0]) return null;
  return readProject(r.filePaths[0]);
});
ipcMain.handle('file:save', async (e, a) => {
  if (!trusted(e) || !a || typeof a.text !== 'string') return null;
  let file = typeof a.path === 'string' && approved.has(a.path) ? a.path : null;
  if (!file) {
    let name = path.basename(String(a.name || 'projekt'));
    if (!/\.[a-z0-9]+$/i.test(name)) name += '.' + EXT;
    const r = await dialog.showSaveDialog(win, {title: 'Projekt speichern', defaultPath: name, filters: FILTERS});
    if (r.canceled || !r.filePath) return null;
    file = r.filePath;
  }
  await writeSafe(file, a.text);
  approved.add(file);
  app.addRecentDocument(file);
  return {name: path.basename(file), path: file};
});
ipcMain.handle('file:export', async (e, a) => {
  if (!trusted(e) || !a || (typeof a.data !== 'string' && !(a.data instanceof Uint8Array))) return false;
  const filters = (Array.isArray(a.filters) ? a.filters : [])
    .filter(f => f && typeof f.name === 'string' && Array.isArray(f.extensions))
    .map(f => ({name: f.name, extensions: f.extensions.map(String)}));
  const r = await dialog.showSaveDialog(win, {title: 'Exportieren', defaultPath: path.basename(String(a.name || 'export')), filters});
  if (r.canceled || !r.filePath) return false;
  await writeSafe(r.filePath, typeof a.data === 'string' ? a.data : Buffer.from(a.data));
  return true;
});
ipcMain.on('app:state', (e, s) => {
  if (!trusted(e) || !s) return;
  dirty = !!s.dirty;
  if (typeof s.title === 'string') win.setTitle(s.title.slice(0, 200));
  if (isMac) win.setDocumentEdited(dirty);
});
ipcMain.on('app:ready', e => {
  if (!trusted(e)) return;
  ready = true;
  for (const [cmd, arg] of pendingCmds.splice(0)) win.webContents.send('menu', cmd, arg);
  if (pendingFile) { const f = pendingFile; pendingFile = null; openPath(f).then(() => { if (SMOKE) smoke(); }); }
  else if (SMOKE) smoke();
});
ipcMain.on('app:close-now', e => { if (trusted(e)) { closing = true; win.close(); } });
ipcMain.on('app:close-cancelled', e => { if (trusted(e)) quitAfterClose = false; });

/* ---------- Menü ---------- */
function buildMenu() {
  const item = (label, cmd, accelerator) => ({label, accelerator, click: () => send(cmd)});
  const sep = {type: 'separator'};
  const template = [
    ...(isMac ? [{label: NAME, submenu: [
      item(`Über ${NAME}`, 'about'), sep, {role: 'services', label: 'Dienste'}, sep,
      {role: 'hide', label: `${NAME} ausblenden`}, {role: 'hideOthers', label: 'Andere ausblenden'}, {role: 'unhide', label: 'Alle einblenden'}, sep,
      {role: 'quit', label: `${NAME} beenden`}]}] : []),
    {label: 'Datei', submenu: [
      item('Neues Projekt …', 'new', 'CmdOrCtrl+N'), item('Öffnen …', 'open', 'CmdOrCtrl+O'), item('Beispiel laden', 'sample'), sep,
      item('Speichern', 'save', 'CmdOrCtrl+S'), item('Speichern unter …', 'save-as', 'Shift+CmdOrCtrl+S'), sep,
      {label: 'Exportieren', submenu: [
        item('Ansicht als SVG', 'export-svg'), item('Ansicht als PNG', 'export-png'), sep,
        item('Firewall-Regeln als CSV', 'export-csv'), item('Dokumentation als Markdown', 'export-md'), item('Schnittstellen als Markdown', 'export-ifc'), item('ArchiMate-Austauschdatei', 'export-archimate')]},
      item('Drucken, PDF …', 'print', 'CmdOrCtrl+P'), sep,
      item('Projektangaben …', 'project'),
      ...(isMac ? [] : [sep, {role: 'quit', label: 'Beenden'}])]},
    {label: 'Bearbeiten', submenu: [
      item('Rückgängig', 'undo', 'CmdOrCtrl+Z'), item('Wiederholen', 'redo', isMac ? 'Shift+Cmd+Z' : 'Ctrl+Y'),
      ...(isMac ? [] : [{label: 'Wiederholen', accelerator: 'Ctrl+Shift+Z', visible: false, click: () => send('redo')}]), sep,
      {role: 'cut', label: 'Ausschneiden'}, {role: 'copy', label: 'Kopieren'}, {role: 'paste', label: 'Einfügen'}, {role: 'selectAll', label: 'Alles auswählen'}]},
    {label: 'Ansicht', submenu: [
      item('Canvas', 'view:canvas', 'CmdOrCtrl+1'), item('Schnittstellen', 'view:schnittstellen', 'CmdOrCtrl+2'), item('Deployment View', 'view:deployment', 'CmdOrCtrl+3'),
      item('Firewall-Freigaben', 'view:firewall', 'CmdOrCtrl+4'), item('Komponenten', 'view:komponenten', 'CmdOrCtrl+5'), item('3D-Ansicht', 'view:ansicht-3d', 'CmdOrCtrl+6'), sep,
      item('Zeichnung einpassen', 'fit', 'CmdOrCtrl+0'), item('Hell oder dunkel', 'theme'), sep,
      {role: 'togglefullscreen', label: 'Vollbild'},
      ...(app.isPackaged ? [] : [sep, {role: 'reload', label: 'Neu laden'}, {role: 'toggleDevTools', label: 'Entwicklerwerkzeuge'}])]},
    {role: 'windowMenu', label: 'Fenster'},
    ...(isMac ? [] : [{label: 'Hilfe', submenu: [item(`Über ${NAME}`, 'about')]}])
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/* ---------- Selbsttest: npm run smoke ---------- */
// Startet die App unsichtbar und beendet sich mit 0 (gut) oder 1. Geprüft werden: Oberfläche und Schriften geladen,
// Speichern über die Brücke, und die Rückfrage beim Schließen mit ungespeicherten Änderungen.
async function smoke() {
  const js = code => win.webContents.executeJavaScript(code);
  const wait = ms => new Promise(r => setTimeout(r, ms));
  try {
    await wait(1500);
    const info = await js(`({
      title: document.title, brand: document.querySelector('#brand').textContent,
      tabs: document.querySelectorAll('#tabs .tab').length, nodes: document.querySelectorAll('#cv [data-node]').length,
      bridge: typeof window.desktop, fonts: [...document.fonts].filter(f => f.status === 'loaded').length
    })`);
    const tmp = path.join(app.getPath('userData'), `smoke.${EXT}`);
    approved.add(tmp);
    const saved = await js(`window.desktop.saveFile({text: '{"smoke":true}', name: 'smoke', path: ${JSON.stringify(tmp)}})`);
    info.saved = !!saved && (await fs.readFile(tmp, 'utf8')) === '{"smoke":true}';
    const shot = args.find(a => a.startsWith('--shot='));
    if (shot) await fs.writeFile(shot.slice(7), (await win.webContents.capturePage()).toPNG());

    // Einen Baustein aus der Palette anlegen, dann schließen: Die Rückfrage muss kommen, „Verwerfen“ schließt das Fenster.
    await js(`(() => {
      const at = {bubbles: true, clientX: 5, clientY: 5};
      document.querySelector('#stencils [data-st]').dispatchEvent(new PointerEvent('pointerdown', at));
      window.dispatchEvent(new PointerEvent('pointerup', at));
    })()`);
    await wait(500);
    info.dirty = dirty;
    win.close();
    await wait(700);
    info.asked = !!win && await js(`!!document.querySelector('dialog[open]')`);
    if (info.asked) { await js(`[...document.querySelectorAll('dialog[open] button')].find(b => b.value === 'alt').click()`); await wait(700); }
    info.closed = !win;

    const ok = info.brand === NAME && info.tabs === 6 && info.nodes > 0 && info.bridge === 'object' && info.saved
      && info.dirty && info.asked && info.closed && errors.length === 0;
    console.log(JSON.stringify({ok, ...info, errors}));
    app.exit(ok ? 0 : 1);
  } catch (err) {
    console.error(err);
    app.exit(1);
  }
}

/* ---------- Start ---------- */
app.on('second-instance', (_e, argv) => {
  const f = fileArg(argv.slice(1));
  if (f) openPath(f);
  else if (win) { if (win.isMinimized()) win.restore(); win.focus(); }
  else createWindow();
});
app.on('open-file', (e, file) => { e.preventDefault(); openPath(file); });
app.on('before-quit', () => { quitAfterClose = true; });
app.on('window-all-closed', () => { if (!isMac && !SMOKE) app.quit(); });
app.on('activate', () => { if (!win) createWindow(); });
app.on('web-contents-created', (_e, contents) => { contents.on('will-attach-webview', e => e.preventDefault()); });

app.whenReady().then(() => {
  protocol.handle('app', serve);
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, done) => done(false));
  buildMenu();
  createWindow();
  if (SMOKE) setTimeout(() => { console.error(JSON.stringify({ok: false, errors: ['Zeitüberschreitung: die Oberfläche hat sich nicht gemeldet.', ...errors]})); app.exit(1); }, 30000);
});
