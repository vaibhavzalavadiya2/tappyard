import { PATANG_CONFIG as C } from './config';
import type { PatangSimulationState, Point2D, RivalState } from './types';

const limit = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

// Coordinates are in arena units. The line paid out by the flyer is independent
// of the remaining string strength (kite.s) and the stored whip bonus.
export function handOffset(y: number, pulling: boolean, recoil: number) {
  const angle = limit((y - 220) * 0.003, -0.55, 0.25) - (pulling ? 0.35 : 0);
  return { x: 14 - recoil * 4.5, y: -30 + angle * 14 + recoil * 3 };
}

export const leanAngle = (pulling: boolean, recoil: number) =>
  pulling || recoil > 0.15 ? -0.18 * Math.max(0.6, recoil) : 0.04;

export function hand(state: PatangSimulationState, rival?: RivalState): Point2D {
  const pulling = rival ? rival.tactic === 'pulling' || rival.tactic === 'windup'
    : state.cooldown > 0.14 || state.dashTimer > 0;
  const recoil = rival ? (rival.tactic === 'pulling' ? 0.85 : 0) : state.pullRecoil;
  const offset = handOffset((rival ?? state.player).y, pulling, recoil);
  const theta = leanAngle(pulling, recoil);
  const x = offset.x + (rival ? 2 : 0);
  const rotatedX = Math.cos(theta) * x - Math.sin(theta) * offset.y;
  return {
    x: rival ? rival.spec.ax - rotatedX : C.AX - 6 + rotatedX,
    y: C.GY - 4 + Math.sin(theta) * x + Math.cos(theta) * offset.y,
  };
}

// Guide input sets the intended direction. Air drag limits acceleration and
// the firki feeds line towards that range. A slack string can never push.
export function fly(state: PatangSimulationState, target: Point2D, dt: number, rival?: RivalState) {
  const k = rival ?? state.player;
  const anchor = hand(state, rival);
  const loose = rival ? rival.tactic === 'dheel' : state.dheelActive;
  const pull = rival ? Number(rival.tactic === 'pulling') : Math.max(state.pullRecoil, Number(state.dashTimer > 0));
  const reach = Math.hypot(target.x - anchor.x, target.y - anchor.y);
  const desired = Math.max(14, reach + (loose ? 22 : -2) - 22 * pull);
  const speed = rival ? 152 : 390;
  const response = rival ? C.RIVAL_FOLLOW_RATE : C.PLAYER_FOLLOW_RATE;
  const { minX, maxX, minY, maxY } = C.KITE_CLAMP;
  const initialLength = k.lineLength || Math.hypot(k.x - anchor.x, k.y - anchor.y);
  k.lineLength = initialLength;
  // Small semi-implicit steps keep the elastic response stable on slow phones.
  const count = Math.ceil(dt * 120);
  const h = dt / count;
  for (let i = 0; i < count; i++) {
    const dx = k.x - anchor.x, dy = k.y - anchor.y;
    const distance = Math.max(1, Math.hypot(dx, dy));
    const nx = dx / distance, ny = dy / distance;
    k.lineLength += limit((desired - k.lineLength) * 11, -speed, speed) * h;
    const radial = k.vx * nx + k.vy * ny;
    const extension = distance - k.lineLength;
    const strain = extension > 0 ? limit(extension * 54 + radial * 4, 0, 1550) : 0;
    const load = limit(0.24 + extension * 0.045 + strain / 2800 + pull * 0.45, 0, 1);
    k.tension += (load - k.tension) * (1 - Math.exp(-12 * h));

    const breeze = state.windX * (rival ? C.WIND_RIVAL_SCALE : C.WIND_PLAYER_SCALE);
    const wind = breeze * (loose ? 5.7 : 2.7) * (1.23 - k.y / 650);
    const lift = Math.abs(wind) * 0.35 + Math.sin(state.time * 3 + k.seed) * 9;
    const steer = response * (loose ? 0.78 : 1.25) * (1 + pull * 0.55);
    const u = (target.x - k.x) * steer + wind;
    const v = (target.y - k.y) * steer - lift;
    const factor = Math.min(1, (speed + 105 * pull) / Math.max(1, Math.hypot(u, v)));
    const drag = loose ? 9 : 16;
    k.vx += ((u * factor - k.vx) * drag - strain * nx) * h;
    k.vy += ((v * factor - k.vy) * drag - strain * ny) * h;
    k.x = limit(k.x + k.vx * h, minX, maxX);
    k.y = limit(k.y + k.vy * h, minY, maxY);
    if (k.x === minX || k.x === maxX) k.vx = 0;
    if (k.y === minY || k.y === maxY) k.vy = 0;
    const bank = limit((k.vx - wind * 0.6) * 0.0032 - nx * pull * 0.35 +
      Math.sin(state.time * 5 + k.seed) * (loose ? 0.17 : 0.045), -0.85, 0.85);
    k.bankAngle += (bank - k.bankAngle) * (1 - Math.exp(-C.BANK_RESPONSE * h));
    const tail = limit(state.windX * 0.32 - k.vx * 0.065 + k.bankAngle * 14, -20, 20);
    k.tailBend += (tail - k.tailBend) * (1 - Math.exp(-6 * h));
  }
  if (!rival) {
    const rate = limit((initialLength - k.lineLength) / dt / 8, -24, 24);
    state.spoolSpeed += (rate - state.spoolSpeed) * (1 - Math.exp(-18 * dt));
    state.spoolAngle += state.spoolSpeed * dt;
  }
}

// One quadratic from raised hand to bridle for both drawing and Pecha tests.
export function lineCurve(state: PatangSimulationState, rival?: RivalState) {
  const a = hand(state, rival);
  const k = rival ?? state.player;
  const b = { x: k.x + (a.x - k.x) * 0.045, y: k.y + (a.y - k.y) * 0.045 };
  const span = Math.hypot(b.x - a.x, b.y - a.y);
  const slack = Math.max(0, k.lineLength - span / 0.955);
  const bend = Math.min(1, span / 140) * (1 - k.tension);
  const c = {
    x: (a.x + b.x) / 2 + state.windX * bend * 0.68,
    y: (a.y + b.y) / 2 + bend * (15 + Math.min(38, slack * 1.25)),
  };
  return { a, b, c };
}

export type LineCurve = ReturnType<typeof lineCurve>;

export function linePoint({a, b, c}: LineCurve, t: number) {
  const u = 1 - t;
  return { x: u*u*a.x + 2*u*t*c.x + t*t*b.x, y: u*u*a.y + 2*u*t*c.y + t*t*b.y };
}

export function nearestLine(state: PatangSimulationState) {
  let best: Point2D | undefined;
  let distance = Infinity;
  for (const r of state.rivals) {
    if (!r.alive) continue;
    const pt = linePoint(lineCurve(state, r), 0.64);
    const d = Math.hypot(pt.x - state.player.x, pt.y - state.player.y);
    if (d < distance) { distance = d; best = pt; }
  }
  return best;
}
