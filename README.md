# Rob Run Overlay

An unofficial companion window for Rob Run. It sits on top of the game in a separate window and has five tabs:

- **Wipe:** a wipe clock (enter when your server opened, or press **Now** at minute 0) and a 57-step wipe checklist that opens the phase you should be on. **New wipe** clears it, with undo.
- **Timers:**
  - The 40-minute city timer, started with a hotkey. It turns orange at 5 minutes and red at 1, with beeps.
  - Grow room harvest timers that adjust for the Fan, Water Pump and UV Lamp.
  - Chem lab reactor (by tier) and freezer timers.
  - Contraband bench timers (with or without the Label Printer).
  - Bush respawn timers for each stop on the route.
- **Calc:**
  - A sell-run calculator: Notoriety, Fence vs Smuggler, Sales Center bonus, and splitting into safe-sized runs.
  - A jail time estimator, up to the 40-year cap.
- **Info:** a searchable price list (research and buy prices for plots, buildings, upgrades, cars, parts and sell prices) and a keys reference (every key and what it opens).
- **More:**
  - A log-off checklist.
  - Your wipe history: each wipe you clear is saved, and you can add the years earned.
  - Kefir's latest patch notes from Steam.

You also get:
- Windows notifications when a timer finishes.
- Compact mode: a thin strip with the wipe clock, city timer, next timer and next step.
- Snapping to a screen corner, locking the position, changing the hotkeys, and auto-updates.

Not made by or linked to Kefir. Figures are what guide creators reported in their videos (Nov to Dec 2026) plus robrun.info game data, and prices can change by server or patch. Grow, cook and respawn times aren't published by Kefir. The defaults are creator estimates, and you can edit every one of them.

## Does it touch the game?

No. Rob Run uses Easy Anti-Cheat and bans third-party changes to the game client, visual ones included. This app stays completely separate:

- It is an ordinary window that stays on top of other windows. It never opens, reads, injects into or changes the game process, its files, its memory or its network traffic.
- It never reads your screen.
- Every timer is started by you. Nothing is automated.
- Hotkeys use Windows' standard hotkey registration (`RegisterHotKey`), not keyboard hooks.
- It doesn't change your crosshair, cursor or any game visuals.
- It only goes online for two things: Kefir's public patch notes from the Steam news feed (you can turn that off in settings), and checking this app's GitHub releases for updates. It never sends anything about you or your game.

Even so, Kefir's rules are broad and they haven't said where the line is for separate apps. I'm asking Kefir to confirm the overlay is allowed. Until they answer, use it at your own risk, and no downloads are published.

## Setup

Downloads will be on the [Releases page](https://github.com/visualsbyrev-cmyk/rob-run-overlay/releases) once Kefir confirms the overlay is allowed. Until then you can build it yourself (see below).

1. Install with `Rob-Run-Overlay-Setup-<version>.exe` (it can update itself), or run `Rob-Run-Overlay-Portable-<version>.exe` without installing (it shows a download link when an update is out).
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

Change any of them in settings: press **Change**, then the new combo. If another app already uses a combo, settings marks it as taken.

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

`npx electron scripts/make-icon.js` redraws `build/icon.png`.

## Publishing updates

Auto-update reads this repo's GitHub releases (`build.publish` in `package.json` points at `visualsbyrev-cmyk/rob-run-overlay`).

1. Raise `version` in `package.json` and run `npm run dist` from a short path.
2. Create a GitHub release tagged `v<version>`, for example with `gh release create v0.3.0`. Upload `dist/Rob-Run-Overlay-Setup-<version>.exe`, its `.blockmap`, `dist/latest.yml` and `dist/Rob-Run-Overlay-Portable-<version>.exe`. The installer's self-update needs `latest.yml` and the `.blockmap`.
3. Or, with a GitHub token in the `GH_TOKEN` environment variable, run `npm run release`. It builds and uploads everything to a draft release; publish the draft on GitHub.

Installed copies download the update in the background and ask the player to restart. Portable copies show a download link.

## Project layout

- `main.js`: the window, hotkeys, click-through, compact mode, snapping, lock, notifications, patch notes, updates and the `--smoke` self-test
- `preload.js`: the only bridge between the page and the app
- `src/core.js`: shared helpers every tab uses (storage, events, timers, notifications)
- `src/app.js`: the Wipe tab, header, compact strip and settings
- `src/timers.js`, `src/tools.js` (Calc and Info), `src/more.js`: one file per tab, each with its own `.css`
- `src/data.js`: the checklist. Keep item ids stable, because saved ticks are stored by id.
- `src/prices.js`: prices and keys

## Look

The styling follows Rob Run's own UI without using any of Kefir's art or logo:

- The top bar and panels copy the jail-time banner: dark plates, white condensed italic caps, red highlights.
- Bars are segmented blue like the HUD health bars, and money chips are lime like the HUD bonus badges.
- The checklist borrows the research tree's evidence board: taped paper labels, red marker and white tree lines.

## License

MIT. See `LICENSE`.

Bundled fonts in `src/fonts/` keep their own licenses: Barlow and Barlow Condensed (SIL Open Font License 1.1) and Permanent Marker (Apache License 2.0). The license texts sit next to the font files.
