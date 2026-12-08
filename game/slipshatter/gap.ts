import { SLIP_SHATTER_CONFIG } from './config';
import type { CandidateGap, GapTier, HazardSphere } from './types';

export interface GapPassEvent {
  idA: number;
  idB: number;
  midX: number;
  midY: number;
  surfaceGap: number;
  tier: GapTier;
  normalX: number;
  normalY: number;
}

/**
 * Classifies surface clearance between two hazard spheres into precision snap tiers.
 */
export function classifyGapTier(surfaceGap: number): GapTier {
  if (surfaceGap <= SLIP_SHATTER_CONFIG.gapPerfectMaxSurface) return 'perfect';
  if (surfaceGap <= SLIP_SHATTER_CONFIG.gapCloseMaxSurface) return 'close';
  return 'normal';
}

/**
 * Computes active visual candidate gaps between pairs of alive hazards within snap range.
 * Only pairs with survivable safe clearance render the subtle cyan tether line.
 */
export function findCandidateGaps(hazards: readonly HazardSphere[]): CandidateGap[] {
  const candidates: CandidateGap[] = [];
  const len = hazards.length;

  for (let i = 0; i < len; i++) {
    const a = hazards[i];
    if (a.state !== 'alive') continue;

    for (let j = i + 1; j < len; j++) {
      const b = hazards[j];
      if (b.state !== 'alive') continue;

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1e-4) continue;

      const surfaceGap = dist - (a.radius + b.radius);
      const safeGap = dist - (a.hitRadius + b.hitRadius);

      if (safeGap < SLIP_SHATTER_CONFIG.gapMinSafeWidth - 0.14) continue;
      if (surfaceGap > SLIP_SHATTER_CONFIG.gapNormalMaxSurface) continue;

      const ux = dx / dist;
      const uy = dy / dist;
      const ax = a.x + ux * a.radius;
      const ay = a.y + uy * a.radius;
      const bx = b.x - ux * b.radius;
      const by = b.y - uy * b.radius;

      const tNorm =
        1 -
        Math.min(
          1,
          Math.max(
            0,
            (surfaceGap - SLIP_SHATTER_CONFIG.gapPerfectMaxSurface * 0.5) /
              Math.max(0.01, SLIP_SHATTER_CONFIG.gapNormalMaxSurface)
          )
        );

      const idLow = a.id < b.id ? a.id : b.id;
      const idHigh = a.id < b.id ? b.id : a.id;

      candidates.push({
        key: `${idLow}:${idHigh}`,
        idA: a.id,
        idB: b.id,
        ax,
        ay,
        bx,
        by,
        midX: (ax + bx) * 0.5,
        midY: (ay + by) * 0.5,
        surfaceGap,
        safeGap,
        tension01: tNorm,
        tier: classifyGapTier(surfaceGap),
      });
    }
  }

  return candidates;
}

/**
 * Exact 2D segment-segment intersection test avoiding tunneling across high player speeds.
 * Segment P: (p0 -> p1), Segment Q: (q0 -> q1). Returns true when properly crossing inside margins.
 */
function segmentsIntersect(
  p0x: number,
  p0y: number,
  p1x: number,
  p1y: number,
  q0x: number,
  q0y: number,
  q1x: number,
  q1y: number
): boolean {
  const rx = p1x - p0x;
  const ry = p1y - p0y;
  const sx = q1x - q0x;
  const sy = q1y - q0y;

  const denom = rx * sy - ry * sx;
  if (Math.abs(denom) < 1e-7) return false;

  const qpx = q0x - p0x;
  const qpy = q0y - p0y;

  const t = (qpx * sy - qpy * sx) / denom;
  const u = (qpx * ry - qpy * rx) / denom;

  // Player segment crossed cleanly and intersection lies strictly inside hazard edges
  return t >= 0 && t <= 1 && u >= 0.01 && u <= 0.99;
}

/**
 * Detects genuine gap traversals from player motion segment (prevX, prevY) -> (currX, currY).
 * Maintains `sideSignByPair` so hovering or jiggling on a seam never double-triggers,
 * and filters already-consumed hazards atomically across multiple pairs.
 */
export function detectGapCrossings(
  hazards: readonly HazardSphere[],
  prevX: number,
  prevY: number,
  currX: number,
  currY: number,
  playerSpeed: number,
  sideSignByPair: Map<string, number>
): GapPassEvent[] {
  const activeKeys = new Set<string>();
  const passes: GapPassEvent[] = [];
  const consumed = new Set<number>();

  if (playerSpeed < SLIP_SHATTER_CONFIG.gapMinPassSpeed && Math.hypot(currX - prevX, currY - prevY) < 1e-4) {
    return passes;
  }

  const len = hazards.length;
  for (let i = 0; i < len; i++) {
    const a = hazards[i];
    if (a.state !== 'alive' || consumed.has(a.id)) continue;

    for (let j = i + 1; j < len; j++) {
      const b = hazards[j];
      if (b.state !== 'alive' || consumed.has(b.id) || consumed.has(a.id)) continue;

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 1e-4) continue;

      const safeGap = dist - (a.hitRadius + b.hitRadius);
      const surfaceGap = dist - (a.radius + b.radius);

      if (safeGap < 2 * SLIP_SHATTER_CONFIG.playerHitRadius * 0.94) continue;
      if (surfaceGap > SLIP_SHATTER_CONFIG.gapNormalMaxSurface) continue;

      const ux = dx / dist;
      const uy = dy / dist;
      const nx = -uy;
      const ny = ux;

      const midX = (a.x + b.x) * 0.5;
      const midY = (a.y + b.y) * 0.5;

      const idLow = a.id < b.id ? a.id : b.id;
      const idHigh = a.id < b.id ? b.id : a.id;
      const key = `${idLow}:${idHigh}`;
      activeKeys.add(key);

      // Edge-to-edge gap chord inside sphere hitboxes
      const q0x = a.x + ux * (a.hitRadius * 0.95);
      const q0y = a.y + uy * (a.hitRadius * 0.95);
      const q1x = b.x - ux * (b.hitRadius * 0.95);
      const q1y = b.y - uy * (b.hitRadius * 0.95);

      const signedCurr = (currX - midX) * nx + (currY - midY) * ny;
      const prevSign = sideSignByPair.get(key);

      // Only trigger if swept motion crossed chord line AND player genuinely changed side
      if (segmentsIntersect(prevX, prevY, currX, currY, q0x, q0y, q1x, q1y)) {
        const signedPrev = (prevX - midX) * nx + (prevY - midY) * ny;
        const distinctSide =
          prevSign === undefined ? signedPrev * signedCurr <= 0 : prevSign * signedCurr <= 0;

        if (distinctSide && playerSpeed >= SLIP_SHATTER_CONFIG.gapMinPassSpeed) {
          consumed.add(a.id);
          consumed.add(b.id);
          passes.push({
            idA: a.id,
            idB: b.id,
            midX: (q0x + q1x) * 0.5,
            midY: (q0y + q1y) * 0.5,
            surfaceGap,
            tier: classifyGapTier(surfaceGap),
            normalX: nx,
            normalY: ny,
          });
          continue;
        }
      }

      if (Math.abs(signedCurr) > 0.08) {
        sideSignByPair.set(key, Math.sign(signedCurr));
      }
    }
  }

  for (const existing of sideSignByPair.keys()) {
    if (!activeKeys.has(existing)) {
      sideSignByPair.delete(existing);
    }
  }

  return passes;
}
