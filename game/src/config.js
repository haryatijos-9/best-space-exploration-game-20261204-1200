// Signal Lost: Deep Relay — sector data. All names, messages and art are original.
// Node kinds: relay (home / recharge), beacon (carries one lost message),
// depot (recharge), rock (plain waypoint). Coordinates live on the 1280x800 stage;
// the map occupies the left ~880px, the operator panel the rest.

export const STAGE = { w: 1280, h: 800 };

export const NODES = [
  { id: 0,  name: 'Relay Prime',   kind: 'relay',  x: 130, y: 640 },
  { id: 1,  name: 'Vesper Drift',  kind: 'rock',   x: 250, y: 520 },
  { id: 2,  name: 'Beacon Kite',   kind: 'beacon', x: 180, y: 350, msg: 0 },
  { id: 3,  name: 'Cinder Shoal',  kind: 'rock',   x: 360, y: 640 },
  { id: 4,  name: 'Depot Anvil',   kind: 'depot',  x: 430, y: 470 },
  { id: 5,  name: 'Beacon Moth',   kind: 'beacon', x: 400, y: 270, msg: 1 },
  { id: 6,  name: 'Pale Meridian', kind: 'rock',   x: 560, y: 600 },
  { id: 7,  name: 'Beacon Sable',  kind: 'beacon', x: 610, y: 420, msg: 2 },
  { id: 8,  name: 'Hollow Choir',  kind: 'rock',   x: 580, y: 220 },
  { id: 9,  name: 'Depot Lumen',   kind: 'depot',  x: 740, y: 560 },
  { id: 10, name: 'Beacon Quill',  kind: 'beacon', x: 790, y: 330, msg: 3 },
  { id: 11, name: 'Far Thicket',   kind: 'rock',   x: 760, y: 150 },
  { id: 12, name: 'Beacon Ember',  kind: 'beacon', x: 520, y: 120, msg: 4 },
  { id: 13, name: 'Stillwater',    kind: 'rock',   x: 300, y: 150 },
];

// Undirected lanes between nodes. Distance (and therefore cost) is derived
// from the coordinates, so the map itself is the price list.
export const LANES = [
  [0, 1], [0, 3], [1, 2], [1, 4], [2, 13], [3, 4], [3, 6],
  [4, 5], [4, 7], [5, 8], [5, 13], [6, 7], [6, 9], [7, 8],
  [7, 10], [8, 11], [8, 12], [9, 10], [10, 11], [11, 12],
  [12, 13], [2, 5], [9, 7],
];

export const MESSAGES = [
  { from: 'BEACON KITE',  text: 'Day 41. The ice on the hull sings at night. We are still here.' },
  { from: 'BEACON MOTH',  text: 'Garden ring is green again. Tell Ana the tomatoes survived.' },
  { from: 'BEACON SABLE', text: 'We moved the crew to the lee side. Flares cannot reach us there.' },
  { from: 'BEACON QUILL', text: 'Charts were wrong by one degree. Corrected course is attached.' },
  { from: 'BEACON EMBER', text: 'If you read this, the relay held. Bring us home, operator.' },
];

export const TUNING = {
  startEnergy: 82,
  maxEnergy: 100,
  startHours: 40,          // mission clock, in hours
  idleHoursPerSec: 0.008,  // the clock always ticks, slowly
  safeTimePerPx: 0.02,     // hours per pixel of lane
  safeEnergyPerPx: 0.032,
  fastTimeMul: 0.55,       // fast lane: quicker...
  fastEnergyMul: 1.35,     // ...thirstier...
  flareChance: 0.38,       // ...and may trip a solar flare
  flareCutSeconds: 22,     // a flared node stays dark this long
  scanEnergy: 4,           // per scan attempt
  scanHours: 0.6,
  perfectBonus: 8,         // energy refunded for a dead-centre lock
  rechargeEnergy: 34,      // at relay / depot
  rechargeHours: 3,
  travelPxPerSec: 300,
};
