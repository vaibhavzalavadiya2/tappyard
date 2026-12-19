import { GATE_RANGE, height, sample, type Surface, type Track } from './track';

export const STEP = 1 / 120;
export const RADIUS = 0.36;
export const HALF_BASE = 0.82;
const DROP = 0.5;
export const GRAVITY = 19;
const SPRING = 390;
const DAMPING = 20;
const INERTIA = 0.78;
const grip = { asphalt: 1, steel: 0.85, paint: 0.49 };
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));
export const signed = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export type Controls = { gas: boolean; brake: boolean };
export type Crash = 'Missed the roof' | 'Bad landing' | 'Rider down' | 'Hit cargo' | 'Gate closed';
export type Wheel = { x: number; y: number; spin: number; compression: number; contact: boolean };

function wheel(x: number): Wheel {
  return { x, y: RADIUS, spin: 0, compression: GRAVITY / (2 * SPRING), contact: true };
}

export type Bike = ReturnType<typeof createBike>;
export function createBike(x = 0) {
  return {
    x, y: DROP + RADIUS - GRAVITY / (2 * SPRING), vx: 0, vy: 0,
    angle: 0, omega: 0, rear: wheel(x-HALF_BASE), front: wheel(x+HALF_BASE),
    grade: 0, surface: 'asphalt' as Surface, throttle: 0, braking: 0,
    time: 0, wheelie: 0, stoppie: 0, air: 0, bestWheelie: 0, finished: false,
    takeoff: 0, jumps: 0, flips: 0, perfect: 0, landedAt: -10,
    result: '', crash: null as Crash | null, openGate: -1, openedAt: -1,
  };
}

// World units are metres, Y up. Each wheel is a sprung contact on a single
// rigid chassis. Normal forces act at the contact point, giving independent
// compression and pitch response even when the wheels straddle two slopes.
function contact(b: Bike, w: Wheel, side: number, track: Track) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  const dx = side * HALF_BASE * c + DROP * s;
  const dy = side * HALF_BASE * s - DROP * c;
  w.x = b.x + dx;
  w.y = b.y + dy;
  const road = sample(track, w.x);
  const grade = road?.grade ?? 0;
  const ny = 1 / Math.hypot(1, grade), nx = -grade * ny;
  const penetration = road ? RADIUS - (w.y - height(road, w.x)) * ny : 0;
  const normalSpeed = nx * (b.vx - b.omega * dy) + ny * (b.vy + b.omega * dx);
  w.compression = clamp(penetration, 0, 0.21);
  w.contact = penetration > 0;
  w.y += w.compression;
  const force = w.contact ? clamp(SPRING * penetration - DAMPING * normalSpeed, 0, 245) : 0;
  return { nx, ny, grade, penetration, force, moment: force * (dx * ny - dy * nx), surface: road?.surface };
}

// Obstacles use the same authored bounds as their 3D models. At 120 Hz the
// maximum movement per step is smaller than a tire radius.
function obstacles(b: Bike, track: Track, headX: number, headY: number) {
  for (const o of track.obstacles ?? []) {
    const distance = o.x-b.x;
    if (distance < -3 || distance > GATE_RANGE) continue;
    if (o.kind === 'gate') {
      if (distance < 0 || b.openGate === o.x) continue;
      if (Math.round(b.vx*3.6) <= o.limit) {
        b.openGate = o.x;
        b.openedAt = b.time;
      } else if (Math.max(b.front.x+RADIUS, headX+0.23) >= o.x-0.14) {
        b.crash = 'Gate closed';
      }
    } else if (Math.abs(distance) < 3) {
      const hit = (x: number, y: number, r: number) => {
        const dx = Math.max(0, Math.abs(x-o.x)-o.width/2);
        const dy = Math.max(0, o.bottom-y, y-o.bottom-o.height);
        return dx*dx+dy*dy <= r*r;
      };
      if (hit(b.front.x,b.front.y,RADIUS) || hit(b.rear.x,b.rear.y,RADIUS) ||
          hit(b.x,b.y,0.48) || hit(headX,headY,0.23)) b.crash = 'Hit cargo';
    }
    if (b.crash) return;
  }
}

export function stepBike(b: Bike, track: Track, input: Controls, boost = false) {
  if (b.finished || b.crash) return;
  const dt = STEP;
  b.time += dt;
  const rear = contact(b, b.rear, -1, track);
  const front = contact(b, b.front, 1, track);
  const grounded = b.front.contact || b.rear.contact;
  const headX = b.x + 0.1*Math.cos(b.angle) - 0.78*Math.sin(b.angle);
  const headY = b.y + 0.1*Math.sin(b.angle) + 0.78*Math.cos(b.angle);
  const roof = sample(track,headX);
  obstacles(b,track,headX,headY);
  if (b.crash) return;
  // A wheel entering the side of a deck cannot push off its top surface.
  // Reject the impact before applying a spring force from inside the wall.
  if (b.y < -2.4 || (grounded && b.y < 0.12) || Math.max(front.penetration,rear.penetration)>0.49) {
    b.crash = 'Missed the roof';
    return;
  }
  if (roof && headY - 0.22 <= height(roof,headX)) {
    b.crash = 'Rider down';
    return;
  }
  const gas = input.gas && !input.brake;
  b.throttle += (Number(gas || (boost && grounded && !input.brake)) - b.throttle) * dt * 15;
  b.braking += (Number(input.brake) - b.braking) * dt * 19;

  let ax = rear.force * rear.nx + front.force * front.nx;
  let ay = rear.force * rear.ny + front.force * front.ny - GRAVITY;
  let torque = rear.moment + front.moment;
  if (grounded) {
    const drive = b.rear.contact ? rear : front;
    b.surface = drive.surface ?? 'asphalt';
    b.grade = Math.atan(b.rear.contact && b.front.contact ? (rear.grade + front.grade) / 2 : drive.grade);
    if (b.air > 0.14) {
      const error = Math.abs(signed(b.angle - b.grade));
      if (error > 1.06 || (error > 0.58 && Math.abs(b.omega) > 5.5)) {
        b.crash = 'Bad landing';
        return;
      }
      // Only bank completed turns after the first safe tire contact.
      const rotation = b.angle - b.takeoff;
      const flips = Math.round(Math.abs(rotation) / (2 * Math.PI));
      const clean = error < 0.23 && Math.abs(b.omega) < 2.3;
      b.jumps++;
      b.flips += flips;
      b.perfect += Number(clean);
      b.landedAt = b.time;
      b.result = flips ? (clean ? 'Perfect ' : '') + (rotation > 0 ? 'backflip' : 'frontflip')
        : clean ? 'Perfect landing' : 'Landed';
      b.angle = signed(b.angle);
      b.omega *= 0.28;
      b.vx *= clean ? 1 : 0.84;
      b.vy *= 0.53;
    }
    const traction = grip[b.surface];
    // Apply a grounded thrust along the deck at the centre of mass. Keep
    // the rider's pitch controls separate so a boost never forces a flip.
    if (boost && b.rear.contact && !input.brake) {
      const thrust = Math.max(0, 28-b.vx) * 0.68 * traction;
      ax += thrust * drive.ny;
      ay -= thrust * drive.nx;
    }
    const engine = b.rear.contact ? b.throttle * 13.6 * traction : 0;
    const brake = Math.min(b.vx / dt, b.braking * 22 * traction);
    const resistance = Math.min(b.vx / dt, 0.8 + 0.026 * b.vx ** 2);
    const force = engine - brake - resistance;
    ax += force * drive.ny;
    ay -= force * drive.nx;
    // Weight transfer plus drive torque. The rider leans forward as speed
    // builds, and covers the rear brake near the balance point.
    const pitch = signed(b.angle - b.grade);
    const lift = engine * (1.19 - 0.05 * b.vx);
    torque += force * 0.82 + lift - brake * 0.045 - Math.sin(pitch) * 24 - 5.7 * b.omega;
    b.air = 0;
  } else {
    if (b.air === 0) b.takeoff = b.angle;
    b.air += dt;
    // Give the player a moment to lift off the pedal. A released bike
    // damps rotation and trims toward the nearest wheels-down attitude.
    const turn = Number(gas) - Number(input.brake);
    if (b.air > 0.09 && turn) torque = turn * 19 - 1.65 * b.omega;
    else torque = -8 * b.omega - 20 * Math.sin(b.angle);
  }

  b.vx = clamp(b.vx + ax * dt, 0, 28);
  b.vy += ay * dt;
  b.omega = clamp(b.omega + torque / INERTIA * dt, -9, 9);
  b.angle += b.omega * dt;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  const roll = Math.hypot(b.vx, b.vy) / RADIUS;
  b.rear.spin -= dt * (roll + b.throttle * (1 - grip[b.surface]) * 18);
  b.front.spin -= dt * roll;
  b.wheelie = b.rear.contact && !b.front.contact && b.angle - b.grade > 0.12 ? b.wheelie + dt : 0;
  b.stoppie = b.front.contact && !b.rear.contact && b.angle - b.grade < -0.1 ? b.stoppie + dt : 0;
  b.bestWheelie = Math.max(b.bestWheelie, b.wheelie);
  if (b.x >= track.finish && grounded) b.finished = true;
}
