'use strict';
// Glass look unless Classic is on (main.js passes ?theme=)
if (new URLSearchParams(location.search).get('theme') !== 'classic') document.documentElement.classList.add('glass');
// A pinned card. The overlay window sends the card; timers count down here so they stay smooth.
// All text goes in with textContent. The kind of card comes from its key (?key=timer:grow-1 etc.).
(() => {
  const $ = id => document.getElementById(id);
  const q = new URLSearchParams(location.search);
  const KEY = q.get('key') || '';
  const startTitle = q.get('title') || '';
  const pad = n => String(n).padStart(2, '0');
  const dur = ms => {
    const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return h ? `${h}:${pad(m)}:${pad(x)}` : `${pad(m)}:${pad(x)}`;
  };
  const clock = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const ago = ms => { const m = Math.floor(ms / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ${m % 60} min ago`; };

  // icons (Material Icons shapes, Apache 2.0)
  const P = {
    city: 'M15 11V5l-3-3-3 3v2H3v14h18V11h-6zm-8 8H5v-2h2v2zm0-4H5v-2h2v2zm0-4H5V9h2v2zm6 8h-2v-2h2v2zm0-4h-2v-2h2v2zm0-4h-2V9h2v2zm0-4h-2V5h2v2zm6 12h-2v-2h2v2zm0-4h-2v-2h2v2z',
    grow: 'M17 8C8 10 5.9 16.2 3.8 21.3l1.9.7.9-2.3c.5.2 1 .3 1.4.3C19 20 22 3 22 3c-1 2-8 2.3-13 3.3S2 11.5 2 13.5s1.8 3.8 1.8 3.8C7 8 17 8 17 8z',
    reactor: 'M19.8 18.4 14 10.67V6.5l1.35-1.69c.26-.33.03-.81-.39-.81H9.04c-.42 0-.65.48-.39.81L10 6.5v4.17L4.2 18.4c-.49.66-.02 1.6.8 1.6h14c.82 0 1.29-.94.8-1.6z',
    freezer: 'M22 11h-4.17l3.24-3.24-1.41-1.42L15 11h-2V9l4.66-4.66-1.42-1.41L13 6.17V2h-2v4.17L7.76 2.93 6.34 4.34 11 9v2H9L4.34 6.34 2.93 7.76 6.17 11H2v2h4.17l-3.24 3.24 1.41 1.42L9 13h2v2l-4.66 4.66 1.42 1.41L11 17.83V22h2v-4.17l3.24 3.24 1.42-1.41L13 15v-2h2l4.66 4.66 1.41-1.42L17.83 13H22z',
    workshop: 'M20 2H4c-1 0-2 .9-2 2v3.01c0 .72.43 1.34 1 1.69V20c0 1.1 1.1 2 2 2h14c.9 0 2-.9 2-2V8.7c.57-.35 1-.97 1-1.69V4c0-1.1-1-2-2-2zm-5 12H9v-2h6v2zm5-7H4V4l16-.02V7z',
    heist: 'M20 6h-4V4c0-1.11-.89-2-2-2h-4c-1.11 0-2 .89-2 2v2H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-6 0h-4V4h4v2z',
    next: 'M19 3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.11 0 2-.9 2-2V5c0-1.1-.89-2-2-2zm-9 14-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z',
    money: 'M11.8 10.9c-2.27-.59-3-1.2-3-2.15 0-1.09 1.01-1.85 2.7-1.85 1.78 0 2.44.85 2.5 2.1h2.21c-.07-1.72-1.12-3.3-3.21-3.81V3h-3v2.16c-1.94.42-3.5 1.68-3.5 3.61 0 2.31 1.91 3.46 4.7 4.13 2.5.6 3 1.48 3 2.41 0 .69-.49 1.79-2.7 1.79-2.06 0-2.87-.92-2.98-2.1h-2.2c.12 2.19 1.76 3.42 3.68 3.83V21h3v-2.15c1.95-.37 3.5-1.5 3.5-3.55 0-2.84-2.43-3.81-4.7-4.4z',
    plan: 'M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z',
    clock: 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z'
  };
  // per kind: icon, chip while running, chip when done
  const KIND = (() => {
    const id = KEY.startsWith('timer:') ? KEY.slice(6) : '';
    if (id === 'city') return { ico: 'city', run: 'In the city', done: 'Time up', drain: true, sideCap: 'Out by' };
    if (/^grow-/.test(id)) return { ico: 'grow', run: 'Growing', done: 'Harvest', sideCap: 'Ready at' };
    if (/^reactor-/.test(id)) return { ico: 'reactor', run: 'Cooking', done: 'Collect', sideCap: 'Ready at' };
    if (id === 'freezer') return { ico: 'freezer', run: 'Freezing', done: 'Collect', sideCap: 'Ready at' };
    if (/^workshop-/.test(id)) return { ico: 'workshop', run: 'Repacking', done: 'Collect', sideCap: 'Ready at' };
    if (id) return { ico: 'clock', run: 'Running', done: 'Ready', sideCap: 'Ready at' };
    if (KEY.startsWith('heist:')) return { ico: 'heist', words: true };
    if (KEY === 'next') return { ico: 'next', words: true };
    if (KEY === 'advisor:plan') return { ico: 'plan', words: true };
    if (KEY.startsWith('advisor')) return { ico: 'money', words: true };
    return { ico: 'clock', words: true };
  })();
  $('ico').innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${P[KIND.ico] || P.clock}"/></svg>`; // our own constant

  $('title').textContent = startTitle;
  document.title = startTitle || 'Rob Run pin';
  let card = null, wasDone = null;

  const setText = (id, t) => { const el = $(id); if (el.textContent !== t) el.textContent = t; };
  function paint() {
    const c = card || {};
    const timed = Number.isFinite(c.end) && c.end > 0;
    const now = Date.now();
    const left = timed ? c.end - now : null;
    let cls = c.cls || '', big = c.big || '', chip = '', side = null, sub = c.sub || '';
    if (timed) {
      const done = left <= 0;
      if (done) {
        big = KIND.drain ? 'Time up' : 'Ready';
        cls = KIND.drain ? 'danger' : 'lime';
        chip = KIND.done || 'Ready';
        sub = (KIND.drain ? 'Ran out ' : 'Ready ') + ago(now - c.end);
      } else {
        big = dur(left);
        const [warn, danger] = c.warnAt || [];
        cls = danger && left <= danger ? 'danger' : warn && left <= warn ? 'warn' : '';
        chip = KIND.run || 'Running';
        side = [KIND.sideCap || 'Ready at', clock(c.end)];
      }
      // a timer that just finished while pinned glows for a few seconds
      if (wasDone === false && done) { const el = $('card'); el.classList.remove('fresh'); void el.offsetWidth; el.classList.add('fresh'); }
      wasDone = done;
    } else if (!big && c.idle) { big = c.idle; cls = 'idle'; chip = KIND.words ? '' : 'Idle'; }
    $('card').className = 'card' + (cls ? ' ' + cls : '') + (KIND.words && !timed ? ' words' : '') + ($('card').classList.contains('fresh') ? ' fresh' : '');
    setText('big', big);
    setText('chip', chip);
    $('chip').hidden = !chip;
    $('side').hidden = !side;
    if (side) { setText('sidecap', side[0]); setText('sideval', side[1]); }
    setText('sub', sub);
    const showBar = timed && c.dur > 0;
    $('bar').hidden = !showBar;
    if (showBar) {
      const f = Math.min(1, Math.max(0, left / c.dur));
      // the city timer drains (time left); everything else fills up toward ready, like the Timers tab
      $('fill').style.width = ((KIND.drain ? f : 1 - f) * 100).toFixed(2) + '%';
    }
  }

  function render(c) {
    card = c;
    const title = (c && c.title) || startTitle;
    setText('title', title);
    document.title = title || 'Rob Run pin';
    setText('text', (c && c.text) || '');
    const box = $('secs');
    box.textContent = '';
    for (const s of (c && c.sections) || []) {
      const d = document.createElement('div');
      d.className = 'sec';
      if (s.cap) { const h = document.createElement('span'); h.className = 'cap'; h.textContent = s.cap; d.appendChild(h); }
      const l = document.createElement(s.ordered ? 'ol' : 'ul');
      for (const it of s.items || []) { const li = document.createElement('li'); li.textContent = it; l.appendChild(li); }
      d.appendChild(l);
      box.appendChild(d);
    }
    paint();
  }

  $('x').addEventListener('click', () => { if (window.pin) window.pin.close(); });
  if (window.pin) window.pin.onCard(render);
  setInterval(paint, 250);
  paint();
})();
