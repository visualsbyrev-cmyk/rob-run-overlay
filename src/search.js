'use strict';
// Quick search: a command palette over the top of the window. Opens with Ctrl+K, the header button,
// or the 'search' global hotkey (RR.on('search:open')). The index is built each time it opens, from the
// modules' data globals (RR_PRICES, RR_KEYS, RR_PHASES) and, where a module keeps its data private
// (guide, timers, more, settings), from the rendered tabs. Text goes through RR.esc; no inline styles
// or handlers (strict CSP). Typing in the box never reaches the page's other key handlers.
(() => {
  const { $, $$, esc } = RR;
  const LIMIT = 30;
  const KIND_RANK = { Action: 0, Price: 1, Car: 2, Heist: 3, Part: 4, Key: 5, Research: 6, Timer: 7, Tool: 8, Step: 9, Setting: 10 };
  // a query word also matches these phrases
  const ALIAS = {
    lambo: ['buletti'],
    uv: ['uv lamp'],
    chem: ['chemical laboratory', 'chemical reactor', 'reactor', 'chem lab'],
    bench: ['contraband workbench', 'workshop', 'workshops']
  };
  const SEARCH_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" fill-rule="evenodd" d="M10 3a7 7 0 0 1 5.6 11.2l5.1 5.1-1.4 1.4-5.1-5.1A7 7 0 1 1 10 3zm0 2a5 5 0 1 0 0 10 5 5 0 0 0 0-10z"/></svg>';

  // lower case, accents and apostrophes dropped, every other punctuation mark becomes a space
  const norm = s => String(s == null ? '' : s).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const txt = el => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
  const q1 = (root, sel) => (root ? root.querySelector(sel) : null);
  const qa = (root, sel) => (root ? [...root.querySelectorAll(sel)] : []);
  const byId = id => document.getElementById(id);
  const fire = (el, type) => el.dispatchEvent(new Event(type, { bubbles: true }));

  // ---------- going to a result ----------
  function settingsOpen(on) {
    const s = byId('settings'), b = byId('setbtn');
    if (!s || s.hidden === !on) return;
    if (b) b.click(); else s.hidden = !on; // app.js keeps aria-expanded and compact mode in step
  }
  function tab(name) {
    settingsOpen(false);
    if (RR.tabs.current !== name) RR.tabs.show(name);
  }
  const flashT = new WeakMap();
  function flash(el) {
    el.classList.remove('sr-flash');
    void el.offsetWidth; // restart the animation
    el.classList.add('sr-flash');
    clearTimeout(flashT.get(el));
    flashT.set(el, setTimeout(() => el.classList.remove('sr-flash'), 1900));
  }
  // open any <details> around el (or el itself), scroll it into view inside #main (tools.js jumpTo math), flash it.
  // scrollEl: scroll to that instead (e.g. a heading or filter box above), as long as el still fits on screen.
  function reveal(el, scrollEl) {
    if (!el) return false;
    for (let d = el.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) d.open = true;
    if (!el.getClientRects().length) return false; // still not shown (e.g. "Hide done")
    const main = byId('main');
    const jump = to => { main.scrollTop = to.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop - 16; };
    if (main && main.contains(el)) {
      jump(scrollEl && scrollEl.getClientRects().length && main.contains(scrollEl) ? scrollEl : el);
      if (el.getBoundingClientRect().bottom > main.getBoundingClientRect().bottom) jump(el);
    } else el.scrollIntoView({ block: 'nearest' });
    flash(el);
    return true;
  }
  const timerState = id => {
    const left = RR.timers.left(id);
    return left == null ? 'Idle' : left > 0 ? `Running · ${RR.dur(left)} left` : 'Ready';
  };

  // ---------- the index ----------
  function entry(kind, title, o) {
    const e = Object.assign({ kind, title: String(title), sub: '', meta: [], tick: null, keys: '', go: () => {} }, o);
    e.t = norm(e.title);
    e.k = norm(`${kind} ${e.sub} ${e.keys}`);
    return e;
  }

  function addActions(add) {
    const city = RR.timers.left('city');
    add('Action', 'Start city timer', {
      sub: city == null ? 'Same as the city timer hotkey' : `Restarts it · ${RR.dur(city)} left now`,
      keys: 'go begin restart looty bay 40 min',
      go: () => {
        tab('timers');
        const before = RR.timers.get('city');
        RR.emit('hotkey', 'timer'); // timers.js starts it exactly as the global hotkey does
        if (RR.timers.get('city') === before) { const b = byId('tstart'); if (b) b.click(); }
        reveal(byId('tm-city'));
      }
    });
    if (RR.pins) {
      add('Action', 'Pin city timer', {
        sub: RR.pins.isOpen('timer:city') ? 'Already pinned' : 'Small always-on-top card',
        keys: 'pin card float window', go: () => RR.pins.open('timer:city', 'City timer')
      });
    }
    add('Action', 'Dashboard mode', {
      sub: 'Second-monitor dashboard', keys: 'dash monitor second screen display',
      go: () => { if (RR.api && RR.api.setDash) RR.api.setDash(true); }
    });
    add('Action', 'Compact mode', {
      sub: 'Thin strip with the essentials', keys: 'compact small strip mini',
      go: () => { const b = byId('compbtn'); if (b && !document.body.classList.contains('compact')) b.click(); }
    });
  }

  function addPrices(add) {
    const P = window.RR_PRICES || [];
    const cats = [...new Set(P.map(p => p.cat))];
    const order = cats.flatMap(c => P.filter(p => p.cat === c)); // the Info tab's row order
    for (const p of P) {
      const meta = [];
      if (p.r != null) meta.push({ t: 'R ' + RR.money(p.r), dim: true });
      if (p.b != null) meta.push({ t: 'B ' + RR.money(p.b) });
      if (p.s != null) meta.push({ t: 'S ' + RR.money(p.s) });
      const sub = [p.cat, p.tier, p.at ? 'at the ' + p.at : '', meta.length ? '' : p.note].filter(Boolean).join(' · ');
      const idx = order.indexOf(p);
      add('Price', p.n, {
        sub, meta, keys: p.note,
        go: () => {
          tab('info');
          const all = q1(byId('tab-info'), '.tl-filt [data-cat=""]');
          if (all && all.getAttribute('aria-pressed') !== 'true') all.click(); // drop a category filter
          const ps = byId('tl-ps');
          if (ps) { ps.value = p.n; fire(ps, 'input'); }
          const rows = qa(byId('tab-info'), '.tl-pr'), name = r => txt(q1(r, '.tl-pn'));
          let row = rows[idx];
          if (!row || name(row) !== p.n) row = rows.find(r => name(r) === p.n);
          reveal(row || ps, ps);
        }
      });
    }
  }

  const KEY_T = { room: 'Room key', safe: 'Safe key', keycard: 'Keycard', id: 'ID card', barter: 'Barter item', tool: 'Tool' };
  function addKeys(add) {
    const K = window.RR_KEYS || [];
    for (const k of K) {
      const n = K.filter(x => x.type === k.type).indexOf(k);
      add('Key', k.place, {
        sub: [KEY_T[k.type] || k.type, k.opens, k.tier].filter(Boolean).join(' · '),
        meta: k.fence != null ? [{ t: 'Fence ' + RR.money(k.fence) }] : [],
        keys: `${k.note || ''} ${k.game || ''} ${k.type === 'tool' ? '' : 'key'}`,
        go: () => {
          tab('info');
          const row = () => qa(byId('tab-info'), `.tl-kg[data-kg="${CSS.escape(k.type)}"] .tl-kr`)[n];
          let r = row();
          const ks = byId('tl-ks');
          if (ks && (!r || r.closest('[hidden]'))) { ks.value = ''; fire(ks, 'input'); r = row(); }
          reveal(r || byId('tl-keys'));
        }
      });
    }
  }

  function addGuide(add) {
    const root = byId('tab-guide');
    if (!root) return;
    for (const d of qa(root, 'details.gd-h')) {
      const id = d.id;
      add('Heist', txt(q1(d, '.gd-hn')), {
        sub: qa(d, '.gd-chips .chip').map(txt).join(' · '),
        keys: txt(q1(d, '.gd-hb')).slice(0, 800),
        go: () => { tab('guide'); reveal(byId(id)); }
      });
    }
    for (const c of qa(root, '.gd-car')) {
      const name = c.dataset.n || txt(q1(c, '.gd-cn'));
      const chips = qa(c, '.gd-cchips .chip').map(txt);
      add('Car', name, {
        sub: [chips[0], txt(q1(c, '.gd-pick'))].filter(Boolean).join(' · '),
        meta: chips.slice(1).map(t => ({ t })),
        keys: `${txt(q1(c, '.gd-cnote'))} ${txt(q1(c, '.gd-cmeta'))} car vehicle`,
        go: () => {
          tab('guide');
          const el = qa(byId('tab-guide'), '.gd-car').find(x => (x.dataset.n || txt(q1(x, '.gd-cn'))) === name);
          if (el && el.hidden) { const all = q1(byId('tab-guide'), '.gd-filt [data-tier=""]'); if (all) all.click(); }
          reveal(el);
        }
      });
    }
    for (const p of qa(root, '.gd-pr')) {
      const name = txt(q1(p, '.gd-pt b'));
      const chips = qa(p, '.gd-pchips .chip').map(txt);
      add('Part', name, {
        sub: [txt(q1(p.closest('.gd-pg'), '.gd-pgn')), chips[0]].filter(Boolean).join(' · '),
        meta: chips.slice(1).map((t, i) => ({ t, dim: i === 0 })),
        keys: `${txt(q1(p, '.gd-pfx'))} car part`,
        go: () => { tab('guide'); reveal(qa(byId('tab-guide'), '.gd-pr').find(x => txt(q1(x, '.gd-pt b')) === name)); }
      });
    }
  }

  function addSteps(add) {
    const P = window.RR_PHASES || [];
    const saved = (RR.store.get('wipe-v1', {}) || {}).done || {};
    for (const ph of P) {
      const isDone = i => { const box = q1(byId('i-' + i.id), 'input'); return box ? box.checked : !!saved[i.id]; };
      const n = ph.items.filter(isDone).length;
      add('Step', ph.name, {
        sub: `Wipe phase · ${ph.w} · ${n}/${ph.items.length} done`, keys: ph.keep ? "don't sell " + ph.keep : '',
        go: () => { tab('wipe'); const d = byId('p-' + ph.id); reveal(d, d); }
      });
      for (const i of ph.items) {
        add('Step', i.t, {
          sub: ph.name, tick: isDone(i), meta: i.c ? [{ t: i.c }] : [], keys: [i.d, i.g, ph.w].filter(Boolean).join(' '),
          go: () => { tab('wipe'); if (!reveal(byId('i-' + i.id))) reveal(byId('p-' + ph.id)); }
        });
      }
    }
    for (const li of qa(byId('mo-llist'), 'li')) { // More tab: log-off checklist
      const id = li.id, box = q1(li, 'input');
      add('Step', txt(q1(li, '.tx b')), {
        sub: 'Log-off checklist', tick: box ? box.checked : null, keys: `${txt(q1(li, '.tx .d'))} log off logoff`,
        go: () => { tab('more'); reveal(byId(id)); }
      });
    }
  }

  const TIMERS = [
    ['City timer', '#tm-city', 'city', 'looty bay 40 min leave extract city'],
    ['Grow room 1', '[data-r="g1"]', 'grow-1', 'grow rooms harvest bushes fan pump uv lamp plants'],
    ['Grow room 2', '[data-r="g2"]', 'grow-2', 'grow rooms harvest bushes fan pump uv lamp plants'],
    ['Reactor 1', '[data-r="r1"]', 'reactor-1', 'chem lab chemical laboratory batch trays'],
    ['Reactor 2', '[data-r="r2"]', 'reactor-2', 'chem lab chemical laboratory batch trays'],
    ['Industrial freezer', '[data-r="fz"]', 'freezer', 'chem lab chemical laboratory freeze'],
    ['Workshop 1', '[data-r="w1"]', 'workshop-1', 'contraband benches workbench repack crates label printer'],
    ['Workshop 2', '[data-r="w2"]', 'workshop-2', 'contraband benches workbench repack crates label printer'],
    ['Bush route', '[data-sec="bush"]', null, 'bush respawn route stops plants loot']
  ];
  function addTimers(add) {
    const root = byId('tab-timers');
    if (!root) return;
    for (const [title, sel, id, keys] of TIMERS) {
      const el = q1(root, sel);
      if (!el) continue;
      add('Timer', title, {
        sub: id ? timerState(id) : txt(q1(root, '[data-r="bsum"]')) || 'Timers tab',
        keys,
        go: () => {
          tab('timers');
          const t = q1(byId('tab-timers'), sel);
          const h = t && !id && t.previousElementSibling && t.previousElementSibling.matches('.tm-h') ? t.previousElementSibling : null;
          reveal(t, h);
        }
      });
    }
  }

  // [tab, element id, title, keywords, live detail]
  const TOOLS = [
    ['calc', 'ad-adv', 'What to buy next', 'advisor payback best buy purchase income', () => txt($('#ad-best .ad-bn'))],
    ['calc', 'tl-sell', 'Sell-run calculator', 'sell run fence smuggler notoriety cargo cap', () => { const v = txt($('#tl-gt')); return v ? 'Total ' + v : ''; }],
    ['calc', 'tl-jail', 'Jail time estimator', 'jail sentence years cap unlocks laundered', () => txt($('#tl-jy'))],
    ['calc', 'tl-raid', 'Raid calculator', 'raid defense planner fuses base fence', () => { const v = txt($('#tl-rr')); return v ? v + ' points to your grow room' : ''; }],
    ['calc', 'tl-dec', 'Decoder mix', 'raid decoders points legendary epic uncommon', null],
    ['info', 'tl-prices', 'Price lookup', 'prices research buy sell cost', null],
    ['info', 'tl-keys', 'Keys reference', 'keys keycards safes rooms id cards', null],
    ['guide', 'gd-heists', 'Heists', 'heist routes payouts', null],
    ['guide', 'gd-cars', 'Car comparison', 'cars vehicles speed cargo trunk', null],
    ['guide', 'gd-parts', 'Car parts', 'parts ecu turbo racks trunk bags', null],
    ['more', 'mo-h1', 'Log-off checklist', 'log off logoff safe quit', () => txt($('#mo-lcount'))],
    ['more', 'mo-h2', 'Wipe history', 'past wipes years money notes', () => { const v = txt($('#mo-t-n')); return v ? v + ' logged' : ''; }],
    ['more', 'mo-h3', 'Patch notes', 'kefir steam updates announcements', null]
  ];
  const TAB_T = { calc: 'Calc', info: 'Info', guide: 'Guide', more: 'More' };
  function addTools(add) {
    for (const [t, id, title, keys, live] of TOOLS) {
      if (!byId(id)) continue;
      let extra = '';
      try { extra = live ? live() : ''; } catch { extra = ''; }
      add('Tool', title, {
        sub: [TAB_T[t], extra].filter(Boolean).join(' · '), keys,
        go: () => { tab(t); const el = byId(id); reveal(el && (el.closest('.mo-sec') || el)); }
      });
    }
  }

  // [title, selector, keywords]; checkboxes show On/Off, sliders their value
  const SETTINGS = [
    ['Opacity', 'label[for="op"]', 'transparent see through window'],
    ['Text size', 'label[for="zoom"]', 'zoom font scale bigger smaller'],
    ['Colorblind-friendly colors', '#cb', 'colour color blind palette'],
    ['Sounds', '#snd', 'beep audio mute'],
    ['Windows notifications', '#toast', 'toast popup notify'],
    ['Bring the overlay back when a timer finishes', '#showdone', 'show finished'],
    ["Load Kefir's patch notes", '#pnotes', 'steam patch notes'],
    ['Patch note alerts', '#palert', 'alert new patch'],
    ['Spoken alerts (voice)', '#voice', 'voice speech speak elevenlabs'],
    ['Voice volume', 'label[for="vol"]', 'voice loudness'],
    ['Compact mode shows', '#settings .cshow', 'compact strip'],
    ['Click-through', '#ctbtn', 'click through mouse'],
    ['Lock position', '#lockbtn', 'lock move drag window'],
    ['Snap to a corner', '#settings .snap', 'corner position window'],
    ['Hotkeys', '#keys', 'shortcuts keyboard keys global'],
    ['Stream widget (OBS)', '#wdg', 'obs stream browser source'],
    ['Game log (beta)', '#autolog', 'player log auto city timer'],
    ['Restart grow timers from the game log', '#autogrow', 'game log auto grow'],
    ['Check for updates', '#updcheck', 'updates version'],
    ["What's new", '#wnbtn', 'changelog version']
  ];
  function addSettings(add) {
    const panel = byId('settings');
    if (!panel) return;
    for (const [title, sel, keys] of SETTINGS) {
      const el = $(sel);
      if (!el || el.hidden) continue;
      let sub = 'Settings';
      if (el.matches('input[type=checkbox]')) sub += el.checked ? ' · On' : ' · Off';
      const out = el.matches('label') ? q1(el, 'output') : null;
      if (out && txt(out)) sub += ' · ' + txt(out);
      add('Setting', title, {
        sub, keys: keys + ' settings',
        go: () => {
          settingsOpen(true);
          const t = $(sel);
          reveal(t && (t.closest('label') || t));
        }
      });
    }
  }

  // the Shipments research tree (research-data.js): opens the research planner on that item
  function addResearch(add) {
    if (!RR.research) return;
    for (const n of window.RR_RESEARCH || []) {
      const meta = [{ t: 'R ' + RR.money(n.r || 0), dim: true }];
      if (n.b != null) meta.push({ t: 'B ' + RR.money(n.b) });
      const req = [n.jail ? `${n.jail} jail yrs` : '', n.lvl ? `level ${n.lvl}` : ''].filter(Boolean).join(', ');
      add('Research', n.n, {
        sub: [n.branch, req ? 'needs ' + req : '', n.what].filter(Boolean).join(' · '),
        meta, keys: 'research shipments unlock tree path ' + n.branch,
        go: () => RR.research.show(n.id)
      });
    }
  }

  const SOURCES = [addActions, addPrices, addKeys, addGuide, addSteps, addTimers, addTools, addSettings, addResearch];
  function buildIndex() {
    const out = [];
    const add = (kind, title, o) => { if (title) out.push(entry(kind, title, o)); };
    for (const fn of SOURCES) {
      try { fn(add); } catch (e) { console.warn('search index (' + fn.name + '): ' + (e && e.stack || e)); }
    }
    return out;
  }

  // ---------- matching: every word must match; whole word > word prefix > substring > keyword ----------
  function phrase(e, p) {
    const T = ' ' + e.t + ' ';
    if (T.includes(' ' + p + ' ')) return 5;
    if (T.includes(' ' + p)) return 4;
    if (e.t.includes(p)) return 2;
    if ((' ' + e.k).includes(' ' + p)) return 1.5;
    if (e.k.includes(p)) return 0.8;
    return 0;
  }
  function search(idx, query) {
    const words = norm(query).split(' ').filter(Boolean);
    if (!words.length) return idx.filter(e => e.kind === 'Action' || e.kind === 'Tool').slice(0, LIMIT);
    const alts = w => [w, ...(ALIAS[w] || [])];
    const whole = words.join(' ');
    const scored = [];
    for (const e of idx) {
      let s = 0;
      for (const w of words) {
        let best = 0;
        for (const a of alts(w)) best = Math.max(best, phrase(e, a));
        if (!best) { s = 0; break; }
        s += best;
      }
      if (!s) continue;
      if (alts(words[0]).some(a => e.t.startsWith(a))) s += 1;
      if (e.t === whole) s += 3;
      s -= e.t.length / 60; // shorter titles first
      scored.push({ e, s });
    }
    scored.sort((a, b) => b.s - a.s || KIND_RANK[a.e.kind] - KIND_RANK[b.e.kind] || a.e.title.localeCompare(b.e.title));
    return scored.slice(0, LIMIT).map(x => x.e);
  }

  // ---------- the palette ----------
  let back = null, panel = null, input = null, list = null, count = null, btn = null;
  let isOpen = false, via = '', chosen = false, lastFocus = null, index = [], results = [], sel = 0;

  function rowHTML(e, i) {
    const meta = e.meta.map(m => `<span class="chip sr-m${m.dim ? ' dim' : ''}">${esc(m.t)}</span>`).join('');
    const tick = e.tick == null ? '' : `<span class="sr-tk${e.tick ? ' sr-on' : ''}" aria-hidden="true"></span>`;
    const sub = (e.tick == null ? '' : e.tick ? 'Done · ' : 'To do · ') + e.sub;
    return `<li class="sr-row" role="option" id="sr-o${i}" data-i="${i}" aria-selected="${i === sel}">` +
      `<span class="chip sr-k sr-k-${esc(e.kind.toLowerCase())}">${esc(e.kind)}</span><b class="sr-t">${esc(e.title)}</b>${tick}` +
      `<span class="sr-s">${esc(sub)}${meta}</span></li>`;
  }
  function render() {
    results = search(index, input.value);
    sel = 0;
    list.innerHTML = results.length ? results.map(rowHTML).join('')
      : '<li class="sr-empty" role="presentation">Nothing matches. Try fewer words.</li>';
    list.scrollTop = 0;
    count.textContent = input.value.trim() ? `${results.length}${results.length === LIMIT ? '+' : ''} found` : 'Actions and tools';
    mark();
  }
  function mark() {
    for (const li of list.querySelectorAll('.sr-row')) li.setAttribute('aria-selected', String(Number(li.dataset.i) === sel));
    const cur = byId('sr-o' + sel);
    if (cur) { input.setAttribute('aria-activedescendant', cur.id); cur.scrollIntoView({ block: 'nearest' }); }
    else input.removeAttribute('aria-activedescendant');
  }
  function move(d) {
    if (!results.length) return;
    sel = Math.abs(d) > 1 ? Math.min(results.length - 1, Math.max(0, sel + d)) : (sel + d + results.length) % results.length;
    mark();
  }

  function open(how) {
    if (document.body.classList.contains('compact')) { const c = byId('compbtn'); if (c) c.click(); }
    if (!isOpen) lastFocus = document.activeElement;
    via = how || 'keys';
    chosen = false;
    isOpen = true;
    index = buildIndex();
    back.hidden = false;
    if (btn) btn.setAttribute('aria-expanded', 'true');
    render(); // the last query stays, selected, so typing replaces it
    input.focus();
    input.select();
  }
  function close(reason) {
    if (!isOpen) return;
    isOpen = false;
    back.hidden = true;
    if (btn) btn.setAttribute('aria-expanded', 'false');
    if (reason === 'esc' && via === 'hotkey' && !chosen) {
      RR.api && RR.api.blur && RR.api.blur(); // opened from the game: hand focus back to it
    } else if (reason !== 'choose' && lastFocus && lastFocus.isConnected && lastFocus !== document.body && lastFocus.focus) {
      lastFocus.focus({ preventScroll: true });
    }
    lastFocus = null;
  }
  function choose(i) {
    const e = results[i];
    if (!e) return;
    chosen = true;
    close('choose');
    try { e.go(); } catch (err) { console.error('search: ' + (err && err.stack || err)); }
  }

  function onKey(e) {
    e.stopPropagation(); // nothing typed here reaches the page's other key handlers
    if (e.isComposing) return;
    const k = e.key;
    if (k === 'ArrowDown' || k === 'ArrowUp') { e.preventDefault(); move(k === 'ArrowDown' ? 1 : -1); }
    else if (k === 'PageDown' || k === 'PageUp') { e.preventDefault(); move(k === 'PageDown' ? 6 : -6); }
    else if (k === 'Enter') { e.preventDefault(); choose(sel); }
    else if (k === 'Escape') { e.preventDefault(); close('esc'); }
    else if (k === 'Tab') { e.preventDefault(); input.focus(); } // focus stays in the box
    else if (e.ctrlKey && e.code === 'KeyK') { e.preventDefault(); input.select(); }
  }

  RR.module('search', () => {
    back = document.createElement('div');
    back.className = 'sr-back';
    back.hidden = true;
    back.innerHTML = `<div class="sr-panel" role="dialog" aria-modal="true" aria-label="Quick search">
      <div class="sr-top"><span class="sr-ico">${SEARCH_SVG}</span><input id="sr-in" class="sr-in" type="text" role="combobox" aria-expanded="true" aria-controls="sr-list" aria-autocomplete="list" aria-label="Search prices, keys, cars, heists, steps, timers, settings" placeholder="Search prices, cars, heists, steps…" autocomplete="off" spellcheck="false" maxlength="80"><kbd class="sr-esc">Esc</kbd></div>
      <ul id="sr-list" class="sr-list" role="listbox" aria-label="Results"></ul>
      <div class="sr-foot"><span class="cap">↑↓ move · Enter open · Esc close</span><span class="cap sr-n" id="sr-n"></span></div>
    </div>`;
    document.body.appendChild(back);
    panel = q1(back, '.sr-panel');
    input = q1(back, '#sr-in');
    list = q1(back, '#sr-list');
    count = q1(back, '#sr-n');

    for (const t of ['keydown', 'keyup', 'keypress']) back.addEventListener(t, t === 'keydown' ? onKey : e => e.stopPropagation());
    input.addEventListener('input', render);
    back.addEventListener('mousedown', e => {
      if (e.target === back) { e.preventDefault(); close('outside'); return; }
      if (e.target !== input) e.preventDefault(); // keep the caret in the box
    });
    list.addEventListener('mousemove', e => {
      const li = e.target.closest('.sr-row');
      if (li && Number(li.dataset.i) !== sel) { sel = Number(li.dataset.i); mark(); }
    });
    list.addEventListener('click', e => { const li = e.target.closest('.sr-row'); if (li) choose(Number(li.dataset.i)); });
    panel.addEventListener('focusout', () => { if (isOpen) setTimeout(() => { if (isOpen && !back.contains(document.activeElement)) input.focus(); }, 0); });
    window.addEventListener('blur', () => close('blur')); // the user went back to the game

    // header button, before the compact-mode button
    btn = document.createElement('button');
    btn.id = 'srbtn';
    btn.type = 'button';
    btn.className = 'ic sr-btn';
    btn.title = 'Quick search (Ctrl+K)';
    btn.setAttribute('aria-label', 'Quick search');
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = SEARCH_SVG;
    btn.addEventListener('click', () => (isOpen ? close('button') : open('button')));
    const comp = byId('compbtn'), btns = $('.bar .btns');
    if (comp && comp.parentNode) comp.parentNode.insertBefore(btn, comp);
    else if (btns) btns.prepend(btn);

    // Ctrl+K while the overlay has focus (not while app.js is recording a new hotkey combo)
    document.addEventListener('keydown', e => {
      if (!e.ctrlKey || e.altKey || e.shiftKey || e.metaKey || e.code !== 'KeyK' || e.repeat) return;
      if ($('#keys .rec')) return;
      e.preventDefault();
      if (isOpen) { input.focus(); input.select(); } else open('keys');
    });
    // the 'search' global hotkey: main has already shown and focused the window and left compact mode
    RR.on('search:open', d => open(d && d.via === 'hotkey' ? 'hotkey' : (d && d.via) || 'keys'));
  });

  RR.report.search = () => {
    const idx = buildIndex();
    const kinds = {};
    for (const e of idx) kinds[e.kind] = (kinds[e.kind] || 0) + 1;
    const bar = $('.bar'), last = $('.bar .btns > :last-child'), mini = $('.bar .mini');
    const br = bar && bar.getBoundingClientRect();
    return {
      entries: idx.length,
      top: search(idx, 'uv').slice(0, 3).map(e => e.title),
      lambo: (search(idx, 'lambo')[0] || {}).title || null,
      kinds,
      open: isOpen,
      query: input ? input.value : '',
      shown: isOpen ? results.length : 0,
      selected: isOpen && results[sel] ? `${results[sel].kind}: ${results[sel].title}` : null,
      button: !!byId('srbtn') && !!btn && btn.nextElementSibling === byId('compbtn'),
      header: bar ? {
        width: Math.round(br.width), fits: bar.scrollWidth <= bar.clientWidth + 1 && (!last || last.getBoundingClientRect().right <= br.right + 0.5),
        mini: mini ? Math.round(mini.getBoundingClientRect().width) : null
      } : null,
      viewport: window.innerWidth
    };
  };
})();
