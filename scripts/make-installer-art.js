'use strict';
// Draws the installer's sidebar picture (build/installerSidebar.bmp, 164x314, shown on the installer's
// welcome and finish pages) with Electron itself, in the overlay's look:
//   npx electron scripts/make-installer-art.js
// Also writes build/installerSidebar.png so you can look at it. Nothing is shown on screen.
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { pathToFileURL } = require('url');

app.commandLine.appendSwitch('force-device-scale-factor', '1'); // exact pixels, whatever the screen scaling
app.disableHardwareAcceleration();

const ROOT = path.join(__dirname, '..');
const W = 164, H = 314;
const font = f => pathToFileURL(path.join(ROOT, 'src', 'fonts', f)).href;
const icon = pathToFileURL(path.join(ROOT, 'build', 'icon.png')).href;

const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{font-family:BC;font-style:italic;font-weight:800;src:url(${font('barlow-condensed-latin-800-italic.woff2')})}
@font-face{font-family:BC;font-style:normal;font-weight:600;src:url(${font('barlow-condensed-latin-600-normal.woff2')})}
@font-face{font-family:B;font-weight:500;src:url(${font('barlow-latin-500-normal.woff2')})}
html,body{margin:0;width:${W}px;height:${H}px;overflow:hidden}
body{position:relative;background:linear-gradient(180deg,#242426 0%,#161618 55%,#111113 100%);color:#f4f2ee}
.stripe{position:absolute;left:0;top:0;bottom:0;width:6px;background:#c8f03d}
.grid{position:absolute;inset:0;background:repeating-linear-gradient(135deg,rgba(255,255,255,.035) 0 2px,transparent 2px 14px)}
.ic{position:absolute;left:22px;top:26px;width:62px;height:62px;border-radius:14px;box-shadow:0 4px 0 rgba(0,0,0,.35)}
.t1{position:absolute;left:20px;top:104px;font:800 italic 40px/1 BC;letter-spacing:.01em;text-transform:uppercase}
.t2{position:absolute;left:20px;top:142px;font:800 italic 34px/1 BC;color:#c8f03d;text-transform:uppercase}
.lab{position:absolute;left:18px;top:190px;padding:5px 8px 4px;background:#eeeae1;color:#1d1c1a;transform:rotate(-2deg);
  font:800 italic 13px/1 BC;text-transform:uppercase;letter-spacing:.02em;box-shadow:0 2px 0 rgba(0,0,0,.3)}
.lab::after{content:"";position:absolute;left:8px;right:8px;bottom:-4px;height:3px;background:#e5392f;border-radius:2px}
.feat{position:absolute;left:20px;top:226px;font:600 12px/1.5 BC;letter-spacing:.07em;text-transform:uppercase;color:#bdb8ae}
.foot{position:absolute;left:20px;right:12px;bottom:12px;font:500 10px/1.35 B;color:#8f8a82}
</style></head><body>
<div class="grid"></div><div class="stripe"></div>
<img class="ic" src="${icon}" alt="">
<div class="t1">Rob Run</div>
<div class="t2">Overlay</div>
<div class="lab">Wipe companion</div>
<div class="feat">Checklist · Timers<br>Calculators · Guide</div>
<div class="foot">Unofficial fan tool.<br>Not made by Kefir.</div>
</body></html>`;

// 24-bit bottom-up BMP, which is what the Windows installer needs
function toBmp(bgra, w, h) {
  const row = Math.ceil((w * 3) / 4) * 4, size = 54 + row * h;
  const b = Buffer.alloc(size);
  b.write('BM', 0); b.writeUInt32LE(size, 2); b.writeUInt32LE(54, 10);
  b.writeUInt32LE(40, 14); b.writeInt32LE(w, 18); b.writeInt32LE(h, 22);
  b.writeUInt16LE(1, 26); b.writeUInt16LE(24, 28); b.writeUInt32LE(row * h, 34);
  b.writeInt32LE(2835, 38); b.writeInt32LE(2835, 42);
  for (let y = 0; y < h; y++) {
    const src = y * w * 4, dst = 54 + (h - 1 - y) * row;
    for (let x = 0; x < w; x++) {
      b[dst + x * 3] = bgra[src + x * 4];
      b[dst + x * 3 + 1] = bgra[src + x * 4 + 1];
      b[dst + x * 3 + 2] = bgra[src + x * 4 + 2];
    }
  }
  return b;
}

app.whenReady().then(async () => {
  const tmp = path.join(os.tmpdir(), 'rro-installer-art.html');
  fs.writeFileSync(tmp, html);
  const win = new BrowserWindow({ width: W, height: H, useContentSize: true, show: false, frame: false, paintWhenInitiallyHidden: true });
  await win.loadFile(tmp);
  await win.webContents.executeJavaScript('document.fonts.ready.then(() => true)');
  await new Promise(r => setTimeout(r, 600));
  let img = await win.webContents.capturePage({ x: 0, y: 0, width: W, height: H });
  const s = img.getSize();
  if (s.width !== W || s.height !== H) img = img.resize({ width: W, height: H, quality: 'best' });
  const out = path.join(ROOT, 'build');
  fs.writeFileSync(path.join(out, 'installerSidebar.bmp'), toBmp(img.toBitmap(), W, H));
  fs.writeFileSync(path.join(out, 'installerSidebar.png'), img.toPNG());
  try { fs.unlinkSync(tmp); } catch { /* fine */ }
  process.stdout.write(`installer art written: ${W}x${H} (captured ${s.width}x${s.height})\n`);
  app.exit(0);
});
