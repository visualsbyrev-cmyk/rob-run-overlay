'use strict';
// The Shipments research tree (Dec 2026), from fan wiki data: wikily.gg/rob-run/shipments (tree, research costs,
// jail years, district levels) and robrunwiki.net (buy prices). Not from Kefir; numbers can change with patches.
// N(id, name, branch, tier, after[], research $, jail years, district level, buy $ (Black Market), what it does)
// tier: I/II/III as on the node. Vehicles and car parts are checked against the in-game tree; elsewhere it follows rarity.
(() => {
  const k = 1e3, M = 1e6;
  const L = [];
  const N = (id, n, branch, tier, after, r, jail, lvl, b, what) => L.push({ id, n, branch, tier, after, r, jail, lvl, b, what: what || '' });

  // ---- Vehicles ----
  N('fukurou-tensa', 'Fukurou Tensa', 'Vehicles', 1, [], 50 * k, 0, null, 200 * k, 'Car: 2 trunk rows (up to 5), 1 cargo slot (up to 3)');
  N('royal-e', 'Royal E', 'Vehicles', 2, ['fukurou-tensa'], 200 * k, 0, 2, 1 * M, 'Car: 3 trunk rows (up to 6), 2 cargo slots (up to 4)');
  N('longhorn-wild', 'Longhorn Wild', 'Vehicles', 3, ['royal-e'], 500 * k, 0, 3, 4.5 * M, 'Car: 3 trunk rows (up to 6), 1 cargo slot (up to 3)');
  N('buletti-soltempra', 'Buletti Soltempra', 'Vehicles', 3, ['longhorn-wild'], 2 * M, 0, 3, 10 * M, 'Exotic supercar: 2 trunk rows (up to 5), no cargo');
  N('longhorn-van', 'Longhorn Van', 'Vehicles', 1, [], 50 * k, 0, null, 180 * k, 'Van: 8 trunk rows (up to 14), 6 cargo slots (up to 12)');
  N('longhorn-titan', 'Longhorn Titan', 'Vehicles', 2, ['longhorn-van'], 200 * k, 0, 2, 900 * k, 'Pickup: 6 trunk rows (up to 12), 6 cargo slots (up to 8)');
  N('royal-j', 'Royal J', 'Vehicles', 3, ['longhorn-titan'], 500 * k, 0, 3, 4 * M, 'Car: 6 trunk rows (up to 15), 4 cargo slots (up to 8)');
  N('romanov-r8', 'Romanov R8', 'Vehicles', 3, [], 2 * M, 0, 3, 10 * M, 'Exotic helicopter: no trunk or cargo');

  // ---- Car upgrades ----
  N('ecu', 'ECU', 'Car upgrades', 1, ['fukurou-tensa'], 30 * k, 0, null, 14 * k, 'Top speed +');
  N('improved-ecu', 'Improved ECU', 'Car upgrades', 2, ['ecu'], 160 * k, 0, 2, 75 * k, 'Top speed +');
  N('high-performance-ecu', 'High-performance ECU', 'Car upgrades', 3, ['improved-ecu'], 260 * k, 0, 3, 330 * k, 'Top speed +');
  N('steering-rack', 'Steering Rack', 'Car upgrades', 2, ['fukurou-tensa'], 100 * k, 0, 2, 68 * k, 'Handling +');
  N('racing-rotor', 'Racing Rotor', 'Car upgrades', 2, ['steering-rack'], 100 * k, 75, 2, 61.5 * k, 'Handling +, stability and tire grip');
  N('reinforced-steering-rack', 'Reinforced Steering Rack', 'Car upgrades', 3, ['steering-rack'], 220 * k, 0, 3, 270 * k, 'Handling +');
  N('intercooler', 'Intercooler', 'Car upgrades', 2, ['fukurou-tensa'], 120 * k, 0, 2, 72 * k, 'Acceleration +');
  N('improved-intercooler', 'Improved Intercooler', 'Car upgrades', 3, ['intercooler'], 200 * k, 0, 3, 270 * k, 'Acceleration +');
  N('turbo-kit', 'Turbo Kit', 'Car upgrades', 2, ['royal-e'], 110 * k, 0, 2, 79.5 * k, 'Acceleration +');
  N('improved-turbo-kit', 'Improved Turbo Kit', 'Car upgrades', 3, ['turbo-kit'], 210 * k, 0, 3, 238 * k, 'Acceleration +');
  N('trunk-bags', 'Trunk Bags', 'Car upgrades', 1, ['longhorn-van'], 20 * k, 0, null, 1.2 * k, 'Trunk +1 row');
  N('large-trunk-bags', 'Large Trunk Bags', 'Car upgrades', 2, ['trunk-bags'], 130 * k, 0, 2, 70.5 * k, 'Trunk +2 rows');
  N('spacious-trunk-bags', 'Spacious Trunk Bags', 'Car upgrades', 3, ['large-trunk-bags'], 220 * k, 0, 3, 270 * k, 'Trunk +3 rows');
  N('cargo-rack', 'Cargo Rack', 'Car upgrades', 2, ['longhorn-titan'], 150 * k, 0, 2, 86.5 * k, 'Cargo +1 slot');
  N('reinforced-cargo-rack', 'Reinforced Cargo Rack', 'Car upgrades', 3, ['cargo-rack'], 250 * k, 0, 3, 350 * k, 'Cargo +2 slots');
  N('police-radio-car', 'Police Radio (car module)', 'Car upgrades', 3, ['longhorn-titan'], 200 * k, 275, 3, 300 * k, 'Shows nearby police patrols and the encounter feed; stays on the car when you die');

  // ---- Police ----
  N('sergeants-badge', "Sergeant's Badge", 'Police', 1, [], 30 * k, 0, null, 8 * k, 'Pick a police equipment set while on duty');
  N('lieutenants-badge', "Lieutenant's Badge", 'Police', 2, ['sergeants-badge'], 200 * k, 0, 2, 40 * k, 'Better police equipment set while on duty');
  N('captains-badge', "Captain's Badge", 'Police', 3, ['lieutenants-badge'], 500 * k, 0, 3, 100 * k, 'Best police equipment set while on duty');
  N('police-radio', 'Police Radio (handheld)', 'Police', 2, [], 25 * k, 60, 2, 10 * k, 'Shows nearby police patrols and the encounter feed; lost with your bag on death');

  // ---- Tools ----
  N('lockpick', 'Lockpick', 'Tools', 1, [], 5 * k, 0, null, 99, 'Opens doors and containers without the alarm');
  N('master-key', 'Master Key', 'Tools', 2, ['lockpick'], 50 * k, 0, 2, 55 * k, "Opens other players' protected storage");
  N('mini-drill', 'Mini Drill', 'Tools', 2, ['lockpick'], 100 * k, 0, 2, 18 * k, 'Cracks safe locks (stores, hotels, cottages)');
  N('action-camera', 'Action Camera', 'Tools', 1, [], 5 * k, 0, null, 15 * k, 'Fill it with footage; sells for about $50k full');
  N('action-camera-epic', 'Epic Action Camera', 'Tools', 2, ['action-camera'], 35 * k, 0, 2, 30 * k, '');
  N('action-camera-legendary', 'Legendary Action Camera', 'Tools', 3, ['action-camera-epic'], 80 * k, 0, 3, 50 * k, '');
  N('code-tablet', 'Code Tablet', 'Tools', 2, ['action-camera'], 25 * k, 0, 2, 20 * k, 'Fills with 4 points from cracked safes; sells for about $75k full');
  N('usb-hacking-tool', 'USB Hacking Tool', 'Tools', 3, ['code-tablet'], 50 * k, 0, 2, 50 * k, '');
  N('deposit-box-keys', 'Deposit Box Keys', 'Tools', 3, ['usb-hacking-tool'], 100 * k, 0, 3, 100 * k, '');
  N('cargo-sheet-epic', 'Epic Cargo Sheet', 'Tools', 2, ['action-camera'], 50 * k, 410, 2, 30 * k, '');

  // ---- Armor and bags ----
  N('light-body-armor', 'Light Body Armor', 'Armor', 1, [], 5 * k, 0, null, 4 * k, '');
  N('medium-body-armor', 'Medium Body Armor', 'Armor', 1, ['light-body-armor'], 15 * k, 0, null, 15 * k, '');
  N('assault-body-armor', 'Assault Body Armor', 'Armor', 2, ['medium-body-armor'], 250 * k, 0, 2, 70 * k, '');
  N('heavy-body-armor', 'Heavy Body Armor', 'Armor', 3, ['assault-body-armor'], 500 * k, 0, 3, 140 * k, '');
  N('steel-plate', 'Steel Plate', 'Armor', 1, ['light-body-armor'], 5 * k, 0, null, 1 * k, 'Armor segment; repairs worn armor');
  N('steel-plate-legendary', 'Legendary Steel Plate', 'Armor', 3, ['steel-plate'], 100 * k, 225, 3, 5 * k, 'Stronger armor segment');
  N('sports-bag', 'Sports Bag', 'Armor', 1, [], 5 * k, 0, null, 5 * k, '');
  N('sports-bag-epic', 'Epic Sports Bag', 'Armor', 2, ['sports-bag'], 35 * k, 0, 2, 15 * k, '');
  N('sports-bag-legendary', 'Legendary Sports Bag', 'Armor', 3, ['sports-bag-epic'], 150 * k, 0, 3, 40 * k, '');
  N('versatile-pouch', 'Versatile Pouch', 'Armor', 1, [], 5 * k, 0, null, 250, '');
  N('versatile-pouch-uncommon', 'Uncommon Versatile Pouch', 'Armor', 1, ['versatile-pouch'], 10 * k, 0, null, 1.2 * k, '');
  N('versatile-pouch-epic', 'Epic Versatile Pouch', 'Armor', 2, ['versatile-pouch-uncommon'], 25 * k, 0, 2, 2.7 * k, '');
  N('versatile-pouch-legendary', 'Legendary Versatile Pouch', 'Armor', 3, ['versatile-pouch-epic'], 50 * k, 0, 3, 12 * k, '');

  // ---- Medicine and grenades ----
  N('painkillers', 'Painkillers', 'Medicine', 1, ['versatile-pouch'], 10 * k, 0, null, 500, '');
  N('afak', 'AFAK', 'Medicine', 1, ['painkillers'], 5 * k, 5, null, 500, '');
  N('painkillers-epic', 'Epic Painkillers', 'Medicine', 2, ['painkillers'], 20 * k, 0, 2, 1.6 * k, '');
  N('injector-epic', 'Epic Injector', 'Medicine', 2, ['painkillers-epic'], 25 * k, 0, 2, 2 * k, '');
  N('injector-legendary', 'Legendary Injector', 'Medicine', 3, ['injector-epic'], 50 * k, 0, 3, 6 * k, '');
  N('flash-grenade', 'Flash Grenade', 'Grenades', 2, ['versatile-pouch-uncommon'], 25 * k, 0, null, 4 * k, '');
  N('frag-grenade', 'Frag Grenade', 'Grenades', 3, ['flash-grenade'], 75 * k, 0, 2, 14.96 * k, '');

  // ---- Weapons (Mk2/Mk3 are upgrades of the same gun: research only) ----
  const W = (id, n, tier, after, r, jail, lvl, b) => N(id, n, 'Weapons', tier, after, r, jail, lvl, b, '');
  W('dp-9-mk1', 'DP-9 Mk1', 1, [], 0, 0, null, 300);
  W('dp-9-mk2', 'DP-9 Mk2', 1, ['dp-9-mk1'], 25 * k, 0, null, null);
  W('lbr-44-mk1', 'LBR-44 Mk1', 2, ['dp-9-mk1'], 100 * k, 0, 2, 20 * k);
  W('lbr-44-mk2', 'LBR-44 Mk2', 2, ['lbr-44-mk1'], 200 * k, 0, 2, null);
  W('vulture-50-mk1', 'Vulture 50 Mk1', 3, ['lbr-44-mk1'], 300 * k, 0, 3, 50 * k);
  W('vulture-50-mk2', 'Vulture 50 Mk2', 3, ['vulture-50-mk1'], 600 * k, 0, 3, null);
  W('harris-500-mk1', 'Harris 500 Mk1', 1, [], 15 * k, 0, null, 3.5 * k);
  W('harris-500-mk2', 'Harris 500 Mk2', 1, ['harris-500-mk1'], 30 * k, 0, null, null);
  W('harris-500-mk3', 'Harris 500 Mk3', 1, ['harris-500-mk2'], 60 * k, 0, 2, null);
  W('ordr-12-mk1', 'ORDR-12 Mk1', 2, ['harris-500-mk1'], 160 * k, 0, 2, 28 * k);
  W('ordr-12-mk2', 'ORDR-12 Mk2', 2, ['ordr-12-mk1'], 320 * k, 0, 2, null);
  W('ordr-12-mk3', 'ORDR-12 Mk3', 2, ['ordr-12-mk2'], 640 * k, 0, 3, null);
  W('tag-12k-mk1', 'TAG-12K Mk1', 3, ['ordr-12-mk1'], 400 * k, 0, 3, 110 * k);
  W('tag-12k-mk2', 'TAG-12K Mk2', 3, ['tag-12k-mk1'], 800 * k, 0, 3, null);
  W('tag-12k-mk3', 'TAG-12K Mk3', 3, ['tag-12k-mk2'], 1.6 * M, 0, 3, null);
  W('mc-10-mk1', 'MC-10 Mk1', 1, [], 15 * k, 0, null, 3.5 * k);
  W('mc-10-mk2', 'MC-10 Mk2', 1, ['mc-10-mk1'], 30 * k, 0, null, null);
  W('mc-10-mk3', 'MC-10 Mk3', 1, ['mc-10-mk2'], 60 * k, 0, 2, null);
  W('cb45-mk1', 'CB45 Mk1', 1, ['mc-10-mk1'], 15 * k, 15, null, 3.78 * k);
  W('cb45-mk2', 'CB45 Mk2', 1, ['cb45-mk1'], 30 * k, 25, null, null);
  W('cb45-mk3', 'CB45 Mk3', 1, ['cb45-mk2'], 60 * k, 35, 2, null);
  W('jp-7-mk1', 'JP-7 Mk1', 2, ['mc-10-mk1'], 160 * k, 0, 2, 29 * k);
  W('jp-7-mk2', 'JP-7 Mk2', 2, ['jp-7-mk1'], 320 * k, 0, 2, null);
  W('jp-7-mk3', 'JP-7 Mk3', 2, ['jp-7-mk2'], 640 * k, 0, 3, null);
  W('ap-scalar-mk1', 'AP Scalar Mk1', 3, ['jp-7-mk1'], 400 * k, 0, 3, 115 * k);
  W('ap-scalar-mk2', 'AP Scalar Mk2', 3, ['ap-scalar-mk1'], 800 * k, 0, 3, null);
  W('ap-scalar-mk3', 'AP Scalar Mk3', 3, ['ap-scalar-mk2'], 1.6 * M, 0, 3, null);
  W('kl-545-mk1', 'KL-545 Mk1', 1, [], 25 * k, 0, null, 6 * k);
  W('kl-545-mk2', 'KL-545 Mk2', 1, ['kl-545-mk1'], 50 * k, 0, null, null);
  W('kl-545-mk3', 'KL-545 Mk3', 1, ['kl-545-mk2'], 100 * k, 0, 2, null);
  W('star-h-mk1', 'STAR-H Mk1', 2, ['kl-545-mk1'], 100 * k, 180, 2, 27.5 * k);
  W('star-h-mk2', 'STAR-H Mk2', 2, ['star-h-mk1'], 200 * k, 190, 2, null);
  W('star-h-mk3', 'STAR-H Mk3', 2, ['star-h-mk2'], 400 * k, 200, 3, null);
  W('rc-5-56-mk1', 'RC 5.56 Mk1', 2, ['kl-545-mk1'], 200 * k, 0, 2, 32 * k);
  W('rc-5-56-mk2', 'RC 5.56 Mk2', 2, ['rc-5-56-mk1'], 400 * k, 0, 2, null);
  W('rc-5-56-mk3', 'RC 5.56 Mk3', 2, ['rc-5-56-mk2'], 800 * k, 0, 3, null);
  W('sr-reaper-mk1', 'SR Reaper Mk1', 3, ['rc-5-56-mk1'], 400 * k, 0, 3, 120 * k);
  W('sr-reaper-mk2', 'SR Reaper Mk2', 3, ['sr-reaper-mk1'], 800 * k, 0, 3, null);
  W('sr-reaper-mk3', 'SR Reaper Mk3', 3, ['sr-reaper-mk2'], 1.6 * M, 0, 3, null);
  W('drm-14-mk1', 'DRM-14 Mk1', 3, ['rc-5-56-mk1'], 200 * k, 950, 3, 103.5 * k);
  W('drm-14-mk2', 'DRM-14 Mk2', 3, ['drm-14-mk1'], 400 * k, 975, 3, null);
  W('drm-14-mk3', 'DRM-14 Mk3', 3, ['drm-14-mk2'], 800 * k, 1000, 3, null);

  // ---- Base: land, buildings, storage, defense ----
  const B = (id, n, tier, after, r, jail, lvl, b, what) => N(id, n, 'Base', tier, after, r, jail, lvl, b, what);
  B('land-plot-title', 'Land Plot Title', 1, [], 50 * k, 0, null, 100 * k, 'Your first land plot');
  B('land-plot-title-epic', 'Epic Land Plot Title', 2, ['land-plot-title'], 200 * k, 0, null, 800 * k, 'Level 2 plot');
  B('land-plot-title-legendary', 'Legendary Land Plot Title', 3, ['land-plot-title-epic'], 1 * M, 0, 2, 2 * M, 'Level 3 plot');
  B('settlement-title', 'Settlement Title', 1, [], 100 * k, 0, null, 200 * k, '');
  B('settlement-title-epic', 'Epic Settlement Title', 2, ['settlement-title'], 500 * k, 0, null, 2 * M, '');
  B('settlement-title-legendary', 'Legendary Settlement Title', 3, ['settlement-title-epic'], 2 * M, 0, 2, 6 * M, '');
  B('trailer', 'Trailer', 1, [], 0, 0, null, 10 * k, '');
  B('small-house', 'Small House', 2, ['trailer'], 200 * k, 0, 2, 600 * k, '');
  B('mesh-fence', 'Mesh Fence', 1, [], 25 * k, 0, null, 15 * k, '');
  B('metal-fence', 'Metal Fence', 2, ['mesh-fence'], 100 * k, 0, 2, 50 * k, '');
  B('concrete-fence', 'Concrete Fence', 3, ['metal-fence'], 200 * k, 0, 3, 500 * k, '');
  B('electronic-fuse', 'Electronic Fuse', 1, [], 10 * k, 0, null, 20 * k, 'Raid defense on a building');
  B('electronic-fuse-epic', 'Epic Electronic Fuse', 2, ['electronic-fuse'], 150 * k, 0, 2, 100 * k, 'Stronger raid defense');
  B('electronic-fuse-legendary', 'Legendary Electronic Fuse', 3, ['electronic-fuse-epic'], 500 * k, 0, 3, 250 * k, 'Strongest raid defense');
  B('alarm-system-uncommon', 'Alarm System', 1, ['electronic-fuse'], 15 * k, 105, null, 30 * k, '');
  B('alarm-system-epic', 'Epic Alarm System', 2, ['electronic-fuse'], 25 * k, 0, 2, 60 * k, '');
  B('alarm-system-legendary', 'Legendary Alarm System', 3, ['alarm-system-epic'], 50 * k, 0, 2, 200 * k, '');
  B('banknote-counter', 'Banknote Counter', 1, [], 10 * k, 0, null, 30 * k, '');
  B('banknote-counter-epic', 'Epic Banknote Counter', 2, ['banknote-counter'], 50 * k, 0, 2, 65 * k, '');
  B('banknote-counter-legendary', 'Legendary Banknote Counter', 3, ['banknote-counter-epic'], 150 * k, 0, 3, 150 * k, '');
  B('collection-table', 'Collection Table', 1, [], 5 * k, 0, null, 15 * k, '');
  B('additional-collection', 'Additional Collection', 1, ['collection-table'], 25 * k, 0, null, 34 * k, '');
  B('special-collection', 'Special Collection', 2, ['additional-collection'], 50 * k, 0, 2, 100 * k, '');
  B('unique-collection', 'Unique Collection', 3, ['special-collection'], 100 * k, 0, 3, 250 * k, '');
  B('small-nightstand', 'Small Nightstand', 1, [], 15 * k, 0, null, 4 * k, 'Storage');
  B('medium-nightstand', 'Medium Nightstand', 1, ['small-nightstand'], 30 * k, 0, 2, 29.2 * k, 'Storage');
  B('large-nightstand', 'Large Nightstand', 2, ['medium-nightstand'], 50 * k, 0, 3, 45.4 * k, 'Storage');
  B('small-safe', 'Small Safe', 1, ['small-nightstand'], 50 * k, 0, null, 32 * k, 'Storage');
  B('medium-safe', 'Medium Safe', 2, ['small-safe'], 100 * k, 0, 2, 68 * k, 'Storage');
  B('large-safe', 'Large Safe', 3, ['medium-safe'], 150 * k, 0, 3, 127 * k, 'Storage');
  B('small-rack', 'Small Rack', 1, [], 12 * k, 0, null, 3.5 * k, 'Storage');
  B('medium-rack', 'Medium Rack', 1, ['small-rack'], 25 * k, 0, 2, 26.5 * k, 'Storage');
  B('large-rack', 'Large Rack', 2, ['medium-rack'], 45 * k, 0, 3, 46.5 * k, 'Storage');
  B('small-security-cabinet', 'Small Security Cabinet', 1, ['small-rack'], 40 * k, 30, null, 30.3 * k, 'Protected storage');
  B('medium-security-cabinet', 'Medium Security Cabinet', 2, ['small-security-cabinet'], 90 * k, 140, 2, 70 * k, 'Protected storage');
  B('large-security-cabinet', 'Large Security Cabinet', 3, ['medium-security-cabinet'], 130 * k, 500, 3, 132 * k, 'Protected storage');
  B('first-aid-cabinet', 'First Aid Cabinet', 1, [], 5 * k, 0, null, 15 * k, '');
  B('car-lift', 'Car Lift', 1, [], 5 * k, 0, null, 10 * k, 'Fit underbody car parts');
  B('car-garage', 'Car Garage', 1, ['car-lift'], 10 * k, 0, null, 25 * k, 'Lets you own a car');
  B('large-car-garage', 'Large Car Garage', 2, ['car-garage'], 40 * k, 0, 2, 70 * k, '');
  B('helipad', 'Helipad', 3, ['large-car-garage'], 200 * k, 0, 2, 500 * k, 'For the helicopter');

  // ---- Base: production (grow, chem, contraband) ----
  const P = (id, n, tier, after, r, jail, lvl, b, what) => N(id, n, 'Production', tier, after, r, jail, lvl, b, what);
  P('grow-room', 'Grow Room', 2, [], 150 * k, 0, null, 100 * k, 'Room for 6 grow tables');
  P('grow-table', 'Grow Table', 1, ['grow-room'], 30 * k, 0, null, 40 * k, '6 bushes');
  P('fan', 'Fan', 1, ['grow-table'], 100 * k, 0, null, 25 * k, 'Grow time +12% faster');
  P('water-pump', 'Water Pump', 2, ['fan'], 200 * k, 0, 2, 70 * k, 'Grow time +14% faster');
  P('uv-lamp', 'UV Lamp', 3, ['water-pump'], 500 * k, 0, 3, 250 * k, 'Grow time +24% faster');
  P('chemical-laboratory', 'Chemical Laboratory', 2, [], 160 * k, 0, null, 110 * k, 'The chem lab room');
  P('lab-table', 'Lab Table', 1, ['chemical-laboratory'], 10 * k, 0, null, 15 * k, '');
  P('laboratory-scales', 'Laboratory Scales', 1, ['lab-table'], 15 * k, 335, 2, 15 * k, '');
  P('chemical-reactor', 'Chemical Reactor', 1, ['chemical-laboratory'], 20 * k, 0, null, 40 * k, 'Tier I batches');
  P('chemical-reactor-epic', 'Epic Chemical Reactor', 2, ['chemical-reactor'], 150 * k, 0, 2, 300 * k, 'Tier II batches');
  P('chemical-reactor-legendary', 'Legendary Chemical Reactor', 3, ['chemical-reactor-epic'], 350 * k, 0, 3, 700 * k, 'Tier III batches');
  P('industrial-engine', 'Industrial Engine', 1, ['chemical-reactor'], 10 * k, 0, null, 20 * k, '');
  P('industrial-thermometer', 'Industrial Thermometer', 2, ['industrial-engine'], 50 * k, 0, 2, 120 * k, '');
  P('chemical-converter', 'Chemical Converter', 3, ['industrial-thermometer'], 150 * k, 0, 3, 300 * k, '');
  P('industrial-freezer', 'Industrial Freezer', 1, ['chemical-reactor'], 15 * k, 0, null, 20 * k, 'Freezes batches');
  P('industrial-freezer-epic', 'Epic Industrial Freezer', 2, ['industrial-freezer'], 30 * k, 0, 2, 90 * k, '');
  P('industrial-freezer-legendary', 'Legendary Industrial Freezer', 3, ['industrial-freezer-epic'], 100 * k, 0, 3, 250 * k, '');
  P('improved-evaporator', 'Improved Evaporator', 2, ['industrial-freezer'], 40 * k, 0, 2, 100 * k, '');
  P('quality-refrigerant', 'Quality Refrigerant', 3, ['improved-evaporator'], 100 * k, 0, 3, 250 * k, '');
  P('contraband-workbench', 'Contraband Workbench', 1, [], 20 * k, 0, null, 20 * k, 'Repacks contraband crates (about 30 min)');
  P('label-printer', 'Label Printer', 1, ['contraband-workbench'], 15 * k, 0, null, 30 * k, 'Repacking 25% faster');
  P('label-printer-legendary', 'Legendary Label Printer', 3, ['label-printer'], 75 * k, 0, 3, 150 * k, '');
  P('tool-box-epic', 'Epic Tool Box', 2, ['contraband-workbench'], 150 * k, 0, 2, 200 * k, '');
  P('tool-box-legendary', 'Legendary Tool Box', 3, ['tool-box-epic'], 300 * k, 0, 3, 400 * k, '');
  P('cargo-workbench', 'Cargo Workbench', 1, [], 5 * k, 0, null, 15 * k, '');
  P('locksmith-tools', 'Locksmith Tools', 1, ['cargo-workbench'], 20 * k, 0, null, 15 * k, '');
  P('cargo-saw', 'Cargo Saw', 2, ['locksmith-tools'], 45 * k, 0, 2, 41 * k, '');
  P('bench-vise', 'Bench Vise', 3, ['cargo-saw'], 100 * k, 0, 3, 250 * k, '');
  P('workshop', 'Workshop', 2, ['car-lift'], 125 * k, 0, null, 75 * k, '');
  P('warehouse', 'Warehouse', 2, ['workshop'], 130 * k, 0, null, 100 * k, '');

  window.RR_RESEARCH = L;
  window.RR_RESEARCH_BRANCHES = ['Vehicles', 'Car upgrades', 'Production', 'Base', 'Tools', 'Police', 'Armor', 'Medicine', 'Grenades', 'Weapons'];
})();
