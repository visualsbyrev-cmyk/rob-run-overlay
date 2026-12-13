'use strict';
// Guide tab: heist cards (collapsible) and a car comparison. All data is our own constants:
// heists from creator videos (names on each card), cars from robrun.info game data via iGame (Nov 2026).
(() => {
  const esc = RR.esc;

  // ---------- heists ----------
  // risk: low | medium | high. Empty sections are left out of the card.
  const HEISTS = [
    {
      id: 'hotel', n: 'Grand Hotel', area: 'Sunny Beach', pay: '$100–160k', risk: 'medium',
      bring: [
        'Nothing during the first ~15 min of a fresh server.',
        'After that: a cheap gun, armor, a bag, and action cameras to fill.'
      ],
      steps: [
        'Park the basic car under the back balcony (the pool sinks it), or drive the Tensa up to the stairs.',
        'Crouch, punch the glass and drop down.',
        'Kill at most 2 of the 3 NPCs. The third makes you Most Wanted.',
        'Loot everything, the register too.',
        "Extract over the nearby bridge, staying on the beach's pink stripe.",
        'Sell at the Fairfield Sales Center (+10%) or the sell points by the extracts.'
      ],
      payNote: 'About $100–160k per run, on a 6–10 min loop.',
      notes: ['A keycard opens the secret warehouse.', 'The exhibition Buletti is here.'],
      src: 'menaceFT, RawGain, Red Rebel'
    },
    {
      id: 'bank', n: 'Bank vault', area: 'Looty Bay Bank', pay: '~$200k', risk: 'high', riskNote: 'solo',
      bring: [
        'A Drill. Barter: 1 Action Camera + 2 USB Hacking Tools + $50k.',
        'Damood says the big drill plus 3 mini drills.',
        'For the gold vault: an ID Card. Barter: 1 filled Deposit Box Keys.'
      ],
      steps: [
        'Pick one of the three ways in.',
        'Wait until wanted players pull the cops away.',
        'Leave by the elevator down to the underground parking. It is the only real exit, and experienced players watch it.'
      ],
      payNote: 'About $200k solo on day one (Leeyum), against ~$30k for just selling the drill. Gold bars sell at the Fence.',
      src: 'Leeyum, Damood'
    },
    {
      id: 'egg', n: 'Art Gallery egg', area: 'Parkside', pay: '$500k+', risk: 'high',
      bring: [
        'A Glass Cutter. Barter: filled Code Tablets (3 listed; Kefir raised the number on Nov 4).',
        'To fill a tablet: buy a blue Code Tablet for $20k at the Black Market, then open 4 safes to turn it green (OFM).'
      ],
      steps: ["Open the egg's display case.", 'Get out.', 'Sell it at the Fence.'],
      payNote: '$500k+ for the egg.',
      notes: ['Landing a helicopter on the roof helps (Damood).', 'A keycard opens the Art Gallery vault.'],
      src: 'OFM, Damood'
    },
    {
      id: 'buletti', n: 'Buletti Soltempra', area: 'Grand Hotel', pay: 'Car + skin', risk: 'high',
      bring: [
        'A Jammer. Very rare; max Notoriety improves the odds.',
        'Unverified: a claim that yellow-key rooms and safes drop it.'
      ],
      steps: [
        'Install the Jammer at the exhibition car and wait for access.',
        'The whole city is alerted. Cops can confiscate the Jammer and stop the hack.',
        'Drive it out.'
      ],
      payLabel: 'Result',
      payNote: 'The car is yours until the wipe and the skin forever. It carries no cargo.',
      src: 'creator videos, Nov to Dec 2026'
    },
    {
      id: 'armory', n: 'Police armory', area: 'Parkside', pay: '4 plants', risk: 'medium',
      bring: ['An ID Card. Barter: 20 Evidence.'],
      notes: [
        'A police armory key gives 4 guaranteed plants (BradQuackson).',
        'A keycard opens a locked room in the Police Station.'
      ],
      src: 'BradQuackson'
    },
    {
      id: 'growop', n: 'Underground grow op', area: 'Loraine Hills', pay: 'Purple + gold plants', risk: 'low',
      bring: ['The gold leaf key.'],
      steps: ['Hide the van in the bush by the stairs.'],
      notes: ['Full of purple and gold plants.'],
      src: 'MekelShoots'
    },
    {
      id: 'stores', n: 'Sunny Beach store chain', area: 'Sunny Beach', pay: 'Tier 1 in 12 min', risk: 'low',
      bring: ['Lockpicks.'],
      steps: [
        'Hotel, then a jewelry or grocery store, then a pharmacy or tech store.',
        'Disable the alarms and use lockpicks.',
        'Park in a bush, not at the door.'
      ],
      notes: ['Sw1tchTV hit Tier 1 in 12 min on this route.', 'Pharmacies often drop purple keys (Truz).'],
      src: 'Sw1tchTV, Truz'
    }
  ];
  const RISK = { low: 'Low risk', medium: 'Medium risk', high: 'High risk' };

  // ---------- cars ----------
  // d: [tier, research, price, trunk rows, cargo slots, max cargo with Reinforced racks, trunk-bag slots, rack slots]
  // s: [top speed, acceleration, handling] — base driving stats from robrun.info game data (Dec 2026); null = not listed
  const CAR_ROWS = [
    { n: 'Longhorn Van', d: [1, 50e3, 180e3, 8, 6, 12, 2, 3], s: [30, 20, 30], pick: 'Best first', note: 'Best first car and hauler. Slowest off the line.' },
    { n: 'Fukurou Tensa', d: [1, 50e3, 200e3, 2, 1, 3, 1, 1], s: [30, 40, 30], pick: 'Solo pick',
      note: "Same top speed as the van but twice the acceleration, so it gets away faster. Doesn't sink in the hotel pool." },
    { n: 'Longhorn Titan', d: [2, 200e3, 900e3, 6, 6, 8, 2, 1], s: [55, 45, 60], note: 'Needs a Level 2 district plot. Big jump in speed and handling over the van.' },
    { n: 'Royal E', d: [2, 200e3, 1e6, 3, 2, 4, 1, 1], s: [62, 70, 50] },
    { n: 'Royal J', d: [3, 500e3, 4e6, 6, 4, 8, 3, 2], s: [65, 85, 60], pick: 'Best late',
      note: 'A Fence buys it back for $1.6–2.4M. Best late all-rounder: quick, good handling and 8 cargo.' },
    { n: 'Longhorn Wild', d: [3, 500e3, 4.5e6, 3, 1, 3, 1, 1], s: [75, 90, 20], note: 'Very fast but handles worst of all.' },
    { n: 'Buletti Soltempra', d: [3, 2e6, 10e6, 2, 0, 0, 1, 0], s: [90, 95, 40], note: 'Fastest car in the game, and a trophy.', heist: 'buletti' }
  ];
  const CARS = CAR_ROWS.map(c => ({
    n: c.n, tier: c.d[0], research: c.d[1], price: c.d[2], rows: c.d[3], cargo: c.d[4], max: c.d[5], bags: c.d[6], racks: c.d[7],
    speed: c.s[0], accel: c.s[1], handling: c.s[2],
    pick: c.pick || '', note: c.note || '', heist: c.heist || ''
  }));
  CARS.push({
    n: 'Helicopter (Romanov R8)', air: true, tier: 0, price: 10e6, rows: 0, cargo: 0, max: 0, bags: 0, racks: 0, pick: '',
    speed: 75, accel: null, handling: 30,
    note: 'Great for the egg and for raiding walled settlements; loud in the city.'
  });
  const MAX_CARGO = 12, MAX_ROWS = 8, MAX_DRIVE = 100;
  const ROMAN = ['', 'I', 'II', 'III'];
  const byStat = k => (a, b) => (b[k] == null ? -1 : b[k]) - (a[k] == null ? -1 : a[k]) || a.price - b.price;
  const SORTS = {
    price: (a, b) => a.price - b.price,
    speed: byStat('speed'),
    accel: byStat('accel'),
    handling: byStat('handling'),
    cargo: (a, b) => b.max - a.max || a.price - b.price,
    trunk: (a, b) => b.rows - a.rows || b.max - a.max || a.price - b.price
  };

  RR.report.guide = () => ({
    heists: HEISTS.length,
    cars: CARS.length,
    renderedHeists: document.querySelectorAll('#tab-guide .gd-h').length,
    renderedCars: document.querySelectorAll('#tab-guide .gd-car').length
  });

  // ---------- render helpers ----------
  const list = (items, ordered) => `<${ordered ? 'ol class="gd-list gd-steps"' : 'ul class="gd-list"'}>${items.map(x => `<li>${esc(x)}</li>`).join('')}</${ordered ? 'ol' : 'ul'}>`;
  const sec = (label, body) => `<div class="gd-sec"><span class="cap">${esc(label)}</span>${body}</div>`;
  const head = (title, id, extra = '') => `<div class="gd-head" id="${id}"><span class="lab"><span class="pn">${esc(title)}</span></span>${extra}</div>`;

  function heistCard(h) {
    const parts = [];
    if (h.bring && h.bring.length) parts.push(sec('Bring', list(h.bring)));
    if (h.steps && h.steps.length) parts.push(sec('Steps', list(h.steps, true)));
    if (h.payNote) parts.push(sec(h.payLabel || 'Payout', `<p class="gd-p">${esc(h.payNote)}</p>`));
    if (h.notes && h.notes.length) parts.push(sec('Notes', list(h.notes)));
    const risk = RISK[h.risk] + (h.riskNote ? ' ' + h.riskNote : '');
    return `<details class="plate gd-h gd-r-${h.risk}" data-h="${h.id}" id="gd-h-${h.id}">
      <summary>
        <span class="gd-hn">${esc(h.n)}</span>
        <span class="gd-chips"><span class="chip dim">${esc(h.area)}</span><span class="chip">${esc(h.pay)}</span><span class="chip gd-risk gd-risk-${h.risk}">${esc(risk)}</span></span>
      </summary>
      <div class="gd-hb">${parts.join('')}
        <p class="fine gd-src">Source: ${esc(h.src)}</p>
      </div>
    </details>`;
  }

  const driveRow = (label, v) => `<span class="cap">${label}</span><div class="hbar gd-bar gd-drv gd-s10" aria-hidden="true"><i data-w="${v == null ? 0 : v / MAX_DRIVE}"></i></div><b>${v == null ? '–' : v}</b>`;
  const drive = c => `<div class="gd-stats gd-drive" aria-label="Top speed ${c.speed ?? 'not listed'}, acceleration ${c.accel ?? 'not listed'}, handling ${c.handling ?? 'not listed'}">
      ${driveRow('Top speed', c.speed)}${driveRow('Accel', c.accel)}${driveRow('Handling', c.handling)}
    </div>`;

  function carCard(c) {
    const chips = `<span class="chip ${c.air ? 'gd-air' : 'gd-t' + c.tier}">${c.air ? 'Air' : 'Tier ' + ROMAN[c.tier]}</span><span class="chip">${esc(RR.money(c.price))}</span>`;
    const body = c.air
      ? `${drive(c)}
         <p class="gd-noinv">No inventory: backpack only</p>
         <p class="gd-cmeta">Buy ${esc(RR.money(c.price))}. Needs a helipad and a Highlands base. Acceleration isn't listed for it.</p>`
      : `${drive(c)}
        <div class="gd-stats">
          <span class="cap">Max cargo</span><div class="hbar gd-bar gd-s12" aria-hidden="true"><i data-w="${c.max / MAX_CARGO}"></i></div><b>${c.max}</b>
          <span class="cap">Trunk rows</span><div class="hbar gd-bar gd-trunk" aria-hidden="true"><i data-w="${c.rows / MAX_ROWS}"></i></div><b>${c.rows}</b>
        </div>
        <p class="gd-cmeta">Research ${esc(RR.money(c.research))} · ${c.cargo} cargo slot${c.cargo === 1 ? '' : 's'} · ${c.racks} rack slot${c.racks === 1 ? '' : 's'} · ${c.bags} trunk-bag slot${c.bags === 1 ? '' : 's'}</p>`;
    const steal = c.heist ? ` <button type="button" class="gd-goto" data-goto="${c.heist}">Or steal it</button>` : '';
    return `<div class="plate gd-car" data-tier="${c.air ? 'air' : c.tier}" data-n="${esc(c.n)}">
      <div class="gd-ctop"><b class="gd-cn">${esc(c.n)}</b>${c.pick ? `<span class="gd-pick">${esc(c.pick)}</span>` : ''}<span class="gd-cchips">${chips}</span></div>
      ${body}
      ${c.note || steal ? `<p class="gd-cnote">${esc(c.note)}${steal}</p>` : ''}
    </div>`;
  }

  // ---------- tab ----------
  RR.module('guide', () => {
    const root = RR.$('#tab-guide');
    if (!root) return;
    const G = Object.assign({ open: { hotel: true }, sort: 'price', tier: '' }, RR.store.get('gd', {}));
    if (!G.open || typeof G.open !== 'object') G.open = {};
    if (!SORTS[G.sort]) G.sort = 'price';
    if (!['', '1', '2', '3'].includes(String(G.tier))) G.tier = '';
    G.tier = String(G.tier);
    const save = () => RR.store.set('gd', G);

    root.innerHTML = `
      <div class="btnrow gd-jump"><span class="cap">Jump to</span><button type="button" data-jump="gd-heists">Heists</button><button type="button" data-jump="gd-cars">Cars</button></div>

      ${head('Heists', 'gd-heists', '<button type="button" class="gd-end" id="gd-all">Open all</button>')}
      <div class="gd-hlist">${HEISTS.map(heistCard).join('')}</div>
      <p class="fine gd-foot">Routes and payouts are what creators reported in their videos, Nov to Dec 2026. Risk levels other than the bank's are a rough guide.</p>

      ${head('Car comparison', 'gd-cars')}
      <div class="plate gd-ctl">
        <label class="gd-f"><span class="cap">Sort by</span>
          <select id="gd-sort"><option value="price">Price</option><option value="speed">Top speed</option><option value="accel">Acceleration</option><option value="handling">Handling</option><option value="cargo">Max cargo</option><option value="trunk">Trunk rows</option></select></label>
        <div class="gd-filt" role="group" aria-label="Tier">
          <button type="button" data-tier="" aria-pressed="false">All</button><button type="button" data-tier="1" aria-pressed="false">Tier I</button><button type="button" data-tier="2" aria-pressed="false">Tier II</button><button type="button" data-tier="3" aria-pressed="false">Tier III</button>
        </div>
      </div>
      <div class="gd-clist" id="gd-clist">${CARS.map(carCard).join('')}</div>
      <div class="plate gd-cfoot">
        <ul class="gd-notes">
          <li>Driving stats are the game's base values before upgrades (the highest is 95), shown out of 100. ECU, Turbo Kit, Intercooler and Steering Rack parts raise them.</li>
          <li>Max cargo assumes a Reinforced Cargo Rack in every rack slot. Bars: out of 12 cargo, out of 8 trunk rows.</li>
          <li>Cargo Rack: +1 slot ($150k research + $86.5k). Reinforced Cargo Rack: +2 slots ($250k research + $350k).</li>
          <li>A car needs your own house. Tier II and Tier III cars need a Level 2 and Level 3 district plot.</li>
        </ul>
        <p class="fine gd-src">robrun.info game data (cargo via iGame, Nov 2026; driving stats Dec 2026).</p>
      </div>`;

    // ---- heist cards ----
    const cards = [...root.querySelectorAll('.gd-h')];
    const allBtn = root.querySelector('#gd-all');
    const syncAll = () => { allBtn.textContent = cards.every(d => d.open) ? 'Close all' : 'Open all'; };
    for (const d of cards) {
      d.open = !!G.open[d.dataset.h];
      d.addEventListener('toggle', () => {
        if (d.open) G.open[d.dataset.h] = true; else delete G.open[d.dataset.h];
        save(); syncAll();
      });
    }
    allBtn.addEventListener('click', () => {
      const open = !cards.every(d => d.open);
      for (const d of cards) d.open = open; // each fires 'toggle', which saves
      syncAll();
    });
    syncAll();

    // ---- cars ----
    const clist = root.querySelector('#gd-clist');
    const carEls = [...clist.querySelectorAll('.gd-car')];
    for (const i of clist.querySelectorAll('.gd-bar i')) i.style.width = (100 * Math.min(1, Number(i.dataset.w) || 0)) + '%';
    const sortSel = root.querySelector('#gd-sort');
    const tierBtns = [...root.querySelectorAll('.gd-filt [data-tier]')];
    sortSel.value = G.sort;

    function carsUpdate() {
      const byName = new Map(CARS.map(c => [c.n, c]));
      const sorted = carEls.slice().sort((a, b) => SORTS[G.sort](byName.get(a.dataset.n), byName.get(b.dataset.n)));
      for (const el of sorted) {
        clist.appendChild(el);
        el.hidden = !!G.tier && el.dataset.tier !== G.tier;
      }
      for (const b of tierBtns) b.setAttribute('aria-pressed', String(b.dataset.tier === G.tier));
    }
    sortSel.addEventListener('change', () => { G.sort = SORTS[sortSel.value] ? sortSel.value : 'price'; save(); carsUpdate(); });
    root.querySelector('.gd-filt').addEventListener('click', e => {
      const b = e.target.closest('[data-tier]');
      if (!b) return;
      G.tier = b.dataset.tier;
      save(); carsUpdate();
    });
    carsUpdate();

    // ---- jumps ----
    const jumpTo = el => {
      const main = document.getElementById('main');
      if (el && main) main.scrollTop = el.getBoundingClientRect().top - main.getBoundingClientRect().top + main.scrollTop - 16;
    };
    root.querySelector('.gd-jump').addEventListener('click', e => {
      const b = e.target.closest('[data-jump]');
      if (b) jumpTo(document.getElementById(b.dataset.jump));
    });
    clist.addEventListener('click', e => {
      const b = e.target.closest('[data-goto]');
      if (!b) return;
      const d = document.getElementById('gd-h-' + b.dataset.goto);
      if (d) { d.open = true; jumpTo(d); }
    });
  });
})();
