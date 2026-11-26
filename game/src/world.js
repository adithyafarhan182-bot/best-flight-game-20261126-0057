// Skyline Courier — the valley itself: a winding canyon floor, its walls, the
// glowing rings, the mail checkpoints, the runway, and everything standing in it.
// All layout comes from one seed, so a mission always plays the same valley.

import { SEG, TRACK_LEN } from './config.js';
import { mulberry32, range, pick, clamp, smoothstep } from './random.js';

export function buildWorld(seed, mission) {
  const rng = mulberry32(seed);
  const nSeg = Math.floor(TRACK_LEN / SEG) + 1;

  // Per-segment valley shape, precomputed so the renderer never re-derives it.
  const segs = [];
  for (let i = 0; i < nSeg; i++) {
    const z = i * SEG;
    const cx = 130 * Math.sin(z * 0.00085) + 70 * Math.sin(z * 0.0021 + 1.7) + 35 * Math.sin(z * 0.005 + 0.4);
    const floor = 18 * Math.sin(z * 0.0011 + 0.8) + 10 * Math.sin(z * 0.0027 + 2.2);
    const half = 150 + 55 * Math.sin(z * 0.0013 + 2.9) + 25 * Math.sin(z * 0.0031);
    const wallL = 55 + 55 * (0.5 + 0.5 * Math.sin(z * 0.0019 + 0.3)) + 30 * rng();
    const wallR = 55 + 55 * (0.5 + 0.5 * Math.sin(z * 0.0016 + 4.1)) + 30 * rng();
    const dry = Math.sin(z * 0.0009 + 5) > 0.15; // dry golden fields vs green
    segs.push({ z, cx, floor, half, wallL, wallR, dry, field: i % 8 < 4 ? 0 : 1 });
  }

  function segAt(z) {
    const i = clamp(Math.floor(z / SEG), 0, nSeg - 1);
    return segs[i];
  }

  function centerX(z) {
    return segAt(z).cx;
  }

  function floorY(z) {
    return segAt(z).floor;
  }

  // Height of the ground under a point. Inside the valley floor it is gentle;
  // past the edge the canyon walls climb fast — that is what you crash into.
  function groundHeight(x, z) {
    const s = segAt(z);
    const dx = Math.abs(x - s.cx);
    const bump = 1.6 * Math.sin(x * 0.08 + z * 0.03) + 0.8 * Math.sin(x * 0.21 - z * 0.05);
    if (dx <= s.half) return s.floor + bump;
    const rise = smoothstep(s.half, s.half + 150, dx);
    const wall = x < s.cx ? s.wallL : s.wallR;
    return s.floor + bump + rise * wall * (1 + 0.25 * Math.sin(z * 0.05 + x * 0.02));
  }

  // Rings and checkpoints: spread along the valley, centred near the centreline
  // but offset enough that the pilot has to steer for them.
  const targets = [];
  const count = mission.rings + mission.checkpoints;
  for (let k = 0; k < count; k++) {
    const z = 500 + ((TRACK_LEN - 1100) * (k + 0.5)) / Math.max(1, count) + range(rng, -60, 60);
    const isRing = k < mission.rings || mission.checkpoints === 0;
    targets.push({
      z,
      x: centerX(z) + range(rng, -55, 55),
      y: floorY(z) + range(rng, 30, 72),
      r: isRing ? 15 : 10,
      kind: isRing ? 'ring' : 'mail',
      passed: false,
      perfect: false,
      clipped: false,
    });
  }
  targets.sort((a, b) => a.z - b.z);

  const runway = mission.runwayAtEnd
    ? { z0: TRACK_LEN - 420, z1: TRACK_LEN - 40, x: centerX(TRACK_LEN - 230), width: 30 }
    : null;

  // Standing objects: pines, farmhouses, barns, wind turbines, water towers.
  const objects = [];
  const kinds = ['pine', 'pine', 'pine', 'house', 'barn', 'turbine', 'tower', 'hay'];
  for (let z = 260; z < TRACK_LEN - 200; z += range(rng, 70, 130)) {
    const s = segAt(z);
    const side = rng() < 0.5 ? -1 : 1;
    const x = s.cx + side * range(rng, s.half * 0.25, s.half * 0.92);
    objects.push({ z, x, y: groundHeight(x, z), kind: pick(rng, kinds), s: range(rng, 0.8, 1.4) });
    if (rng() < 0.35) {
      const x2 = s.cx - side * range(rng, s.half * 0.2, s.half * 0.85);
      objects.push({ z: z + range(rng, 10, 50), x: x2, y: groundHeight(x2, z), kind: 'pine', s: range(rng, 0.8, 1.3) });
    }
  }

  // Clouds drift far above the valley.
  const clouds = [];
  for (let i = 0; i < 42; i++) {
    clouds.push({
      x: range(rng, -700, 700),
      y: range(rng, 130, 260),
      z: range(rng, 0, TRACK_LEN),
      s: range(rng, 26, 70),
    });
  }

  return {
    segs,
    segAt,
    centerX,
    floorY,
    groundHeight,
    targets,
    runway,
    objects,
    clouds,
    length: TRACK_LEN,
  };
}
