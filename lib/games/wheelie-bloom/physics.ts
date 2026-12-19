import {
  WHEELIE_CONFIG,
  chargeToBurstAltitude,
  chargeToBurstRadius,
  chargeToFlightDuration,
  clamp,
  lerp,
} from './config';
import type { BurstPrediction, ImpactEvent, MotorcycleState, ScarfNode, StarEntity, Vec2 } from './types';
import { computeChainPreview } from './chain';

export function createInitialScarf(nodes = WHEELIE_CONFIG.BIKE.scarfNodes): ScarfNode[] {
  const seg = WHEELIE_CONFIG.BIKE.scarfSegLen;
  const arr: ScarfNode[] = [];
  for (let i = 0; i < nodes; i++) {
    arr.push({
      x: -i * seg,
      y: i * 0.4,
      px: -i * seg,
      py: i * 0.4,
    });
  }
  return arr;
}

export function createInitialMotorcycle(startWorldX = 0): MotorcycleState {
  return {
    worldX: startWorldX,
    speed: WHEELIE_CONFIG.BIKE.baseCruiseSpeed,
    angle: 0,
    angVel: 0,
    charge: 0,
    chargeStage: 0,
    holdTime: 0,
    wheelAngle: 0,
    frontCompression: 0,
    rearCompression: 0,
    frontCompVel: 0,
    engineVib: 0,
    idlePhase: 0,
    holding: false,
    returning: false,
    queuedInput: 'none',
    releaseAngle: 0,
    returnElapsed: 0,
    returnDuration: 0.14,
    releasedCharge: 0,
    maxPulseFired: false,
    landingFlash: 0,
    recoilTimer: 0,
    salute: 0,
    scarf: createInitialScarf(),
  };
}

export function computeChargeStage(charge: number): 0 | 1 | 2 | 3 | 4 {
  if (charge <= 0.04) return 0;
  if (charge < 0.3) return 1;
  if (charge < 0.62) return 2;
  if (charge < 0.96) return 3;
  return 4;
}

/**
 * Exact return duration from release angle to tire-road impact.
 * Shared verbatim between live simulation and predictive aiming indicator.
 */
export function computeSlamDuration(angleRad: number): number {
  const t = clamp(angleRad / WHEELIE_CONFIG.BIKE.maxSafeAngleRad, 0, 1);
  return lerp(WHEELIE_CONFIG.BIKE.returnMinDurationSec, WHEELIE_CONFIG.BIKE.returnMaxDurationSec, t);
}

/**
 * Computes front tire horizontal contact offset from rear axle when bike is level
 * (with tiny nose-down compression shift on landing).
 */
export function getFrontContactWorldX(bike: MotorcycleState): number {
  return bike.worldX + WHEELIE_CONFIG.BIKE.wheelbase;
}

/**
 * Steps motorcycle physics by one fixed simulation timestep (dt = 1/120s).
 * Returns an ImpactEvent at the exact instant the front tire contacts the asphalt.
 */
export function stepMotorcycle(
  bike: MotorcycleState,
  dt: number,
  targetSpeed: number,
  opts: { allowLaunch: boolean; reducedMotion?: boolean },
): { impact: ImpactEvent | null; maxChargeJustReached: boolean } {
  const cfg = WHEELIE_CONFIG.BIKE;
  let impact: ImpactEvent | null = null;
  let maxChargeJustReached = false;

  // Smooth cruise speed adaptation
  bike.speed += (targetSpeed - bike.speed) * clamp(dt * 4.5, 0, 1);
  bike.worldX += bike.speed * dt;
  bike.wheelAngle += (bike.speed / cfg.rearWheelRadius) * dt;
  bike.idlePhase += dt;

  // Engine subtle tactile pulse
  const revBoost = bike.holding ? 1 + bike.charge * 1.8 : 1;
  bike.engineVib = opts.reducedMotion
    ? 0
    : Math.sin(bike.idlePhase * (22 + revBoost * 18)) * (0.45 + bike.charge * 0.6);

  if (bike.landingFlash > 0) bike.landingFlash = Math.max(0, bike.landingFlash - dt);
  if (bike.recoilTimer > 0) bike.recoilTimer = Math.max(0, bike.recoilTimer - dt);
  bike.salute = Math.max(0, bike.salute - dt);

  // Suspension spring-damper recovery
  const k = 195;
  const c = 18;
  const frontForce = -k * bike.frontCompression - c * bike.frontCompVel;
  bike.frontCompVel += frontForce * dt;
  bike.frontCompression = clamp(bike.frontCompression + bike.frontCompVel * dt, -0.18, 1.0);
  bike.rearCompression += (0 - bike.rearCompression) * clamp(dt * 12, 0, 1);

  if (bike.holding && !bike.returning) {
    bike.holdTime += dt;
    const prevCharge = bike.charge;
    bike.charge = clamp(bike.holdTime / cfg.fullChargeDurationSec, 0, 1);
    bike.chargeStage = computeChargeStage(bike.charge);

    if (prevCharge < 1 && bike.charge >= 1 && !bike.maxPulseFired) {
      bike.maxPulseFired = true;
      maxChargeJustReached = true;
    }

    // Desired angle climbs naturally with wheelie torque + subtle breathing hover at cap
    const hoverWave = bike.charge >= 1 ? Math.sin(bike.holdTime * 6.4) * 0.032 : 0;
    const targetAngle =
      lerp(cfg.minWheelieRad, cfg.maxSafeAngleRad, Math.pow(bike.charge, 0.85)) + hoverWave;

    const accel = (targetAngle - bike.angle) * (cfg.riseAngularAccel * 6.2) - bike.angVel * cfg.riseDamping;
    bike.angVel = clamp(bike.angVel + accel * dt, -cfg.riseMaxOmega * 1.4, cfg.riseMaxOmega);
    bike.angle = clamp(bike.angle + bike.angVel * dt, 0, cfg.maxSafeAngleRad + 0.06);

    // Slight rear squat under wheelie torque transfer
    bike.rearCompression = clamp(0.14 + bike.charge * 0.28, 0, 0.5);
  } else if (bike.returning) {
    bike.returnElapsed += dt;
    const u = clamp(bike.returnElapsed / Math.max(0.05, bike.returnDuration), 0, 1);
    // Accelerating gravity slam curve (quadratic ease-in feels heavy & punchy!)
    const fallProgress = u * u * 0.78 + u * 0.22;
    bike.angle = lerp(bike.releaseAngle, 0, fallProgress);
    bike.angVel = -(bike.releaseAngle / Math.max(0.05, bike.returnDuration)) * (0.4 + u * 1.6);

    if (u >= 1) {
      bike.angle = 0;
      bike.angVel = 0;
      bike.returning = false;
      bike.landingFlash = 0.28;
      bike.recoilTimer = 0.14;

      const landedCharge = bike.releasedCharge;
      bike.charge = 0;
      bike.chargeStage = 0;
      bike.holdTime = 0;
      bike.releasedCharge = 0;
      bike.maxPulseFired = false;

      // Crisp front fork compression proportional to drop intensity
      const slamPower = clamp(0.32 + landedCharge * 0.68, 0.3, 1.0);
      bike.frontCompression = slamPower;
      bike.frontCompVel = 2.8 * slamPower;
      bike.rearCompression = 0.16 * slamPower;

      if (opts.allowLaunch && landedCharge >= cfg.minLaunchCharge) {
        impact = {
          impactX: getFrontContactWorldX(bike),
          charge: landedCharge,
          burstAlt: chargeToBurstAltitude(landedCharge),
          flightDuration: chargeToFlightDuration(landedCharge),
          pattern: 'chrysanthemum',
          launchColor: WHEELIE_CONFIG.COLORS.gold,
        };
      }
      const queued = bike.queuedInput;
      bike.queuedInput = 'none';
      if (opts.allowLaunch && queued !== 'none') {
        startWheelieHold(bike);
        if (queued === 'tap') releaseWheelieHold(bike);
      }
    }
  } else {
    // Cruising level with subtle organic road bounce
    const cruiseAngle = opts.reducedMotion ? 0 : Math.sin(bike.idlePhase * 5.2) * 0.012 + 0.014;
    const accel = (cruiseAngle - bike.angle) * 28 - bike.angVel * 8.5;
    bike.angVel += accel * dt;
    bike.angle = clamp(bike.angle + bike.angVel * dt, -0.02, cfg.maxSafeAngleRad);
    bike.charge = Math.max(0, bike.charge - dt * 5);
    bike.chargeStage = computeChargeStage(bike.charge);
  }

  return { impact, maxChargeJustReached };
}

export function startWheelieHold(bike: MotorcycleState): void {
  if (bike.holding) return;
  // Landing is committed. Buffer one follow-up, even if released before contact.
  if (bike.returning) {
    bike.queuedInput = 'held';
    return;
  }
  bike.holdTime = Math.max(bike.holdTime, 0.05);
  bike.charge = Math.max(bike.charge, 0.05);
  bike.holding = true;
  bike.maxPulseFired = false;
}

export function releaseWheelieHold(bike: MotorcycleState): boolean {
  if (bike.returning && bike.queuedInput === 'held') {
    bike.queuedInput = 'tap';
    return true;
  }
  if (!bike.holding) return false;
  bike.holding = false;
  bike.returning = true;
  bike.releaseAngle = Math.max(bike.angle, WHEELIE_CONFIG.BIKE.minWheelieRad);
  bike.returnElapsed = 0;
  bike.returnDuration = computeSlamDuration(bike.releaseAngle);
  // Guarantee even a rapid quick tap launches a satisfying low firework
  bike.releasedCharge = clamp(Math.max(bike.charge, 0.08), 0.08, 1);
  return true;
}

/**
 * Updates the flowing cream cloth scarf attached to the rider's neck anchor.
 * Nodes live in bike-canvas local space relative to anchor at (0, 0) moving backwards (-X).
 */
export function stepScarf(
  scarf: ScarfNode[],
  anchorX: number,
  anchorY: number,
  bikeSpeed: number,
  bikeAngVel: number,
  timeSec: number,
  dt: number,
  reducedMotion: boolean,
): void {
  if (scarf.length === 0) return;
  const seg = WHEELIE_CONFIG.BIKE.scarfSegLen;
  const wind = -bikeSpeed * (reducedMotion ? 0.55 : 0.95);
  const whip = bikeAngVel * 26;

  // Pin node 0 strictly to rider collar
  scarf[0].x = anchorX;
  scarf[0].y = anchorY;
  scarf[0].px = anchorX;
  scarf[0].py = anchorY;

  for (let i = 1; i < scarf.length; i++) {
    const n = scarf[i];
    const vx = (n.x - n.px) * 0.84;
    const vy = (n.y - n.py) * 0.84;
    n.px = n.x;
    n.py = n.y;

    const flutter = reducedMotion
      ? 0
      : Math.sin(timeSec * 12.5 - i * 0.85) * (1.2 + i * 0.42);
    const lift = -0.88 * (bikeSpeed / 140) + Math.sin(timeSec * 6.5 - i * 0.6) * (reducedMotion ? 0 : 0.45);

    n.x += vx + wind * dt * 0.24;
    n.y += vy + (lift * 48 + flutter * 30 - whip * (i / scarf.length)) * dt * 0.16;
  }

  // Distance constraint solver (3 iterations keep silk crisp without rubbery stretching)
  for (let iter = 0; iter < 3; iter++) {
    scarf[0].x = anchorX;
    scarf[0].y = anchorY;
    for (let i = 1; i < scarf.length; i++) {
      const a = scarf[i - 1];
      const b = scarf[i];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      const diff = (dist - seg) / dist;
      if (i === 1) {
        b.x -= dx * diff;
        b.y -= dy * diff;
      } else {
        a.x += dx * diff * 0.12;
        a.y += dy * diff * 0.12;
        b.x -= dx * diff * 0.88;
        b.y -= dy * diff * 0.88;
      }
      // Keep scarf trailing backward gracefully behind the helmet
      if (b.x > a.x + 1.5) b.x = a.x + 1.5;
    }
  }
}

/**
 * Predicts exact burst point & deterministic chain reaction preview for current hold state.
 * Matches live simulation equations verbatim!
 */
export function predictBurst(bike: MotorcycleState, stars: StarEntity[], timeSec?: number, radiusBonus = 0): BurstPrediction {
  const effectiveCharge = bike.returning
    ? bike.releasedCharge
    : clamp(Math.max(bike.charge, 0.08), 0.08, 1);
  const effectiveAngle = bike.returning
    ? bike.releaseAngle
    : Math.max(bike.angle, WHEELIE_CONFIG.BIKE.minWheelieRad);

  const slamDuration = bike.returning
    ? Math.max(0, bike.returnDuration - bike.returnElapsed)
    : computeSlamDuration(effectiveAngle);
  const impactX = bike.worldX + bike.speed * slamDuration + WHEELIE_CONFIG.BIKE.wheelbase;
  const burstAlt = chargeToBurstAltitude(effectiveCharge);
  const burstRadius = chargeToBurstRadius(effectiveCharge) + radiusBonus;
  const flightDuration = chargeToFlightDuration(effectiveCharge);

  // Stars drift while the wheel lands and the rocket climbs. Aim at their future height.
  const future = timeSec === undefined ? stars : stars.map(s => ({
    ...s, alt: starHeight(s, timeSec + slamDuration + flightDuration),
  }));
  const preview = computeChainPreview(impactX, burstAlt, burstRadius, future);

  return {
    impactX,
    burstAlt,
    burstRadius,
    perfectRadius: WHEELIE_CONFIG.FIREWORK.perfectRadius,
    flightDuration,
    slamDuration,
    directStarIds: preview.directStarIds,
    chainStarIds: preview.chainStarIds,
    projectedChainCount: preview.directStarIds.length + preview.chainStarIds.length,
    projectedPerfect: preview.isPerfect,
  };
}

/**
 * Analytical 2-bone IK solver keeping rider hands locked on handlebars and boots
 * locked on footpegs regardless of wheelie pitch or landing compression.
 */
export function solveTwoBoneIK(
  root: Vec2,
  target: Vec2,
  len1: number,
  len2: number,
  bendDir: 1 | -1,
): Vec2 {
  const dx = target.x - root.x;
  const dy = target.y - root.y;
  const maxReach = len1 + len2 - 0.5;
  const minReach = Math.abs(len1 - len2) + 0.5;
  const dist = clamp(Math.hypot(dx, dy) || 0.001, minReach, maxReach);
  const baseAngle = Math.atan2(dy, dx);
  const cosAngle = clamp((len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist), -1, 1);
  const offset = Math.acos(cosAngle) * bendDir;
  return {
    x: root.x + Math.cos(baseAngle + offset) * len1,
    y: root.y + Math.sin(baseAngle + offset) * len1,
  };
}

export function starHeight(s: StarEntity, time: number): number {
  return s.baseAlt + Math.sin(time * 2.2 + s.bobPhase) * s.bobAmp;
}
