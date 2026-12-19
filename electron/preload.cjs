// Brücke zwischen Oberfläche und Hauptprozess. Die Oberfläche bekommt genau diese Funktionen, kein Node und kein ipcRenderer.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  platform: process.platform,
  /** Dateidialog. Liefert {text, name, path} oder null. */
  openFile: () => ipcRenderer.invoke('file:open'),
  /** Speichert nach path, falls dieser Pfad schon in einem Dialog gewählt wurde, sonst mit Dialog. Liefert {name, path} oder null. */
  saveFile: a => ipcRenderer.invoke('file:save', {text: a.text, name: a.name, path: a.path, suggest: a.suggest}),
  /** Öffnet eine Datei, deren Pfad ein MCP-Werkzeug nennt, nachdem der Mensch im Dialog zugestimmt hat. Liefert {text, name, path} oder null. */
  openPath: p => ipcRenderer.invoke('file:open-path', p),
  /** Exportdatei mit Dialog. data: Text oder Uint8Array. Liefert true oder false. */
  exportFile: a => ipcRenderer.invoke('file:export', {name: a.name, data: a.data, filters: a.filters}),
  /** Fenstertitel und Markierung für ungespeicherte Änderungen. */
  setState: s => ipcRenderer.send('app:state', {title: s.title, dirty: s.dirty}),
  /** Befehle aus dem nativen Menü: fn(befehl, argument). */
  onMenu: fn => { ipcRenderer.on('menu', (_e, cmd, arg) => fn(cmd, arg)); },
  /** MCP-Server: Stand lesen und ändern. Liefert {enabled, running, url, token, error}. */
  mcpInfo: () => ipcRenderer.invoke('mcp:info'),
  mcpSet: a => ipcRenderer.invoke('mcp:set', {enabled: a.enabled, renew: a.renew}),
  /** Nachrichten vom MCP-Server: fn(nummer, nachricht, kopfzeilen). Die Antwort {status, body} geht mit mcpReply zurück. */
  onMcp: fn => { ipcRenderer.on('mcp:request', (_e, id, msg, headers) => fn(id, msg, headers)); },
  mcpReply: (id, r) => ipcRenderer.send('mcp:response', id, {status: r.status, body: r.body}),
  ready: () => ipcRenderer.send('app:ready'),
  closeNow: () => ipcRenderer.send('app:close-now'),
  cancelClose: () => ipcRenderer.send('app:close-cancelled')
});
