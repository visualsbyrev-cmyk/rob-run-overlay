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
  const room = (place, opens, fence, tier) => ({ type: 'room', place, opens, tier: tier || null, fence, note: '' });
  const safe = (place, opens, note) => ({ type: 'safe', place, opens: opens || 'Safe', tier: 'Uncommon', fence: 500, note: note || '' });
  window.RR_KEYS = [
    room('Gun Shop, West Sunny Beach', 'Locked room', 2250),
    room('Equipment Store, West Sunny Beach', 'Locked room', 2100),
    room('Gun Shop, East Downtown', 'Locked room', 2650),
    room('Equipment Store, East Downtown', 'Locked room', 2250),
    room('Gas Station, Downtown', 'Left hidden room', 2700),
    room('Gas Station, Downtown', 'Right hidden room', 5820, 'Legendary'),
    room('Cottage No. 5, Loraine Hills', 'Locked room', 2340),
    room('Pharmacy, Downtown', 'Locked room', 2450),
    room('Pharmacy, Sunny Beach', 'Locked room', 2570),
    room('Convenience Store, North Downtown', 'Locked room', 2350),
    room('Convenience Store, Sunny Beach', 'Locked room', 2880),
    room('Reef Hotel, Sunny Beach', 'Locked room', 2370),
    room('Strip Club, Sunny Beach', 'VIP room', 2570, 'Legendary'),

    safe('Seasons Hotel, Sunny Beach'),
    safe('Reef Hotel, Sunny Beach'),
    safe('Strip Club, Sunny Beach', 'Built-in safe'),
    safe('Convenience Store, North Downtown'),
    safe('Pharmacy, Sunny Beach'),
    safe('Ocean Breeze Café, Sunny Beach', 'Safe', 'On the pier.'),
    safe("Aristocrat's Mansion, Loraine Hills", 'Built-in safe'),
    safe('Convenience Store, Central Downtown'),
    safe('Convenience Store, Sunny Beach'),
    safe('Pharmacy, Downtown'),
    safe('Rusty Burgers Café, Downtown'),
    safe('Gas Station, Downtown'),
    safe('Electronics Store, Sunny Beach'),
    safe('Cottage No. 4, Loraine Hills'),

    { type: 'keycard', place: 'Grand Hotel, Sunny Beach', opens: 'Secret warehouse', tier: 'Legendary', fence: null, note: 'Random find.' },
    { type: 'keycard', place: 'Police Station, Parkside', opens: 'Locked room', tier: 'Legendary', fence: null, note: 'Random find.' },
    { type: 'keycard', place: 'Cottage No. 3, Loraine Hills', opens: 'Locked room', tier: 'Legendary', fence: null, note: 'Random find.' },
    { type: 'keycard', place: 'Art Gallery, Parkside', opens: 'Vault', tier: 'Legendary', fence: null, note: 'Random find.' },

    { type: 'id', place: 'Police Station', opens: 'Armory', tier: 'Exotic', fence: null, note: 'Barter 20 Evidence.' },
    { type: 'id', place: 'Looty Bay Bank', opens: 'Gold vault', tier: 'Exotic', fence: null, note: 'Barter 1 filled Deposit Box Keys.' },

    { type: 'tool', place: 'Lockpick', opens: "Doors, containers and other players' trunks, quietly", tier: null, fence: null, note: '$5k research, $99 each.' },
    { type: 'tool', place: 'Mini Drill', opens: 'Safe locks in stores, hotels and cottages', tier: 'T2', fence: null, note: '$100k research.' },
    { type: 'tool', place: 'Master Key', opens: "Other players' safes, security cabinets and racks", tier: 'T2', fence: null, note: '' },
    { type: 'tool', place: 'Drill', opens: 'Bank vault, slow and noisy', tier: null, fence: null, note: 'From barter.' }
  ];
})();
