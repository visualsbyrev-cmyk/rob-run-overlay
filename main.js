'use strict';
// Rob Run Overlay: a plain always-on-top window.
// It never opens, reads, injects into or changes the game process, its files or its network traffic.
// The only network calls: Kefir's public patch notes from Steam, and update checks against this app's GitHub releases.
const { app, BrowserWindow, globalShortcut, ipcMain, screen, shell, Notification, net, powerMonitor, Tray, Menu, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
const pkg = require('./package.json');

const SMOKE = process.argv.includes('--smoke');
// --hidden: started with Windows; wait in the tray (and show when ROB RUN starts)
const START_HIDDEN = process.argv.includes('--hidden');
const argVal = name => { const a = process.argv.find(x => x.startsWith(name + '=')); return a ? a.slice(name.length + 1) : null; };
// --smoke-dir=<folder> keeps parallel test runs from sharing one profile
if (SMOKE) app.setPath('userData', argVal('--smoke-dir') || path.join(app.getPath('temp'), 'rob-run-overlay-smoke'));

const APP_ID = (pkg.build && pkg.build.appId) || 'io.github.robrunoverlay';
if (process.platform === 'win32') app.setAppUserModelId(APP_ID); // needed for Windows notifications

// Hotkeys go through Windows' RegisterHotKey (Electron globalShortcut): no keyboard hooks.
// '' = not set. The newer actions start unset so they never steal a combo another app uses.
const DEFAULT_KEYS = {
  toggle: 'CommandOrControl+Shift+Space',
  timer: 'CommandOrControl+Shift+T',
  click: 'CommandOrControl+Shift+X',
  compact: 'CommandOrControl+Shift+C',
  grow: '',
  reactor: '',
  freezer: '',
  bench: '',
  next: '',
  tab: '',
  search: '',
  dash: ''
};
let KEYS = { ...DEFAULT_KEYS };
const registered = {};

const FULL_MIN = { w: 300, h: 200 };
const COMPACT_MIN = { w: 240, h: 100 };
const COMPACT_SIZE = { w: 340, h: 124 };

let win = null;
let clickThrough = false;
let cfg = {};
let saveTimer = null;

const cfgFile = () => path.join(app.getPath('userData'), 'overlay.json');
function readCfg() {
  try { return JSON.parse(fs.readFileSync(cfgFile(), 'utf8')) || {}; } catch { return {}; }
}
function writeCfg() {
  try { fs.writeFileSync(cfgFile(), JSON.stringify(cfg)); } catch { /* not fatal */ }
}
const clampOpacity = v => (Number.isFinite(v) ? Math.min(1, Math.max(0.35, v)) : 0.94);

function saveBoundsSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    if (!win || win.isDestroyed() || cfg.dash) return; // the dashboard's full-screen size is never saved as the overlay's
    if (cfg.compact) cfg.cbounds = win.getBounds(); else cfg.bounds = win.getBounds();
    writeCfg();
  }, 400);
}

function onScreen(b) {
  if (!b || ![b.x, b.y, b.width, b.height].every(Number.isFinite)) return false;
  const d = screen.getDisplayMatching(b).workArea;
  return b.x < d.x + d.width - 60 && b.x + b.width > d.x + 60 && b.y >= d.y - 10 && b.y < d.y + d.height - 40;
}
function fullDefault() {
  const wa = screen.getPrimaryDisplay().workArea;
  const width = 380, height = Math.min(680, wa.height - 48);
  return { x: wa.x + wa.width - width - 24, y: wa.y + 24, width, height };
}
function compactDefault() {
  const f = onScreen(cfg.bounds) ? cfg.bounds : fullDefault();
  return { x: f.x + f.width - COMPACT_SIZE.w, y: f.y, width: COMPACT_SIZE.w, height: COMPACT_SIZE.h };
}
const startBounds = () => cfg.compact
  ? (onScreen(cfg.cbounds) ? cfg.cbounds : compactDefault())
  : (onScreen(cfg.bounds) ? cfg.bounds : fullDefault());

const send = (ch, v) => { if (win && !win.isDestroyed()) win.webContents.send(ch, v); };

function setClickThrough(on) {
  if (!win) return;
  clickThrough = !!on;
  win.setIgnoreMouseEvents(clickThrough, { forward: true });
  eachPin(p => p.setIgnoreMouseEvents(clickThrough, { forward: true })); // pins follow the overlay
  send('overlay:state', { clickThrough });
}

function setLocked(on) {
  cfg.locked = !!on;
  writeCfg();
  if (win) { win.setMovable(!cfg.locked); win.setResizable(!cfg.locked); }
  eachPin(p => { p.setMovable(!cfg.locked); p.setResizable(!cfg.locked); });
  send('overlay:state', { locked: cfg.locked });
}

function setCompact(on) {
  on = !!on;
  if (!win || on === !!cfg.compact) { send('overlay:state', { compact: !!cfg.compact }); return; }
  if (on && cfg.dash) setDash(false); // compact and the dashboard don't mix
  if (on) {
    cfg.bounds = win.getBounds();
    cfg.compact = true;
    win.setMinimumSize(COMPACT_MIN.w, COMPACT_MIN.h);
    win.setBounds(onScreen(cfg.cbounds) ? cfg.cbounds : compactDefault());
  } else {
    cfg.cbounds = win.getBounds();
    cfg.compact = false;
    win.setMinimumSize(FULL_MIN.w, FULL_MIN.h);
    win.setBounds(onScreen(cfg.bounds) ? cfg.bounds : fullDefault());
  }
  writeCfg();
  send('overlay:state', { compact: cfg.compact });
}

function snap(corner) {
  if (!win || !/^(tl|tr|bl|br)$/.test(corner)) return;
  const b = win.getBounds();
  const wa = screen.getDisplayMatching(b).workArea;
  const m = 16;
  const x = corner[1] === 'l' ? wa.x + m : wa.x + wa.width - b.width - m;
  const y = corner[0] === 't' ? wa.y + m : wa.y + wa.height - b.height - m;
  win.setPosition(Math.round(x), Math.round(y));
  saveBoundsSoon();
}

function showOverlay() {
  if (!win) return;
  if (!win.isVisible()) win.showInactive(); // never steals focus from the game
  if (!cfg.dash) win.setAlwaysOnTop(true, 'screen-saver');
}

// ---- second-monitor dashboard: the overlay fills a whole screen and shows everything at once ----
// Not always on top while it's on, so a dashboard on the game's own screen can be Alt+Tabbed away.
function dashDisplay(next) {
  const ds = screen.getAllDisplays();
  const cur = win ? screen.getDisplayMatching(win.getBounds()) : screen.getPrimaryDisplay();
  if (next) { const i = ds.findIndex(d => d.id === cur.id); return ds[(i + 1) % ds.length]; }
  const saved = ds.find(d => d.id === cfg.dashDisplay);
  if (saved) return saved;
  const prim = screen.getPrimaryDisplay();
  return ds.find(d => d.id !== prim.id) || prim; // games usually run on the main screen
}
function setDash(on, display) {
  if (!win) return;
  on = !!on;
  if (on) {
    if (cfg.compact) setCompact(false);
    if (!cfg.dash) cfg.bounds = win.getBounds(); // where to go back to
    const d = display || dashDisplay(false);
    cfg.dash = true;
    cfg.dashDisplay = d.id;
    if (clickThrough) setClickThrough(false);
    win.setAlwaysOnTop(false);
    win.setOpacity(1);
    win.setBounds(d.workArea);
    if (!win.isVisible()) win.showInactive();
  } else if (cfg.dash) {
    cfg.dash = false;
    win.setAlwaysOnTop(true, 'screen-saver');
    win.setOpacity(clampOpacity(cfg.opacity));
    win.setBounds(onScreen(cfg.bounds) ? cfg.bounds : fullDefault());
  }
  writeCfg();
  send('overlay:state', { dash: !!cfg.dash, displays: screen.getAllDisplays().length });
}
ipcMain.on('overlay:dash', (_e, on) => setDash(on));
ipcMain.on('overlay:dashNext', () => { if (cfg.dash) setDash(true, dashDisplay(true)); });

function toggleVisible() {
  if (!win) return;
  if (win.isVisible()) win.hide(); else showOverlay();
}

function createWindow() {
  win = new BrowserWindow({
    ...startBounds(),
    minWidth: cfg.compact ? COMPACT_MIN.w : FULL_MIN.w,
    minHeight: cfg.compact ? COMPACT_MIN.h : FULL_MIN.h,
    frame: false,
    resizable: !cfg.locked,
    movable: !cfg.locked,
    alwaysOnTop: true,
    show: false,
    backgroundColor: '#3c3b39',
    title: 'Rob Run Overlay',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      autoplayPolicy: 'no-user-gesture-required',
      backgroundThrottling: false, // keeps pins and the stream widget ticking while the overlay is hidden
      devTools: !app.isPackaged
    }
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setOpacity(clampOpacity(cfg.opacity));
  win.loadFile(path.join(__dirname, 'src', 'index.html'));

  win.on('moved', saveBoundsSoon);
  win.on('resized', saveBoundsSoon);
  // closing the overlay closes its pins too (they come back next launch)
  win.on('closed', () => { win = null; quitting = true; eachPin(p => p.close()); });
  win.webContents.on('did-finish-load', () => { if (win) win.webContents.setZoomFactor(clampZoom(cfg.zoom)); });

  // The overlay never navigates or opens other windows; https links open in the browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url) || (wdg.server && url === widgetUrl())) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', e => e.preventDefault());

  // showInactive: appear on top without pulling focus out of the game.
  // Started with Windows: stay in the tray until ROB RUN starts (the game check shows it).
  if (!SMOKE && !START_HIDDEN) win.once('ready-to-show', () => win.showInactive());
}

// ---- hotkeys ----
const toRenderer = name => () => send('overlay:hotkey', name);
const ACTIONS = {
  toggle: toggleVisible,
  timer: toRenderer('timer'),
  click: () => setClickThrough(!clickThrough),
  compact: toRenderer('compact'),
  grow: toRenderer('grow'),
  reactor: toRenderer('reactor'),
  freezer: toRenderer('freezer'),
  bench: toRenderer('bench'),
  next: toRenderer('next'),
  tab: () => { showOverlay(); send('overlay:hotkey', 'tab'); },
  // search takes focus on purpose: you're about to type. Esc in the search box hands focus back.
  search: () => { if (!win) return; if (clickThrough) setClickThrough(false); showOverlay(); win.focus(); send('overlay:hotkey', 'search'); },
  dash: () => setDash(!cfg.dash)
};
function registerKeys() {
  globalShortcut.unregisterAll();
  for (const name of Object.keys(ACTIONS)) {
    if (!KEYS[name]) { registered[name] = null; continue; } // not set
    try { registered[name] = globalShortcut.register(KEYS[name], ACTIONS[name]); } catch { registered[name] = false; }
  }
}
const keyState = ok => ({ ok, keys: { ...KEYS }, registered: { ...registered } });
ipcMain.handle('overlay:setHotkey', (_e, name, accel) => {
  if (!ACTIONS[name] || typeof accel !== 'string' || accel.length > 60) return { ...keyState(false), error: 'That combo is not valid.' };
  const old = KEYS[name];
  if (!accel) { // clear
    try { if (old && globalShortcut.isRegistered(old)) globalShortcut.unregister(old); } catch { /* ignore */ }
    KEYS[name] = ''; registered[name] = null;
    cfg.keys = { ...KEYS }; writeCfg();
    return keyState(true);
  }
  if (Object.keys(KEYS).some(n => n !== name && KEYS[n] === accel)) return { ...keyState(false), error: 'Another overlay hotkey already uses that combo.' };
  try { if (old && globalShortcut.isRegistered(old)) globalShortcut.unregister(old); } catch { /* ignore */ }
  let ok = false;
  try { ok = globalShortcut.register(accel, ACTIONS[name]); } catch { ok = false; }
  if (ok) {
    KEYS[name] = accel;
    registered[name] = true;
    cfg.keys = { ...KEYS };
    writeCfg();
    return keyState(true);
  }
  if (old) { try { registered[name] = globalShortcut.register(old, ACTIONS[name]); } catch { registered[name] = false; } } else registered[name] = null;
  return { ...keyState(false), error: 'Windows or another app already uses that combo. Try another.' };
});
ipcMain.handle('overlay:resetHotkeys', () => {
  KEYS = { ...DEFAULT_KEYS };
  delete cfg.keys;
  writeCfg();
  registerKeys();
  return keyState(true);
});

// ---- notifications ----
ipcMain.on('overlay:notify', (_e, title, body) => {
  try {
    if (!Notification.isSupported()) return;
    new Notification({ title: String(title).slice(0, 80), body: String(body || '').slice(0, 200), silent: true }).show();
  } catch { /* notifications unavailable */ }
});

// ---- Kefir's patch notes (public Steam news feed for ROB RUN, app 4262460) ----
const STEAM_NEWS = 'https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=4262460&count=12&maxlength=900&format=json';
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'", nbsp: ' ' };
const cleanText = s => String(s || '')
  .replace(/\{STEAM_CLAN_IMAGE\}\S*/g, ' ')
  .replace(/<[^>]*>/g, ' ')
  .replace(/\[\/?[a-z0-9*]+(=[^\]]*)?\]/gi, ' ')
  .replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/g, (_m, k) => ENT[k])
  .replace(/\s+/g, ' ')
  .trim();
async function patchNotes(force) {
  const cached = cfg.notes;
  if (!force && cached && Date.now() - cached.fetchedAt < 30 * 60 * 1000) return cached;
  try {
    const res = await net.fetch(STEAM_NEWS);
    if (!res.ok) throw new Error('Steam answered ' + res.status);
    const j = await res.json();
    const items = ((j.appnews && j.appnews.newsitems) || [])
      .filter(n => n.feedname === 'steam_community_announcements' || n.feed_type === 1)
      .slice(0, 8)
      .map(n => ({
        title: cleanText(n.title).slice(0, 140),
        date: Number(n.date) * 1000,
        url: /^https:\/\//.test(n.url || '') ? n.url : '',
        text: cleanText(n.contents).slice(0, 900)
      }));
    cfg.notes = { items, fetchedAt: Date.now() };
    writeCfg();
    return cfg.notes;
  } catch (err) {
    return { items: cached ? cached.items : [], fetchedAt: cached ? cached.fetchedAt : 0, error: 'Could not reach Steam: ' + err.message };
  }
}
ipcMain.handle('overlay:patchNotes', (_e, force) => patchNotes(!!force));

// ---- updates from this app's GitHub releases ----
// electron-builder strips "build" from the packaged package.json, so the repo is named here too.
const UPDATE_REPO = { owner: 'visualsbyrev-cmyk', repo: 'rob-run-overlay' };
const pub = pkg.build && pkg.build.publish;
const UPD = pub && pub.provider === 'github' ? { owner: pub.owner, repo: pub.repo } : UPDATE_REPO;
const UPD_ON = !!(UPD && UPD.owner && UPD.repo && !/^YOUR_/i.test(UPD.owner));
const PORTABLE = !!process.env.PORTABLE_EXECUTABLE_DIR;
let upd = { status: UPD_ON ? 'idle' : 'not-configured', current: app.getVersion() };
let updater = null;
const setUpd = patch => { upd = { ...upd, ...patch }; send('overlay:update', upd); return upd; };
const newer = (a, b) => {
  const pa = String(a).split(/[.-]/).map(n => parseInt(n, 10) || 0), pb = String(b).split(/[.-]/).map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0); }
  return false;
};
async function checkUpdate() {
  if (!UPD_ON) return setUpd({ status: 'not-configured' });
  if (upd.status === 'ready') return upd;
  if (upd.status === 'available' && upd.auto && updater) return upd; // already downloading it
  try {
    const res = await net.fetch(`https://api.github.com/repos/${UPD.owner}/${UPD.repo}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'rob-run-overlay-updater' }
    });
    if (res.status === 404) return setUpd({ status: 'none' });
    if (!res.ok) throw new Error('GitHub answered ' + res.status);
    const j = await res.json();
    const latest = String(j.tag_name || '').replace(/^v/i, '');
    const current = (SMOKE && argVal('--smoke-version')) || app.getVersion(); // self-test: pretend to be an older version
    if (!latest || !newer(latest, current)) return setUpd({ status: 'none', latest });
    const url = /^https:\/\//.test(j.html_url || '') ? j.html_url : '';
    const auto = app.isPackaged && !PORTABLE && !SMOKE; // the installer can update itself; the portable .exe gets a link
    setUpd({ status: 'available', latest, url, auto });
    if (auto) {
      if (!updater) {
        updater = require('electron-updater').autoUpdater;
        updater.autoDownload = true;
        updater.autoInstallOnAppQuit = true; // installs quietly whenever the overlay closes
        updater.on('update-downloaded', () => {
          setUpd({ status: 'ready' });
          // one Windows notice, in case the overlay is hidden: never restarts by itself mid-game
          try {
            if (Notification.isSupported()) {
              new Notification({ title: `Rob Run Overlay ${upd.latest} is ready`, body: 'It installs the next time you close the overlay. Or press Restart in it to update now.', silent: true }).show();
            }
          } catch { /* notifications unavailable */ }
        });
        updater.on('error', err => setUpd({ status: 'error', error: String(err && err.message || err) }));
      }
      updater.checkForUpdates().catch(err => setUpd({ status: 'error', error: String(err && err.message || err) }));
    }
    return upd;
  } catch (err) {
    return setUpd({ status: 'error', error: String(err.message || err) });
  }
}
ipcMain.handle('overlay:checkUpdate', () => checkUpdate());
// Restart: install quietly (no setup wizard) and open the overlay again
ipcMain.on('overlay:installUpdate', () => { if (updater && upd.status === 'ready') updater.quitAndInstall(true, true); });

// Check at start, then every 3 hours (the overlay often stays open for days), and after the PC wakes up.
const UPDATE_EVERY = 3 * 60 * 60 * 1000;
let lastUpdCheck = 0;
function scheduleUpdates() {
  if (!UPD_ON || !app.isPackaged) return;
  const run = () => { lastUpdCheck = Date.now(); checkUpdate(); };
  setTimeout(run, 8000);
  setInterval(run, UPDATE_EVERY);
  powerMonitor.on('resume', () => { if (Date.now() - lastUpdCheck > 30 * 60 * 1000) setTimeout(run, 20000); });
}

// ---- text size ----
const clampZoom = v => (Number.isFinite(v) ? Math.min(1.4, Math.max(0.8, v)) : 1);
ipcMain.on('overlay:zoom', (_e, v) => {
  cfg.zoom = clampZoom(Number(v));
  writeCfg();
  if (win) win.webContents.setZoomFactor(cfg.zoom);
  eachPin(p => p.webContents.setZoomFactor(cfg.zoom));
});

// ---- optional game-log reader (off unless the player turns it on) ----
// Opens ROB RUN's own Player.log READ-ONLY and looks for three kinds of line. It never touches the game process.
const os = require('os');
// --log-file=<path> (self-test only) points the reader at a fake log
const LOG_FILE = (SMOKE && argVal('--log-file')) || path.join(os.homedir(), 'AppData', 'LocalLow', 'Kefir', 'ROB RUN', 'Player.log');
const LOG_RULES = [
  { re: /Init role: (citizen|criminal|police|cop)\b/i, type: 'city:enter' },
  { re: /Init role: (settler|hubber|clan_battle_member)\b/i, type: 'city:leave' },
  { re: /Use target: garden_bed\b/, type: 'grow:use', gap: 60 * 1000 }
];
const logW = { on: false, timer: null, pos: 0, partial: '', last: {}, lastEvent: null, size: 0, exists: false };
function logParse(text) {
  const lines = (logW.partial + text).split(/\r?\n/);
  logW.partial = lines.pop() || '';
  for (const line of lines) {
    for (const r of LOG_RULES) {
      if (!r.re.test(line)) continue;
      const now = Date.now();
      if (r.gap && logW.last[r.type] && now - logW.last[r.type] < r.gap) continue;
      logW.last[r.type] = now;
      logW.lastEvent = { type: r.type, at: now };
      send('overlay:log', logW.lastEvent);
    }
  }
}
function logPoll() {
  fs.stat(LOG_FILE, (err, st) => {
    if (!logW.on) return;
    if (err) { logW.exists = false; logW.size = 0; return; }
    logW.exists = true;
    if (st.size < logW.pos) { logW.pos = 0; logW.partial = ''; } // new game session started a fresh log
    logW.size = st.size;
    if (st.size === logW.pos) return;
    const len = Math.min(st.size - logW.pos, 4 * 1024 * 1024);
    fs.open(LOG_FILE, 'r', (oe, fd) => {
      if (oe) return;
      const buf = Buffer.alloc(len);
      fs.read(fd, buf, 0, len, logW.pos, (re, n) => {
        fs.close(fd, () => {});
        if (re || !logW.on) return;
        logW.pos += n;
        logParse(buf.toString('utf8', 0, n));
      });
    });
  });
}
function setLogWatch(on) {
  logW.on = !!on;
  clearInterval(logW.timer);
  logW.timer = null;
  if (logW.on) {
    try { const st = fs.statSync(LOG_FILE); logW.exists = true; logW.size = st.size; logW.pos = st.size; } // only lines written from now on
    catch { logW.exists = false; logW.size = 0; logW.pos = 0; }
    logW.partial = '';
    logW.timer = setInterval(logPoll, 1000);
  }
  return logStatus();
}
const logStatus = () => ({ on: logW.on, exists: logW.exists, size: logW.size, lastEvent: logW.lastEvent });
ipcMain.handle('overlay:logWatch', (_e, on) => setLogWatch(on));
ipcMain.handle('overlay:logStatus', () => logStatus());

// ---- stream widget for OBS (off unless the player turns it on) ----
// A tiny read-only web server on 127.0.0.1 only. It serves the widget page and the overlay's
// current timers (pushed from the overlay window); nothing can be changed through it.
const http = require('http');
const WIDGET_DIR = path.join(__dirname, 'src', 'widget');
const FONT_DIR = path.join(__dirname, 'src', 'fonts');
const WIDGET_FILES = { '/widget': ['widget.html', 'text/html; charset=utf-8'], '/widget.css': ['widget.css', 'text/css; charset=utf-8'], '/widget.js': ['widget.js', 'text/javascript; charset=utf-8'] };
const wdg = { server: null, port: 0, error: '', clients: new Set(), state: null };
const widgetUrl = () => (wdg.server ? `http://127.0.0.1:${wdg.port}/widget` : '');
const widgetStatus = () => ({ on: !!wdg.server, port: wdg.port || (cfg.widget && cfg.widget.port) || 47831, url: widgetUrl(), error: wdg.error, clients: wdg.clients.size });
function widgetHandler(req, res) {
  const host = String(req.headers.host || '');
  // refuse anything not addressed to this machine (blocks DNS-rebinding tricks)
  if (!new RegExp(`^(127\\.0\\.0\\.1|localhost):${wdg.port}$`).test(host) || req.method !== 'GET') { res.writeHead(403).end(); return; }
  const url = String(req.url || '/').split('?')[0];
  const head = type => ({ 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  if (url === '/' ) { res.writeHead(302, { Location: '/widget' }).end(); return; }
  if (url === '/events') {
    res.writeHead(200, { ...head('text/event-stream'), Connection: 'keep-alive' });
    res.write('retry: 2000\n\n');
    if (wdg.state) res.write(`data: ${JSON.stringify(wdg.state)}\n\n`);
    wdg.clients.add(res);
    req.on('close', () => wdg.clients.delete(res));
    return;
  }
  if (url === '/state') { res.writeHead(200, head('application/json')).end(JSON.stringify(wdg.state || {})); return; }
  const file = WIDGET_FILES[url];
  const font = /^\/fonts\/([a-z0-9-]+\.woff2)$/.exec(url);
  const target = file ? path.join(WIDGET_DIR, file[0]) : font ? path.join(FONT_DIR, font[1]) : null;
  if (!target) { res.writeHead(404).end(); return; }
  fs.readFile(target, (err, buf) => {
    if (err) { res.writeHead(404).end(); return; }
    res.writeHead(200, head(file ? file[1] : 'font/woff2')).end(buf);
  });
}
function widgetStop() {
  for (const c of wdg.clients) { try { c.end(); } catch { /* gone */ } }
  wdg.clients.clear();
  if (wdg.server) { try { wdg.server.close(); } catch { /* closed */ } }
  wdg.server = null;
}
function widgetStart(port) {
  return new Promise(resolve => {
    widgetStop();
    wdg.error = '';
    const p = Number.isInteger(port) && port >= 1024 && port <= 65535 ? port : 47831;
    const srv = http.createServer(widgetHandler);
    srv.once('error', err => { wdg.server = null; wdg.error = err.code === 'EADDRINUSE' ? `Port ${p} is busy. Pick another port.` : String(err.message); resolve(widgetStatus()); });
    srv.listen(p, '127.0.0.1', () => { wdg.server = srv; wdg.port = p; resolve(widgetStatus()); });
  });
}
ipcMain.handle('overlay:widget', async (_e, on, port) => {
  cfg.widget = { on: !!on, port: Number.isInteger(port) ? port : ((cfg.widget && cfg.widget.port) || 47831) };
  writeCfg();
  if (on) return widgetStart(cfg.widget.port);
  widgetStop();
  return widgetStatus();
});
ipcMain.handle('overlay:widgetStatus', () => widgetStatus());
// the overlay window sends its current timers about once a second; only plain strings and numbers go out
const cleanStr = (v, n = 80) => String(v == null ? '' : v).replace(/[\u0000-\u001f]/g, ' ').slice(0, n);
ipcMain.on('overlay:widgetState', (_e, s) => {
  if (!wdg.server || !s || typeof s !== 'object') return;
  const pick = o => (o && typeof o === 'object' ? o : {});
  const show = pick(pick(s.opts).show);
  wdg.state = {
    wipe: { a: cleanStr(pick(s.wipe).a), b: cleanStr(pick(s.wipe).b) },
    city: { text: cleanStr(pick(s.city).text, 12), cls: /^(warn|danger)$/.test(pick(s.city).cls) ? pick(s.city).cls : '', frac: Math.min(1, Math.max(0, Number(pick(s.city).frac) || 0)), on: !!pick(s.city).on },
    next: { label: cleanStr(pick(s.next).label, 40), text: cleanStr(pick(s.next).text, 12) },
    step: cleanStr(s.step, 120),
    opts: {
      show: { wipe: show.wipe !== false, city: show.city !== false, next: show.next !== false, step: show.step !== false },
      layout: pick(s.opts).layout === 'stack' ? 'stack' : 'row',
      scale: Math.min(2.5, Math.max(0.6, Number(pick(s.opts).scale) || 1))
    }
  };
  const msg = `data: ${JSON.stringify(wdg.state)}\n\n`;
  for (const c of wdg.clients) { try { c.write(msg); } catch { wdg.clients.delete(c); } }
});

// ---- pinned cards: small always-on-top windows showing one card each ----
// The overlay window decides what each pin shows and sends it here; pins only display it.
const pins = new Map(); // key -> BrowserWindow
const pinCards = new Map(); // key -> last card, for a pin that (re)loads
const PIN_KEY = /^[a-z]{2,12}(:[a-z0-9-]{1,40})?$/;
const PIN_SIZE = { timer: [270, 116], heist: [330, 400], advisor: [300, 140], 'advisor:plan': [330, 300], next: [300, 116] };
let quitting = false;
let pinSaveTimer = null;
const pinErrors = []; // self-test only
const pinList = () => [...pins.keys()];
const sendPins = () => send('overlay:pins', pinList());
function savePins() {
  if (quitting) return; // closing the app keeps the pins for next time
  cfg.pins = {};
  for (const [k, p] of pins) if (!p.isDestroyed()) cfg.pins[k] = { title: p.rrTitle, bounds: p.getBounds() };
  writeCfg();
}
const savePinsSoon = () => { clearTimeout(pinSaveTimer); pinSaveTimer = setTimeout(savePins, 400); };
function pinStart(key) {
  const kind = key.split(':')[0];
  const [w, h] = PIN_SIZE[key] || PIN_SIZE[kind] || [280, 120];
  const m = win ? win.getBounds() : fullDefault();
  const wa = screen.getDisplayMatching(m).workArea;
  const n = pins.size;
  // left of the overlay if there's room, else right of it; stacked down for each new pin
  let x = m.x - w - 12;
  if (x < wa.x) x = Math.min(m.x + m.width + 12, wa.x + wa.width - w);
  const y = Math.min(m.y + n * (h + 10), wa.y + wa.height - h);
  return { x: Math.round(x), y: Math.round(Math.max(wa.y, y)), width: w, height: h };
}
const cleanCard = c => {
  const o = c && typeof c === 'object' ? c : {};
  const str = (v, n) => (v == null ? '' : cleanStr(v, n));
  const num = v => (Number.isFinite(Number(v)) ? Number(v) : null);
  const secs = Array.isArray(o.sections) ? o.sections.slice(0, 6).map(s => ({
    cap: str(s && s.cap, 40),
    ordered: !!(s && s.ordered),
    items: Array.isArray(s && s.items) ? s.items.slice(0, 14).map(x => str(x, 220)) : []
  })) : [];
  return {
    title: str(o.title, 60), big: str(o.big, 60), sub: str(o.sub, 160), text: str(o.text, 300), idle: str(o.idle, 60),
    cls: /^(warn|danger|lime)$/.test(o.cls) ? o.cls : '',
    end: num(o.end), dur: num(o.dur),
    warnAt: Array.isArray(o.warnAt) ? o.warnAt.slice(0, 2).map(Number).filter(Number.isFinite) : [],
    sections: secs
  };
};
function openPin(key, title, bounds, startHidden) {
  key = String(key); title = cleanStr(title, 60);
  if (!PIN_KEY.test(key) || !win) return false;
  const have = pins.get(key);
  if (have && !have.isDestroyed()) { have.showInactive(); return true; }
  if (pins.size >= 12) return false;
  const p = new BrowserWindow({
    ...(onScreen(bounds) ? bounds : pinStart(key)),
    minWidth: 170, minHeight: 64,
    frame: false,
    resizable: !cfg.locked,
    movable: !cfg.locked,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    backgroundColor: '#141416',
    title: 'Rob Run pin',
    webPreferences: {
      preload: path.join(__dirname, 'pin-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      devTools: !app.isPackaged
    }
  });
  p.rrTitle = title;
  p.setAlwaysOnTop(true, 'screen-saver');
  p.setOpacity(clampOpacity(cfg.opacity));
  if (clickThrough) p.setIgnoreMouseEvents(true, { forward: true });
  p.loadFile(path.join(__dirname, 'src', 'pin', 'pin.html'), { query: { title, key } });
  p.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  p.webContents.on('will-navigate', e => e.preventDefault());
  p.webContents.on('did-finish-load', () => {
    if (p.isDestroyed()) return;
    p.webContents.setZoomFactor(clampZoom(cfg.zoom));
    if (pinCards.has(key)) p.webContents.send('pin:card', pinCards.get(key));
    sendPins(); // the overlay window then sends this pin a fresh card
  });
  if (SMOKE) {
    p.webContents.setAudioMuted(true);
    p.webContents.on('console-message', e => { if (e.level === 'error') pinErrors.push('pin: ' + e.message); });
    p.webContents.on('preload-error', (_e, _p, err) => pinErrors.push('pin preload: ' + (err && err.message)));
  }
  p.on('moved', savePinsSoon);
  p.on('resized', savePinsSoon);
  p.on('closed', () => { pins.delete(key); pinCards.delete(key); savePins(); sendPins(); });
  if (!SMOKE && !startHidden) p.once('ready-to-show', () => { if (!p.isDestroyed()) p.showInactive(); }); // never steals focus
  pins.set(key, p);
  savePins();
  sendPins();
  return true;
}
function closePin(key) {
  const p = pins.get(String(key));
  if (p && !p.isDestroyed()) p.close();
}
const eachPin = fn => { for (const p of pins.values()) if (!p.isDestroyed()) fn(p); };
const fromMain = e => !!win && e.sender === win.webContents;
ipcMain.on('overlay:pinOpen', (e, key, title) => { if (fromMain(e)) openPin(key, title); });
ipcMain.on('overlay:pinClose', (e, key) => { if (fromMain(e)) closePin(key); });
ipcMain.handle('overlay:pinList', () => pinList());
ipcMain.on('overlay:pinData', (e, key, card) => {
  if (!fromMain(e)) return;
  const p = pins.get(String(key));
  if (!p || p.isDestroyed()) return;
  const c = cleanCard(card);
  pinCards.set(String(key), c);
  p.webContents.send('pin:card', c);
});
// a pin's own ✕ button
ipcMain.on('pin:close', e => { const p = BrowserWindow.fromWebContents(e.sender); if (p && [...pins.values()].includes(p)) p.close(); });

// ---- start with Windows (installed or portable build only) ----
// Starts with --hidden: the overlay waits in the tray, and the game check shows it when ROB RUN starts.
const loginPath = () => (PORTABLE && process.env.PORTABLE_EXECUTABLE_FILE) || process.execPath;
const startupAvailable = () => app.isPackaged && !SMOKE;
function startupOn() {
  if (!startupAvailable()) return false;
  try { return !!app.getLoginItemSettings({ path: loginPath(), args: ['--hidden'] }).openAtLogin; } catch { return false; }
}
function setStartup(on) {
  if (!startupAvailable()) return { startup: false, startupAvailable: false };
  try { app.setLoginItemSettings({ openAtLogin: !!on, path: loginPath(), args: ['--hidden'] }); } catch { /* blocked by policy */ }
  const st = { startup: startupOn(), startupAvailable: true };
  send('overlay:state', st);
  return st;
}
ipcMain.handle('overlay:setStartup', (_e, on) => setStartup(on));

// ---- show when ROB RUN starts, hide when it closes ----
// Only looks at the list of running program names (like Task Manager or Discord's game detection).
// It never opens, reads or touches the game process. Exact name, so this app's own process never matches.
const GAME_EXE = 'ROB RUN.exe';
const GAME_EVERY = 10000; // each check takes Windows about half a second, so not too often
let gameUp = null; // null until the first check
let gameTimer = null;
function gameRunning() {
  return new Promise(resolve => {
    execFile('tasklist', ['/FI', `IMAGENAME eq ${GAME_EXE}`, '/NH', '/FO', 'CSV'], { windowsHide: true, timeout: 8000 }, (err, out) => {
      if (err) return resolve(null);
      resolve(String(out).toLowerCase().includes(`"${GAME_EXE.toLowerCase()}"`));
    });
  });
}
const gameWatchOn = () => cfg.gameWatch !== false; // on unless turned off
function showAll() { showOverlay(); eachPin(p => { if (!p.isVisible()) p.showInactive(); }); }
function hideAll() { if (win && !cfg.dash) win.hide(); eachPin(p => p.hide()); }
async function checkGame() {
  const up = await gameRunning();
  if (up === null || !win) return;
  const was = gameUp;
  gameUp = up;
  if (was !== up) send('overlay:state', { game: up });
  if (!gameWatchOn()) return;
  if (was === null) { if (up && START_HIDDEN) showAll(); return; } // first check: started with Windows during a game
  if (was !== up) { if (up) showAll(); else hideAll(); }
}
function setGameWatch(on) {
  cfg.gameWatch = !!on;
  writeCfg();
  send('overlay:state', { gameWatch: !!on });
  return { gameWatch: !!on, game: gameUp };
}
ipcMain.handle('overlay:setGameWatch', (_e, on) => setGameWatch(on));
function startGameWatch() {
  if (SMOKE || process.platform !== 'win32') return;
  checkGame();
  gameTimer = setInterval(checkGame, GAME_EVERY);
}

// ---- tray icon: left click shows or hides, right click for the menu ----
let tray = null;
function trayImage() {
  const src = nativeImage.createFromPath(path.join(__dirname, 'src', 'img', 'icon.png'));
  if (src.isEmpty()) return src;
  const img = nativeImage.createEmpty();
  for (const [px, scale] of [[16, 1], [20, 1.25], [24, 1.5], [32, 2]]) {
    img.addRepresentation({ scaleFactor: scale, width: px, height: px, dataURL: src.resize({ width: px, height: px, quality: 'best' }).toDataURL() });
  }
  return img;
}
const prettyKey = k => String(k || '').replace('CommandOrControl', 'Ctrl');
function trayMenu() {
  const shown = !!win && win.isVisible();
  const items = [
    { label: shown ? 'Hide overlay' : 'Show overlay', sublabel: prettyKey(KEYS.toggle), click: () => { if (win && win.isVisible()) win.hide(); else showOverlay(); } },
    { label: 'Compact mode', type: 'checkbox', checked: !!cfg.compact, click: () => { if (!shown) showOverlay(); setCompact(!cfg.compact); } },
    { label: 'Dashboard on a second screen', type: 'checkbox', checked: !!cfg.dash, click: () => setDash(!cfg.dash) },
    { label: 'Click-through', type: 'checkbox', checked: clickThrough, click: () => setClickThrough(!clickThrough) },
    { type: 'separator' },
    { label: 'Show when ROB RUN starts', type: 'checkbox', checked: gameWatchOn(), click: () => setGameWatch(!gameWatchOn()) },
    { label: 'Start with Windows', type: 'checkbox', checked: startupOn(), enabled: startupAvailable(), click: () => setStartup(!startupOn()) },
    { type: 'separator' },
    { label: 'Check for updates', click: () => { showOverlay(); checkUpdate(); } },
    { label: 'Quit Rob Run Overlay', click: () => app.quit() }
  ];
  return Menu.buildFromTemplate(items);
}
function createTray() {
  if (SMOKE || tray) return;
  try {
    tray = new Tray(trayImage());
    tray.setToolTip('Rob Run Overlay');
    tray.on('click', () => { if (!win) return; if (win.isVisible()) win.hide(); else showOverlay(); });
    tray.on('right-click', () => tray.popUpContextMenu(trayMenu())); // built fresh, so ticks are current
  } catch { tray = null; /* no tray area */ }
}

// ---- window controls ----
ipcMain.on('overlay:blur', () => { if (win && win.isFocused()) win.blur(); });
ipcMain.on('overlay:hide', () => { if (win) win.hide(); });
ipcMain.on('overlay:show', showOverlay);
ipcMain.on('overlay:quit', () => app.quit());
ipcMain.on('overlay:opacity', (_e, v) => {
  const o = clampOpacity(Number(v));
  cfg.opacity = o;
  if (win && !cfg.dash) win.setOpacity(o); // the dashboard stays fully opaque
  eachPin(p => p.setOpacity(o));
  writeCfg();
});
ipcMain.on('overlay:clickthrough', (_e, on) => setClickThrough(on));
ipcMain.on('overlay:locked', (_e, on) => setLocked(on));
ipcMain.on('overlay:compact', (_e, on) => setCompact(on));
ipcMain.on('overlay:snap', (_e, corner) => snap(String(corner)));
ipcMain.handle('overlay:info', () => ({
  keys: { ...KEYS },
  registered: { ...registered },
  opacity: clampOpacity(cfg.opacity),
  clickThrough,
  locked: !!cfg.locked,
  compact: !!cfg.compact,
  dash: !!cfg.dash,
  displays: screen.getAllDisplays().length,
  startup: startupOn(),
  startupAvailable: startupAvailable(),
  gameWatch: gameWatchOn(),
  game: gameUp,
  zoom: clampZoom(cfg.zoom),
  version: app.getVersion(),
  welcome: !SMOKE || process.argv.includes('--shot-welcome'), // self-tests skip the first-run welcome
  portable: PORTABLE,
  updates: UPD_ON
}));

// --smoke: load the overlay hidden, check it rendered with no errors, print a report and exit.
function smoke() {
  const errors = [];
  const wc = win.webContents;
  wc.setBackgroundThrottling(false);
  wc.setAudioMuted(true); // tests must never make a sound
  // the Windows voice ignores the mute, so silence speech and the beep/voice prefs before anything runs
  wc.on('dom-ready', () => {
    wc.executeJavaScript(`(() => {
      if (window.speechSynthesis) { window.speechSynthesis.speak = () => {}; }
      if (window.RR && RR.prefs) { RR.prefs.sound = false; RR.prefs.voice = false; }
    })(); void 0`).catch(() => {});
  });
  wc.on('console-message', e => {
    if (e.level === 'error') errors.push(String(e.message));
  });
  wc.on('preload-error', (_e, _p, err) => errors.push('preload: ' + (err && err.message)));
  wc.once('did-finish-load', () => {
    setTimeout(async () => {
      let page = null;
      try {
        page = await wc.executeJavaScript('window.__rr && window.__rr.report ? window.__rr.report() : null');
      } catch (err) { errors.push('exec: ' + err.message); }
      // --shot=<file.png>: also save a picture of the hidden window, in a sample state.
      const shot = argVal('--shot');
      if (shot && page) {
        try {
          // A hidden window doesn't repaint, so captures go stale. Show it far off-screen,
          // without focus or a taskbar button, so it paints but nobody sees it.
          win.setSkipTaskbar(true);
          win.setPosition(-32000, -32000);
          // --shot-dash: a picture of the dashboard layout at 1600×900, still off-screen
          if (process.argv.includes('--shot-dash')) {
            win.setBounds({ x: -32000, y: -32000, width: 1600, height: 900 });
            send('overlay:state', { dash: true, displays: 2 });
          }
          win.showInactive();
          await wc.executeJavaScript(`(() => {
            const d = new Date(Date.now() - 26 * 36e5), p = n => String(n).padStart(2, '0');
            const el = document.querySelector('#opened');
            el.value = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
            el.dispatchEvent(new Event('change', { bubbles: true }));
            ['a1','a2','a3','b1','b2','b3','b4','b5','b6','b7','c1','c2','c3','c4','c5','c8','d1','d2'].forEach(id => {
              const c = document.querySelector('input[data-id="' + id + '"]');
              if (c && !c.checked) c.click();
            });
            const ts = document.querySelector('#tstart'); if (ts) ts.click();
          })()`);
          const tab = argVal('--shot-tab');
          if (tab) await wc.executeJavaScript(`window.RR && RR.tabs.show(${JSON.stringify(tab)})`);
          const js = argVal('--shot-js'); // optional extra setup script for a screenshot
          // runs as a user gesture, so it can open a dropdown (showPicker) for a picture
          if (js) { try { await wc.executeJavaScript(js + '\n;void 0', true); } catch (err) { errors.push('shot-js: ' + err.message); } }
          await new Promise(r => setTimeout(r, 1200));
          const at = argVal('--shot-at');
          if (at) await wc.executeJavaScript(`(() => { const el = document.getElementById(${JSON.stringify(at)}); if (el) document.getElementById('main').scrollTop = el.offsetTop - 8; })()`);
          await new Promise(r => setTimeout(r, 300));
          wc.invalidate();
          await new Promise(r => setTimeout(r, 300));
          const img = await wc.capturePage();
          fs.writeFileSync(shot, img.toPNG());
          page.after = await wc.executeJavaScript('window.__rr.report()');
          // --shot-pin=<file.png>: also a picture of the first pinned card (open one in --shot-js)
          const pinShot = argVal('--shot-pin');
          if (pinShot) {
            const p = [...pins.values()][0];
            if (!p) errors.push('shot-pin: no pin is open');
            else {
              p.setSkipTaskbar(true);
              p.setPosition(-31000, -32000);
              p.showInactive();
              await new Promise(r => setTimeout(r, 1000));
              p.webContents.invalidate();
              await new Promise(r => setTimeout(r, 300));
              fs.writeFileSync(pinShot, (await p.webContents.capturePage()).toPNG());
              page.pins = { open: pinList(), card: pinCards.get(pinList()[0]) || null };
            }
          }
        } catch (err) { errors.push('shot: ' + err.message); }
      }
      // --smoke-update: ask GitHub for the latest release (never downloads during a self-test)
      if (page && process.argv.includes('--smoke-update')) page.update = await checkUpdate();
      if (page) { const ti = trayImage(); page.trayIcon = { empty: ti.isEmpty(), scales: ti.getScaleFactors(), size: ti.getSize() }; }
      errors.push(...pinErrors);
      const out = { ok: !!page && errors.length === 0, page, errors, hotkeys: registered };
      process.stdout.write('SMOKE ' + JSON.stringify(out) + '\n');
      // --smoke-hold=<ms>: stay alive a while (e.g. to test the stream widget from outside)
      const hold = Math.min(120000, Math.max(0, Number(argVal('--smoke-hold')) || 0));
      setTimeout(() => app.exit(out.ok ? 0 : 1), hold);
    }, 1500);
  });
}

app.on('before-quit', () => { quitting = true; });
app.on('will-quit', () => { globalShortcut.unregisterAll(); widgetStop(); clearInterval(gameTimer); if (tray) { tray.destroy(); tray = null; } });
app.on('window-all-closed', () => app.quit());

// "Rob Run Overlay.exe --quit" closes a running copy cleanly (pins and settings are kept), e.g. before swapping builds
const QUIT_REQUEST = process.argv.includes('--quit');
if (!SMOKE && (!app.requestSingleInstanceLock() || QUIT_REQUEST)) {
  // the running copy has been told (second-instance); this one has nothing to close, so leave at once.
  // app.quit() here, before the app is ready, can be ignored and leave a stuck process holding the lock.
  app.exit(0);
} else {
  app.on('second-instance', (_e, argv) => {
    if (Array.isArray(argv) && argv.includes('--quit')) { app.quit(); return; }
    if (!win) return;
    if (clickThrough) setClickThrough(false);
    showOverlay();
  });
  app.whenReady().then(() => {
    cfg = readCfg();
    if (cfg.keys && typeof cfg.keys === 'object') {
      for (const n of Object.keys(DEFAULT_KEYS)) if (typeof cfg.keys[n] === 'string') KEYS[n] = cfg.keys[n];
    }
    const dashWasOn = !!cfg.dash;
    cfg.dash = false; // open as the normal overlay first, then go back to the dashboard
    createWindow();
    registerKeys();
    if (dashWasOn && !SMOKE) setDash(true);
    createTray();
    startGameWatch();
    // a screen unplugged under the dashboard: move it to one that's still there
    screen.on('display-removed', () => { if (cfg.dash) setDash(true, dashDisplay(false)); });
    screen.on('display-added', () => send('overlay:state', { displays: screen.getAllDisplays().length }));
    if (!SMOKE && cfg.widget && cfg.widget.on) widgetStart(cfg.widget.port);
    if (!SMOKE && cfg.pins && typeof cfg.pins === 'object') { // reopen last session's pins where they were
      const saved = { ...cfg.pins };
      for (const k of Object.keys(saved)) openPin(k, saved[k] && saved[k].title, saved[k] && saved[k].bounds, START_HIDDEN);
    }
    if (SMOKE) smoke();
    else scheduleUpdates();
  });
}
