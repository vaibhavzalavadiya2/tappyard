// Pure geometry, timing, simulation, storage & seasonal date helpers (no DOM dependencies)

import { KITE_PATTERNS, MANJHA_KITS, PATANG_CONFIG } from './config';
import type {
  ActiveDuel,
  KiteEntity,
  KitePatternId,
  ManjhaKitId,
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

/** Minimum distance from point P to segment AB plus closest point. */
function closestPointOnSeg(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): { point: Point2D; dist: number } {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq < 1e-6) {
    return { point: { x: ax, y: ay }, dist: Math.hypot(px - ax, py - ay) };
  }
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
  const cx = ax + t * abx;
  const cy = ay + t * aby;
  return { point: { x: cx, y: cy }, dist: Math.hypot(px - cx, py - cy) };
}

/** Intersection check covering both straight chord and visible quadratic sagged curve. */
function checkStringCross(
  ax: number,
  ay: number,
  px: number,
  py: number,
  rx1: number,
  ry1: number,
  rx2: number,
  ry2: number,
  tolerancePx = 0,
): Point2D | null {
  const straight = segHit(ax, ay, px, py, rx1, ry1, rx2, ry2);
  if (straight) return straight;

  // Test the visibly rendered curved sag midpoint (~+14px sag)
  const pmx = (ax + px) * 0.5;
  const pmy = (ay + py) * 0.5 + 10;
  const rmx = (rx1 + rx2) * 0.5;
  const rmy = (ry1 + ry2) * 0.5 + 10;

  const pSegs: [number, number, number, number][] = [
    [ax, ay, pmx, pmy],
    [pmx, pmy, px, py],
  ];
  const rSegs: [number, number, number, number][] = [
    [rx1, ry1, rmx, rmy],
    [rmx, rmy, rx2, ry2],
  ];
  for (const [a1, a2, b1, b2] of pSegs) {
    for (const [c1, c2, d1, d2] of rSegs) {
      const h = segHit(a1, a2, b1, b2, c1, c2, d1, d2);
      if (h) return h;
    }
  }

  // Optional near-miss snap during Swoop Dash!
  if (tolerancePx > 0) {
    const mid = closestPointOnSeg((rx1 + rx2) * 0.5, (ry1 + ry2) * 0.5, ax, ay, px, py);
    if (mid.dist <= tolerancePx) return mid.point;
    const pMid = closestPointOnSeg((ax + px) * 0.5, (ay + py) * 0.5, rx1, ry1, rx2, ry2);
    if (pMid.dist <= tolerancePx) return pMid.point;
  }

  return null;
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

/** Effective timing zone for live simulation (accounts for Manjha kit + Whip Slack charge). */
export function getEffectiveZone(state: PatangSimulationState): number {
  if (state.time === 0) return state.level.zone;
  const kit = MANJHA_KITS[state.kitId] ?? MANJHA_KITS.bareilly;
  const whipMult = state.slackCharge >= 60 ? 1.14 : 1;
  return clamp(state.level.zone * kit.zoneMult * whipMult, 0.16, 0.58);
}

/** Effective oscillation speed for live simulation. */
export function getEffectiveSpeed(state: PatangSimulationState): number {
  if (state.time === 0) return state.level.speed;
  const kit = MANJHA_KITS[state.kitId] ?? MANJHA_KITS.bareilly;
  return state.level.speed * kit.speedMult;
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
    bankAngle: 0,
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

const RIVAL_PATTERN_CYCLE: KitePatternId[] = ['cheekh', 'chand', 'kaala', 'tiranga'];

export function createRivalState(spec: RivalSpec, index: number): RivalState {
  const seed = 307 + index * 97;
  return {
    index,
    spec,
    pattern: RIVAL_PATTERN_CYCLE[(index + Math.round(spec.ax)) % RIVAL_PATTERN_CYCLE.length],
    alive: true,
    tactic: 'cruise',
    tacticTimer: 1.8 + index * 0.9,
    catchable: false,
    caught: false,
    x: clamp(spec.hx, PATANG_CONFIG.KITE_CLAMP.minX, PATANG_CONFIG.KITE_CLAMP.maxX),
    y: clamp(spec.hy, PATANG_CONFIG.KITE_CLAMP.minY, PATANG_CONFIG.KITE_CLAMP.maxY),
    vx: 0,
    vy: 0,
    bankAngle: -0.1,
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

export function createInitialSimulation(
  level: PatangLevel,
  kitId: ManjhaKitId = 'bareilly',
  kitePattern: KitePatternId = 'cheekh',
): PatangSimulationState {
  return {
    levelIndex: level.id,
    level,
    kitId,
    kitePattern,
    time: 0,
    clock: 0,
    player: createPlayerKite(),
    target: { x: PATANG_CONFIG.PLAYER_START_X, y: PATANG_CONFIG.PLAYER_START_Y },
    rivals: level.rivals.map((spec, idx) => createRivalState(spec, idx)),
    duels: [],
    lastDuelRivals: [],
    pechaGraceTimer: 0,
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
    dheelActive: false,
    slackCharge: 35,
    manjhaHeat: 0,
    hotManjha: false,
    angleAdv: 'neutral',
    pullRecoil: 0,
    spoolSpeed: 0,
    pointerGuiding: false,
    dashTimer: 0,
    dashCooldown: 0,
    windX: windAt(0),
    spoolAngle: 0,
    combo: 0,
    perfectPulls: 0,
    dodgedPulls: 0,
    caughtKites: 0,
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
  kiteCaught?: boolean;
  dheelDodged?: boolean;
  rivalWarned?: boolean;
  swoopHit?: boolean;
  cutsCount: number;
  playerCut: boolean;
  duelStarted: boolean;
  enteredResult?: 'win' | 'lose';
}

function addParticle(list: PatangParticle[], p: PatangParticle): void {
  if (list.length < 240) list.push(p);
}

function addWordPop(list: PatangWordPop[], w: PatangWordPop): void {
  if (list.length < 24) list.push(w);
}

/** Toggle DHEEL (feed slack / wind soar / dodge rival lunge). Returns true if dodge triggered immediately. */
export function setPatangDheel(
  state: PatangSimulationState,
  active: boolean,
  rng: () => number = Math.random,
): boolean {
  if (state.outcome !== 'none' || state.player.cut) {
    state.dheelActive = false;
    return false;
  }
  const turnedOn = !state.dheelActive && active;
  state.dheelActive = active;
  if (!turnedOn) return false;

  // Immediate dodge check if a crossed rival is winding up or pulling!
  let dodged = false;
  for (const d of state.duels) {
    const r = state.rivals[d.rivalIndex];
    if (r && r.alive && (r.tactic === 'windup' || r.tactic === 'pulling')) {
      r.tactic = 'exposed';
      r.tacticTimer = PATANG_CONFIG.VULNERABLE_DURATION;
      dodged = true;
      for (let i = 0; i < 12; i++) {
        const ang = (Math.PI * 2 * i) / 12 + rng() * 0.3;
        addParticle(state.particles, {
          x: d.hitPoint.x,
          y: d.hitPoint.y,
          vx: Math.cos(ang) * 70,
          vy: Math.sin(ang) * 70,
          life: 0.35,
          maxLife: 0.35,
          size: 2.5,
          color: PATANG_CONFIG.PALETTE.sky,
          rot: ang,
          spin: 6,
          kind: 'spark',
        });
      }
    }
  }
  if (dodged) {
    state.dodgedPulls += 1;
    state.player.s = clamp(
      state.player.s + PATANG_CONFIG.DHEEL_DODGE_HEAL,
      0,
      state.player.maxS,
    );
    state.score += PATANG_CONFIG.DHEEL_DODGE_SCORE;
    state.manjhaHeat = Math.max(0, state.manjhaHeat - 25);
    addWordPop(state.words, {
      text: 'DHEEL DODGE! COUNTER!',
      x: clamp(state.player.x, 82, PATANG_CONFIG.LOGICAL_WIDTH - 82),
      y: clamp(state.player.y - 20, 48, 300),
      vy: -38,
      life: 1.05,
      maxLife: 1.05,
      color: PATANG_CONFIG.PALETTE.sky,
      scale: 1.12,
    });
  }
  return dodged;
}

/** Open-sky whip-slash dash when player taps KHEENCH before strings intersect! */
export function triggerSwoopKheench(
  state: PatangSimulationState,
  rng: () => number = Math.random,
): boolean {
  if (
    state.outcome !== 'none' ||
    state.player.cut ||
    state.dashCooldown > 0
  ) {
    return false;
  }
  state.dheelActive = false;
  state.dashTimer = PATANG_CONFIG.SWOOP_DASH_SEC;
  state.dashCooldown = PATANG_CONFIG.SWOOP_COOLDOWN_SEC;
  state.spoolAngle += 3.6;
  state.manjhaHeat = clamp(state.manjhaHeat + 10, 0, 100);

  // Pull sharply toward nearest alive rival's string mid-section so open-sky KHEENCH engages!
  const targetRival = state.rivals.find((r) => r.alive);
  const p = state.player;
  if (targetRival) {
    const midX = targetRival.spec.ax * 0.42 + targetRival.x * 0.58;
    const midY = PATANG_CONFIG.RIVAL_AY * 0.42 + targetRival.y * 0.58;
    const dx = midX - p.x;
    const dy = midY - p.y;
    const dist = Math.hypot(dx, dy) || 1;
    const step = Math.min(48, Math.max(20, dist * 0.55));
    state.target = clampPlayerTarget(p.x + (dx / dist) * step, p.y + (dy / dist) * step);
  } else {
    state.target = clampPlayerTarget(p.x - 16, p.y + 18);
  }

  for (let i = 0; i < 8; i++) {
    const ang = Math.PI + (rng() - 0.5) * 1.4;
    addParticle(state.particles, {
      x: p.x,
      y: p.y,
      vx: Math.cos(ang) * (40 + rng() * 60),
      vy: Math.sin(ang) * (40 + rng() * 60),
      life: 0.3,
      maxLife: 0.3,
      size: 2.2,
      color: i % 2 === 0 ? PATANG_CONFIG.PALETTE.gold : '#ffffff',
      rot: ang,
      spin: 5,
      kind: 'spark',
    });
  }
  return true;
}

export function triggerKheench(
  state: PatangSimulationState,
  rng: () => number = Math.random,
): { acted: boolean; hit: boolean } {
  if (state.outcome !== 'none' || state.duels.length === 0 || state.cooldown > 0) {
    return { acted: false, hit: false };
  }

  state.dheelActive = false;
  state.cooldown = PATANG_CONFIG.KHEENCH_COOLDOWN_SEC;
  state.spoolAngle += 4.2;

  const isLivePlay = state.time > 0;
  const effZone = getEffectiveZone(state);
  const effSpeed = getEffectiveSpeed(state);
  const marker = markerAt(state.clock, effSpeed);
  const hit = inZone(marker, state.zoneCenter, effZone);

  if (hit) {
    const kit = isLivePlay ? MANJHA_KITS[state.kitId] ?? MANJHA_KITS.bareilly : MANJHA_KITS.bareilly;
    const isPerfect = isLivePlay && inPerfectZone(marker, state.zoneCenter, effZone);
    const whipBoost = isLivePlay && state.slackCharge >= 60 ? 10 : 0;
    if (whipBoost > 0) state.slackCharge = Math.max(0, state.slackCharge - 55);

    const comboBonus = isLivePlay && state.combo >= 1 ? Math.min(20, state.combo * 5) : 0;
    const baseDmg =
      PATANG_CONFIG.KHEENCH_DAMAGE * (isLivePlay ? kit.damageMult : 1) +
      comboBonus +
      whipBoost +
      (isPerfect ? PATANG_CONFIG.PERFECT_CRIT_BONUS : 0);

    // Target primary crossing rival closest to snapping (or exposed!)
    let chosenDuel = state.duels[0];
    let lowestS = state.rivals[chosenDuel.rivalIndex]?.s ?? Infinity;
    for (const d of state.duels) {
      const r = state.rivals[d.rivalIndex];
      if (!r) continue;
      const effS = r.tactic === 'exposed' ? r.s * 0.55 : r.s;
      if (effS < lowestS) {
        lowestS = effS;
        chosenDuel = d;
      }
    }

    const primaryRival = state.rivals[chosenDuel.rivalIndex];
    let wasCounterCut = false;
    let wasFinisher = false;
    const upperAdv = isLivePlay && chosenDuel.advantage === 'upper';

    if (primaryRival && primaryRival.alive) {
      let mult = 1;
      if (isLivePlay && primaryRival.tactic === 'exposed') {
        mult = 1.65;
        wasCounterCut = true;
        primaryRival.tactic = 'cruise';
        primaryRival.tacticTimer = 2.5;
      } else if (isLivePlay && primaryRival.tactic === 'dheel') {
        mult = 1.35;
        primaryRival.tactic = 'cruise';
        primaryRival.tacticTimer = 2.0;
      } else if (isLivePlay && primaryRival.tactic === 'windup') {
        // Interrupt rival attack on green/perfect pull!
        primaryRival.tactic = 'cruise';
        primaryRival.tacticTimer = 2.6;
      }
      if (upperAdv) {
        mult *= PATANG_CONFIG.UPPER_CUT_BONUS;
      }

      let dealt = Math.round(baseDmg * mult);
      if (
        isLivePlay &&
        primaryRival.s <= PATANG_CONFIG.FINISHER_THRESHOLD + 24 &&
        primaryRival.s - dealt <= 18 &&
        primaryRival.s - dealt > 0
      ) {
        dealt += PATANG_CONFIG.FINISHER_BONUS;
        wasFinisher = true;
      }
      primaryRival.s = Math.max(0, primaryRival.s - dealt);
    }

    // Physical pull impulse + recoil on player's kite & rooftop flyer (snap feel!)
    if (isLivePlay) {
      state.player.vx -= 52;
      state.player.vy += 32;
      state.pullRecoil = 1;
      state.spoolSpeed = 18;
      state.manjhaHeat = clamp(state.manjhaHeat + 18, 0, 100);
      state.hotManjha = state.manjhaHeat >= PATANG_CONFIG.HOT_MANJHA_THRESHOLD;
    }

    // Multi-cross splash damage when slicing across 2+ rival strings simultaneously
    let secondaryHits = 0;
    for (const d of state.duels) {
      if (d === chosenDuel) continue;
      const other = state.rivals[d.rivalIndex];
      if (other && other.alive) {
        other.s = Math.max(0, other.s - Math.round(baseDmg * 0.72));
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
      state.hitStopTimer = Math.max(state.hitStopTimer, PATANG_CONFIG.HIT_STOP_SEC * 0.85);
      state.flashTimer = 0.16;
      state.flashColor = PATANG_CONFIG.PALETTE.gold;
    }

    state.combo += 1;
    state.score +=
      (wasCounterCut ? 220 : isPerfect ? 160 : 100) * state.combo + secondaryHits * 110;
    state.zoneCenter =
      PATANG_CONFIG.ZONE_CENTER_MIN +
      rng() * (PATANG_CONFIG.ZONE_CENTER_MAX - PATANG_CONFIG.ZONE_CENTER_MIN);
    state.shakeTimer = isPerfect || wasCounterCut
      ? PATANG_CONFIG.SHAKE_DURATION_SEC * 1.2
      : PATANG_CONFIG.SHAKE_DURATION_SEC;

    const pt = chosenDuel.hitPoint;
    const burstCount = isPerfect || wasCounterCut ? 22 : 14;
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
        : wasCounterCut
          ? 'COUNTER CUT!!'
          : isPerfect
            ? state.combo >= 2
              ? `PERFECT x${state.combo}!`
              : 'PERFECT KHEENCH!'
            : whipBoost > 0
              ? 'WHIP KHEENCH!'
              : wasFinisher
                ? 'RAZOR SNAP!'
                : state.combo >= 3
                  ? `KHEENCH! x${state.combo}`
                  : 'KHEENCH!';

    addWordPop(state.words, {
      text: popLabel,
      x: clamp(pt.x, 76, PATANG_CONFIG.LOGICAL_WIDTH - 76),
      y: clamp(pt.y - 16, 48, 320),
      vy: -44,
      life: 0.92,
      maxLife: 0.92,
      color: wasCounterCut
        ? PATANG_CONFIG.PALETTE.leaf
        : isPerfect
          ? PATANG_CONFIG.PALETTE.turmeric
          : PATANG_CONFIG.PALETTE.chili,
      scale: isPerfect || wasCounterCut ? 1.18 : 1.08,
    });
    state.lastPullKind =
      secondaryHits > 0
        ? 'multi'
        : wasCounterCut
          ? 'counter'
          : isPerfect
            ? 'perfect'
            : wasFinisher
              ? 'finisher'
              : 'normal';
    return { acted: true, hit: true };
  }

  // Miss penalty (outside timing window)
  state.lastPullKind = 'miss';
  state.player.s = Math.max(0, state.player.s - PATANG_CONFIG.DHEEL_PENALTY);
  state.combo = 0;
  state.stringFlashTimer = 0.42;
  state.shakeTimer = Math.max(state.shakeTimer, 0.14);
  state.manjhaHeat = clamp(state.manjhaHeat + 14, 0, 100);
  const pt = state.duels[0]?.hitPoint ?? { x: state.player.x, y: state.player.y };
  addWordPop(state.words, {
    text: isLivePlay ? 'SLIP! -12%' : 'DHEEL! -12%',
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
  if (state.pullRecoil > 0) state.pullRecoil = Math.max(0, state.pullRecoil - dt * 3.4);
  if (state.dashTimer > 0) state.dashTimer = Math.max(0, state.dashTimer - dt);
  if (state.dashCooldown > 0) state.dashCooldown = Math.max(0, state.dashCooldown - dt);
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
  state.windX = wind;
  const { minX, maxX, minY, maxY } = PATANG_CONFIG.KITE_CLAMP;
  const kit = MANJHA_KITS[state.kitId] ?? MANJHA_KITS.bareilly;

  // Player kite update (active or falling if cut)
  const p = state.player;
  if (!p.cut) {
    const prevX = p.x;
    const prevY = p.y;
    const followRate =
      PATANG_CONFIG.PLAYER_FOLLOW_RATE *
      (state.dashTimer > 0 ? 1.8 : state.dheelActive ? 1.24 : 1);
    const follow = Math.min(1, dt * followRate);
    const windMul = state.dheelActive
      ? PATANG_CONFIG.WIND_PLAYER_SCALE * 1.45
      : PATANG_CONFIG.WIND_PLAYER_SCALE;
    const dheelLift = state.dheelActive ? -28 * dt : 0;

    if (state.dheelActive) {
      state.target = clampPlayerTarget(state.target.x, state.target.y + dheelLift);
      state.slackCharge = clamp(state.slackCharge + 40 * kit.dheelGainMult * dt, 0, 100);
      state.manjhaHeat = Math.max(0, state.manjhaHeat - 34 * dt);
      state.spoolSpeed = -9.5;
    } else {
      state.slackCharge = clamp(state.slackCharge + 4.5 * dt, 0, 100);
      state.manjhaHeat = Math.max(0, state.manjhaHeat - (state.duels.length > 0 ? 4 : 14) * dt);
      const reelPull = state.dashTimer > 0 ? 15 : 1.5;
      state.spoolSpeed = state.spoolSpeed > reelPull ? state.spoolSpeed * Math.max(0, 1 - dt * 5) + reelPull * dt * 5 : reelPull;
    }
    state.spoolAngle += state.spoolSpeed * dt;
    state.hotManjha = state.manjhaHeat >= PATANG_CONFIG.HOT_MANJHA_THRESHOLD;

    p.x = clamp(p.x + (state.target.x - p.x) * follow + wind * windMul * dt, minX, maxX);
    p.y = clamp(p.y + (state.target.y - p.y) * follow + dheelLift * 0.5, minY, maxY);
    p.vx = (p.x - prevX) / dt;
    p.vy = (p.y - prevY) / dt;

    // Aerodynamic nose bank: leans along velocity vector, noses up on DHEEL, sharp inward bite on KHEENCH/SWOOP
    const targetBank = state.dheelActive
      ? clamp(p.vx * 0.0022 - 0.14, -0.58, 0.45)
      : state.pullRecoil > 0.15 || state.dashTimer > 0
        ? clamp(p.vx * 0.0036 + 0.24, -0.68, 0.68)
        : clamp(p.vx * 0.0028 + wind * 0.003, -0.62, 0.62);
    p.bankAngle += (targetBank - p.bankAngle) * Math.min(1, dt * PATANG_CONFIG.BANK_RESPONSE);
  } else {
    p.cutVy += 190 * dt;
    p.x += p.cutVx * dt + wind * 0.45 * dt;
    p.y += p.cutVy * dt;
    p.cutRot += p.cutSpin * dt;
    p.alpha = Math.max(0, p.alpha - dt * 0.72);
  }

  // Rival kites update (alive motion + gentle glide-down catchable tumble when severed)
  for (const r of state.rivals) {
    if (r.alive) {
      const prevX = r.x;
      const prevY = r.y;
      const sp = r.spec;
      const lungeX = r.tactic === 'pulling' ? -14 : r.tactic === 'dheel' ? 16 : 0;
      const windupJitter = r.tactic === 'windup' ? Math.sin(state.time * 48) * 3.5 : 0;
      const tx =
        sp.hx +
        Math.cos(state.time * sp.sp + sp.ph) * sp.ampx +
        (p.x - sp.hx) * PATANG_CONFIG.RIVAL_PULL_FACTOR * sp.aggr +
        lungeX +
        windupJitter;
      const ty =
        sp.hy +
        Math.sin(state.time * sp.sp * 1.3 + sp.ph) * sp.ampy +
        (r.tactic === 'dheel' ? -18 : r.tactic === 'pulling' ? 10 : 0);
      const rFollow = Math.min(1, dt * PATANG_CONFIG.RIVAL_FOLLOW_RATE);
      r.x = clamp(r.x + (tx - r.x) * rFollow + wind * PATANG_CONFIG.WIND_RIVAL_SCALE * dt, minX, maxX);
      r.y = clamp(r.y + (ty - r.y) * rFollow, minY, maxY);
      r.vx = (r.x - prevX) / dt;
      r.vy = (r.y - prevY) / dt;
      const rBank = clamp(r.vx * 0.003 + (r.tactic === 'pulling' ? -0.22 : r.tactic === 'dheel' ? 0.16 : 0), -0.62, 0.62);
      r.bankAngle += (rBank - r.bankAngle) * Math.min(1, dt * PATANG_CONFIG.BANK_RESPONSE);
    } else if (r.cut && !r.caught) {
      if (r.stubTimer && r.stubTimer > 0) {
        r.stubTimer = Math.max(0, r.stubTimer - dt);
      }
      // Parachute glide-down above rooftops so skilled players can intercept ("LUTIYO!")
      r.cutVy = Math.min(72, r.cutVy + 68 * dt);
      r.x = clamp(r.x + (r.cutVx + Math.sin(state.time * 4 + r.seed) * 18 + wind * 0.35) * dt, 18, 342);
      r.y += r.cutVy * dt;
      r.cutRot += r.cutSpin * dt;
      if (r.y > PATANG_CONFIG.GY - 16) {
        r.catchable = false;
        r.alpha = Math.max(0, r.alpha - dt * 1.15);
      } else {
        r.alpha = Math.max(0.2, r.alpha - dt * 0.14);
      }
    }
  }

  // Catch falling severed rival kite in open sky ("LUTIYO!")
  if (!p.cut && state.outcome !== 'lose') {
    for (const r of state.rivals) {
      if (!r.alive && r.cut && r.catchable && !r.caught) {
        if (Math.hypot(p.x - r.x, p.y - r.y) <= 28) {
          r.catchable = false;
          r.caught = true;
          r.alpha = 0;
          state.caughtKites += 1;
          p.s = clamp(p.s + PATANG_CONFIG.CATCH_KITE_HEAL, 0, p.maxS);
          state.score += PATANG_CONFIG.CATCH_KITE_SCORE;
          events.kiteCaught = true;
          addWordPop(state.words, {
            text: `LUTIYO! +${PATANG_CONFIG.CATCH_KITE_HEAL}%`,
            x: clamp(r.x, 70, PATANG_CONFIG.LOGICAL_WIDTH - 70),
            y: clamp(r.y - 12, 46, 300),
            vy: -42,
            life: 1.05,
            maxLife: 1.05,
            color: PATANG_CONFIG.PALETTE.gold,
            scale: 1.16,
          });
          for (let i = 0; i < 16; i++) {
            const ang = (Math.PI * 2 * i) / 16;
            addParticle(state.particles, {
              x: r.x,
              y: r.y,
              vx: Math.cos(ang) * 95,
              vy: Math.sin(ang) * 95 - 15,
              life: 0.5,
              maxLife: 0.5,
              size: 3,
              color: i % 2 === 0 ? PATANG_CONFIG.PALETTE.gold : r.spec.color,
              rot: ang,
              spin: 8,
              kind: 'confetti',
            });
          }
        }
      }
    }
  }

  // If round already won/lost, tick down lockTimer cleanly
  if (state.outcome !== 'none') {
    state.duels = [];
    state.dheelActive = false;
    state.gust.active = false;
    if (state.lockTimer > 0) {
      state.lockTimer = Math.max(0, state.lockTimer - dt);
      if (state.lockTimer === 0) {
        events.enteredResult = state.outcome;
      }
    }
    return events;
  }

  // Drifting Thermal Breeze Ring (+12% String boost)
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
      if (!p.cut && Math.hypot(p.x - g.x, p.y - g.y) <= g.radius + 15) {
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

  // Detect segment & curve intersections between player string and alive rival strings
  const prevDuelCount = state.duels.length;
  const tol = state.dashTimer > 0 ? 18 : 0;
  let activeDuels: ActiveDuel[] = [];
  if (!p.cut) {
    for (const r of state.rivals) {
      if (!r.alive) continue;
      const hit = checkStringCross(
        PATANG_CONFIG.AX,
        PATANG_CONFIG.AY,
        p.x,
        p.y,
        r.spec.ax,
        PATANG_CONFIG.RIVAL_AY,
        r.x,
        r.y,
        tol,
      );
      if (hit) {
        const adv: 'upper' | 'neutral' = p.y < r.y - 12 ? 'upper' : 'neutral';
        activeDuels.push({ rivalIndex: r.index, hitPoint: hit, advantage: adv });
      }
    }
  }
  state.angleAdv = activeDuels.some((d) => d.advantage === 'upper') ? 'upper' : 'neutral';

  // Swoop Slash open-sky strike consumes dash into immediate opening cut damage!
  if (state.dashTimer > 0 && activeDuels.length > 0 && prevDuelCount === 0) {
    state.dashTimer = 0;
    const hitR = state.rivals[activeDuels[0].rivalIndex];
    if (hitR && hitR.alive) {
      hitR.s = Math.max(0, hitR.s - PATANG_CONFIG.SWOOP_SLASH_DMG);
      hitR.tactic = 'exposed';
      hitR.tacticTimer = 1.6;
      state.score += 80;
      state.hitStopTimer = Math.max(state.hitStopTimer, 0.04);
      state.shakeTimer = Math.max(state.shakeTimer, 0.16);
      events.swoopHit = true;
      state.lastPullKind = 'swoop';
      addWordPop(state.words, {
        text: 'SWOOP SLASH!',
        x: clamp(activeDuels[0].hitPoint.x, 70, PATANG_CONFIG.LOGICAL_WIDTH - 70),
        y: clamp(activeDuels[0].hitPoint.y - 14, 48, 300),
        vy: -38,
        life: 0.85,
        maxLife: 0.85,
        color: PATANG_CONFIG.PALETTE.turmeric,
        scale: 1.1,
      });
    }
  }

  // Sticky Pecha grace window prevents timing gauge dropping mid-click across slight wobble
  if (activeDuels.length > 0) {
    state.pechaGraceTimer = PATANG_CONFIG.PECHA_GRACE_SEC;
    state.lastDuelRivals = activeDuels;
  } else if (state.pechaGraceTimer > 0 && !state.dheelActive && !p.cut) {
    const aliveWarm = state.lastDuelRivals
      .filter((d) => state.rivals[d.rivalIndex]?.alive)
      .map((d) => {
        const r = state.rivals[d.rivalIndex];
        return {
          rivalIndex: d.rivalIndex,
          advantage: d.advantage,
          hitPoint: {
            x: clamp((p.x + r.x) * 0.5, 24, 336),
            y: clamp((p.y + r.y) * 0.5 + 32, 64, 320),
          },
        };
      });
    if (aliveWarm.length > 0) {
      state.pechaGraceTimer = Math.max(0, state.pechaGraceTimer - dt);
      activeDuels = aliveWarm;
    } else {
      state.pechaGraceTimer = 0;
    }
  } else {
    state.pechaGraceTimer = 0;
  }

  state.duels = activeDuels;
  if (prevDuelCount === 0 && activeDuels.length > 0) {
    events.duelStarted = true;
  }

  // Rival Tactical State Machine (Cruising -> Windup Warning -> Pulling vs Dheel)
  const activeRivalIndices = new Set(activeDuels.map((d) => d.rivalIndex));
  for (const r of state.rivals) {
    if (!r.alive) continue;
    r.tacticTimer -= dt;
    if (r.tactic === 'exposed' || r.tactic === 'dheel') {
      if (r.tacticTimer <= 0) {
        r.tactic = 'cruise';
        r.tacticTimer = 2.0 + rng() * 1.4;
      }
      continue;
    }
    if (r.tactic === 'windup') {
      // Holding DHEEL dodges the rival lunge cleanly!
      if (state.dheelActive && activeRivalIndices.has(r.index)) {
        setPatangDheel(state, true, rng);
        events.dheelDodged = true;
        continue;
      }
      if (r.tacticTimer <= 0) {
        r.tactic = 'pulling';
        r.tacticTimer = 0.35;
        if (activeRivalIndices.has(r.index) && !p.cut) {
          p.s = Math.max(0, p.s - 8);
          state.stringFlashTimer = 0.32;
          state.shakeTimer = Math.max(state.shakeTimer, 0.16);
          addWordPop(state.words, {
            text: 'RIVAL PULL! -8%',
            x: clamp(p.x, 70, PATANG_CONFIG.LOGICAL_WIDTH - 70),
            y: clamp(p.y - 16, 48, 300),
            vy: -30,
            life: 0.72,
            maxLife: 0.72,
            color: PATANG_CONFIG.PALETTE.chili,
            scale: 1,
          });
        }
      }
      continue;
    }
    if (r.tactic === 'pulling') {
      if (r.tacticTimer <= 0) {
        r.tactic = 'cruise';
        r.tacticTimer = 2.6 + rng() * 1.4;
      }
      continue;
    }
    // cruise
    if (r.tacticTimer <= 0) {
      if (activeRivalIndices.has(r.index) && state.time > 1.8 && rng() < 0.72) {
        r.tactic = 'windup';
        r.tacticTimer = 0.95;
        events.rivalWarned = true;
      } else {
        r.tactic = 'dheel';
        r.tacticTimer = 1.65;
      }
    }
  }

  // Advance gauge & apply passive duel friction
  if (activeDuels.length > 0) {
    state.clock += dt;
    state.manjhaHeat = clamp(state.manjhaHeat + PATANG_CONFIG.MANJHA_SAW_HEAT_RATE * dt, 0, 100);
    state.hotManjha = state.manjhaHeat >= PATANG_CONFIG.HOT_MANJHA_THRESHOLD;
    const heatMult = state.hotManjha ? PATANG_CONFIG.HOT_MANJHA_DPS_MULT : 1;
    const rivalDps =
      PATANG_CONFIG.RIVAL_PASSIVE_DPS *
      (1 + state.combo * PATANG_CONFIG.RIVAL_COMBO_FACTOR) *
      heatMult;
    for (const d of activeDuels) {
      const r = state.rivals[d.rivalIndex];
      if (!r || !r.alive) continue;
      const playerFrictionMult = state.dheelActive ? 0.35 : 1;
      const advMult = d.advantage === 'upper' ? PATANG_CONFIG.UPPER_CUT_BONUS : 1;
      r.s = Math.max(0, r.s - rivalDps * advMult * dt);
      p.s = Math.max(
        0,
        p.s - PATANG_CONFIG.PLAYER_PASSIVE_DPS * r.spec.aggr * playerFrictionMult * dt,
      );

      if (rng() < dt * (state.hotManjha ? 34 : 24)) {
        addParticle(state.particles, {
          x: d.hitPoint.x + (rng() - 0.5) * 4,
          y: d.hitPoint.y + (rng() - 0.5) * 4,
          vx: (rng() - 0.5) * (state.hotManjha ? 110 : 78),
          vy: (rng() - 0.5) * (state.hotManjha ? 110 : 78),
          life: state.hotManjha ? 0.32 : 0.24,
          maxLife: 0.32,
          size: state.hotManjha ? 2.4 + rng() * 2 : 2 + rng() * 1.6,
          color:
            r.tactic === 'windup'
              ? PATANG_CONFIG.PALETTE.chili
              : state.hotManjha
                ? PATANG_CONFIG.PALETTE.gold
                : '#ffffff',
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
      r.catchable = true;
      r.caught = false;
      r.stubPoint = { x: (r.spec.ax + r.x) * 0.5, y: (PATANG_CONFIG.RIVAL_AY + r.y) * 0.5 + 10 };
      r.stubTimer = 0.72;
      r.cutVx = (r.x > 180 ? -22 : 26) + (rng() - 0.5) * 24;
      r.cutVy = -26;
      r.cutSpin = (rng() > 0.5 ? 1 : -1) * (2.4 + rng() * 1.6);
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

  // Resolve win or lose (allow small extra catch window? keep deterministic fast resolution)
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

/** Re-export lightweight seasonal Uttarayan check (keeps engine bundle clean on homepage). */
export { isUttarayanSpecialActive } from '@/lib/patangSeasonal';

/** Single-key localStorage helpers (`pt.v1`). */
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
    const validKit =
      parsed.kitId && parsed.kitId in MANJHA_KITS ? parsed.kitId : undefined;
    const validPat =
      parsed.kitePattern && parsed.kitePattern in KITE_PATTERNS
        ? parsed.kitePattern
        : undefined;
    return {
      best: cleanBest,
      ...(typeof parsed.muted === 'boolean' ? { muted: parsed.muted } : {}),
      ...(validKit ? { kitId: validKit } : {}),
      ...(validPat ? { kitePattern: validPat } : {}),
      ...(typeof parsed.totalCaught === 'number' && parsed.totalCaught >= 0
        ? { totalCaught: Math.floor(parsed.totalCaught) }
        : {}),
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
        ...(next.kitId && next.kitId in MANJHA_KITS ? { kitId: next.kitId } : {}),
        ...(next.kitePattern && next.kitePattern in KITE_PATTERNS
          ? { kitePattern: next.kitePattern }
          : {}),
        ...(typeof next.totalCaught === 'number' && next.totalCaught >= 0
          ? { totalCaught: Math.floor(next.totalCaught) }
          : {}),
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
