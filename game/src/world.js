// World generation: the starfield, planets, station, discovery sites and the asteroid belt.
import { mulberry32, range, pick } from './rng.js';

export const WORLD_SIZE = 4200;

export const ORES = {
  ferrite: { name: 'Ferrite', color: '#b8b0a4', value: 2, glow: '#8a8378' },
  aurum: { name: 'Aurum', color: '#f2c14e', value: 6, glow: '#a67c1a' },
  crystal: { name: 'Cryo Crystal', color: '#6fe3ff', value: 15, glow: '#1e7fa8' },
};

export function generateWorld(seed) {
  const rng = mulberry32(seed);

  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({ x: rng() * WORLD_SIZE, y: rng() * WORLD_SIZE, r: range(rng, 0.6, 2.2), tw: range(rng, 0, Math.PI * 2) });
  }

  const planets = [
    { name: 'Verdant', kind: 'planet', x: 3500, y: 700, r: 170, color: '#3fae6a', dark: '#1d5c36', blurb: 'a green world with storm bands', bonus: 20 },
    { name: 'Rustfall', kind: 'planet', x: 800, y: 3100, r: 140, color: '#c96a3b', dark: '#6e3418', blurb: 'a rust-red desert world', bonus: 15 },
    { name: 'Glacier', kind: 'planet', x: 3300, y: 3400, r: 120, color: '#9fd8ef', dark: '#4d7d99', blurb: 'an ice world with cracked seas', bonus: 25 },
  ];

  const station = { name: 'Harbor-9', kind: 'station', x: 620, y: 620, r: 90, color: '#ffd166', blurb: 'home station — sell ore, refuel, repair, upgrade' };

  const sites = [
    { name: 'Derelict Freighter', kind: 'site', x: 3150, y: 1750, r: 70, color: '#c9ced6', blurb: 'a silent freighter, holds pried open', bonus: 30 },
    { name: 'The Anomaly', kind: 'site', x: 1500, y: 3600, r: 60, color: '#c77dff', blurb: 'a humming violet rift that should not be there', bonus: 40 },
    { name: 'Comet Tail', kind: 'site', x: 2100, y: 500, r: 80, color: '#aef1ff', blurb: 'a comet shedding bright ice', bonus: 15 },
  ];

  const asteroids = [];
  const keepOut = [...planets, station, ...sites].map((p) => ({ x: p.x, y: p.y, r: p.r + 220 }));
  keepOut.push({ x: 620, y: 620, r: 420 });
  let guard = 0;
  while (asteroids.length < 95 && guard < 4000) {
    guard++;
    const x = range(rng, 150, WORLD_SIZE - 150);
    const y = range(rng, 150, WORLD_SIZE - 150);
    if (keepOut.some((k) => Math.hypot(x - k.x, y - k.y) < k.r)) continue;
    const roll = rng();
    const ore = roll < 0.55 ? 'ferrite' : roll < 0.85 ? 'aurum' : 'crystal';
    const r = range(rng, 14, 44);
    const verts = [];
    const n = 9;
    for (let i = 0; i < n; i++) verts.push(range(rng, 0.72, 1.18));
    asteroids.push({
      x, y, r, ore,
      amount: Math.round(range(rng, 22, 64)),
      max: 0,
      verts,
      rot: range(rng, 0, Math.PI * 2),
      rotSpeed: range(rng, -0.25, 0.25),
      vx: range(rng, -4, 4),
      vy: range(rng, -4, 4),
      spent: false,
    });
  }
  for (const a of asteroids) a.max = a.amount;

  return { seed, stars, planets, station, sites, asteroids };
}

export function oreColor(ore) {
  return ORES[ore].color;
}
