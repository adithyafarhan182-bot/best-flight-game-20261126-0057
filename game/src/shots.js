// Skyline Courier — deterministic screenshot poses. A ?shot= URL picks a
// frozen moment of the game (title, cruise, ring pass, landing) so the
// screenshots are real renders of the game's own code, reproducible by seed.
// Each pose builds the mission it shows, so the banner, the target count and
// the ring colour always agree with the HUD.

import { MISSIONS } from './config.js';
import { buildWorld } from './world.js';
import { Plane } from './plane.js';

function poseWorld(game, missionIndex, seed) {
  game.mission = MISSIONS[missionIndex];
  game.world = buildWorld(seed + missionIndex * 101, game.mission);
  game.plane = new Plane(game.world);
  game.plane.fuel = 100;
  game.targetsTotal = game.world.targets.length;
  game.targetsDone = 0;
  game.nextTarget = game.world.targets[0] || null;
}

export function applyShot(game, name, seed) {
  game.shotMode = true;
  if (name === 'title') {
    poseWorld(game, 0, seed);
    game.state = 'title';
    game.menuIndex = 0;
    game.plane.z = 700;
    game.plane.x = game.world.centerX(700);
    game.plane.y = game.world.floorY(700) + 42;
    game.plane.speed = 110;
    game.plane.throttle = 0.55;
    game.plane.pitch = 0;
    game.plane.roll = 6;
    return;
  }

  game.state = 'flying';

  if (name === 'ring') {
    // Ring Run: park the plane just inside the next blue ring.
    poseWorld(game, 0, seed);
    const t = game.world.targets[4];
    game.plane.z = t.z - 26;
    game.plane.x = t.x;
    game.plane.y = t.y;
    game.plane.speed = 132;
    game.plane.throttle = 0.72;
    game.plane.pitch = 1;
    game.plane.roll = -8;
    game.targetsDone = 4;
    game.score = 2300;
    game.nextTarget = game.world.targets[5];
    game.banner = 'RING 5/12   +500';
    game.bannerT = 99;
    return;
  }

  if (name === 'landing') {
    // Canyon Courier: final approach, the runway strip filling the valley ahead.
    poseWorld(game, 1, seed);
    const rw = game.world.runway;
    game.plane.z = rw.z0 - 200;
    game.plane.x = rw.x;
    game.plane.y = game.world.floorY(game.plane.z) + 13;
    game.plane.speed = 84;
    game.plane.throttle = 0.3;
    game.plane.pitch = -4;
    game.plane.roll = 2;
    game.plane.vy = -3;
    game.targetsDone = 8;
    game.score = 4300;
    game.nextTarget = null;
    game.banner = 'FINAL APPROACH — RUNWAY 27';
    game.bannerT = 99;
    return;
  }

  // 'start': Ring Run cruise down the valley with a ring ahead, HUD lit.
  poseWorld(game, 0, seed);
  const t = game.world.targets[1];
  game.plane.z = t.z - 260;
  game.plane.x = game.world.centerX(game.plane.z);
  game.plane.y = game.world.floorY(game.plane.z) + 52;
  game.plane.speed = 118;
  game.plane.throttle = 0.6;
  game.plane.pitch = 0;
  game.plane.roll = 10;
  game.targetsDone = 1;
  game.score = 500;
  game.nextTarget = t;
  game.banner = 'RING 1/12   +500';
  game.bannerT = 99;
}
