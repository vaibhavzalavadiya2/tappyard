// Pure geometry, timing, simulation, storage & seasonal date helpers (no DOM dependencies)

import { PATANG_CONFIG } from './config';
import type {
  ActiveDuel,
  KiteEntity,
  PatangLevel,
  PatangParticle,
  PatangSimulationState,
  PatangStorageV1,
  PatangWordPop,
  Point2D,
  RivalSpec,
  RivalState,
} from './types';

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Segment intersection test between (a->b) and (c->d). */
export function segHit(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
): Point2D | null {
  const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx);
  if (Math.abs(d) < 1e-9) return null;
  const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d;
  const u = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d;
  if (t < 0 || t > 1 || u < 0 || u > 1) return null;
  return { x: ax + t * (bx - ax), y: ay + t * (by - ay) };
}

/** Timing gauge marker in 0..1. */
export function markerAt(clock: number, speed: number): number {
  return 0.5 + 0.5 * Math.sin(clock * speed * 3);
}

/** Outer green timing zone check. */
export function inZone(m: number, c: number, zone: number): boolean {
  return Math.abs(m - c) <= zone / 2;
}

/** Center golden critical zone check inside green sweet spot. */
export function inPerfectZone(m: number, c: number, zone: number): boolean {
  return Math.abs(m - c) <= (zone * PATANG_CONFIG.PERFECT_CORE_RATIO) / 2;
}

/** Star threshold rule (>=70% -> 3, >=40% -> 2, else 1). */
export function starsFor(left: number): 1 | 2 | 3 {
  return left >= 70 ? 3 : left >= 40 ? 2 : 1;
}

export function windAt(t: number): number {
  return Math.sin(t * 0.6) * 28 + Math.sin(t * 1.7) * 12;
}

export function makeJitter(seed: number): number[] {
  const out: number[] = [];
  let x = (seed * 1664525 + 1013904223) >>> 0;
  for (let i = 0; i < 8; i++) {
    x = (x * 1664525 + 1013904223) >>> 0;
    out.push(((x % 200) / 100 - 1) * 1.35);
  }
  return out;
}

export function createPlayerKite(): KiteEntity {
  return {
    x: PATANG_CONFIG.PLAYER_START_X,
    y: PATANG_CONFIG.PLAYER_START_Y,
    vx: 0,
    vy: 0,
    s: PATANG_CONFIG.PLAYER_MAX_STRING,
    maxS: PATANG_CONFIG.PLAYER_MAX_STRING,
    cut: false,
    cutVx: 0,
    cutVy: 0,
    cutRot: 0,
    cutSpin: 0,
    alpha: 1,
    seed: 101,
    jitter: makeJitter(101),
  };
}

export function createRivalState(spec: RivalSpec, index: number): RivalState {
  const seed = 307 + index * 97;
  return {
    index,
    spec,
    alive: true,
    x: clamp(spec.hx, PATANG_CONFIG.KITE_CLAMP.minX, PATANG_CONFIG.KITE_CLAMP.maxX),
    y: clamp(spec.hy, PATANG_CONFIG.KITE_CLAMP.minY, PATANG_CONFIG.KITE_CLAMP.maxY),
    vx: 0,
    vy: 0,
    s: spec.S,
    maxS: spec.S,
    cut: false,
    cutVx: 0,
    cutVy: 0,
    cutRot: 0,
    cutSpin: 0,
    alpha: 1,
    seed,
    jitter: makeJitter(seed),
  };
}

export function createInitialSimulation(level: PatangLevel): PatangSimulationState {
  return {
    levelIndex: level.id,
    level,
    time: 0,
    clock: 0,
    player: createPlayerKite(),
    target: { x: PATANG_CONFIG.PLAYER_START_X, y: PATANG_CONFIG.PLAYER_START_Y },
    rivals: level.rivals.map((spec, idx) => createRivalState(spec, idx)),
    duels: [],
    gust: {
      active: false,
      x: 180,
      y: 160,
      vx: 16,
      vy: -6,
      radius: 17,
      spawnTimer: PATANG_CONFIG.GUST_SPAWN_SEC,
      phase: 0,
    },
    combo: 0,
    perfectPulls: 0,
    score: 0,
    zoneCenter: 0.5,
    cooldown: 0,
    hitStopTimer: 0,
    shakeTimer: 0,
    flashTimer: 0,
    flashColor: PATANG_CONFIG.PALETTE.gold,
    stringFlashTimer: 0,
    outcome: 'none',
    lockTimer: 0,
    particles: [],
    words: [],
  };
}

export function clampPlayerTarget(x: number, y: number): Point2D {
  const { minX, maxX, minY, maxY } = PATANG_CONFIG.PLAYER_TARGET_CLAMP;
  return { x: clamp(x, minX, maxX), y: clamp(y, minY, maxY) };
}

export interface StepSimEvents {
  kheenchHit?: boolean;
  kheenchMiss?: boolean;
  gustCaught?: boolean;
  cutsCount: number;
  playerCut: boolean;
  duelStarted: boolean;
  enteredResult?: 'win' | 'lose';
}

function addParticle(list: PatangParticle[], p: PatangParticle): void {
  if (list.length < 220) list.push(p);
}

function addWordPop(list: PatangWordPop[], w: PatangWordPop): void {
  if (list.length < 20) list.push(w);
}

export function triggerKheench(
  state: PatangSimulationState,
  rng: () => number = Math.random,
): { acted: boolean; hit: boolean } {
  if (state.outcome !== 'none' || state.duels.length === 0 || state.cooldown > 0) {
    return { acted: false, hit: false };
  }

  state.cooldown = PATANG_CONFIG.KHEENCH_COOLDOWN_SEC;
  const marker = markerAt(state.clock, state.level.speed);
  const hit = inZone(marker, state.zoneCenter, state.level.zone);

  if (hit) {
    const isLivePlay = state.time > 0;
    const isPerfect = isLivePlay && inPerfectZone(marker, state.zoneCenter, state.level.zone);
    const comboBonus = isLivePlay && state.combo >= 1 ? Math.min(20, state.combo * 5) : 0;
    const primaryDmg =
      PATANG_CONFIG.KHEENCH_DAMAGE +
      comboBonus +
      (isPerfect ? PATANG_CONFIG.PERFECT_CRIT_BONUS : 0);

    // Target primary crossing rival closest to snapping
    let chosenDuel = state.duels[0];
    let lowestS = state.rivals[chosenDuel.rivalIndex]?.s ?? Infinity;
    for (const d of state.duels) {
      const r = state.rivals[d.rivalIndex];
      if (r && r.s < lowestS) {
        lowestS = r.s;
        chosenDuel = d;
      }
    }

    const primaryRival = state.rivals[chosenDuel.rivalIndex];
    if (primaryRival && primaryRival.alive) {
      primaryRival.s = Math.max(0, primaryRival.s - primaryDmg);
    }

    // Multi-cross splash damage when slicing across 2+ rival strings simultaneously
    let secondaryHits = 0;
    for (const d of state.duels) {
      if (d === chosenDuel) continue;
      const other = state.rivals[d.rivalIndex];
      if (other && other.alive) {
        other.s = Math.max(0, other.s - Math.round(primaryDmg * 0.72));
        secondaryHits += 1;
        for (let i = 0; i < 8; i++) {
          const ang = (Math.PI * 2 * i) / 8 + rng() * 0.35;
          const spd = 55 + rng() * 110;
          addParticle(state.particles, {
            x: d.hitPoint.x,
            y: d.hitPoint.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            life: 0.35 + rng() * 0.16,
            maxLife: 0.52,
            size: 2.2 + rng() * 2,
            color: PATANG_CONFIG.PALETTE.gold,
            rot: ang,
            spin: (rng() - 0.5) * 9,
            kind: 'spark',
          });
        }
      }
    }

    if (isPerfect) {
      state.perfectPulls += 1;
      state.player.s = clamp(
        state.player.s + PATANG_CONFIG.PERFECT_HEAL_PCT,
        0,
        state.player.maxS,
      );
      state.hitStopTimer = Math.max(state.hitStopTimer, PATANG_CONFIG.HIT_STOP_SEC * 0.8);
      state.flashTimer = 0.16;
      state.flashColor = PATANG_CONFIG.PALETTE.gold;
    }

    state.combo += 1;
    state.score +=
      (isPerfect ? 160 : 100) * state.combo + secondaryHits * 110;
    state.zoneCenter =
      PATANG_CONFIG.ZONE_CENTER_MIN +
      rng() * (PATANG_CONFIG.ZONE_CENTER_MAX - PATANG_CONFIG.ZONE_CENTER_MIN);
    state.shakeTimer = isPerfect
      ? PATANG_CONFIG.SHAKE_DURATION_SEC * 1.15
      : PATANG_CONFIG.SHAKE_DURATION_SEC;

    const pt = chosenDuel.hitPoint;
    const burstCount = isPerfect ? 22 : 14;
    for (let i = 0; i < burstCount; i++) {
      const ang = (Math.PI * 2 * i) / burstCount + rng() * 0.4;
      const spd = (isPerfect ? 85 : 70) + rng() * 145;
      addParticle(state.particles, {
        x: pt.x,
        y: pt.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.44 + rng() * 0.2,
        maxLife: 0.65,
        size: (isPerfect ? 3 : 2.5) + rng() * 2.5,
        color:
          isPerfect || i % 2 === 0
            ? PATANG_CONFIG.PALETTE.gold
            : PATANG_CONFIG.PALETTE.cream,
        rot: ang,
        spin: (rng() - 0.5) * 10,
        kind: 'spark',
      });
    }

    const popLabel =
      secondaryHits > 0
        ? 'DOUBLE KHEENCH!'
        : isPerfect
          ? state.combo >= 2
            ? `PERFECT x${state.combo}!`
            : 'PERFECT KHEENCH!'
          : state.combo >= 3
            ? `KHEENCH! x${state.combo}`
            : 'KHEENCH!';

    addWordPop(state.words, {
      text: popLabel,
      x: clamp(pt.x, 70, PATANG_CONFIG.LOGICAL_WIDTH - 70),
      y: clamp(pt.y - 16, 48, 320),
      vy: -44,
      life: 0.9,
      maxLife: 0.9,
      color: isPerfect ? PATANG_CONFIG.PALETTE.turmeric : PATANG_CONFIG.PALETTE.chili,
      scale: isPerfect ? 1.16 : 1.08,
    });
    state.lastPullKind =
      secondaryHits > 0 ? 'multi' : isPerfect ? 'perfect' : 'normal';
    return { acted: true, hit: true };
  }

  // Miss -> DHEEL!
  state.lastPullKind = 'miss';
  state.player.s = Math.max(0, state.player.s - PATANG_CONFIG.DHEEL_PENALTY);
  state.combo = 0;
  state.stringFlashTimer = 0.42;
  state.shakeTimer = Math.max(state.shakeTimer, 0.14);
  const pt = state.duels[0]?.hitPoint ?? { x: state.player.x, y: state.player.y };
  addWordPop(state.words, {
    text: 'DHEEL! -12%',
    x: clamp(pt.x, 60, PATANG_CONFIG.LOGICAL_WIDTH - 60),
    y: clamp(pt.y - 12, 48, 320),
    vy: -32,
    life: 0.78,
    maxLife: 0.78,
    color: PATANG_CONFIG.PALETTE.plum,
    scale: 1,
  });
  return { acted: true, hit: false };
}

export function stepPatangSimulation(
  state: PatangSimulationState,
  rawDt: number,
  rng: () => number = Math.random,
): StepSimEvents {
  const dt = clamp(rawDt, 0, PATANG_CONFIG.MAX_DT);
  const events: StepSimEvents = { cutsCount: 0, playerCut: false, duelStarted: false };
  if (dt <= 0) return events;

  state.time += dt;
  if (state.cooldown > 0) state.cooldown = Math.max(0, state.cooldown - dt);
  if (state.shakeTimer > 0) state.shakeTimer = Math.max(0, state.shakeTimer - dt);
  if (state.flashTimer > 0) state.flashTimer = Math.max(0, state.flashTimer - dt);
  if (state.stringFlashTimer > 0) state.stringFlashTimer = Math.max(0, state.stringFlashTimer - dt);

  // Update active particles & word pops regardless of hit-stop or lockTimer
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      state.particles.splice(i, 1);
      continue;
    }
    pt.vy += (pt.kind === 'confetti' ? 85 : pt.kind === 'string' ? 35 : 140) * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.rot += pt.spin * dt;
  }
  for (let i = state.words.length - 1; i >= 0; i--) {
    const w = state.words[i];
    w.life -= dt;
    if (w.life <= 0) {
      state.words.splice(i, 1);
      continue;
    }
    w.y += w.vy * dt;
  }

  // Crisp micro hit-stop freeze on critical pulls & rival cuts
  if (state.hitStopTimer > 0) {
    state.hitStopTimer = Math.max(0, state.hitStopTimer - dt);
    return events;
  }

  const wind = windAt(state.time);
  const { minX, maxX, minY, maxY } = PATANG_CONFIG.KITE_CLAMP;

  // Player kite update (active or falling if cut)
  const p = state.player;
  if (!p.cut) {
    const prevX = p.x;
    const prevY = p.y;
    const follow = Math.min(1, dt * PATANG_CONFIG.PLAYER_FOLLOW_RATE);
    p.x = clamp(p.x + (state.target.x - p.x) * follow + wind * PATANG_CONFIG.WIND_PLAYER_SCALE * dt, minX, maxX);
    p.y = clamp(p.y + (state.target.y - p.y) * follow, minY, maxY);
    p.vx = (p.x - prevX) / dt;
    p.vy = (p.y - prevY) / dt;
  } else {
    p.cutVy += 190 * dt;
    p.x += p.cutVx * dt + wind * 0.45 * dt;
    p.y += p.cutVy * dt;
    p.cutRot += p.cutSpin * dt;
    p.alpha = Math.max(0, p.alpha - dt * 0.72);
  }

  // Rival kites update
  for (const r of state.rivals) {
    if (r.alive) {
      const prevX = r.x;
      const prevY = r.y;
      const sp = r.spec;
      const tx =
        sp.hx +
        Math.cos(state.time * sp.sp + sp.ph) * sp.ampx +
        (p.x - sp.hx) * PATANG_CONFIG.RIVAL_PULL_FACTOR * sp.aggr;
      const ty = sp.hy + Math.sin(state.time * sp.sp * 1.3 + sp.ph) * sp.ampy;
      const rFollow = Math.min(1, dt * PATANG_CONFIG.RIVAL_FOLLOW_RATE);
      r.x = clamp(r.x + (tx - r.x) * rFollow + wind * PATANG_CONFIG.WIND_RIVAL_SCALE * dt, minX, maxX);
      r.y = clamp(r.y + (ty - r.y) * rFollow, minY, maxY);
      r.vx = (r.x - prevX) / dt;
      r.vy = (r.y - prevY) / dt;
    } else if (r.cut) {
      r.cutVy += 175 * dt;
      r.x += r.cutVx * dt + wind * 0.65 * dt;
      r.y += r.cutVy * dt;
      r.cutRot += r.cutSpin * dt;
      r.alpha = Math.max(0, r.alpha - dt * 0.55);
    }
  }

  // If round already won/lost, tick down lockTimer cleanly
  if (state.outcome !== 'none') {
    state.duels = [];
    state.gust.active = false;
    if (state.lockTimer > 0) {
      state.lockTimer = Math.max(0, state.lockTimer - dt);
      if (state.lockTimer === 0) {
        events.enteredResult = state.outcome;
      }
    }
    return events;
  }

  // Drifting Thermal Breeze Ring (+12% String boost for active flying!)
  if (state.time >= 2.2) {
    const g = state.gust;
    if (!g.active) {
      g.spawnTimer -= dt;
      if (g.spawnTimer <= 0 && !p.cut && p.s < 96) {
        g.active = true;
        g.x = 76 + rng() * 196;
        g.y = 95 + rng() * 125;
        g.vx = (rng() > 0.5 ? 1 : -1) * (14 + rng() * 10);
        g.vy = -5 + (rng() - 0.5) * 6;
        g.phase = 0;
      } else if (g.spawnTimer <= 0) {
        g.spawnTimer = 2.0;
      }
    } else {
      g.phase += dt;
      g.x += (g.vx + wind * 0.15) * dt;
      g.y += g.vy * dt + Math.sin(g.phase * 3.2) * 14 * dt;
      if (
        !p.cut &&
        Math.hypot(p.x - g.x, p.y - g.y) <= g.radius + 15
      ) {
        g.active = false;
        g.spawnTimer = PATANG_CONFIG.GUST_SPAWN_SEC;
        p.s = clamp(p.s + PATANG_CONFIG.GUST_HEAL_PCT, 0, p.maxS);
        state.score += 75;
        events.gustCaught = true;
        addWordPop(state.words, {
          text: `THERMAL +${PATANG_CONFIG.GUST_HEAL_PCT}%`,
          x: clamp(g.x, 65, PATANG_CONFIG.LOGICAL_WIDTH - 65),
          y: clamp(g.y - 12, 48, 300),
          vy: -36,
          life: 0.9,
          maxLife: 0.9,
          color: PATANG_CONFIG.PALETTE.leaf,
          scale: 1.05,
        });
        for (let i = 0; i < 12; i++) {
          const ang = (Math.PI * 2 * i) / 12;
          addParticle(state.particles, {
            x: g.x,
            y: g.y,
            vx: Math.cos(ang) * 78,
            vy: Math.sin(ang) * 78,
            life: 0.45,
            maxLife: 0.45,
            size: 2.8,
            color: i % 2 === 0 ? PATANG_CONFIG.PALETTE.gold : PATANG_CONFIG.PALETTE.leaf,
            rot: ang,
            spin: 6,
            kind: 'spark',
          });
        }
      } else if (g.phase > 6.5 || g.x < 16 || g.x > 344 || g.y < 42 || g.y > 320) {
        g.active = false;
        g.spawnTimer = PATANG_CONFIG.GUST_SPAWN_SEC * 0.85;
      }
    }
  }

  // Detect segment intersections between player string and alive rival strings
  const prevDuelCount = state.duels.length;
  const activeDuels: ActiveDuel[] = [];
  if (!p.cut) {
    for (const r of state.rivals) {
      if (!r.alive) continue;
      const hit = segHit(
        PATANG_CONFIG.AX,
        PATANG_CONFIG.AY,
        p.x,
        p.y,
        r.spec.ax,
        PATANG_CONFIG.RIVAL_AY,
        r.x,
        r.y,
      );
      if (hit) {
        activeDuels.push({ rivalIndex: r.index, hitPoint: hit });
      }
    }
  }
  state.duels = activeDuels;
  if (prevDuelCount === 0 && activeDuels.length > 0) {
    events.duelStarted = true;
  }

  // Advance gauge & apply passive duel damage
  if (activeDuels.length > 0) {
    state.clock += dt;
    const rivalDps =
      PATANG_CONFIG.RIVAL_PASSIVE_DPS *
      (1 + state.combo * PATANG_CONFIG.RIVAL_COMBO_FACTOR);
    for (const d of activeDuels) {
      const r = state.rivals[d.rivalIndex];
      if (!r || !r.alive) continue;
      r.s = Math.max(0, r.s - rivalDps * dt);
      p.s = Math.max(0, p.s - PATANG_CONFIG.PLAYER_PASSIVE_DPS * r.spec.aggr * dt);

      if (rng() < dt * 20) {
        addParticle(state.particles, {
          x: d.hitPoint.x + (rng() - 0.5) * 4,
          y: d.hitPoint.y + (rng() - 0.5) * 4,
          vx: (rng() - 0.5) * 70,
          vy: (rng() - 0.5) * 70,
          life: 0.24,
          maxLife: 0.24,
          size: 2 + rng() * 1.5,
          color: '#ffffff',
          rot: 0,
          spin: 0,
          kind: 'spark',
        });
      }
    }
  }

  // Check rival cuts
  let newCutsThisTick = 0;
  for (const r of state.rivals) {
    if (r.alive && r.s <= 0) {
      r.alive = false;
      r.cut = true;
      r.cutVx = 40 + (rng() - 0.3) * 60;
      r.cutVy = -35;
      r.cutSpin = (rng() > 0.5 ? 1 : -1) * (3.2 + rng() * 2);
      events.cutsCount += 1;
      newCutsThisTick += 1;
      state.score += 250;

      state.flashTimer = 0.26;
      state.flashColor = PATANG_CONFIG.PALETTE.gold;
      state.hitStopTimer = Math.max(state.hitStopTimer, PATANG_CONFIG.HIT_STOP_SEC);

      addWordPop(state.words, {
        text: newCutsThisTick > 1 ? 'DOUBLE KAI PO CHE!' : 'KAI PO CHE!',
        x: clamp(r.x, 76, PATANG_CONFIG.LOGICAL_WIDTH - 76),
        y: clamp(r.y - 16, 48, 300),
        vy: -36,
        life: 1.3,
        maxLife: 1.3,
        color: PATANG_CONFIG.PALETTE.turmeric,
        scale: 1.28,
      });

      // Severed cotton string curl ribbon
      for (let s = 0; s < 7; s++) {
        const ratio = (s + 1) / 8;
        addParticle(state.particles, {
          x: r.spec.ax * ratio + r.x * (1 - ratio),
          y: PATANG_CONFIG.RIVAL_AY * ratio + r.y * (1 - ratio),
          vx: (rng() - 0.4) * 28,
          vy: 18 + rng() * 24,
          life: 0.9 + rng() * 0.4,
          maxLife: 1.3,
          size: 2.2,
          color: PATANG_CONFIG.PALETTE.cream,
          rot: rng() * Math.PI,
          spin: (rng() - 0.5) * 6,
          kind: 'string',
        });
      }

      for (let i = 0; i < 24; i++) {
        const ang = (Math.PI * 2 * i) / 24 + rng() * 0.3;
        const spd = 45 + rng() * 130;
        addParticle(state.particles, {
          x: r.x,
          y: r.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 30,
          life: 0.78 + rng() * 0.45,
          maxLife: 1.25,
          size: 3 + rng() * 3,
          color:
            i % 3 === 0
              ? PATANG_CONFIG.PALETTE.gold
              : i % 3 === 1
                ? r.spec.color
                : PATANG_CONFIG.PALETTE.cream,
          rot: rng() * Math.PI,
          spin: (rng() - 0.5) * 9,
          kind: 'confetti',
        });
      }
    }
  }

  // Resolve win or lose
  if (state.rivals.every((r) => !r.alive)) {
    state.outcome = 'win';
    state.lockTimer = PATANG_CONFIG.WIN_LOCK_SEC;
    state.duels = [];
  } else if (p.s <= 0) {
    p.s = 0;
    p.cut = true;
    p.cutVx = -35;
    p.cutVy = -28;
    p.cutSpin = -3.8;
    events.playerCut = true;
    state.outcome = 'lose';
    state.lockTimer = PATANG_CONFIG.LOSE_LOCK_SEC;
    state.duels = [];

    addWordPop(state.words, {
      text: 'CUT!',
      x: clamp(p.x, 56, PATANG_CONFIG.LOGICAL_WIDTH - 56),
      y: clamp(p.y - 16, 48, 300),
      vy: -30,
      life: 1.1,
      maxLife: 1.1,
      color: PATANG_CONFIG.PALETTE.ink,
      scale: 1.2,
    });
    for (let i = 0; i < 16; i++) {
      const ang = (Math.PI * 2 * i) / 16 + rng() * 0.25;
      const spd = 45 + rng() * 95;
      addParticle(state.particles, {
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 20,
        life: 0.65 + rng() * 0.35,
        maxLife: 1.0,
        size: 3 + rng() * 2.5,
        color: i % 2 === 0 ? PATANG_CONFIG.PALETTE.ink : PATANG_CONFIG.PALETTE.cream,
        rot: rng() * Math.PI,
        spin: (rng() - 0.5) * 8,
        kind: 'confetti',
      });
    }
  }

  return events;
}

/** Check whether today falls within the Uttarayan special banner window (1 Jan - 20 Jan 2027). */
export function isUttarayanSpecialActive(now: Date = new Date()): boolean {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const ymd = `${y}-${m}-${d}`;
  return (
    ymd >= PATANG_CONFIG.UTTARAYAN_BANNER.startIso &&
    ymd <= PATANG_CONFIG.UTTARAYAN_BANNER.endIso
  );
}

/** Single-key localStorage helpers (`pt.v1 = { best: { [levelId]: stars } }`). */
export function loadPatangStorage(): PatangStorageV1 {
  if (typeof window === 'undefined') return { best: {} };
  try {
    const raw = localStorage.getItem(PATANG_CONFIG.STORAGE_KEY);
    if (!raw) return { best: {} };
    const parsed = JSON.parse(raw) as Partial<PatangStorageV1>;
    const cleanBest: Record<number, number> = {};
    if (parsed.best && typeof parsed.best === 'object') {
      for (const [k, v] of Object.entries(parsed.best)) {
        const id = Number(k);
        const stars = Number(v);
        if (Number.isInteger(id) && id > 0 && stars >= 1 && stars <= 3) {
          cleanBest[id] = Math.floor(stars);
        }
      }
    }
    return {
      best: cleanBest,
      ...(typeof parsed.muted === 'boolean' ? { muted: parsed.muted } : {}),
    };
  } catch {
    return { best: {} };
  }
}

export function savePatangStorage(next: PatangStorageV1): void {
  if (typeof window === 'undefined') return;
  try {
    const cleanBest: Record<number, number> = {};
    for (const [k, v] of Object.entries(next.best)) {
      const id = Number(k);
      const stars = Number(v);
      if (Number.isInteger(id) && id > 0 && stars >= 1 && stars <= 3) {
        cleanBest[id] = Math.floor(stars);
      }
    }
    localStorage.setItem(
      PATANG_CONFIG.STORAGE_KEY,
      JSON.stringify({
        best: cleanBest,
        ...(typeof next.muted === 'boolean' ? { muted: next.muted } : {}),
      }),
    );
  } catch {
    // Gracefully ignore unavailable/quota-exceeded storage
  }
}

export function totalPatangStars(storage: PatangStorageV1): number {
  let sum = 0;
  for (const v of Object.values(storage.best)) {
    if (typeof v === 'number' && Number.isFinite(v)) sum += v;
  }
  return sum;
}
