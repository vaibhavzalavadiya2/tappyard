import { ARCHETYPE_SPECS, SLIP_SHATTER_CONFIG } from './config';
import type { ArenaBounds, HazardSphere, SphereArchetype } from './types';
import type { SeededRng } from './rng';

export function targetHazardCount(elapsed: number): number {
  if (elapsed < 12) return 5;
  if (elapsed < 28) return 6;
  if (elapsed < 45) return 7;
  if (elapsed < 65) return 8;
  if (elapsed < 88) return 9;
  if (elapsed < 115) return 10;
  return Math.min(SLIP_SHATTER_CONFIG.maxHazardsCap, 11 + Math.floor((elapsed - 115) / 28));
}

export function speedScaleForTime(elapsed: number): number {
  return Math.min(1.42, 1 + elapsed * 0.0032);
}

export function pickArchetypeForWave(elapsed: number, rng: SeededRng): SphereArchetype {
  const roll = rng.next();
  if (elapsed < 16) return 'cruiser';
  if (elapsed < 36) {
    if (roll < 0.25) return 'monolith';
    return 'cruiser';
  }
  if (roll < 0.22) return 'monolith';
  if (roll < 0.52) return 'seeker';
  return 'cruiser';
}

/**
 * Finds an unfair-spawn-free coordinate inside the arena at least `minPlayerDist` away from the orb
 * and non-overlapping with existing hazards.
 */
export function createFairHazard(
  id: number,
  archetype: SphereArchetype,
  elapsed: number,
  bounds: ArenaBounds,
  playerX: number,
  playerY: number,
  existing: readonly HazardSphere[],
  rng: SeededRng,
  immediate = false
): HazardSphere {
  const spec = ARCHETYPE_SPECS[archetype];
  const spdMult = speedScaleForTime(elapsed);
  const pad = spec.visRadius + 0.55;
  const maxX = Math.max(1, bounds.halfW - pad);
  const maxY = Math.max(1, bounds.halfH - pad);

  const minPlayerDist =
    SLIP_SHATTER_CONFIG.spawnSafePlayerMult * (SLIP_SHATTER_CONFIG.playerVisRadius + spec.visRadius);

  let bestX = bounds.halfW * 0.65 * rng.sign();
  let bestY = bounds.halfH * 0.65 * rng.sign();
  let bestScore = -Infinity;

  for (let attempt = 0; attempt < 24; attempt++) {
    const x = rng.range(-maxX, maxX);
    const y = rng.range(-maxY, maxY);
    const dPlayer = Math.hypot(x - playerX, y - playerY);
    if (dPlayer < minPlayerDist) continue;

    let minOtherClear = Infinity;
    for (const h of existing) {
      const clear = Math.hypot(x - h.x, y - h.y) - (spec.visRadius + h.radius);
      if (clear < minOtherClear) minOtherClear = clear;
    }

    if (minOtherClear >= 1.2) {
      bestX = x;
      bestY = y;
      bestScore = minOtherClear;
      break;
    }

    const score = Math.min(dPlayer * 0.6, minOtherClear + dPlayer * 0.2);
    if (score > bestScore) {
      bestScore = score;
      bestX = x;
      bestY = y;
    }
  }

  // Bias initial heading smoothly inward toward mid-arena without aiming right at the player
  const toCenterAngle = Math.atan2(-bestY, -bestX) + rng.range(-0.85, 0.85);
  const speed = rng.range(spec.minSpeed, spec.maxSpeed) * spdMult;
  const vx = Math.cos(toCenterAngle) * speed;
  const vy = Math.sin(toCenterAngle) * speed;

  const axisAngle = toCenterAngle + Math.PI * 0.5;
  return {
    id,
    archetype,
    state: immediate ? 'alive' : 'spawning',
    x: bestX,
    y: bestY,
    vx,
    vy,
    radius: spec.visRadius,
    hitRadius: spec.hitRadius,
    spawnTimer: immediate ? 0 : SLIP_SHATTER_CONFIG.spawnWarnSec,
    shatterTimer: 0,
    chainDepthPending: 0,
    chainDirX: 1,
    chainDirY: 0,
    rotAxisX: Math.cos(axisAngle),
    rotAxisY: Math.sin(axisAngle),
    rotAngle: rng.range(0, Math.PI * 2),
    seed: rng.range(0, 100),
    pulse: 0,
  };
}
