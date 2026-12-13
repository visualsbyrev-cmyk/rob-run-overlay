'use strict';
// Timers tab: city timer, grow rooms, chem lab, contraband workshops and the bush respawn route.
// Countdowns live in RR.timers (core.js), so they survive a restart. Each section's DOM is built once
// (again only when a room/reactor/workshop is added or removed); the 500 ms tick patches text, widths and classes.
(() => {
  const { $$, esc, dur, pad } = RR;
  const MIN = 60000;
  const LATE = 5000; // an alert line counts as "just crossed" for this long; older crossings (reloads) stay silent

  // ---- game data ----
  const CITY_MS = 40 * MIN;
  const CITY_MARKS = [[300, 1], [60, 2], [0, 3]]; // [seconds left, beeps]
  const CITY_NOTE = {
    idle: 'Start it when you enter Looty Bay',
    run: 'Leave before zero or lose your gear',
    five: 'Five minutes left: start heading out',
    one: 'Under a minute: drive to an extract',
    up: 'Time is up: get out now'
  };
  const GROW_UP = [
    { k: 'fan', name: 'Fan', pct: 12, need: '', title: 'Fan: +12% grow speed' },
    { k: 'pump', name: 'Pump', pct: 14, need: 'L2 plot', title: 'Water pump: +14% grow speed, needs a Level 2 plot' },
    { k: 'uv', name: 'UV lamp', pct: 24, need: 'L3 plot', title: 'UV lamp: +24% grow speed, needs a Level 3 plot' }
  ];
  const TIERS = { // one tray per cycle
    1: { name: 'Tier I', cycles: 4, sec: 900 },
    2: { name: 'Tier II', cycles: 6, sec: 530 },
    3: { name: 'Tier III', cycles: 8, sec: 337 }
  };
  const PRINTER_PCT = 25;
  const BENCHES = 4, CRATE_BUY = 10000, CRATE_SELL = 35000;
  const STOPS = [ // route order
    ['Gun shop'], ['Gear store'], ['Downtown cafe'], ['Gas station'], ['Electronics store'],
    ['Convenience store', 'mid Downtown'], ['Pharmacy'], ['Jewelry store'], ['Reef Hotel lobby'], ['Seasons Hotel lobby']
  ];

  // ---- saved settings (all under tm-*) ----
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const arr = v => (Array.isArray(v) ? v : []);
  const inRange = (v, fb, lo, hi) => { const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : fb; };
  const tierKey = v => (TIERS[v] ? Number(v) : 1);

  const g0 = obj(RR.store.get('tm-grow', {}));
  const G = {
    base: inRange(g0.base, 55, 1, 600),
    two: g0.two === true,
    rooms: [0, 1].map(i => { const r = obj(arr(g0.rooms)[i]); return { fan: r.fan === true, pump: r.pump === true, uv: r.uv === true }; })
  };
  const c0 = obj(RR.store.get('tm-chem', {}));
  const C = {
    two: c0.two === true,
    freezer: inRange(c0.freezer, 45, 1, 600),
    reactors: [0, 1].map(i => {
      const r = obj(arr(c0.reactors)[i]), f = obj(r.fired);
      return { tier: tierKey(r.tier), fired: f.end ? { end: Number(f.end), n: inRange(f.n, 0, 0, 99) } : null };
    })
  };
  const w0 = obj(RR.store.get('tm-shop', {}));
  const W = {
    min: inRange(w0.min, 30, 1, 600),
    two: w0.two === true,
    shops: [0, 1].map(i => ({ printer: obj(arr(w0.shops)[i]).printer === true }))
  };
  const B = { min: inRange(obj(RR.store.get('tm-bush', {})).min, 45, 1, 600) };
  const cf0 = obj(RR.store.get('tm-city', {}));
  let CF = { end: Number(cf0.end) || 0, f: obj(cf0.f) }; // which city alert lines already fired for this run
  const OPEN = new Set(arr(RR.store.get('tm-open', [])).filter(x => typeof x === 'string'));

  const saveG = () => RR.store.set('tm-grow', G);
  const saveC = () => RR.store.set('tm-chem', C);
  const saveW = () => RR.store.set('tm-shop', W);
  const saveB = () => RR.store.set('tm-bush', B);
  const saveCF = () => RR.store.set('tm-city', CF);

  // ---- math ----
  const growPct = r => GROW_UP.reduce((s, u) => s + (r[u.k] ? u.pct : 0), 0);
  const growMs = r => G.base * MIN / (1 + growPct(r) / 100);
  const batchMs = k => TIERS[k].cycles * TIERS[k].sec * 1000;
  const shopMs = s => W.min * MIN / (1 + (s.printer ? PRINTER_PCT : 0) / 100);
  const rid = i => 'reactor-' + i;
  // the running batch's tier comes from its length (each tier's total is unique), so changing the select mid-batch is safe
  const tierOf = (i, t) => {
    if (t) { const k = Object.keys(TIERS).find(x => batchMs(x) === t.dur); if (k) return Number(k); }
    return C.reactors[i - 1].tier;
  };
  function st(id) {
    const t = RR.timers.get(id);
    if (!t) return { on: false, done: false, left: 0, frac: 0, end: 0, start: 0, dur: 0 };
    const left = Math.max(0, t.end - Date.now());
    return { on: left > 0, done: left <= 0, left, end: t.end, start: t.end - t.dur, dur: t.dur, frac: t.dur > 0 ? 1 - left / t.dur : 1 };
  }
  const hhmm = ms => { const d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  const r2 = n => Math.round(n * 100) / 100;

  // ---- DOM patch helpers ----
  let root = null, R = {};
  const collect = () => { R = {}; for (const el of $$('[data-r]', root)) R[el.dataset.r] = el; };
  const txt = (k, s) => { const el = R[k]; if (el && el.textContent !== s) el.textContent = s; };
  const width = (k, f) => {
    const el = R[k]; if (!el) return;
    const w = (Math.max(0, Math.min(1, f || 0)) * 100).toFixed(2) + '%';
    if (el.style.width !== w) el.style.width = w;
  };
  const cls = (k, c, on) => { const el = R[k]; if (el) el.classList.toggle(c, !!on); };
  const setCls = (k, c) => { const el = R[k]; if (el && el.className !== c) el.className = c; };
  const card = (k, s) => { cls(k, 'tm-on', s.on); cls(k, 'tm-done', s.done); };
  const chip = (k, s, running) => { // lime READY, blue while running, grey when idle
    setCls(k, s.done ? 'chip' : s.on ? 'chip tm-blue' : 'chip dim');
    txt(k, s.done ? 'READY' : s.on ? running : 'IDLE');
  };

  // ---- markup (own constants only; numbers from settings go through esc) ----
  const lab = (title, hint) => `<div class="tm-h"><span class="lab"><span class="pn">${title}</span></span>${hint ? `<span class="pw">${hint}</span>` : ''}</div>`;
  const setBox = (key, title, body) => `<details class="tm-set" data-set="${key}"${OPEN.has(key) ? ' open' : ''}><summary>${title}</summary><div class="tm-setb">${body}</div></details>`;
  const field = (key, label, val, aria) => `<label class="tm-f">${label ? `<span class="tm-fl">${label}</span>` : ''}<input type="number" min="1" max="600" step="any" inputmode="decimal" data-in="${key}" value="${esc(val)}"${aria ? ` aria-label="${aria}"` : ''}><span class="cap">min</span></label>`;
  const head = (title, p, del) => `<div class="tm-head"><span class="sect">${title}</span><span class="chip dim" data-r="${p}chip">IDLE</span>${del ? `<button type="button" class="tm-x" data-act="${del}">Remove</button>` : ''}</div>`;
  const readout = p => `<div class="tm-row"><span class="tm-num" data-r="${p}num"></span><span class="tm-side"><span class="cap" data-r="${p}a"></span><span class="sub" data-r="${p}b"></span></span></div><div class="hbar"><i data-r="${p}bar"></i></div>`;
  const btns = (go, stop, n, goText) => `<div class="btnrow"><button type="button" class="lime" data-act="${go}" data-n="${n}">${goText}</button><button type="button" data-act="${stop}" data-n="${n}">Reset</button></div>`;
  const toggle = (act, n, k, on, name, small, title, extra = '') => `<button type="button" class="tm-tg${extra}" data-act="${act}" data-n="${n}" data-k="${k}" aria-pressed="${on}" title="${title}"><b>${name}</b><small>${small}</small></button>`;

  const cityHTML = () => `<div class="plate timer" id="tm-city" data-r="city">
      <div class="tl"><span class="cap">Time left in the city</span><span class="tbig" id="tleft" data-r="cnum">40:00</span></div>
      <div class="tbtns"><button type="button" id="tstart" class="lime" data-act="citygo" data-r="cgo">Start</button><button type="button" id="treset" data-act="citystop">Reset</button></div>
      <div class="hbar"><i id="tbar" data-r="cbar"></i></div>
      <p class="sub" id="tnote" data-r="cnote" aria-live="polite">${CITY_NOTE.idle}</p>
    </div>`;

  const growCard = i => {
    const r = G.rooms[i - 1], p = 'g' + i;
    return `<div class="plate tm-card" data-r="${p}">${head('Grow room ' + i, p, i === 2 ? 'growdel' : '')}
      <div class="tm-tgs" role="group" aria-label="Room ${i} upgrades">${GROW_UP.map(u => toggle('tg', i, u.k, r[u.k], u.name, `+${u.pct}%${u.need ? ' · ' + u.need : ''}`, u.title)).join('')}</div>
      ${readout(p)}${btns('growgo', 'growstop', i, 'Harvested · start')}</div>`;
  };
  const growHTML = () => [1, 2].filter(i => i === 1 || G.two).map(growCard).join('') +
    (G.two ? '' : '<button type="button" class="tm-add" data-act="growadd">+ Add second room</button>') +
    setBox('grow', 'Grow settings', field('growbase', 'Base grow time (no upgrades)', G.base) +
      '<p class="fine">Kefir publishes no grow time. 55 min matches creators\' measurements (fan + pump about 45 min); adjust if yours differ.</p>' +
      '<p class="fine">Pump needs a Level 2 plot, UV lamp a Level 3 plot. Grow time = base ÷ (1 + bonuses).</p>');

  const reactorCard = i => {
    const p = 'r' + i, cur = C.reactors[i - 1].tier;
    const opts = Object.keys(TIERS).map(k => `<option value="${k}"${Number(k) === cur ? ' selected' : ''}>${TIERS[k].name} · ${TIERS[k].cycles} trays × ${dur(TIERS[k].sec * 1000)}</option>`).join('');
    return `<div class="plate tm-card" data-r="${p}">${head('Reactor ' + i, p, i === 2 ? 'chemdel' : '')}
      <label class="tm-f tm-tier"><span class="cap">Tier</span><select data-in="tier" data-n="${i}" aria-label="Reactor ${i} tier">${opts}</select></label>
      ${readout(p)}${btns('chemgo', 'chemstop', i, 'Start batch')}</div>`;
  };
  const chemHTML = () => [1, 2].filter(i => i === 1 || C.two).map(reactorCard).join('') +
    (C.two ? '' : '<button type="button" class="tm-add" data-act="chemadd">+ Add second reactor</button>') +
    '<p class="fine tm-note">Players report faster batches with a Laboratory neighbourhood bonus (Tier II about 48 min, Tier III about 36 min).</p>' +
    `<div class="plate tm-card" data-r="fz">${head('Industrial freezer', 'fz')}${readout('fz')}
      <div class="btnrow"><button type="button" class="lime" data-act="fzgo">Start</button><button type="button" data-act="fzstop">Reset</button>${field('fzmin', '', C.freezer, 'Freeze time in minutes')}</div>
      <p class="fine">45 min is a creator estimate; change it if yours differs.</p></div>`;

  const shopCard = i => {
    const p = 'w' + i;
    return `<div class="plate tm-card" data-r="${p}">${head('Workshop ' + i, p, i === 2 ? 'shopdel' : '')}
      ${toggle('printer', i, 'printer', W.shops[i - 1].printer, 'Label printer', `+${PRINTER_PCT}% · L3 settlement`, 'Label printer: +25% repack speed, needs a Level 3 settlement', ' tm-wide')}
      ${readout(p)}${btns('shopgo', 'shopstop', i, 'Start benches')}</div>`;
  };
  const profitHTML = () => {
    const buy = BENCHES * CRATE_BUY, sell = BENCHES * CRATE_SELL, net = sell - buy;
    return `<div class="plate tm-profit"><span class="cap">Expected profit · ${BENCHES} benches</span>
      <div class="tm-pr"><span>Crates bought</span><b>${BENCHES} × ${RR.money(CRATE_BUY)} = ${RR.money(buy)}</b></div>
      <div class="tm-pr"><span>Sold as Premium Cargo</span><b>${BENCHES} × ${RR.money(CRATE_SELL)} = ${RR.money(sell)}</b></div>
      <div class="tm-pr"><span>Profit per workshop</span><span class="chip">+${RR.money(net)}</span></div>
      ${W.two ? `<div class="tm-pr"><span>Both workshops</span><span class="chip">+${RR.money(2 * net)}</span></div>` : ''}
      <p class="fine">${RR.money(CRATE_SELL - CRATE_BUY)} profit per crate.</p></div>`;
  };
  const shopHTML = () => [1, 2].filter(i => i === 1 || W.two).map(shopCard).join('') +
    (W.two ? '' : '<button type="button" class="tm-add" data-act="shopadd">+ Add second workshop</button>') +
    profitHTML() +
    setBox('shop', 'Workshop settings', field('shopmin', 'Repack time (no printer)', W.min) +
      '<p class="fine">Each workshop holds 4 benches, started together. The label printer makes it 25% faster (30 → 24 min).</p>');

  const bushHTML = () => `<div class="plate tm-bsum">
      <div class="tm-row"><span class="big" data-r="bsum"></span><button type="button" data-act="bushreset">Reset all</button></div>
      <div class="hbar"><i data-r="bbar"></i></div>
      <p class="sub" data-r="bnext"></p></div>
    <ol class="tm-stops">${STOPS.map((s, j) => `<li class="tm-stop" data-r="s${j + 1}"><span class="tm-sn">${j + 1}</span><span class="tm-snm">${s[0]}${s[1] ? `<small>${s[1]}</small>` : ''}</span><span class="tm-sst chip" data-r="s${j + 1}st">READY</span><button type="button" data-act="bush" data-n="${j + 1}" title="Looted: start the respawn timer">Checked</button></li>`).join('')}</ol>` +
    setBox('bush', 'Route settings', field('bushmin', 'Respawn time', B.min) +
      '<p class="fine">Unconfirmed: one creator says about 15 min, another about 50. Press Checked after you loot a stop; no alerts, just a countdown.</p>');

  const SECTIONS = { grow: growHTML, chem: chemHTML, shop: shopHTML, bush: bushHTML };
  function renderSec(name) {
    const box = root.querySelector(`[data-sec="${name}"]`);
    if (box) box.innerHTML = SECTIONS[name]();
    collect(); paint(true);
  }

  // ---- alerts: run every tick, even with another tab open ----
  const fired = []; // this session's alerts, for the smoke report
  const logAlert = s => { fired.push(s); if (fired.length > 20) fired.shift(); };
  function cityAlerts() {
    const t = RR.timers.get('city');
    if (!t) return;
    if (CF.end !== t.end) { CF = { end: t.end, f: {} }; saveCF(); }
    const left = t.end - Date.now();
    for (const [sec, beeps] of CITY_MARKS) {
      if (left > sec * 1000 || CF.f[sec]) continue;
      CF.f[sec] = true; saveCF();
      if (sec * 1000 - left > LATE) { logAlert('city-' + sec + '-quiet'); continue; } // crossed while closed: stay quiet
      logAlert('city-' + sec);
      RR.beep(beeps);
      if (sec === 0) RR.notify('City timer', CITY_NOTE.up, { beeps: 0 });
    }
  }
  function trayAlerts() {
    const now = Date.now();
    [1, 2].forEach(i => {
      const t = RR.timers.get(rid(i)), r = C.reactors[i - 1];
      if (!t) { if (r.fired) { r.fired = null; saveC(); } return; }
      if (!r.fired || r.fired.end !== t.end) { r.fired = { end: t.end, n: 0 }; saveC(); }
      const tier = TIERS[tierOf(i, t)], cyc = tier.sec * 1000, start = t.end - t.dur;
      const trays = Math.min(tier.cycles, Math.floor((now - start) / cyc));
      if (trays <= r.fired.n) return;
      // the last tray is the batch end, which the core engine announces itself
      if (trays < tier.cycles && now - (start + trays * cyc) <= LATE) { RR.beep(1); logAlert(`tray-${i}-${trays}`); }
      r.fired.n = trays; saveC();
    });
  }

  // ---- painting: only while the tab is visible ----
  function paintCity() {
    const t = RR.timers.get('city');
    const left = t ? Math.max(0, t.end - Date.now()) : CITY_MS;
    const s = Math.ceil(left / 1000);
    txt('cnum', dur(left));
    width('cbar', t && t.dur ? left / t.dur : 1);
    cls('city', 'warn', !!t && s <= 300 && s > 60);
    cls('city', 'danger', !!t && s <= 60);
    txt('cnote', !t ? CITY_NOTE.idle : s <= 0 ? CITY_NOTE.up : s <= 60 ? CITY_NOTE.one : s <= 300 ? CITY_NOTE.five : CITY_NOTE.run);
    txt('cgo', t ? 'Restart' : 'Start');
  }
  function paintGrow() {
    [1, 2].forEach(i => {
      const p = 'g' + i; if (!R[p]) return;
      const s = st('grow-' + i), r = G.rooms[i - 1], ms = growMs(r), pct = growPct(r);
      card(p, s); chip(p + 'chip', s, 'GROWING');
      txt(p + 'num', s.on ? dur(s.left) : s.done ? 'Harvest' : dur(ms));
      txt(p + 'a', s.end ? 'Grow time ' + dur(s.dur) : pct ? `Grow time (+${pct}%)` : 'Grow time (no upgrades)');
      txt(p + 'b', s.end ? 'Ready at ' + hhmm(s.end) : 'Not started');
      width(p + 'bar', s.frac);
    });
  }
  function paintChem() {
    [1, 2].forEach(i => {
      const p = 'r' + i; if (!R[p]) return;
      const t = RR.timers.get(rid(i)), s = st(rid(i)), tier = TIERS[tierOf(i, t)], cyc = tier.sec * 1000;
      card(p, s); chip(p + 'chip', s, 'COOKING');
      if (s.on) {
        const el = Math.max(0, Date.now() - s.start), k = Math.min(tier.cycles, Math.floor(el / cyc) + 1);
        txt(p + 'num', `Tray ${k} of ${tier.cycles}`);
        txt(p + 'a', 'Next tray ' + dur(Math.min(s.left, cyc - el % cyc)));
        txt(p + 'b', 'Batch left ' + dur(s.left));
      } else if (s.done) {
        txt(p + 'num', 'Batch done');
        txt(p + 'a', `${tier.cycles} of ${tier.cycles} trays`);
        txt(p + 'b', 'Ready at ' + hhmm(s.end));
      } else {
        txt(p + 'num', dur(tier.cycles * cyc));
        txt(p + 'a', `${tier.cycles} trays × ${dur(cyc)}`);
        txt(p + 'b', 'Not started');
      }
      width(p + 'bar', s.frac);
    });
    const f = st('freezer');
    card('fz', f); chip('fzchip', f, 'FREEZING');
    txt('fznum', f.on ? dur(f.left) : f.done ? 'Frozen' : dur(C.freezer * MIN));
    txt('fza', f.end ? 'Freeze time ' + dur(f.dur) : 'Freeze time');
    txt('fzb', f.end ? 'Ready at ' + hhmm(f.end) : 'Not started');
    width('fzbar', f.frac);
  }
  function paintShop() {
    [1, 2].forEach(i => {
      const p = 'w' + i; if (!R[p]) return;
      const s = st('workshop-' + i), ms = shopMs(W.shops[i - 1]);
      card(p, s); chip(p + 'chip', s, 'REPACKING');
      txt(p + 'num', s.on ? dur(s.left) : s.done ? 'Repacked' : dur(ms));
      txt(p + 'a', `${BENCHES} benches · ` + (s.end ? dur(s.dur) : W.shops[i - 1].printer ? 'printer' : 'no printer'));
      txt(p + 'b', s.end ? 'Ready at ' + hhmm(s.end) : 'Not started');
      width(p + 'bar', s.frac);
    });
  }
  function paintBush() {
    let ready = 0, next = null;
    STOPS.forEach((stop, j) => {
      const p = 's' + (j + 1), s = st('bush-' + (j + 1));
      if (s.on) { if (!next || s.left < next.left) next = { left: s.left, name: stop[0] }; } else ready++;
      cls(p, 'tm-wait', s.on);
      setCls(p + 'st', s.on ? 'tm-sst' : 'tm-sst chip');
      txt(p + 'st', s.on ? dur(s.left) : 'READY');
    });
    txt('bsum', `${ready} of ${STOPS.length} ready`);
    txt('bnext', next ? `Next back: ${next.name} in ${dur(next.left)}` : `Respawn ${B.min} min (unconfirmed). Press Checked after you loot a stop.`);
    width('bbar', ready / STOPS.length);
  }
  function paint(force) {
    if (!root || (!force && RR.tabs.current !== 'timers')) return;
    paintCity(); paintGrow(); paintChem(); paintShop(); paintBush();
  }

  // ---- actions ----
  const startCity = () => { RR.timers.start('city', CITY_MS, 'City timer', { notify: false }); };
  function confirmFirst(b, need, ask) { // second click within 3 s goes through
    if (!need || b.dataset.armed) return true;
    const old = b.textContent;
    b.dataset.armed = '1'; b.textContent = ask; b.classList.add('warn');
    setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = old; b.classList.remove('warn'); } }, 3000);
    return false;
  }
  function act(b) {
    const n = Number(b.dataset.n) || 1;
    switch (b.dataset.act) {
      case 'citygo': startCity(); break;
      case 'citystop': RR.timers.stop('city'); break;
      case 'tg': {
        const r = G.rooms[n - 1], k = b.dataset.k;
        if (!(k in r)) return;
        r[k] = !r[k]; b.setAttribute('aria-pressed', String(r[k])); saveG(); break;
      }
      case 'growgo': RR.timers.start('grow-' + n, growMs(G.rooms[n - 1]), 'Grow room ' + n); break;
      case 'growstop': RR.timers.stop('grow-' + n); break;
      case 'growadd': G.two = true; saveG(); renderSec('grow'); break;
      case 'growdel':
        if (!confirmFirst(b, RR.timers.running('grow-2'), 'Remove?')) return;
        RR.timers.stop('grow-2'); G.two = false; saveG(); renderSec('grow'); break;
      case 'chemgo': RR.timers.start(rid(n), batchMs(C.reactors[n - 1].tier), 'Reactor ' + n); break;
      case 'chemstop': RR.timers.stop(rid(n)); break;
      case 'chemadd': C.two = true; saveC(); renderSec('chem'); break;
      case 'chemdel':
        if (!confirmFirst(b, RR.timers.running(rid(2)), 'Remove?')) return;
        RR.timers.stop(rid(2)); C.two = false; saveC(); renderSec('chem'); break;
      case 'fzgo': RR.timers.start('freezer', C.freezer * MIN, 'Freezer'); break;
      case 'fzstop': RR.timers.stop('freezer'); break;
      case 'printer': {
        const s = W.shops[n - 1];
        s.printer = !s.printer; b.setAttribute('aria-pressed', String(s.printer)); saveW(); break;
      }
      case 'shopgo': RR.timers.start('workshop-' + n, shopMs(W.shops[n - 1]), 'Workshop ' + n); break;
      case 'shopstop': RR.timers.stop('workshop-' + n); break;
      case 'shopadd': W.two = true; saveW(); renderSec('shop'); break;
      case 'shopdel':
        if (!confirmFirst(b, RR.timers.running('workshop-2'), 'Remove?')) return;
        RR.timers.stop('workshop-2'); W.two = false; saveW(); renderSec('shop'); break;
      case 'bush': {
        const stop = STOPS[n - 1];
        if (stop) RR.timers.start('bush-' + n, B.min * MIN, 'Bush: ' + stop[0], { notify: false });
        break;
      }
      case 'bushreset':
        if (!confirmFirst(b, STOPS.some((_, j) => st('bush-' + (j + 1)).on), 'Reset all?')) return;
        STOPS.forEach((_, j) => RR.timers.stop('bush-' + (j + 1)));
        break;
      default: return;
    }
    paint(true);
  }
  const FIELDS = {
    growbase: { get: () => G.base, set: v => { G.base = v; saveG(); } },
    fzmin: { get: () => C.freezer, set: v => { C.freezer = v; saveC(); } },
    shopmin: { get: () => W.min, set: v => { W.min = v; saveW(); } },
    bushmin: { get: () => B.min, set: v => { B.min = v; saveB(); } }
  };

  RR.module('timers', () => {
    root = document.getElementById('tab-timers');
    if (!root) return;
    // a timer still running for a removed slot keeps its card visible
    if (RR.timers.get('grow-2')) G.two = true;
    if (RR.timers.get(rid(2))) C.two = true;
    if (RR.timers.get('workshop-2')) W.two = true;

    root.innerHTML = lab('City timer', 'Looty Bay · 40 min') + cityHTML() +
      lab('Grow rooms', 'Up to 2 rooms') + '<div data-sec="grow"></div>' +
      lab('Chem lab', 'Reactors · freezer') + '<div data-sec="chem"></div>' +
      lab('Contraband', '4 benches each') + '<div data-sec="shop"></div>' +
      lab('Bush respawn', 'Route order') + '<div data-sec="bush"></div>' +
      '<p class="fine foot">Timers are saved, so they carry on if you restart the overlay. Game figures come from Kefir\'s data and creators\' videos and can change with a patch.</p>';
    for (const k of Object.keys(SECTIONS)) root.querySelector(`[data-sec="${k}"]`).innerHTML = SECTIONS[k]();
    collect();

    root.addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (b && root.contains(b)) act(b);
    });
    root.addEventListener('change', e => {
      const el = e.target;
      if (el.matches('select[data-in="tier"]')) {
        C.reactors[(Number(el.dataset.n) || 1) - 1].tier = tierKey(el.value); saveC(); paint(true);
        return;
      }
      const f = el.matches('input[data-in]') && FIELDS[el.dataset.in];
      if (!f) return;
      const v = RR.num(el.value, NaN);
      if (el.value.trim() !== '' && v >= 1 && v <= 600) f.set(Math.round(v * 10) / 10);
      el.value = String(f.get());
      paint(true);
    });
    root.addEventListener('toggle', e => { // toggle doesn't bubble; capture it
      const d = e.target;
      if (!(d instanceof HTMLDetailsElement) || !d.dataset.set) return;
      if (d.open) OPEN.add(d.dataset.set); else OPEN.delete(d.dataset.set);
      RR.store.set('tm-open', [...OPEN]);
    }, true);

    RR.on('hotkey', name => { if (name === 'timer') startCity(); });
    RR.on('timers', () => paint());
    RR.on('tab', name => { if (name === 'timers') paint(true); });
    paint(true);
  });

  RR.tick(() => {
    if (!root) return;
    cityAlerts();
    trayAlerts();
    paint();
  });

  // `npm run smoke` reads this to check the math
  RR.report.timers = () => {
    const combos = {};
    for (let m = 0; m < 1 << GROW_UP.length; m++) {
      const on = GROW_UP.filter((_, j) => m & (1 << j));
      combos[on.map(u => u.k).join('+') || 'none'] = r2(growMs(Object.fromEntries(on.map(u => [u.k, true]))) / MIN);
    }
    const rooms = [1, 2].filter(i => i === 1 || G.two).map(i => {
      const r = G.rooms[i - 1];
      return { room: i, upgrades: GROW_UP.filter(u => r[u.k]).map(u => u.k).join('+') || 'none', min: r2(growMs(r) / MIN) };
    });
    const reactorSec = {};
    for (const k of Object.keys(TIERS)) reactorSec[TIERS[k].name] = batchMs(k) / 1000;
    return {
      rendered: !!root && !!root.querySelector('#tleft'),
      growBaseMin: G.base,
      growMin: combos,
      rooms,
      reactors: C.two ? 2 : 1,
      reactorSec,
      freezerMin: C.freezer,
      benchMin: { noPrinter: r2(shopMs({ printer: false }) / MIN), printer: r2(shopMs({ printer: true }) / MIN) },
      workshops: W.two ? 2 : 1,
      profitPerWorkshop: BENCHES * (CRATE_SELL - CRATE_BUY),
      respawnMin: B.min,
      stops: STOPS.length,
      stopRows: root ? root.querySelectorAll('.tm-stop').length : 0,
      cityLeftSec: RR.timers.left('city') === null ? null : Math.ceil(RR.timers.left('city') / 1000),
      cityFired: Object.keys(CF.f).map(Number).sort((a, b) => b - a),
      alerts: fired.slice()
    };
  };
})();
