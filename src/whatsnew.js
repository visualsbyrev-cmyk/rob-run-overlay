'use strict';
// "What's new" notes, newest first. Shown once after the app updates to a version listed here.
window.RR_WHATSNEW = [
  { v: '0.10.6', items: [
    'Hover scanning only looks at the game: with another window in front (a browser, Discord, a chat) it no longer reads that window\'s text and pops up cards for it.',
    'Hover scans need the line to be the item\'s name, so a sentence that happens to say "grow room" no longer shows the Grow Room card. The scan key still matches loosely.',
    'The scan card no longer sits inside a dark box: only the card shows, with rounded corners.'
  ] },
  { v: '0.10.5', items: [
    'The grow room only says it\'s ready when every table is ready, instead of as soon as the first one is. The card still shows how many tables are ready and when the next one is.'
  ] },
  { v: '0.10.4', items: [
    'Grow tables learn the real grow time: if you harvest a table the overlay thought had a little time left, it counts the harvest and shortens its grow time to match the game, so the next cycle lines up.',
    'Pressing E on a table that is clearly still growing (under three quarters done) is still ignored.'
  ] },
  { v: '0.10.3', items: [
    'Grow tables from the game log now fill in number order (T1, T2, T3...). The game doesn\'t say which table you harvested, so harvest yours in the same order each time and the timers match the real tables. Tap a table to fix one by hand.'
  ] },
  { v: '0.10.2', items: [
    'Spoken alerts take turns: when several timers finish together, each line is said one after another instead of all at once. The same alert is never repeated while it is waiting.'
  ] },
  { v: '0.10.1', items: [
    'Grow tables catch up: harvests you made while the overlay was closed are picked up from the game log when it opens (same game session, up to 3 hours back).',
    'Timers started from the game log now use the time the game logged, not the moment the overlay noticed.',
    'Fixed: the item scanner could fail with "UNKNOWN: unknown error" when the last scan picture was still open in Windows.'
  ] },
  { v: '0.10.0', items: [
    'New Glass look: frosted dark panels, gold highlights, rounded buttons and calmer text, inspired by RobRun Companion. Pinned cards and the scan card match.',
    'Prefer the old game-styled look? Settings → Classic look brings it back.',
    'With a second grow room on, a line at the top of Grow rooms counts both together, up to 12 tables: "3 of 12 tables ready · next 4:12".',
    'Pin buttons sit right next to what they pin, and each room says whether harvests come from the game log or need a tap.'
  ] },
  { v: '0.9.0', items: [
    'Grow tables: each room now shows its 6 tables, each with its own countdown, and a line like "2 of 6 tables ready · next 12:04 · all by 14:20". Tap a table when you harvest it. Pins show the same line.',
    'With the game log on (Settings → Game log), each table you harvest restarts by itself, and loading the contraband benches, a reactor or the freezer starts their timers too.',
    'Item scanner (beta, off until you turn it on in Settings): hover an item in your bag, a storage or a trunk and press Ctrl+Shift+K. A card shows what the key opens and where, how many safes and cabinets the building has, what\'s in the room (safes and cargo spots, where known), what to bring, and the predicted haul for the building (weed plants and reagents left out). Keys and what spawns are shown with the game\'s own icons. Works for anything in the price list too. Hover mode scans on its own when the mouse rests.',
    'The scanner takes a picture of the screen around the mouse and reads it with Windows\' own text recognition. It never touches the game, and nothing leaves your PC.'
  ] },
  { v: '0.8.1', items: [
    'Fixed: compact mode squeezed Wipe, City and Next timer into thin slivers. They show properly again, side by side.'
  ] },
  { v: '0.8.0', items: [
    'Research planner (top of the Info tab): pick anything in the Shipments tree and see every step to it, what\'s left to pay, then the buy price, plus the jail years and district level each step needs.',
    'Enter your jail years to see which items are the "?" boxes in your tree, tick off what you\'ve researched, and open the whole tree branch by branch. Ctrl+K search finds research too.'
  ] },
  { v: '0.7.2', items: [
    'One-click installer: read the short note, click I Agree, and it installs in a few seconds and opens. No wizard pages.',
    'The welcome card for new players now has "Start with Windows", "Show when ROB RUN starts" and a link to the website.'
  ] },
  { v: '0.7.1', items: [
    'Fixed: a stray letter in a number box (like "29e" for bushes) was quietly counted as 0. Number boxes now only take digits, and anything unreadable is outlined in red.',
    'Grow rooms now show bags per harvest and the bag value the way the game shows it (base prices), next to what it sells for at your Notoriety, so you can check a real harvest against it.'
  ] },
  { v: '0.7.0', items: [
    'Shows itself when ROB RUN starts and hides when it closes. It only checks the list of running program names, like Task Manager; turn it off in Settings → Window or the tray menu.',
    'Tray icon by the clock: click to show or hide, right-click for compact mode, the dashboard, click-through, start with Windows, updates and quit.',
    'Start with Windows (Settings → Window): it waits in the tray until you play.',
    'Pinned cards got a new look: an icon and status for each kind (growing, cooking, in the city), the time it\'s ready, bars that fill up like the Timers tab, and a glow when something is ready.'
  ] },
  { v: '0.6.2', items: [
    'Updates arrive on their own: the overlay checks every few hours (and when your PC wakes up), downloads new versions in the background and installs them the next time you close it. It never restarts by itself mid-game.',
    'Restart in the update banner now updates quietly, without the setup wizard, and reopens the overlay.'
  ] },
  { v: '0.6.1', items: [
    'A friendlier installer: a proper setup wizard with desktop and Start menu shortcuts, no admin rights needed.',
    'New players get a short welcome with the setup steps and hotkeys. Settings → Getting started shows it again.'
  ] },
  { v: '0.6.0', items: [
    'Pins: the pin icon on a timer, heist card, the advisor\'s best buy or the next step puts that card in its own small always-on-top window.',
    'Second-monitor dashboard (Settings → Window): the checklist, timers and a third tab side by side on a whole screen.',
    'Quick search: Ctrl+K in the overlay, or set a global hotkey. Finds prices, cars, parts, keys, heists, steps, tools and settings.',
    'The advisor now plans the rest of the wipe: what to buy in order, when, and the cash you\'d end on.'
  ] },
  { v: '0.5.0', items: [
    '"What to buy next" advisor on the Calc tab: ranks grow tables, upgrades, benches and the chem lab by how fast they pay back, and warns when something won\'t pay back before the wipe.',
    'Stream widget for OBS: turn it on in settings, copy the link into an OBS Browser source, and your wipe clock, city timer and next timer show on stream.'
  ] },
  { v: '0.4.0', items: [
    'Spoken alerts for timers and the city timer, voiced by ElevenLabs.',
    'Grow farm inventory: bush rarities per room, payout per harvest and per hour, last-day harvest-or-sell advice.',
    'New Guide tab: heist cards (what to bring, steps, payout) and a car comparison with top speed, acceleration, handling and cargo.',
    'Car upgrades: each car shows how far trunk bags and cargo racks take it, you can enter your upgraded stats from the key card, and there is a full car parts list.',
    'Raid calculator on the Calc tab: your base defense and the decoders a raider needs.',
    'More hotkeys: grow, reactor, freezer and bench timers, next checklist step, next tab. Set them in settings.',
    'Patch alerts when Kefir posts new patch notes.',
    'Comfort settings: text size, colorblind-friendly colors, and what compact mode shows.',
    'Optional log reader that starts the city timer for you (off by default).'
  ] },
  { v: '0.3.0', items: [
    'Tabs, timers, sell calculator, jail estimator, price lookup, keys, log-off checklist, wipe history and patch notes.',
    'Compact mode, corner snap, position lock, changeable hotkeys, notifications and auto-update.'
  ] }
];
