'use strict';
// Wipe checklist. Figures are what guide creators reported (Nov 10 to Dec 12, 2026) plus robrun.info data.
// Keep item ids stable: saved ticks are stored by id.
window.RR_PHASES = [
  {id: 'pre', name: 'Before you load in', w: 'Wipe start', items: [
    {id: 'a1', t: 'Join a server at minute 0', d: 'EU 5pm UTC, East US 8pm ET. For about 15 minutes nobody has guns and cops only carry pistols.'},
    {id: 'a2', t: 'Play Mixed mode solo', d: 'Solos start at Notoriety 5 since Dec 10. Solo-only mode has 3 cops but no solo bonus.', g: 'Dec 10'},
    {id: 'a3', t: 'Set the server time above', d: 'It works out your wipe day and opens the phase you should be on.'}]},
  {id: 'hotel', name: 'Hour 0–1: hotel snowball', w: '0–1 h', items: [
    {id: 'b1', t: 'Loot the Grand Hotel with no gear', d: 'Go straight back in without selling while nobody is armed (Red Rebel).'},
    {id: 'b2', t: 'Park smart at the hotel', d: 'Basic car under the back balcony, since the pool sinks it. The Tensa can drive up to the stairs.'},
    {id: 'b3', t: 'Kill at most 2 of the 3 hotel NPCs', d: 'The third makes you Most Wanted. Still true after the Dec 10 patch.'},
    {id: 'b4', t: 'Extract over the bridge', d: 'Stay on the pink stripe along the beach; sand slows you.'},
    {id: 'b5', t: 'Sell at the Fairfield Sales Center', d: '+10% and fewer campers than the Fence, or use the sell points next to extracts.'},
    {id: 'b6', t: 'Bag, armor and a cheap gun', d: 'Others fight over the hotel by your second run. RawGain runs an AK.', c: '~$50k'},
    {id: 'b7', t: 'Fill action cameras at the hotel', d: 'Buy for $15k, sell filled for $50k. Do it before buying the plot.', c: '$15k each'},
    {id: 'b8', t: 'Chain the Sunny Beach stores', d: 'Hotel, then jewelry or grocery, then pharmacy or tech store. Sw1tchTV hit Tier 1 in 12 minutes.'},
    {id: 'b9', t: 'Hit ATMs, skip the solo bank vault', d: 'ATMs paid $300–600k; a solo vault paid about $200k for big risk.'},
    {id: 'b10', t: 'Settlement Title, only in the first ~3 hours', d: 'Every Level 1 settlement is taken after that. Otherwise skip it.', c: '$300k', g: 'Optional'}]},
  {id: 't1', name: 'Tier 1 base', w: '1–6 h', keep: 'Plants, purple collectibles, keys, USB hack tools, code tablets, cargo sheets, purple action items, Jammers.', items: [
    {id: 'c1', t: 'Level 1 Land Plot Title', d: '$50k research + $100k. Rent in a settlement someone owns.', c: '$150k'},
    {id: 'c2', t: 'Pick a flat plot', d: 'Away from rocks and slopes; people ramp cars over fences.'},
    {id: 'c3', t: 'Tensa + ECU (solo) or Longhorn Van (group)', d: 'Tensa $250k plus ECU $44k. The van is $230k and carries 6 cargo.'},
    {id: 'c4', t: 'Silenced DP9 MK2', d: 'The solo robbery pick: no noise.'},
    {id: 'c5', t: 'Mesh fence + electronic fuses', d: 'Fuse the house first, then the gate.', c: '$40k fence'},
    {id: 'c6', t: 'Cargo workbench + small rack', d: 'Cargo left on the ground despawns.'},
    {id: 'c7', t: 'First aid cabinet + lockpicks', d: "Respawn at your base. Lockpicks ($100) open other players' trunks.", c: '$20k'},
    {id: 'c8', t: 'Grow Room + first table', d: 'Before the Tier 2 plot: bushes regrow, so early hours pay the most.', c: '$320k'},
    {id: 'c9', t: 'Chem Lab', d: 'Holds the slot until you have spare plants for a second grow room.', c: '$390k'}]},
  {id: 'eng', name: 'Day 1–3: money engines', w: 'Day 1–3', items: [
    {id: 'd1', t: 'Place all 6 grow tables', d: 'Each table adds about $72k/hr on uncommon bushes.', c: '$40k each'},
    {id: 'd2', t: 'Run the bush route', d: 'Gun shop → gear store → cafe → gas station → electronics → convenience store → pharmacy → jewelry, then repeat.'},
    {id: 'd3', t: 'Use the gold leaf key', d: 'Opens the Loraine Hills underground grow op, full of purple and gold plants.'},
    {id: 'd4', t: 'Use a police armory key', d: '4 guaranteed plants.'},
    {id: 'd5', t: 'Swap in purple and gold bushes', d: 'A bush keeps its rarity every time it regrows.'},
    {id: 'd6', t: 'Fans on every table', d: '+12% growth. $100k research, then $25k per table.'},
    {id: 'd7', t: 'Start contraband', d: 'Crates $10k at Lenny\'s garage, sold as Premium Cargo for $35k at the Smuggler van (Downtown or Sunny Beach garage).', c: '$40k bench'},
    {id: 'd8', t: 'Scale to 6 benches', d: "Grow room plus 6 benches is about $2.9M/hr (MekelShoots). The Royal J's 8 slots fit 2 workshops."},
    {id: 'd9', t: 'Second grow room', d: 'Once 6–12 spare plants are on a shelf.', c: '~$340k'},
    {id: 'd10', t: 'Base next to a reservoir', d: '+50% chance of extra bags each harvest.', g: 'Optional'},
    {id: 'd11', t: 'Sell in small loads', d: '$300–400k max per solo run. Press E on the dumpsters first to flush out campers.'}]},
  {id: 't2', name: 'Day 2–4: Tier 2', w: 'Day 2–4', items: [
    {id: 'e1', t: 'Level 2 Land Plot Title', d: '$200k + $800k. Moving takes your whole base with you.', c: '$1M'},
    {id: 'e2', t: 'Small House', d: 'Right away: raiders hunt Tier 2 bases still on a trailer.', c: '$800k'},
    {id: 'e3', t: 'Water Pumps on all tables', d: '+14% growth. $200k research, then $70k per table.'},
    {id: 'e4', t: 'Fuse the Grow Room and Chem Lab first', d: "They're the weakest buildings on your plot."},
    {id: 'e5', t: 'Metal fence + player alarm', c: '$150k fence'},
    {id: 'e6', t: 'Launder everything', d: "There's no offline protection. Cash in the house is loot."},
    {id: 'e7', t: 'Chem lab: industrial engine + bigger reactor', d: 'More trays per reagent at Level 2.', g: 'Optional'},
    {id: 'e8', t: 'Buy out every Tier 1 unlock', d: "Unlocks count toward jail time at full price and can't be raided (This Is Shran).", c: '~$2.4M'}]},
  {id: 't3', name: 'Day 4–6: Tier 3 and endgame', w: 'Day 4–6', items: [
    {id: 'f1', t: 'Buy out every Tier 2 unlock', d: 'About 22 years of sentence, and raid-proof.', c: '~$11M total'},
    {id: 'f2', t: 'Level 3 Land Plot Title', d: '$1M + $2M. Needs the Tier II laptop from your Level 2 plot.', c: '$3M'},
    {id: 'f3', t: 'UV Lamps', d: "+24% growth, paying back in about 4.5 hours. Skip them if you'd only get them on day 6.", c: '$250k each'},
    {id: 'f4', t: 'Fill the gap to ~$20M counted', d: "Laundered bank money, laundered clan deposits and bribes all count. Past ~$20M you're at the 40-year cap."},
    {id: 'f5', t: 'Lambo (Buletti Soltempra)', d: "Buy it once you're at ~$20M. $2M research + $10M, and it carries no cargo.", c: '$12M'},
    {id: 'f6', t: 'Helicopter', d: 'Needs a helipad and a Highlands base. Good for the egg and for raiding walled settlements.', c: '$10M', g: 'Optional'},
    {id: 'f7', t: 'Gallery egg', d: 'Blue code tablet ($20k) → open 4 safes → 3 green tablets → glass cutter → egg worth $500k+.', g: 'Optional'},
    {id: 'f8', t: 'Raid Tier 2 trailers', d: 'Outside your own area, with about 25 decoder points. The prize is their grow room.', g: 'Optional'}]},
  {id: 'end', name: 'Last 24 hours', w: 'Day 7', items: [
    {id: 'g1', t: 'No UV lamps or big upgrades', d: 'Nothing bought now pays back before the wipe.'},
    {id: 'g2', t: 'Extra fuses', d: 'Offline raids spike before the wipe.'},
    {id: 'g3', t: 'No loose cash in the house', d: 'Launder it or put it into unlocks.'},
    {id: 'g4', t: 'Turn casino chips back into cash', d: 'Chips count at a low value.'},
    {id: 'g5', t: 'Press H and screenshot your unlock total', d: 'Compare it with the sentence screen.'},
    {id: 'g6', t: 'Sell product at the Sales Center', d: 'It pays more than the sentence counts it for (This Is Shran).'},
    {id: 'g7', t: 'Sell bushes on the final harvest', d: 'Mature bushes fetch $30–60k at the Smuggler.'},
    {id: 'g8', t: "Lenny's $1M debt, only if you're already at 40", d: '+10 years. Unclear whether it still goes past 40 after the Dec 4 cap.', g: 'Optional'}]}
];
