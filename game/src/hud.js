// Skyline Courier — the HUD, the lit instrument panel, and the title and
// results screens. Everything the pilot reads, in one place.

import { VIEW, MISSIONS } from './config.js';
import { clamp, TAU } from './random.js';

function panel(ctx, x, y, w, h, alpha) {
  ctx.fillStyle = `rgba(8, 12, 24, ${alpha === undefined ? 0.55 : alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function text(ctx, s, x, y, size, color, align, weight) {
  ctx.fillStyle = color || '#fff';
  ctx.font = `${weight || 'bold'} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

function compassLabel(deg) {
  const d = ((deg % 360) + 360) % 360;
  if (d < 22.5 || d >= 337.5) return 'N';
  if (d < 67.5) return 'NE';
  if (d < 112.5) return 'E';
  if (d < 157.5) return 'SE';
  if (d < 202.5) return 'S';
  if (d < 247.5) return 'SW';
  if (d < 292.5) return 'W';
  return 'NW';
}

export function headingDeg(plane) {
  return ((plane.heading % 360) + 360) % 360;
}

function gauge(ctx, cx, cy, r, value, label, unit, warn) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#0d1526';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = warn ? '#ff5a3c' : '#8fb8ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r - 2, 0, TAU);
  ctx.stroke();
  // Ticks.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  for (let k = 0; k <= 8; k++) {
    const a = Math.PI * 0.75 + (k / 8) * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (r - 6), Math.sin(a) * (r - 6));
    ctx.lineTo(Math.cos(a) * (r - 11), Math.sin(a) * (r - 11));
    ctx.stroke();
  }
  const a = Math.PI * 0.75 + clamp(value, 0, 1) * Math.PI * 1.5;
  ctx.strokeStyle = warn ? '#ff5a3c' : '#ffd166';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(a) * (r - 13), Math.sin(a) * (r - 13));
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, TAU);
  ctx.fill();
  ctx.restore();
  text(ctx, label, cx, cy + r + 14, 10, '#cfe0ff', 'center');
  text(ctx, unit, cx, cy + 5, 11, '#fff', 'center');
}

export function drawHud(ctx, game) {
  const { plane, mission, score, state } = game;
  const W = VIEW.width;
  const H = VIEW.height;

  // Speed, top left.
  panel(ctx, 16, 14, 168, 74, 0.55);
  text(ctx, 'SPEED', 30, 36, 11, '#9fc2ff');
  text(ctx, `${Math.round(plane.speed)}`, 30, 72, 34, '#fff');
  text(ctx, 'KT', 118, 70, 14, '#cfe0ff');
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(30, 80, 140, 5);
  ctx.fillStyle = plane.throttle > 0.85 ? '#ffb52e' : '#4fd2ff';
  ctx.fillRect(30, 80, 140 * plane.throttle, 5);
  text(ctx, `THR ${Math.round(plane.throttle * 100)}%`, 30, 102, 10, '#cfe0ff');

  // Compass tape, top centre: absolute-degree ticks so the labels never vanish.
  panel(ctx, W / 2 - 190, 14, 380, 46, 0.55);
  const hdg = headingDeg(plane);
  ctx.save();
  ctx.beginPath();
  ctx.rect(W / 2 - 190, 14, 380, 46);
  ctx.clip();
  const firstDeg = Math.ceil((hdg - 60) / 15) * 15;
  for (let deg = firstDeg; deg <= hdg + 60; deg += 15) {
    const x = W / 2 + (deg - hdg) * 2.6;
    const major = ((deg % 45) + 360) % 45 === 0;
    ctx.strokeStyle = 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.moveTo(x, 52);
    ctx.lineTo(x, major ? 34 : 42);
    ctx.stroke();
    if (major) text(ctx, compassLabel(deg), x, 30, 12, '#fff', 'center');
  }
  ctx.restore();
  text(ctx, `${String(Math.round(hdg)).padStart(3, '0')}°`, W / 2, 78, 13, '#ffd166', 'center');
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(W / 2, 60);
  ctx.lineTo(W / 2 - 6, 50);
  ctx.lineTo(W / 2 + 6, 50);
  ctx.closePath();
  ctx.fill();

  // Altitude, top right — taller panel so the vertical-speed line fits inside.
  panel(ctx, W - 184, 14, 168, 92, 0.55);
  text(ctx, 'ALTITUDE', W - 170, 36, 11, '#9fc2ff');
  text(ctx, `${Math.round(plane.y * 3.28)}`, W - 170, 72, 34, '#fff', 'left');
  text(ctx, 'FT', W - 44, 70, 14, '#cfe0ff');
  const vs = plane.vy * 196;
  text(ctx, `V/S ${vs >= 0 ? '+' : ''}${Math.round(vs)} FPM`, W - 170, 98, 10, vs < -600 ? '#ff8a70' : '#cfe0ff');

  // Fuel and damage, right edge.
  panel(ctx, W - 184, 116, 168, 74, 0.55);
  text(ctx, 'FUEL', W - 170, 138, 11, '#9fc2ff');
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(W - 170, 144, 140, 9);
  ctx.fillStyle = plane.fuel < 20 ? '#ff5a3c' : '#7ddc7d';
  ctx.fillRect(W - 170, 144, 140 * (plane.fuel / 100), 9);
  text(ctx, `${Math.round(plane.fuel)}%`, W - 30, 140, 11, '#fff', 'right');
  text(ctx, 'DAMAGE', W - 170, 172, 11, '#9fc2ff');
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(W - 170, 176, 140, 9);
  ctx.fillStyle = plane.damage > 60 ? '#ff5a3c' : '#ffb52e';
  ctx.fillRect(W - 170, 176, 140 * (plane.damage / 100), 9);

  // Mission objective + score, top centre below the compass.
  const done = game.targetsDone;
  const total = game.targetsTotal;
  text(ctx, `${mission.name}  •  ${done}/${total}  •  SCORE ${score}`, W / 2, 104, 15, '#fff', 'center');
  if (mission.timeLimit > 0) {
    const left = Math.max(0, mission.timeLimit - game.elapsed);
    text(ctx, `⏱ ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`, W / 2, 126, 15, left < 30 ? '#ff8a70' : '#ffd166', 'center');
  }

  // Centre reticle.
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(W / 2, H * 0.44, 14, 0, TAU);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(W / 2 - 22, H * 0.44);
  ctx.lineTo(W / 2 - 8, H * 0.44);
  ctx.moveTo(W / 2 + 8, H * 0.44);
  ctx.lineTo(W / 2 + 22, H * 0.44);
  ctx.moveTo(W / 2, H * 0.44 - 22);
  ctx.lineTo(W / 2, H * 0.44 - 8);
  ctx.moveTo(W / 2, H * 0.44 + 8);
  ctx.lineTo(W / 2, H * 0.44 + 22);
  ctx.stroke();

  // Next-target distance, under the reticle.
  if (game.nextTarget) {
    const dz = Math.max(0, game.nextTarget.z - plane.z);
    text(ctx, `${game.nextTarget.kind === 'ring' ? '◯ RING' : '✉ MAIL'} ${Math.round(dz)} m`, W / 2, H * 0.44 + 52, 13, '#bfe9ff', 'center');
  }

  // Message banner.
  if (game.banner && game.bannerT > 0) {
    const a = clamp(game.bannerT, 0, 1);
    ctx.globalAlpha = a;
    text(ctx, game.banner, W / 2, 168, 26, '#ffd166', 'center');
    ctx.globalAlpha = 1;
  }

  // Instrument panel, bottom strip: attitude, airspeed, altimeter, fuel.
  panel(ctx, W / 2 - 300, H - 108, 600, 96, 0.72);
  // Attitude indicator.
  const ax = W / 2 - 225;
  const ay = H - 60;
  const ar = 34;
  ctx.save();
  ctx.beginPath();
  ctx.arc(ax, ay, ar, 0, TAU);
  ctx.clip();
  ctx.translate(ax, ay);
  ctx.rotate(-plane.roll * Math.PI / 180);
  ctx.translate(0, clamp(plane.pitch * 1.6, -26, 26));
  ctx.fillStyle = '#3f7fd0';
  ctx.fillRect(-ar, -ar * 2, ar * 2, ar * 2);
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(-ar, 0, ar * 2, ar * 2);
  ctx.fillStyle = '#fff';
  ctx.fillRect(-ar, -1.5, ar * 2, 3);
  ctx.restore();
  ctx.strokeStyle = '#cfe0ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ax, ay, ar, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(ax - 12, ay);
  ctx.lineTo(ax + 12, ay);
  ctx.lineTo(ax, ay + 5);
  ctx.closePath();
  ctx.fill();
  text(ctx, 'ATT', ax, ay + ar + 16, 10, '#cfe0ff', 'center');

  gauge(ctx, W / 2 - 110, ay, 30, plane.speed / 190, 'AIRSPEED', `${Math.round(plane.speed)}`, plane.stalled);
  gauge(ctx, W / 2, ay, 30, clamp((plane.y - 10) / 130, 0, 1), 'ALT', `${Math.round(plane.y * 3.28)}`, false);
  gauge(ctx, W / 2 + 110, ay, 30, plane.fuel / 100, 'FUEL', `${Math.round(plane.fuel)}%`, plane.fuel < 20);
  // Warning lights.
  const warnX = W / 2 + 205;
  const blink = Math.sin(game.time * 8) > 0;
  ctx.fillStyle = plane.stalled && blink ? '#ff3b30' : 'rgba(255,59,48,0.25)';
  ctx.beginPath();
  ctx.arc(warnX, ay - 14, 8, 0, TAU);
  ctx.fill();
  text(ctx, 'STALL', warnX, ay + 2, 9, '#ffb0a8', 'center');
  ctx.fillStyle = plane.fuel < 20 && blink ? '#ffb52e' : 'rgba(255,181,46,0.25)';
  ctx.beginPath();
  ctx.arc(warnX, ay + 18, 8, 0, TAU);
  ctx.fill();
  text(ctx, 'LOW FUEL', warnX, ay + 34, 9, '#ffe1a8', 'center');

  // Hints, bottom left — kept short so they end before the instrument panel.
  text(ctx, '← → bank · ↑ ↓ pitch · SHIFT throttle · M mute · P pause', 16, H - 16, 11, 'rgba(255,255,255,0.75)');
}

export function drawTitle(ctx, game) {
  const W = VIEW.width;
  const H = VIEW.height;
  ctx.fillStyle = 'rgba(6, 10, 26, 0.42)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'SKYLINE COURIER', W / 2, 128, 58, '#fff', 'center');
  text(ctx, 'a dawn flight down the canyon valley', W / 2, 164, 18, '#ffd166', 'center');
  // Mission cards.
  const cards = MISSIONS;
  const cw = 330;
  const gap = 24;
  const x0 = W / 2 - (cards.length * cw + (cards.length - 1) * gap) / 2;
  cards.forEach((m, i) => {
    const x = x0 + i * (cw + gap);
    const y = 210;
    const sel = game.menuIndex === i;
    panel(ctx, x, y, cw, 190, sel ? 0.88 : 0.6);
    if (sel) {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(x, y, cw, 190, 10);
      ctx.stroke();
    }
    text(ctx, `${i + 1}`, x + 18, y + 36, 16, '#ffd166');
    text(ctx, m.name, x + 44, y + 36, 20, '#fff');
    wrapText(ctx, m.tag, x + 18, y + 66, cw - 36, 16, '#dfe9ff');
    wrapText(ctx, m.brief, x + 18, y + 118, cw - 36, 13, '#b9c8e8');
    text(ctx, sel ? '▶ PRESS ENTER' : 'press ' + (i + 1), x + 18, y + 172, 12, sel ? '#ffd166' : '#8fa8d0');
  });
  text(ctx, 'Fly with keyboard or mouse — steer with ← → ↑ ↓ or by moving the mouse, SHIFT for throttle.',
    W / 2, 448, 15, '#fff', 'center');
  text(ctx, 'Thread the rings, mind your fuel, and put her down gently on runway 27.',
    W / 2, 474, 15, '#cfe0ff', 'center');
  text(ctx, 'An original game — no borrowed art, names or music. Sound: M to mute.',
    W / 2, 520, 12, 'rgba(255,255,255,0.6)', 'center');
  if (game.bestScore > 0) {
    text(ctx, `BEST SCORE SO FAR: ${game.bestScore}`, W / 2, 560, 15, '#ffd166', 'center');
  }
}

function wrapText(ctx, s, x, y, maxW, size, color) {
  ctx.fillStyle = color;
  ctx.font = `13px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'left';
  const words = s.split(' ');
  let line = '';
  let yy = y;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, yy);
      line = w;
      yy += size + 5;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, yy);
}

export function drawEnd(ctx, game) {
  const W = VIEW.width;
  const H = VIEW.height;
  ctx.fillStyle = 'rgba(6, 10, 26, 0.55)';
  ctx.fillRect(0, 0, W, H);
  const r = game.result;
  const title = r.outcome === 'landed' ? 'TOUCHDOWN — COURIER DELIVERED'
    : r.outcome === 'rings' ? 'ALL RINGS FLOWN'
    : r.outcome === 'timeout' ? 'OUT OF TIME'
    : r.outcome === 'fuel' ? 'OUT OF FUEL'
    : 'CRASHED';
  const col = r.outcome === 'landed' || r.outcome === 'rings' ? '#7ddc7d' : '#ff8a70';
  text(ctx, title, W / 2, 168, 42, col, 'center');
  text(ctx, r.detail, W / 2, 204, 17, '#fff', 'center');
  panel(ctx, W / 2 - 260, 240, 520, 240, 0.8);
  const lines = [
    ['Mission', game.mission.name],
    ['Targets', `${game.targetsDone} / ${game.targetsTotal}`],
    ['Rings flown', `${game.ringsFlown}`],
    ['Perfect passes', `${game.perfectPasses}`],
    ['Time', `${Math.round(game.elapsed)} s`],
    ['Fuel left', `${Math.round(game.plane.fuel)}%`],
    ['Damage', `${Math.round(game.plane.damage)}%`],
  ];
  lines.forEach(([k, v], i) => {
    text(ctx, k, W / 2 - 230, 278 + i * 26, 14, '#9fc2ff');
    text(ctx, v, W / 2 + 230, 278 + i * 26, 14, '#fff', 'right');
  });
  text(ctx, `SCORE  ${game.score}`, W / 2, 516, 34, '#ffd166', 'center');
  if (game.score >= game.bestScore && game.score > 0) {
    text(ctx, '★ NEW BEST SCORE ★', W / 2, 552, 16, '#ffd166', 'center');
  }
  text(ctx, 'Press R to fly again, or T for the mission menu', W / 2, 600, 15, '#cfe0ff', 'center');
}

export function drawPaused(ctx) {
  const W = VIEW.width;
  const H = VIEW.height;
  ctx.fillStyle = 'rgba(6, 10, 26, 0.55)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'PAUSED', W / 2, H / 2 - 10, 44, '#fff', 'center');
  text(ctx, 'Press P to keep flying', W / 2, H / 2 + 28, 16, '#cfe0ff', 'center');
}
