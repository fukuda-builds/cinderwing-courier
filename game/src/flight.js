// Flight model: throttle, pitch, bank-to-turn, stall, fuel, crosswind drift, boost.
// Pure logic (no DOM) so it can be unit-checked in Node.
import { clamp, STALL_SPEED, MAX_SPEED, wrapAngle } from './config.js';

export function newPlane(refits = {}) {
  return {
    x: 0, y: 150, z: 0, heading: 0, pitch: 0, bank: 0,
    speed: 52, throttle: 0.72, vy: 0,
    fuel: refits.tank ? 140 : 100, fuelMax: refits.tank ? 140 : 100,
    hull: 100, stalled: false, boostHeat: 0, prop: 0,
  };
}

// input: {pitch:-1..1 (up positive), bank:-1..1, throttleDelta, boost:bool}
// env:   {windX, windZ, gust}  refits: {tank,hull,prop}
export function stepFlight(p, input, env, refits, dt) {
  p.throttle = clamp(p.throttle + (input.throttleDelta || 0) * dt, 0, 1);
  const thrust = (refits.prop ? 1.18 : 1) * p.throttle * 26;
  const boosting = input.boost && p.fuel > 0 && p.boostHeat < 1;
  p.boostHeat = clamp(p.boostHeat + (boosting ? dt * 0.34 : -dt * 0.22), 0, 1);

  // pitch and bank ease toward the pilot's hands; a stall drops the nose for you
  const targetPitch = input.pitch * 0.42 - (p.stalled ? 0.34 : 0);
  p.pitch += clamp(targetPitch - p.pitch, -dt * 1.5, dt * 1.5);
  const targetBank = input.bank * 0.95;
  p.bank += clamp(targetBank - p.bank, -dt * 2.6, dt * 2.6);

  // airspeed: thrust vs drag vs gravity along the flight path
  const drag = 0.0042 * p.speed * p.speed + p.speed * 0.06;
  let accel = thrust - drag - Math.sin(p.pitch) * 17 + (boosting ? (refits.prop ? 17 : 13) : 0);
  p.speed = clamp(p.speed + accel * dt, 8, MAX_SPEED + (boosting ? 14 : 0));

  p.stalled = p.speed < STALL_SPEED;
  const liftSink = p.stalled ? (STALL_SPEED - p.speed) * 1.15 : 0;
  p.vy = Math.sin(p.pitch) * p.speed - liftSink - Math.abs(p.bank) * 2.4;

  // coordinated turn: bank rolls into heading, slower when fast
  p.heading = wrapAngle(p.heading + Math.sin(p.bank) * 0.62 * (46 / Math.max(30, p.speed)) * dt);

  const gust = Math.sin(env.time * 0.9 + p.z * 0.002) * env.gust;
  const windX = env.windX + gust;
  p.x += (Math.sin(p.heading) * Math.cos(p.pitch) * p.speed + windX) * dt;
  p.z += (Math.cos(p.heading) * Math.cos(p.pitch) * p.speed + env.windZ) * dt;
  p.y += p.vy * dt;
  if (p.y > 520) { p.y = 520; p.vy = Math.min(p.vy, 0); }

  const burn = (0.16 + p.throttle * 0.52 + (boosting ? 0.85 : 0)) * dt;
  p.fuel = Math.max(0, p.fuel - burn);
  if (p.fuel <= 0) p.throttle = Math.max(0, p.throttle - dt * 0.8);
  p.prop += dt * (6 + p.throttle * 46 + (boosting ? 18 : 0));
  p.windXNow = windX;
  return { boosting, gust };
}

export function damage(p, amount, refits) {
  const dealt = amount * (refits.hull ? 0.55 : 1);
  p.hull = clamp(p.hull - dealt, 0, 100);
  return dealt;
}

// Grade a runway touchdown 0..1000 from alignment, descent, speed and centreline.
export function gradeLanding(p, runway) {
  const align = clamp(1 - Math.abs(wrapAngle(p.heading)) / 0.5, 0, 1);
  const descent = clamp(1 - Math.abs(Math.min(0, p.vy)) / 9, 0, 1);
  const speed = clamp(1 - Math.abs(p.speed - 38) / 34, 0, 1);
  const centre = clamp(1 - Math.abs(p.x - runway.x) / runway.halfW, 0, 1);
  const bank = clamp(1 - Math.abs(p.bank) / 0.6, 0, 1);
  const total = Math.round(1000 * (align * 0.24 + descent * 0.30 + speed * 0.20 + centre * 0.18 + bank * 0.08));
  const word = total >= 880 ? 'GREASED IT' : total >= 700 ? 'SMOOTH' : total >= 480 ? 'FIRM' : total >= 260 ? 'ROUGH' : 'CRUNCHY';
  return { total, word, align, descent, speed, centre, bank };
}
