# Rob Run Overlay

An unofficial companion window for Rob Run. It sits on top of the game in a separate window and has six tabs:

- **Wipe:** a wipe clock (enter when your server opened, or press **Now** at minute 0) and a 57-step wipe checklist that opens the phase you should be on. **New wipe** clears it, with undo.
- **Timers:**
  - The 40-minute city timer, started with a hotkey. It turns orange at 5 minutes and red at 1, with beeps.
  - Grow room harvest timers that adjust for the Fan, Water Pump and UV Lamp. Each of a room's tables has its own countdown, with a line like "2 of 6 tables ready · next 12:04 · all by 14:20": tap a table when you harvest it, or let the game log do it. Each room also has a farm inventory: enter your bushes by rarity to see the payout per harvest and per hour, plus last-day advice on whether to harvest or sell the bushes.
  - Chem lab reactor (by tier) and freezer timers.
  - Contraband bench timers (with or without the Label Printer).
  - Bush respawn timers for each stop on the route.
- **Calc:**
  - A "what to buy next" advisor: enter your cash and setup, and it ranks grow tables, upgrades, benches and the chem lab by how fast each pays for itself, flagging anything that won't pay back before the wipe. It also plans the rest of the wipe: the order to buy in, when you can afford each, and the cash you'd end on.
  - A sell-run calculator: Notoriety, Fence vs Smuggler, Sales Center bonus, and splitting into safe-sized runs.
  - A jail time estimator, up to the 40-year cap.
  - A raid calculator: your base's defense per building, and the decoders a raider needs to get in.
- **Info:** a research planner (pick anything in the Shipments tree, about 170 items, and see every step to it, what's left to pay, and the jail years and district level each step needs; steps that need more jail years than you have are the "?" boxes in your tree), a searchable price list (research and buy prices for plots, buildings, upgrades, cars, parts and sell prices) and a keys reference (every key and what it opens).
- **Guide:** heist cards (what to bring, the steps, payout and risk for the Grand Hotel, bank vault, gallery egg, the Buletti and more) and a car comparison.
- **More:**
  - A log-off checklist.
  - Your wipe history: each wipe you clear is saved, and you can add the years earned.
  - Kefir's latest patch notes from Steam.

You also get:
- An item scanner (beta, off until you turn it on): hover a key or any item in your bag, a storage or a trunk and press **Ctrl+Shift+K**. A small card next to the mouse shows what the key opens and where, what you get from it, what to bring and what it sells for. Prices work for anything in the price list. Hover mode scans by itself whenever the mouse rests on something.
- Spoken alerts ("Five minutes left in the city", "Grow room one is ready") and Windows notifications when a timer finishes.
- An alert when Kefir posts new patch notes.
- Compact mode: a thin strip with your choice of the wipe clock, city timer, next timer and next step.
- It shows itself when ROB RUN starts and hides when it closes, can start with Windows (waiting in the tray), and has a tray icon: click to show or hide, right-click for compact mode, the dashboard, click-through, start with Windows, updates and quit.
- Pinned cards: the pin icon on a timer, heist card, the advisor's best buy or the next step puts just that card in its own small always-on-top window. Pins remember where you put them.
- A second-monitor dashboard: the checklist, the timers and a third tab side by side on a whole screen.
- Quick search (Ctrl+K in the overlay, or your own global hotkey): prices, cars, parts, keys, heists, checklist steps, tools and settings.
- Text size, colorblind-friendly colors, snapping to a screen corner, locking the position, changing the hotkeys, auto-updates and a "What's new" note after each update.

Not made by or linked to Kefir. The item icons in `src/scan/img` are ROB RUN's own (© Kefir), used only to show which key or item is which. Figures are what guide creators reported in their videos (Nov to Dec 2026) plus robrun.info game data, and prices can change by server or patch. Grow, cook and respawn times aren't published by Kefir. The defaults are creator estimates, and you can edit every one of them.

## Does it touch the game?

No. Rob Run uses Easy Anti-Cheat and bans third-party changes to the game client, visual ones included. This app stays completely separate:

- It is an ordinary window that stays on top of other windows. It never opens, reads, injects into or changes the game process, its memory, its install files or its network traffic.
- It never presses keys or clicks for you.
- It doesn't read your screen unless you turn on the item scanner (see below).
- Timers start when you press a button or hotkey, or, if you turn on the game log, when the game's log says you did something.
- Hotkeys use Windows' standard hotkey registration (`RegisterHotKey`), not keyboard hooks.
- It doesn't change your crosshair, cursor or any game visuals.
- The optional stream widget runs a read-only web server reachable only from this PC (see below).
- To show itself when ROB RUN starts and hide when it closes, it checks the list of running program names every 10 seconds (Windows' `tasklist`, the same list Task Manager shows) for exactly `ROB RUN.exe`. It never opens, reads or touches the game process. You can turn this off in settings or the tray menu.
- It only goes online for two things: Kefir's public patch notes from the Steam news feed (you can turn that off in settings), and checking this app's GitHub releases for updates. It never sends anything about you or your game.

**Two opt-in extras, both off by default:**

- **The game log (beta).** The overlay reads ROB RUN's own `Player.log` file on your PC (`AppData\LocalLow\Kefir\ROB RUN`, read-only). The game writes a line each time you use something, so:
  - the city timer starts and stops when you enter and leave Looty Bay;
  - each grow table you harvest restarts that table's countdown (the log doesn't say which table, so it goes to the one that has waited longest; tap a table to fix it);
  - loading the contraband benches starts the workshop timer, and loading a reactor or the freezer starts theirs.

  Thanks to [RobRunHelper](https://github.com/michaelt604/RobRunHelper) (MIT) for mapping which log lines mean what.
- **The item scanner (beta).** When you press the scan hotkey (or rest the mouse, in hover mode), the overlay takes a picture of the screen around the mouse, the same as a screenshot, and reads the text in it with the text recognition built into Windows (`Windows.Media.Ocr`, run through Windows PowerShell). It matches the item's name against its own key and price lists and shows a small card. The picture stays on your PC (the last one is kept in the overlay's folder so you can check what it saw) and is never sent anywhere. The card itself is hidden from screen captures, so it won't show in OBS.

Kefir's rules are broad and they haven't said where the line is for separate apps. I've asked Kefir to confirm the overlay is allowed and haven't had an answer yet. Until they answer, use it at your own risk.

## Setup

**[Download the latest version](https://github.com/visualsbyrev-cmyk/rob-run-overlay/releases/latest)** from the Releases page (Windows 10 or 11, 64-bit). Or build it yourself (see below).

1. Install with `Rob-Run-Overlay-Setup-<version>.exe`: one click: read the short note, click **I Agree**, and it installs in a few seconds (no admin rights needed), adds desktop and Start menu shortcuts, opens the overlay, and keeps itself up to date. Or run `Rob-Run-Overlay-Portable-<version>.exe` without installing (it shows a download link when an update is out). New players get a short welcome card the first time; **Settings → Getting started** shows it again.
2. In Rob Run, set the display mode to **borderless windowed**. In exclusive fullscreen nothing can show on top of the game.
3. Drag the overlay by its top bar and resize it from its edges. It remembers its size and position. In settings (gear icon) you can snap it to a corner or lock it in place.

The app isn't code-signed yet, so Windows SmartScreen may say "Windows protected your PC". Click **More info → Run anyway**.

## Hotkeys

| Default keys | Does |
|---|---|
| Ctrl+Shift+Space | Show or hide the overlay (it never takes focus from the game) |
| Ctrl+Shift+T | Start or restart the 40-minute city timer |
| Ctrl+Shift+X | Click-through on or off, so mouse clicks pass through to the game |
| Ctrl+Shift+C | Compact mode on or off |
| Not set | Start the grow room timers |
| Not set | Start the reactor batch |
| Not set | Start the freezer timer |
| Not set | Start the workshop timers |
| Not set | Tick the next checklist step |
| Not set | Show the overlay and go to the next tab |
| Not set | Search: shows the overlay and focuses the search box (Esc hands focus back to the game) |
| Not set | Second-monitor dashboard on or off |
| Ctrl+Shift+K (set when you turn the scanner on) | Scan the item under the mouse |
| Not set | Item scanner hover mode on or off |

Change any of them in settings: press **Change** (or **Set**), then the new combo; ✕ clears one. The newer actions start unset so they never take a combo another app needs. If another app already uses a combo, settings marks it as taken.

## Pins and the dashboard

- **Pins:** press the pin icon on a timer card (city, grow rooms, reactors, freezer, workshops), a heist card, the advisor's best buy or wipe plan, or next to the Wipe tab's buttons for the next step. The card opens in its own small window that stays on top, counts down by itself and keeps going when you hide the overlay. Drag it anywhere; hover it and press ✕ to unpin. Pins follow the overlay's opacity, text size, click-through and lock, and reopen where you left them.
- **Dashboard:** Settings → **Dashboard on a second screen** (or a hotkey). The overlay fills your other screen with the checklist, the timers and a third tab side by side. **Next screen** moves it, **Exit dashboard** puts it back where it was. It isn't kept on top while it's a dashboard, so on a single screen you can Alt+Tab back to the game.

## Stream widget (OBS)

Settings → **Stream widget (OBS)** → turn it on, then press **Copy**. In OBS add a **Browser** source, paste the link (`http://127.0.0.1:47831/widget`), and set the size to about 1100 × 260. The background is see-through. It shows your wipe clock, city timer (orange and red near the end), next timer and, if you like, your next checklist step. Choose what it shows, its size and its layout in settings.

The widget runs a small read-only web server that listens only on this PC (`127.0.0.1`). It serves the widget page and the overlay's timers, nothing else, and it's off until you turn it on.

## Spoken alerts and the ElevenLabs voice

Alerts are spoken with the Windows voice until ElevenLabs clips are bundled. To make the clips with your own ElevenLabs account, run this once:

```
npm run voice
```

It asks for your API key with the typing hidden, lists your voices to pick from, and saves one MP3 per line in `src/voice/` plus `src/voice/clips.js`. Then rebuild. The key is never saved. The lines themselves are in `src/voice/lines.js`; after editing them, run `npm run voice -- --force`. ElevenLabs' free plans need attribution and are non-commercial, so check your plan before sharing the clips.

## Build from source

Needs Node.js 20 or newer.

```
npm install
npm start          # run it
npm run smoke      # run hidden, check it rendered, print a report and exit
npm run dist       # build the installer and portable .exe into dist/
```

`npm run dist` fails if the project folder's path is very long: the NSIS installer tool can't open files past Windows' 260-character path limit. Build from a short path such as `C:\dev\rob-run-overlay`.

`npm run smoke` takes extra options for testing:
- `--smoke-dir=<folder>`: use a separate test profile.
- `--shot=<file.png>`: save a picture of the hidden window.
- `--shot-tab=<wipe|timers|calc|info|more>`: pick the tab for that picture.
- `--shot-js=<script>`: set things up before the picture.
- `--log-file=<path>`: point the game-log reader at a test file.
- `--smoke-hold=<ms>`: keep running after the report (for example to open the stream widget from a browser).
- `--shot-pin=<file.png>`: also save the first pinned card (open one with `--shot-js`, e.g. `RR.pins.open('timer:city')`).
- `--shot-dash`: take the picture in dashboard layout at 1600 × 900.
- `--shot-welcome`: show the first-run welcome card (self-tests skip it otherwise).

`npx electron scripts/make-icon.js` redraws `build/icon.png`. `npm run art` redraws the installer's sidebar picture (`build/installerSidebar.bmp`). The installer's disclaimer page is `build/license.txt`, and `build/HOW-TO-INSTALL.txt` is a plain guide to send along with the installer.

## Publishing updates

Auto-update reads this repo's GitHub releases (`build.publish` in `package.json` points at `visualsbyrev-cmyk/rob-run-overlay`).

1. Raise `version` in `package.json` and add its notes at the top of `src/whatsnew.js`. Commit and push.
2. Run `npm run dist` from a short path.
3. Run `npm run release` (needs the GitHub CLI, `gh`, signed in to the repo's account). It checks the build matches the version and the code is pushed, then publishes release `v<version>` with the Setup `.exe`, its `.blockmap`, `latest.yml` and the portable `.exe`, using the What's new lines as the release notes. `npm run release -- --dry-run` shows what it would do.

To close a running copy cleanly from a script (it keeps its pins and settings), run the app again with `--quit`, e.g. `"Rob Run Overlay.exe" --quit`.

`npm run stats` shows how many times each release was downloaded (Setup counts include installed copies updating themselves).

The **Build** workflow (`.github/workflows/build.yml`) also builds the installer and portable `.exe` on GitHub's Windows machines, by hand from the Actions tab or for every `v*` tag, and keeps them as a downloadable artifact for 30 days. Free open-source code signing (SignPath Foundation) only signs files built there; the workflow file shows where the signing step goes once the project is approved.

Installed copies check for updates at start, every 3 hours and when the PC wakes up. They download the new version in the background, show a banner and a Windows notice, and install it quietly the next time the overlay closes (or right away with **Restart**). They never restart by themselves. Portable copies show a download link instead.

## Project layout

- `main.js`: the window, hotkeys, click-through, compact mode, snapping, lock, notifications, patch notes, updates and the `--smoke` self-test
- `preload.js`: the only bridge between the page and the app
- `src/core.js`: shared helpers every tab uses (storage, events, timers, notifications)
- `src/app.js`: the Wipe tab, header, compact strip and settings
- `src/timers.js`, `src/tools.js` (Calc and Info), `src/guide.js`, `src/more.js`: one file per tab, each with its own `.css`
- `src/voice/`: spoken lines (`lines.js`) and any bundled ElevenLabs clips (`clips.js` + MP3s); `scripts/make-voice.js` makes them
- `src/whatsnew.js`: the "What's new" notes
- `src/advisor.js`: the "what to buy next" advisor (Calc tab)
- `src/widget/`: the OBS stream widget page, served by `main.js` while the widget is on
- `src/pin/` and `pin-preload.js`: the pinned card window (it only shows what the overlay sends it)
- `src/search.js`: quick search
- `src/data.js`: the checklist. Keep item ids stable, because saved ticks are stored by id.
- `src/prices.js`: prices and keys
- `src/research-data.js` and `src/research.js`: the Shipments research tree and the planner (Info tab)

## Look

Two looks, switched in Settings → Classic look. Neither uses Kefir's logo; the item icons (scan card, website) are the game's own, © Kefir.

- **Glass** (default since 0.10.0): frosted dark panels, gold highlights and a soft purple glow, rounded buttons and the Inter font. `src/glass.css` for the overlay, `src/card-glass.css` for pinned cards and the scan card. Everything in them is scoped to `body.glass` / `html.glass`, so they only override.
- **Classic** follows Rob Run's own UI: the jail-time banner's dark plates and white condensed italic caps, red highlights, segmented blue bars like the HUD health bars, lime money chips like the HUD bonus badges, and the research tree's evidence board (taped paper labels, red marker, white tree lines) for the checklist.

## License

MIT. See `LICENSE`.

Spoken alerts: voice by [ElevenLabs](https://elevenlabs.io) (voice "Charlie"), generated on a free plan for this free, non-commercial app.

Bundled fonts in `src/fonts/` keep their own licenses: Barlow, Barlow Condensed and Inter (SIL Open Font License 1.1) and Permanent Marker (Apache License 2.0). The license texts sit next to the font files.
