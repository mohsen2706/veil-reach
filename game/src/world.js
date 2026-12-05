// Veil Reach — the world: scanning, surveying, refuelling, and the rocks.
// This module knows what a scan finds, what a survey brings home, and
// what happens when the Kestrel meets an asteroid. Rendering is elsewhere.
import { ASTEROID_BELT, BODIES, FUEL, GOAL, MINIMAP, SCAN, TIME, WORLD } from './config.js';
import { addLog, advanceClock, announce, checkEnd, nearbyBody } from './state.js';

// Deterministic decoration: the same stars and rocks every run.
function mulberry32(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildWorld(state) {
  const rand = mulberry32(20261204);
  state.stars = [];
  for (let i = 0; i < 420; i++) {
    state.stars.push({
      x: rand() * WORLD.width,
      y: rand() * WORLD.height,
      r: 0.5 + rand() * 1.6,
      tw: rand() * Math.PI * 2,
      depth: 0.3 + rand() * 0.7,
    });
  }
  state.nebulae = [];
  const nebColors = ['#1d2b5e', '#3a1d5e', '#0f3d4d', '#4d1d33', '#1d4d2e'];
  for (let i = 0; i < 9; i++) {
    state.nebulae.push({
      x: rand() * WORLD.width,
      y: rand() * WORLD.height,
      r: 220 + rand() * 320,
      color: nebColors[i % nebColors.length],
    });
  }
  state.asteroids = [];
  for (let i = 0; i < ASTEROID_BELT.count; i++) {
    const t = rand();
    const across = (rand() - 0.5) * 2 * ASTEROID_BELT.spread;
    const x = ASTEROID_BELT.x0 + (ASTEROID_BELT.x1 - ASTEROID_BELT.x0) * t - across * 0.35;
    const y = ASTEROID_BELT.y0 + (ASTEROID_BELT.y1 - ASTEROID_BELT.y0) * t + across;
    state.asteroids.push({
      x, y,
      r: ASTEROID_BELT.minRadius + rand() * (ASTEROID_BELT.maxRadius - ASTEROID_BELT.minRadius),
      vx: (rand() - 0.5) * 14,
      vy: (rand() - 0.5) * 14,
      rot: rand() * Math.PI * 2,
      spin: (rand() - 0.5) * 0.4,
      seed: rand() * 100,
    });
  }
}

export function stepAsteroids(state, dt) {
  for (const a of state.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.spin * dt;
    if (a.x < 20 || a.x > WORLD.width - 20) a.vx *= -1;
    if (a.y < 20 || a.y > WORLD.height - 20) a.vy *= -1;
  }
  // Collision with the ship: a glancing blow costs hull and knocks her off course.
  const ship = state.ship;
  for (const a of state.asteroids) {
    const d = Math.hypot(a.x - ship.x, a.y - ship.y);
    if (d < a.r + 12) {
      const now = state.timeMs;
      if (!state._lastHitMs || now - state._lastHitMs > 1200) {
        state._lastHitMs = now;
        state.hull = Math.max(0, state.hull - 8);
        state.stats.collisions += 1;
        const nx = (ship.x - a.x) / (d || 1);
        const ny = (ship.y - a.y) / (d || 1);
        ship.vx = nx * 220;
        ship.vy = ny * 220;
        ship.x = a.x + nx * (a.r + 14);
        ship.y = a.y + ny * (a.r + 14);
        addLog(state, 'Asteroid strike! Hull down to ' + state.hull + '%.');
        announce(state, 'HULL HIT — ' + state.hull + '%', now, 1600);
      }
    }
  }
}

// A scan answers: every unrevealed body inside range gives up its secret,
// and the log records what the sweep found.
export function doScan(state) {
  if (state.phase !== 'playing') return;
  if (state.fuel < FUEL.scanCost) {
    addLog(state, 'Scan failed — not enough fuel to run the array.');
    return;
  }
  state.fuel -= FUEL.scanCost;
  advanceClock(state, TIME.scanSolCost);
  state.stats.scans += 1;
  state.scan = { x: state.ship.x, y: state.ship.y, startedMs: state.timeMs };
  let found = 0;
  for (const body of BODIES) {
    const d = Math.hypot(body.x - state.ship.x, body.y - state.ship.y);
    if (d <= SCAN.range && !state.revealed.has(body.id)) {
      state.revealed.add(body.id);
      found += 1;
      addLog(state, `Scan: ${body.name} — ${body.hidden}`);
    }
  }
  if (found === 0) addLog(state, 'Scan sweep complete — nothing new inside range.');
  else announce(state, `SCAN: ${found} NEW CONTACT${found > 1 ? 'S' : ''}`, state.timeMs);
}

// Survey a body up close: chart it, take its yield, and write it in the log.
export function doSurvey(state) {
  if (state.phase !== 'playing') return;
  const body = nearbyBody(state, 110);
  if (!body) {
    addLog(state, 'Nothing in survey range — close with a planet, station or wreck first.');
    return;
  }
  if (body.id === 'haven') {
    doRefuel(state);
    return;
  }
  if (state.surveyed.has(body.id)) {
    addLog(state, `${body.name} is already charted — its yield is spent.`);
    return;
  }
  if (state.fuel < FUEL.surveyCost) {
    addLog(state, 'Survey failed — not enough fuel to run the sampling rig.');
    return;
  }
  state.fuel -= FUEL.surveyCost;
  advanceClock(state, TIME.surveySolCost);
  state.stats.surveys += 1;
  state.surveyed.add(body.id);
  state.revealed.add(body.id);
  const gains = [];
  for (const [key, amount] of Object.entries(body.yield)) {
    state.cargo[key] = (state.cargo[key] ?? 0) + amount;
    gains.push(`+${amount} ${key === 'exotic' ? 'exotic matter' : key}`);
  }
  state.flashes.push({ x: body.x, y: body.y, startedMs: state.timeMs, age: 0, color: body.color });
  addLog(state, `Surveyed ${body.name} — ${gains.join(', ')}. ${body.blurb}`);
  announce(state, `CHARTED: ${body.name.toUpperCase()}`, state.timeMs);
  checkEnd(state);
}

// Haven Station: top up the tanks and patch the hull, at the cost of time.
export function doRefuel(state) {
  if (state.phase !== 'playing') return;
  if (state.fuel >= FUEL.max && state.hull >= 100) {
    addLog(state, 'Haven: tanks full, hull sound — nothing to do here.');
    return;
  }
  advanceClock(state, TIME.refuelSolCost);
  state.fuel = FUEL.max;
  state.hull = Math.min(100, state.hull + 30);
  // Docking charts home base too: Haven counts toward the 8 worlds.
  if (!state.surveyed.has('haven')) {
    state.surveyed.add('haven');
    state.revealed.add('haven');
  }
  addLog(state, 'Docked at Haven Station — tanks full, hull patched to ' + state.hull + '%.');
  announce(state, 'REFUELLED AT HAVEN', state.timeMs);
  checkEnd(state);
}

// The camera follows the ship and never shows beyond the chart's edge.
export function cameraFor(state) {
  const vw = 1280;
  const vh = 720;
  const x = Math.max(0, Math.min(WORLD.width - vw, state.ship.x - vw / 2));
  const y = Math.max(0, Math.min(WORLD.height - vh, state.ship.y - vh / 2));
  return { x, y, w: vw, h: vh };
}

// Which body, if any, sits under a canvas click (world coordinates).
// Generous on purpose: the ship drifts, so a click near a world counts.
export function bodyAtWorld(state, wx, wy) {
  return nearestBody(wx, wy, 60);
}

// The mini-chart is clickable too: a click on it flies the Kestrel to the
// nearest world, so far bodies can be reached without hand-flying them
// into view first.
export function bodyAtMinimap(mx, my) {
  const { x, y, w, header, plotH } = MINIMAP;
  if (mx < x || mx > x + w || my < y || my > y + 140) return null;
  const wx = ((mx - x) / w) * WORLD.width;
  const wy = ((my - y - header) / plotH) * WORLD.height;
  return nearestBody(wx, wy, 110);
}

function nearestBody(wx, wy, margin) {
  let best = null;
  let bestD = Infinity;
  for (const body of BODIES) {
    const d = Math.hypot(body.x - wx, body.y - wy);
    if (d < body.radius + margin && d < bestD) {
      best = body;
      bestD = d;
    }
  }
  return best;
}

export function goalSummary(state) {
  return {
    surveyed: state.surveyed.size,
    total: GOAL.bodiesToChart,
    exotic: state.cargo.exotic,
    exoticNeeded: GOAL.exoticNeeded,
  };
}
