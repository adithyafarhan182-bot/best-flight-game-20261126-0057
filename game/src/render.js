// Skyline Courier — draws the world: dawn sky, ridges, the valley floor and
// walls, the road, trees and turbines, the rings, the runway and the plane.
// The camera chases the plane; the whole scene rolls a little with the bank.

import { VIEW, SEG, DRAW_DIST, CAM_BACK, CAM_UP, FOCAL, GROUND, SKY } from './config.js';
import { clamp, lerp, TAU } from './random.js';

export function makeCamera(plane) {
  return {
    x: plane.x,
    y: plane.y + CAM_UP,
    z: plane.z - CAM_BACK,
  };
}

// Project a world point to screen space. Returns null behind the camera.
export function project(x, y, z, cam) {
  const dz = z - cam.z;
  if (dz < 6) return null;
  const s = FOCAL / dz;
  return {
    x: VIEW.width / 2 + (x - cam.x) * s,
    y: VIEW.height * 0.44 - (y - cam.y) * s,
    s,
    dz,
  };
}

function ridge(ctx, cam, baseY, amp, color, parallax, seed) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, VIEW.height);
  for (let sx = 0; sx <= VIEW.width; sx += 32) {
    const wx = (sx - VIEW.width / 2) / parallax + cam.x * (1 - parallax * 0.4);
    const h = baseY
      - amp * (0.55 + 0.45 * Math.sin(wx * 0.004 + seed))
      - amp * 0.35 * Math.sin(wx * 0.011 + seed * 2.3);
    ctx.lineTo(sx, h);
  }
  ctx.lineTo(VIEW.width, VIEW.height);
  ctx.closePath();
  ctx.fill();
}

export function drawSky(ctx, cam, time) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height * 0.62);
  g.addColorStop(0, SKY.top);
  g.addColorStop(0.55, SKY.mid);
  g.addColorStop(0.85, SKY.horizon);
  g.addColorStop(1, SKY.low);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // Low sun, just right of centre.
  const sunX = VIEW.width * 0.68;
  const sunY = VIEW.height * 0.30;
  const glow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 150);
  glow.addColorStop(0, SKY.sunCore);
  glow.addColorStop(0.35, SKY.sun);
  glow.addColorStop(1, 'rgba(255, 217, 138, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sunX - 150, sunY - 150, 300, 300);
  ctx.fillStyle = SKY.sunCore;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 26, 0, TAU);
  ctx.fill();

  // Distant ridges, three layers, the farthest the palest.
  ridge(ctx, cam, VIEW.height * 0.47, 70, 'rgba(94, 96, 140, 0.55)', 0.25, 1.3);
  ridge(ctx, cam, VIEW.height * 0.50, 95, 'rgba(74, 74, 110, 0.7)', 0.45, 4.7);
  ridge(ctx, cam, VIEW.height * 0.53, 120, 'rgba(52, 52, 84, 0.85)', 0.7, 8.9);
}

export function drawClouds(ctx, world, cam) {
  ctx.fillStyle = 'rgba(255, 244, 224, 0.85)';
  for (const c of world.clouds) {
    const p = project(c.x, c.y, c.z, cam);
    if (!p || p.dz > DRAW_DIST + 400) continue;
    const w = c.s * p.s;
    if (w < 2) continue;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, w, w * 0.36, 0, 0, TAU);
    ctx.ellipse(p.x - w * 0.5, p.y + w * 0.08, w * 0.6, w * 0.26, 0, 0, TAU);
    ctx.ellipse(p.x + w * 0.55, p.y + w * 0.06, w * 0.65, w * 0.28, 0, 0, TAU);
    ctx.fill();
  }
}

function quad(ctx, a, b, c, d) {
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(c.x, c.y);
  ctx.lineTo(d.x, d.y);
  ctx.closePath();
  ctx.fill();
}

export function drawGround(ctx, world, cam) {
  const startZ = Math.max(0, Math.floor((cam.z + 12) / SEG) * SEG);
  const endZ = cam.z + DRAW_DIST;
  // Far to near: painter's algorithm.
  for (let z = endZ; z >= startZ; z -= SEG) {
    const s0 = world.segAt(z);
    const s1 = world.segAt(z + SEG);
    const z0 = s0.z;
    const z1 = s1.z;
    const fl0 = project(s0.cx - s0.half, s0.floor, z0, cam);
    const fr0 = project(s0.cx + s0.half, s0.floor, z0, cam);
    const fl1 = project(s1.cx - s1.half, s1.floor, z1, cam);
    const fr1 = project(s1.cx + s1.half, s1.floor, z1, cam);
    if (!fl0 || !fr0 || !fl1 || !fr1) continue;
    const wl0 = project(s0.cx - s0.half - 110, s0.floor + s0.wallL, z0, cam);
    const wr0 = project(s0.cx + s0.half + 110, s0.floor + s0.wallR, z0, cam);
    const wl1 = project(s1.cx - s1.half - 110, s1.floor + s1.wallL, z1, cam);
    const wr1 = project(s1.cx + s1.half + 110, s1.floor + s1.wallR, z1, cam);

    // Canyon walls, with rock strata lines so the rock reads as rock.
    if (wl0 && wl1) {
      ctx.fillStyle = s0.field === 0 ? GROUND.wallA : GROUND.wallB;
      quad(ctx, fl0, fl1, wl1, wl0);
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      quad(ctx, fl0, fl1, { x: lerp(fl1.x, wl1.x, 0.35), y: lerp(fl1.y, wl1.y, 0.35) }, { x: lerp(fl0.x, wl0.x, 0.35), y: lerp(fl0.y, wl0.y, 0.35) });
      ctx.strokeStyle = 'rgba(0,0,0,0.16)';
      ctx.lineWidth = 1;
      for (const f of [0.55, 0.8]) {
        ctx.beginPath();
        ctx.moveTo(lerp(fl0.x, wl0.x, f), lerp(fl0.y, wl0.y, f));
        ctx.lineTo(lerp(fl1.x, wl1.x, f), lerp(fl1.y, wl1.y, f));
        ctx.stroke();
      }
    }
    if (wr0 && wr1) {
      ctx.fillStyle = s0.field === 0 ? GROUND.wallB : GROUND.wallA;
      quad(ctx, fr0, fr1, wr1, wr0);
      ctx.strokeStyle = 'rgba(0,0,0,0.16)';
      ctx.lineWidth = 1;
      for (const f of [0.55, 0.8]) {
        ctx.beginPath();
        ctx.moveTo(lerp(fr0.x, wr0.x, f), lerp(fr0.y, wr0.y, f));
        ctx.lineTo(lerp(fr1.x, wr1.x, f), lerp(fr1.y, wr1.y, f));
        ctx.stroke();
      }
    }

    // Valley floor, alternating field tints.
    const onRunway = world.runway && z0 >= world.runway.z0 && z0 <= world.runway.z1;
    if (onRunway) {
      ctx.fillStyle = '#43464f';
    } else if (s0.dry) {
      ctx.fillStyle = s0.field === 0 ? GROUND.fieldDryA : GROUND.fieldDryB;
    } else {
      ctx.fillStyle = s0.field === 0 ? GROUND.fieldA : GROUND.fieldB;
    }
    quad(ctx, fl0, fr0, fr1, fl1);

    // The valley road, with dashes, and the runway markings on the strip.
    if (onRunway) {
      const rw = world.runway;
      const rl = project(rw.x - rw.width / 2, s0.floor + 0.4, z0, cam);
      const rr = project(rw.x + rw.width / 2, s0.floor + 0.4, z0, cam);
      const rl1 = project(rw.x - rw.width / 2, s1.floor + 0.4, z1, cam);
      const rr1 = project(rw.x + rw.width / 2, s1.floor + 0.4, z1, cam);
      if (rl && rr && rl1 && rr1) {
        ctx.fillStyle = '#565b66';
        quad(ctx, rl, rr, rr1, rl1);
        ctx.fillStyle = '#f2ead8';
        const c0 = project(rw.x, s0.floor + 0.5, z0, cam);
        const c1 = project(rw.x, s1.floor + 0.5, z1, cam);
        if (c0 && c1 && Math.floor(z0 / SEG) % 2 === 0) {
          ctx.fillRect(Math.min(c0.x, c1.x) - 1, Math.min(c0.y, c1.y), 2.5, Math.abs(c1.y - c0.y) + 2);
        }
        // Threshold stripes at the runway start.
        if (z0 >= rw.z0 && z0 < rw.z0 + SEG * 2) {
          for (let k = -2; k <= 2; k++) {
            const t0 = project(rw.x + k * 5 - 1.6, s0.floor + 0.5, z0, cam);
            const t1 = project(rw.x + k * 5 - 1.6, s1.floor + 0.5, z1, cam);
            if (t0 && t1) ctx.fillRect(Math.min(t0.x, t1.x), Math.min(t0.y, t1.y), 3, Math.abs(t1.y - t0.y) + 2);
          }
        }
      }
    } else {
      const r0a = project(s0.cx - 5, s0.floor + 0.3, z0, cam);
      const r0b = project(s0.cx + 5, s0.floor + 0.3, z0, cam);
      const r1a = project(s1.cx - 5, s1.floor + 0.3, z1, cam);
      const r1b = project(s1.cx + 5, s1.floor + 0.3, z1, cam);
      if (r0a && r0b && r1a && r1b) {
        ctx.fillStyle = GROUND.road;
        quad(ctx, r0a, r0b, r1b, r1a);
        if (Math.floor(z0 / SEG) % 2 === 0) {
          const d0 = project(s0.cx, s0.floor + 0.4, z0, cam);
          const d1 = project(s1.cx, s1.floor + 0.4, z1, cam);
          if (d0 && d1) {
            ctx.fillStyle = GROUND.roadEdge;
            ctx.fillRect(Math.min(d0.x, d1.x) - 1, Math.min(d0.y, d1.y), 2, Math.abs(d1.y - d0.y) + 1.5);
          }
        }
      }
    }
  }
}

function drawPine(ctx, x, y, h) {
  ctx.fillStyle = '#5a3d24';
  ctx.fillRect(x - h * 0.05, y - h * 0.25, h * 0.1, h * 0.25);
  ctx.fillStyle = '#2e6b34';
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.lineTo(x - h * 0.32, y - h * 0.3);
  ctx.lineTo(x + h * 0.32, y - h * 0.3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#357c3c';
  ctx.beginPath();
  ctx.moveTo(x, y - h * 0.82);
  ctx.lineTo(x - h * 0.24, y - h * 0.18);
  ctx.lineTo(x + h * 0.24, y - h * 0.18);
  ctx.closePath();
  ctx.fill();
}

function drawHouse(ctx, x, y, h) {
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(x - h * 0.3, y - h * 0.45, h * 0.6, h * 0.45);
  ctx.fillStyle = '#a34a32';
  ctx.beginPath();
  ctx.moveTo(x - h * 0.36, y - h * 0.45);
  ctx.lineTo(x, y - h * 0.8);
  ctx.lineTo(x + h * 0.36, y - h * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(x - h * 0.14, y - h * 0.32, h * 0.11, h * 0.11);
  ctx.fillRect(x + h * 0.05, y - h * 0.32, h * 0.11, h * 0.11);
}

function drawTurbine(ctx, x, y, h, time) {
  ctx.strokeStyle = '#e8e8ea';
  ctx.lineWidth = Math.max(1.5, h * 0.04);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - h);
  ctx.stroke();
  const a = time * 0.9;
  ctx.fillStyle = '#f2f2f4';
  for (let k = 0; k < 3; k++) {
    const ang = a + (k * TAU) / 3;
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(x + Math.cos(ang) * h * 0.5, y - h + Math.sin(ang) * h * 0.5);
    ctx.lineTo(x + Math.cos(ang + 0.12) * h * 0.5, y - h + Math.sin(ang + 0.12) * h * 0.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#d8d8dc';
  ctx.beginPath();
  ctx.arc(x, y - h, h * 0.05, 0, TAU);
  ctx.fill();
}

export function drawObjects(ctx, world, cam, time) {
  for (const o of world.objects) {
    const p = project(o.x, o.y, o.z, cam);
    if (!p || p.dz < 10 || p.dz > DRAW_DIST) continue;
    if (p.x < -80 || p.x > VIEW.width + 80 || p.y < -40 || p.y > VIEW.height + 40) continue;
    const h = p.s * 14 * o.s;
    if (h < 2) continue;
    if (o.kind === 'pine') drawPine(ctx, p.x, p.y, h);
    else if (o.kind === 'house') drawHouse(ctx, p.x, p.y, h);
    else if (o.kind === 'barn') {
      ctx.fillStyle = '#8a3b2e';
      ctx.fillRect(p.x - h * 0.32, p.y - h * 0.5, h * 0.64, h * 0.5);
      ctx.fillStyle = '#5e2a20';
      ctx.beginPath();
      ctx.moveTo(p.x - h * 0.36, p.y - h * 0.5);
      ctx.lineTo(p.x, p.y - h * 0.82);
      ctx.lineTo(p.x + h * 0.36, p.y - h * 0.5);
      ctx.closePath();
      ctx.fill();
    } else if (o.kind === 'turbine') drawTurbine(ctx, p.x, p.y, h * 1.6, time + o.z);
    else if (o.kind === 'tower') {
      ctx.strokeStyle = '#7a7f88';
      ctx.lineWidth = Math.max(1.5, h * 0.05);
      ctx.beginPath();
      ctx.moveTo(p.x - h * 0.2, p.y);
      ctx.lineTo(p.x, p.y - h * 0.8);
      ctx.lineTo(p.x + h * 0.2, p.y);
      ctx.stroke();
      ctx.fillStyle = '#9fb8c8';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - h * 0.95, h * 0.26, h * 0.2, 0, 0, TAU);
      ctx.fill();
    } else {
      ctx.fillStyle = '#c8a24a';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - h * 0.18, h * 0.3, h * 0.18, 0, 0, TAU);
      ctx.fill();
    }
  }
}

export function drawTargets(ctx, world, cam, time) {
  for (const t of world.targets) {
    if (t.passed) continue;
    const p = project(t.x, t.y, t.z, cam);
    if (!p || p.dz < 8 || p.dz > DRAW_DIST) continue;
    const rx = t.r * p.s;
    const ry = rx * 0.92;
    if (rx < 2) continue;
    const pulse = 0.75 + 0.25 * Math.sin(time * 4 + t.z);
    const col = t.kind === 'ring' ? `rgba(80, 220, 255, ${pulse})` : `rgba(255, 205, 80, ${pulse})`;
    ctx.lineWidth = clamp(rx * 0.14, 2, 14);
    ctx.strokeStyle = col;
    ctx.shadowColor = t.kind === 'ring' ? '#37b6ff' : '#ffb52e';
    ctx.shadowBlur = clamp(rx * 0.5, 4, 30);
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx, ry, 0, 0, TAU);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.lineWidth = clamp(rx * 0.05, 1, 5);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, rx * 0.82, ry * 0.82, 0, 0, TAU);
    ctx.stroke();
    // Direction chevrons above the ring so the pilot reads it at a glance.
    if (rx > 14) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = `bold ${Math.round(clamp(rx * 0.5, 10, 26))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(t.kind === 'ring' ? '◯' : '✉', p.x, p.y - ry - 8);
    }
  }
}

// The courier plane, chase view from behind and slightly above.
export function drawPlane(ctx, plane, world, cam, time) {
  // Soft shadow on the ground below.
  const ground = world.groundHeight(plane.x, plane.z);
  const sh = project(plane.x, ground + 0.6, plane.z + 8, cam);
  if (sh && sh.dz > 0) {
    const w = clamp(90 * sh.s, 4, 90);
    ctx.fillStyle = 'rgba(10, 16, 10, 0.28)';
    ctx.beginPath();
    ctx.ellipse(sh.x, sh.y, w, w * 0.22, 0, 0, TAU);
    ctx.fill();
  }

  const px = VIEW.width / 2;
  const py = VIEW.height * 0.60 + Math.sin(time * 1.7) * 2;
  const S = 1; // plane drawn at fixed screen size, like a chase camera
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(plane.roll * 0.9 * Math.PI / 180);
  ctx.scale(S, S);

  // Wings: wide, slightly swept, sunlit tops.
  ctx.fillStyle = '#e8542f';
  ctx.beginPath();
  ctx.moveTo(-14, 6);
  ctx.lineTo(-128, 26);
  ctx.lineTo(-128, 40);
  ctx.lineTo(-10, 22);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14, 6);
  ctx.lineTo(128, 26);
  ctx.lineTo(128, 40);
  ctx.lineTo(10, 22);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f6f2e8';
  ctx.beginPath();
  ctx.moveTo(-128, 26);
  ctx.lineTo(-128, 40);
  ctx.lineTo(-96, 36);
  ctx.lineTo(-96, 29);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(128, 26);
  ctx.lineTo(128, 40);
  ctx.lineTo(96, 36);
  ctx.lineTo(96, 29);
  ctx.closePath();
  ctx.fill();

  // Tailplane and fin.
  ctx.fillStyle = '#c73d22';
  ctx.beginPath();
  ctx.moveTo(-8, -34);
  ctx.lineTo(-52, -22);
  ctx.lineTo(-52, -12);
  ctx.lineTo(-8, -18);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(8, -34);
  ctx.lineTo(52, -22);
  ctx.lineTo(52, -12);
  ctx.lineTo(8, -18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8542f';
  ctx.beginPath();
  ctx.moveTo(0, -62);
  ctx.lineTo(-10, -20);
  ctx.lineTo(10, -20);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f6f2e8';
  ctx.font = 'bold 11px sans-serif';
  ctx.textAlign = 'center';
  ctx.save();
  ctx.translate(0, -34);
  ctx.rotate(0);
  ctx.fillText('SKY', 0, 0);
  ctx.restore();

  // Fuselage, seen from the tail: warm cream with an orange stripe.
  ctx.fillStyle = '#f6f2e8';
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 30, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#e8542f';
  ctx.beginPath();
  ctx.ellipse(0, 6, 26, 12, 0, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#2b3a55';
  ctx.beginPath();
  ctx.ellipse(0, -4, 15, 17, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#5d7ea6';
  ctx.beginPath();
  ctx.ellipse(0, -6, 11, 12, 0, 0, TAU);
  ctx.fill();
  // Registration on the tail cone.
  ctx.fillStyle = '#2b3a55';
  ctx.font = 'bold 9px sans-serif';
  ctx.fillText('SKY-01', 0, 22);

  // Wingtip nav lights: red left, green right, blinking white strobe on the tail.
  const blink = Math.sin(time * 6) > 0;
  ctx.fillStyle = '#ff2e2e';
  ctx.beginPath();
  ctx.arc(-128, 33, 4, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#2eff5e';
  ctx.beginPath();
  ctx.arc(128, 33, 4, 0, TAU);
  ctx.fill();
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -60, 3.5, 0, TAU);
    ctx.fill();
  }
  // Exhaust shimmer at high throttle.
  if (plane.throttle > 0.7) {
    ctx.fillStyle = `rgba(255, 190, 90, ${0.25 + 0.2 * Math.sin(time * 31)})`;
    ctx.beginPath();
    ctx.ellipse(0, 30, 8, 12 + Math.random() * 6, 0, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}
