'use strict';
// Draws build/icon.png (512x512) with Electron itself: `npx electron scripts/make-icon.js`
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');

const html = `<!DOCTYPE html><html><body style="margin:0;background:transparent">
<div style="width:512px;height:512px;border-radius:112px;background:#ffd60a;display:grid;place-items:center;
 box-shadow:inset 0 -28px 0 rgba(0,0,0,.12)">
 <span style="font:300px/1 Impact,'Arial Narrow',sans-serif;color:#151412;letter-spacing:-6px;margin-top:-10px">RR</span>
</div></body></html>`;

app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 512, height: 512, show: false, transparent: true, frame: false, useContentSize: true });
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  await new Promise(r => setTimeout(r, 500));
  const img = await win.webContents.capturePage({ x: 0, y: 0, width: 512, height: 512 });
  const out = path.join(__dirname, '..', 'build', 'icon.png');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, img.resize({ width: 512, height: 512 }).toPNG());
  process.stdout.write('icon written: ' + out + '\n');
  app.exit(0);
});
