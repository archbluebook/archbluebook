// Brücke zwischen Oberfläche und Hauptprozess. Die Oberfläche bekommt genau diese Funktionen, kein Node und kein ipcRenderer.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  platform: process.platform,
  /** Dateidialog. Liefert {text, name, path} oder null. */
  openFile: () => ipcRenderer.invoke('file:open'),
  /** Speichert nach path, falls dieser Pfad schon in einem Dialog gewählt wurde, sonst mit Dialog. Liefert {name, path} oder null. */
  saveFile: a => ipcRenderer.invoke('file:save', {text: a.text, name: a.name, path: a.path}),
  /** Exportdatei mit Dialog. data: Text oder Uint8Array. Liefert true oder false. */
  exportFile: a => ipcRenderer.invoke('file:export', {name: a.name, data: a.data, filters: a.filters}),
  /** Fenstertitel und Markierung für ungespeicherte Änderungen. */
  setState: s => ipcRenderer.send('app:state', {title: s.title, dirty: s.dirty}),
  /** Befehle aus dem nativen Menü: fn(befehl, argument). */
  onMenu: fn => { ipcRenderer.on('menu', (_e, cmd, arg) => fn(cmd, arg)); },
  ready: () => ipcRenderer.send('app:ready'),
  closeNow: () => ipcRenderer.send('app:close-now'),
  cancelClose: () => ipcRenderer.send('app:close-cancelled')
});
