'use strict';
// A pinned card. The overlay window sends the card; timers count down here so they stay smooth.
// All text goes in with textContent.
(() => {
  const $ = id => document.getElementById(id);
  const pad = n => String(n).padStart(2, '0');
  const dur = ms => {
    const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
    return h ? `${h}:${pad(m)}:${pad(x)}` : `${pad(m)}:${pad(x)}`;
  };
  const startTitle = new URLSearchParams(location.search).get('title') || '';
  $('title').textContent = startTitle;
  document.title = startTitle || 'Rob Run pin';
  let card = null;

  function paint() {
    const c = card || {};
    const timed = Number.isFinite(c.end) && c.end > 0;
    const left = timed ? c.end - Date.now() : null;
    let cls = c.cls || '';
    let big = c.big || '';
    if (timed) {
      if (left <= 0) { big = 'Ready'; cls = 'lime'; }
      else {
        big = dur(left);
        const [warn, danger] = c.warnAt || [];
        if (danger && left <= danger) cls = 'danger';
        else if (warn && left <= warn) cls = 'warn';
      }
    } else if (!big && c.idle) { big = c.idle; cls = 'idle'; }
    $('card').className = 'card' + (cls ? ' ' + cls : '');
    if ($('big').textContent !== big) $('big').textContent = big;
    const showBar = timed && c.dur > 0;
    $('bar').hidden = !showBar;
    if (showBar) $('fill').style.width = (Math.min(1, Math.max(0, left / c.dur)) * 100).toFixed(2) + '%';
  }

  function render(c) {
    card = c;
    const title = (c && c.title) || startTitle;
    $('title').textContent = title;
    document.title = title || 'Rob Run pin';
    $('sub').textContent = (c && c.sub) || '';
    $('text').textContent = (c && c.text) || '';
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
