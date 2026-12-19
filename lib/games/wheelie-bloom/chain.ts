import { WHEELIE_CONFIG } from './config';
import type { StarEntity } from './types';

export interface ChainPreviewResult {
  directStarIds: number[];
  chainStarIds: number[];
  isPerfect: boolean;
  closestDist: number;
}

export function missHint(wx: number, alt: number, star: StarEntity | null): string {
  if (!star || Math.hypot(star.wx - wx, star.alt - alt) > 160) return 'MISS';
  const dx = star.wx - wx;
  const dy = star.alt - alt;
  if (Math.abs(dy) > Math.abs(dx)) return dy > 0 ? 'TOO LOW' : 'TOO HIGH';
  return dx > 0 ? 'TOO EARLY' : 'TOO LATE';
}

/**
 * Deterministic BFS dry-run preview showing which stars will ignite directly
 * from a firework burst at (wx, alt) and which will chain sequentially.
 */
export function computeChainPreview(
  wx: number,
  alt: number,
  burstRadius: number,
  stars: StarEntity[],
): ChainPreviewResult {
  const direct: StarEntity[] = [];
  const visited = new Set<number>();
  let closestDist = Infinity;

  for (const s of stars) {
    if (s.state !== 'alive') continue;
    const d = Math.hypot(s.wx - wx, s.alt - alt);
    if (d < closestDist) closestDist = d;
    if (d <= burstRadius + s.radius) {
      direct.push(s);
      visited.add(s.id);
    }
  }

  const isPerfect = closestDist <= WHEELIE_CONFIG.FIREWORK.perfectRadius;
  const bonusRadius = isPerfect ? WHEELIE_CONFIG.FIREWORK.perfectChainBonus : 0;

  const chain: StarEntity[] = [];
  const queue: StarEntity[] = [...direct];
  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    const reach = curr.chainRadius + bonusRadius;
    for (const next of stars) {
      if (next.state !== 'alive' || visited.has(next.id) || next.formationId !== curr.formationId) continue;
      const d = Math.hypot(next.wx - curr.wx, next.alt - curr.alt);
      if (d <= reach + next.radius) {
        visited.add(next.id);
        chain.push(next);
        queue.push(next);
      }
    }
  }

  return {
    directStarIds: direct.map((s) => s.id),
    chainStarIds: chain.map((s) => s.id),
    isPerfect,
    closestDist,
  };
}

/**
 * Activates stars caught inside the initial firework burst at (wx, alt).
 * Returns count of direct hits and whether the blast scored a Perfect center hit.
 */
export function triggerInitialBurstOnStars(
  chainId: number,
  wx: number,
  alt: number,
  burstRadius: number,
  stars: StarEntity[],
): { directHits: StarEntity[]; isPerfect: boolean; closestStar: StarEntity | null } {
  const directHits: StarEntity[] = [];
  let closestDist = Infinity;
  let closestStar: StarEntity | null = null;

  for (const s of stars) {
    if (s.state !== 'alive') continue;
    const d = Math.hypot(s.wx - wx, s.alt - alt);
    if (d < closestDist) {
      closestDist = d;
      closestStar = s;
    }
    if (d <= burstRadius + s.radius) {
      s.state = 'queued';
      s.chainId = chainId;
      s.chainOrder = 0;
      s.queueTimer = 0; // ignite direct hits right away
      directHits.push(s);
    }
  }

  const isPerfect = closestDist <= WHEELIE_CONFIG.FIREWORK.perfectRadius && directHits.length > 0;
  return { directHits, isPerfect, closestStar };
}

/**
 * Propagates a chain step from one detonated star to all reachable live neighbors
 * with crisp staggered delays (60-90 ms) so players watch cascades sweep across the sky.
 */
export function propagateStarChain(
  source: StarEntity,
  bonusRadius: number,
  stars: StarEntity[],
): StarEntity[] {
  const triggered: StarEntity[] = [];
  const reach = source.chainRadius + bonusRadius;
  const stepDelay = WHEELIE_CONFIG.FIREWORK.chainStepDelaySec;

  for (const target of stars) {
    if (target.state !== 'alive' || target.formationId !== source.formationId) continue;
    const d = Math.hypot(target.wx - source.wx, target.alt - source.alt);
    if (d <= reach + target.radius) {
      target.state = 'queued';
      target.chainId = source.chainId;
      target.chainOrder = source.chainOrder + 1;
      // Slight radial stagger feels organic while remaining strictly deterministic
      target.queueTimer = stepDelay + Math.min(0.035, (d / Math.max(1, reach)) * 0.025);
      triggered.push(target);
    }
  }
  return triggered;
}
