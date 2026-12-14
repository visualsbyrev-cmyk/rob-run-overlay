'use strict';
// Wipe tab, header, compact strip, settings and window controls. Loads last and boots every module.
(() => {
  const { $, $$ } = RR;
  const api = RR.api;
  const P = window.RR_PHASES || [];
  const ALL = P.flatMap(p => p.items.map(i => i.id));
  const pad = RR.pad;

  // ---- wipe state (keys kept from 0.1/0.2 so saved ticks carry over) ----
  const S = Object.assign({ done: {}, opened: '', hide: false }, RR.store.get('wipe-v1', {}));
  if (!S.done || typeof S.done !== 'object') S.done = {};
  const U = Object.assign({ all: false }, RR.store.get('overlay-v1', {}));
  const save = () => RR.store.set('wipe-v1', S);
  const saveU = () => RR.store.set('overlay-v1', U);

  $('#list').innerHTML = P.map(p => `<details class="ph" id="p-${p.id}" data-p="${p.id}"><summary><span class="lab"><span class="pn">${p.name}</span></span><span class="nw" hidden>Now</span><span class="pw">${p.w}</span><span class="pc" id="pc-${p.id}"></span></summary>${p.keep ? `<p class="keep"><span class="mk">Don't sell</span>${p.keep}</p>` : ''}<ul>${p.items.map(i => `<li id="i-${i.id}"><label><input type="checkbox" data-id="${i.id}"><span class="tx"><b>${i.t}</b>${i.g ? `<em>${i.g}</em>` : ''}${i.d ? `<span class="d">${i.d}</span>` : ''}</span>${i.c ? `<span class="c">${i.c}</span>` : ''}</label></li>`).join('')}</ul></details>`).join('');

  // shared with the other tabs (e.g. last-day harvest advice)
  RR.wipe = {
    opened: () => S.opened || '',
    end: () => { const t = S.opened ? new Date(S.opened).getTime() : NaN; return Number.isNaN(t) ? null : t + 7 * 864e5; }
  };

  const hrs = () => {
    if (!S.opened) return null;
    const t = new Date(S.opened).getTime(); // "YYYY-MM-DDTHH:mm" is local time
    return Number.isNaN(t) ? null : (Date.now() - t) / 36e5;
  };
  const phaseNow = h => h === null ? null : h < 0 ? 'pre' : h < 1 ? 'hotel' : h < 6 ? 't1' : h < 36 ? 'eng' : h < 84 ? 't2' : h < 144 ? 't3' : 'end';
  let shownPhase;

  function openPhases() {
    let target = phaseNow(hrs());
    if (!target) target = (P.find(p => p.items.some(i => !S.done[i.id])) || P[0] || {}).id;
    $$('.ph').forEach(d => { d.open = U.all || d.dataset.p === target; });
  }
  function nextItem() {
    const now = phaseNow(hrs());
    const order = now ? [P.find(p => p.id === now), ...P] : P;
    for (const p of order) { if (!p) continue; const i = p.items.find(x => !S.done[x.id]); if (i) return i; }
    return null;
  }
  function nextStep() { const i = nextItem(); return i ? i.t : 'Every step done'; }
  // hotkey: tick the next step from the current phase
  function tickNext() {
    const i = nextItem();
    if (!i) return;
    S.done[i.id] = 1; save(); sync();
    if (!RR.say('step')) RR.beep(1);
  }

  const W = { w: 'Set the server time', r: '', mw: 'Set server time', mr: '', sub: '', short: '–' };
  function clock() {
    const h = hrs();
    let w = 'Set the server time', r = '', mw = 'Set server time', mr = '', sub = 'The wipe hits 7 days after the server opens.', short = 'No time set';
    if (h !== null) {
      const end = new Date(new Date(S.opened).getTime() + 7 * 864e5);
      const fmt = end.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      if (h < 0) {
        const m = Math.ceil(-h * 60);
        w = mw = 'Opens in'; r = mr = `${Math.floor(m / 60)}h ${m % 60}m`; short = 'Opens ' + r;
      } else if (h >= 168) {
        w = 'Server'; r = 'wiped'; mw = ''; mr = 'Wiped'; sub = 'Hit New wipe to start fresh.'; short = 'Wiped';
      } else {
        const left = 168 - h, d = Math.floor(left / 24), hh = Math.floor(left % 24), day = Math.floor(h / 24) + 1;
        w = `Day ${day} of 7`; mw = `Day ${day}`; r = mr = `${d}d ${hh}h left`; short = `D${day} · ${d}d ${hh}h`;
      }
      if (h < 168) sub = `Wipe: ${fmt}`;
    }
    Object.assign(W, { w, r, mw, mr, sub, short });
    $('#wday').textContent = w; $('#wleft').textContent = r;
    $('#mday').textContent = mw; $('#mleft').textContent = mr;
    $('#when').textContent = sub;
    const now = phaseNow(h);
    $$('.ph').forEach(d => { d.querySelector('.nw').hidden = d.dataset.p !== now; });
    if (shownPhase !== undefined && now !== shownPhase) openPhases();
    shownPhase = now;
  }

  function sync() {
    let total = 0;
    for (const p of P) {
      let k = 0;
      for (const i of p.items) {
        const on = !!S.done[i.id];
        if (on) k++;
        const li = $('#i-' + i.id);
        li.classList.toggle('done', on);
        li.querySelector('input').checked = on;
      }
      total += k;
      $('#pc-' + p.id).textContent = `${k}/${p.items.length}`;
    }
    $('#tot').textContent = `${total} / ${ALL.length}`;
    $('#totbar').style.width = (ALL.length ? 100 * total / ALL.length : 0) + '%';
    document.body.classList.toggle('hide', !!S.hide);
    $('#hide').setAttribute('aria-pressed', String(!!S.hide));
    $('#all').setAttribute('aria-pressed', String(!!U.all));
    if (document.activeElement !== $('#opened')) $('#opened').value = S.opened || '';
    clock();
  }

  $('#list').addEventListener('change', e => {
    const t = e.target;
    if (!t.matches('input[type=checkbox]')) return;
    if (t.checked) S.done[t.dataset.id] = 1; else delete S.done[t.dataset.id];
    save(); sync();
  });
  $('#opened').addEventListener('change', e => { S.opened = e.target.value; save(); sync(); openPhases(); });
  $('#now').addEventListener('click', () => {
    const d = new Date();
    S.opened = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
    $('#opened').value = S.opened;
    save(); sync(); openPhases();
  });
  $('#hide').addEventListener('click', () => { S.hide = !S.hide; save(); sync(); });
  $('#all').addEventListener('click', () => { U.all = !U.all; saveU(); sync(); openPhases(); });

  // new wipe, with undo; the More tab's wipe history listens for 'wipe:new' / 'wipe:undo'
  let mode = 'ask', prev = null, undoTimer = 0;
  const cf = $('#confirm');
  $('#reset').addEventListener('click', () => {
    mode = 'ask';
    $('#cfmsg').textContent = 'Clear every tick and the server time for a new wipe?';
    $('#cfyes').textContent = 'Clear';
    $('#cfno').hidden = false;
    cf.hidden = false;
    $('#cfyes').focus();
  });
  $('#cfno').addEventListener('click', () => { cf.hidden = true; });
  $('#cfyes').addEventListener('click', () => {
    if (mode === 'ask') {
      const at = Date.now();
      prev = { done: { ...S.done }, opened: S.opened, at };
      RR.emit('wipe:new', { at, opened: S.opened, done: Object.keys(S.done).filter(id => ALL.includes(id)).length, total: ALL.length });
      S.done = {}; S.opened = '';
      save(); sync(); openPhases();
      mode = 'undo';
      $('#cfmsg').textContent = 'Cleared for a new wipe.';
      $('#cfyes').textContent = 'Undo';
      $('#cfno').hidden = true;
      clearTimeout(undoTimer);
      undoTimer = setTimeout(() => { cf.hidden = true; }, 15000);
    } else if (prev) {
      S.done = prev.done; S.opened = prev.opened;
      RR.emit('wipe:undo', { at: prev.at });
      prev = null;
      save(); sync(); openPhases();
      cf.hidden = true;
      clearTimeout(undoTimer);
    }
  });

  // ---- header city readout + compact strip ----
  function cityState() {
    const left = RR.timers.left('city');
    if (left === null) return { text: '', cls: '' };
    const s = Math.ceil(left / 1000);
    return { text: RR.dur(left), cls: s <= 60 ? 'danger' : s <= 300 ? 'warn' : '' };
  }
  function header() {
    const c = cityState();
    const m = $('#mcity');
    m.textContent = c.text ? `City ${c.text}` : '';
    m.className = c.cls;
    // the header is narrow: while the city timer runs it shows only that (the dashboard has room for both)
    const narrow = !document.body.classList.contains('dash');
    $('#mday').hidden = narrow && !!c.text;
    $('#mleft').hidden = narrow && !!c.text;
    if (!document.body.classList.contains('compact')) return;
    $('#cwipe').textContent = W.short;
    const cc = $('#ccity');
    cc.textContent = c.text || '40:00';
    cc.className = c.cls;
    const next = RR.timers.all().filter(t => t.id !== 'city' && t.left > 0).sort((a, b) => a.left - b.left)[0];
    $('#cnextlbl').textContent = next ? next.label : 'Next timer';
    $('#cnext').textContent = next ? RR.dur(next.left) : '–';
    $('#cstep').textContent = 'Next: ' + nextStep();
  }

  let compact = false;
  function setCompact(on, fromMain) {
    compact = !!on;
    document.body.classList.toggle('compact', compact);
    $('#compact').hidden = !compact;
    $('#compbtn').setAttribute('aria-pressed', String(compact));
    if (compact) { $('#settings').hidden = true; $('#setbtn').setAttribute('aria-expanded', 'false'); }
    if (api && api.setCompact && !fromMain) api.setCompact(compact);
    header();
  }
  $('#compbtn').addEventListener('click', () => setCompact(!compact));

  // ---- settings ----
  const setPanel = $('#settings');
  $('#setbtn').addEventListener('click', () => {
    if (compact) setCompact(false);
    setPanel.hidden = !setPanel.hidden;
    $('#setbtn').setAttribute('aria-expanded', String(!setPanel.hidden));
    if (!setPanel.hidden) $('#main').scrollTop = 0;
  });
  const prefBox = (id, key) => {
    const el = $(id);
    el.checked = !!RR.prefs[key];
    el.addEventListener('change', () => { RR.prefs[key] = el.checked; RR.savePrefs(); if (key === 'sound' && el.checked) RR.beep(1); });
  };
  prefBox('#snd', 'sound');
  prefBox('#toast', 'toasts');
  prefBox('#showdone', 'showOnDone');
  prefBox('#pnotes', 'patchNotes');
  prefBox('#palert', 'patchAlerts');
  prefBox('#voice', 'voice');
  prefBox('#autogrow', 'autoGrow');
  prefBox('#autocargo', 'autoCargo');
  prefBox('#autolab', 'autoLab');

  // colorblind-friendly palette (Okabe-Ito colors instead of red/lime)
  const applyCb = () => document.body.classList.toggle('cb', !!RR.prefs.cb);
  prefBox('#cb', 'cb');
  RR.on('prefs', applyCb);
  applyCb();

  // look: Glass (default) or Classic; pins and the scan card follow through main.js
  let lastTheme = '';
  const applyTheme = () => {
    const t = RR.prefs.classic ? 'classic' : 'glass';
    document.body.classList.toggle('glass', t === 'glass');
    if (t !== lastTheme && api && api.setTheme) api.setTheme(t);
    lastTheme = t;
  };
  prefBox('#classic', 'classic');
  RR.on('prefs', applyTheme);
  applyTheme();

  // text size
  const showZoom = v => { $('#zoom').value = String(v); $('#zoomv').textContent = v + '%'; };
  $('#zoom').addEventListener('input', e => {
    const v = Number(e.target.value);
    showZoom(v);
    RR.prefs.zoom = v / 100; RR.savePrefs();
    if (api && api.setZoom) api.setZoom(v / 100);
  });
  showZoom(Math.round((Number(RR.prefs.zoom) || 1) * 100));

  // spoken alerts
  const showVol = v => { $('#vol').value = String(v); $('#volv').textContent = v + '%'; };
  $('#vol').addEventListener('input', e => { const v = Number(e.target.value); showVol(v); RR.prefs.voiceVol = v / 100; RR.savePrefs(); });
  showVol(Math.round((Number(RR.prefs.voiceVol) || 0) * 100));
  $('#vtest').addEventListener('click', () => { if (!RR.prefs.voice) { RR.prefs.voice = true; $('#voice').checked = true; RR.savePrefs(); } RR.say('test'); });
  const clipCount = Object.keys(window.RR_VOICE_CLIPS || {}).length;
  $('#vsrc').textContent = clipCount ? `Voice by ElevenLabs · ${clipCount} lines` : 'Windows voice (no ElevenLabs clips bundled yet)';

  // what compact mode shows
  const applyCompactShow = () => {
    const cs = Object.assign({ wipe: true, city: true, next: true, step: true }, RR.prefs.compactShow || {});
    $$('#compact [data-show]').forEach(el => { el.hidden = !cs[el.dataset.show]; });
    $$('.cshow [data-cs]').forEach(b => b.setAttribute('aria-pressed', String(!!cs[b.dataset.cs])));
  };
  $$('.cshow [data-cs]').forEach(b => b.addEventListener('click', () => {
    const cs = Object.assign({ wipe: true, city: true, next: true, step: true }, RR.prefs.compactShow || {});
    cs[b.dataset.cs] = !cs[b.dataset.cs];
    RR.prefs.compactShow = cs; RR.savePrefs(); applyCompactShow();
  }));
  applyCompactShow();

  // optional game-log reader (main process watches Player.log read-only while this is on)
  const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`; };
  const LOG_WORDS = {
    'city:enter': 'entered the city', 'city:leave': 'left the city', 'grow:use': 'used a grow table',
    'bench:load': 'loaded a contraband bench', 'bench:collect': 'took cargo off a bench',
    'reactor:load': 'started a reactor', 'reactor:collect': 'collected from a reactor',
    'freezer:load': 'loaded the freezer', 'freezer:collect': 'emptied the freezer', 'freezer:use': 'used the freezer',
    'tax:collect': 'collected settlement tax'
  };
  async function showLogStatus() {
    const el = $('#logst');
    if (!RR.prefs.autoLog) { el.textContent = 'Off.'; return; }
    if (!api || !api.logStatus) { el.textContent = 'Only works in the app.'; return; }
    const s = await api.logStatus().catch(() => null);
    if (!s || !s.on) el.textContent = 'Starting…';
    else if (!s.exists) el.textContent = "Can't find Player.log yet. Start Rob Run once.";
    else if (s.lastEvent) el.textContent = `Watching. Last seen: ${LOG_WORDS[s.lastEvent.type] || s.lastEvent.type}, ${ago(s.lastEvent.at)}.`;
    else if (!s.size) el.textContent = "Watching, but the game isn't writing its log right now, so nothing will start by itself.";
    else el.textContent = 'Watching for the city, grow tables, benches, reactors and the freezer.';
  }
  const autoLog = $('#autolog');
  autoLog.checked = !!RR.prefs.autoLog;
  autoLog.addEventListener('change', async () => {
    RR.prefs.autoLog = autoLog.checked; RR.savePrefs();
    if (api && api.logWatch) await api.logWatch(autoLog.checked).catch(() => null);
    showLogStatus();
  });
  if (api && api.onLog) api.onLog(ev => { if (ev && RR.prefs.autoLog) { RR.emit('log', ev); showLogStatus(); } });
  if (api && api.logWatch && RR.prefs.autoLog) api.logWatch(true).then(showLogStatus).catch(() => null);
  showLogStatus();
  setInterval(() => { if (!setPanel.hidden) showLogStatus(); }, 10000);

  // ---- item scanner (main process takes the picture and reads it; a small card window shows the item) ----
  const scanOn = $('#scanon'), scanHover = $('#scanhover');
  let scanSt = null;
  function showScan(s) {
    if (s) scanSt = s;
    s = scanSt;
    const el = $('#scanst');
    if (!api || !api.scanStatus) { el.textContent = 'Only works in the app.'; scanOn.disabled = scanHover.disabled = true; return; }
    if (!s) { el.textContent = ''; return; }
    scanOn.checked = !!s.on; scanHover.checked = !!s.hover; scanHover.disabled = !s.on;
    $('#scanlast').hidden = !s.last;
    if (!s.available) { el.textContent = 'Needs Windows 10 or 11.'; return; }
    if (!s.on) { el.textContent = 'Off.'; return; }
    const key = s.key ? pretty(s.key).join('+') : '';
    let t = key ? `Hover an item in your bag, a storage or a trunk and press ${key}.` : 'Set a hotkey for "Scan the item under the mouse" below.';
    if (s.hover) t += ' Hover mode is on.';
    if (s.error) t = s.error;
    else if (s.last && s.last.error) t += ` Last scan: ${s.last.error}`;
    else if (s.last) t += ` Last scan: ${s.last.found ? s.last.found : 'nothing recognised'} (${(s.last.ms / 1000).toFixed(1)} s).`;
    el.textContent = t;
  }
  const scanChange = async patch => {
    if (!api || !api.scanSet) return;
    const s = await api.scanSet(patch).catch(() => null);
    showScan(s);
    if (api.info) { const i = await api.info().catch(() => null); if (i) { keyState = { keys: i.keys, registered: i.registered }; renderKeys(); } }
  };
  scanOn.addEventListener('change', () => scanChange({ on: scanOn.checked }));
  scanHover.addEventListener('change', () => scanChange({ hover: scanHover.checked }));
  $('#scanlast').addEventListener('click', () => { if (api && api.scanOpenLast) api.scanOpenLast(); });
  if (api && api.onScan) api.onScan(showScan);
  if (api && api.onKeys) api.onKeys(k => { if (k) { keyState = k; renderKeys(); showScan(); } });
  if (api && api.scanStatus) api.scanStatus().then(showScan).catch(() => null); else showScan(null);
  // the scan key pressed while the scanner is off: open settings at the scanner switch
  RR.on('hotkey', name => {
    if (name !== 'scanoff') return;
    if (setPanel.hidden) $('#setbtn').click();
    scanOn.scrollIntoView({ block: 'center' });
    $('#scanst').textContent = 'The item scanner is off. Turn it on here first.';
  });

  // ---- stream widget for OBS: a local page fed by this window once a second ----
  const WDEF = { show: { wipe: true, city: true, next: true, step: false }, layout: 'row', scale: 1 };
  const wopts = () => {
    const w = Object.assign({}, WDEF, RR.prefs.widget || {});
    w.show = Object.assign({}, WDEF.show, (RR.prefs.widget || {}).show || {});
    return w;
  };
  let wdgOn = false;
  function showWidgetUi(st) {
    wdgOn = !!(st && st.on);
    $('#wdg').checked = wdgOn;
    $('#wdgbox').hidden = !wdgOn;
    $('#wdgurl').textContent = wdgOn ? st.url : '';
    $('#wdgst').textContent = st && st.error ? st.error : wdgOn ? `Running${st.clients ? ` · ${st.clients} open` : ''}.` : 'Off.';
    const w = wopts();
    $$('.wshow [data-ws]').forEach(b => b.setAttribute('aria-pressed', String(!!w.show[b.dataset.ws])));
    $('#wdgsize').value = String(Math.round(w.scale * 100)); $('#wdgsizev').textContent = Math.round(w.scale * 100) + '%';
    $('#wdglayout').value = w.layout;
  }
  const saveWidget = w => { RR.prefs.widget = w; RR.savePrefs(); pushWidget(); };
  $('#wdg').addEventListener('change', async e => {
    if (!api || !api.widget) return;
    showWidgetUi(await api.widget(e.target.checked).catch(() => ({ on: false, error: 'Could not start the widget.' })));
    pushWidget();
  });
  $$('.wshow [data-ws]').forEach(b => b.addEventListener('click', () => {
    const w = wopts(); w.show[b.dataset.ws] = !w.show[b.dataset.ws];
    b.setAttribute('aria-pressed', String(w.show[b.dataset.ws])); saveWidget(w);
  }));
  $('#wdgsize').addEventListener('input', e => { const w = wopts(); w.scale = Number(e.target.value) / 100; $('#wdgsizev').textContent = e.target.value + '%'; saveWidget(w); });
  $('#wdglayout').addEventListener('change', e => { const w = wopts(); w.layout = e.target.value === 'stack' ? 'stack' : 'row'; saveWidget(w); });
  $('#wdgcopy').addEventListener('click', async () => {
    const t = $('#wdgurl').textContent;
    try { await navigator.clipboard.writeText(t); $('#wdgst').textContent = 'Link copied. Paste it into an OBS Browser source.'; } catch { $('#wdgst').textContent = 'Copy failed: select the link and press Ctrl+C.'; }
  });
  $('#wdgopen').addEventListener('click', () => { const t = $('#wdgurl').textContent; if (t) window.open(t); });
  function widgetState() {
    const c = cityState();
    const left = RR.timers.left('city');
    const next = RR.timers.all().filter(t => t.id !== 'city' && t.left > 0).sort((a, b) => a.left - b.left)[0];
    return {
      wipe: { a: W.mw || W.w, b: W.mr || W.r },
      city: { on: left !== null, text: c.text, cls: c.cls, frac: left === null ? 1 : left / (40 * 60 * 1000) },
      next: next ? { label: next.label, text: RR.dur(next.left) } : { label: '', text: '' },
      step: nextStep(),
      opts: wopts()
    };
  }
  let lastPush = 0;
  function pushWidget() {
    if (!wdgOn || !api || !api.widgetState) return;
    lastPush = Date.now();
    api.widgetState(widgetState());
  }
  RR.tick(() => { if (wdgOn && Date.now() - lastPush >= 950) pushWidget(); });
  if (api && api.widgetStatus) api.widgetStatus().then(st => { showWidgetUi(st); pushWidget(); }).catch(() => showWidgetUi(null));
  else showWidgetUi(null);
  RR.report.widget = () => ({ on: wdgOn, state: wdgOn ? widgetState() : null });

  // ---- pinned cards for timers and the next step (core.js opens and feeds them) ----
  RR.pins.provide('timer', key => {
    const id = key.slice('timer:'.length), t = RR.timers.get(id);
    const warnAt = id === 'city' ? [5 * 60 * 1000, 60 * 1000] : [];
    if (!t) return { title: '', idle: 'Not running', sub: id === 'city' ? 'Start it when you load into Looty Bay' : '' };
    const tables = /^grow-/.test(id) && RR.tableText ? RR.tableText(id) : '';
    return { title: t.label, end: t.end, dur: t.dur, warnAt, ...(tables ? { sub: tables } : {}) };
  });
  RR.pins.provide('next', () => ({ title: 'Next step', text: nextStep(), cls: 'lime' }));
  $('#tab-wipe .tools').insertAdjacentHTML('beforeend', RR.pins.button('next', 'the next step'));

  // ---- second-monitor dashboard: the main process sizes the window; this lays out three columns ----
  let dash = false, displays = 1;
  function applyDash(on) {
    dash = !!on;
    document.body.classList.toggle('dash', dash);
    $('#dashctl').hidden = !dash;
    $('#dashnext').hidden = displays < 2;
    $('#dashbtn').textContent = dash ? 'Exit the dashboard' : 'Dashboard on a second screen';
    // wipe and timers are always on screen in the dashboard; the third column shows the chosen tab
    if (dash && (RR.tabs.current === 'wipe' || RR.tabs.current === 'timers')) RR.tabs.show('calc');
    header();
    RR.emit('dash', dash);
  }
  RR.on('tab', n => { if (dash && (n === 'wipe' || n === 'timers')) RR.tabs.show('calc'); });
  $('#dashbtn').addEventListener('click', () => { if (api && api.setDash) api.setDash(!dash); });
  $('#dashexit').addEventListener('click', () => { if (api && api.setDash) api.setDash(false); });
  $('#dashnext').addEventListener('click', () => { if (api && api.dashNext) api.dashNext(); });
  RR.report.dash = () => ({ on: dash, displays, columns: dash ? $$('#main > .tab').filter(s => getComputedStyle(s).display !== 'none').map(s => s.id) : [] });

  // what's new after an update
  const WN = window.RR_WHATSNEW || [];
  const cmpV = (a, b) => { const pa = String(a).split('.').map(Number), pb = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0); } return 0; };
  function showWhatsNew(sinceV, currentV) {
    const list = WN.filter(e => cmpV(e.v, currentV) <= 0 && (!sinceV || cmpV(e.v, sinceV) > 0));
    const show = list.length ? list : WN.slice(0, 1);
    if (!show.length) return;
    $('#wnv').textContent = show[0].v;
    $('#wnlist').innerHTML = show.flatMap(e => e.items).map(t => `<li>${RR.esc(t)}</li>`).join('');
    $('#whatsnew').hidden = false;
    $('#main').scrollTop = 0;
  }
  $('#wnclose').addEventListener('click', () => { $('#whatsnew').hidden = true; });

  // welcome: once on a fresh install, and from settings ("Getting started")
  function showWelcome() {
    if (compact) setCompact(false);
    setPanel.hidden = true; $('#setbtn').setAttribute('aria-expanded', 'false');
    $('#whatsnew').hidden = true;
    $('#welcome').hidden = false;
    if (RR.tabs.current !== 'wipe') RR.tabs.show('wipe');
    $('#main').scrollTop = 0;
  }
  $('#welgo').addEventListener('click', () => { $('#welcome').hidden = true; });
  // the welcome card's two options mirror the ones in Settings → Window (kept in step both ways)
  const syncWelcome = () => {
    $('#welgame').checked = $('#gamewatch').checked;
    $('#welstartup').checked = $('#startup').checked;
    $('#welstartup').disabled = $('#startup').disabled;
  };
  $('#welgame').addEventListener('change', e => { const s = $('#gamewatch'); s.checked = e.target.checked; s.dispatchEvent(new Event('change')); });
  $('#welstartup').addEventListener('change', e => { const s = $('#startup'); s.checked = e.target.checked; s.dispatchEvent(new Event('change')); });
  $('#welsite').addEventListener('click', () => window.open('https://visualsbyrev-cmyk.github.io/rob-run-overlay/'));
  new MutationObserver(syncWelcome).observe($('#welcome'), { attributes: true, attributeFilter: ['hidden'] });
  $('#welwipe').addEventListener('click', () => {
    $('#welcome').hidden = true;
    RR.tabs.show('wipe');
    const o = $('#opened'); o.focus();
    if (o.showPicker) { try { o.showPicker(); } catch { /* needs a click; focus is enough */ } }
  });
  $('#welbtn').addEventListener('click', showWelcome);
  $('#wnbtn').addEventListener('click', () => { setPanel.hidden = true; $('#setbtn').setAttribute('aria-expanded', 'false'); showWhatsNew(null, (WN[0] || {}).v || '0'); });

  // patch alerts: check Steam every 30 minutes; mark the More tab until it's opened
  const moreTab = $('#tabs [data-tab="more"]');
  const markNew = on => { if (moreTab) moreTab.classList.toggle('dot', !!on); };
  markNew(RR.store.get('pn-new', false));
  async function checkPatch() {
    if (!RR.prefs.patchNotes || !RR.prefs.patchAlerts || !api || !api.patchNotes) return;
    const res = await api.patchNotes(true).catch(() => null);
    if (!res || !Array.isArray(res.items) || !res.items.length) return;
    const top = res.items.reduce((a, b) => (b.date > a.date ? b : a));
    const seen = RR.store.get('pn-seen', 0);
    if (!seen) { RR.store.set('pn-seen', top.date); return; } // first run: nothing to alert
    if (top.date > seen) {
      RR.store.set('pn-seen', top.date);
      RR.store.set('pn-new', true); markNew(true);
      RR.notify('New patch notes from Kefir', top.title || 'ROB RUN update', { voice: 'patch' });
    }
  }
  RR.on('tab', name => { if (name === 'more') { RR.store.set('pn-new', false); markNew(false); } });
  setTimeout(checkPatch, 20000);
  setInterval(checkPatch, 30 * 60 * 1000);

  const showOpacity = v => { $('#op').value = String(v); $('#opv').textContent = v + '%'; };
  $('#op').addEventListener('input', e => {
    const v = Number(e.target.value);
    showOpacity(v);
    if (api) api.setOpacity(v / 100);
  });

  let clickThrough = false, locked = false;
  const showWin = s => {
    if ('clickThrough' in s) {
      clickThrough = !!s.clickThrough;
      $('#ct').hidden = !clickThrough;
      $('#ctbtn').textContent = clickThrough ? 'Click-through off' : 'Click-through on';
    }
    if ('locked' in s) {
      locked = !!s.locked;
      document.body.classList.toggle('locked', locked);
      $('#lockbtn').setAttribute('aria-pressed', String(locked));
      $('#lockbtn').textContent = locked ? 'Unlock position' : 'Lock position';
    }
    if ('compact' in s && !!s.compact !== compact) setCompact(!!s.compact, true);
    if ('displays' in s) { displays = s.displays; $('#dashnext').hidden = displays < 2; }
    if ('gameWatch' in s) $('#gamewatch').checked = s.gameWatch;
    if ('startupAvailable' in s) { $('#startup').disabled = !s.startupAvailable; if (!s.startupAvailable) $('#startup').parentElement.title = 'Only in the installed or portable app'; }
    if ('startup' in s) $('#startup').checked = s.startup;
    if ('game' in s) { game = s.game; showGameState(); }
    if ('dash' in s && !!s.dash !== dash) applyDash(s.dash);
  };
  // show with the game, start with Windows (main process does the work; this keeps the boxes in step)
  let game = null;
  function showGameState() {
    $('#gamest').textContent = game == null ? 'The tray icon (by the clock) shows, hides or quits the overlay.'
      : `ROB RUN is ${game ? 'running' : 'not running'}. The tray icon (by the clock) shows, hides or quits the overlay.`;
  }
  showGameState();
  $('#gamewatch').addEventListener('change', async e => {
    if (!api || !api.setGameWatch) return;
    const r = await api.setGameWatch(e.target.checked).catch(() => null);
    if (r) e.target.checked = r.gameWatch;
  });
  $('#startup').addEventListener('change', async e => {
    if (!api || !api.setStartup) return;
    const r = await api.setStartup(e.target.checked).catch(() => null);
    if (r) e.target.checked = r.startup;
  });
  $('#ctbtn').addEventListener('click', () => { if (api) api.setClickThrough(!clickThrough); });
  $('#lockbtn').addEventListener('click', () => { if (api && api.setLocked) api.setLocked(!locked); });
  $$('.snap [data-snap]').forEach(b => b.addEventListener('click', () => { if (api && api.snap) api.snap(b.dataset.snap); }));

  // ---- hotkeys: show, and change by pressing a new combo ----
  const KEY_INFO = {
    toggle: 'Show or hide the overlay',
    timer: 'Start or restart the city timer',
    click: 'Click-through on or off',
    compact: 'Compact mode on or off',
    grow: 'Start the grow room timers',
    reactor: 'Start the reactor batch',
    freezer: 'Start the freezer timer',
    bench: 'Start the workshop timers',
    next: 'Tick the next checklist step',
    tab: 'Show the overlay and go to the next tab',
    search: 'Search (prices, cars, keys, heists, steps)',
    dash: 'Second-monitor dashboard on or off',
    scan: 'Scan the item under the mouse',
    hover: 'Item scanner hover mode on or off'
  };
  let keyState = { keys: {}, registered: {} }, recording = null;
  const pretty = combo => String(combo || '').replace('CommandOrControl', 'Ctrl').split('+').filter(Boolean);
  function renderKeys() {
    $('#keys').innerHTML = Object.keys(KEY_INFO).map(name => {
      const combo = keyState.keys[name] || '';
      const bad = !!combo && keyState.registered[name] === false;
      const rec = recording === name;
      const caps = rec ? '<kbd>Press keys…</kbd>' : combo ? pretty(combo).map(k => `<kbd>${RR.esc(k)}</kbd>`).join('') : '<span class="unset">Not set</span>';
      const clear = combo && !rec ? `<button type="button" data-clear="${name}" title="Clear">✕</button>` : '';
      return `<dt class="${rec ? 'rec' : ''}">${caps}</dt><dd${bad ? ' class="bad"' : ''}><span>${KEY_INFO[name]}${bad ? ' (taken by another app)' : ''}</span><span class="kb">${clear}<button type="button" data-key="${name}">${rec ? 'Cancel' : combo ? 'Change' : 'Set'}</button></span></dd>`;
    }).join('') + '<dt></dt><dd><span></span><button type="button" id="keyreset">Reset all</button></dd>';
  }
  const KEYMAP = { Space: 'Space', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown', Insert: 'Insert', Delete: 'Delete' };
  function accelFrom(e) {
    let key = null;
    if (/^Key[A-Z]$/.test(e.code)) key = e.code.slice(3);
    else if (/^Digit\d$/.test(e.code)) key = e.code.slice(5);
    else if (/^F\d{1,2}$/.test(e.code)) key = e.code;
    else if (/^Numpad\d$/.test(e.code)) key = 'num' + e.code.slice(6);
    else if (KEYMAP[e.code]) key = KEYMAP[e.code];
    if (!key) return null;
    const mods = [];
    if (e.ctrlKey) mods.push('CommandOrControl');
    if (e.altKey) mods.push('Alt');
    if (e.shiftKey) mods.push('Shift');
    if (!mods.length && !/^F\d/.test(key)) return null; // plain letters would block typing everywhere
    return [...mods, key].join('+');
  }
  const keyMsg = t => { const m = $('#keymsg'); m.textContent = t || ''; m.hidden = !t; };
  $('#keys').addEventListener('click', async e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'keyreset') {
      if (api && api.resetHotkeys) { keyState = await api.resetHotkeys(); recording = null; keyMsg('Hotkeys reset.'); renderKeys(); }
      return;
    }
    if (b.dataset.clear) {
      if (api && api.setHotkey) { const res = await api.setHotkey(b.dataset.clear, ''); keyState = { keys: res.keys || keyState.keys, registered: res.registered || keyState.registered }; keyMsg(''); renderKeys(); }
      return;
    }
    recording = recording === b.dataset.key ? null : b.dataset.key;
    keyMsg(recording ? 'Hold Ctrl, Alt or Shift and press a key. Esc cancels.' : '');
    renderKeys();
  });
  window.addEventListener('keydown', async e => {
    if (!recording) return;
    e.preventDefault();
    if (e.code === 'Escape') { recording = null; keyMsg(''); renderKeys(); return; }
    if (['ControlLeft', 'ControlRight', 'ShiftLeft', 'ShiftRight', 'AltLeft', 'AltRight', 'MetaLeft', 'MetaRight'].includes(e.code)) return;
    const accel = accelFrom(e);
    if (!accel) { keyMsg('Use Ctrl, Alt or Shift with a key (or an F key alone).'); return; }
    const name = recording;
    recording = null;
    if (!api || !api.setHotkey) { renderKeys(); return; }
    const res = await api.setHotkey(name, accel);
    keyState = { keys: res.keys || keyState.keys, registered: res.registered || keyState.registered };
    keyMsg(res.ok ? '' : (res.error || 'That combo is taken. Try another.'));
    renderKeys();
  });

  // ---- updates ----
  function showUpdate(u) {
    if (!u) return;
    const box = $('#upd'), btn = $('#updbtn'), link = $('#updlink');
    btn.hidden = true; link.hidden = true;
    let msg = '';
    if (u.status === 'available' && u.auto) msg = `Downloading update ${u.latest}…`;
    else if (u.status === 'available') { msg = `Update ${u.latest} is out`; if (u.url) { link.hidden = false; link.href = u.url; } }
    else if (u.status === 'ready') { msg = `Update ${u.latest} is ready: it installs when you close the overlay`; btn.hidden = false; }
    box.hidden = !msg;
    $('#updmsg').textContent = msg;
    const note = { 'none': 'You have the latest version.', 'not-configured': 'Updates are not set up for this build.', 'error': 'Could not check for updates.' }[u.status];
    if (note) $('#ver').textContent = `v${u.current || ''} · ${note}`;
  }
  $('#updbtn').addEventListener('click', () => { if (api && api.installUpdate) api.installUpdate(); });
  $('#updlink').addEventListener('click', e => { e.preventDefault(); const h = $('#updlink').href; if (/^https:\/\//.test(h)) window.open(h); });
  $('#updcheck').addEventListener('click', async () => {
    if (!api || !api.checkUpdate) return;
    $('#ver').textContent = 'Checking…';
    showUpdate(await api.checkUpdate());
  });

  // ---- window controls and hotkeys ----
  if (api) {
    $('#hidebtn').addEventListener('click', () => api.hide());
    $('#quitbtn').addEventListener('click', () => api.quit());
    api.onHotkey(name => {
      if (name === 'compact') setCompact(!compact);
      if (name === 'next') tickNext();
      if (name === 'tab') {
        if (compact) setCompact(false);
        const order = $$('#tabs [data-tab]').map(b => b.dataset.tab);
        RR.tabs.show(order[(order.indexOf(RR.tabs.current) + 1) % order.length]);
      }
      if (name === 'search') {
        if (compact) setCompact(false);
        RR.emit('search:open', { via: 'hotkey' });
      }
      RR.emit('hotkey', name);
    });
    api.onState(showWin);
    if (api.onUpdate) api.onUpdate(showUpdate);
    api.info().then(info => {
      showOpacity(Math.round((info.opacity || 0.94) * 100));
      showWin({ clickThrough: info.clickThrough, locked: info.locked, compact: info.compact, displays: info.displays || 1, dash: info.dash,
        gameWatch: info.gameWatch !== false, startup: !!info.startup, startupAvailable: !!info.startupAvailable, game: info.game == null ? null : !!info.game });
      keyState = { keys: info.keys || {}, registered: info.registered || {} };
      renderKeys();
      $('#ver').textContent = 'v' + (info.version || '');
      // what's new: once after the version changes (not on a first install)
      const seenV = RR.store.get('seen-version', null);
      if (info.version && seenV && seenV !== info.version) showWhatsNew(seenV, info.version);
      // a fresh install (no checklist ticks or settings yet) gets the welcome instead
      else if (!seenV && info.welcome && !RR.store.get('wipe-v1', null) && !RR.store.get('prefs', null)) showWelcome();
      if (info.version) RR.store.set('seen-version', info.version);
    }).catch(() => { /* keep defaults */ });
  } else {
    // plain browser preview: no window controls
    ['#hidebtn', '#quitbtn', '#ctbtn', '#lockbtn', '#updcheck'].forEach(s => { $(s).hidden = true; });
    $('#op').disabled = true;
    renderKeys();
  }

  RR.module('wipe', () => { sync(); openPhases(); });
  RR.tick(header);
  setInterval(clock, 15000);
  RR.boot();

  // `npm run smoke` reads this to check the window rendered
  window.__rr = {
    report: () => {
      const out = {
        phases: P.length,
        items: ALL.length,
        rendered: $$('#list li').length,
        open: $$('.ph').filter(d => d.open).map(d => d.dataset.p),
        tab: RR.tabs.current,
        bridge: !!api
      };
      for (const k of Object.keys(RR.report)) { try { out[k] = RR.report[k](); } catch (e) { out[k] = 'error: ' + e.message; } }
      return out;
    }
  };
})();
