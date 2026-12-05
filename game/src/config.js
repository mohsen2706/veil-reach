// Veil Reach — configuration and the chart of the Reach.
// Every number that tunes the game lives here, and every place worth
// reaching is named here. Nothing in this file knows about the canvas.
export const WORLD = {
  width: 2600,
  height: 1800,
  viewWidth: 1280,
  viewHeight: 720,
};

export const SHIP = {
  startX: 420,
  startY: 900,
  thrust: 300,          // px/s^2 while a thruster key is held
  drag: 0.22,           // velocity damping per second (drift, not a full stop)
  maxSpeed: 340,
  thrustFuelPerSec: 4,  // fuel burned while thrusting by hand
  radius: 14,
};

export const FUEL = {
  max: 100,
  autoPilotPerPx: 0.009, // fuel per pixel of an autopilot burn
  scanCost: 2,
  surveyCost: 3,
};

export const TIME = {
  solLengthSec: 75,     // passive clock: one sol passes per 75 real seconds
  maxSols: 14,          // the expedition window; the Reach goes dark after this
  scanSolCost: 0.08,
  surveySolCost: 0.4,
  refuelSolCost: 0.5,
  travelSolPerPx: 0.00012,
};

export const GOAL = {
  exoticNeeded: 30,     // exotic matter to bring home
  bodiesToChart: 8,     // every body on the chart must be surveyed
};

export const SCAN = {
  range: 560,           // scan reveals bodies inside this radius
  ringMs: 1400,         // how long the scan ring is drawn
};

// The bodies of the Veil Reach. `yield` is what a survey brings home;
// `hidden` is only learned by scanning first (or by flying close).
// Names, colours and stories are original to this game.
export const BODIES = [
  {
    id: 'haven',
    name: 'Haven Station',
    kind: 'station',
    x: 420, y: 900, radius: 46,
    color: '#8fd3ff', glow: '#2a6ea8',
    blurb: 'Home berth. Refuel and patch the hull here.',
    yield: { fuel: 'refuel', hull: 'repair' },
    hidden: 'Haven keeps the lights on for the whole Reach.',
  },
  {
    id: 'cinder',
    name: 'Cinder',
    kind: 'planet',
    x: 950, y: 620, radius: 58,
    color: '#ff7a3c', glow: '#a83c10',
    blurb: 'A volcanic world, still cooling from its birth.',
    yield: { ore: 14, exotic: 2 },
    hidden: 'Magma vents hide veins of heavy ore — and a little exotic matter.',
  },
  {
    id: 'tidepool',
    name: 'Tidepool',
    kind: 'moon',
    x: 1450, y: 420, radius: 40,
    color: '#3fb7a8', glow: '#0f5f56',
    blurb: 'An ocean moon under a thin, bright sky.',
    yield: { water: 12, biomass: 6 },
    hidden: 'The shallows teem with phosphorescent life.',
  },
  {
    id: 'rustfall',
    name: 'Rustfall',
    kind: 'derelict',
    x: 1890, y: 780, radius: 44,
    color: '#c9a35c', glow: '#7a5a1e',
    blurb: 'A dead ring station, tumbling end over end.',
    yield: { salvage: 16, exotic: 4 },
    hidden: 'Its cargo bays were never emptied. Something still hums inside.',
  },
  {
    id: 'glimmer',
    name: 'Glimmer Deep',
    kind: 'comet',
    x: 760, y: 1420, radius: 34,
    color: '#bfe9ff', glow: '#4d8fb8',
    blurb: 'An old comet, parked in the dark for a million years.',
    yield: { ice: 14, water: 6 },
    hidden: 'Ancient ice, clean enough to drink and to burn.',
  },
  {
    id: 'thornwood',
    name: 'Thornwood',
    kind: 'planet',
    x: 1980, y: 1330, radius: 66,
    color: '#6fc46a', glow: '#1f6b2a',
    blurb: 'A jungle world that never learned winter.',
    yield: { biomass: 16, water: 8 },
    hidden: 'Spore clouds drift for kilometres above the canopy.',
  },
  {
    id: 'hollow',
    name: 'The Hollow',
    kind: 'anomaly',
    x: 2350, y: 420, radius: 52,
    color: '#b78cff', glow: '#5a2ea8',
    blurb: 'A dark sphere that swallows light and gives back static.',
    yield: { exotic: 12, anomaly: 1 },
    hidden: 'It is not empty. It is listening, and it is full of exotic matter.',
  },
  {
    id: 'aurora',
    name: 'Aurora Gate',
    kind: 'gate',
    x: 2300, y: 1560, radius: 48,
    color: '#ff5fa2', glow: '#a81e5c',
    blurb: 'A ring of aurora light at the far edge of the chart.',
    yield: { exotic: 14, ore: 8 },
    hidden: 'The Gate drinks starlight and sheds exotic matter like sparks.',
  },
];

export const ASTEROID_BELT = {
  count: 22,
  // A diagonal belt between the inner worlds and the far edge.
  x0: 1150, y0: 950, x1: 2150, y1: 1150, spread: 190,
  minRadius: 9, maxRadius: 26,
};

// The mini-chart in the corner of the screen (canvas coordinates).
export const MINIMAP = {
  x: 14, y: 566, w: 216, h: 140,
  header: 18,   // label strip at the top of the panel
  plotH: 116,   // plotting area height below the header
};

export const RESOURCE_LABELS = {
  ore: 'Ore',
  water: 'Water',
  ice: 'Ice',
  salvage: 'Salvage',
  biomass: 'Biomass',
  exotic: 'Exotic matter',
  anomaly: 'Anomaly data',
};
