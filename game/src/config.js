// Skyline Courier — shared constants, mission definitions and the dawn palette.
// One job: every number the rest of the game agrees on lives here.

export const VIEW = { width: 1280, height: 720 };
export const SEG = 20; // metres per terrain segment
export const TRACK_LEN = 7200; // metres of valley per mission
export const DRAW_DIST = 560; // how far ahead the renderer draws
export const CAM_BACK = 30; // camera metres behind the plane
export const CAM_UP = 7; // camera metres above the plane
export const FOCAL = 420; // projection focal length (px at 1 m / 1 m)

export const PLANE = {
  minSpeed: 42, // knots-ish; below this the wing stalls
  maxSpeed: 190,
  cruiseSpeed: 118,
  maxPitch: 16, // degrees nose up
  minPitch: -13, // degrees nose down
  maxRoll: 48,
  turnRate: 26, // deg/s of heading per full bank
  climbRate: 26, // m/s at full pitch and cruise speed
  sinkRate: 18,
  fuelBurn: 0.55, // %/s at full throttle
  fuelBurnIdle: 0.12,
  ringFuel: 4, // % fuel back per ring
  maxDamage: 100,
};

export const MISSIONS = [
  {
    id: 'rings',
    name: 'RING RUN',
    tag: 'Twelve glowing rings down the valley. Thread them all before the tanks run dry.',
    rings: 12,
    checkpoints: 0,
    runwayAtEnd: false,
    timeLimit: 0,
    wind: 0,
    fuel: 100,
    brief: 'Fly through every ring. A clean pass pays 500, a perfect centre pass pays 800. Rings refill a little fuel.',
  },
  {
    id: 'courier',
    name: 'CANYON COURIER',
    tag: 'Eight mail drops, then put her down on the strip at the end of the valley.',
    rings: 0,
    checkpoints: 8,
    runwayAtEnd: true,
    timeLimit: 0,
    wind: 0.35,
    fuel: 100,
    brief: 'Collect every mail checkpoint, then land on runway 27. Touch down slow, level and on the strip for the big bonus.',
  },
  {
    id: 'storm',
    name: 'STORM DASH',
    tag: 'Ten rings, a 150-second clock and gusts that shove you sideways. No second chances.',
    rings: 10,
    checkpoints: 0,
    runwayAtEnd: false,
    timeLimit: 150,
    wind: 1,
    fuel: 100,
    brief: 'Beat the clock through ten rings while the storm gusts push you off line. Every second left is worth 20 points.',
  },
];

export const SCORE = {
  ring: 500,
  ringPerfect: 800,
  checkpoint: 250,
  nearMiss: 100,
  landingBase: 1000,
  landingFuelBonus: 8, // points per % fuel left on landing
  timeBonus: 20, // points per second left (storm dash)
  grazeDamage: 9,
  ringClipDamage: 14,
};

export const SKY = {
  top: '#1d2f66',
  mid: '#4a6fb5',
  horizon: '#f2a35e',
  low: '#f7c489',
  sun: '#ffd98a',
  sunCore: '#fff3c4',
};

export const GROUND = {
  fieldA: '#5d8a46',
  fieldB: '#6f9a4e',
  fieldDryA: '#a08a4e',
  fieldDryB: '#b39a58',
  road: '#3a3f4a',
  roadEdge: '#e8e4d2',
  wallA: '#7a6a58',
  wallB: '#8d7d68',
  wallRock: '#6b5b4c',
  river: '#4f8fc4',
};
