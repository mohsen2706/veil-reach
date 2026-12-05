// Veil Reach — main loop: wire input, world and rendering together.
// Owns the animation frame, the clock, and the phase transitions
// (title → playing → paused / won / lost). Game rules live elsewhere.
import { createState, addLog, announce, checkEnd, nearbyBody } from './state.js';
import { createInput, wasPressed, endFrame } from './input.js';
import { stepShip, stepParticles, startAutopilot } from './ship.js';
import { buildWorld, stepAsteroids, doScan, doSurvey, cameraFor, bodyAtWorld, bodyAtMinimap } from './world.js';
import { render } from './render.js';
import { createAudio, playScan, playSurvey, playClick, playAlarm, playWin } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const state = createState();
const input = createInput(canvas);
const audio = createAudio();
buildWorld(state);

const params = new URLSearchParams(window.location.search);
stageShot(state, params.get('shot'));

// Debug handle for local play-testing only: lets a test driver read the
// live game state (fuel, cargo, log, phase) without touching the game.
window.__veil = { state, input };

let lastMs = performance.now();
let lastHull = state.hull;
let lastFuel = state.fuel;

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function restart() {
  const fresh = createState();
  for (const key of Object.keys(fresh)) state[key] = fresh[key];
  // Fields the fresh state never defines must not survive a restart.
  state._extraSols = 0;
  delete state._lastHitMs;
  delete state._thrustAcc;
  delete state._stagedScan;
  buildWorld(state);
  state.phase = 'playing';
  addLog(state, 'Expedition launched from Haven Station. Chart the Reach.');
  announce(state, 'EXPEDITION LAUNCHED', state.timeMs);
  setStatus('Expedition launched. Chart all 8 worlds and bring home 30 exotic matter.');
}

function frame(nowMs) {
  const dt = Math.min(0.05, (nowMs - lastMs) / 1000);
  lastMs = nowMs;
  state.timeMs = nowMs;

  // --- global keys, in every phase ---
  if (wasPressed(input, 'restart') && state.phase !== 'title') restart();
  if (wasPressed(input, 'mute')) {
    audio.muted = !audio.muted;
    addLog(state, audio.muted ? 'Sound muted.' : 'Sound on.');
  }

  if (state.phase === 'title') {
    if (wasPressed(input, 'confirm') || input.click) {
      playClick(audio);
      state.phase = 'playing';
      addLog(state, 'Expedition launched from Haven Station. Chart the Reach.');
      announce(state, 'EXPEDITION LAUNCHED', nowMs);
      setStatus('Expedition launched. Chart all 8 worlds and bring home 30 exotic matter.');
    }
  } else if (state.phase === 'playing') {
    state.elapsedSec += dt;
    // One clock for everything: sol 1 + passive time + action costs.
    state.sol = Math.min(14, 1 + state.elapsedSec / 75 + (state._extraSols ?? 0));
    stepShip(state, input, dt);
    stepAsteroids(state, dt);
    stepParticles(state, dt);

    if (wasPressed(input, 'pause')) {
      state.phase = 'paused';
    }
    if (wasPressed(input, 'scan')) {
      doScan(state);
      playScan(audio);
    }
    if (wasPressed(input, 'survey')) {
      const before = state.surveyed.size;
      doSurvey(state);
      if (state.surveyed.size > before) playSurvey(audio);
    }
    if (wasPressed(input, 'refuel')) {
      const near = nearbyBody(state, 110);
      if (near && near.id === 'haven') doSurvey(state);
      else addLog(state, 'Refuel only at Haven Station — fly home first.');
    }
    if (input.click) {
      // A click on the mini-chart flies to that world; a click on a world
      // in the main view does the same; empty space cancels a burn.
      const chartBody = bodyAtMinimap(input.click.x, input.click.y);
      if (chartBody) {
        if (startAutopilot(state, chartBody)) playClick(audio);
      } else {
        const camera = cameraFor(state);
        const wx = input.click.x + camera.x;
        const wy = input.click.y + camera.y;
        const body = bodyAtWorld(state, wx, wy);
        if (body) {
          if (startAutopilot(state, body)) playClick(audio);
        } else {
          state.autopilot = null; // clicking empty space cancels a burn
        }
      }
    }

    // Fuel and hull warnings.
    if (state.fuel < 25 && lastFuel >= 25) {
      addLog(state, 'Warning: fuel below 25. Haven Station is the only refuel point.');
      playAlarm(audio);
    }
    if (state.hull < lastHull) playAlarm(audio);
    lastFuel = state.fuel;
    lastHull = state.hull;

    checkEnd(state);
    if (state.phase === 'won') {
      playWin(audio);
      setStatus('Expedition complete. The Reach is charted.');
    } else if (state.phase === 'lost') {
      playAlarm(audio);
      setStatus('Expedition over. Press R to fly again.');
    }
  } else if (state.phase === 'paused') {
    if (wasPressed(input, 'pause')) state.phase = 'playing';
  }

  // A staged screenshot keeps its scan ring mid-sweep; real scans expire
  // on their own in drawScanRing.
  if (state._stagedScan && state.scan) state.scan.startedMs = nowMs - 600;

  render(ctx, state, cameraFor(state), input, nowMs);
  endFrame(input);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
