// Bridge between UI and main process. The UI gets exactly these functions, no Node and no ipcRenderer.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  platform: process.platform,
  /** File dialog. Returns {text, name, path} or null. */
  openFile: () => ipcRenderer.invoke('file:open'),
  /** Saves to path if that path was already chosen in a dialog, otherwise with a dialog. Returns {name, path} or null. */
  saveFile: a => ipcRenderer.invoke('file:save', {text: a.text, name: a.name, path: a.path, suggest: a.suggest}),
  /** Opens a file whose path an MCP tool names, after the user has agreed in the dialog. Returns {text, name, path} or null. */
  openPath: p => ipcRenderer.invoke('file:open-path', p),
  /** Export file with a dialog. data: text or Uint8Array. Returns true or false. */
  exportFile: a => ipcRenderer.invoke('file:export', {name: a.name, data: a.data, filters: a.filters}),
  /** Window title, marker for unsaved changes and language of the UI ('de' or 'en'), which menu and dialogs follow. */
  setState: s => ipcRenderer.send('app:state', {title: s.title, dirty: s.dirty, lang: s.lang}),
  /** Commands from the native menu: fn(command, argument). */
  onMenu: fn => { ipcRenderer.on('menu', (_e, cmd, arg) => fn(cmd, arg)); },
  /** MCP server: read and change its state. Returns {enabled, running, url, token, error}. */
  mcpInfo: () => ipcRenderer.invoke('mcp:info'),
  mcpSet: a => ipcRenderer.invoke('mcp:set', {enabled: a.enabled, renew: a.renew}),
  /** Messages from the MCP server: fn(id, message, headers). The reply {status, body} goes back with mcpReply. */
  onMcp: fn => { ipcRenderer.on('mcp:request', (_e, id, msg, headers) => fn(id, msg, headers)); },
  mcpReply: (id, r) => ipcRenderer.send('mcp:response', id, {status: r.status, body: r.body}),
  ready: () => ipcRenderer.send('app:ready'),
  closeNow: () => ipcRenderer.send('app:close-now'),
  cancelClose: () => ipcRenderer.send('app:close-cancelled')
});
