// Skyline Courier — the flight model. One job: turn throttle, pitch and bank
// into position, speed, fuel and damage, with stalls, gusts and ground contact.

import { PLANE } from './config.js';
import { clamp, lerp } from './random.js';

export class Plane {
  constructor(world) {
    this.world = world;
    this.reset();
  }

  reset() {
    const w = this.world;
    this.x = w.centerX(0);
    this.y = w.floorY(0) + 46;
    this.z = 0;
    this.speed = 62;
    this.throttle = 0.55;
    this.pitch = 0; // degrees, + nose up
    this.roll = 0; // degrees, + right bank
    this.heading = 0; // degrees off the valley line, + right
    this.vy = 0;
    this.fuel = 100;
    this.damage = 0;
    this.gust = 0; // current lateral wind push
    this.gustTarget = 0;
    this.gustTimer = 0;
    this.stalled = false;
    this.onGround = false;
  }

  update(dt, input, wind, time) {
    const w = this.world;
    // Throttle: Shift/E speeds up, Ctrl/Q slows down, mouse click is boost.
    if (input.throttleUp()) this.throttle = clamp(this.throttle + dt * 0.55, 0, 1);
    if (input.throttleDown()) this.throttle = clamp(this.throttle - dt * 0.7, 0, 1);

    // Bank and pitch ease toward the pilot's input — the plane answers at
    // every speed, but it answers softer when it is slow.
    const authority = 0.45 + 0.55 * clamp((this.speed - PLANE.minSpeed) / 90, 0, 1);
    const rollTarget = input.roll() * PLANE.maxRoll;
    const pitchTarget = input.pitch() * PLANE.maxPitch;
    this.roll = lerp(this.roll, rollTarget, clamp(dt * 3.2 * authority, 0, 1));
    this.pitch = lerp(this.pitch, pitchTarget, clamp(dt * 2.6 * authority, 0, 1));

    // Banking turns the plane: heading follows roll.
    this.heading += (this.roll / PLANE.maxRoll) * PLANE.turnRate * dt * authority;
    this.heading = clamp(this.heading, -38, 38);

    // Speed chases the throttle setting; drag grows with the square of speed.
    const targetSpeed = PLANE.minSpeed + this.throttle * (PLANE.maxSpeed - PLANE.minSpeed);
    const drag = 1 + 0.9 * Math.pow(this.speed / PLANE.maxSpeed, 2);
    this.speed = lerp(this.speed, targetSpeed, clamp(dt * 0.35 / drag, 0, 1));

    // Wind gusts: a slow random walk that shoves the plane sideways.
    this.gustTimer -= dt;
    if (this.gustTimer <= 0) {
      this.gustTimer = 1.2 + Math.random() * 1.8;
      this.gustTarget = (Math.random() * 2 - 1) * wind * 26;
    }
    this.gust = lerp(this.gust, this.gustTarget, clamp(dt * 0.8, 0, 1));

    // Vertical speed: pitch lifts, a slow wing stalls and sinks.
    this.stalled = this.speed < PLANE.minSpeed + 6;
    const climb = Math.sin(this.pitch * Math.PI / 180) * this.speed * 0.32;
    const stallSink = this.stalled ? (PLANE.minSpeed + 6 - this.speed) * 0.55 : 0;
    const vyTarget = clamp(climb, -PLANE.sinkRate, PLANE.climbRate) - stallSink;
    this.vy = lerp(this.vy, vyTarget, clamp(dt * 1.8, 0, 1));

    // Advance along the valley; heading and gusts move us sideways.
    const fwd = this.speed * 0.514 * dt; // knots-ish to m/s
    this.z += Math.cos(this.heading * Math.PI / 180) * fwd;
    this.x += Math.sin(this.heading * Math.PI / 180) * fwd + this.gust * dt;
    this.y += this.vy * dt;

    // Fuel burns with throttle; a dry tank means gliding down.
    const burn = PLANE.fuelBurnIdle + this.throttle * PLANE.fuelBurn;
    this.fuel = Math.max(0, this.fuel - burn * dt);
    if (this.fuel <= 0 && this.throttle > 0) this.throttle = 0;

    // Ground contact: the valley floor and the canyon walls are solid.
    const ground = w.groundHeight(this.x, this.z);
    if (this.y <= ground + 1.5) {
      this.y = ground + 1.5;
      this.onGround = true;
    } else {
      this.onGround = false;
    }
    return ground;
  }

  // True when the plane is rolling on the runway strip, slow and level.
  landingQuality(runway) {
    if (!runway) return null;
    if (this.z < runway.z0 || this.z > runway.z1) return null;
    if (Math.abs(this.x - runway.x) > runway.width / 2 - 2) return null;
    const ground = this.world.groundHeight(this.x, this.z);
    if (this.y > ground + 4) return null;
    if (this.speed > 96 || Math.abs(this.roll) > 12 || Math.abs(this.vy) > 6) return 'hard';
    return 'good';
  }

  addDamage(amount) {
    this.damage = clamp(this.damage + amount, 0, PLANE.maxDamage);
    return this.damage >= PLANE.maxDamage;
  }
}
