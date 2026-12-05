// Veil Reach — game state: what the expedition is, right now.
// Holds the ship, the clock, the cargo, the log and the win/lose state.
// No drawing and no input happen here; other modules read and change it.
import { BODIES, FUEL, GOAL, SHIP, TIME } from './config.js';

export function createState() {
  return {
    phase: 'title', // title | playing | paused | won | lost
    loseReason: '',
    sol: 1.0,
    fuel: FUEL.max,
    hull: 100,
    cargo: { ore: 0, water: 0, ice: 0, salvage: 0, biomass: 0, exotic: 0, anomaly: 0 },
    surveyed: new Set(),       // body ids fully charted
    revealed: new Set(['haven']), // body ids whose secrets a scan (or proximity) exposed
    log: [],                   // { sol, text } newest last
    toast: '',                 // big centre announcement
    toastUntil: 0,
    timeMs: 0,
    elapsedSec: 0,
    ship: {
      x: SHIP.startX, y: SHIP.startY,
      vx: 0, vy: 0, angle: -Math.PI / 2,
      thrusting: false,
    },
    autopilot: null,           // { bodyId, x, y } or null
    scan: null,                // { x, y, startedMs } or null
    particles: [],             // thrust sparks { x, y, vx, vy, life, maxLife, size }
    asteroids: [],
    stars: [],
    nebulae: [],
    flashes: [],               // discovery rings { x, y, startedMs, color }
    stats: { scans: 0, surveys: 0, distanceFlown: 0, collisions: 0 },
  };
}

export function addLog(state, text) {
  state.log.push({ sol: state.sol, text });
  if (state.log.length > 60) state.log.shift();
}

export function announce(state, text, nowMs, holdMs = 2600) {
  state.toast = text;
  state.toastUntil = nowMs + holdMs;
}

export function advanceClock(state, sols) {
  // Action costs fold into the same clock main.js drives: sol 1 + elapsed
  // time + every action's cost, capped at the expedition window.
  state._extraSols = (state._extraSols ?? 0) + sols;
}

export function surveyCount(state) {
  return state.surveyed.size;
}

export function exoticHeld(state) {
  return state.cargo.exotic;
}

export function isWon(state) {
  return surveyCount(state) >= GOAL.bodiesToChart && exoticHeld(state) >= GOAL.exoticNeeded;
}

export function isStranded(state) {
  // Out of fuel, barely moving, and nowhere near Haven's dock.
  if (state.fuel > 0) return false;
  const speed = Math.hypot(state.ship.vx, state.ship.vy);
  if (speed >= 15) return false;
  const haven = BODIES.find((b) => b.id === 'haven');
  return Math.hypot(haven.x - state.ship.x, haven.y - state.ship.y) > haven.radius + 110;
}

export function checkEnd(state) {
  if (state.phase !== 'playing') return;
  if (isWon(state)) {
    state.phase = 'won';
    addLog(state, 'Expedition complete — the Reach is charted and the hold is full.');
  } else if (state.hull <= 0) {
    state.phase = 'lost';
    state.loseReason = 'hull';
    addLog(state, 'Hull failure. The Kestrel breaks apart among the rocks.');
  } else if (isStranded(state)) {
    state.phase = 'lost';
    state.loseReason = 'fuel';
    addLog(state, 'Out of fuel, far from Haven. The drift goes on without you.');
  } else if (state.sol >= TIME.maxSols) {
    state.phase = 'lost';
    state.loseReason = 'time';
    addLog(state, 'Sol 14 ends. The window closes and the Reach goes dark.');
  }
}

// The nearest body to the ship, if one is close enough to survey.
export function nearbyBody(state, maxDist) {
  let best = null;
  let bestD = Infinity;
  for (const body of BODIES) {
    const dx = body.x - state.ship.x;
    const dy = body.y - state.ship.y;
    const d = Math.hypot(dx, dy) - body.radius;
    if (d < maxDist && d < bestD) {
      best = body;
      bestD = d;
    }
  }
  return best;
}
