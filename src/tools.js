'use strict';
// Calc tab (sell-run calculator, jail time estimator) and Info tab (price lookup, keys reference).
// Data comes from prices.js (window.RR_PRICES, window.RR_KEYS).
(() => {
  const PRICES = window.RR_PRICES || [];
  const KEYS = window.RR_KEYS || [];
  const esc = RR.esc;

  // ---------- pure helpers (also used by RR.report.tools) ----------

  // "2.4m", "350k", "$1,200,000", "2,4m", "1.5b" -> number of dollars. '' -> 0. Unreadable -> NaN.
  function parseMoney(v) {
    let s = String(v == null ? '' : v).trim().toLowerCase().replace(/[$\s_]/g, '');
    if (!s) return 0;
    if (/^\d+,\d{1,2}(k|m|b|mil|bn)$/.test(s)) s = s.replace(',', '.'); // decimal comma before a suffix
    s = s.replace(/,/g, '');
    const m = /^(\d+(?:\.\d*)?|\.\d+)(k|m|mil|b|bn)?$/.exec(s);
    if (!m) return NaN;
    const mult = { k: 1e3, m: 1e6, mil: 1e6, b: 1e9, bn: 1e9 }[m[2]] || 1;
    return Math.round(parseFloat(m[1]) * mult);
  }
  const full = n => '$' + Math.round(Number(n) || 0).toLocaleString('en-US');
  // compact: $99, $1.5k, $6k, $93.8k, $1.25M
  const km = n => {
    n = Math.round(Number(n) || 0);
    if (n >= 1e6) return '$' + (+(n / 1e6).toFixed(2)) + 'M';
    if (n >= 1e3) return '$' + (+(n / 1e3).toFixed(1)) + 'k';
    return '$' + n;
  };

  // Sell bonuses by Notoriety level 1-5
  const FENCE_BONUS = [0, 0.10, 0.20, 0.35, 0.50];
  const SMUG_BONUS = [0, 0.05, 0.10, 0.15, 0.25];
  // Where Fence goods are sold (Fence goods only)
  const SPOTS = [
    { id: 'looty', t: 'Looty Bay Fence', p: 0 },
    { id: 'sc1', t: 'Sales Center L1', p: 0.10 },
    { id: 'sc2', t: 'Sales Center L2', p: 0.20 },
    { id: 'high', t: 'Highlands', p: 0.30 }
  ];
  const RAR = ['Uncommon', 'Epic', 'Legendary'];
  const SELL = PRICES.filter(p => p.cat === 'Sell prices' && p.s > 0);
  const sid = p => p.n + '|' + (p.tier || '');
  const pct = x => '+' + Math.round(x * 100) + '%';

  function sellCalc(qty, notoriety, spotId) {
    const n = Math.min(5, Math.max(1, Math.round(Number(notoriety) || 5)));
    const fb = FENCE_BONUS[n - 1], sb = SMUG_BONUS[n - 1];
    const spot = SPOTS.find(s => s.id === spotId) || SPOTS[0];
    const units = {};
    let fence = 0, smug = 0;
    for (const p of SELL) {
      const u = p.at === 'Fence' ? Math.round(p.s * (1 + fb) * (1 + spot.p)) : Math.round(p.s * (1 + sb));
      units[sid(p)] = u;
      const q = Math.max(0, Math.floor(Number(qty && qty[sid(p)]) || 0));
      if (p.at === 'Fence') fence += u * q; else smug += u * q;
    }
    return { fence, smug, total: fence + smug, units, fb, sb, sp: spot.p, n };
  }

  const JAIL_STEP = 500000, JAIL_CAP = 40;
  const jailYears = total => Math.min(JAIL_CAP, 1 + Math.floor(Math.max(0, Number(total) || 0) / JAIL_STEP));
  const JAIL_CAP_AT = (JAIL_CAP - 1) * JAIL_STEP; // $19.5M

  RR.report.tools = () => ({
    prices: PRICES.length,
    keys: KEYS.length,
    sellExample: sellCalc({ 'Harvest Bag|Legendary': 10 }, 5, 'looty').total,
    jail: jailYears(12.6e6),
    parse: parseMoney('2.4m')
  });

  // ---------- small render helpers ----------
  const TIER_CLS = { Uncommon: 'tl-unc', Epic: 'tl-epic', Legendary: 'tl-leg', Exotic: 'tl-exo' };
  const tierChip = t => (t ? `<span class="chip ${TIER_CLS[t] || 'dim'} tl-tier">${esc(t)}</span>` : '');
  const head = (title, id, extra = '') => `<div class="tl-head"${id ? ` id="${id}"` : ''}><span class="lab"><span class="pn">${esc(title)}</span></span>${extra}</div>`;

  // =====================================================================
  // CALC TAB
  // =====================================================================
  function renderCalc(root) {
    // ---- sell-run calculator ----
    const S = Object.assign({ q: {}, not: 5, spot: 'looty', cap: '350k' }, RR.store.get('tl-sell', {}));
    if (!S.q || typeof S.q !== 'object') S.q = {};
    const saveS = () => RR.store.set('tl-sell', S);

    // rarity items as rows of 3; items without a rarity (cargo) share one row
    const groups = [];
    for (const at of ['Fence', 'Smuggler']) {
      const rar = SELL.filter(p => p.at === at && p.tier);
      const names = [...new Set(rar.map(p => p.n))];
      if (names.length) {
        groups.push({ t: at + ' goods', at, cols: ['Unc.', 'Epic', 'Leg.'], ccls: ['tl-c-unc', 'tl-c-epic', 'tl-c-leg'],
          rows: names.map(n => ({ n, cells: RAR.map(r => rar.find(p => p.n === n && p.tier === r) || null) })) });
      }
      const singles = SELL.filter(p => p.at === at && !p.tier);
      for (let i = 0; i < singles.length; i += 3) {
        const c = singles.slice(i, i + 3);
        while (c.length < 3) c.push(null);
        groups.push({ t: at + ' cargo', at, cols: c.map(p => (p ? p.col || p.n : '')), ccls: ['', '', ''],
          rows: [{ n: 'Cargo', cells: c }] });
      }
    }

    const cell = p => {
      if (!p) return '<span></span>';
      const id = sid(p);
      return `<label class="tl-cell"><input class="tl-q" type="number" min="0" step="1" inputmode="numeric" placeholder="0" data-id="${esc(id)}" aria-label="${esc(p.n + (p.tier ? ' ' + p.tier : ''))} quantity"><span class="tl-u" data-u="${esc(id)}"></span></label>`;
    };
    const tables = groups.map(g => `<div class="tl-st">
        <div class="tl-gh"><span class="tl-gn">${esc(g.t)}</span><span class="tl-gb" data-gb="${g.at}"></span></div>
        ${g.cols.map((c, i) => `<span class="tl-ch ${g.ccls[i]}">${esc(c)}</span>`).join('')}
        ${g.rows.map(r => `<span class="tl-nm">${esc(r.n)}</span>${r.cells.map(cell).join('')}`).join('')}
      </div>`).join('');

    // ---- jail time estimator ----
    const JF = [
      { k: 'unl', t: 'Unlocks spent', h: 'From the H screen; counts at full price' },
      { k: 'bank', t: 'Laundered bank money', h: '' },
      { k: 'gear', t: 'Gear and items', h: 'Sell value' },
      { k: 'cars', t: 'Cars and property', h: 'Sell value' },
      { k: 'clan', t: 'Clan deposits', h: 'Laundered' },
      { k: 'bribe', t: 'Bribes paid', h: '' }
    ];
    const J = Object.assign({}, RR.store.get('tl-jail', {}));

    root.innerHTML = `
      ${head('Sell-run calculator', 'tl-sell')}
      <div class="plate tl-sellp">
        <div class="tl-opts">
          <label class="tl-f"><span class="cap">Notoriety</span>
            <select id="tl-not">${[1, 2, 3, 4, 5].map(n => `<option value="${n}">${n}</option>`).join('')}</select></label>
          <label class="tl-f"><span class="cap">Where you sell Fence goods</span>
            <select id="tl-spot">${SPOTS.map(s => `<option value="${s.id}">${esc(s.t)}${s.p ? ' ' + pct(s.p) : ''}</option>`).join('')}</select></label>
        </div>
        ${tables}
        <div class="tl-tots">
          <div class="tl-tot"><span class="cap">Fence</span><b id="tl-ft">$0</b></div>
          <div class="tl-tot"><span class="cap">Smuggler</span><b id="tl-smt">$0</b></div>
        </div>
        <div class="tl-grand"><span class="cap">Grand total</span><p class="big lime-t" id="tl-gt">$0</p></div>
        <div class="tl-caprow">
          <label class="tl-f tl-capf"><span class="cap">Run cap</span><input type="text" id="tl-cap" inputmode="decimal" autocomplete="off" spellcheck="false"></label>
          <div class="tl-split"><span id="tl-runs">One run</span> <span id="tl-over" class="chip red" hidden>Over cap</span></div>
          <button type="button" id="tl-clear">Clear</button>
        </div>
        <ul class="tl-notes">
          <li>Solo players start at Notoriety 5 in Mixed mode since Dec 10; duos start at 2, trios at 1.</li>
          <li>Fence bonus by Notoriety 1–5: 0/10/20/35/50%. Smuggler: 0/5/10/15/25%.</li>
          <li>The sell spot bonus applies to Fence goods only. Assumes it multiplies with the Notoriety bonus; not confirmed.</li>
          <li>Creators keep solo runs to $300–400k because the cash sits on the counter.</li>
        </ul>
      </div>

      ${head('Jail time estimator', 'tl-jail')}
      <div class="tl-ban" role="status" aria-live="polite"><span class="tl-bh"># Jail time</span><span class="tl-by" id="tl-jy">1 year</span></div>
      <div class="plate tl-jailp">
        <div class="hbar tl-jbar" aria-hidden="true"><i id="tl-jbar"></i></div>
        <div class="tl-jmeta"><span class="cap" id="tl-jof">1 / 40 years</span><span id="tl-jnext" class="tl-jnext"></span></div>
        <div class="tl-jrows">
          ${JF.map(f => `<label class="tl-jr"><span class="tl-jl">${esc(f.t)}${f.h ? `<small>${esc(f.h)}</small>` : ''}</span>
            <span class="tl-ji"><input type="text" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="0" data-j="${f.k}"><span class="tl-jv" data-jv="${f.k}"></span></span></label>`).join('')}
        </div>
        <div class="tl-jt"><span class="cap">Total counted</span><b id="tl-jtot">$0</b></div>
        <p class="fine tl-hint">Type amounts like 2.4m, 350k or 1,200,000.</p>
        <ul class="tl-notes">
          <li>Years = 1 + one per $500k counted, up to 40. The formula and the "unlocks count at full price" finding come from creator testing (This Is Shran, Dec 7).</li>
          <li>The cap is 40 years per server since the Dec 4 patch.</li>
          <li>Lenny's $1M debt adds 10 years once per account; it's unclear whether that goes past the cap.</li>
        </ul>
      </div>`;

    // ---- wire the sell calculator ----
    const $ = s => root.querySelector(s);
    const qIn = [...root.querySelectorAll('.tl-q')];
    const uOut = {};
    root.querySelectorAll('[data-u]').forEach(el => { uOut[el.dataset.u] = el; });
    const notSel = $('#tl-not'), spotSel = $('#tl-spot'), capIn = $('#tl-cap');

    notSel.value = String(Math.min(5, Math.max(1, Number(S.not) || 5)));
    spotSel.value = SPOTS.some(s => s.id === S.spot) ? S.spot : 'looty';
    capIn.value = S.cap == null ? '350k' : String(S.cap);
    for (const el of qIn) { const v = S.q[el.dataset.id]; el.value = v > 0 ? String(v) : ''; }

    function sellUpdate() {
      const r = sellCalc(S.q, S.not, S.spot);
      for (const id of Object.keys(uOut)) uOut[id].textContent = km(r.units[id]) + ' ea';
      for (const el of qIn) el.classList.toggle('tl-on', (S.q[el.dataset.id] || 0) > 0);
      root.querySelectorAll('[data-gb]').forEach(el => {
        el.textContent = el.dataset.gb === 'Fence' ? `Notoriety ${pct(r.fb)}` + (r.sp ? ` × spot ${pct(r.sp)}` : '') : `Notoriety ${pct(r.sb)}`;
      });
      $('#tl-ft').textContent = full(r.fence);
      $('#tl-smt').textContent = full(r.smug);
      $('#tl-gt').textContent = full(r.total);
      const cap = parseMoney(capIn.value);
      const capOk = Number.isFinite(cap) && cap > 0;
      capIn.classList.toggle('tl-bad', !capOk && capIn.value.trim() !== '');
      const runs = capOk ? Math.max(1, Math.ceil(r.total / cap)) : 1;
      const over = capOk && r.total > cap;
      $('#tl-runs').textContent = !capOk ? 'Set a run cap' : r.total === 0 ? 'Nothing to sell yet' : runs === 1 ? `One run (cap ${RR.money(cap)})` : `Split into ${runs} runs`;
      const ov = $('#tl-over');
      ov.hidden = !over;
      if (over) ov.textContent = `Over cap by ${RR.money(r.total - cap)}`;
    }

    root.querySelector('.tl-sellp').addEventListener('input', e => {
      const t = e.target;
      if (t.classList.contains('tl-q')) {
        const n = Math.max(0, Math.floor(Number(t.value) || 0));
        if (n > 0) S.q[t.dataset.id] = n; else delete S.q[t.dataset.id];
      } else if (t === capIn) {
        S.cap = capIn.value;
      } else return;
      saveS(); sellUpdate();
    });
    notSel.addEventListener('change', () => { S.not = Number(notSel.value); saveS(); sellUpdate(); });
    spotSel.addEventListener('change', () => { S.spot = spotSel.value; saveS(); sellUpdate(); });
    $('#tl-clear').addEventListener('click', () => {
      S.q = {};
      for (const el of qIn) el.value = '';
      saveS(); sellUpdate();
    });
    sellUpdate();

    // ---- wire the jail estimator ----
    const jIn = [...root.querySelectorAll('[data-j]')];
    const jOut = {};
    root.querySelectorAll('[data-jv]').forEach(el => { jOut[el.dataset.jv] = el; });
    for (const el of jIn) el.value = J[el.dataset.j] ? String(J[el.dataset.j]) : '';

    function jailUpdate() {
      let total = 0;
      for (const el of jIn) {
        const raw = el.value.trim();
        const v = parseMoney(raw);
        const bad = raw !== '' && !Number.isFinite(v);
        el.classList.toggle('tl-bad', bad);
        const out = jOut[el.dataset.j];
        out.classList.toggle('r', bad);
        out.textContent = bad ? "Can't read that" : raw && !/^[\d,]+$/.test(raw) ? '= ' + full(v) : '';
        if (!bad) total += v;
      }
      const y = jailYears(total);
      $('#tl-jy').textContent = y + (y === 1 ? ' year' : ' years');
      $('#tl-jbar').style.width = (100 * y / JAIL_CAP) + '%';
      $('#tl-jof').textContent = `${y} / ${JAIL_CAP} years`;
      $('#tl-jtot').textContent = full(total);
      const nx = $('#tl-jnext');
      if (y >= JAIL_CAP) {
        nx.textContent = `Capped: anything past ~${RR.money(JAIL_CAP_AT)} is wasted on this server`;
        nx.classList.add('r');
      } else {
        const need = (Math.floor(total / JAIL_STEP) + 1) * JAIL_STEP - total;
        nx.textContent = `${RR.money(need)} more for the next year`;
        nx.classList.remove('r');
      }
    }
    root.querySelector('.tl-jrows').addEventListener('input', e => {
      const t = e.target;
      if (!t.dataset || !t.dataset.j) return;
      if (t.value.trim()) J[t.dataset.j] = t.value.trim(); else delete J[t.dataset.j];
      RR.store.set('tl-jail', J);
      jailUpdate();
    });
    jailUpdate();
  }

  // =====================================================================
  // INFO TAB
  // =====================================================================
  function renderInfo(root) {
    const cats = [...new Set(PRICES.map(p => p.cat))];
    const chips = p => {
      const out = [tierChip(p.tier)];
      if (p.r != null) out.push(`<span class="chip dim tl-pc"><i>R</i> ${RR.money(p.r)}</span>`);
      if (p.b != null) out.push(`<span class="chip tl-pc"><i>B</i> ${RR.money(p.b)}</span>`);
      if (p.s != null) out.push(`<span class="chip tl-pc"><i>S</i> ${RR.money(p.s)}</span>`);
      return out.join('');
    };
    const rowText = p => [p.n, p.cat, p.tier, p.note, p.at].filter(Boolean).join(' ').toLowerCase();
    const priceRows = cats.map(c => `<div class="tl-pcat" data-cat="${esc(c)}">${esc(c)}</div>` +
      PRICES.filter(p => p.cat === c).map(p => `<div class="tl-pr" data-cat="${esc(c)}" data-q="${esc(rowText(p))}">
        <b class="tl-pn">${esc(p.n)}</b><span class="tl-chips">${chips(p)}</span>
        ${p.note ? `<p class="tl-pnote">${esc(p.note)}</p>` : ''}</div>`).join('')).join('');

    const KT = [
      { type: 'room', t: 'Room keys', d: 'Open a locked or hidden room.' },
      { type: 'safe', t: 'Safe keys', d: 'Uncommon, $500 each. Each opens one safe.' },
      { type: 'keycard', t: 'Keycards', d: 'Legendary, random find.' },
      { type: 'id', t: 'ID cards', d: 'Exotic, barter only.' },
      { type: 'tool', t: 'Tools', d: 'No key needed.' }
    ];
    const keyText = k => [k.place, k.opens, k.tier, k.note, k.type].filter(Boolean).join(' ').toLowerCase();
    const keyGroups = KT.map(g => {
      const list = KEYS.filter(k => k.type === g.type);
      if (!list.length) return '';
      return `<div class="tl-kg" data-kg="${g.type}">
        <div class="tl-head tl-khead"><span class="lab tl-sm"><span class="pn">${esc(g.t)}</span></span><span class="tl-kd">${esc(g.d)}</span></div>
        <div class="plate tl-klist">${list.map(k => `<div class="tl-kr" data-q="${esc(keyText(k))}">
          <b class="tl-pn">${esc(k.place)}</b><span class="tl-chips">${tierChip(k.tier)}${k.fence != null ? `<span class="chip tl-pc"><i>Fence</i> ${RR.money(k.fence)}</span>` : ''}</span>
          <p class="tl-pnote"><span class="tl-op">${esc(k.opens)}</span>${k.note ? ' · ' + esc(k.note) : ''}</p></div>`).join('')}</div>
      </div>`;
    }).join('');

    root.innerHTML = `
      <div class="btnrow tl-jump"><span class="cap">Jump to</span><button type="button" data-jump="tl-prices">Prices</button><button type="button" data-jump="tl-keys">Keys</button></div>
      ${head('Price lookup', 'tl-prices')}
      <div class="plate tl-pricep">
        <input type="search" id="tl-ps" placeholder="Search ${PRICES.length} prices…" aria-label="Search prices" autocomplete="off" spellcheck="false">
        <div class="tl-filt" role="group" aria-label="Category">
          <button type="button" data-cat="" aria-pressed="true">All</button>${cats.map(c => `<button type="button" data-cat="${esc(c)}" aria-pressed="false">${esc(c)}</button>`).join('')}
        </div>
        <p class="tl-legend"><span class="chip dim tl-pc"><i>R</i></span> research <span class="chip tl-pc"><i>B</i></span> buy <span class="chip tl-pc"><i>S</i></span> sell (Notoriety 1) <span class="tl-count" id="tl-pcount"></span></p>
        <div class="tl-plist" id="tl-plist">${priceRows}</div>
        <p class="tl-empty" id="tl-pempty" hidden>Nothing matches.</p>
        <p class="fine tl-src">robrun.info game data via fan guides, Nov to Dec 2026. Prices can vary by server.</p>
      </div>

      ${head('Keys reference', 'tl-keys')}
      <div class="plate tl-keyp">
        <input type="search" id="tl-ks" placeholder="Search keys, places, what they open…" aria-label="Search keys" autocomplete="off" spellcheck="false">
        <ul class="tl-notes tl-rules">
          <li>Keys and keycards drop at random from safes, cabinets and loot spots.</li>
          <li>ID cards come only from barter.</li>
          <li>Don't sell keys you don't recognise.</li>
        </ul>
      </div>
      <p class="keep tl-tips"><span class="mk">Creator tips</span>The gold leaf key opens the Loraine Hills underground grow op (purple and gold plants). A police armory key gives 4 guaranteed plants. Pharmacies often drop purple keys.</p>
      ${keyGroups}
      <p class="tl-empty" id="tl-kempty" hidden>No key matches.</p>`;

    // ---- price filtering ----
    const ps = root.querySelector('#tl-ps');
    const prRows = [...root.querySelectorAll('.tl-pr')];
    const prCats = [...root.querySelectorAll('.tl-pcat')];
    const filtBtns = [...root.querySelectorAll('.tl-filt [data-cat]')];
    let cat = '';
    const words = q => q.toLowerCase().split(/\s+/).filter(Boolean);
    function filterPrices() {
      const w = words(ps.value);
      let shown = 0;
      const seen = new Set();
      for (const r of prRows) {
        const on = (!cat || r.dataset.cat === cat) && w.every(x => r.dataset.q.includes(x));
        r.hidden = !on;
        if (on) { shown++; seen.add(r.dataset.cat); }
      }
      for (const h of prCats) h.hidden = !seen.has(h.dataset.cat) || !!cat;
      root.querySelector('#tl-pempty').hidden = shown > 0;
      root.querySelector('#tl-pcount').textContent = `${shown} shown`;
      for (const b of filtBtns) b.setAttribute('aria-pressed', String(b.dataset.cat === cat));
    }
    ps.addEventListener('input', filterPrices);
    root.querySelector('.tl-filt').addEventListener('click', e => {
      const b = e.target.closest('[data-cat]');
      if (!b) return;
      cat = b.dataset.cat === cat ? '' : b.dataset.cat;
      filterPrices();
    });
    filterPrices();

    // ---- key filtering ----
    const ks = root.querySelector('#tl-ks');
    const kGroups = [...root.querySelectorAll('.tl-kg')];
    function filterKeys() {
      const w = words(ks.value);
      let total = 0;
      for (const g of kGroups) {
        let n = 0;
        for (const r of g.querySelectorAll('.tl-kr')) {
          const on = w.every(x => r.dataset.q.includes(x));
          r.hidden = !on;
          if (on) n++;
        }
        g.hidden = n === 0;
        total += n;
      }
      root.querySelector('#tl-kempty').hidden = total > 0;
    }
    ks.addEventListener('input', filterKeys);
    filterKeys();

    // ---- jump buttons ----
    root.querySelector('.tl-jump').addEventListener('click', e => {
      const b = e.target.closest('[data-jump]');
      if (!b) return;
      const el = document.getElementById(b.dataset.jump), main = document.getElementById('main');
      if (el && main) main.scrollTop = el.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop - 16;
    });
  }

  RR.module('tools', () => {
    renderCalc(RR.$('#tab-calc'));
    renderInfo(RR.$('#tab-info'));
  });
})();
