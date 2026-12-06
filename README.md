# Signal Lost: Deep Relay

[![Signal Lost: Deep Relay](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/haryatijos-9/best-space-exploration-game-20261204-1200/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/haryatijos-9/best-space-exploration-game-20261204-1200/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

An original space-exploration game that runs offline in a desktop browser
from static files — no network, no build step. You are the last relay
operator: five beacons hold a lost crew's final messages. Route your probe
across the sector map, scan each beacon's signal, and decode all **5
messages** before the probe's energy or the 40-hour window runs out.

## How to play

Serve `game/` with any static server (or open `game/index.html` through one)
and press Space or click **BEGIN THE RELAY**.

- **Select a node** — click it on the map, or cycle with ← → / A D
- **1 — SAFE lane**: slow, shielded, certain. Costs time + energy by distance
- **2 — FAST lane**: nearly half the time, more energy, and a 38% chance of
  tripping a **solar flare**
- **Space — scan / lock**: on a glowing beacon, start the timing bar, then
  press Space again to lock the needle inside the green zone. A dead-centre
  lock is *perfect* and harvests +8 energy; a miss wastes the scan's energy
- **R — recharge** at Relay Prime or a depot (+34 energy, 3 hours)
- **P / Esc** pause · **R** restart after the end · double-click = safe lane

## The twist

A solar flare **cuts a node out of the network for 22 seconds** — its lanes
go dark and routes must detour around it, sometimes stranding the beacon you
were heading for. The operator panel always quotes both routes (hours,
energy, flare risk, waypoint chain) before you commit, and the decoded log
fills in as each crew message comes home.

**Win:** decode all five messages. **Lose:** energy or time hits zero.

## Layout

- `game/index.html` — the page (canvas shell)
- `game/style.css` — page styling
- `game/src/config.js` — sector map, lanes, messages, tuning
- `game/src/world.js` — rules: routing, flares, scanning, win/lose
- `game/src/render.js` — canvas art, HUD, operator panel, overlays
- `game/src/main.js` — input, frame loop, screenshot scenes
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json` with `vendor/makefun-game.ts`
- `screenshots/` — 4 real renders of the game's own code

## Screenshots

1. Title — rules, controls and the flare twist
2. Mid-mission — a flare has cut Hollow Choir; route quotes in the panel
3. Scanning Beacon Sable — timing bar, needle near the green zone
4. Relay restored — all five messages decoded

## License

MIT — see [LICENSE](LICENSE).
