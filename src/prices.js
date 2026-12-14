'use strict';
// Price and key data for the Calc and Info tabs. Plain data, loaded before tools.js.
// Source: robrun.info game data via fan guides, Nov to Dec 2026. Prices can vary by server.
//
// RR_PRICES: {n, cat, tier, r, b, note}
//   r = research cost in $, b = buy cost in $ (null when there is none or it is unknown)
//   Sell prices also carry s (sell $ at Notoriety 1), at ('Fence'|'Smuggler') and, for items
//   without a rarity, col (short column label in the sell calculator).
// RR_KEYS: {type: 'room'|'safe'|'keycard'|'id'|'tool', place, opens, tier, fence, note}
(() => {
  const k = 1e3, M = 1e6;
  const $ = v => (v == null ? null : Math.round(v)); // 30.3 * k is not exact in floating point
  const P = (n, cat, tier, r, b, note) => ({ n, cat, tier, r: $(r), b: $(b), note: note || '' });

  const prices = [
    // ---- Documents ----
    P('Land Plot Title L1', 'Documents', 'T1', 50 * k, 100 * k, 'Your first base plot.'),
    P('Land Plot Title L2', 'Documents', 'T2', 200 * k, 800 * k, 'Needs the L1 title researched.'),
    P('Land Plot Title L3', 'Documents', 'T3', 1 * M, 2 * M, 'Needs a Tier II laptop, i.e. a Level 2 plot.'),
    P('Settlement Title L1', 'Documents', 'T1', 100 * k, 200 * k),
    P('Settlement Title L2', 'Documents', 'T2', 500 * k, 2 * M),
    P('Settlement Title L3', 'Documents', 'T3', 2 * M, 6 * M),

    // ---- Production ----
    P('Grow Room', 'Production', null, 150 * k, 100 * k),
    P('Grow Table', 'Production', null, 30 * k, 40 * k, 'Buy price is per table.'),
    P('Fan', 'Production', 'T1', 100 * k, 25 * k, 'Grow room upgrade, +12%.'),
    P('Water Pump', 'Production', 'T2', 200 * k, 70 * k, 'Grow room upgrade, +14%.'),
    P('UV Lamp', 'Production', 'T3', 500 * k, 250 * k, 'Grow room upgrade, +24%.'),
    P('Chemical Laboratory', 'Production', null, 160 * k, 110 * k),
    P('Chemical Reactor', 'Production', null, 20 * k, 40 * k),
    P('Industrial Freezer', 'Production', null, 15 * k, 20 * k),
    P('Lab Table', 'Production', null, 10 * k, 15 * k),
    P('Contraband Workbench', 'Production', null, 20 * k, 20 * k),
    P('Label Printer', 'Production', 'T3', null, 75 * k, 'Research cost unknown. Needs a Level 3 settlement; +25% speed.'),
    P('Cargo Workbench', 'Production', null, 5 * k, 15 * k),
    P('Collection Table', 'Production', null, 5 * k, 15 * k),

    // ---- Base ----
    P('Trailer', 'Base', null, null, 10 * k, 'No research needed.'),
    P('Small House', 'Base', 'T2', 200 * k, 600 * k, 'Needs a Level 2 plot.'),
    P('Small Nightstand', 'Base', null, 15 * k, 4 * k),
    P('Small Safe', 'Base', null, 50 * k, 32 * k),
    P('Small Rack', 'Base', null, 12 * k, 3.5 * k),
    P('Small Security Cabinet', 'Base', null, 40 * k, 30.3 * k, 'Needs 30 years of jail time.'),
    P('First Aid Cabinet', 'Base', null, 5 * k, 15 * k),
    P('Banknote Counters', 'Base', null, 10 * k, 30 * k),
    P('Mesh Fence', 'Base', null, 25 * k, 15 * k),
    P('Metal Fence', 'Base', 'T2', 100 * k, 50 * k),
    P('Concrete Fence', 'Base', 'T3', 200 * k, 500 * k),
    P('Car Lift', 'Base', null, 5 * k, 10 * k),
    P('Workshop', 'Base', null, 125 * k, null, 'Research only.'),
    P('Warehouse', 'Base', null, 130 * k, null, 'Research only.'),
    P('Helipad', 'Base', 'T2', 200 * k, null, 'Research only. Needed for the helicopter.'),

    // ---- Security ----
    P('Electronic Fuse', 'Security', 'T1', 10 * k, 20 * k, '+1 defense.'),
    P('Electronic Fuse', 'Security', 'T2', 150 * k, 100 * k, '+3 defense.'),
    P('Electronic Fuse', 'Security', 'T3', 500 * k, 250 * k, '+5 defense.'),
    P('Legendary Fuse', 'Security', 'Legendary', null, 250 * k, 'Barter an Epic fuse + $250k.'),
    P('Red Fuse', 'Security', null, null, null, 'Loot only (Dec 1).'),
    P('Alarm (everyone)', 'Security', null, null, 30 * k, 'Warns everyone at the location.'),
    P('Alarm (you)', 'Security', null, null, 60 * k, 'Warns you.'),
    P('Alarm (you + clan)', 'Security', null, null, 200 * k, 'Warns you and your clan.'),

    // ---- Vehicles ----
    P('Longhorn Van', 'Vehicles', null, 50 * k, 180 * k, '6 cargo, 12 with racks.'),
    P('Fukurou Tensa', 'Vehicles', null, 50 * k, 200 * k),
    P('Longhorn Titan', 'Vehicles', null, 200 * k, 900 * k),
    P('Royal E', 'Vehicles', null, 200 * k, 1 * M),
    P('Royal J', 'Vehicles', null, 500 * k, 4 * M, '8 cargo with racks.'),
    P('Longhorn Wild', 'Vehicles', null, 500 * k, 4.5 * M),
    P('Buletti Soltempra', 'Vehicles', null, 2 * M, 10 * M, 'No cargo.'),
    P('Helicopter (Romanov R8)', 'Vehicles', null, null, 10 * M, 'Needs a helipad and a Highlands base.'),

    // ---- Car parts ----
    P('ECU', 'Car parts', null, 30 * k, 14 * k),
    P('Improved ECU', 'Car parts', null, 160 * k, 75 * k),
    P('High-performance ECU', 'Car parts', null, 260 * k, 330 * k),
    P('Turbo Kit', 'Car parts', null, 110 * k, 79.5 * k),
    P('Improved Turbo Kit', 'Car parts', null, 210 * k, 238 * k),
    P('Intercooler', 'Car parts', null, 120 * k, 72 * k),
    P('Improved Intercooler', 'Car parts', null, 200 * k, 270 * k),
    P('Steering Rack', 'Car parts', null, 100 * k, 68 * k),
    P('Reinforced Steering Rack', 'Car parts', null, 220 * k, 270 * k),
    P('Racing Rotor', 'Car parts', null, 100 * k, 61.5 * k, 'Needs 75 years of jail time.'),
    P('Trunk Bags', 'Car parts', null, 20 * k, 1.2 * k),
    P('Large Trunk Bags', 'Car parts', null, 130 * k, 70.5 * k),
    P('Spacious Trunk Bags', 'Car parts', null, 220 * k, 270 * k),
    P('Cargo Rack', 'Car parts', null, 150 * k, 86.5 * k),
    P('Reinforced Cargo Rack', 'Car parts', null, 250 * k, 350 * k),

    // ---- Gear ----
    P('Police Radio', 'Gear', null, 200 * k, 300 * k, 'Needs 275 years of jail time.'),
    P('Lockpick', 'Gear', null, 5 * k, 99, "Opens doors, containers and other players' trunks quietly."),
    P('Mini Drill', 'Gear', 'T2', 100 * k, null, 'Research only. Opens safe locks in stores, hotels and cottages.'),
    P('Action Camera', 'Gear', null, null, 15 * k, 'Sells for $50k once filled.'),

    // ---- Other ----
    P('Bank account', 'Other', null, null, 5 * k, 'One-time cost.'),
    P("Lenny's debt", 'Other', null, null, 1 * M, '+10 years of jail time, once per account.')
  ];

  // ---- Sell prices (Notoriety 1) ----
  const S = (n, tier, s, at, note, col) => {
    const o = P(n, 'Sell prices', tier, null, null, note || (at === 'Fence' ? 'Sold at the Fence.' : 'Sold to the Smuggler.'));
    o.s = s; o.at = at;
    if (col) o.col = col;
    return o;
  };
  const RAR = ['Uncommon', 'Epic', 'Legendary'];
  const tri = (n, vals, at, note) => vals.map((v, i) => S(n, RAR[i], v, at, note));
  prices.push(
    ...tri('Harvest Bag', [4 * k, 6 * k, 8 * k], 'Fence'),
    ...tri('Crystal powder', [1 * k, 2 * k, 4 * k], 'Fence'),
    ...tri('Hard Crystals', [30 * k, 45 * k, 75 * k], 'Smuggler'),
    S('Contraband (raw)', null, 10 * k, 'Smuggler', '', 'Raw'),
    S('Premium Cargo', null, 35 * k, 'Smuggler', '', 'Premium'),
    S('Rarity Cargo', null, 40 * k, 'Smuggler', '', 'Rarity'),
    ...tri('Mature Bush', [30 * k, 45 * k, 60 * k], 'Smuggler'),
    ...tri('Growing Bush', [20 * k, 30 * k, 40 * k], 'Smuggler', 'Sold to the Smuggler. Guides give $20k–$40k by rarity; Epic is the midpoint.')
  );

  window.RR_PRICES = prices;

  // ---- Keys ----
  // game: the item's name as the game shows it (the item scanner matches on it); get: what using it gets you,
  // from creator reports where there are any. Keycard, ID card and barter-item sell prices are the game data's
  // (10% of the listed price), as listed by robruncompanion.com/keys, Dec 2026.
  const room = (place, opens, fence, tier, game) => ({ type: 'room', place, opens, tier: tier || 'Epic', fence, note: '', game });
  const safe = (place, opens, note, game) => ({ type: 'safe', place, opens: opens || 'Safe', tier: 'Uncommon', fence: 500, note: note || '', game });
  window.RR_KEYS = [
    room('Gun Shop, West Sunny Beach', 'Locked room', 2250, null, 'Room Key (Gun Shop, Sunny Beach)'),
    room('Equipment Store, West Sunny Beach', 'Locked room', 2100, null, 'Room Key (Equipment Store, Sunny Beach)'),
    room('Gun Shop, East Downtown', 'Locked room', 2650, null, 'Room Key (Gun Shop, Downtown)'),
    room('Equipment Store, East Downtown', 'Locked room', 2250, null, 'Room Key (Equipment Store, Downtown)'),
    room('Gas Station, Downtown', 'Left hidden room', 2700, null, 'Room Key (left hidden room, Gas Station, Downtown)'),
    room('Gas Station, Downtown', 'Right hidden room', 5820, 'Legendary', 'Room Key (right hidden room, Gas Station, Downtown)'),
    room('Cottage No. 5, Loraine Hills', 'Locked room', 2340, null, 'Room Key (one of the Cottages, Loraine Hills)'),
    room('Pharmacy, Downtown', 'Locked room', 2450, null, 'Room Key (Pharmacy, Downtown)'),
    room('Pharmacy, Sunny Beach', 'Locked room', 2570, null, 'Room Key (Pharmacy, Sunny Beach)'),
    room('Convenience Store, North Downtown', 'Locked room', 2350, null, 'Room Key (Convenience Store, Downtown)'),
    room('Convenience Store, Sunny Beach', 'Locked room', 2880, null, 'Room Key (Convenience Store, Sunny Beach)'),
    room('Reef Hotel, Sunny Beach', 'Locked room', 2370, null, 'Room Key (one of the Hotels, Sunny Beach)'),
    room('Strip Club, Sunny Beach', 'VIP room', 2570, 'Legendary', 'Room Key (VIP room, Strip Club)'),

    safe('Seasons Hotel, Sunny Beach', '', '', 'Safe Key (Seasons Hotel, Sunny Beach)'),
    safe('Reef Hotel, Sunny Beach', '', '', 'Safe Key (Reef Hotel, Sunny Beach)'),
    safe('Strip Club, Sunny Beach', 'Built-in safe', '', 'Safe Key (Strip Club)'),
    safe('Convenience Store, North Downtown', '', '', 'Safe Key (Convenience Store, Northern Downtown)'),
    safe('Pharmacy, Sunny Beach', '', '', 'Safe Key (Pharmacy, Sunny Beach)'),
    safe('Ocean Breeze Café, Sunny Beach', 'Safe', 'On the pier.', 'Safe Key (Café on the pier, Sunny Beach)'),
    safe("Aristocrat's Mansion, Loraine Hills", 'Built-in safe', '', 'Safe Key (Mansion, Loraine Hills)'),
    safe('Convenience Store, Central Downtown', '', '', 'Safe Key (Convenience Store, Central Downtown)'),
    safe('Convenience Store, Sunny Beach', '', '', 'Safe Key (Convenience Store, Sunny Beach)'),
    safe('Pharmacy, Downtown', '', '', 'Safe Key (Pharmacy, Downtown)'),
    safe('Rusty Burgers Café, Downtown', '', '', 'Safe Key (Café, Downtown)'),
    safe('Gas Station, Downtown', '', '', 'Safe Key (Gas Station, Downtown)'),
    safe('Electronics Store, Sunny Beach', '', '', 'Safe Key (Electronics Store, Sunny Beach)'),
    safe('Cottage No. 4, Loraine Hills', '', '', 'Safe Key (one of the Cottages, Loraine Hills)'),

    { type: 'keycard', place: 'Grand Hotel, Sunny Beach', opens: 'Secret warehouse', tier: 'Legendary', fence: 5620, note: 'Random find.',
      game: 'Keycard (secret warehouse, Grand Hotel, Sunny Beach)', get: 'The hidden warehouse on top of a Grand Hotel run, which pays about $100–160k on its own (creators).' },
    { type: 'keycard', place: 'Police Station, Parkside', opens: 'Locked room', tier: 'Legendary', fence: 4620, note: 'Random find.',
      game: 'Keycard (locked room, Police Station)' },
    { type: 'keycard', place: 'Cottage No. 3, Loraine Hills', opens: 'Locked room', tier: 'Legendary', fence: 5100, note: 'Random find.',
      game: 'Keycard (locked room, one of the Cottages, Loraine Hills)' },
    { type: 'keycard', place: 'Art Gallery, Parkside', opens: 'Vault', tier: 'Legendary', fence: 4320, note: 'Random find.',
      game: 'Keycard (vault, Gallery)', get: "The gallery vault. The gallery's egg ($500k+) needs a Glass Cutter, not this card." },

    { type: 'id', place: 'Police Station', opens: 'Armory', tier: 'Exotic', fence: 7200, note: 'Barter 20 Evidence.',
      game: 'ID Card (armory, Police Station)', get: '4 guaranteed plants (BradQuackson).' },
    { type: 'id', place: 'Looty Bay Bank', opens: 'Gold vault', tier: 'Exotic', fence: 8200, note: 'Barter 1 filled Deposit Box Keys.',
      game: 'ID Card (gold vault, Bank)', get: 'Gold bars, sold at the Fence. A bank vault run pays about $200k solo (Leeyum).' },

    { type: 'barter', place: 'Deposit Box Keys', opens: 'Bank deposit boxes', tier: 'Legendary', fence: 20000, note: 'Fill it, then barter it.',
      game: 'Deposit Box Keys', get: 'Barter one filled set for the ID Card to the bank\'s gold vault.' },
    { type: 'barter', place: 'Code Tablet', opens: 'Glass Cutter barter', tier: 'Epic', fence: 75000, note: '$20k (blue) at the Black Market.',
      game: 'Code Tablet', get: 'Open 4 safes to turn it green (filled), then barter filled tablets for a Glass Cutter for the gallery egg ($500k+).' },

    { type: 'tool', place: 'Lockpick', opens: "Doors, containers and other players' trunks, quietly", tier: null, fence: null, note: '$5k research, $99 each.', game: 'Lockpick' },
    { type: 'tool', place: 'Mini Drill', opens: 'Safe locks in stores, hotels and cottages', tier: 'T2', fence: null, note: '$100k research.', game: 'Mini Drill' },
    { type: 'tool', place: 'Master Key', opens: "Other players' safes, security cabinets and racks", tier: 'T2', fence: null, note: '', game: 'Master Key' },
    { type: 'tool', place: 'Drill', opens: 'Bank vault, slow and noisy', tier: null, fence: null, note: 'From barter.', game: 'Drill' }
  ];
  // what's there: bldg = the whole building (wikily.gg/rob-run/locations), inside = the locked room itself
  // (wikily.gg key pages and mobalytics.gg's Gas Station guide). Dec 2026; only the Gas Station rooms are listed room by room so far.
  const BLDG = {
    "Room Key (Gun Shop, Sunny Beach)": "2 safes, 6 cabinets",
    "Room Key (Equipment Store, Sunny Beach)": "2 safes, 5 cabinets",
    "Room Key (Gun Shop, Downtown)": "2 safes, 6 cabinets",
    "Room Key (Equipment Store, Downtown)": "2 safes, 5 cabinets",
    "Room Key (left hidden room, Gas Station, Downtown)": "4 safes, 9 cabinets",
    "Room Key (right hidden room, Gas Station, Downtown)": "4 safes, 9 cabinets",
    "Room Key (one of the Cottages, Loraine Hills)": "1 safe (Cottage No. 5)",
    "Room Key (Pharmacy, Downtown)": "2 safes, 7 cabinets",
    "Room Key (Pharmacy, Sunny Beach)": "2 safes, 7 cabinets",
    "Room Key (Convenience Store, Downtown)": "2 safes, 6 cabinets",
    "Room Key (Convenience Store, Sunny Beach)": "2 safes, 6 cabinets",
    "Room Key (one of the Hotels, Sunny Beach)": "3 safes, 7 cabinets (Reef Hotel)",
    "Room Key (VIP room, Strip Club)": "3 safes, 7 cabinets",
    "Safe Key (Seasons Hotel, Sunny Beach)": "1 safe, 4 cabinets",
    "Safe Key (Reef Hotel, Sunny Beach)": "3 safes, 7 cabinets",
    "Safe Key (Strip Club)": "3 safes, 7 cabinets",
    "Safe Key (Convenience Store, Northern Downtown)": "2 safes, 6 cabinets",
    "Safe Key (Pharmacy, Sunny Beach)": "2 safes, 7 cabinets",
    "Safe Key (Café on the pier, Sunny Beach)": "1 safe, 2 cabinets",
    "Safe Key (Mansion, Loraine Hills)": "1 safe, 5 cabinets",
    "Safe Key (Convenience Store, Central Downtown)": "1 safe, 4 cabinets",
    "Safe Key (Convenience Store, Sunny Beach)": "2 safes, 6 cabinets",
    "Safe Key (Pharmacy, Downtown)": "2 safes, 7 cabinets",
    "Safe Key (Café, Downtown)": "1 safe, 4 cabinets",
    "Safe Key (Gas Station, Downtown)": "4 safes, 9 cabinets",
    "Safe Key (Electronics Store, Sunny Beach)": "1 safe, 2 cabinets",
    "Safe Key (one of the Cottages, Loraine Hills)": "1 safe",
    "Keycard (secret warehouse, Grand Hotel, Sunny Beach)": "2 safes, 2 cabinets",
    "Keycard (locked room, Police Station)": "3 safes, 14 cabinets",
    "Keycard (locked room, one of the Cottages, Loraine Hills)": "2 safes, 9 cabinets, exotic plants (Cottage No. 3)",
    "Keycard (vault, Gallery)": "2 safes",
    "ID Card (armory, Police Station)": "3 safes, 14 cabinets",
    "ID Card (gold vault, Bank)": "3 safes"
  };
  const INSIDE = {
    "Room Key (left hidden room, Gas Station, Downtown)": "1 large safe (powder, sometimes a growing bush), 3 cupboards or drawers, a substances (drug cargo) spot and a computer to hack. Bring a Mini Drill and a USB Hacking Tool.",
    "Room Key (right hidden room, Gas Station, Downtown)": "2 large safes, 7 spare-parts (cargo) spots, a bank cash or gold spot, a cupboard and a computer to hack; can hold an Epic or Legendary growing bush. Bring 2 Mini Drills and a USB Hacking Tool."
  };
  // the same, as icon rows for the scan card: [icon, count, label]; icon = a file in src/scan/img ('self' = the key's own icon)
  const ROOM = {
    "Room Key (left hidden room, Gas Station, Downtown)": {
      spawns: [['safe', 1, 'Large safe'], ['cabinet', 3, 'Cupboards'], ['drugs', 1, 'Substances'], ['pc', 1, 'Computer to hack']],
      loot: [['powder', 0, 'Powder'], ['bush', 0, 'Bush, sometimes']],
      bring: [['mini_drill', 1, 'Mini Drill'], ['usb', 1, 'USB Hacking Tool']]
    },
    "Room Key (right hidden room, Gas Station, Downtown)": {
      spawns: [['safe', 2, 'Large safes'], ['parts', 7, 'Spare parts'], ['gold', 1, 'Cash or gold'], ['cabinet', 1, 'Cupboard'], ['pc', 1, 'Computer to hack']],
      loot: [['bush', 0, 'Epic or Legendary bush'], ['parts', 0, 'Spare Parts Crate'], ['cash', 0, 'Cash']],
      bring: [['mini_drill', 2, 'Mini Drills'], ['usb', 1, 'USB Hacking Tool']]
    }
  };
  const BRING = { safe: [['self', 1, 'The key'], ['mini_drill', 0, 'or a Mini Drill']], room: [['self', 1, 'The key'], ['lockpick', 0, 'Lockpicks'], ['bag', 0, 'A bag']], keycard: [['self', 1, 'The card'], ['bag', 0, 'A bag']], id: [['self', 1, 'The card'], ['bag', 0, 'A bag']] };
  // the game's own item icon for each key (src/scan/img, taken from ROB RUN's UI atlas; © Kefir)
  const ICON = { 'Deposit Box Keys': 'deposit_box', 'Code Tablet': 'tablet', Lockpick: 'lockpick', 'Mini Drill': 'mini_drill', Drill: 'drill', 'Master Key': 'master_key' };
  const KEYNO = { 'Safe Key': ['Seasons Hotel', 'Reef Hotel', 'Strip Club', 'Northern Downtown', 'Pharmacy, Sunny', 'pier', 'Mansion', 'Central Downtown', 'Convenience Store, Sunny', 'Pharmacy, Downtown', 'Café, Downtown', 'Gas Station', 'Electronics', 'Cottages'],
    'Room Key': ['Gun Shop, Sunny', 'Equipment Store, Sunny', 'Gun Shop, Downtown', 'Equipment Store, Downtown', 'left hidden', 'right hidden', 'Cottages', 'Pharmacy, Downtown', 'Pharmacy, Sunny', 'Convenience Store, Downtown', 'Convenience Store, Sunny', 'Hotels', 'VIP room'],
    Keycard: ['Grand Hotel', 'Police Station', 'Cottages', null, null, 'Gallery'], 'ID Card': [null, null, null, 'armory', 'gold vault'] };
  const KEYFILE = { 'Safe Key': 'safe_key_', 'Room Key': 'room_key_', Keycard: 'vip_key_', 'ID Card': 'vip_key_' };
  for (const k of window.RR_KEYS) {
    const kind = Object.keys(KEYNO).find(x => k.game && k.game.startsWith(x + ' ('));
    if (!kind) continue;
    const i = KEYNO[kind].findIndex(w => w && k.game.includes(w));
    if (i >= 0) ICON[k.game] = KEYFILE[kind] + (i + 1);
  }
  // predicted haul: the building's fixed loot and the most its random finds add, from metaforge.app's heist
  // planner (Dec 2026, Notoriety 1). Per-room values aren't published anywhere, so this is the whole building.
  // Weed plants and reagents only come as cargo, never as loot spots, so they aren't in these figures.
  const B$ = (min, max, finds) => ({ min, max, finds: finds || 0 });
  const HAUL = {
    'Gun Shop': B$(1650, 5100, 24890), 'Equipment Store': B$(1950, 5700, 30400), 'Gas Station': B$(16150, 21100, 29760),
    'Pharmacy, Downtown': B$(1500, 3600, 25216), 'Pharmacy, Sunny': B$(2100, 6000, 25216),
    'Convenience Store, Sunny': B$(1800, 5400, 27700), 'Convenience Store, Downtown': B$(1200, 3000, 27700),
    'Northern Downtown': B$(1200, 3000, 27700), 'Central Downtown': B$(1650, 5100, 27700),
    'Hotels, Sunny': B$(1050, 3900, 36936), 'Reef Hotel': B$(1050, 3900, 36936), 'Seasons Hotel': B$(950, 3700, 36936),
    'Strip Club': B$(62690, 105840, 27700), 'locked room, one of the Cottages': B$(59204, 99504),
    'Room Key (one of the Cottages': B$(8704, 9304), 'Safe Key (one of the Cottages': B$(300, 600), Mansion: B$(530, 980),
    pier: B$(2550, 8700, 27700), 'Café, Downtown': B$(2250, 8100, 27700), Electronics: B$(1500, 4800, 29556),
    'Grand Hotel': B$(63556, 118556, 34876), 'Police Station': B$(504942, 595392, 12800), Gallery: B$(10650, 15900, 27420),
    'gold vault, Bank': B$(3626000, 3996000, 52000)
  };
  const bldgIcons = s => {
    const out = [];
    const safe = /(\d+) safes?/.exec(s), cab = /(\d+) cabinets?/.exec(s);
    if (safe) out.push(['safe', Number(safe[1]), Number(safe[1]) === 1 ? 'Safe' : 'Safes']);
    if (cab) out.push(['cabinet', Number(cab[1]), 'Cabinets']);
    if (/plants/.test(s)) out.push(['bush', 0, 'Exotic plants']);
    return out;
  };
  for (const k of window.RR_KEYS) {
    if (BLDG[k.game]) { k.bldg = BLDG[k.game]; k.bldgIcons = bldgIcons(k.bldg); }
    if (INSIDE[k.game]) k.inside = INSIDE[k.game];
    if (ROOM[k.game]) k.room = ROOM[k.game];
    k.bring = (ROOM[k.game] && ROOM[k.game].bring) || BRING[k.type] || null;
    k.icon = ICON[k.game] || null;
    // most specific match wins (longest key), so "Convenience Store, Downtown" beats "Downtown"-only names
    const hk = Object.keys(HAUL).filter(w => k.game && k.game.includes(w)).sort((a, b) => b.length - a.length)[0];
    if (hk && k.type !== 'tool' && k.type !== 'barter') k.haul = HAUL[hk];
  }
})();
