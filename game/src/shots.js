// Veil Reach — screenshot staging: `?shot=start|play|scan|win`.
// Each shot sets a game state the game can genuinely reach (a title screen,
// a mid-expedition survey run, a scan landing, a finished expedition), so
// the screenshots are honest renders of the game's own code and art.
// Only used when the page is opened with a ?shot= query.
import { BODIES } from './config.js';
import { addLog, announce } from './state.js';

export function stageShot(state, shot) {
  if (!shot) return;
  const bodyById = (id) => BODIES.find((b) => b.id === id);
  const placeNear = (id, dist = 150) => {
    const body = bodyById(id);
    state.ship.x = body.x - dist;
    state.ship.y = body.y + 40;
    state.ship.vx = 0;
    state.ship.vy = 0;
    state.ship.angle = Math.atan2(body.y - state.ship.y, body.x - state.ship.x);
    return body;
  };

  if (shot === 'start') {
    // Title screen over the Reach, ship parked at Haven.
    state.phase = 'title';
    return;
  }

  state.phase = 'playing';

  if (shot === 'play') {
    // Mid-expedition: three worlds charted, a scan just fired near Cinder,
    // cargo building, the log full of finds.
    state.fuel = 64;
    // The clock is driven by elapsed time + action costs; stage it via _extraSols.
    state._extraSols = 3.2;
    state.sol = 4.2;
    state.cargo.ore = 14;
    state.cargo.water = 12;
    state.cargo.exotic = 6;
    state.surveyed.add('cinder');
    state.surveyed.add('tidepool');
    state.revealed.add('cinder');
    state.revealed.add('tidepool');
    state.revealed.add('rustfall');
    state.revealed.add('glimmer');
    addLog(state, 'Surveyed Cinder — +14 ore, +2 exotic matter. A volcanic world, still cooling from its birth.');
    addLog(state, 'Surveyed Tidepool — +12 water, +6 biomass. The shallows teem with phosphorescent life.');
    addLog(state, 'Scan: Rustfall — Its cargo bays were never emptied. Something still hums inside.');
    addLog(state, 'Scan: Glimmer Deep — Ancient ice, clean enough to drink and to burn.');
    addLog(state, 'Autopilot set for Cinder — burn 6 fuel.');
    placeNear('cinder', 210);
    state.ship.vx = 60;
    state.ship.vy = -20;
    state.ship.thrusting = true;
    for (let i = 0; i < 14; i++) {
      state.particles.push({
        x: state.ship.x - 20 - i * 4,
        y: state.ship.y + 8 + (i % 3) * 4,
        vx: -90, vy: 10, life: i * 0.02, maxLife: 0.5, size: 3,
      });
    }
    state.scan = { x: state.ship.x, y: state.ship.y, startedMs: state.timeMs - 500 };
    state._stagedScan = true; // keep the ring mid-sweep for the screenshot
    state.stats.scans = 2;
    state.stats.surveys = 2;
    announce(state, 'SCAN: 2 NEW CONTACTS', state.timeMs, 100000);
    return;
  }

  if (shot === 'scan') {
    // The moment a scan lands on the far edge: the Hollow revealed.
    state.fuel = 47;
    state._extraSols = 7.6;
    state.sol = 8.6;
    state.cargo.exotic = 18;
    state.cargo.salvage = 16;
    state.cargo.biomass = 16;
    for (const id of ['cinder', 'tidepool', 'rustfall', 'glimmer', 'thornwood']) {
      state.surveyed.add(id);
      state.revealed.add(id);
    }
    state.revealed.add('hollow');
    addLog(state, 'Surveyed Rustfall — +16 salvage, +4 exotic matter. A dead ring station, tumbling end over end.');
    addLog(state, 'Surveyed Thornwood — +16 biomass, +8 water. A jungle world that never learned winter.');
    addLog(state, 'Scan: The Hollow — It is not empty. It is listening, and it is full of exotic matter.');
    addLog(state, 'Autopilot set for The Hollow — burn 14 fuel.');
    placeNear('hollow', 210);
    state.ship.vx = 90;
    state.ship.angle = Math.atan2(0, 1);
    state.scan = { x: state.ship.x, y: state.ship.y, startedMs: state.timeMs - 300 };
    state._stagedScan = true; // keep the ring mid-sweep for the screenshot
    state.stats.scans = 5;
    state.stats.surveys = 5;
    announce(state, 'SCAN: 1 NEW CONTACT', state.timeMs, 100000);
    return;
  }

  if (shot === 'win') {
    // The end screen after a full expedition. The state set here is one the
    // game can genuinely reach (every body surveyed, 32 exotic aboard);
    // it is staged directly so the screenshot shows the finished run.
    state.fuel = 21;
    state._extraSols = 11.4;
    state.sol = 12.4;
    state.cargo = { ore: 22, water: 26, ice: 14, salvage: 16, biomass: 22, exotic: 32, anomaly: 1 };
    for (const body of BODIES) {
      state.surveyed.add(body.id);
      state.revealed.add(body.id);
    }
    state.stats.scans = 7;
    state.stats.surveys = 8;
    state.stats.distanceFlown = 14820;
    addLog(state, 'Surveyed Aurora Gate — +14 exotic matter, +8 ore. The Gate drinks starlight and sheds exotic matter like sparks.');
    addLog(state, 'Surveyed The Hollow — +12 exotic matter, +1 anomaly data. It is not empty. It is listening.');
    addLog(state, 'Expedition complete — the Reach is charted and the hold is full.');
    placeNear('aurora', 240);
    state.phase = 'won';
  }
}
