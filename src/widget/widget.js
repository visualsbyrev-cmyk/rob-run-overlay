'use strict';
// Stream widget: listens to the overlay's local server and shows its timers. Text only goes in via textContent.
(() => {
  const $ = id => document.getElementById(id);
  const root = $('w');
  let last = 0;

  function render(s) {
    if (!s || typeof s !== 'object' || !s.wipe) return;
    last = Date.now();
    const o = s.opts || {}, show = o.show || {};
    document.documentElement.style.fontSize = (16 * (Number(o.scale) || 1)) + 'px';
    root.className = 'w ' + (o.layout === 'stack' ? 'stack' : 'row');

    $('wa').textContent = s.wipe.a || '';
    $('wb').textContent = s.wipe.b || '';
    $('wipe').hidden = !show.wipe || !(s.wipe.a || s.wipe.b);

    const city = s.city || {};
    $('ct').textContent = city.on ? city.text : '40:00';
    $('cbar').style.width = ((city.on ? city.frac : 1) * 100) + '%';
    $('city').className = 'pl city' + (city.on ? (city.cls ? ' ' + city.cls : '') : ' idle');
    $('city').hidden = !show.city;

    const next = s.next || {};
    $('nl').textContent = next.label || '';
    $('nt').textContent = next.text || '';
    $('next').hidden = !show.next || !next.label;

    $('st').textContent = s.step || '';
    $('step').hidden = !show.step || !s.step;

    root.hidden = [...root.children].every(c => c.hidden);
  }

  const es = new EventSource('/events');
  es.onmessage = e => { try { render(JSON.parse(e.data)); } catch { /* ignore a bad message */ } };
  // the overlay sends an update every second; if it stops (app closed), hide the widget
  setInterval(() => { if (Date.now() - last > 10000) root.hidden = true; }, 2000);
})();
