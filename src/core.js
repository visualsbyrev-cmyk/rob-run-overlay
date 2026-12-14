'use strict';
// Shared helpers for every overlay module. Loaded first; app.js calls RR.boot() last.
//
// Module contract:
//   RR.module(name, initFn)        register; initFn runs once at boot, after the DOM exists
//   RR.tick(fn)                     fn runs every 500 ms (keep it cheap; patch text, don't rebuild)
//   RR.on(evt, fn) / RR.emit(evt, data)
//   RR.store.get(key, fallback) / RR.store.set(key, value)   JSON in localStorage under "rr-" + key
//   RR.timers.*                     persistent countdowns with one-time "done" notification
//   RR.report[name] = () => obj     extra data for `npm run smoke`
//
// Events: 'tab' (name) · 'hotkey' ('timer'|'compact'|'grow'|'reactor'|'freezer'|'bench'|'next'|'tab'|'search'|'dash') · 'prefs' (prefs)
//         'search:open' ({via: 'hotkey'|'keys'}) · 'pins' (open pin keys) · 'dash' (on)
//         'timers' (id) · 'timer:done' ({id,label}) · 'wipe:new' ({at, opened, done, total}) · 'wipe:undo' ({at})
//         'log' ({type: 'city:enter'|'city:leave'|'grow:use', at}) — only while the opt-in log reader is on
// Voice:  RR.say(id) speaks window.RR_VOICE_LINES[id] (ElevenLabs clip if bundled, else the Windows voice).
//         Timers started with RR.timers.start speak the line whose key equals the timer id when they finish.
// Wipe:   RR.wipe.end() -> ms when the server wipes, or null; RR.wipe.opened() -> the server-opened string.
(() => {
  const RR = window.RR = window.RR || {};
  RR.api = window.overlay || null; // null in a plain browser
  RR.report = RR.report || {};

  RR.$ = (s, root = document) => root.querySelector(s);
  RR.$$ = (s, root = document) => [...root.querySelectorAll(s)];
  RR.esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  RR.pad = n => String(n).padStart(2, '0');
  RR.money = n => {
    n = Math.round(Number(n) || 0);
    const a = Math.abs(n), s = n < 0 ? '-' : '';
    if (a >= 1e6) return s + '$' + (+(a / 1e6).toFixed(a >= 1e7 ? 1 : 2)) + 'M';
    if (a >= 1e4) return s + '$' + (+(a / 1e3).toFixed(a >= 1e5 ? 0 : 1)) + 'k';
    return s + '$' + a.toLocaleString('en-US');
  };
  RR.dur = ms => {
    const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return h ? `${h}:${RR.pad(m)}:${RR.pad(x)}` : `${RR.pad(m)}:${RR.pad(x)}`;
  };
  RR.num = (v, fb = 0) => { const n = Number(String(v).replace(/[^0-9.\-]/g, '')); return Number.isFinite(n) ? n : fb; };

  RR.store = {
    get(k, fb) {
      try { const v = JSON.parse(localStorage.getItem('rr-' + k)); return v == null ? fb : v; } catch { return fb; }
    },
    set(k, v) { try { localStorage.setItem('rr-' + k, JSON.stringify(v)); } catch { /* storage full or blocked */ } }
  };

  // ---- events ----
  const ev = {};
  RR.on = (n, fn) => { (ev[n] = ev[n] || []).push(fn); };
  RR.emit = (n, d) => {
    for (const fn of ev[n] || []) { try { fn(d); } catch (e) { console.error('event ' + n + ': ' + (e && e.stack || e)); } }
  };

  // ---- preferences ----
  const DEF = {
    sound: true, toasts: true, showOnDone: false, patchNotes: true,
    voice: true, voiceVol: 0.9, patchAlerts: true, autoLog: false, autoGrow: true, autoCargo: true, autoLab: true,
    zoom: 1, cb: false, compactShow: { wipe: true, city: true, next: true, step: true }
  };
  const savedPrefs = RR.store.get('prefs', null);
  RR.prefs = Object.assign({}, DEF, savedPrefs || {});
  const oldU = RR.store.get('overlay-v1', null); // 0.1/0.2 kept the beep setting here
  if (!savedPrefs && oldU && typeof oldU.sound === 'boolean') RR.prefs.sound = oldU.sound;
  RR.savePrefs = () => { RR.store.set('prefs', RR.prefs); RR.emit('prefs', RR.prefs); };

  // ---- sound and notifications ----
  let ac = null;
  RR.beep = (n = 1, freq = 880) => {
    if (!RR.prefs.sound) return;
    try {
      ac = ac || new AudioContext();
      for (let k = 0; k < n; k++) {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'square'; o.frequency.value = freq; g.gain.value = 0.05;
        o.connect(g); g.connect(ac.destination);
        const t = ac.currentTime + k * 0.25;
        o.start(t); o.stop(t + 0.15);
      }
    } catch { /* no audio device */ }
  };
  // ---- spoken alerts: bundled ElevenLabs clips (voice/clips.js) or the Windows voice as a fallback ----
  // Alerts are queued and spoken one at a time, so two timers finishing together don't talk over each other.
  let lastSay = { id: '', at: 0 };
  const sayQ = []; // { id, clip, line, at }
  let saying = false;
  const SAY_GAP = 350; // pause between two lines
  const SAY_STALE = 60 * 1000; // a line still waiting after this long is dropped
  const SAY_MAX = 6;
  const sayDone = () => { saying = false; setTimeout(sayNext, SAY_GAP); };
  const speak = (text, vol, done) => {
    if (!text || !window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') return false;
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.volume = vol; u.rate = 1.05;
      let fin = false;
      const end = () => { if (!fin) { fin = true; if (done) done(); } };
      u.onend = end; u.onerror = end;
      setTimeout(end, 15000); // never let one stuck line hold up the rest
      window.speechSynthesis.speak(u);
      return true;
    } catch { return false; }
  };
  function sayNext() {
    if (saying) return;
    while (sayQ.length && Date.now() - sayQ[0].at > SAY_STALE) sayQ.shift();
    const it = sayQ.shift();
    if (!it) return;
    saying = true;
    const vol = Math.min(1, Math.max(0, Number(RR.prefs.voiceVol) || 0));
    const fallback = () => { if (!speak(it.line, vol, sayDone)) sayDone(); };
    if (it.clip) {
      try {
        const a = new Audio('voice/' + it.clip);
        a.volume = vol;
        let fin = false;
        const end = () => { if (!fin) { fin = true; sayDone(); } };
        a.onended = end;
        a.onerror = () => { if (!fin) { fin = true; fallback(); } };
        setTimeout(end, 15000);
        a.play().catch(() => { if (!fin) { fin = true; fallback(); } });
        return;
      } catch { /* fall through to the Windows voice */ }
    }
    fallback();
  }
  // RR.say(id) speaks a line from window.RR_VOICE_LINES; RR.say(id, text) speaks custom text (Windows voice only).
  // Returns true when the line will be spoken (now, or after the ones already waiting).
  RR.say = (id, text) => {
    if (!RR.prefs.voice) return false;
    const now = Date.now();
    if (lastSay.id === id && now - lastSay.at < 1500) return true; // same alert twice in a row
    lastSay = { id, at: now };
    const clip = !text && (window.RR_VOICE_CLIPS || {})[id];
    const line = text || (window.RR_VOICE_LINES || {})[id];
    if (!clip && (!line || !window.speechSynthesis)) return false;
    if (sayQ.some(q => q.id === id && !text)) return true; // already waiting to be said
    if (sayQ.length >= SAY_MAX) sayQ.shift();
    sayQ.push({ id, clip, line, at: now });
    sayNext();
    return true;
  };
  RR.hasLine = id => !!(window.RR_VOICE_LINES || {})[id];

  RR.notify = (title, body = '', o = {}) => {
    const spoke = o.voice ? RR.say(o.voice) : false;
    RR.beep(o.beeps == null ? (spoke ? 1 : 2) : o.beeps);
    if (RR.prefs.toasts && RR.api && RR.api.notify) RR.api.notify(String(title), String(body));
    if (RR.prefs.showOnDone && RR.api && RR.api.show) RR.api.show();
    RR.emit('notified', { title, body });
  };

  // ---- persistent countdowns ----
  const T = RR.store.get('timers', {});
  const saveT = () => RR.store.set('timers', T);
  RR.timers = {
    // opts.notify=false: no automatic "ready" notification (the module handles its own alerts)
    // opts.dur: the full length, when the countdown starts part-way through (for the progress bar)
    start(id, ms, label, opts = {}) {
      const dur = Number(opts.dur) > 0 ? Math.max(Number(opts.dur), ms) : ms;
      T[id] = { end: Date.now() + ms, dur, label: label || id, fired: false, notify: opts.notify !== false };
      saveT(); RR.emit('timers', id);
    },
    stop(id) { if (T[id]) { delete T[id]; saveT(); RR.emit('timers', id); } },
    get: id => T[id] || null,
    running: id => !!T[id],
    left: id => (T[id] ? Math.max(0, T[id].end - Date.now()) : null),
    done: id => !!T[id] && T[id].end <= Date.now(),
    all: () => Object.keys(T).map(id => Object.assign({ id }, T[id], { left: Math.max(0, T[id].end - Date.now()) })),
    soonest() { return this.all().filter(t => t.left > 0).sort((a, b) => a.left - b.left)[0] || null; }
  };
  function checkTimers() {
    let changed = false;
    const now = Date.now();
    for (const id of Object.keys(T)) {
      const t = T[id];
      if (t.fired || t.end > now) continue;
      t.fired = true; changed = true;
      const stale = now - t.end > 10 * 60 * 1000; // finished long ago while the app was closed: no noise
      if (t.notify && !stale) RR.notify(`${t.label} ready`, 'Timer finished', { voice: RR.hasLine(id) ? id : null });
      RR.emit('timer:done', { id, label: t.label, stale });
    }
    if (changed) saveT();
  }

  // ---- pinned cards: small always-on-top windows (opened by the main process) that this window feeds ----
  // A module registers a provider for its key prefix and puts RR.pins.button(key, what) in its markup:
  //   RR.pins.provide('heist', key => ({ title, sub, sections: [{ cap, items: [...], ordered }] }))
  // Card fields (all optional): title, big, sub, text, cls ('warn'|'danger'|'lime'),
  //   end + dur (ms epoch / ms: the pin counts down by itself), warnAt [warnMs, dangerMs], idle (shown when no end),
  //   sections [{ cap, items, ordered }]. Return null when there's nothing to show.
  const PIN_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>'; // pin icon from Lucide (ISC license)
  const pinProv = {}, pinLast = {};
  let pinKeys = [];
  RR.pins = {
    provide(prefix, fn) { pinProv[prefix] = fn; },
    button: (key, what) => `<button type="button" class="pinbtn" data-pin="${RR.esc(key)}" data-pin-title="${RR.esc(what)}" aria-pressed="${pinKeys.includes(key)}" title="Pin ${RR.esc(what)} to the screen" aria-label="Pin ${RR.esc(what)} to the screen">${PIN_SVG}</button>`,
    isOpen: key => pinKeys.includes(key),
    open(key, title) { if (RR.api && RR.api.pinOpen) RR.api.pinOpen(String(key), String(title || '')); },
    close(key) { if (RR.api && RR.api.pinClose) RR.api.pinClose(String(key)); },
    toggle(key, title) { if (RR.pins.isOpen(key)) RR.pins.close(key); else RR.pins.open(key, title); },
    card(key) {
      const fn = pinProv[String(key).split(':')[0]];
      try { return fn ? fn(String(key)) : null; } catch (e) { console.error('pin ' + key + ': ' + (e && e.stack || e)); return null; }
    },
    keys: () => pinKeys.slice()
  };
  function pushPins() {
    if (!RR.api || !RR.api.pinData) return;
    for (const k of pinKeys) {
      const c = RR.pins.card(k) || { title: '', idle: 'Nothing to show' };
      const s = JSON.stringify(c);
      if (pinLast[k] === s) continue;
      pinLast[k] = s;
      RR.api.pinData(k, c);
    }
  }
  function showPinState(keys) {
    pinKeys = Array.isArray(keys) ? keys.map(String) : [];
    for (const k of Object.keys(pinLast)) delete pinLast[k]; // a pin opened or reloaded: send everything again
    RR.$$('[data-pin]').forEach(b => b.setAttribute('aria-pressed', String(pinKeys.includes(b.dataset.pin))));
    pushPins();
    RR.emit('pins', RR.pins.keys());
  }
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-pin]');
    if (!b) return;
    e.preventDefault(); // a pin button inside <summary> must not open or close the card
    RR.pins.toggle(b.dataset.pin, b.dataset.pinTitle);
  });

  // ---- number boxes: only what the box can hold ----
  // A number box reads "29e" as empty (so it counted as 0 while still showing 29e). Block the keys that
  // make such values: e/E and + always, - when the box can't go below 0, . and , when it takes whole numbers.
  const wholeOnly = el => { const s = el.getAttribute('step'); return !s || s === '1'; };
  const noMinus = el => { const m = el.getAttribute('min'); return m !== null && Number(m) >= 0; };
  document.addEventListener('keydown', e => {
    const el = e.target;
    if (!el || el.tagName !== 'INPUT' || el.type !== 'number' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^[eE+]$/.test(e.key) || (e.key === '-' && noMinus(el)) || ((e.key === '.' || e.key === ',') && wholeOnly(el))) e.preventDefault();
  }, true);
  document.addEventListener('paste', e => {
    const el = e.target;
    if (!el || el.tagName !== 'INPUT' || el.type !== 'number') return;
    const t = (e.clipboardData && e.clipboardData.getData('text')) || '';
    const clean = wholeOnly(el) ? t.replace(/[^\d]/g, '') : t.replace(/[^\d.]/g, '');
    if (clean === t.trim()) return;
    e.preventDefault();
    el.value = clean;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, true);

  // ---- tabs ----
  RR.tabs = {
    current: null,
    show(name) {
      const tabs = RR.$$('#tabs [data-tab]');
      if (!tabs.some(b => b.dataset.tab === name)) name = tabs[0] && tabs[0].dataset.tab;
      for (const b of tabs) {
        const on = b.dataset.tab === name;
        b.setAttribute('aria-selected', String(on));
        const sec = document.getElementById('tab-' + b.dataset.tab);
        if (sec) sec.hidden = !on;
      }
      RR.tabs.current = name;
      RR.store.set('tab', name);
      const main = RR.$('#main'); if (main) main.scrollTop = 0;
      RR.emit('tab', name);
    }
  };

  // ---- modules and boot ----
  const mods = [], ticks = [];
  RR.module = (name, init) => mods.push({ name, init });
  RR.tick = fn => ticks.push(fn);
  const runTicks = () => { for (const fn of ticks) { try { fn(); } catch (e) { console.error('tick: ' + (e && e.stack || e)); } } };
  RR.boot = () => {
    for (const m of mods) {
      try { m.init(); } catch (e) { console.error('module ' + m.name + ': ' + (e && e.stack || e)); }
    }
    const tabBar = RR.$('#tabs');
    if (tabBar) tabBar.addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) RR.tabs.show(b.dataset.tab); });
    RR.tabs.show(RR.store.get('tab', 'wipe'));
    checkTimers();
    runTicks();
    if (RR.api && RR.api.onPins) RR.api.onPins(showPinState);
    if (RR.api && RR.api.pinList) RR.api.pinList().then(showPinState).catch(() => {});
    setInterval(() => { checkTimers(); runTicks(); pushPins(); }, 500);
  };
})();
