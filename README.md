# EMBERFALL — Chart the Cinder Veil

[![Make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/hioraeriska/best-space-exploration-game-20261204-1200-v3/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/hioraeriska/best-space-exploration-game-20261204-1200-v3/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A complete, original space exploration game that plays offline in a desktop browser from its own static files. Entry for the make.fun bounty "Make the best space exploration game" ($175, Top 50).

## The game

You are Captain Ilsa Marek of the SV Pyrelight, charting the Cinder Veil — a nebula of ember worlds. Chart 6 worlds, recover 4 Cinder Relics, and bring them home to Emberhold Station before Sol 14.

- **Fly** with WASD / arrow keys (Shift to boost, Space to brake), or click a world to plot a course and let the autopilot fly it.
- **Survey** with E: hold near a world to chart it. **Land** with F: harvest fuel, spores and ember — and recover relics.
- **Manage** fuel, hull and oxygen. Rocks bite, solar flares sting, and the window closes on Sol 14.
- **Win** by docking at Emberhold with all 4 relics. **Lose** by running dry, breaking up, running out of air, or missing the window.

Everything is visible at a glance: a star chart of 10 named worlds, resource bars and figures, objectives with progress, a target panel with course cost and yield, a dated discovery log, and a crew that talks back.

## Play it

Serve `game/` with any static server and open `game/index.html`:

```sh
cd game && python3 -m http.server 8080
```

Staged states for screenshots: `game/index.html?shot=1` (title), `?shot=2` (mid-flight survey), `?shot=3` (relic recovered), `?shot=4` (late game, course home).

## Hand in

`main.ts` (Node 22) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with `buildDossier` from `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Files

- `main.ts` — hand-in program
- `vendor/makefun-game.ts` — the kit's game library, unchanged
- `game/index.html` — the game shell (DOM HUD + canvas star chart)
- `game/style.css` — the HUD stylesheet
- `game/content.js` — worlds, crew, objectives, log lines (static data)
- `game/main.js` — game logic, physics, rendering, input
- `screenshots/` — 4 real renders of the game's own code (1280×720 JPEG)
- `shots.json` — what each screenshot shows
