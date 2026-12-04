[![Asteroid Miner](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/gshop0164-commits/asteroid-miner-harbor9/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/gshop0164-commits/asteroid-miner-harbor9/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

# Asteroid Miner — Harbor-9 Charter

A complete space exploration game for the [make.fun best space exploration game bounty](https://make.fun/bounty/best-space-exploration-game-20261204-1200). Pilot a mining tug through a 4200×4200 sector: blast ore out of drifting asteroids with a mining laser, dodge the rocks, haul the haul back to station Harbor-9, and spend credits on drills, cargo racks, fuel tanks, hull plating and a better engine. Survey three planets and three strange sites — a derelict freighter, a violet anomaly, a comet tail — and log each discovery in the Captain's Log for bonus credits. Earn 600 CR to complete the charter.

## How to play

- **WASD / arrow keys** — thrust (the ship drifts, so every burn is a decision)
- **Mouse or SPACE** — mining laser (hold near a rock; ore flows into the hold)
- **E** — dock at Harbor-9 when inside the dashed ring (sell, refuel, repair, upgrade)
- **S / F / R** while docked — sell ore / refuel / repair; **1–6** — buy upgrades
- **P** — pause · **M** — mute

Watch your fuel and hull: thrusting and mining burn fuel, collisions hurt, and fuel pods drift in the belt. The sector map (bottom right) tracks planets, sites, asteroids and your ship.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

No build step, no network requests: `game/index.html` plus its ES modules under `game/src/`, all plain static files. Sounds are synthesized with WebAudio — no audio files.

## Layout

- `main.ts` — entrypoint: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `game/index.html` — the page
- `game/src/main.js` — loop, input, mining, collisions, docking, log, screenshot presets
- `game/src/world.js` — seeded generation of stars, planets, station, sites and the belt
- `game/src/ship.js` — ship physics, cargo, upgrades
- `game/src/render.js` — all canvas drawing: space, HUD, sector map, shop, screens
- `game/src/audio.js` — WebAudio synth sounds
- `game/src/rng.js` — seeded random helpers
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Screenshots

Real renders of the game's own code (`?shot=start|play|station|end` presets):

1. Title screen
2. Mining in the belt
3. Docked at Harbor-9 — the shop
4. Game over — ship lost

## License

MIT — see `LICENSE`.
