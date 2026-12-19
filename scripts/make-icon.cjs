// Erzeugt build/icon.png (1024 x 1024) aus dem Logo in public/logo.svg. electron-builder leitet daraus
// die Symbole für macOS, Windows und Linux ab. Aufruf: npm run icon
'use strict';
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const logo = fs.readFileSync(path.join(root, 'public', 'logo.svg'), 'utf8')
  .replace('stroke="#2F5BEA"', 'stroke="#FFFFFF"');
const html = `<!doctype html><html><body style="margin:0;background:transparent">
<div style="width:1024px;height:1024px;display:grid;place-items:center">
  <div style="width:824px;height:824px;border-radius:185px;background:linear-gradient(160deg,#3D6BFF,#1E3FB8);display:grid;place-items:center">
    <div style="width:520px;height:520px">${logo.replace('<svg ', '<svg width="520" height="520" ')}</div>
  </div>
</div></body></html>`;

app.disableHardwareAcceleration();
app.whenReady().then(async () => {
  const win = new BrowserWindow({width: 1024, height: 1024, show: false, frame: false, transparent: true, useContentSize: true, webPreferences: {offscreen: true, sandbox: true}});
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  await new Promise(r => setTimeout(r, 400));
  const img = (await win.webContents.capturePage()).resize({width: 1024, height: 1024, quality: 'best'});
  fs.mkdirSync(path.join(root, 'build'), {recursive: true});
  fs.writeFileSync(path.join(root, 'build', 'icon.png'), img.toPNG());
  console.log(`build/icon.png geschrieben (${img.getSize().width} x ${img.getSize().height})`);
  app.quit();
});
