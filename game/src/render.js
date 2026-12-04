// All canvas drawing: space, ship, rocks, HUD, shop, log and screens.
import { ORES } from './world.js';
import { cargoUsed, cargoValue, UPGRADES } from './ship.js';

export function drawWorld(ctx, state, view) {
  const { world, ship, camera, particles, time } = state;
  const { w, h } = view;

  // Deep space.
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#070b1a');
  bg.addColorStop(1, '#04050c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const camX = camera.x - w / 2;
  const camY = camera.y - h / 2;
  const sx = (x) => x - camX;
  const sy = (y) => y - camY;

  // Stars with a slow twinkle.
  for (const s of world.stars) {
    const x = sx(s.x), y = sy(s.y);
    if (x < -4 || x > w + 4 || y < -4 || y > h + 4) continue;
    const a = 0.35 + 0.4 * Math.abs(Math.sin(time * 0.7 + s.tw));
    ctx.globalAlpha = a;
    ctx.fillStyle = '#dfe8ff';
    ctx.beginPath();
    ctx.arc(x, y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // World edge.
  ctx.strokeStyle = 'rgba(120,160,255,0.25)';
  ctx.lineWidth = 3;
  ctx.strokeRect(sx(0), sy(0), 4200, 4200);

  for (const p of world.planets) drawPlanet(ctx, sx(p.x), sy(p.y), p, time);
  drawStation(ctx, sx(world.station.x), sy(world.station.y), world.station, time);
  for (const s of world.sites) drawSite(ctx, sx(s.x), sy(s.y), s, time, state.found.has(s.name));
  for (const a of world.asteroids) drawAsteroid(ctx, sx(a.x), sy(a.y), a);

  drawParticles(ctx, particles, sx, sy);
  if (state.laser) drawLaser(ctx, sx, sy, state);
  drawShip(ctx, sx(ship.x), sy(ship.y), ship, time);

  // Docking ring hint.
  const dStation = Math.hypot(ship.x - world.station.x, ship.y - world.station.y);
  if (dStation < 320 && !ship.docked) {
    ctx.strokeStyle = 'rgba(255,209,102,0.5)';
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx(world.station.x), sy(world.station.y), 150, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawPlanet(ctx, x, y, p, time) {
  const g = ctx.createRadialGradient(x - p.r * 0.35, y - p.r * 0.4, p.r * 0.1, x, y, p.r);
  g.addColorStop(0, p.color);
  g.addColorStop(1, p.dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, p.r, 0, Math.PI * 2);
  ctx.fill();
  // Bands and a slow cloud swirl.
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 7;
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.arc(x, y + i * p.r * 0.4, p.r * 0.82, Math.PI * 1.15 + time * 0.02 * i, Math.PI * 1.85 + time * 0.02 * i);
    ctx.stroke();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(p.name.toUpperCase(), x, y - p.r - 12);
}

function drawStation(ctx, x, y, st, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(time * 0.12);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 30, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 30, Math.sin(a) * 30);
    ctx.lineTo(Math.cos(a) * 52, Math.sin(a) * 52);
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 15px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('HARBOR-9', x, y - 66);
  ctx.fillStyle = 'rgba(255,209,102,0.8)';
  ctx.font = '12px monospace';
  ctx.fillText('sell · refuel · repair · upgrade', x, y + 78);
}

function drawSite(ctx, x, y, s, time, found) {
  const pulse = 0.5 + 0.3 * Math.sin(time * 2 + x);
  ctx.globalAlpha = pulse;
  ctx.strokeStyle = s.color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, s.r * 0.45, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x, y, s.r * 0.7, time * 0.3, time * 0.3 + Math.PI * 1.2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = s.color;
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText((found ? '✓ ' : '? ') + s.name.toUpperCase(), x, y - s.r - 10);
}

function drawAsteroid(ctx, x, y, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a.rot);
  ctx.beginPath();
  const n = a.verts.length;
  for (let i = 0; i <= n; i++) {
    const ang = (i % n / n) * Math.PI * 2;
    const rr = a.r * a.verts[i % n];
    if (i === 0) ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
    else ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = a.spent ? '#3a3f4a' : '#4a4f5e';
  ctx.fill();
  ctx.strokeStyle = a.spent ? '#555b6b' : ORES[a.ore].glow;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (!a.spent) {
    // Ore veins glint on the rock.
    ctx.fillStyle = ORES[a.ore].color;
    for (let i = 0; i < 3; i++) {
      const ang = (i / 3) * Math.PI * 2 + a.rot;
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * a.r * 0.45, Math.sin(ang) * a.r * 0.45, Math.max(2.5, a.r * 0.09), 0, Math.PI * 2);
      ctx.fill();
    }
    // Remaining ore bar.
    const frac = a.amount / a.max;
    ctx.rotate(-a.rot);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(-18, -a.r - 12, 36, 5);
    ctx.fillStyle = ORES[a.ore].color;
    ctx.fillRect(-18, -a.r - 12, 36 * frac, 5);
  }
  ctx.restore();
}

function drawParticles(ctx, particles, sx, sy) {
  for (const p of particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(sx(p.x), sy(p.y), p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawLaser(ctx, sx, sy, state) {
  const { ship, laser } = state;
  ctx.strokeStyle = 'rgba(255,240,150,0.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(sx(ship.x), sy(ship.y));
  ctx.lineTo(sx(laser.x), sy(laser.y));
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,120,60,0.55)';
  ctx.lineWidth = 7;
  ctx.globalAlpha = 0.4;
  ctx.beginPath();
  ctx.moveTo(sx(ship.x), sy(ship.y));
  ctx.lineTo(sx(laser.x), sy(laser.y));
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawShip(ctx, x, y, ship, time) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.angle);
  if (ship.invuln > 0 && Math.floor(time * 12) % 2 === 0) ctx.globalAlpha = 0.4;
  // Thruster flame.
  if (ship.thrusting) {
    const fl = 14 + Math.random() * 10;
    ctx.fillStyle = '#ff9f1c';
    ctx.beginPath();
    ctx.moveTo(-12, -5);
    ctx.lineTo(-12 - fl, 0);
    ctx.lineTo(-12, 5);
    ctx.closePath();
    ctx.fill();
  }
  // Hull: a chunky mining tug with a drill nose.
  ctx.fillStyle = '#e8edf5';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -11);
  ctx.lineTo(-6, -4);
  ctx.lineTo(-14, -4);
  ctx.lineTo(-14, 4);
  ctx.lineTo(-6, 4);
  ctx.lineTo(-10, 11);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ff6b35';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ff6b35';
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(11, -4);
  ctx.lineTo(11, 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1b2a4a';
  ctx.beginPath();
  ctx.arc(4, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---------- HUD ----------

export function drawHUD(ctx, state, view) {
  const { ship, w, h } = { ship: state.ship, w: view.w, h: view.h };
  const ores = ORES;

  // Top bar.
  ctx.fillStyle = 'rgba(4,8,18,0.72)';
  ctx.fillRect(0, 0, w, 58);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 17px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(`◈ ${ship.credits} CR`, 14, 24);
  ctx.fillStyle = '#dfe8ff';
  ctx.font = '13px monospace';
  ctx.fillText(`Earned ${ship.earned} / 600 CR charter`, 14, 45);
  ctx.fillText(`Ferrite ${Math.floor(ship.cargo.ferrite)} · Aurum ${Math.floor(ship.cargo.aurum)} · Crystal ${Math.floor(ship.cargo.crystal)}`, 250, 24);
  ctx.fillText(`Cargo value ${Math.floor(cargoValue(ship, ores))} CR`, 250, 45);

  bar(ctx, 560, 14, 150, 12, ship.fuel / ship.maxFuel, '#6fe3ff', 'FUEL', `${Math.ceil(ship.fuel)}/${ship.maxFuel}`);
  bar(ctx, 560, 34, 150, 12, ship.hull / ship.maxHull, '#ff6b6b', 'HULL', `${Math.ceil(ship.hull)}/${ship.maxHull}`);
  bar(ctx, 730, 14, 150, 12, cargoUsed(ship) / ship.maxCargo, '#f2c14e', 'CARGO', `${Math.floor(cargoUsed(ship))}/${ship.maxCargo}`);
  ctx.fillStyle = '#dfe8ff';
  ctx.font = '13px monospace';
  ctx.fillText(`Drill Mk ${ship.drillRate >= 17 ? 'III' : ship.drillRate >= 11 ? 'II' : 'I'}`, 730, 45);
  ctx.fillText(`T+${fmtTime(state.elapsed)}`, 900, 24);
  ctx.fillStyle = '#8fa3c8';
  ctx.fillText('M mute · P pause', 900, 45);

  // Objective line.
  ctx.fillStyle = 'rgba(255,209,102,0.9)';
  ctx.font = '13px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(state.objective, 14, 78);

  // Captain's log.
  const logY = h - 24 - state.log.length * 18;
  ctx.fillStyle = 'rgba(4,8,18,0.66)';
  ctx.fillRect(10, logY - 22, 430, state.log.length * 18 + 30);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 12px monospace';
  ctx.fillText("CAPTAIN'S LOG", 18, logY - 6);
  ctx.font = '12px monospace';
  state.log.slice(-6).forEach((line, i) => {
    ctx.fillStyle = i === state.log.length - 1 ? '#ffffff' : '#aebad4';
    ctx.fillText(line, 18, logY + 12 + i * 18);
  });

  drawMinimap(ctx, state, view);

  // Dock prompt.
  const dStation = Math.hypot(ship.x - state.world.station.x, ship.y - state.world.station.y);
  if (dStation < 320 && !ship.docked && state.screen === 'playing') {
    ctx.fillStyle = 'rgba(4,8,18,0.8)';
    ctx.fillRect(w / 2 - 190, h - 84, 380, 34);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 15px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Press E to dock at Harbor-9', w / 2, h - 62);
    ctx.textAlign = 'left';
  }

  if (ship.docked) drawShop(ctx, state, view);
  if (state.screen === 'title') drawTitle(ctx, view);
  if (state.screen === 'over') drawEnd(ctx, view, state, false);
  if (state.screen === 'win') drawEnd(ctx, view, state, true);
  if (state.screen === 'paused') {
    ctx.fillStyle = 'rgba(2,4,10,0.6)';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 34px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', w / 2, h / 2);
    ctx.font = '15px monospace';
    ctx.fillText('Press P to resume', w / 2, h / 2 + 34);
    ctx.textAlign = 'left';
  }

  // Crosshair at the mouse.
  if (state.screen === 'playing' && !ship.docked) {
    const m = state.mouse;
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(m.x, m.y, 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(m.x - 13, m.y);
    ctx.lineTo(m.x - 5, m.y);
    ctx.moveTo(m.x + 5, m.y);
    ctx.lineTo(m.x + 13, m.y);
    ctx.moveTo(m.x, m.y - 13);
    ctx.lineTo(m.x, m.y - 5);
    ctx.moveTo(m.x, m.y + 5);
    ctx.lineTo(m.x, m.y + 13);
    ctx.stroke();
  }
}

function bar(ctx, x, y, w, h, frac, color, name, value) {
  ctx.fillStyle = '#8fa3c8';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(name, x - 8, y + 10);
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.fillStyle = frac >= 0.5 ? '#06101f' : '#ffffff';
  ctx.fillText(value, x + w / 2, y + 10);
  ctx.textAlign = 'left';
}

function fmtTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function drawMinimap(ctx, state, view) {
  const size = 150;
  const x0 = view.w - size - 14;
  const y0 = view.h - size - 14;
  const scale = size / 4200;
  ctx.fillStyle = 'rgba(4,8,18,0.7)';
  ctx.fillRect(x0 - 6, y0 - 6, size + 12, size + 12);
  ctx.strokeStyle = 'rgba(120,160,255,0.4)';
  ctx.strokeRect(x0 - 6, y0 - 6, size + 12, size + 12);
  for (const p of state.world.planets) {
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(x0 + p.x * scale, y0 + p.y * scale, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(x0 + state.world.station.x * scale, y0 + state.world.station.y * scale, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const s of state.world.sites) {
    ctx.fillStyle = s.color;
    ctx.fillRect(x0 + s.x * scale - 2, y0 + s.y * scale - 2, 4, 4);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  for (const a of state.world.asteroids) {
    if (a.spent) continue;
    ctx.fillRect(x0 + a.x * scale - 1, y0 + a.y * scale - 1, 2, 2);
  }
  // Ship.
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x0 + state.ship.x * scale, y0 + state.ship.y * scale, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x0 + state.ship.x * scale, y0 + state.ship.y * scale, 7, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#8fa3c8';
  ctx.font = '11px monospace';
  ctx.fillText('SECTOR MAP', x0, y0 - 10);
}

function drawShop(ctx, state, view) {
  const { ship } = state;
  const w = 560, h = 420;
  const x0 = (view.w - w) / 2;
  const y0 = (view.h - h) / 2;
  ctx.fillStyle = 'rgba(6,10,22,0.95)';
  ctx.fillRect(x0, y0, w, h);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.strokeRect(x0, y0, w, h);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 20px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('HARBOR-9  ·  DOCKED', x0 + 22, y0 + 36);
  ctx.fillStyle = '#dfe8ff';
  ctx.font = '14px monospace';
  ctx.fillText(`Credits: ${ship.credits} CR      Cargo value: ${Math.floor(cargoValue(ship, ORES))} CR`, x0 + 22, y0 + 62);

  const rows = [
    { key: 'S', label: 'Sell all ore', cost: `+${Math.floor(cargoValue(ship, ORES))} CR`, action: 'sell' },
    { key: 'F', label: 'Refuel to full', cost: '10 CR', action: 'fuel' },
    { key: 'R', label: 'Repair hull to full', cost: '15 CR', action: 'repair' },
  ];
  let y = y0 + 96;
  for (const r of rows) {
    ctx.fillStyle = '#e8edf5';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`[${r.key}]  ${r.label}`, x0 + 22, y);
    ctx.fillStyle = '#8fa3c8';
    ctx.fillText(r.cost, x0 + 380, y);
    y += 30;
  }
  y += 8;
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('UPGRADES', x0 + 22, y);
  y += 26;
  state.shopRows = [];
  for (const up of UPGRADES) {
    const owned = ship.owned.has(up.id);
    const locked = up.needs && !ship.owned.has(up.needs);
    const afford = ship.credits >= up.cost;
    ctx.fillStyle = owned ? '#5da271' : locked ? '#5a6376' : afford ? '#e8edf5' : '#8a5a5a';
    ctx.font = 'bold 14px monospace';
    const tag = owned ? 'OWNED' : locked ? 'NEEDS ' + (up.needs === 'drill2' ? 'DRILL MK II' : up.needs) : `${up.cost} CR`;
    ctx.fillText(`[${up.key}]  ${up.name} — ${up.desc}`, x0 + 22, y);
    ctx.fillStyle = owned ? '#5da271' : '#8fa3c8';
    ctx.fillText(tag, x0 + 430, y);
    state.shopRows.push({ y: y - 14, h: 22, up });
    y += 26;
  }
  ctx.fillStyle = '#8fa3c8';
  ctx.font = '13px monospace';
  ctx.fillText('Click a row or press its key.  Press E to undock and fly.', x0 + 22, y0 + h - 18);
}

function drawTitle(ctx, view) {
  ctx.fillStyle = 'rgba(2,4,10,0.72)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 52px monospace';
  ctx.fillText('ASTEROID MINER', view.w / 2, view.h / 2 - 130);
  ctx.fillStyle = '#6fe3ff';
  ctx.font = 'bold 20px monospace';
  ctx.fillText('—  HARBOR-9 CHARTER  —', view.w / 2, view.h / 2 - 96);
  ctx.fillStyle = '#dfe8ff';
  ctx.font = '16px monospace';
  const lines = [
    'Pilot a mining tug through the belt. Blast ore out of the rocks,',
    'haul it back to Harbor-9, and spend the credits on a better drill.',
    'Mind your fuel, mind your hull — the rocks do not forgive.',
    '',
    'WASD / arrows — thrust      Mouse or SPACE — mining laser',
    'E — dock at the station      1–6 — buy upgrades while docked',
    'Fly past planets and strange sites to log discoveries.',
    '',
    'Charter goal: earn 600 CR. First discovery bonus: fly close.',
  ];
  lines.forEach((l, i) => ctx.fillText(l, view.w / 2, view.h / 2 - 58 + i * 24));
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('Press ENTER or click to launch', view.w / 2, view.h / 2 + 176);
  ctx.textAlign = 'left';
}

function drawEnd(ctx, view, state, won) {
  ctx.fillStyle = 'rgba(2,4,10,0.78)';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#7dff9e' : '#ff6b6b';
  ctx.font = 'bold 44px monospace';
  ctx.fillText(won ? 'CHARTER COMPLETE' : 'SHIP LOST', view.w / 2, view.h / 2 - 90);
  ctx.fillStyle = '#dfe8ff';
  ctx.font = '16px monospace';
  const s = state.ship;
  const lines = won
    ? [
        `You earned ${s.earned} CR and Harbor-9 renews your charter.`,
        `Discoveries logged: ${state.found.size} of ${state.world.planets.length + state.world.sites.length}.`,
        `Ore hauled: ${s.hauled} units in ${fmtTime(state.elapsed)}.`,
      ]
    : [
        'Your hull gave out among the rocks. Harbor-9 sends a rescue tug.',
        `You earned ${s.earned} CR and logged ${state.found.size} discoveries.`,
        `Ore hauled: ${s.hauled} units in ${fmtTime(state.elapsed)}.`,
      ];
  lines.forEach((l, i) => ctx.fillText(l, view.w / 2, view.h / 2 - 44 + i * 26));
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 18px monospace';
  ctx.fillText('Press ENTER to fly again', view.w / 2, view.h / 2 + 66);
  ctx.textAlign = 'left';
}
