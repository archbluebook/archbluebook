// File access. In the desktop app via the bridge from electron/preload.cjs, in the browser via the browser's file dialogs.
import { BRAND } from '../core/brand.js';
import { tr } from '../core/i18n.js';

const api = typeof window !== 'undefined' ? window.desktop || null : null;
export const desktop = api;
export const isDesktop = !!api;
export const isMac = api ? api.platform === 'darwin' : typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '');

const EXT = '.' + BRAND.ext;
const types = () => [{description: tr('app.projectFile', {name: BRAND.name}), accept: {'application/json': [EXT, '.json']}}];
const aborted = e => e && e.name === 'AbortError';

function download(name, data, mime) {
  const url = URL.createObjectURL(new Blob([data], {type: mime || 'application/octet-stream'}));
  const a = Object.assign(document.createElement('a'), {href: url, download: name});
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function pick() {
  return new Promise(res => {
    const i = Object.assign(document.createElement('input'), {type: 'file', accept: `${EXT},.json,application/json`});
    i.addEventListener('change', async () => { const f = i.files[0]; res(f ? {text: await f.text(), name: f.name} : null); });
    i.addEventListener('cancel', () => res(null));
    i.click();
  });
}

/** Opens a project file. Returns {text, name, path?, handle?} or null if canceled. */
export async function openFile() {
  if (api) return api.openFile();
  if (window.showOpenFilePicker) {
    try { const [h] = await window.showOpenFilePicker({types: types()}); const f = await h.getFile(); return {text: await f.text(), name: f.name, handle: h}; }
    catch (e) { if (aborted(e)) return null; throw e; }
  }
  return pick();
}

/** Saves the project file. Returns {name, path?, handle?} or null if canceled. */
export async function saveFile({text, name, path, handle, saveAs, suggest}) {
  if (api) return api.saveFile({text, name, path: saveAs ? null : path, suggest});
  if (window.showSaveFilePicker) {
    try {
      const h = (!saveAs && handle) || await window.showSaveFilePicker({suggestedName: name, types: types()});
      const w = await h.createWritable(); await w.write(text); await w.close();
      return {name: h.name, handle: h};
    } catch (e) { if (aborted(e)) return null; throw e; }
  }
  download(name, text, 'application/json');
  return {name};
}

/** Writes an export file. data: text or Uint8Array. */
export async function exportFile({name, data, mime, label, ext}) {
  if (api) return api.exportFile({name, data, filters: [{name: label, extensions: [ext]}]});
  download(name, data, mime);
  return true;
}
