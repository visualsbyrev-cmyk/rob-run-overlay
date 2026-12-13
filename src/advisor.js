'use strict';
// "What to buy next" (top of the Calc tab): ranks purchases by how fast they pay for themselves,
// then plans the whole wipe (greedy: buy the shortest payback that still pays off, waiting for the cash).
// Reads the grow settings and bushes (RR.store 'tm-grow', Timers tab), Notoriety and the Fence sell spot
// ('tl-sell', the sell calculator) and the wipe clock (RR.wipe.end()). Own inputs live in RR.store 'ad'.
// Pins: 'advisor' (the best buy) and 'advisor:plan' (the next buys and the cash at the wipe).
// Prices: robrun.info Trade Laptop data (window.RR_PRICES, with the same figures as fallback).
// Creator figures (chem lab income) are labelled as estimates.
(() => {
  const esc = RR.esc;
  const HOUR = 36e5;

  // ---------- game data ----------
  const price = (name, b, r) => {
    const p = (window.RR_PRICES || []).find(x => x.n === name && x.cat === 'Production');
    return { b: p && p.b != null ? p.b : b, r: p && p.r != null ? p.r : r };
  };
  const COST = {
    room: price('Grow Room', 100e3, 150e3),
    table: price('Grow Table', 40e3, 30e3),
    fan: price('Fan', 25e3, 100e3),
    pump: price('Water Pump', 70e3, 200e3),
    uv: price('UV Lamp', 250e3, 500e3),
    bench: price('Contraband Workbench', 20e3, 20e3),
    lab: price('Chemical Laboratory', 110e3, 160e3),
    reactor: price('Chemical Reactor', 40e3, 20e3),
    freezer: price('Industrial Freezer', 20e3, 15e3),
    labTable: price('Lab Table', 15e3, 10e3)
  };
  const LAB_PARTS = ['lab', 'reactor', 'freezer', 'labTable'];
  const UP = [ // grow table upgrades: speed bonus and the plot level they need
    { k: 'fan', one: 'Fan', many: 'Fans', pct: 0.12, plot: 1 },
    { k: 'pump', one: 'Water Pump', many: 'Water Pumps', pct: 0.14, plot: 2 },
    { k: 'uv', one: 'UV Lamp', many: 'UV Lamps', pct: 0.24, plot: 3 }
  ];
  const RAR = [{ k: 'unc', bag: 4000 }, { k: 'epic', bag: 6000 }, { k: 'leg', bag: 8000 }]; // harvest bag, Notoriety 1 (timers.js)
  const BUSHES = 6, MAX_TABLES = 6, MAX_UP = 2 * MAX_TABLES, MAX_BENCH = 8, MAX_REACTOR = 2;
  const BAGS = 3, RES_BAGS = 0.75; // per bush per harvest; a reservoir adds about 0.75
  const FENCE_BONUS = [0, 0.10, 0.20, 0.35, 0.50]; // by Notoriety 1-5 (same as tools.js)
  const SPOTS = {
    looty: { t: 'Looty Bay', p: 0 }, sc1: { t: 'Sales Center L1', p: 0.10 },
    sc2: { t: 'Sales Center L2', p: 0.20 }, high: { t: 'Highlands', p: 0.30 }
  };
  const BENCH_HR = 50000; // one crate per 30 min, $25k profit each
  const REACTOR_HR = 200000; // creator estimate for a Tier I reactor
  const RS = [ // "already researched" checkboxes
    { k: 'table', t: 'Grow Table' }, { k: 'fan', t: 'Fan' }, { k: 'pump', t: 'Water Pump' },
    { k: 'uv', t: 'UV Lamp' }, { k: 'bench', t: 'Workbench', full: 'Contraband Workbench' }, { k: 'lab', t: 'Chem Lab' }
  ];
  const PLAN_STEPS = 25, PLAN_NO_WIPE_H = 24, PIN_PLAN_ROWS = 6, REPORT_PLAN_ROWS = 5, DEF_PLAY = 6;

  // ---------- saved inputs ----------
  const obj = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const arr = v => (Array.isArray(v) ? v : []);
  // whole number in [lo, hi]; blank or unreadable gives fb
  const whole = (v, lo, hi, fb) => {
    if (v == null || String(v).trim() === '') return fb;
    const n = Math.round(Number(v));
    return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fb;
  };
  const s0 = obj(RR.store.get('ad', null));
  // null = not set by you: tables, upgrades and plot then follow the Timers tab
  const S = {
    cash: typeof s0.cash === 'string' ? s0.cash : '',
    plot: whole(s0.plot, 1, 3, null),
    t: [0, 1].map(i => whole(arr(s0.t)[i], 0, MAX_TABLES, null)),
    fan: whole(s0.fan, 0, MAX_UP, null),
    pump: whole(s0.pump, 0, MAX_UP, null),
    uv: whole(s0.uv, 0, MAX_UP, null),
    bench: whole(s0.bench, 0, MAX_BENCH, 0),
    reactor: whole(s0.reactor, 0, MAX_REACTOR, 0),
    play: whole(s0.play, 1, 24, DEF_PLAY), // hours you play a day: income only counts while you're on
    rs:Object.fromEntries(RS.map(r => [r.k, obj(s0.rs)[r.k] === true])),
    open: s0.open !== false // "Your setup" starts open
  };
  const save = () => RR.store.set('ad', S);

  // "350k", "1.2m", "1,200,000", "$2,4m" -> dollars. '' -> null. Unreadable -> NaN.
  function parseMoney(v) {
    let s = String(v == null ? '' : v).trim().toLowerCase().replace(/[$\s_]/g, '');
    if (!s) return null;
    if (/^\d+,\d{1,2}(k|m|b|mil|bn)$/.test(s)) s = s.replace(',', '.'); // decimal comma before a suffix
    s = s.replace(/,/g, '');
    const m = /^(\d+(?:\.\d*)?|\.\d+)(k|m|mil|b|bn)?$/.exec(s);
    if (!m) return NaN;
    return Math.round(parseFloat(m[1]) * ({ k: 1e3, m: 1e6, mil: 1e6, b: 1e9, bn: 1e9 }[m[2]] || 1));
  }

  // ---------- context from the other tabs ----------
  function growCtx() {
    const g = obj(RR.store.get('tm-grow', {}));
    const b = Number(g.base);
    const two = g.two === true;
    const rooms = [0, 1].map(i => {
      const r = i === 0 || two ? obj(arr(g.rooms)[i]) : {};
      const q = RAR.map(x => Math.max(0, Math.round(Number(r[x.k]) || 0)));
      const n = q.reduce((s, x) => s + x, 0);
      return {
        n, res: r.res === true, fan: r.fan === true, pump: r.pump === true, uv: r.uv === true,
        bag: n ? RAR.reduce((s, x, j) => s + q[j] * x.bag, 0) / n : RAR[0].bag // no bushes entered: Uncommon
      };
    });
    return { base: Number.isFinite(b) && b >= 1 && b <= 600 ? b : 55, rooms };
  }
  function sellCtx() {
    const s = obj(RR.store.get('tl-sell', {})), n = Math.round(Number(s.not));
    return { not: n >= 1 && n <= 5 ? n : 5, spot: Object.prototype.hasOwnProperty.call(SPOTS, s.spot) ? s.spot : 'looty' };
  }
  const wipeEnd = () => {
    try { const e = RR.wipe && typeof RR.wipe.end === 'function' ? RR.wipe.end() : null; return Number.isFinite(e) ? e : null; } catch { return null; }
  };

  // ---------- math ----------
  const sellMult = c => (1 + FENCE_BONUS[c.not - 1]) * (1 + SPOTS[c.spot].p);
  const speed = ups => 1 + UP.reduce((s, u) => s + (ups[u.k] ? u.pct : 0), 0);
  // $/hr of one table: 6 bushes × bags per bush × bag price × sell multiplier ÷ grow hours
  const tableHr = (room, ups, c, base) => BUSHES * (BAGS + (room.res ? RES_BAGS : 0)) * room.bag * sellMult(c) / (base / speed(ups) / 60);

  // A setup: grow tables in order [{room, ups}], plot level, benches, reactors and research done.
  // The plan copies and changes it; candidates() and income() only read these fields.
  const clone = st => ({
    list: st.list.map(x => ({ room: x.room, ups: Object.assign({}, x.ups) })),
    plot: st.plot, bench: st.bench, reactor: st.reactor, rs: Object.assign({}, st.rs)
  });
  function counts(st) {
    const t = [0, 0], up = { fan: 0, pump: 0, uv: 0 };
    for (const x of st.list) { t[x.room]++; for (const u of UP) if (x.ups[u.k]) up[u.k]++; }
    return { t, T: st.list.length, up };
  }
  const income = (st, hr) => st.list.reduce((s, x) => s + hr(x.room, x.ups), 0) + st.bench * BENCH_HR + st.reactor * REACTOR_HR;

  // your setup, with the Timers tab filling in what you haven't set
  function setup(g) {
    const t = [0, 1].map(i => (S.t[i] != null ? S.t[i] : Math.min(MAX_TABLES, Math.ceil(g.rooms[i].n / BUSHES))));
    const T = t[0] + t[1];
    const up = {};
    for (const u of UP) up[u.k] = Math.min(T, S[u.k] != null ? S[u.k] : g.rooms.reduce((s, r, i) => s + (r[u.k] ? t[i] : 0), 0));
    const has = k => g.rooms.some((r, i) => t[i] > 0 && r[k]);
    const plot = S.plot != null ? S.plot : has('uv') ? 3 : has('pump') ? 2 : 1;
    // owning one means it's researched
    const owned = { table: T > 0, fan: up.fan > 0, pump: up.pump > 0, uv: up.uv > 0, bench: S.bench > 0, lab: S.reactor > 0 };
    const rs = {};
    for (const r of RS) rs[r.k] = S.rs[r.k] || owned[r.k];
    // the first N tables (room 1, then room 2) carry the N upgrades of each kind
    const list = [];
    for (let i = 0, k = 0; i < 2; i++) for (let j = 0; j < t[i]; j++, k++) list.push({ room: i, ups: { fan: k < up.fan, pump: k < up.pump, uv: k < up.uv } });
    return { list, plot, bench: S.bench, reactor: S.reactor, rs, t, T, up, owned, play: S.play };
  }

  // what you could buy next from a setup; apply(st) returns the setup after buying it (locked ones have none)
  function candidates(st, hr) {
    const { t, T } = counts(st);
    const research = (k, r) => (st.rs[k] ? 0 : r);
    const rooms = [0, 1].filter(i => t[i] > 0); // a room with at least one table counts as owned
    const buy = fn => s0 => { const s = clone(s0); fn(s); return s; };
    const out = [];

    // grow table: goes in the first owned room with space
    {
      const res = research('table', COST.table.r);
      const into = rooms.find(i => t[i] < MAX_TABLES);
      const o = { id: 'table', name: 'Grow Table', cost: COST.table.b + res, res, note: 'Needs 6 more bushes' };
      if (!rooms.length) { o.lock = 'Needs a grow room: buy Grow Room + first table'; o.add = hr(0, {}); }
      else if (into == null) { o.lock = rooms.length < 2 ? 'Room full at 6 tables: needs a second grow room' : 'Both grow rooms are full'; o.add = hr(rooms[0], {}); }
      else {
        o.add = hr(into, {});
        if (rooms.length > 1 || into === 1) o.note += ` · room ${into + 1}`;
        o.apply = buy(s => { s.list.push({ room: into, ups: {} }); s.rs.table = true; });
      }
      out.push(o);
    }
    // fan, water pump, UV lamp: the first table without one, or every table still without one
    for (const u of UP) {
      const left = [];
      st.list.forEach((x, i) => { if (!x.ups[u.k]) left.push(i); });
      if (T && !left.length) continue; // every table has one
      const res = research(u.k, COST[u.k].r);
      const gain = i => { const x = st.list[i]; return hr(x.room, Object.assign({}, x.ups, { [u.k]: true })) - hr(x.room, x.ups); };
      const fit = idx => buy(s => { for (const i of idx) s.list[i].ups[u.k] = true; s.rs[u.k] = true; });
      const lock = st.plot < u.plot ? `Needs a Level ${u.plot} plot` : !T ? 'Needs a grow table first' : null;
      out.push({ id: u.k, name: u.one, cost: COST[u.k].b + res, res, add: left.length ? gain(left[0]) : 0, lock,
        note: `+${Math.round(u.pct * 100)}% grow speed on one table`, apply: lock ? null : fit(left.slice(0, 1)) });
      if (!lock && left.length > 1) {
        out.push({ id: u.k + '-all', name: `${left.length} ${u.many}`, cost: COST[u.k].b * left.length + res, res,
          add: left.reduce((s, i) => s + gain(i), 0), note: `${u.many} on all remaining tables`, apply: fit(left) });
      }
    }
    // grow room, sold together with its first table
    if (rooms.length < 2) {
      const first = !rooms.length, idx = [0, 1].find(i => t[i] === 0);
      const rr = first ? COST.room.r : 0; // the second room needs no new research
      const tr = research('table', COST.table.r);
      const spare = !first && t[rooms[0]] < MAX_TABLES;
      out.push({ id: 'room', name: first ? 'Grow Room + first table' : 'Second grow room + first table',
        cost: COST.room.b + rr + COST.table.b + tr, res: rr + tr, add: hr(idx, {}),
        note: 'Needs 6 more bushes' + (spare ? ` · room ${rooms[0] + 1} still has space, and a table there costs less` : ''),
        apply: buy(s => { s.list.push({ room: idx, ups: {} }); s.rs.table = true; }) });
    }
    if (st.bench < MAX_BENCH) {
      const res = research('bench', COST.bench.r);
      out.push({ id: 'bench', name: 'Contraband Workbench', cost: COST.bench.b + res, res, add: BENCH_HR,
        note: 'Only while you keep it busy: buy crates and drive them to the Smuggler',
        apply: buy(s => { s.bench++; s.rs.bench = true; }) });
    }
    if (st.reactor === 0) {
      const b = LAB_PARTS.reduce((s, k) => s + COST[k].b, 0), r = st.rs.lab ? 0 : LAB_PARTS.reduce((s, k) => s + COST[k].r, 0);
      out.push({ id: 'lab', name: 'Chem Lab', cost: b + r, res: r, add: REACTOR_HR, est: true,
        note: 'Lab, reactor, freezer and lab table · income is a creator estimate (Tier I reactor) · reagents run out late in the wipe',
        apply: buy(s => { s.reactor = 1; s.rs.lab = true; }) });
    }
    if (st.reactor < MAX_REACTOR) {
      const lock = st.reactor === 0 ? 'Needs the Chem Lab first' : null;
      out.push({ id: 'reactor', name: 'Second reactor', cost: COST.reactor.b, res: 0, add: REACTOR_HR, est: true, lock,
        note: 'Income is a creator estimate (Tier I reactor) · reagents run out late in the wipe',
        apply: lock ? null : buy(s => { s.reactor++; }) });
    }
    return out;
  }

  // Whole-wipe plan, in play time: from now to the wipe (or the next day with no wipe time), save all income for buys.
  // Each step takes the shortest payback among the unlocked buys that still pay off after waiting for the cash.
  // H = play hours to plan; every time inside is play time.
  function simulate(st0, hr, cash0, H, wipe, now) {
    const inc0 = income(st0, hr);
    let st = st0, cash = cash0, inc = inc0, t = 0;
    const rows = [];
    while (rows.length < PLAN_STEPS && t < H) {
      const left = H - t;
      let pick = null;
      for (const o of candidates(st, hr)) {
        if (o.lock || !o.apply || !(o.add > 0)) continue;
        const wait = o.cost <= cash ? 0 : inc > 0 ? (o.cost - cash) / inc : Infinity;
        if (!(o.add * (left - wait) - o.cost > 0)) continue; // wouldn't pay back before the end
        const pb = o.cost / o.add;
        if (!pick || pb < pick.pb - 1e-9 || (pb - pick.pb < 1e-9 && o.add > pick.o.add)) pick = { o, pb, wait };
      }
      if (!pick) break;
      t += pick.wait;
      cash = Math.max(0, cash + inc * pick.wait - pick.o.cost);
      st = pick.o.apply(st);
      inc = income(st, hr);
      rows.push({ at: t, name: pick.o.name, cost: pick.o.cost, hr: inc });
    }
    const end = cash + inc * (H - t), nothing = cash0 + inc0 * H;
    return { rows, end, nothing, gain: end - nothing, H, wipe, now, cash0, inc0 };
  }

  function model(now = Date.now()) {
    const g = growCtx(), c = sellCtx(), st = setup(g);
    const hr = (room, ups) => tableHr(g.rooms[room], ups, c, g.base);
    const nowHr = income(st, hr);
    const cands = candidates(st, hr);

    // payback, wipe and cash
    const end = wipeEnd();
    const hLeft = end != null && end > now ? (end - now) / HOUR : null; // wall-clock hours
    // income only counts while you play: payback and the plan run on play hours
    const share = st.play / 24;
    const playLeft = hLeft != null ? hLeft * share : null;
    const cashRaw = parseMoney(S.cash);
    const cash = Number.isFinite(cashRaw) ? cashRaw : null;
    for (const o of cands) {
      o.pb = o.add > 0 ? o.cost / o.add : Infinity; // hours of play
      o.net = playLeft != null && o.add > 0 ? o.add * playLeft - o.cost : null;
      o.loss = o.net != null && o.net < 0;
      o.short = cash != null ? Math.max(0, o.cost - cash) : 0;
    }
    // unlocked first, then the shortest payback; a tie goes to the bigger income
    cands.sort((a, b) => (!!a.lock - !!b.lock) || (a.pb - b.pb) || (b.add - a.add));
    const pool = cands.filter(o => !o.lock && o.add > 0);
    const best = pool.find(o => !o.short && !o.loss) || null;
    const plan = simulate(st, hr, cash || 0, playLeft != null ? playLeft : PLAN_NO_WIPE_H * share, playLeft != null, now);
    return { g, c, st, cands, pool, best, nowHr, hLeft, playLeft, wipePassed: end != null && end <= now, cash, cashRaw, plan };
  }

  // the pins ask every 500 ms: reuse a model up to 5 s old (inputs re-render, which refreshes it)
  let memo = null;
  const latest = () => {
    if (!memo || Date.now() - memo.at > 5000) memo = { at: Date.now(), m: model() };
    return memo.m;
  };

  // ---------- formatting ----------
  const money = RR.money;
  const perHr = n => '+' + money(n) + '/hr';
  function pbText(h) {
    if (!Number.isFinite(h)) return '–';
    const m = h * 60;
    if (m < 1) return 'under 1 min';
    if (m < 59.5) return Math.round(m) + ' min';
    if (h < 10) {
      let H = Math.floor(h), M = Math.round((h - H) * 60);
      if (M === 60) { H++; M = 0; }
      return H + 'h' + (M ? ' ' + M + 'm' : '');
    }
    if (h < 48) return Math.round(h) + ' h';
    return +(h / 24).toFixed(1) + ' days';
  }
  const leftText = h => (h >= 24 ? `${Math.floor(h / 24)}d ${Math.floor(h % 24)}h` : `${Math.floor(h)}h ${Math.floor((h % 1) * 60)}m`);
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  // plan times are play time from now: "now", "15 min", "1h 10m"
  const whenText = h => (h * 60 < 1 ? 'now' : pbText(h));
  const playText = h => (h >= 10 ? Math.round(h) + ' h' : pbText(h)); // play hours left, e.g. "30 h"
  // the same buy repeated at the same moment shows as one row: "8 × Contraband Workbench"
  function planGroups(p) {
    const out = [];
    for (const r of p.rows) {
      const when = whenText(r.at), last = out[out.length - 1];
      if (last && last.name === r.name && last.when === when) { last.n++; last.cost += r.cost; last.hr = r.hr; }
      else out.push({ when, name: r.name, n: 1, cost: r.cost, hr: r.hr });
    }
    return out;
  }
  const groupName = g => (g.n > 1 ? `${g.n} × ${g.name}` : g.name);
  const planRow = g => `${g.when}: ${groupName(g)} (${money(g.cost)}) → ${money(g.hr)}/hr`;
  const planEndText = p => `${money(p.end)} cash (+${money(Math.max(0, p.gain))} vs buying nothing)`;
  const planEmpty = p => (!p.cash0 && !p.inc0 ? 'No cash and no income yet: enter your cash on hand to plan'
    : `Nothing pays back ${p.wipe ? 'before the wipe' : 'within the next day'}: keep the cash`);
  const planEndCap = p => (p.wipe ? 'At the wipe' : 'In a day');

  // the best-pick box, also used by the 'advisor' pin
  function bestInfo(m) {
    const b = m.best;
    const nocash = m.cash == null ? 'Enter your cash on hand to rule out what you can\'t afford.' : '';
    if (b) {
      return { cls: '', lime: true, big: 'Buy: ' + b.name, pinBig: b.name, pinCls: 'lime',
        sub: `pays back in ${pbText(b.pb)} of play · ${perHr(b.add)}${b.est ? ' (est.)' : ''}`,
        lines: [`Costs ${money(b.cost)}` + (b.res ? ` with ${money(b.res)} research` : '') + (b.net != null ? ` · ${'+' + money(b.net)} by the wipe` : ''), nocash] };
    }
    if (!m.pool.length) return { cls: ' ad-save', big: 'Nothing to buy', sub: 'Everything here is locked or maxed out', lines: [] };
    if (!m.pool.some(o => !o.short)) {
      const next = m.pool.find(o => !o.loss) || m.pool[0];
      return { cls: ' ad-save', big: 'Save up', sub: `next: ${next.name} · need ${money(next.short)} more`,
        lines: [`Costs ${money(next.cost)} · pays back in ${pbText(next.pb)} of play · ${perHr(next.add)}`] };
    }
    // everything you can afford would still be paying itself off when the server wipes
    const later = m.pool.find(o => !o.loss);
    return { cls: ' ad-hold', big: 'Keep the cash', pinCls: 'warn', sub: 'Nothing you can afford pays back before the wipe',
      lines: [later ? `${later.name} would, with ${money(later.short)} more.` : '', nocash] };
  }

  // ---------- pins ----------
  function pinCard(key) {
    const m = latest();
    if (key === 'advisor') {
      const b = bestInfo(m);
      return { title: 'Buy next', big: b.pinBig || b.big, sub: b.sub, cls: b.pinCls };
    }
    if (key === 'advisor:plan') {
      const p = m.plan;
      return {
        title: 'Wipe plan',
        sub: (p.wipe ? `Wipe in ${leftText(m.hLeft)}, ${playText(p.H)} of play` : `No wipe time set: next day, ${playText(p.H)} of play`) + ' · times are play time',
        sections: [
          { cap: 'Next buys', items: p.rows.length ? planGroups(p).slice(0, PIN_PLAN_ROWS).map(planRow) : [planEmpty(p)], ordered: p.rows.length > 0 },
          { cap: planEndCap(p), items: [planEndText(p)] }
        ]
      };
    }
    return null;
  }
  const pinBtn = (key, what) => (RR.pins && typeof RR.pins.button === 'function' ? RR.pins.button(key, what) : '');

  // ---------- DOM ----------
  let root = null, $ = null;
  const numField = (k, label, max, aria, min = 0) => `<label class="ad-f"><span class="ad-fl">${label}</span><input type="number" min="${min}" max="${max}" step="1" inputmode="numeric" data-k="${k}" aria-label="${aria}"></label>`;
  const html = () => `
    <div class="tl-head ad-head" id="ad-adv"><span class="lab"><span class="pn">What to buy next</span></span><span class="pw">Fastest payback first</span></div>
    <div class="plate ad-p">
      <label class="ad-cash"><span class="cap">Cash on hand</span><input type="text" id="ad-cash" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="e.g. 350k or 1.2m"><span class="ad-ce" id="ad-ce"></span></label>
      <div class="ad-best" id="ad-best">
        <div class="ad-bh"><span class="cap">Best buy now</span>${pinBtn('advisor', 'the best buy')}</div>
        <div id="ad-bestc" role="status" aria-live="polite"></div>
      </div>
      <details class="ad-set" id="ad-set"${S.open ? ' open' : ''}>
        <summary><span class="ad-sum">Your setup</span><span class="ad-rc" id="ad-rc"></span></summary>
        <div class="ad-setb">
          <div class="ad-g3">
            <label class="ad-f"><span class="ad-fl">Plot level</span><select data-k="plot" aria-label="Plot level">${[1, 2, 3].map(n => `<option value="${n}">${n}</option>`).join('')}</select></label>
            ${numField('t0', 'Room 1 tables', MAX_TABLES, 'Grow tables in room 1')}
            ${numField('t1', 'Room 2 tables', MAX_TABLES, 'Grow tables in room 2')}
            ${numField('fan', 'Fans', MAX_UP, 'Tables with a fan')}
            ${numField('pump', 'Water pumps', MAX_UP, 'Tables with a water pump')}
            ${numField('uv', 'UV lamps', MAX_UP, 'Tables with a UV lamp')}
            ${numField('bench', 'Benches', MAX_BENCH, 'Contraband benches owned')}
            ${numField('reactor', 'Reactors', MAX_REACTOR, 'Chem lab reactors owned')}
            ${numField('play', 'Hours you play a day', 24, 'Hours you play a day', 1)}
          </div>
          <p class="fine ad-hint">Tables start from your bushes on the Timers tab (6 a table). Fans, pumps, UV lamps: how many tables have one. Pump needs a Level 2 plot, UV lamp Level 3. Income only counts while you play, so payback and the plan run on play time.</p>
          <div class="ad-rsw"><span class="cap">Already researched</span>
            <div class="ad-rsl">${RS.map(r => `<label class="ad-rs" data-rsl="${r.k}"${r.full ? ` title="${esc(r.full)}"` : ''}><input type="checkbox" data-rs="${r.k}"><span>${esc(r.t)}</span></label>`).join('')}</div></div>
        </div>
      </details>
      <div class="ad-lh"><span class="cap">Ranked by payback (play time)</span><span class="cap ad-now" id="ad-now"></span></div>
      <ol class="ad-list" id="ad-list"></ol>
      <p class="fine ad-asm" id="ad-asm"></p>
    </div>

    <div class="tl-head ad-phd" id="ad-plan"><span class="lab tl-sm"><span class="pn" id="ad-ptitle">Plan the wipe</span></span>${pinBtn('advisor:plan', 'the wipe plan')}</div>
    <div class="plate ad-pp">
      <p class="ad-pmsg" id="ad-pmsg" hidden></p>
      <div class="ad-plh" id="ad-plh" aria-hidden="true"><span class="cap" title="Play time from now">After</span><span class="cap">Buy</span><span class="cap">Then makes</span></div>
      <ol class="ad-pl" id="ad-pl"></ol>
      <div class="ad-pe" id="ad-pe"></div>
      <p class="fine ad-pa" id="ad-pa"></p>
    </div>`;

  function rowHTML(o, rank, best) {
    const cls = ['ad-row', o.lock && 'ad-lock', !o.lock && o.short && 'ad-poor', !o.lock && o.loss && 'ad-loss', o === best && 'ad-top'].filter(Boolean).join(' ');
    const bits = [];
    if (o.lock) bits.push(`<span class="ad-why">${esc(o.lock)}</span>`);
    else {
      if (o.short) bits.push(`<span class="ad-need">Need ${esc(money(o.short))} more</span>`);
      if (o.net != null) {
        bits.push(o.loss ? `<span class="ad-lose">Won't pay back before the wipe (${esc(money(o.net))})</span>`
          : `<span class="ad-net">${esc('+' + money(o.net))} by the wipe</span>`);
      }
    }
    const pb = o.lock ? '<span class="ad-pb ad-pbl">Locked</span>' : `<span class="ad-pb" title="${esc('Pays back in ' + pbText(o.pb))}">${esc(pbText(o.pb))}</span>`;
    const notes = [o.res ? `With ${money(o.res)} research` : '', o.note].filter(Boolean).join(' · ');
    return `<li class="${cls}"><span class="ad-rk">${o.lock ? '–' : rank}</span><b class="ad-nm">${esc(o.name)}</b>${pb}
      <div class="ad-ln"><span class="chip ad-cost"><i>Cost</i> ${esc(money(o.cost))}</span>${o.add > 0 ? `<span class="chip ad-gain">${esc(perHr(o.add))}${o.est ? ' <i>est.</i>' : ''}</span>` : ''}${bits.join('')}</div>
      ${notes ? `<p class="ad-note">${esc(notes)}</p>` : ''}</li>`;
  }

  function renderPlan(m) {
    const p = m.plan;
    $('#ad-ptitle').textContent = p.wipe ? 'Plan the wipe' : `Plan the next day (${playText(p.H)} of play)`;
    const msg = p.wipe ? '' : m.wipePassed ? 'The wipe time has passed: set the new server time on the Wipe tab. Planning the next day instead.'
      : 'Set the server time on the Wipe tab to plan the wipe. Planning the next day instead.';
    const pm = $('#ad-pmsg');
    pm.textContent = msg;
    pm.hidden = !msg;
    $('#ad-plh').hidden = !p.rows.length;
    $('#ad-pl').innerHTML = p.rows.length
      ? planGroups(p).map(g => `<li class="ad-prw"><span class="ad-pwh">${esc(g.when)}</span><span class="ad-pnm"><b>${esc(groupName(g))}</b><span class="chip ad-cost">${esc(money(g.cost))}</span></span><span class="ad-phr">${esc(money(g.hr))}/hr</span></li>`).join('')
      : `<li class="ad-pnone">${esc(planEmpty(p))}</li>`;
    $('#ad-pe').innerHTML = `<div class="ad-pec"><span class="cap">${planEndCap(p)}</span><b class="ad-lm">${esc(money(p.end))}</b></div>` +
      `<div class="ad-pec"><span class="cap">Buy nothing</span><b>${esc(money(p.nothing))}</b></div>` +
      `<div class="ad-pec"><span class="cap">Gain</span><b class="${p.gain > 0 ? 'ad-lm' : ''}">${esc('+' + money(Math.max(0, p.gain)))}</b></div>`;
    $('#ad-pa').textContent = `Times are play time at ${m.st.play} h a day` + (p.wipe ? ` (${playText(p.H)} of play before the wipe). ` : '. ') +
      `Income only counts while you play; bushes keep growing offline, which adds a bit (not modelled). ` +
      `Plan assumes all income is saved for buys, starting from the cash entered above, and buys as soon as each is affordable. ` +
      `Plot level stays as entered (plot upgrades aren't modelled). New tables need 6 bushes each, which aren't costed. ` +
      `Bench income needs you to keep it busy; chem lab income is a creator estimate. Stops at ${PLAN_STEPS} buys.`;
  }

  // the value that counts for each field (yours, or the Timers default, clamped)
  const fieldVal = (st, k) => ({ plot: st.plot, t0: st.t[0], t1: st.t[1], fan: st.up.fan, pump: st.up.pump, uv: st.up.uv, bench: st.bench, reactor: st.reactor, play: st.play }[k]);
  // put the effective values into the fields (not the one you're typing in)
  function syncInputs(m) {
    const st = m.st;
    for (const el of root.querySelectorAll('[data-k]')) {
      if (UP.some(u => u.k === el.dataset.k)) el.max = String(st.T);
      if (el === document.activeElement) continue;
      const v = String(fieldVal(st, el.dataset.k));
      if (el.value !== v) el.value = v;
    }
    for (const el of root.querySelectorAll('[data-rs]')) {
      const k = el.dataset.rs, own = st.owned[k];
      el.checked = st.rs[k];
      el.disabled = own;
      el.parentElement.title = own ? 'You own one, so it\'s researched' : (RS.find(r => r.k === k).full || '');
    }
  }

  function render() {
    if (!root) return;
    const m = model(), st = m.st;
    memo = { at: Date.now(), m };
    syncInputs(m);

    // cash echo
    const ce = $('#ad-ce'), raw = S.cash.trim(), bad = raw !== '' && !Number.isFinite(m.cashRaw);
    $('#ad-cash').classList.toggle('tl-bad', bad);
    ce.classList.toggle('r', bad);
    ce.textContent = bad ? "Can't read that" : raw && !/^[\d,]+$/.test(raw) ? '= $' + m.cashRaw.toLocaleString('en-US') : '';

    const b = bestInfo(m);
    $('#ad-best').className = 'ad-best' + b.cls;
    $('#ad-bestc').innerHTML = `<p class="big ${b.lime ? 'lime-t ' : ''}ad-bn">${esc(b.big)}</p><p class="ad-bs">${esc(b.sub)}</p>` +
      b.lines.filter(Boolean).map(l => `<p class="ad-bx">${esc(l)}</p>`).join('');

    let rank = 0;
    $('#ad-list').innerHTML = m.cands.map(o => rowHTML(o, o.lock ? 0 : ++rank, m.best)).join('');
    $('#ad-now').textContent = `Now about ${money(m.nowHr)}/hr of play`;

    const parts = ['Plot ' + st.plot, plural(st.T, 'table', 'tables')];
    for (const u of UP) if (st.up[u.k]) parts.push(st.up[u.k] + ' ' + (st.up[u.k] === 1 ? u.one : u.many).toLowerCase());
    if (st.bench) parts.push(plural(st.bench, 'bench', 'benches'));
    if (st.reactor) parts.push(plural(st.reactor, 'reactor', 'reactors'));
    parts.push(st.play + ' h a day');
    $('#ad-rc').textContent = parts.join(' · ');

    const wipe = m.hLeft != null ? ` Wipe in ${leftText(m.hLeft)} (Wipe tab), about ${playText(m.playLeft)} of play at ${st.play} h a day.`
      : m.wipePassed ? ' The wipe time has passed: set the new server time on the Wipe tab.'
        : ' Set the server time on the Wipe tab to check payback before the wipe.';
    $('#ad-asm').textContent = `Assumes: ${+m.g.base.toFixed(1)} min base grow time (Timers settings); Notoriety ${m.c.not} at ${SPOTS[m.c.spot].t} (sell calculator); ` +
      `3 bags a bush (+0.75 next to a reservoir), bag price from your bushes, Uncommon if none; prices from robrun.info Trade Laptop data; ` +
      `chem lab income is a creator estimate.` + wipe;

    renderPlan(m);
  }

  // typed numbers: blank puts tables and upgrades back on the Timers default; benches and reactors go to 0
  const LIMIT = { t0: MAX_TABLES, t1: MAX_TABLES, fan: MAX_UP, pump: MAX_UP, uv: MAX_UP, bench: MAX_BENCH, reactor: MAX_REACTOR };
  function setNum(el, final) {
    const k = el.dataset.k;
    if (k === 'play') { // hours you play a day: 1–24, blank goes back to the default
      S.play = whole(el.value, 1, 24, DEF_PLAY);
      save();
      render();
      if (final) el.value = String(S.play);
      return;
    }
    if (!Object.prototype.hasOwnProperty.call(LIMIT, k)) return;
    const auto = k !== 'bench' && k !== 'reactor';
    const v = whole(el.value, 0, LIMIT[k], auto ? null : 0);
    if (k === 't0' || k === 't1') S.t[Number(k[1])] = v; else S[k] = v;
    save();
    render();
    if (final) el.value = String(fieldVal(memo.m.st, k)); // done typing: show the value that counts
  }

  const jumpHere = () => {
    const el = document.getElementById('ad-adv'), main = document.getElementById('main');
    if (el && main) main.scrollTop = el.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop - 16;
  };

  RR.module('advisor', () => {
    if (RR.pins && typeof RR.pins.provide === 'function') RR.pins.provide('advisor', pinCard);
    const calc = document.getElementById('tab-calc');
    if (!calc) return;
    root = document.createElement('section');
    root.className = 'ad';
    root.id = 'ad';
    root.innerHTML = html();
    $ = s => root.querySelector(s);

    // right after the Calc tab's jump row, with an "Advisor" button at its front
    const jump = calc.querySelector('.tl-cjump');
    if (jump) {
      jump.insertAdjacentElement('afterend', root);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ad-jump';
      btn.textContent = 'Advisor';
      btn.addEventListener('click', jumpHere);
      const cap = jump.querySelector('.cap');
      if (cap) cap.insertAdjacentElement('afterend', btn); else jump.prepend(btn);
    } else calc.prepend(root);

    const cashIn = $('#ad-cash');
    cashIn.value = S.cash;
    root.addEventListener('input', e => {
      const el = e.target;
      if (el === cashIn) { S.cash = el.value; save(); render(); return; }
      if (el.matches('input[type=number][data-k]')) setNum(el, false);
    });
    root.addEventListener('change', e => {
      const el = e.target;
      if (el.matches('select[data-k="plot"]')) { S.plot = whole(el.value, 1, 3, 1); save(); render(); return; }
      if (el.matches('input[data-rs]')) { S.rs[el.dataset.rs] = el.checked; save(); render(); return; }
      if (el.matches('input[type=number][data-k]')) setNum(el, true);
    });
    $('#ad-set').addEventListener('toggle', e => { S.open = e.target.open; save(); });

    // Notoriety and sell spot live in the sell calculator below
    calc.addEventListener('change', e => { if (e.target.id === 'tl-not' || e.target.id === 'tl-spot') render(); });
    RR.on('tab', n => { if (n === 'calc') render(); }); // Timers bushes and the wipe clock may have changed
    RR.on('wipe:new', render);
    RR.on('wipe:undo', render);
    setInterval(() => { if (RR.tabs.current === 'calc') render(); }, 60000); // the wipe clock
    render();
  });

  RR.report.advisor = () => {
    const m = model(), p = m.plan, main = document.getElementById('main');
    return {
      best: m.best ? m.best.name : null,
      candidates: m.cands.length,
      // one table, 6 Uncommon bushes, Notoriety 5, Looty Bay, 55 min base, no upgrades: 6 × 3 × 4000 × 1.5 / (55/60) = 117818
      check: Math.round(tableHr({ bag: RAR[0].bag, res: false }, {}, { not: 5, spot: 'looty' }, 55)),
      plan: planGroups(p).slice(0, REPORT_PLAN_ROWS).map(planRow),
      planBuys: p.rows.length,
      playHours: m.st.play,
      planEnd: { cash: Math.round(p.end), nothing: Math.round(p.nothing) },
      rendered: !!root && !!root.querySelector('.ad-list li') && !!root.querySelector('.ad-pl li'),
      noSideScroll: !main || main.scrollWidth <= main.clientWidth + 1,
      ranking: m.cands.map(o => `${o.name} | ${money(o.cost)} | ${perHr(o.add)} | ${o.lock ? 'locked: ' + o.lock : pbText(o.pb)}` +
        (!o.lock && o.short ? ` | need ${money(o.short)}` : '') + (!o.lock && o.loss ? ' | no payback by wipe' : ''))
    };
  };
})();
