'use strict';
// Glass look unless Classic is on (main.js passes ?theme=)
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('theme') !== 'classic') document.documentElement.classList.add('glass');
// The scan card. It gets the lines of text Windows read around the mouse (positions in screen units, relative
// to the mouse), finds the item name among them, and shows what the overlay knows about that item.
// Data: window.RR_KEYS and window.RR_PRICES from ../prices.js. Matching is plain text work, nothing else.
(() => {
  const KEYS = (typeof window !== 'undefined' && window.RR_KEYS) || [];
  const PRICES = (typeof window !== 'undefined' && window.RR_PRICES) || [];

  // ---------- text matching ----------
  const TIER_WORDS = { uncommon: 'Uncommon', epic: 'Epic', legendary: 'Legendary', exotic: 'Exotic', unique: 'Exotic' };
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  const toks = s => (norm(s) ? norm(s).split(' ') : []);
  // the text reader sometimes reads letters as digits inside words
  const fixWord = w => (/[a-z]/.test(w) ? w.replace(/0/g, 'o').replace(/1/g, 'l').replace(/5/g, 's').replace(/8/g, 'b') : w);
  function lev(a, b) {
    if (Math.abs(a.length - b.length) > 2) return 3;
    let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const cur = [i];
      for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[b.length];
  }
  const close = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && lev(a, b) <= (Math.min(a.length, b.length) >= 8 ? 2 : 1));

  // every name the card knows: keys first (they are what the scanner is for), then the price list
  const CANDS = [];
  for (const k of KEYS) if (k.game) CANDS.push({ kind: 'key', name: k.game, tk: toks(k.game), key: k });
  const byName = new Map();
  for (const p of PRICES) {
    if (KEYS.some(k => k.game && norm(k.game) === norm(p.n))) continue; // the key entry says more
    const n = norm(p.n);
    if (!byName.has(n)) { byName.set(n, { kind: 'item', name: p.n, tk: toks(p.n), rows: [] }); CANDS.push(byName.get(n)); }
    byName.get(n).rows.push(p);
  }

  // Dice overlap of the name's words and the text's words, with near-miss words counted
  function score(tk, words) {
    const used = new Array(words.length).fill(false);
    let hit = 0;
    for (const t of tk) {
      const i = words.findIndex((u, j) => !used[j] && close(t, u));
      if (i >= 0) { used[i] = true; hit++; }
    }
    return (2 * hit) / (tk.length + words.length);
  }
  const need = tk => (tk.length >= 3 ? 0.72 : tk.length === 2 ? 0.8 : 1);
  // hover scans fire on their own, so they want the line to be (nearly) just the name: "the grow room" in a
  // sentence or a menu doesn't count, "Grow Room" or "Grow Room  Epic" does
  const needStrict = tk => (tk.length >= 3 ? 0.78 : 1);

  // a name can wrap onto a second line of the tooltip, so pairs of lines stacked closely are tried too
  function windows(lines) {
    const L = lines.filter(l => l && l.t).slice().sort((a, b) => a.y - b.y || a.x - b.x);
    const out = [];
    L.forEach((l, i) => {
      out.push([l]);
      for (let j = i + 1; j < L.length && j <= i + 4; j++) {
        const m = L[j], h = Math.max(l.h, m.h, 6);
        if (m.y - (l.y + l.h) > h * 1.2) break;
        if (m.y <= l.y + l.h * 0.5) continue; // same row
        if (Math.abs(m.x - l.x) < h * 3 || (m.x < l.x + l.w && m.x + m.w > l.x)) { out.push([l, m]); break; }
      }
    });
    return out;
  }
  function tierNear(win, lines) {
    const box = { x1: Math.min(...win.map(l => l.x)) - 60, x2: Math.max(...win.map(l => l.x + l.w)) + 160, y1: Math.min(...win.map(l => l.y)) - 40, y2: Math.max(...win.map(l => l.y + l.h)) + 160 };
    for (const l of lines) {
      if (l.x + l.w < box.x1 || l.x > box.x2 || l.y + l.h < box.y1 || l.y > box.y2) continue;
      for (const w of toks(l.t)) if (TIER_WORDS[w]) return TIER_WORDS[w];
    }
    return null;
  }
  function match(lines, strict) {
    let best = null;
    for (const win of windows(lines)) {
      const all = toks(win.map(l => l.t).join(' ')).map(fixWord);
      if (!all.length || all.length > 16) continue;
      const words = strict ? all.filter(w => !TIER_WORDS[w]) : all;
      if (!words.length) continue;
      const cx = win[0].x + win[0].w / 2, cy = win[0].y + win[0].h / 2;
      const near = Math.min(Math.hypot(cx, cy), 1400) / 7000; // closer to the mouse wins a tie
      for (const c of CANDS) {
        const s = score(c.tk, words);
        if (s < (strict ? needStrict(c.tk) : need(c.tk))) continue;
        // one-word names only count when the line says just that (plus a rarity), so stray words don't match
        if (c.tk.length === 1 && words.filter(w => !TIER_WORDS[w]).length !== 1) continue;
        const total = s - near + (c.kind === 'key' ? 0.02 : 0);
        if (!best || total > best.total) best = { c, s, total, win };
      }
    }
    if (!best) return null;
    return { ...best.c, score: Math.round(best.s * 100) / 100, tier: tierNear(best.win, lines) };
  }

  // ---------- the card ----------
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const money = v => '$' + Math.round(Number(v) || 0).toLocaleString('en-US');
  const TIER_CLS = { Uncommon: 't-unc', Epic: 't-epic', Legendary: 't-leg', Exotic: 't-exo' };
  const KIND = { room: 'Room key', safe: 'Safe key', keycard: 'Keycard', id: 'ID card', barter: 'Barter item', tool: 'Tool' };
  const GET = {
    room: k => `Opens the ${k.opens.toLowerCase()} there. What's inside changes from run to run.`,
    safe: () => "One safe's loot. Each safe you open also counts toward filling a Code Tablet (4 safes).",
    keycard: k => `Opens the ${k.opens.toLowerCase()}.`,
    id: k => `Opens the ${k.opens.toLowerCase()}.`
  };
  const row = (dt, dd, cls) => (dd ? `<dt>${esc(dt)}</dt><dd${cls ? ` class="${cls}"` : ''}>${dd}</dd>` : '');

  // the game's item icons (img/*.webp) for keys and what spawns; small line glyphs (icons.js) for place and door
  const ICONS = (typeof window !== 'undefined' && window.RR_ICONS) || {};
  const svg = name => (ICONS[name] ? `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>` : '');
  const IMG = /^[a-z0-9_]{1,40}$/;
  const img = (name, cls) => (IMG.test(name || '') ? `<img class="${cls || ''}" src="img/${name}.webp" alt="" draggable="false">` : '');
  const ic = self => ([name, n, label]) => `<span class="ic" title="${esc(label)}">${img(name === 'self' ? self : name)}${n ? `<b>×${n}</b>` : ''}<small>${esc(label)}</small></span>`;
  const icRow = (cap, list, self) => (list && list.length ? `<div class="sec"><span class="cap">${esc(cap)}</span><div class="ics">${list.map(ic(self)).join('')}</div></div>` : '');

  // predicted haul: what the room's loot sells for, weed plants and reagents left out (k.haul from prices.js)
  function haulHTML(k) {
    const h = k.haul;
    if (!h) return k.type === 'tool' || k.type === 'barter' ? '' : '<div class="sell"><span class="cap">Predicted haul</span><small>Not enough published data for this room yet</small></div>';
    const lo = Number(h.min), hi = Number(h.max), f = Number(h.finds) || 0;
    const val = lo && hi && lo !== hi ? `${money(lo)}–${money(hi)}` : money(hi || lo);
    return `<div class="sell"><span class="cap">Predicted haul</span><b>${val}</b>${f ? `<small>+ finds up to ${money(f)}</small>` : ''}</div>` +
      '<p class="note dim">Whole building\'s fixed loot at Notoriety 1, weed plants and reagents left out (metaforge.app). Values for the locked room alone aren\'t published yet.</p>';
  }

  function keyCard(m) {
    const k = m.key, item = k.type === 'tool' || k.type === 'barter';
    const get = k.get || (k.room ? '' : GET[k.type] ? GET[k.type](k) : '');
    return {
      cls: TIER_CLS[k.tier] || 't-none',
      html: `<div class="top"><span class="kind">${esc(KIND[k.type] || 'Key')}</span>${k.tier ? `<span class="chip">${esc(k.tier)}</span>` : ''}</div>
        <div class="hero">${img(k.icon, 'heroimg')}<h1>${esc(k.game)}</h1></div>
        <div class="meta">${item ? `<span>${svg('tag')}${esc(k.opens)}</span>` : `<span>${svg('pin')}${esc(k.place)}</span><span>${svg('door')}${esc(k.opens)}</span>`}</div>
        ${k.room ? icRow('In the room', k.room.spawns) + icRow('Can drop', k.room.loot) : ''}
        ${icRow(k.room ? 'Whole building' : 'In the building', k.bldgIcons)}
        ${icRow('Bring', k.bring, k.icon)}
        ${get ? `<p class="note">${esc(get)}</p>` : ''}
        ${haulHTML(k)}
        ${k.note ? `<p class="note dim">${esc(k.note)}</p>` : ''}`
    };
  }
  function itemCard(m) {
    const rows = m.tier && m.rows.some(r => r.tier === m.tier) ? m.rows.filter(r => r.tier === m.tier) : m.rows;
    const first = rows[0] || {};
    const lines = rows.slice(0, 4).map(r => {
      const parts = [];
      if (r.r != null) parts.push('research ' + money(r.r));
      if (r.b != null) parts.push('buy ' + money(r.b));
      if (r.s != null) parts.push('sells ' + money(r.s) + (r.at ? ' at the ' + r.at : ''));
      return row(rows.length > 1 && r.tier ? r.tier : (r.s != null ? 'Sell' : 'Price'), esc(parts.join(' · ') || 'No price known'));
    }).join('');
    const notes = [...new Set(rows.map(r => r.note).filter(Boolean))].slice(0, 2);
    return {
      cls: TIER_CLS[rows.length === 1 ? first.tier : m.tier] || 't-none',
      html: `<div class="top"><span class="kind">${esc(first.cat || 'Item')}</span>${rows.length === 1 && first.tier ? `<span class="chip">${esc(first.tier)}</span>` : ''}</div>
        <h1>${esc(m.name)}</h1><dl>${lines}</dl>${notes.map(n => `<p class="note">${esc(n)}</p>`).join('')}
        ${rows.some(r => r.s != null) ? '<p class="foot">Sell prices at Notoriety 1</p>' : ''}`
    };
  }
  function missCard(error) {
    return {
      cls: 'miss',
      html: `<div class="top"><span class="kind">Item scanner</span></div>
        <h1>${error ? "Couldn't scan" : 'Nothing recognised'}</h1>
        <p class="note">${esc(error || 'Hover the item until the game shows its name, then press the scan key again. Keys, cards, tools and anything in the price list work.')}</p>`
    };
  }

  if (typeof module !== 'undefined' && module.exports) { module.exports = { match, windows, toks }; return; } // tests under Node
  const card = document.getElementById('card');
  window.scan.onLines(({ lines, manual, error }) => {
    const m = error ? null : match(lines, !manual);
    if (!m && !manual) { window.scan.result({ found: false }); return; }
    const c = m ? (m.kind === 'key' ? keyCard(m) : itemCard(m)) : missCard(error);
    card.className = 'card ' + c.cls;
    card.innerHTML = c.html;
    requestAnimationFrame(() => {
      const z = window.innerWidth ? window.outerWidth / window.innerWidth : 1; // the overlay's text size
      const r = card.getBoundingClientRect();
      window.scan.result({ found: !!m, name: m ? m.name : '', score: m ? m.score : 0, w: Math.ceil(r.width * z), h: Math.ceil(r.height * z) });
    });
  });
})();
