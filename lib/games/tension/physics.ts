// TENSION — Pure Deterministic Physics, Trajectory Prediction, Progression & Scoring

import { BALL_SPECS, TENSION_CONFIG } from './config';
import type {
  BallVariant,
  RibbonState,
  TensionBall,
  TensionStorageV1,
  TensionTarget,
} from './types';

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createRibbon(): RibbonState {
  return {
    x: TENSION_CONFIG.ARENA.width * 0.5,
    y: TENSION_CONFIG.PHYSICS.ribbonRestY,
    width: TENSION_CONFIG.PHYSICS.ribbonWidth,
    pullX: 0,
    pullY: 0,
    recoilY: 0,
    recoilVy: 0,
    ripplePhase: 0,
    rippleAmp: 0,
  };
}

export function clampRibbonX(x: number, width: number = TENSION_CONFIG.PHYSICS.ribbonWidth): number {
  const half = width * 0.5;
  return clamp(x, half + 8, TENSION_CONFIG.ARENA.width - half - 8);
}

/**
 * Clamps raw pull offsets within maximum horizontal/vertical stretch limits.
 */
export function clampPull(rawX: number, rawY: number): { pullX: number; pullY: number } {
  return {
    pullX: clamp(rawX, -TENSION_CONFIG.PHYSICS.maxPullX, TENSION_CONFIG.PHYSICS.maxPullX),
    pullY: clamp(rawY, 0, TENSION_CONFIG.PHYSICS.maxPullY),
  };
}

/**
 * Computes launch velocity for a given pull vector and ball variant.
 * Pulling left launches right; pulling farther downward increases power.
 */
export function computeLaunchVelocity(
  pullX: number,
  pullY: number,
  variant: BallVariant = 'normal'
): { vx: number; vy: number } {
  const spec = BALL_SPECS[variant];
  const { launchVelXFactor, launchVelYFactor, launchMinVy } = TENSION_CONFIG.PHYSICS;
  const vx = -pullX * launchVelXFactor * spec.launchScale;
  const vy = -Math.max(launchMinVy, pullY * launchVelYFactor) * spec.launchScale;
  return { vx, vy };
}

/**
 * Computes where a caught ball sits on the stretched elastic ribbon.
 * Must match both rendered ribbon apex and launch origin!
 */
export function getCaughtBallPosition(
  ribbon: RibbonState,
  variant: BallVariant = 'normal'
): { x: number; y: number } {
  const spec = BALL_SPECS[variant];
  const sag = Math.min(18, 6 * spec.ribbonSagScale);
  const x = clamp(ribbon.x + ribbon.pullX * 0.72, spec.radius + 4, TENSION_CONFIG.ARENA.width - spec.radius - 4);
  const y = ribbon.y + ribbon.pullY * 0.78 + ribbon.recoilY + sag;
  return { x, y };
}

export interface StepBallOutcome {
  hitLeftWall: boolean;
  hitRightWall: boolean;
  hitCeiling: boolean;
}

/**
 * Single fixed-timestep physics step for a moving ball (shared by live flight AND trajectory prediction).
 */
export function advanceBallStep(
  ball: { x: number; y: number; vx: number; vy: number; r: number; wallBounces: number },
  variant: BallVariant,
  dt: number
): StepBallOutcome {
  const spec = BALL_SPECS[variant];
  const g = TENSION_CONFIG.PHYSICS.gravity * spec.gravityScale;
  const W = TENSION_CONFIG.ARENA.width;

  // Semi-implicit Euler integration for stable, energy-consistent arcs
  ball.vy += g * dt;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  const out: StepBallOutcome = {
    hitLeftWall: false,
    hitRightWall: false,
    hitCeiling: false,
  };

  if (ball.x - ball.r < 0) {
    ball.x = ball.r;
    ball.vx = Math.abs(ball.vx) * spec.wallRestitution;
    ball.wallBounces += 1;
    out.hitLeftWall = true;
  } else if (ball.x + ball.r > W) {
    ball.x = W - ball.r;
    ball.vx = -Math.abs(ball.vx) * spec.wallRestitution;
    ball.wallBounces += 1;
    out.hitRightWall = true;
  }

  if (ball.y - ball.r < 0) {
    ball.y = ball.r;
    ball.vy = Math.abs(ball.vy) * spec.ceilingRestitution;
    out.hitCeiling = true;
  }

  return out;
}

/**
 * Predicts exact trajectory points using the same `advanceBallStep` physics as real flight.
 */
export function predictTrajectoryPoints(
  ribbon: RibbonState,
  variant: BallVariant,
  steps = TENSION_CONFIG.PHYSICS.trajectorySteps
): { x: number; y: number; bounced: boolean }[] {
  if (ribbon.pullY < TENSION_CONFIG.PHYSICS.minLaunchPullY) return [];
  const start = getCaughtBallPosition(ribbon, variant);
  const vel = computeLaunchVelocity(ribbon.pullX, ribbon.pullY, variant);
  const spec = BALL_SPECS[variant];
  const sim = {
    x: start.x,
    y: start.y,
    vx: vel.vx,
    vy: vel.vy,
    r: spec.radius,
    wallBounces: 0,
  };

  const dt = TENSION_CONFIG.PHYSICS.trajectoryDt;
  const subSteps = 2;
  const subDt = dt / subSteps;
  const pts: { x: number; y: number; bounced: boolean }[] = [];

  for (let i = 0; i < steps; i++) {
    let bounced = false;
    for (let s = 0; s < subSteps; s++) {
      const res = advanceBallStep(sim, variant, subDt);
      if (res.hitLeftWall || res.hitRightWall || res.hitCeiling) bounced = true;
    }
    pts.push({ x: sim.x, y: sim.y, bounced });
    if (sim.y > TENSION_CONFIG.ARENA.dangerFloorY) break;
  }

  return pts;
}

/**
 * Checks whether a falling ball intersects the elastic ribbon catching zone.
 */
export function checkRibbonCatch(
  ball: TensionBall,
  prevY: number,
  ribbon: RibbonState
): boolean {
  if (ball.phase !== 'falling' && ball.phase !== 'flying') return false;
  if (ball.vy <= 0) return false;
  const halfW = ribbon.width * 0.5 + ball.r * 0.48;
  if (Math.abs(ball.x - ribbon.x) > halfW) return false;

  const catchTop = ribbon.y + ribbon.recoilY - ball.r - 4;
  const catchBottom = ribbon.y + ribbon.recoilY + 24;
  return (
    (prevY + ball.r <= catchBottom && ball.y + ball.r >= catchTop) ||
    (ball.y >= catchTop && ball.y <= catchBottom)
  );
}

/**
 * Checks target collision and whether it qualifies as a Perfect Center Hit.
 */
export function checkTargetHit(
  ball: TensionBall,
  target: TensionTarget
): { hit: boolean; perfect: boolean } {
  const dx = ball.x - target.x;
  const dy = ball.y - target.y;
  const distSq = dx * dx + dy * dy;
  const hitR = ball.r + target.r;
  if (distSq > hitR * hitR) {
    return { hit: false, perfect: false };
  }
  const perfectR = target.r * TENSION_CONFIG.GAMEPLAY.perfectRatio + ball.r * 0.35;
  return {
    hit: true,
    perfect: distSq <= perfectR * perfectR,
  };
}

/**
 * Updates elastic ribbon spring physics when not actively pulled.
 */
export function stepRibbonSpring(ribbon: RibbonState, dt: number, isPulling: boolean): void {
  if (!isPulling) {
    const k = TENSION_CONFIG.PHYSICS.ribbonSpringK;
    const damp = TENSION_CONFIG.PHYSICS.ribbonDamping;
    const acc = -k * ribbon.recoilY - damp * ribbon.recoilVy;
    ribbon.recoilVy += acc * dt;
    ribbon.recoilY += ribbon.recoilVy * dt;

    ribbon.pullX *= Math.max(0, 1 - dt * 16);
    ribbon.pullY *= Math.max(0, 1 - dt * 16);
  }
  if (ribbon.rippleAmp > 0.05) {
    ribbon.ripplePhase += dt * 28;
    ribbon.rippleAmp *= Math.max(0, 1 - dt * 6.5);
  } else {
    ribbon.rippleAmp = 0;
  }
}

/**
 * Selects difficulty stage parameters based on elapsed round seconds (0..60s).
 */
export function getDifficultyAtElapsed(elapsedSec: number): {
  targetRadius: number;
  moveAmpX: number;
  moveFreq: number;
  allowedVariants: BallVariant[];
} {
  if (elapsedSec < 15) {
    return {
      targetRadius: 29,
      moveAmpX: 0,
      moveFreq: 0,
      allowedVariants: ['normal'],
    };
  }
  if (elapsedSec < 30) {
    return {
      targetRadius: 27,
      moveAmpX: 46,
      moveFreq: 1.15,
      allowedVariants: ['normal', 'normal', 'light'],
    };
  }
  if (elapsedSec < 45) {
    return {
      targetRadius: 24,
      moveAmpX: 72,
      moveFreq: 1.55,
      allowedVariants: ['normal', 'heavy', 'light', 'bouncy'],
    };
  }
  return {
    targetRadius: 22,
    moveAmpX: 94,
    moveFreq: 2.05,
    allowedVariants: ['normal', 'heavy', 'light', 'bouncy', 'bouncy'],
  };
}

export function spawnTargetForElapsed(
  elapsedSec: number,
  prevTarget: TensionTarget | null,
  rng: () => number = Math.random
): TensionTarget {
  const diff = getDifficultyAtElapsed(elapsedSec);
  const { targetMinY, targetMaxY, targetMarginX, width } = TENSION_CONFIG.ARENA;
  const maxSafeAmp = Math.min(diff.moveAmpX, (width - targetMarginX * 2) * 0.45);
  const minX = targetMarginX + maxSafeAmp;
  const maxX = width - targetMarginX - maxSafeAmp;

  let baseX = minX + rng() * Math.max(10, maxX - minX);
  let baseY = targetMinY + rng() * (targetMaxY - targetMinY);

  // Avoid spawning right on top of the previous target so every shot feels fresh
  if (prevTarget) {
    for (let i = 0; i < 4; i++) {
      const dx = baseX - prevTarget.baseX;
      const dy = baseY - prevTarget.baseY;
      if (dx * dx + dy * dy > 78 * 78) break;
      baseX = minX + rng() * Math.max(10, maxX - minX);
      baseY = targetMinY + rng() * (targetMaxY - targetMinY);
    }
  }

  return {
    x: baseX,
    y: baseY,
    baseX,
    baseY,
    r: diff.targetRadius,
    vx: 0,
    vy: 0,
    movePhase: rng() * Math.PI * 2,
    moveAmpX: maxSafeAmp,
    moveAmpY: elapsedSec >= 45 ? 16 : 0,
    moveFreq: diff.moveFreq,
    pulseTimer: 0.25,
  };
}

export function stepTargetMotion(target: TensionTarget, dt: number): void {
  if (target.pulseTimer > 0) target.pulseTimer = Math.max(0, target.pulseTimer - dt);
  if (target.moveAmpX <= 0 && target.moveAmpY <= 0) return;
  target.movePhase += target.moveFreq * dt;
  const prevX = target.x;
  const prevY = target.y;
  target.x = target.baseX + Math.sin(target.movePhase) * target.moveAmpX;
  target.y = target.baseY + Math.cos(target.movePhase * 1.4) * target.moveAmpY;
  if (dt > 0) {
    target.vx = (target.x - prevX) / dt;
    target.vy = (target.y - prevY) / dt;
  }
}

export function spawnFallingBall(
  id: number,
  elapsedSec: number,
  rng: () => number = Math.random
): TensionBall {
  const diff = getDifficultyAtElapsed(elapsedSec);
  const variant =
    diff.allowedVariants[Math.floor(rng() * diff.allowedVariants.length)] ?? 'normal';
  const spec = BALL_SPECS[variant];
  const x = 64 + rng() * (TENSION_CONFIG.ARENA.width - 128);
  return {
    id,
    variant,
    x,
    y: 44,
    vx: 0,
    vy: TENSION_CONFIG.PHYSICS.initialFallVy,
    r: spec.radius,
    phase: 'falling',
    wallBounces: 0,
    wasLaunched: false,
    reachedLowDanger: false,
    catchAwardedOnSpawn: false,
    recoveryAwardedThisFlight: false,
    squashTimer: 0,
    trail: [],
  };
}

export function computeShotPoints(params: {
  perfect: boolean;
  wallBounces: number;
  combo: number;
}): { points: number; nextCombo: number } {
  const nextCombo = Math.min(TENSION_CONFIG.GAMEPLAY.maxCombo, params.combo + 1);
  const base = params.perfect
    ? TENSION_CONFIG.GAMEPLAY.points.perfectHit
    : TENSION_CONFIG.GAMEPLAY.points.targetHit;
  const bounceBonus =
    params.wallBounces > 0 ? TENSION_CONFIG.GAMEPLAY.points.wallBounceBonus : 0;
  return {
    points: (base + bounceBonus) * nextCombo,
    nextCombo,
  };
}

export function createDefaultTensionStorage(): TensionStorageV1 {
  return {
    bestScore: 0,
    bestAccuracy: 0,
    bestCombo: 0,
    totalGames: 0,
    tutorialDone: false,
    muted: false,
  };
}

function safeInt(val: unknown): number {
  return typeof val === 'number' && Number.isFinite(val) ? Math.max(0, Math.floor(val)) : 0;
}

export function loadTensionStorage(): TensionStorageV1 {
  const defaults = createDefaultTensionStorage();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(TENSION_CONFIG.STORAGE_KEY);
    if (!raw) return defaults;
    const p = JSON.parse(raw) as Partial<TensionStorageV1>;
    return {
      bestScore: safeInt(p.bestScore),
      bestAccuracy: Math.min(100, safeInt(p.bestAccuracy)),
      bestCombo: safeInt(p.bestCombo),
      totalGames: safeInt(p.totalGames),
      tutorialDone: Boolean(p.tutorialDone),
      muted: Boolean(p.muted),
    };
  } catch {
    return defaults;
  }
}

export function saveTensionStorage(data: TensionStorageV1): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TENSION_CONFIG.STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Graceful degradation if storage disabled/full
  }
}
