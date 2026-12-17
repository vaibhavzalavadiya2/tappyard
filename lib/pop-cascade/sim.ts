// Pure deterministic Pop Cascade simulation engine (no DOM, no Math.random, no Date).
// Exact rules & physics port from the Pop Cascade Master Spec (Section 6).

import {
  AIM_MAX_X,
  AIM_MIN_X,
  BASE_SLOT_MULTS,
  BASE_SLOT_WIDTHS,
  BR,
  CHAIN_CAP,
  FLOORY,
  GRAV,
  MAX_BALL_SPEED,
  POP_MIN_LIT,
  PR,
  QUOTA,
  RELICS,
  RMAX,
  ROUNDS,
  SLOT_Y,
  SPAWN_Y,
  SUBSTEP_MAX_SEC,
  TALLY_DURATION_SEC,
  WL,
  WR,
} from './constants';
import type { Ball, DropState, Peg, PegType, RelicId, RunState, SlotDef } from './types';

export { BH, BR, BW, FLOORY, PR, QUOTA, RELICS, RMAX, ROUNDS, SLOT_Y, WL, WR } from './constants';

export const clamp = (v: number, a: number, b: number): number =>
  v < a ? a : v > b ? b : v;

export function mulberry(seed: number): () => number {
  let a = seed | 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const lv = (run: RunState, id: RelicId): number => run.relics[id] || 0;

export function slots(run: RunState): SlotDef[] {
  const j = lv(run, 'jack');
  const w = [...BASE_SLOT_WIDTHS];
  const add = Math.min(2, j) * 8;
  w[3] += add * 2;
  w[2] -= add;
  w[4] -= add;
  const m = [...BASE_SLOT_MULTS];
  m[3] = 10 + 5 * j;
  const out: SlotDef[] = [];
  let x = WL;
  for (let i = 0; i < 7; i++) {
    out.push({ x0: x, x1: x + w[i], m: m[i] });
    x += w[i];
  }
  return out;
}

export function layout(run: RunState): void {
  const rd = run.rand;
  const r = run.round;
  const pegs: Peg[] = [];
  const variant = (r - 1) % 3;
  const rows = 10;
  const sp = 36;
  const y0 = 140;
  const dy = 41;

  for (let i = 0; i < rows; i++) {
    const y = y0 + i * dy;
    for (let k = -5; k <= 5; k++) {
      const x = 180 + (i % 2 ? 18 : 0) + k * sp;
      if (x < 34 || x > 326) continue;
      if (variant === 1 && ((x > 108 && x < 142) || (x > 218 && x < 252)) && i > 1 && i < 8) {
        continue; // two open lanes
      }
      if (variant === 2) {
        const dd = Math.hypot(x - 180, (y - 330) * 0.7);
        if (dd < 46) continue; // elliptical hole in the middle
      }
      // Keep bottom corner pegs clear of the (50,500) and (310,500) r=14 bumpers
      if (Math.hypot(x - 50, y - 500) < 28 || Math.hypot(x - 310, y - 500) < 28) {
        continue;
      }
      if (rd() < 0.07) continue;
      pegs.push({ x, y, type: 'blue', lit: false, alive: true, wob: 0, q: false });
    }
  }
  run.pegs = pegs;
  run.bump = [
    { x: 50, y: 500, r: 14 },
    { x: 310, y: 500, r: 14 },
  ];
}

export function assignTypes(run: RunState): void {
  const rd = run.rand;
  const P = run.pegs;
  for (const p of P) {
    p.type = 'blue';
    p.lit = false;
    p.alive = true;
    p.q = false;
  }
  if (P.length === 0) return;
  const place = (t: PegType, count: number) => {
    let n = count;
    let g = 0;
    while (n > 0 && g++ < 200) {
      const p = P[(rd() * P.length) | 0];
      if (p.type === 'blue') {
        p.type = t;
        n--;
      }
    }
  };
  place('orange', 7 + 2 * lv(run, 'orange'));
  place('purple', 3 + lv(run, 'purple'));
  place('green', 1 + 2 * lv(run, 'lucky'));
  place('bomb', 1 + 2 * lv(run, 'bomb'));
}

export function newRun(seed: number, customRand?: () => number): RunState {
  const run: RunState = {
    seed,
    rand: customRand ?? mulberry(seed),
    t: 0,
    round: 0,
    relics: {},
    gold: 0,
    total: 0,
    quota: 0,
    balls: 0,
    state: 'aim',
    ev: [],
    bl: [],
    pegs: [],
    bump: [],
    drop: null,
    tally: null,
    tallyT: 0,
    offer: [],
    stats: { drops: 0, pops: 0, bestDrop: 0, maxChain: 0, rounds: 0 },
    aimX: 180,
  };
  startRound(run);
  return run;
}

export function startRound(run: RunState): void {
  run.round++;
  run.total = 0;
  run.quota = QUOTA[run.round] ?? QUOTA[QUOTA.length - 1];
  run.balls = 4 + lv(run, 'extra');
  layout(run);
  assignTypes(run);
  run.state = 'aim';
  run.bl = [];
  run.drop = null;
  run.ev.push({ k: 'round', round: run.round, quota: run.quota });
}

export function drop(run: RunState, rawX: number): boolean {
  if (run.state !== 'aim' || run.balls <= 0) return false;
  const x = clamp(rawX, AIM_MIN_X, AIM_MAX_X);
  run.aimX = x;
  run.balls--;
  run.stats.drops++;
  run.drop = {
    chips: 0,
    mult: 1,
    hits: 0,
    lit: 0,
    pops: 0,
    popsMax: 1 + lv(run, 'dbl'),
    slotSum: 0,
    landed: 0,
    cq: [],
    cqT: 0,
    chainN: 0,
    splitsLeft: lv(run, 'twin'),
    slotsCache: slots(run),
  };
  run.bl = [
    {
      x,
      y: SPAWN_Y,
      vx: (run.rand() - 0.5) * 24,
      vy: 0,
      alive: true,
      still: 0,
      trail: [],
    },
  ];
  run.state = 'fly';
  run.ev.push({ k: 'drop', x });
  return true;
}

function addMult(d: DropState, v: number): void {
  d.mult = Math.round((d.mult + v) * 100) / 100;
}

function scorePeg(run: RunState, p: Peg, viaPop: boolean): void {
  const d = run.drop;
  if (!d) return;
  switch (p.type) {
    case 'blue':
      d.chips += 3;
      break;
    case 'orange':
      d.chips += 10 + 15 * lv(run, 'orange');
      break;
    case 'purple':
      addMult(d, 1 + lv(run, 'purple'));
      break;
    case 'green':
      if (!viaPop) {
        run.balls++;
        run.ev.push({ k: 'free', x: p.x, y: p.y });
      }
      break;
    case 'bomb':
      d.chips += 6;
      break;
  }
}

export function enqueue(run: RunState, p: Peg, delay: number): void {
  const d = run.drop;
  if (!d || p.q || !p.alive) return;
  p.q = true;
  d.cq.push({ p, t: d.cqT + delay });
  d.cq.sort((a, b) => a.t - b.t);
}

export function explode(run: RunState, p: Peg): void {
  const d = run.drop;
  if (!d || !p.alive || d.chainN >= CHAIN_CAP) return;
  p.alive = false;
  p.lit = false;
  p.q = false;
  d.chips += 4;
  if (p.type !== 'blue' && p.type !== 'bomb') scorePeg(run, p, true);
  addMult(d, 0.1 + 0.1 * lv(run, 'chain'));
  d.chainN++;
  if (d.chainN > run.stats.maxChain) run.stats.maxChain = d.chainN;
  run.ev.push({ k: 'boom', x: p.x, y: p.y, n: d.chainN, type: p.type });
  const rad = p.type === 'bomb' ? 62 : 36;
  for (const o of run.pegs) {
    if (!o.alive || o.q) continue;
    const dd = Math.hypot(o.x - p.x, o.y - p.y);
    if (dd < rad) {
      if (!o.lit) {
        o.lit = true;
        d.lit++;
      }
      enqueue(run, o, 0.045 + dd * 0.0007);
    }
  }
}

function hitPeg(run: RunState, p: Peg, b: Ball): void {
  const d = run.drop;
  if (!d) return;
  d.hits++;
  p.wob = 1;
  const first = !p.lit;
  if (first) {
    p.lit = true;
    d.lit++;
    scorePeg(run, p, false);
  } else {
    d.chips += 1;
  }
  run.ev.push({ k: 'hit', x: p.x, y: p.y, type: p.type, first, hits: d.hits });
  if (first && p.type === 'bomb') {
    p.q = false;
    enqueue(run, p, 0.02);
  }
  if (d.splitsLeft > 0 && run.bl.length < 4) {
    d.splitsLeft--;
    run.bl.push({
      x: b.x,
      y: b.y,
      vx: -b.vx * 0.9 + (run.rand() - 0.5) * 80,
      vy: b.vy * 0.8 - 60,
      alive: true,
      still: 0,
      trail: [],
    });
    run.ev.push({ k: 'split', x: b.x, y: b.y });
  }
}

export function canPop(run: RunState): boolean {
  const d = run.drop;
  return (
    run.state === 'fly' &&
    Boolean(d) &&
    d!.pops < d!.popsMax &&
    d!.lit >= POP_MIN_LIT &&
    run.bl.some((b) => b.alive)
  );
}

export function popRadius(run: RunState): number {
  const lit = run.drop?.lit ?? 0;
  return (70 + Math.min(60, lit * 2.5)) * (1 + 0.35 * lv(run, 'wide'));
}

export function pop(run: RunState): boolean {
  if (!canPop(run) || !run.drop) return false;
  const d = run.drop;
  const b = run.bl.find((ball) => ball.alive);
  if (!b) return false;
  const R = popRadius(run);
  const hits = run.pegs
    .filter((p) => p.alive && p.lit && !p.q && Math.hypot(p.x - b.x, p.y - b.y) < R)
    .sort((a, c) => Math.hypot(a.x - b.x, a.y - b.y) - Math.hypot(c.x - b.x, c.y - b.y));
  d.pops++;
  run.stats.pops++;
  hits.forEach((p, i) => enqueue(run, p, 0.05 + i * 0.035));
  for (const o of run.bl) {
    if (o.alive) {
      o.vy = -470;
      o.vx *= 0.4;
    }
  }
  run.ev.push({ k: 'pop', x: b.x, y: b.y, R, n: hits.length });
  return true;
}

function physics(run: RunState, h: number): void {
  const d = run.drop;
  if (!d) return;
  const sl = d.slotsCache;
  const mg = lv(run, 'magnet');

  for (const b of run.bl) {
    if (!b.alive) continue;
    b.vy += GRAV * h;
    if (mg > 0) {
      let best: Peg | null = null;
      let bd = 110;
      for (const p of run.pegs) {
        if (!p.alive || p.lit || (p.type !== 'orange' && p.type !== 'purple')) continue;
        const dd = Math.hypot(p.x - b.x, p.y - b.y);
        if (dd < bd) {
          bd = dd;
          best = p;
        }
      }
      if (best) {
        b.vx += Math.sign(best.x - b.x) * 520 * mg * h * (1 - bd / 130);
      }
    }

    b.x += b.vx * h;
    b.y += b.vy * h;
    const sp = Math.hypot(b.vx, b.vy);
    if (sp > MAX_BALL_SPEED) {
      b.vx *= MAX_BALL_SPEED / sp;
      b.vy *= MAX_BALL_SPEED / sp;
    }
    if (b.x < WL + BR) {
      b.x = WL + BR;
      b.vx = Math.abs(b.vx) * 0.7;
    }
    if (b.x > WR - BR) {
      b.x = WR - BR;
      b.vx = -Math.abs(b.vx) * 0.7;
    }
    if (b.y < BR) {
      b.y = BR;
      b.vy = Math.abs(b.vy) * 0.5;
    }

    if (b.y < SLOT_Y - 10) {
      for (const p of run.pegs) {
        if (!p.alive) continue;
        const dx = b.x - p.x;
        const dy = b.y - p.y;
        if (Math.abs(dx) > PR + BR || Math.abs(dy) > PR + BR) continue;
        const dist = Math.hypot(dx, dy);
        const m = PR + BR;
        if (dist < m && dist > 0.001) {
          const nx = dx / dist;
          const ny = dy / dist;
          b.x = p.x + nx * m;
          b.y = p.y + ny * m;
          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) {
            b.vx -= 1.72 * vn * nx;
            b.vy -= 1.72 * vn * ny;
            b.vx += (run.rand() - 0.5) * 18;
          }
          if (!p.hitCool || p.hitCool <= 0) {
            p.hitCool = 0.08;
            hitPeg(run, p, b);
          }
        }
      }
      for (const u of run.bump) {
        const dx = b.x - u.x;
        const dy = b.y - u.y;
        const dist = Math.hypot(dx, dy);
        const m = u.r + BR;
        if (dist < m && dist > 0.001) {
          const nx = dx / dist;
          const ny = dy / dist;
          b.x = u.x + nx * m;
          b.y = u.y + ny * m;
          const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) {
            b.vx -= 2.15 * vn * nx;
            b.vy -= 2.15 * vn * ny;
          }
          if (!u.cool || u.cool <= 0) {
            u.cool = 0.1;
            d.chips += 5;
            d.hits++;
            run.ev.push({ k: 'bumper', x: u.x, y: u.y, hits: d.hits });
          }
        }
      }
    } else {
      // Slot dividers
      for (let i = 1; i < sl.length; i++) {
        const bx = sl[i].x0;
        if (b.y > SLOT_Y && Math.abs(b.x - bx) < BR + 2) {
          b.x = bx + Math.sign(b.x - bx || 1) * (BR + 2);
          b.vx *= -0.35;
        }
      }
      if (b.y >= FLOORY) {
        b.y = FLOORY;
        b.vy = -Math.abs(b.vy) * 0.25;
        if (Math.abs(b.vy) < 30) {
          b.alive = false;
          const s = sl.find((slot) => b.x >= slot.x0 && b.x < slot.x1) || sl[3];
          d.slotSum += s.m;
          d.landed++;
          run.ev.push({ k: 'land', x: b.x, m: s.m, idx: sl.indexOf(s) });
        }
      }
    }

    // Stuck assist
    if (sp < 26 && b.y < SLOT_Y - 10) {
      b.still += h;
      b.stuck = (b.stuck || 0) + h;
      if (b.still > 0.5) {
        b.vx += (run.rand() - 0.5) * 220;
        b.vy -= 60;
        b.still = 0;
      }
      if (b.stuck > 1.6) {
        for (const p of run.pegs) {
          if (p.alive && Math.hypot(p.x - b.x, p.y - b.y) < 30) p.alive = false;
        }
        b.stuck = 0;
      }
    } else {
      b.still = 0;
    }
  }
}

export function step(run: RunState, dt: number): void {
  run.t += dt;
  for (const p of run.pegs) {
    if (p.wob > 0) p.wob = Math.max(0, p.wob - dt * 4);
    if (p.hitCool && p.hitCool > 0) p.hitCool -= dt;
  }
  for (const u of run.bump) {
    if (u.cool && u.cool > 0) u.cool -= dt;
  }
  if (run.state === 'fly' && run.drop) {
    const d = run.drop;
    const n = Math.max(1, Math.ceil(dt / SUBSTEP_MAX_SEC));
    const h = dt / n;
    for (let i = 0; i < n; i++) physics(run, h);
    d.cqT += dt;
    while (d.cq.length > 0 && d.cq[0].t <= d.cqT) {
      const next = d.cq.shift();
      if (next) explode(run, next.p);
    }
    for (const b of run.bl) {
      b.trail.push([b.x, b.y]);
      if (b.trail.length > 10) b.trail.shift();
    }
    if (run.bl.every((b) => !b.alive) && d.cq.length === 0) {
      const score = Math.floor(d.chips * d.mult * d.slotSum);
      run.tally = {
        chips: d.chips,
        mult: d.mult,
        slot: d.slotSum,
        score,
        lit: d.lit,
        chain: d.chainN,
        pops: d.pops,
      };
      run.state = 'tally';
      run.tallyT = 0;
      if (score > run.stats.bestDrop) run.stats.bestDrop = score;
      run.ev.push({
        k: 'tally',
        score,
        chips: d.chips,
        mult: d.mult,
        slot: d.slotSum,
        quota: run.quota,
        total: run.total,
      });
    }
  } else if (run.state === 'tally') {
    run.tallyT += dt;
    if (run.tallyT >= TALLY_DURATION_SEC) settle(run);
  }
}

export function settle(run: RunState): void {
  if (!run.tally) return;
  run.total += run.tally.score;
  if (run.total >= run.quota) {
    run.gold += run.balls;
    run.stats.rounds = run.round;
    run.state = 'clear';
    run.ev.push({ k: 'clear', round: run.round, left: run.balls });
    run.offer = makeOffer(run);
  } else if (run.balls <= 0) {
    run.state = 'dead';
    run.ev.push({ k: 'dead' });
  } else {
    assignTypes(run);
    run.state = 'aim';
    run.bl = [];
  }
  run.tally = null;
}

export function makeOffer(run: RunState): RelicId[] {
  const pool = RELICS.filter((r) => lv(run, r.id) < RMAX).map((r) => r.id);
  const out: RelicId[] = [];
  while (out.length < 3 && pool.length > 0) {
    out.push(pool.splice((run.rand() * pool.length) | 0, 1)[0]);
  }
  return out;
}

export function reroll(run: RunState): boolean {
  if (run.gold < 1 || run.state !== 'clear') return false;
  run.gold--;
  run.offer = makeOffer(run);
  return true;
}

export function pick(run: RunState, id: RelicId): boolean {
  if (run.state !== 'clear' || !run.offer.includes(id)) return false;
  run.relics[id] = lv(run, id) + 1;
  if (run.round >= ROUNDS) {
    run.state = 'won';
    run.ev.push({ k: 'won' });
    return true;
  }
  startRound(run);
  return true;
}
