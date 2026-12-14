'use strict';
// Timers tab: city timer, grow rooms (with bush inventory and payout), chem lab, contraband workshops and the bush route.
// Countdowns live in RR.timers (core.js), so they survive a restart. Each section's DOM is built once
// (again only when a room/reactor/workshop is added or removed); the 500 ms tick patches text, widths and classes.
// Also handles the timer hotkeys and the opt-in game-log events ('log': city enter/leave, grow table use).
(() => {
  const { $$, esc, dur, pad } = RR;
  const MIN = 60000, HOUR = 60 * MIN;
  const LATE = 5000; // an alert line counts as "just crossed" for this long; older crossings (reloads) stay silent

  // ---- game data ----
  const CITY_MS = 40 * MIN;
  const CITY_MARKS = [[300, 1, 'city-5'], [60, 2, 'city-1'], [0, 3, 'city-0']]; // [seconds left, beeps, voice line]
  const CITY_NOTE = {
    idle: 'Start it when you enter Looty Bay',
    auto: 'Starts by itself when the game log shows you in Looty Bay',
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
  // grow farm: harvest bags sell at the Fence, mature bushes at the Smuggler (Notoriety 1 prices)
  const RAR = [
    { k: 'unc', name: 'Uncommon', short: 'Unc.', bag: 4000, mature: 30000 },
    { k: 'epic', name: 'Epic', short: 'Epic', bag: 6000, mature: 45000 },
    { k: 'leg', name: 'Legendary', short: 'Leg.', bag: 8000, mature: 60000 }
  ];
  const MAX_BUSHES = 36; // 6 tables × 6 bushes
  const TABLES = 6; // most a grow room holds
  const TABLE_GAP = 4000; // game-log grow-table uses closer than this are the same table pressed twice
  const BAGS = { min: 2, max: 4, avg: 3 }; // per bush per harvest
  const RES = { max: 2, avg: 0.75 }; // next to a reservoir: 50% chance of 1–2 extra bags
  // same tables and sell-spot ids as the Calc tab's sell calculator (tools.js)
  const FENCE_BONUS = [0, 0.10, 0.20, 0.35, 0.50]; // by Notoriety 1–5
  const SMUG_BONUS = [0, 0.05, 0.10, 0.15, 0.25];
  const SPOTS = {
    looty: { t: 'Looty Bay Fence', p: 0 }, sc1: { t: 'Sales Center L1', p: 0.10 },
    sc2: { t: 'Sales Center L2', p: 0.20 }, high: { t: 'Highlands', p: 0.30 }
  };
  const LAST_DAY = 24 * HOUR; // last-day advice shows from here on (or earlier if selling already wins)

  // ---- saved settings (all under tm-*) ----
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const arr = v => (Array.isArray(v) ? v : []);
  const inRange = (v, fb, lo, hi) => { const n = Number(v); return Number.isFinite(n) && n >= lo && n <= hi ? n : fb; };
  const tierKey = v => (TIERS[v] ? Number(v) : 1);

  const g0 = obj(RR.store.get('tm-grow', {}));
  const G = {
    base: inRange(g0.base, 55, 1, 600),
    two: g0.two === true,
    // older saves only have fan/pump/uv; bush counts and the reservoir default to empty
    rooms: [0, 1].map(i => {
      const r = obj(arr(g0.rooms)[i]);
      const room = { fan: r.fan === true, pump: r.pump === true, uv: r.uv === true, res: r.res === true };
      // tables in the room, and when each was last harvested (0 = not tracked yet)
      room.tables = inRange(Math.round(Number(r.tables)), TABLES, 1, TABLES);
      room.th = Array.from({ length: TABLES }, (_, j) => { const v = Number(arr(r.th)[j]); return Number.isFinite(v) && v > 0 ? v : 0; });
      let free = MAX_BUSHES;
      for (const x of RAR) { room[x.k] = Math.min(free, inRange(Math.round(Number(r[x.k])), 0, 0, MAX_BUSHES)); free -= room[x.k]; }
      return room;
    })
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

  // ---- grow tables: each one counts down from its own harvest ----
  // The room's timer (grow-N) follows the tables once any is tracked: it runs to the last table's ready time
  // and shows READY (with the room's alert) only when no tracked table is still growing.
  function tableSum(i, now = Date.now()) {
    const r = G.rooms[i - 1], ms = growMs(r);
    const s = { n: r.tables, ready: 0, grow: 0, idle: 0, next: 0, all: 0, list: [] };
    for (let j = 0; j < r.tables; j++) {
      const t = r.th[j], end = t ? t + ms : 0;
      const state = !t ? 'idle' : end <= now ? 'ready' : 'grow';
      s[state]++;
      if (state === 'grow') { s.next = s.next ? Math.min(s.next, end) : end; s.all = Math.max(s.all, end); }
      s.list.push({ state, end });
    }
    s.tracked = s.ready + s.grow > 0;
    return s;
  }
  function syncRoom(i) {
    const r = G.rooms[i - 1], id = 'grow-' + i, now = Date.now(), s = tableSum(i, now), t = RR.timers.get(id);
    if (!r || !s.tracked) return;
    // READY (and its alert) only once every tracked table is ready: the timer runs to the last table, not the next
    if (s.grow === 0) { if (!t || t.end > now) RR.timers.start(id, 0, 'Grow room ' + i, { dur: growMs(r) }); }
    else if (!t || Math.abs(t.end - s.all) > 1500) RR.timers.start(id, s.all - now, 'Grow room ' + i, { dur: growMs(r) });
  }
  function harvestTable(i, j, at = Date.now()) {
    const r = G.rooms[i - 1];
    if (!r || j < 0 || j >= r.tables) return;
    r.th[j] = at; saveG(); syncRoom(i);
  }
  const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
  // "2 of 6 tables ready · next 12:04 · all by 14:20" for the card, pins and compact mode
  RR.tableText = id => {
    const i = Number(String(id).replace('grow-', ''));
    if (!G.rooms[i - 1] || !(i === 1 || G.two)) return '';
    const s = tableSum(i);
    if (!s.tracked) return '';
    const now = Date.now();
    return `${s.ready} of ${plural(s.n, 'table')} ready` + (s.grow ? ` · next ${dur(s.next - now)}` : '') +
      (s.grow > 1 ? ` · all by ${hhmm(s.all)}` : '') + (s.idle ? ` · ${s.idle} not tracked` : '');
  };
  // both farms together: "3 of 12 tables ready · next 4:12 · all by 23:52" (only with a second room)
  RR.tableTotal = () => {
    if (!G.two) return '';
    const now = Date.now(), all = [1, 2].map(i => tableSum(i, now));
    if (!all.some(s => s.tracked)) return '';
    const n = all.reduce((a, s) => a + s.n, 0), ready = all.reduce((a, s) => a + s.ready, 0);
    const grow = all.reduce((a, s) => a + s.grow, 0), idle = all.reduce((a, s) => a + s.idle, 0);
    const nexts = all.filter(s => s.grow).map(s => s.next), last = Math.max(0, ...all.map(s => s.all));
    return `${ready} of ${plural(n, 'table')} ready` + (grow ? ` · next ${dur(Math.min(...nexts) - now)}` : '') +
      (grow > 1 ? ` · all by ${hhmm(last)}` : '') + (idle ? ` · ${idle} not tracked` : '');
  };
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

  // grow farm payout
  const bushTotal = r => RAR.reduce((s, x) => s + (r[x.k] || 0), 0);
  function sellCtx() { // Notoriety and Fence sell spot, as set in the Calc tab's sell calculator
    const s = obj(RR.store.get('tl-sell', {})), n = Math.round(Number(s.not));
    return { not: n >= 1 && n <= 5 ? n : 5, spot: Object.prototype.hasOwnProperty.call(SPOTS, s.spot) ? s.spot : 'looty' };
  }
  // assumes the Notoriety and sell-spot bonuses multiply (as the Calc tab does); not confirmed
  const bagPrice = (x, c) => Math.round(x.bag * (1 + FENCE_BONUS[c.not - 1]) * (1 + SPOTS[c.spot].p));
  const maturePrice = (x, c) => Math.round(x.mature * (1 + SMUG_BONUS[c.not - 1]));
  // min/max/avg: what the harvest sells for (with your Notoriety and sell spot)
  // bags: how many bags it gives; base: their value the way the game's bag shows it (base prices, no bonuses)
  function payout(r, c) {
    const ex = r.res ? RES : { max: 0, avg: 0 };
    let min = 0, max = 0, avg = 0;
    const bags = { min: 0, max: 0, avg: 0 }, base = { min: 0, max: 0, avg: 0 };
    for (const x of RAR) {
      const q = r[x.k] || 0, p = bagPrice(x, c);
      min += q * BAGS.min * p; max += q * (BAGS.max + ex.max) * p; avg += q * (BAGS.avg + ex.avg) * p;
      bags.min += q * BAGS.min; bags.max += q * (BAGS.max + ex.max); bags.avg += q * (BAGS.avg + ex.avg);
      base.min += q * BAGS.min * x.bag; base.max += q * (BAGS.max + ex.max) * x.bag; base.avg += q * (BAGS.avg + ex.avg) * x.bag;
    }
    return { min, max, avg: Math.round(avg), bags, base };
  }
  // last days: keep harvesting each bush until the wipe, or sell it mature to the Smuggler now?
  function advice(r, c, msLeft, growTime) {
    const harvests = Math.max(0, Math.floor(msLeft / growTime));
    const bags = BAGS.avg + (r.res ? RES.avg : 0);
    const a = { harvests, keepAll: 0, sell: 0, sellKeys: [], present: 0 };
    for (const x of RAR) {
      const q = r[x.k] || 0; if (!q) continue;
      const keep = harvests * bags * bagPrice(x, c), sell = maturePrice(x, c);
      a.present++; a.keepAll += q * keep;
      if (sell > keep) { a.sell += q * sell; a.sellKeys.push(x.k); }
    }
    a.keepAll = Math.round(a.keepAll);
    return a;
  }
  function adviceText(a) {
    const h = a.harvests === 1 ? '1 harvest' : a.harvests + ' harvests';
    if (!a.sellKeys.length) return { hot: false, main: `${h} left before the wipe: keep harvesting`, sub: `About ${RR.money(a.keepAll)} from the bags` };
    const names = RAR.filter(x => a.sellKeys.includes(x.k)).map(x => x.name);
    const which = a.sellKeys.length === a.present ? 'the bushes' : 'the ' + (names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names[names.length - 1] : names[0]) + ' bushes';
    const main = a.harvests ? `Last harvests: sell ${which} to the Smuggler (${RR.money(a.sell)}) instead`
      : `No harvest left before the wipe: sell ${which} to the Smuggler (${RR.money(a.sell)})`;
    const sub = a.harvests ? `${h} left would pay about ${RR.money(a.keepAll)}` + (a.sellKeys.length < a.present ? '; keep harvesting the rest' : '') : 'Sell them before the server wipes';
    return { hot: true, main, sub };
  }
  const wipeEnd = () => {
    try { const e = RR.wipe && typeof RR.wipe.end === 'function' ? RR.wipe.end() : null; return Number.isFinite(e) ? e : null; } catch { return null; }
  };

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
  const show = (k, on) => { const el = R[k]; if (el && el.hidden === !!on) el.hidden = !on; };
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
  // pin: the timer id this card runs (its pinned window counts it down)
  const head = (title, p, del, pin) => `<div class="tm-head"><span class="sect">${title}</span><span class="chip dim" data-r="${p}chip">IDLE</span>${del ? `<button type="button" class="tm-x" data-act="${del}">Remove</button>` : ''}${pin ? RR.pins.button('timer:' + pin, title) : ''}</div>`;
  const readout = p => `<div class="tm-row"><span class="tm-num" data-r="${p}num"></span><span class="tm-side"><span class="cap" data-r="${p}a"></span><span class="sub" data-r="${p}b"></span></span></div><div class="hbar"><i data-r="${p}bar"></i></div>`;
  const btns = (go, stop, n, goText) => `<div class="btnrow"><button type="button" class="lime" data-act="${go}" data-n="${n}">${goText}</button><button type="button" data-act="${stop}" data-n="${n}">Reset</button></div>`;
  const toggle = (act, n, k, on, name, small, title, extra = '') => `<button type="button" class="tm-tg${extra}" data-act="${act}" data-n="${n}" data-k="${k}" aria-pressed="${on}" title="${title}"><b>${name}</b><small>${small}</small></button>`;

  const cityHTML = () => `<div class="plate timer" id="tm-city" data-r="city">
      <div class="tl"><span class="tl-cap"><span class="cap">Time left in the city</span>${RR.pins.button('timer:city', 'City timer')}</span><span class="tbig" id="tleft" data-r="cnum">40:00</span></div>
      <div class="tbtns"><button type="button" id="tstart" class="lime" data-act="citygo" data-r="cgo">Start</button><button type="button" id="treset" data-act="citystop">Reset</button></div>
      <div class="hbar"><i id="tbar" data-r="cbar"></i></div>
      <div class="tm-cfoot"><p class="sub" id="tnote" data-r="cnote" aria-live="polite">${RR.prefs.autoLog ? CITY_NOTE.auto : CITY_NOTE.idle}</p><span class="chip tm-blue tm-auto" data-r="cauto" title="The opt-in game-log reader starts and stops this timer when you enter or leave Looty Bay"${RR.prefs.autoLog ? '' : ' hidden'}>Auto: game log</span></div>
    </div>`;

  // bush inventory and payout, inside each grow room card (values filled in by paintGrow)
  const farmHTML = (i, r, p) => `<div class="tm-farm">
      <div class="tm-fh"><span class="cap">Bushes</span><span class="tm-cnt" data-r="${p}cnt">${esc(bushTotal(r))} / ${MAX_BUSHES}</span></div>
      <div class="tm-bq">${RAR.map(x => `<label class="tm-bqf tm-${x.k}"><span>${x.short}</span><input type="number" min="0" max="${MAX_BUSHES}" step="1" inputmode="numeric" placeholder="0" data-in="bush" data-n="${i}" data-k="${x.k}" value="${r[x.k] ? esc(r[x.k]) : ''}" aria-label="Room ${i} ${x.name} bushes"></label>`).join('')}</div>
      ${toggle('res', i, 'res', r.res, 'Next to a reservoir', '+0.75 bag avg', 'Reservoir next to the tables: 50% chance of 1–2 extra bags per bush, about +0.75 on average', ' tm-wide')}
      <div class="tm-pay" data-r="${p}pay">
        <div class="tm-pr"><span>Bags per harvest</span><b data-r="${p}bags"></b></div>
        <div class="tm-pr" title="What the game's bag shows: base prices, before Notoriety and sell-spot bonuses"><span>Bag value in game</span><b data-r="${p}base"></b></div>
        <div class="tm-pr"><span data-r="${p}selll">Sells for</span><b data-r="${p}rng"></b></div>
        <div class="tm-pr"><span>Average sale</span><span class="chip" data-r="${p}avg"></span></div>
        <div class="tm-pr"><span>Per hour</span><b data-r="${p}hr"></b></div>
      </div>
      <p class="fine" data-r="${p}none">Enter your bushes to see what a harvest pays.</p>
      <p class="tm-adv" data-r="${p}adv" hidden><b data-r="${p}adv1"></b><small data-r="${p}adv2"></small></p>
    </div>`;
  const growCard = i => {
    const r = G.rooms[i - 1], p = 'g' + i;
    return `<div class="plate tm-card" data-r="${p}">${head('Grow room ' + i, p, i === 2 ? 'growdel' : '', 'grow-' + i)}
      <div class="tm-tgs" role="group" aria-label="Room ${i} upgrades">${GROW_UP.map(u => toggle('tg', i, u.k, r[u.k], u.name, `+${u.pct}%${u.need ? ' · ' + u.need : ''}`, u.title)).join('')}</div>
      ${readout(p)}${tablesHTML(i, r, p)}${btns('growgo', 'growstop', i, 'Harvested all · start')}${farmHTML(i, r, p)}</div>`;
  };
  // one button per table: tap it when you harvest that table (the game log can do it for you)
  const tablesHTML = (i, r, p) => `<div class="tm-tbls">
      <div class="tm-tsum"><b data-r="${p}tsum"></b><label class="tm-tn"><span class="cap">Tables</span><input type="number" min="1" max="${TABLES}" step="1" inputmode="numeric" data-in="tables" data-n="${i}" value="${esc(r.tables)}" aria-label="Grow tables in room ${i}"></label></div>
      <div class="tm-tlist" role="group" aria-label="Room ${i} tables">${Array.from({ length: TABLES }, (_, j) =>
        `<button type="button" class="tm-tb" data-act="table" data-n="${i}" data-k="${j}" data-r="${p}t${j}" title="Harvested table ${j + 1}: restart its timer (the game log does this by itself when it's on)"${j < r.tables ? '' : ' hidden'}><b>T${j + 1}</b><small data-r="${p}t${j}s">—</small></button>`).join('')}</div>
    </div>`;
  const growHTML = () => '<div class="plate tm-gtot" data-r="gtot" hidden><span class="cap">Both grow rooms</span><b data-r="gtotx"></b></div>' + [1, 2].filter(i => i === 1 || G.two).map(growCard).join('') +
    (G.two ? '' : '<button type="button" class="tm-add" data-act="growadd">+ Add second room (up to 12 tables)</button>') +
    '<p class="fine tm-note" data-r="gbon"></p>' +
    setBox('grow', 'Grow settings', field('growbase', 'Base grow time (no upgrades)', G.base) +
      '<p class="fine">Kefir publishes no grow time. 55 min matches creators\' measurements (fan + pump about 45 min); adjust if yours differ.</p>' +
      '<p class="fine">Pump needs a Level 2 plot, UV lamp a Level 3 plot. Grow time = base ÷ (1 + bonuses).</p>' +
      `<p class="fine">Each bush gives ${BAGS.min}–${BAGS.max} bags a harvest (about ${BAGS.avg}); a reservoir next to it adds a 50% chance of 1–2 more. Bags sell at the Fence for ${RAR.map(x => '$' + x.bag / 1000 + 'k').join(' / ')} at Notoriety 1; mature bushes at the Smuggler for ${RAR.map(x => '$' + x.mature / 1000 + 'k').join(' / ')}.</p>` +
      '<p class="fine">Last-day advice compares the harvests left before the wipe (time left ÷ grow time) with selling each bush mature to the Smuggler now.</p>');

  const reactorCard = i => {
    const p = 'r' + i, cur = C.reactors[i - 1].tier;
    const opts = Object.keys(TIERS).map(k => `<option value="${k}"${Number(k) === cur ? ' selected' : ''}>${TIERS[k].name} · ${TIERS[k].cycles} trays × ${dur(TIERS[k].sec * 1000)}</option>`).join('');
    return `<div class="plate tm-card" data-r="${p}">${head('Reactor ' + i, p, i === 2 ? 'chemdel' : '', rid(i))}
      <label class="tm-f tm-tier"><span class="cap">Tier</span><select data-in="tier" data-n="${i}" aria-label="Reactor ${i} tier">${opts}</select></label>
      ${readout(p)}${btns('chemgo', 'chemstop', i, 'Start batch')}</div>`;
  };
  const chemHTML = () => [1, 2].filter(i => i === 1 || C.two).map(reactorCard).join('') +
    (C.two ? '' : '<button type="button" class="tm-add" data-act="chemadd">+ Add second reactor</button>') +
    '<p class="fine tm-note">Players report faster batches with a Laboratory neighbourhood bonus (Tier II about 48 min, Tier III about 36 min).</p>' +
    `<div class="plate tm-card" data-r="fz">${head('Industrial freezer', 'fz', '', 'freezer')}${readout('fz')}
      <div class="btnrow"><button type="button" class="lime" data-act="fzgo">Start</button><button type="button" data-act="fzstop">Reset</button>${field('fzmin', '', C.freezer, 'Freeze time in minutes')}</div>
      <p class="fine">45 min is a creator estimate; change it if yours differs.</p></div>`;

  const shopCard = i => {
    const p = 'w' + i;
    return `<div class="plate tm-card" data-r="${p}">${head('Workshop ' + i, p, i === 2 ? 'shopdel' : '', 'workshop-' + i)}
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
      '<p class="fine">Unconfirmed: one creator says about 15 min, another about 50. Press Checked after you loot a stop. No beeps; with voice alerts on, it says so once every stop you were waiting on is back.</p>');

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
    for (const [sec, beeps, line] of CITY_MARKS) {
      if (left > sec * 1000 || CF.f[sec]) continue;
      CF.f[sec] = true; saveCF();
      if (sec * 1000 - left > LATE) { logAlert('city-' + sec + '-quiet'); continue; } // crossed while closed: stay quiet
      logAlert('city-' + sec);
      RR.beep(RR.say(line) ? 1 : beeps); // RR.say is false with voice off: then the full beep count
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
      if (trays < tier.cycles && now - (start + trays * cyc) <= LATE) { if (!RR.say('tray')) RR.beep(1); logAlert(`tray-${i}-${trays}`); }
      r.fired.n = trays; saveC();
    });
  }
  // bush route: one spoken line when the last stop you were waiting on is back (no beeps)
  let bushWaiting = null;
  function bushAlerts() {
    const now = Date.now();
    let waiting = false, last = 0;
    for (let j = 1; j <= STOPS.length; j++) {
      const t = RR.timers.get('bush-' + j);
      if (!t) continue;
      if (t.end > now) waiting = true; else if (t.end > last) last = t.end;
    }
    if (bushWaiting && !waiting && last && now - last <= LATE) { RR.say('bushes'); logAlert('bushes'); }
    bushWaiting = waiting;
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
    txt('cnote', !t ? (RR.prefs.autoLog ? CITY_NOTE.auto : CITY_NOTE.idle) : s <= 0 ? CITY_NOTE.up : s <= 60 ? CITY_NOTE.one : s <= 300 ? CITY_NOTE.five : CITY_NOTE.run);
    txt('cgo', t ? 'Restart' : 'Start');
    show('cauto', RR.prefs.autoLog);
  }
  function paintGrow() {
    const c = sellCtx(), end = wipeEnd(), now = Date.now();
    let anyBushes = false;
    const tot = RR.tableTotal();
    if (R.gtot) { show('gtot', !!tot); txt('gtotx', tot); }
    [1, 2].forEach(i => {
      const p = 'g' + i; if (!R[p]) return;
      syncRoom(i); // upgrades or the base time may have moved the tables' ready times
      const s = st('grow-' + i), r = G.rooms[i - 1], ms = growMs(r), pct = growPct(r);
      card(p, s); chip(p + 'chip', s, 'GROWING');
      // tables
      const ts = tableSum(i, now);
      txt(p + 'tsum', ts.tracked ? RR.tableText('grow-' + i) : (RR.prefs.autoLog && RR.prefs.autoGrow ? `${plural(r.tables, 'table')} · harvests come from the game log and fill T1 → T${r.tables} in order` : `${plural(r.tables, 'table')} · tap one when you harvest it, or turn on the game log`));
      for (let j = 0; j < TABLES; j++) {
        const t = ts.list[j];
        show(p + 't' + j, j < r.tables);
        if (!t) continue;
        setCls(p + 't' + j, 'tm-tb' + (t.state === 'ready' ? ' tm-tready' : t.state === 'grow' ? ' tm-tgrow' : ''));
        txt(p + 't' + j + 's', t.state === 'ready' ? 'READY' : t.state === 'grow' ? dur(t.end - now) : '—');
      }
      txt(p + 'num', s.on ? dur(s.left) : s.done ? 'Harvest' : dur(ms));
      txt(p + 'a', s.end ? 'Grow time ' + dur(s.dur) : pct ? `Grow time (+${pct}%)` : 'Grow time (no upgrades)');
      txt(p + 'b', s.end ? 'Ready at ' + hhmm(s.end) : 'Not started');
      width(p + 'bar', s.frac);
      // bush inventory
      const n = bushTotal(r), pay = payout(r, c);
      if (n) anyBushes = true;
      txt(p + 'cnt', `${n} / ${MAX_BUSHES}`);
      cls(p + 'cnt', 'tm-full', n === MAX_BUSHES);
      show(p + 'pay', n > 0); show(p + 'none', n === 0);
      const about = (lo, hi, mid, f) => `${f(lo)}–${f(hi)} · about ${f(mid)}`;
      const whole = v => String(Math.round(v));
      txt(p + 'bags', about(pay.bags.min, pay.bags.max, pay.bags.avg, whole));
      txt(p + 'base', about(pay.base.min, pay.base.max, pay.base.avg, RR.money));
      txt(p + 'selll', `Sells for · Notoriety ${c.not}${c.spot === 'looty' ? '' : ', ' + SPOTS[c.spot].t}`);
      txt(p + 'rng', `${RR.money(pay.min)}–${RR.money(pay.max)}`);
      txt(p + 'avg', RR.money(pay.avg));
      txt(p + 'hr', RR.money(pay.avg * HOUR / ms) + '/hr');
      // last-day advice: in the final 24 h (or whenever selling already wins)
      const left = end === null ? 0 : end - now;
      const a = n && left > 0 ? advice(r, c, left, ms) : null;
      const on = !!a && (left <= LAST_DAY || a.sellKeys.length > 0);
      show(p + 'adv', on);
      if (on) {
        const t = adviceText(a);
        cls(p + 'adv', 'tm-hot', t.hot);
        txt(p + 'adv1', t.main); txt(p + 'adv2', t.sub);
      }
    });
    txt('gbon', `Bag prices: Notoriety ${c.not} (+${Math.round(FENCE_BONUS[c.not - 1] * 100)}%) at ${SPOTS[c.spot].t} (+${Math.round(SPOTS[c.spot].p * 100)}%), from the Calc tab. Assumes the bonuses multiply; not confirmed.` +
      (anyBushes && end === null ? ' Set the server time on the Wipe tab for last-day advice.' : ''));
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
  // true when the start line was spoken (RR.say is false with voice off)
  const startCity = () => { RR.timers.start('city', CITY_MS, 'City timer', { notify: false }); return RR.say('city-start'); };
  // the core speaks each finish line itself (timer id = voice line id: grow-1, reactor-1, freezer, workshop-1, ...)
  // the whole room at once: every table harvested now
  const startGrow = n => {
    const r = G.rooms[n - 1], now = Date.now();
    r.th = r.th.map((_, j) => (j < r.tables ? now : 0)); saveG();
    RR.timers.start('grow-' + n, growMs(r), 'Grow room ' + n);
  };
  const stopGrow = n => { const r = G.rooms[n - 1]; r.th = r.th.map(() => 0); saveG(); RR.timers.stop('grow-' + n); };
  const startReactor = n => RR.timers.start(rid(n), batchMs(C.reactors[n - 1].tier), 'Reactor ' + n);
  const startFreezer = () => RR.timers.start('freezer', C.freezer * MIN, 'Freezer');
  const startShop = n => RR.timers.start('workshop-' + n, shopMs(W.shops[n - 1]), 'Workshop ' + n);
  const growRooms = () => [1, 2].filter(i => i === 1 || G.two);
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
        if (!r || !GROW_UP.some(u => u.k === k)) return;
        r[k] = !r[k]; b.setAttribute('aria-pressed', String(r[k])); saveG(); break;
      }
      case 'res': {
        const r = G.rooms[n - 1];
        if (!r) return;
        r.res = !r.res; b.setAttribute('aria-pressed', String(r.res)); saveG(); break;
      }
      case 'growgo': startGrow(n); break;
      case 'growstop': stopGrow(n); break;
      case 'table': harvestTable(n, Number(b.dataset.k)); logAlert('table-' + n + '-' + (Number(b.dataset.k) + 1)); break;
      case 'growadd': G.two = true; saveG(); renderSec('grow'); break;
      case 'growdel':
        if (!confirmFirst(b, RR.timers.running('grow-2'), 'Remove?')) return;
        stopGrow(2); G.two = false; saveG(); renderSec('grow'); break;
      case 'chemgo': startReactor(n); break;
      case 'chemstop': RR.timers.stop(rid(n)); break;
      case 'chemadd': C.two = true; saveC(); renderSec('chem'); break;
      case 'chemdel':
        if (!confirmFirst(b, RR.timers.running(rid(2)), 'Remove?')) return;
        RR.timers.stop(rid(2)); C.two = false; saveC(); renderSec('chem'); break;
      case 'fzgo': startFreezer(); break;
      case 'fzstop': RR.timers.stop('freezer'); break;
      case 'printer': {
        const s = W.shops[n - 1];
        s.printer = !s.printer; b.setAttribute('aria-pressed', String(s.printer)); saveW(); break;
      }
      case 'shopgo': startShop(n); break;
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
  // bush counts: whole numbers, and the room's three counts together never pass 36
  function setBush(el, final) {
    const r = G.rooms[(Number(el.dataset.n) || 1) - 1], k = el.dataset.k;
    if (!r || !RAR.some(x => x.k === k)) return;
    // something the box can't read (it reports it as empty): flag it instead of quietly counting 0
    const bad = !!(el.validity && el.validity.badInput);
    el.classList.toggle('tm-bad', bad);
    if (bad) return;
    const raw = el.value.trim();
    const v = raw === '' ? 0 : Math.max(0, Math.min(MAX_BUSHES - (bushTotal(r) - r[k]), Math.round(RR.num(raw, 0))));
    if (r[k] !== v) { r[k] = v; saveG(); }
    const shown = v ? String(v) : '';
    if (el.value !== shown && (final || (raw !== '' && Number(raw) !== v))) el.value = shown;
    paint(true);
  }

  // ---- hotkeys: start the matching timers, beep once to confirm ----
  const HOT = {
    timer: startCity,
    grow: () => { growRooms().forEach(startGrow); },
    reactor: () => { [1, 2].filter(i => i === 1 || C.two).forEach(startReactor); },
    freezer: () => { startFreezer(); },
    bench: () => { [1, 2].filter(i => i === 1 || W.two).forEach(startShop); }
  };
  function onHotkey(name) {
    if (!Object.prototype.hasOwnProperty.call(HOT, name)) return;
    if (HOT[name]() !== true) RR.beep(1); // the city start line already confirms when voice is on
    logAlert('hotkey-' + name);
    paint(true);
  }

  // ---- opt-in game-log events (core emits them only while the log reader is on) ----
  // Each grow-table use in the log is one table harvested. The log doesn't say which table (every harvest is the
  // same "Use target: garden_bed" line), so tables fill in number order: the lowest-numbered ready table, else the
  // lowest not tracked yet, in the room you were just harvesting first. Harvest in the same order every time and
  // T1-T6 match your real tables. A use while every table is still growing can't be a harvest, so it's ignored.
  let lastTable = 0, lastRoom = 0;
  function pickTable(i, now) {
    const s = tableSum(i, now);
    let ready = -1, idle = -1;
    s.list.forEach((t, j) => {
      if (t.state === 'ready' && ready < 0) ready = j;
      if (t.state === 'idle' && idle < 0) idle = j;
    });
    return { ready, idle };
  }
  // at = when the game logged it. Uses from before the newest table time are already counted (live, caught up
  // at start, or "Harvested all"), so a restart never counts the same harvest twice.
  // No table is ready by our clock, yet the game says one was harvested: our grow time is too long (Kefir publishes
  // none). If a table is at least EARLY_OK of the way through, take it as harvested (the one furthest along) and
  // shorten the base grow time to match, so the next cycle lines up with the game. Uses earlier than that
  // (pressing E on a table that's still growing) are ignored.
  const EARLY_OK = 0.75;
  function earlyHarvest(rooms, now) {
    let best = null;
    for (const i of rooms) {
      const r = G.rooms[i - 1], ms = growMs(r);
      for (let j = 0; j < r.tables; j++) {
        const st0 = r.th[j];
        if (!st0 || st0 >= now) continue;
        const f = (now - st0) / ms;
        if (f >= EARLY_OK && f < 1 && (!best || f > best.f)) best = { i, j, f, el: now - st0, pct: growPct(r) };
      }
    }
    if (!best) return null;
    const base = Math.round(best.el * (1 + best.pct / 100) / MIN * 10) / 10;
    if (base >= 5 && base < G.base) {
      G.base = base; saveG();
      logAlert('grow-time-learned');
      if (R.gbase) R.gbase.value = String(base);
      document.querySelectorAll('input[data-in="growbase"]').forEach(el => { el.value = String(base); });
    }
    return { i: best.i, j: best.j };
  }
  function autoGrow(at) {
    const real = Date.now();
    const now = at && at <= real + 5000 ? Math.min(at, real) : real;
    if (!RR.prefs.autoGrow || Math.abs(now - lastTable) < TABLE_GAP) return;
    const newest = Math.max(0, ...growRooms().map(i => Math.max(0, ...G.rooms[i - 1].th)));
    if (now <= newest) return;
    const rooms = growRooms();
    const order = lastRoom && rooms.includes(lastRoom) && now - lastTable < 5 * MIN ? [lastRoom, ...rooms.filter(i => i !== lastRoom)] : rooms;
    const picks = order.map(i => ({ i, ...pickTable(i, now) }));
    const here = picks[0] && (picks[0].ready >= 0 ? picks[0].ready : picks[0].idle) >= 0 ? picks[0] : null;
    const hit = here ? { i: here.i, j: here.ready >= 0 ? here.ready : here.idle }
      : (p => (p ? { i: p.i, j: p.ready } : null))(picks.find(p => p.ready >= 0)) ||
        (p => (p ? { i: p.i, j: p.idle } : null))(picks.find(p => p.idle >= 0)) ||
        earlyHarvest(order, now);
    if (!hit) return;
    lastTable = now; lastRoom = hit.i;
    harvestTable(hit.i, hit.j, now);
    logAlert(`auto-table-${hit.i}-${hit.j + 1}`);
  }
  // Benches, reactors and the freezer: loading one starts its timer. Loading the 4 benches of a workshop takes
  // a minute or two, so loads soon after an automatic start restart that same timer (ready = last crate in);
  // a load after that goes to a workshop that is idle or finished. Running timers are never cut short otherwise.
  const LOAD_SPAN = 3 * MIN;
  const autoLoad = {}; // timer id -> last automatic start
  function autoStart(ids, start, label) {
    const now = Date.now();
    const recent = ids.find(id => autoLoad[id] && now - autoLoad[id] < LOAD_SPAN && RR.timers.get(id) && RR.timers.get(id).end > now);
    const free = ids.find(id => { const t = RR.timers.get(id); return !t || t.end <= now; });
    const id = recent || free;
    if (!id) return false;
    autoLoad[id] = now;
    start(id);
    logAlert('auto-' + label + '-' + id);
    return true;
  }
  const shopIds = () => [1, 2].filter(i => i === 1 || W.two).map(i => 'workshop-' + i);
  const reactorIds = () => [1, 2].filter(i => i === 1 || C.two).map(rid);
  function onLog(e) {
    const type = e && e.type;
    if (type === 'city:enter') {
      const t = RR.timers.get('city');
      if (t && t.end > Date.now()) return; // already running
      startCity(); logAlert('auto-city-start');
    } else if (type === 'city:leave') {
      if (!RR.timers.get('city')) return;
      RR.timers.stop('city'); logAlert('auto-city-stop');
    } else if (type === 'grow:use') autoGrow(Number(e.at) || 0);
    else if (type === 'bench:load') {
      if (!RR.prefs.autoCargo || !autoStart(shopIds(), id => startShop(Number(id.split('-')[1])), 'bench')) return;
    } else if (type === 'reactor:load') {
      if (!RR.prefs.autoLab || !autoStart(reactorIds(), id => startReactor(Number(id.split('-')[1])), 'reactor')) return;
    } else if (type === 'freezer:load' || type === 'freezer:use') {
      // "use" means the log didn't say which way: only start a freezer that isn't already counting
      const t = RR.timers.get('freezer');
      if (!RR.prefs.autoLab || (type === 'freezer:use' && t && t.end > Date.now())) return;
      if (!autoStart(['freezer'], () => startFreezer(), 'freezer')) return;
    } else return;
    paint(true);
  }

  RR.module('timers', () => {
    // a timer still running for a removed slot keeps its card visible
    if (RR.timers.get('grow-2')) G.two = true;
    if (RR.timers.get(rid(2))) C.two = true;
    if (RR.timers.get('workshop-2')) W.two = true;
    RR.on('hotkey', onHotkey); // these work without the tab's DOM
    RR.on('log', onLog);
    root = document.getElementById('tab-timers');
    if (!root) return;

    root.innerHTML = lab('City timer', 'Looty Bay · 40 min') + cityHTML() +
      lab('Grow rooms', '2 rooms · 12 tables max') + '<div data-sec="grow"></div>' +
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
    root.addEventListener('input', e => { if (e.target.matches('input[data-in="bush"]')) setBush(e.target, false); });
    root.addEventListener('change', e => {
      const el = e.target;
      if (el.matches('input[data-in="bush"]')) { setBush(el, true); return; }
      if (el.matches('input[data-in="tables"]')) {
        const r = G.rooms[(Number(el.dataset.n) || 1) - 1], v = Math.round(RR.num(el.value, NaN));
        if (r && v >= 1 && v <= TABLES && v !== r.tables) {
          r.tables = v;
          for (let j = v; j < TABLES; j++) r.th[j] = 0; // tables taken away stop counting
          saveG(); syncRoom(Number(el.dataset.n) || 1);
        }
        if (r) el.value = String(r.tables);
        paint(true);
        return;
      }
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

    RR.on('prefs', () => paint(true)); // the "Auto: game log" chip follows RR.prefs.autoLog
    RR.on('timers', () => paint());
    RR.on('tab', name => { if (name === 'timers') paint(true); });
    paint(true);
  });

  RR.tick(() => {
    if (!root) return;
    cityAlerts();
    trayAlerts();
    bushAlerts();
    paint();
  });

  // `npm run smoke` reads this to check the math
  RR.report.timers = () => {
    const combos = {};
    for (let m = 0; m < 1 << GROW_UP.length; m++) {
      const on = GROW_UP.filter((_, j) => m & (1 << j));
      combos[on.map(u => u.k).join('+') || 'none'] = r2(growMs(Object.fromEntries(on.map(u => [u.k, true]))) / MIN);
    }
    const ctx = sellCtx();
    const rooms = growRooms().map(i => {
      const r = G.rooms[i - 1], pay = payout(r, ctx);
      return {
        room: i, upgrades: GROW_UP.filter(u => r[u.k]).map(u => u.k).join('+') || 'none', min: r2(growMs(r) / MIN),
        bushes: RAR.map(x => r[x.k]).join('/'), reservoir: r.res, perHarvest: [pay.min, pay.avg, pay.max],
        perHour: Math.round(pay.avg * HOUR / growMs(r))
      };
    });
    const reactorSec = {};
    for (const k of Object.keys(TIERS)) reactorSec[TIERS[k].name] = batchMs(k) / 1000;
    // hand-set last-day case: 36 Legendary, no reservoir, Notoriety 5 at Looty Bay, 55 min grow, 100 min to the wipe
    const leg36 = { unc: 0, epic: 0, leg: 36, res: false }, n5 = { not: 5, spot: 'looty' };
    const adv = advice(leg36, n5, 100 * MIN, 55 * MIN);
    return {
      rendered: !!root && !!root.querySelector('#tleft'),
      growBaseMin: G.base,
      growMin: combos,
      rooms,
      sell: ctx,
      payoutExample: payout(leg36, n5).avg, // 36 × 3 bags × $8k × 1.5 = 1296000
      sellAdvice: { harvestsLeft: adv.harvests, keep: adv.keepAll, sell: adv.sell, verdict: adv.sellKeys.length ? 'sell' : 'keep', text: adviceText(adv).main },
      hotkeys: Object.keys(HOT),
      autoChip: !!root && !!root.querySelector('[data-r="cauto"]:not([hidden])'),
      noSideScroll: !root || root.hidden || root.scrollWidth <= root.clientWidth + 1,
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
