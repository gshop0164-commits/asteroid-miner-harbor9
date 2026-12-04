// The mining ship: thrust physics, fuel, hull, cargo and upgrades.
import { clamp } from './rng.js';

export const UPGRADES = [
  { key: '1', id: 'drill2', name: 'Drill Mk II', cost: 60, desc: '+60% mining rate', once: true },
  { key: '2', id: 'drill3', name: 'Drill Mk III', cost: 150, desc: '+140% mining rate', once: true, needs: 'drill2' },
  { key: '3', id: 'cargo', name: 'Cargo Rack', cost: 50, desc: '+40 cargo space', once: true },
  { key: '4', id: 'tank', name: 'Fuel Tank', cost: 70, desc: '+50 max fuel', once: true },
  { key: '5', id: 'plating', name: 'Hull Plating', cost: 60, desc: '+50 max hull', once: true },
  { key: '6', id: 'engine', name: 'Ion Engine', cost: 80, desc: '+35% thrust', once: true },
];

export function createShip(x, y) {
  return {
    x, y, vx: 0, vy: 0, angle: -Math.PI / 2,
    fuel: 100, maxFuel: 100,
    hull: 100, maxHull: 100,
    cargo: { ferrite: 0, aurum: 0, crystal: 0 },
    maxCargo: 60,
    drill: 1, drillRate: 7,
    engine: 1,
    credits: 0, earned: 0, hauled: 0,
    docked: false,
    owned: new Set(),
    invuln: 0,
    thrusting: false,
  };
}

export function cargoUsed(ship) {
  return ship.cargo.ferrite + ship.cargo.aurum + ship.cargo.crystal;
}

export function cargoValue(ship, ores) {
  return ship.cargo.ferrite * ores.ferrite.value
    + ship.cargo.aurum * ores.aurum.value
    + ship.cargo.crystal * ores.crystal.value;
}

export function applyUpgrade(ship, up) {
  if (ship.owned.has(up.id)) return false;
  if (up.needs && !ship.owned.has(up.needs)) return false;
  if (ship.credits < up.cost) return false;
  ship.credits -= up.cost;
  ship.owned.add(up.id);
  if (up.id === 'drill2') ship.drillRate = 11;
  if (up.id === 'drill3') ship.drillRate = 17;
  if (up.id === 'cargo') ship.maxCargo += 40;
  if (up.id === 'tank') { ship.maxFuel += 50; ship.fuel = ship.maxFuel; }
  if (up.id === 'plating') { ship.maxHull += 50; ship.hull = ship.maxHull; }
  if (up.id === 'engine') ship.engine = 1.35;
  return true;
}

// Thrust toward the held keys; the ship drifts, so every burn is a decision.
export function updateShip(ship, keys, dt) {
  let ax = 0, ay = 0;
  if (keys.up) ay -= 1;
  if (keys.down) ay += 1;
  if (keys.left) ax -= 1;
  if (keys.right) ax += 1;
  ship.thrusting = false;
  if ((ax !== 0 || ay !== 0) && ship.fuel > 0) {
    const len = Math.hypot(ax, ay);
    const thrust = 300 * ship.engine;
    ship.vx += (ax / len) * thrust * dt;
    ship.vy += (ay / len) * thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - 5.5 * dt);
    ship.thrusting = true;
  }
  // Gentle drag keeps drift readable without killing momentum.
  const drag = Math.exp(-0.35 * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  const maxSpeed = 340 * ship.engine;
  if (speed > maxSpeed) {
    ship.vx = (ship.vx / speed) * maxSpeed;
    ship.vy = (ship.vy / speed) * maxSpeed;
  }
  ship.x = clamp(ship.x + ship.vx * dt, 60, 4140);
  ship.y = clamp(ship.y + ship.vy * dt, 60, 4140);
  if (ship.invuln > 0) ship.invuln -= dt;
}
