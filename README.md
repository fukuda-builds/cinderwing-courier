# Cinderwing Courier

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/fukuda-builds/cinderwing-courier/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/fukuda-builds/cinderwing-courier/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

Fly the dusk mail in a lantern-lit plane over an aurora-lit snow canyon: a teal
river below, pine forests and lantern villages on the benches, snow peaks all
around. Thread glowing rings, parachute lantern crates onto village pads, then
grease a crosswind landing on the lit runway. Pure Canvas 2D pseudo-3D — no
libraries, no network requests, no external assets; it plays offline in desktop
Chrome. Sound is synthesized with WebAudio (engine hum, wind, chimes, fanfare).

## How to play

A three-sortie campaign. Finish a sortie to earn a medal (bronze / silver /
gold against par) and choose one persistent refit before the next:

1. **Aurora Rings** — thread 10 glowing rings in order. Dead-centre passes pay
   more and grow your combo multiplier up to ×8; a miss resets it.
2. **Lantern Drops** — drop parachuted lantern crates onto 5 village pads.
   Crates drift with the crosswind, so release early and upwind. You carry
   8 crates; light at least 3 pads to complete the sortie.
3. **Canyon Landing** — 3 rings in gusty crosswind, then land on the lit
   runway. Touchdown is graded out of 1000 on alignment, descent rate, speed,
   centreline and wings-level.

Between sorties pick a refit: **Long-Range Tank** (+40% fuel),
**Reinforced Hull** (45% less damage) or **Stronger Prop** (+18% thrust).
Golden letters floating over the canyon give +150 pts and spare fuel. Birds,
canyon walls, the river and hard touchdowns damage the hull; running out of
fuel means gliding. Crash, ditch or run out of crates and you get a debrief
with the cause — press R to fly it again. Campaign score and best score
persist between sessions.

The flight model has throttle, pitch, bank-to-turn, a stall below ~60 kt with
nose drop, fuel burn, crosswind drift with gusts, and boost (with heat).

## Controls

| Input | Action |
|---|---|
| ↑ / W, ↓ / S | Pitch up / down |
| ← → / A D | Bank left / right (banking turns you) |
| Shift / Ctrl | Throttle up / down |
| Space | Drop a lantern crate (Sortie 2) · Boost (Sorties 1 & 3) |
| T | Toggle mouse steering (pointer position banks & pitches) |
| P | Pause |
| R | Restart sortie |
| H | Help overlay |
| M | Mute |
| Enter / Click | Start, confirm, choose sortie and refit cards |
| 1 / 2 / 3 | Pick a sortie on the title screen, a refit on the refit screen |

The HUD shows airspeed, altitude and vertical-speed gauges, fuel / hull /
throttle bars, wind, a compass strip, a canyon chart minimap with objectives,
the current objective, score and combo, and a marker with distance to the next
target.

## Layout

- `main.ts` — make.fun entry point; builds the judge dossier from `game/` and
  `screenshots/`.
- `vendor/makefun-game.ts` — vendored make.fun dossier library.
- `game/index.html` — the page (canvas + module script, fully offline).
- `game/src/config.js` — constants and palette.
- `game/src/random.js` — seeded RNG so the canyon is deterministic.
- `game/src/world.js` — canyon terrain, river, villages, forests, runway.
- `game/src/missions.js` — the three sorties, refits, objective placement.
- `game/src/flight.js` — pure flight model (stall, fuel, wind, landing grade).
- `game/src/render.js` — pseudo-3D renderer: sky, aurora, terrain, plane.
- `game/src/hud.js` — gauges, compass, minimap and all screens.
- `game/src/audio.js` — synthesized WebAudio sound.
- `game/src/input.js` — keyboard and mouse input.
- `game/src/main.js` — state machine and mission logic.
- `screenshots/` — cover, title, landing and victory shots (real renders via
  deterministic `?shot=flight|title|landing|victory` poses).

Serve locally with any static server, e.g. `python3 -m http.server` in this
directory, then open `game/` in a browser.
