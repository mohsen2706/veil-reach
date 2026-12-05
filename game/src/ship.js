// Veil Reach — the ship: thrust, drift, and autopilot.
// Physics only: position, velocity, fuel burn, and steering toward a
// clicked body. Rendering lives in render.js.
import { BODIES, FUEL, SHIP, TIME, WORLD } from './config.js';
import { addLog, advanceClock } from './state.js';

export function stepShip(state, input, dt) {
  const ship = state.ship;
  let thrustX = 0;
  let thrustY = 0;
  if (input.keys.has('up')) thrustY -= 1;
  if (input.keys.has('down')) thrustY += 1;
  if (input.keys.has('left')) thrustX -= 1;
  if (input.keys.has('right')) thrustX += 1;

  // Hand-flying cancels an autopilot burn the moment you take the stick.
  if (thrustX !== 0 || thrustY !== 0) state.autopilot = null;

  // No fuel, no thrust: the ship keeps whatever velocity she has, and the
  // drift below still runs, so she coasts to a stop instead of freezing.
  const canThrust = state.fuel > 0;
  if (thrustX !== 0 || thrustY !== 0) {
    if (canThrust) {
      const len = Math.hypot(thrustX, thrustY);
      thrustX /= len;
      thrustY /= len;
      ship.vx += thrustX * SHIP.thrust * dt;
      ship.vy += thrustY * SHIP.thrust * dt;
      ship.angle = Math.atan2(thrustY, thrustX);
      ship.thrusting = true;
      state.fuel = Math.max(0, state.fuel - SHIP.thrustFuelPerSec * dt);
      spawnThrust(state, dt);
    } else {
      ship.thrusting = false;
    }
  } else {
    ship.thrusting = false;
  }

  if (state.autopilot) stepAutopilot(state, dt);

  // Drift: velocity only ever decays, never stops dead.
  const damp = Math.exp(-SHIP.drag * dt);
  ship.vx *= damp;
  ship.vy *= damp;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  const prevX = ship.x;
  const prevY = ship.y;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  state.stats.distanceFlown += Math.hypot(ship.x - prevX, ship.y - prevY);

  // The Reach has edges: bounce softly off the chart border.
  const m = 30;
  if (ship.x < m) { ship.x = m; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.width - m) { ship.x = WORLD.width - m; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < m) { ship.y = m; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.height - m) { ship.y = WORLD.height - m; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // A ship with no fuel and no autopilot simply drifts — until it stops.
  if (state.fuel <= 0) {
    state.autopilot = null;
  }
}

function spawnThrust(state, dt) {
  const ship = state.ship;
  const backX = ship.x - Math.cos(ship.angle) * 16;
  const backY = ship.y - Math.sin(ship.angle) * 16;
  const rate = 90 * dt;
  state._thrustAcc = (state._thrustAcc ?? 0) + rate;
  while (state._thrustAcc >= 1) {
    state._thrustAcc -= 1;
    state.particles.push({
      x: backX + (Math.random() - 0.5) * 6,
      y: backY + (Math.random() - 0.5) * 6,
      vx: -Math.cos(ship.angle) * 120 + (Math.random() - 0.5) * 60,
      vy: -Math.sin(ship.angle) * 120 + (Math.random() - 0.5) * 60,
      life: 0,
      maxLife: 0.35 + Math.random() * 0.25,
      size: 2 + Math.random() * 2.5,
    });
  }
  if (state.particles.length > 400) state.particles.splice(0, state.particles.length - 400);
}

export function stepParticles(state, dt) {
  for (const p of state.particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.96;
    p.vy *= 0.96;
  }
  state.particles = state.particles.filter((p) => p.life < p.maxLife);
  for (const f of state.flashes) f.age = (f.age ?? 0) + dt * 1000;
  state.flashes = state.flashes.filter((f) => f.age < 1600);
}

// Click a body on the chart and the Kestrel burns toward it on its own.
// Fuel is charged up front by distance, so a far hop is a real decision.
export function startAutopilot(state, body) {
  const ship = state.ship;
  const dist = Math.hypot(body.x - ship.x, body.y - ship.y);
  const cost = Math.max(1, Math.round(dist * FUEL.autoPilotPerPx));
  if (state.fuel < cost) {
    addLog(state, `Not enough fuel to reach ${body.name} — ${cost} needed, ${Math.floor(state.fuel)} aboard.`);
    return false;
  }
  state.fuel -= cost;
  advanceClock(state, dist * TIME.travelSolPerPx);
  state.autopilot = { bodyId: body.id, x: body.x, y: body.y };
  addLog(state, `Autopilot set for ${body.name} — burn ${cost} fuel.`);
  return true;
}

function stepAutopilot(state, dt) {
  const ship = state.ship;
  const target = state.autopilot;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  const body = BODIES.find((b) => b.id === target.bodyId);
  const stopAt = (body ? body.radius : 0) + 96;
  if (dist <= stopAt) {
    // Arrive gently: kill velocity, hold station off the body.
    ship.vx *= Math.exp(-3 * dt);
    ship.vy *= Math.exp(-3 * dt);
    if (dist <= stopAt + 4 && Math.hypot(ship.vx, ship.vy) < 12) {
      ship.vx = 0;
      ship.vy = 0;
      state.autopilot = null;
      if (body) addLog(state, `Arrived at ${body.name}. Hold station — press E to survey, Space to scan.`);
    }
    return;
  }
  // Steer toward the target, easing off as we close in.
  const desired = Math.min(300, 60 + dist * 0.55);
  const tx = (dx / dist) * desired;
  const ty = (dy / dist) * desired;
  ship.vx += (tx - ship.vx) * Math.min(1, 2.2 * dt);
  ship.vy += (ty - ship.vy) * Math.min(1, 2.2 * dt);
  ship.angle = Math.atan2(ship.vy, ship.vx);
  ship.thrusting = true;
  spawnThrust(state, dt);
}
