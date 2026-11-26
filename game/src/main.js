// Skyline Courier — the game itself: states, the loop, scoring, collisions,
// particles, and the wiring between input, flight, world, sound and render.
// Entry point: game/index.html loads this module.

import { VIEW, MISSIONS, SCORE, PLANE } from './config.js';
import { clamp, TAU } from './random.js';
import { buildWorld } from './world.js';
import { Plane } from './plane.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { makeCamera, drawSky, drawClouds, drawGround, drawObjects, drawTargets, drawPlane } from './render.js';
import { drawHud, drawTitle, drawEnd, drawPaused } from './hud.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 7);

const sound = new SoundBank();
const input = new Input(canvas);

const game = {
  state: 'title', // title | flying | paused | end
  menuIndex: 0,
  mission: MISSIONS[0],
  world: null,
  plane: null,
  score: 0,
  ringsFlown: 0,
  perfectPasses: 0,
  targetsDone: 0,
  targetsTotal: 0,
  elapsed: 0,
  time: 0,
  banner: '',
  bannerT: 0,
  result: null,
  bestScore: 0,
  particles: [],
  nextTarget: null,
  shotMode: false,
  grazeCooldown: 0,
};

try {
  game.bestScore = Number(window.localStorage.getItem('skyline-courier-best') || 0) || 0;
} catch {
  game.bestScore = 0;
}

function saveBest() {
  try {
    window.localStorage.setItem('skyline-courier-best', String(game.bestScore));
  } catch {
    // Storage unavailable (private mode, hosted sandbox): best score is session-only.
  }
}

function setBanner(text, seconds) {
  game.banner = text;
  game.bannerT = seconds || 2.2;
}

function startMission(index) {
  const mission = MISSIONS[index];
  game.mission = mission;
  game.world = buildWorld(seed + index * 101, mission);
  game.plane = new Plane(game.world);
  game.plane.fuel = mission.fuel;
  game.score = 0;
  game.ringsFlown = 0;
  game.perfectPasses = 0;
  game.targetsDone = 0;
  game.targetsTotal = game.world.targets.length;
  game.elapsed = 0;
  game.result = null;
  game.particles = [];
  game.nextTarget = game.world.targets[0] || null;
  game.state = 'flying';
  setBanner(`${mission.name} — ${mission.rings ? mission.rings + ' RINGS' : mission.checkpoints + ' MAIL DROPS'}`, 3);
  announce(`${mission.name}. ${mission.tag}`);
  sound.ensure();
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

function burst(x, y, color, n, speed) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU;
    const v = (0.3 + Math.random() * 0.7) * speed;
    game.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - speed * 0.25,
      life: 0.7 + Math.random() * 0.7,
      age: 0,
      size: 2 + Math.random() * 4,
      color,
    });
  }
}

function planeScreenPos() {
  return { x: VIEW.width / 2, y: VIEW.height * 0.60 };
}

function endGame(outcome, detail) {
  if (game.state === 'end') return;
  game.state = 'end';
  let bonus = 0;
  if (outcome === 'landed') {
    bonus = Math.round(game.plane.fuel) * SCORE.landingFuelBonus;
    game.score += SCORE.landingBase + bonus;
  } else if (outcome === 'rings') {
    bonus = Math.round(game.plane.fuel) * SCORE.landingFuelBonus;
    game.score += bonus;
  } else if (outcome === 'timeout') {
    // Storm Dash pays for seconds left — none left, so no bonus.
  }
  game.result = { outcome, detail };
  if (game.score > game.bestScore) {
    game.bestScore = game.score;
    saveBest();
  }
  if (outcome === 'landed' || outcome === 'rings') sound.fanfare();
  else if (outcome === 'crashed') sound.crash();
  announce(`${detail} Score ${game.score}.`);
}

function checkTargets() {
  const p = game.plane;
  const w = game.world;
  for (const t of w.targets) {
    if (t.passed || p.z < t.z) continue;
    // The plane just crossed this target's plane: measure the offset.
    const dx = p.x - t.x;
    const dy = p.y - t.y;
    const dist = Math.hypot(dx, dy);
    t.passed = true;
    if (dist <= t.r) {
      const perfect = dist <= t.r * 0.35;
      const pts = t.kind === 'ring' ? (perfect ? SCORE.ringPerfect : SCORE.ring) : SCORE.checkpoint;
      game.score += pts;
      game.targetsDone += 1;
      if (t.kind === 'ring') {
        game.ringsFlown += 1;
        if (perfect) game.perfectPasses += 1;
        p.fuel = clamp(p.fuel + 4, 0, 100);
      }
      const pos = planeScreenPos();
      burst(pos.x, pos.y - 40, t.kind === 'ring' ? '#4fd2ff' : '#ffd166', perfect ? 46 : 26, 160);
      sound.ring(perfect);
      setBanner(
        t.kind === 'ring'
          ? (perfect ? `PERFECT PASS  +${pts}` : `RING ${game.targetsDone}/${game.targetsTotal}  +${pts}`)
          : `MAIL DROP ${game.targetsDone}/${game.targetsTotal}  +${pts}`,
        2,
      );
    } else if (dist <= t.r + 7) {
      // Clipped the rim: damage, no points.
      t.clipped = true;
      game.targetsDone += 1;
      const destroyed = p.addDamage(SCORE.ringClipDamage);
      sound.thud();
      setBanner(`CLIPPED THE ${t.kind === 'ring' ? 'RING' : 'DROP'}  −${SCORE.ringClipDamage}% HULL`, 2);
      if (destroyed) crashPlane('The hull gave out after that clip.');
    } else {
      game.targetsDone += 1;
      setBanner(`MISSED THE ${t.kind === 'ring' ? 'RING' : 'DROP'}`, 1.6);
    }
    game.nextTarget = w.targets.find((u) => !u.passed) || null;
  }
}

function crashPlane(detail) {
  const pos = planeScreenPos();
  burst(pos.x, pos.y, '#ff7a3c', 60, 260);
  burst(pos.x, pos.y, '#3a3f4a', 40, 140);
  burst(pos.x, pos.y, '#ffd166', 24, 200);
  endGame('crashed', detail);
}

function update(dt) {
  const p = game.plane;
  const w = game.world;
  game.time += dt;
  game.elapsed += dt;
  if (game.bannerT > 0) game.bannerT -= dt;
  if (game.grazeCooldown > 0) game.grazeCooldown -= dt;

  const ground = p.update(dt, input, game.mission.wind, game.time);
  sound.setFlight(p.throttle, clamp(p.speed / 190, 0, 1), game.state === 'flying');

  // Near-miss bonus: skimming a wall or the deck without touching it.
  const clearance = p.y - ground;
  if (!p.onGround && clearance < 6 && p.speed > 90 && game.grazeCooldown <= 0) {
    game.grazeCooldown = 4;
    game.score += SCORE.nearMiss;
    setBanner(`DECK SKIM  +${SCORE.nearMiss}`, 1.4);
  }

  checkTargets();

  // Terrain contact.
  if (p.onGround) {
    const s = w.segAt(p.z);
    const inValley = Math.abs(p.x - s.cx) <= s.half;
    const rw = w.runway;
    const onRunway = rw && p.z >= rw.z0 && p.z <= rw.z1 && Math.abs(p.x - rw.x) <= rw.width / 2;
    if (onRunway) {
      const quality = p.landingQuality(rw);
      if (quality === 'good') {
        burst(VIEW.width / 2, VIEW.height * 0.66, '#e8e4d2', 30, 90);
        endGame('landed', `Down safe on runway 27 with ${Math.round(p.fuel)}% fuel left.`);
        return;
      }
      if (quality === 'hard') {
        const destroyed = p.addDamage(18);
        sound.thud();
        p.vy = 5;
        p.y = ground + 6;
        setBanner('HARD LANDING — EASE HER DOWN', 2);
        if (destroyed) crashPlane('The landing gear folded on that hard touchdown.');
        return;
      }
      // Rolling on the strip but too fast to stop: keep rolling.
      if (p.speed < 45) {
        endGame('landed', `Down on runway 27, a long roll-out but safe.`);
        return;
      }
    } else if (p.speed > 55 || Math.abs(p.vy) > 7) {
      crashPlane(inValley ? 'You flew into the valley floor.' : 'You clipped the canyon wall.');
      return;
    } else {
      // Slow, gentle contact off the strip: a rough field landing.
      endGame('crashed', 'Forced landing in the fields — the courier is stuck, not smashed.');
      return;
    }
  }

  // Out of fuel: the plane glides down and the ground decides the ending.

  // Mission complete: every target flown.
  if (game.targetsDone >= game.targetsTotal && game.targetsTotal > 0) {
    if (game.mission.runwayAtEnd) {
      setBanner('ALL MAIL DELIVERED — LAND ON RUNWAY 27', 2.5);
    } else {
      endGame('rings', `Every ${game.mission.rings ? 'ring' : 'target'} flown with ${Math.round(p.fuel)}% fuel to spare.`);
      return;
    }
  }

  // Storm Dash clock.
  if (game.mission.timeLimit > 0 && game.elapsed >= game.mission.timeLimit) {
    endGame('timeout', `The clock ran out at ${game.targetsDone}/${game.targetsTotal} targets.`);
    return;
  }

  // Flew past the end of the valley without landing (courier).
  if (p.z >= w.length - 30 && game.mission.runwayAtEnd && game.state === 'flying') {
    endGame('crashed', 'You overflew the runway and ran out of valley.');
    return;
  }

  // Particles.
  for (const pt of game.particles) {
    pt.age += dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 60 * dt;
  }
  game.particles = game.particles.filter((pt) => pt.age < pt.life);
}

function render() {
  const p = game.plane;
  const w = game.world;
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  if (!p || !w) return;
  const cam = makeCamera(p);
  ctx.save();
  // The world rolls gently with the bank; the plane and HUD do not.
  ctx.translate(VIEW.width / 2, VIEW.height * 0.44);
  ctx.rotate(-p.roll * 0.35 * Math.PI / 180);
  ctx.translate(-VIEW.width / 2, -VIEW.height * 0.44);
  drawSky(ctx, cam, game.time);
  drawClouds(ctx, w, cam);
  drawGround(ctx, w, cam);
  drawObjects(ctx, w, cam, game.time);
  drawTargets(ctx, w, cam, game.time);
  ctx.restore();
  drawPlane(ctx, p, w, cam, game.time);
  // Particles over the plane.
  for (const pt of game.particles) {
    ctx.globalAlpha = clamp(1 - pt.age / pt.life, 0, 1);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (game.state === 'flying' || game.state === 'paused' || game.state === 'end') {
    drawHud(ctx, game);
  }
  if (game.state === 'title') drawTitle(ctx, game);
  if (game.state === 'end') drawEnd(ctx, game);
  if (game.state === 'paused') drawPaused(ctx);
}

function handleKeys() {
  if (input.hit('m')) {
    const muted = sound.toggleMute();
    setBanner(muted ? 'SOUND OFF' : 'SOUND ON', 1.2);
  }
  if (game.state === 'title') {
    if (input.hit('1')) startMission(0);
    else if (input.hit('2')) startMission(1);
    else if (input.hit('3')) startMission(2);
    else if (input.hit('enter') || input.hit(' ')) startMission(game.menuIndex);
    else if (input.hit('arrowleft') || input.hit('a')) game.menuIndex = (game.menuIndex + 2) % 3;
    else if (input.hit('arrowright') || input.hit('d')) game.menuIndex = (game.menuIndex + 1) % 3;
    return;
  }
  if (game.state === 'flying') {
    if (input.hit('p') || input.hit('escape')) {
      game.state = 'paused';
      sound.setFlight(0, 0, false);
    }
    return;
  }
  if (game.state === 'paused') {
    if (input.hit('p') || input.hit('escape') || input.hit('enter')) game.state = 'flying';
    if (input.hit('t')) game.state = 'title';
    return;
  }
  if (game.state === 'end') {
    if (input.hit('r')) startMission(MISSIONS.indexOf(game.mission));
    if (input.hit('t')) game.state = 'title';
  }
}

function handleClicks() {
  if (game.state !== 'title' || !input.mouseActive) return;
  // Clicking a mission card starts it. Cards are laid out in drawTitle.
  if (!input.mouseBoost) return;
  const cw = 330;
  const gap = 24;
  const x0 = VIEW.width / 2 - (3 * cw + 2 * gap) / 2;
  // Mouse position is in CSS pixels; scale to canvas pixels.
  const rect = canvas.getBoundingClientRect();
  const mx = ((input.lastMouseX ?? 0) / rect.width) * VIEW.width;
  const my = ((input.lastMouseY ?? 0) / rect.height) * VIEW.height;
  for (let i = 0; i < 3; i++) {
    const x = x0 + i * (cw + gap);
    if (mx >= x && mx <= x + cw && my >= 210 && my <= 400) {
      startMission(i);
      return;
    }
  }
}

// Track the last mouse position in canvas-relative CSS pixels for card clicks.
canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  input.lastMouseX = e.clientX - rect.left;
  input.lastMouseY = e.clientY - rect.top;
});

let last = performance.now();
function frame(now) {
  const dt = clamp((now - last) / 1000, 0, 0.05);
  last = now;
  handleKeys();
  handleClicks();
  if (game.state === 'flying') update(dt);
  else if (game.state === 'title' || game.state === 'end') game.time += dt;
  render();
  input.endFrame();
  if (!game.shotMode) requestAnimationFrame(frame);
}

// Boot: title screen over a live valley so the menu itself shows the game.
game.world = buildWorld(seed, MISSIONS[0]);
game.plane = new Plane(game.world);
game.plane.z = 700;
game.plane.x = game.world.centerX(700);
game.plane.y = game.world.floorY(700) + 42;
game.plane.speed = 110;
game.targetsTotal = 0;

if (shotName) {
  // A frozen pose for screenshots: the pose builds its own mission world,
  // poses the plane, then renders once.
  applyShot(game, shotName, seed);
  game.time = 12.4; // fixed sun, fixed turbine angles, fixed blink phase
  render();
} else {
  requestAnimationFrame(frame);
}
