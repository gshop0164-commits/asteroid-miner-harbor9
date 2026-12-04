// Asteroid Miner — game orchestration: loop, input, mining, collisions, docking, log.
import { generateWorld, WORLD_SIZE, ORES } from './world.js';
import { createShip, updateShip, cargoUsed, cargoValue, applyUpgrade, UPGRADES } from './ship.js';
import { drawWorld, drawHUD } from './render.js';
import { Sound } from './audio.js';
import { clamp, dist } from './rng.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '7', 10) || 7;
const shot = params.get('shot') || '';

const sound = new Sound();

const world = generateWorld(seed);
const ship = createShip(world.station.x + 170, world.station.y + 40);

const state = {
  world, ship,
  screen: 'title', // title | playing | paused | over | win
  time: 0, elapsed: 0,
  camera: { x: ship.x, y: ship.y },
  mouse: { x: innerWidth / 2, y: innerHeight / 2, down: false },
  keys: { up: false, down: false, left: false, right: false, mine: false },
  particles: [],
  laser: null,
  log: [],
  found: new Set(),
  objective: 'Mine ore in the belt, sell it at Harbor-9, earn 600 CR.',
  shopRows: [],
  winShown: false,
};

function log(msg) {
  const t = fmtClock(state.elapsed);
  state.log.push(`[${t}] ${msg}`);
  if (state.log.length > 40) state.log.shift();
  statusEl.textContent = msg;
}

function fmtClock(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function resize() {
  canvas.width = innerWidth;
  canvas.height = innerHeight;
}
addEventListener('resize', resize);
resize();

// ---------- input ----------

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
  Space: 'mine',
};

addEventListener('keydown', (e) => {
  if (e.code === 'Space') e.preventDefault();
  const k = KEYMAP[e.code];
  if (k) state.keys[k] = true;
  if (e.code === 'Enter') {
    if (state.screen === 'title') startGame();
    else if (state.screen === 'over' || state.screen === 'win') restart();
  }
  if (e.code === 'KeyM') {
    sound.muted = !sound.muted;
    log(sound.muted ? 'Sound muted.' : 'Sound on.');
  }
  if (e.code === 'KeyP' && (state.screen === 'playing' || state.screen === 'paused')) {
    state.screen = state.screen === 'playing' ? 'paused' : 'playing';
  }
  if (e.code === 'KeyE' && state.screen === 'playing') toggleDock();
  if (ship.docked && state.screen === 'playing') {
    if (e.code === 'KeyS') sellOre();
    if (e.code === 'KeyF') refuel();
    if (e.code === 'KeyR') repair();
    const up = UPGRADES.find((u) => u.key === e.code.replace('Digit', ''));
    if (up) buyUpgrade(up);
  }
});

addEventListener('keyup', (e) => {
  const k = KEYMAP[e.code];
  if (k) state.keys[k] = false;
});

addEventListener('mousemove', (e) => {
  state.mouse.x = e.clientX;
  state.mouse.y = e.clientY;
});
addEventListener('mousedown', (e) => {
  sound.ensure();
  state.mouse.down = true;
  if (state.screen === 'title') startGame();
  else if (state.screen === 'over' || state.screen === 'win') restart();
  else if (ship.docked) clickShop(e.clientX, e.clientY);
});
addEventListener('mouseup', () => { state.mouse.down = false; });
addEventListener('blur', () => {
  state.keys.up = state.keys.down = state.keys.left = state.keys.right = state.keys.mine = false;
  state.mouse.down = false;
});

function clickShop(mx, my) {
  const w = 560, h = 420;
  const x0 = (innerWidth - w) / 2;
  const y0 = (innerHeight - h) / 2;
  if (mx < x0 || mx > x0 + w || my < y0 || my > y0 + h) return;
  // Action rows: sell / fuel / repair sit at fixed offsets from the panel top.
  const rows = [
    { y: y0 + 96 - 15, h: 26, fn: sellOre },
    { y: y0 + 126 - 15, h: 26, fn: refuel },
    { y: y0 + 156 - 15, h: 26, fn: repair },
  ];
  for (const r of rows) {
    if (my >= r.y && my <= r.y + r.h) { r.fn(); return; }
  }
  for (const row of state.shopRows) {
    if (my >= row.y && my <= row.y + row.h) { buyUpgrade(row.up); return; }
  }
}

// ---------- game flow ----------

function startGame() {
  sound.ensure();
  sound.click();
  state.screen = 'playing';
  log('Launched from Harbor-9. The belt is yours, miner.');
  log('Tip: hold SPACE near a rock to fire the mining laser.');
}

function restart() {
  const fresh = createShip(world.station.x + 170, world.station.y + 40);
  Object.assign(ship, fresh);
  ship.owned = new Set();
  for (const a of world.asteroids) {
    a.amount = a.max;
    a.spent = false;
  }
  state.found = new Set();
  state.log = [];
  state.elapsed = 0;
  state.winShown = false;
  state.particles = [];
  state.objective = 'Mine ore in the belt, sell it at Harbor-9, earn 600 CR.';
  state.screen = 'playing';
  log('New charter. Harbor-9 wishes you a full hold.');
}

function toggleDock() {
  const d = dist(ship.x, ship.y, world.station.x, world.station.y);
  if (!ship.docked && d < 320) {
    ship.docked = true;
    ship.vx = 0;
    ship.vy = 0;
    sound.dock();
    log('Docked at Harbor-9. Sell, refuel, repair, upgrade.');
  } else if (ship.docked) {
    ship.docked = false;
    ship.x = world.station.x + 170;
    ship.y = world.station.y + 40;
    log('Undocked. Fly safe, miner.');
  }
}

function sellOre() {
  const value = cargoValue(ship, ORES);
  if (value <= 0) { sound.denied(); log('Hold is empty — nothing to sell.'); return; }
  ship.credits += value;
  ship.earned += value;
  ship.hauled += cargoUsed(ship);
  ship.cargo = { ferrite: 0, aurum: 0, crystal: 0 };
  sound.sale();
  log(`Sold the haul for ${value} CR. Balance ${ship.credits} CR.`);
  checkWin();
}

function refuel() {
  if (ship.fuel >= ship.maxFuel) { log('Tanks already full.'); return; }
  if (ship.credits < 10) { sound.denied(); log('Not enough credits to refuel (10 CR).'); return; }
  ship.credits -= 10;
  ship.fuel = ship.maxFuel;
  sound.sale();
  log('Tanks full. 10 CR well spent.');
}

function repair() {
  if (ship.hull >= ship.maxHull) { log('Hull already at full strength.'); return; }
  if (ship.credits < 15) { sound.denied(); log('Not enough credits for repairs (15 CR).'); return; }
  ship.credits -= 15;
  ship.hull = ship.maxHull;
  sound.sale();
  log('Hull patched and polished. 15 CR.');
}

function buyUpgrade(up) {
  if (ship.owned.has(up.id)) { log(`${up.name} already installed.`); return; }
  if (up.needs && !ship.owned.has(up.needs)) {
    sound.denied();
    log(`${up.name} needs Drill Mk II first.`);
    return;
  }
  if (applyUpgrade(ship, up)) {
    sound.sale();
    log(`${up.name} installed — ${up.desc}.`);
  } else {
    sound.denied();
    log(`Not enough credits for ${up.name} (${up.cost} CR).`);
  }
}

function checkWin() {
  if (!state.winShown && ship.earned >= 600) {
    state.winShown = true;
    state.screen = 'win';
    sound.win();
    log('CHARTER COMPLETE — 600 CR earned!');
  }
}

// ---------- simulation ----------

function nearestAsteroid(maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const a of world.asteroids) {
    if (a.spent) continue;
    const d = dist(ship.x, ship.y, a.x, a.y) - a.r;
    if (d < bestD) { bestD = d; best = a; }
  }
  return best;
}

function spawnParticles(x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = (0.3 + Math.random() * 0.7) * speed;
    state.particles.push({
      x, y,
      vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      r: 1.5 + Math.random() * 2.5,
      color, life: 0.5 + Math.random() * 0.4, max: 0.9,
    });
  }
}

function update(dt) {
  state.time += dt;
  if (state.screen !== 'playing') return;
  state.elapsed += dt;

  // Aim the nose at the mouse.
  const wx = state.mouse.x + state.camera.x - innerWidth / 2;
  const wy = state.mouse.y + state.camera.y - innerHeight / 2;
  ship.angle = Math.atan2(wy - ship.y, wx - ship.x);

  if (!ship.docked) updateShip(ship, state.keys, dt);

  // Asteroids drift and spin.
  for (const a of world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.rotSpeed * dt;
    if (a.x < 40 || a.x > WORLD_SIZE - 40) a.vx *= -1;
    if (a.y < 40 || a.y > WORLD_SIZE - 40) a.vy *= -1;
  }

  // Mining laser: hold SPACE or mouse on the nearest rock in range.
  state.laser = null;
  const mining = (state.keys.mine || state.mouse.down) && !ship.docked;
  if (mining && ship.fuel > 0) {
    const target = nearestAsteroid(300);
    if (target) {
      state.laser = { x: target.x, y: target.y };
      sound.laserTick(dt);
      ship.fuel = Math.max(0, ship.fuel - 2 * dt);
      const room = ship.maxCargo - cargoUsed(ship);
      if (room <= 0) {
        if (!state._fullWarned) {
          state._fullWarned = true;
          log('Cargo full — haul it back to Harbor-9!');
        }
      } else {
        state._fullWarned = false;
        const mined = Math.min(ship.drillRate * dt, target.amount, room);
        target.amount -= mined;
        ship.cargo[target.ore] += mined;
        spawnParticles(target.x, target.y, ORES[target.ore].color, 2, 90);
        if (target.amount <= 0) {
          target.spent = true;
          spawnParticles(target.x, target.y, ORES[target.ore].color, 18, 160);
          sound.pickup();
          log(`Rock mined out — ${ORES[target.ore].name} secured.`);
        }
      }
    }
  }

  // Collisions: rocks hurt.
  if (!ship.docked && ship.invuln <= 0) {
    for (const a of world.asteroids) {
      const d = dist(ship.x, ship.y, a.x, a.y);
      if (d < a.r + 14) {
        const speed = Math.hypot(ship.vx, ship.vy);
        const dmg = Math.max(4, Math.round(speed * 0.09));
        ship.hull -= dmg;
        ship.invuln = 0.7;
        // Bounce off the rock.
        const nx = (ship.x - a.x) / (d || 1);
        const ny = (ship.y - a.y) / (d || 1);
        ship.vx = nx * 180 + a.vx;
        ship.vy = ny * 180 + a.vy;
        ship.x = a.x + nx * (a.r + 16);
        ship.y = a.y + ny * (a.r + 16);
        spawnParticles(ship.x, ship.y, '#ff6b6b', 10, 140);
        sound.damage();
        log(`Hull hit! -${dmg} hull. Watch the rocks.`);
        if (ship.hull <= 0) {
          ship.hull = 0;
          spawnParticles(ship.x, ship.y, '#ff9f1c', 40, 260);
          state.screen = 'over';
          log('Ship lost. Harbor-9 sends a rescue tug.');
        }
        break;
      }
    }
  }

  // Fuel pods drift in the belt: fly through one to top up.
  // (Pods are spawned in the belt below; pickup radius 26.)
  for (let i = state.pods.length - 1; i >= 0; i--) {
    const p = state.pods[i];
    p.bob += dt * 2;
    if (dist(ship.x, ship.y, p.x, p.y) < 30) {
      ship.fuel = Math.min(ship.maxFuel, ship.fuel + 35);
      state.pods.splice(i, 1);
      sound.pickup();
      log('Fuel pod collected — +35 fuel.');
    }
  }

  // Discoveries: planets, sites and the station itself.
  const places = [...world.planets, ...world.sites];
  for (const p of places) {
    if (!state.found.has(p.name) && dist(ship.x, ship.y, p.x, p.y) < p.r + 130) {
      state.found.add(p.name);
      ship.credits += p.bonus;
      ship.earned += p.bonus;
      sound.discovery();
      log(`Discovered ${p.name} — ${p.blurb}. Bonus +${p.bonus} CR.`);
      checkWin();
    }
  }

  // Objective line follows progress.
  if (ship.docked) state.objective = 'Docked at Harbor-9 — sell ore, refuel, repair, upgrade.';
  else if (ship.earned >= 600) state.objective = 'Charter complete — keep mining or start a new charter.';
  else if (cargoUsed(ship) > 0) state.objective = 'Hold has ore — dock at Harbor-9 (E) to sell it.';
  else if (state.found.size >= 3) state.objective = `Good surveying — ${state.found.size} discoveries. Mine ore to earn the charter.`;
  else state.objective = 'Mine ore in the belt, sell it at Harbor-9, earn 600 CR.';

  // Particles.
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.life -= dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }

  // Camera eases after the ship.
  const k = 1 - Math.exp(-5 * dt);
  state.camera.x += (ship.x - state.camera.x) * k;
  state.camera.y += (ship.y - state.camera.y) * k;
  state.camera.x = clamp(state.camera.x, innerWidth / 2 - 200, WORLD_SIZE - innerWidth / 2 + 200);
  state.camera.y = clamp(state.camera.y, innerHeight / 2 - 200, WORLD_SIZE - innerHeight / 2 + 200);
}

// Fuel pods scattered through the belt.
state.pods = [];
{
  const rng = (() => { let s = seed * 31 + 5; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; })();
  for (let i = 0; i < 8; i++) {
    state.pods.push({
      x: 300 + rng() * 3600, y: 300 + rng() * 3600,
      bob: rng() * Math.PI * 2,
    });
  }
}

// ---------- screenshot presets ----------
// ?shot=start shows the title; ?shot=play a mid-belt run; ?shot=station the
// docked shop; ?shot=end the game-over screen. All are real renders of the game.
function applyShot() {
  if (!shot) return;
  if (shot === 'start') {
    state.screen = 'title';
    return;
  }
  startGame();
  if (shot === 'play') {
    ship.x = 2100; ship.y = 1900;
    ship.cargo = { ferrite: 18, aurum: 7, crystal: 2 };
    ship.credits = 84;
    ship.earned = 210;
    ship.fuel = 62;
    ship.hull = 81;
    state.elapsed = 163;
    state.camera.x = ship.x;
    state.camera.y = ship.y;
    state.found.add('Verdant');
    state.found.add('Comet Tail');
    log('Discovered Verdant — a green world with storm bands. Bonus +20 CR.');
    log('Discovered Comet Tail — a comet shedding bright ice. Bonus +15 CR.');
    log('Sold the haul for 96 CR. Balance 84 CR.');
    log('Rock mined out — Aurum secured.');
    // Hold the laser down so the beam shows in the render.
    state.keys.mine = true;
    // Pre-mine a nearby rock so the laser has a target in frame.
    const rock = nearestAsteroid(400);
    if (rock) rock.amount = rock.max * 0.4;
  } else if (shot === 'station') {
    ship.credits = 214;
    ship.earned = 320;
    ship.cargo = { ferrite: 24, aurum: 9, crystal: 3 };
    ship.fuel = 44;
    ship.hull = 63;
    ship.owned.add('drill2');
    ship.drillRate = 11;
    state.elapsed = 195;
    state.found.add('Verdant');
    state.found.add('Rustfall');
    state.found.add('Derelict Freighter');
    state.camera.x = world.station.x;
    state.camera.y = world.station.y;
    log('Discovered Verdant — a green world with storm bands. Bonus +20 CR.');
    log('Discovered Derelict Freighter — a silent freighter. Bonus +30 CR.');
    log('Docked at Harbor-9. Sell, refuel, repair, upgrade.');
    ship.docked = true;
  } else if (shot === 'end') {
    ship.credits = 96;
    ship.earned = 240;
    ship.hauled = 88;
    ship.hull = 0;
    state.elapsed = 342;
    state.found.add('Verdant');
    state.found.add('Glacier');
    state.camera.x = ship.x;
    state.camera.y = ship.y;
    state.screen = 'over';
    log('Hull hit! -18 hull. Watch the rocks.');
    log('Ship lost. Harbor-9 sends a rescue tug.');
  }
}

// Draw fuel pods (they live outside the world module).
const _drawWorld = drawWorld;
function drawFrame() {
  _drawWorld(ctx, state, { w: innerWidth, h: innerHeight });
  // Fuel pods: green canisters bobbing in the belt.
  const camX = state.camera.x - innerWidth / 2;
  const camY = state.camera.y - innerHeight / 2;
  for (const p of state.pods) {
    const x = p.x - camX;
    const y = p.y - camY + Math.sin(p.bob) * 4;
    if (x < -20 || x > innerWidth + 20 || y < -20 || y > innerHeight + 20) continue;
    ctx.fillStyle = '#7dff9e';
    ctx.fillRect(x - 7, y - 10, 14, 20);
    ctx.fillStyle = '#1d5c36';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('F', x, y + 4);
    ctx.textAlign = 'left';
  }
  drawHUD(ctx, state, { w: innerWidth, h: innerHeight });
}

// ---------- main loop ----------

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;
  update(dt);
  drawFrame();
  requestAnimationFrame(frame);
}

log('Harbor-9 charter accepted. Good hunting, miner.');
applyShot();
requestAnimationFrame(frame);
