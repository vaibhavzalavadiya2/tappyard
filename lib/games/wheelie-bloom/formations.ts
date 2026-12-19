import { WHEELIE_CONFIG, clamp, lerp } from './config';
import type { Rng } from './rng';
import type { FormationKind, Pickup, StarEntity, StarType } from './types';

function makeStar(
  id: number,
  formationId: number,
  wx: number,
  alt: number,
  type: StarType,
  bobPhase: number,
  isTutorial = false,
): StarEntity {
  const spec = WHEELIE_CONFIG.STARS[type];
  const clampedAlt = clamp(alt, WHEELIE_CONFIG.FIREWORK.minBurstAlt - 4, WHEELIE_CONFIG.FIREWORK.maxBurstAlt + 18);
  return {
    id,
    wx,
    alt: clampedAlt,
    baseAlt: clampedAlt,
    type,
    radius: isTutorial ? spec.radius + 6 : spec.radius,
    chainRadius: isTutorial ? spec.chainRadius + 16 : spec.chainRadius,
    value: spec.value,
    rotation: 0,
    bobPhase,
    bobAmp: isTutorial ? 2.5 : 4.2,
    state: 'alive',
    queueTimer: 0,
    chainId: -1,
    chainOrder: 0,
    previewHighlight: 0,
    previewDirect: false,
    isTutorial,
    formationId,
  };
}

export interface SpawnContext {
  nextStarId: number;
  formationId: number;
  anchorWx: number;
  elapsedSec: number;
  rng: Rng;
}

export interface SpawnResult {
  stars: StarEntity[];
  spanWx: number;
  nextStarId: number;
  kind: FormationKind;
}

/** Picks an authored formation tuned to elapsed competitive time (0-60s). */
export function pickFormationKind(elapsedSec: number, rng: Rng): FormationKind {
  if (elapsedSec < 10) {
    const pool: FormationKind[] = ['single', 'pair', 'triangle'];
    return pool[Math.floor(rng() * pool.length)];
  }
  if (elapsedSec < 20) {
    const pool: FormationKind[] = ['pair', 'triangle', 'crown', 'wave'];
    return pool[Math.floor(rng() * pool.length)];
  }
  if (elapsedSec < 35) {
    const pool: FormationKind[] = ['triangle', 'crown', 'bridge', 'wave', 'spiral'];
    return pool[Math.floor(rng() * pool.length)];
  }
  if (elapsedSec < 50) {
    const pool: FormationKind[] = ['crown', 'bridge', 'spiral', 'constellation', 'wave'];
    return pool[Math.floor(rng() * pool.length)];
  }
  // 50-60s Grand Finale: generous exciting chains!
  const pool: FormationKind[] = ['crown', 'bridge', 'spiral', 'constellation'];
  return pool[Math.floor(rng() * pool.length)];
}

export function spawnTutorialStep(
  step: 0 | 2,
  anchorWx: number,
  nextStarId: number,
  formationId: number,
): SpawnResult {
  if (step === 0) {
    // Paired with a 170-unit lead. A first hold of ~0.6 seconds hits the core.
    return {
      stars: [makeStar(nextStarId, formationId, anchorWx, 235, 'gold', 0, true)],
      spanWx: 60,
      nextStarId: nextStarId + 1,
      kind: 'single',
    };
  }
  // Iconic 4-star diamond (matching reference HOLD/RELEASE/CHAIN!) for first chain reaction!
  const alt = 205;
  const r = 46;
  return {
    stars: [
      makeStar(nextStarId, formationId, anchorWx, alt - r, 'gold', 0, true),
      makeStar(nextStarId + 1, formationId, anchorWx - r, alt, 'gold', 0.9, true),
      makeStar(nextStarId + 2, formationId, anchorWx + r, alt, 'gold', 1.8, true),
      makeStar(nextStarId + 3, formationId, anchorWx, alt + r, 'gold', 2.7, true),
    ],
    spanWx: r * 2,
    nextStarId: nextStarId + 4,
    kind: 'crown',
  };
}

export function spawnFormation(ctx: SpawnContext, forcedKind?: FormationKind): SpawnResult {
  const kind = forcedKind ?? pickFormationKind(ctx.elapsedSec, ctx.rng);
  const { anchorWx, formationId, rng, elapsedSec } = ctx;
  let id = ctx.nextStarId;
  const stars: StarEntity[] = [];
  const allowSpecial = elapsedSec >= 18;
  const allowRainbow = elapsedSec >= 28 && formationId % 5 === 0;

  const specialOrGold = (chanceWhite: number, chanceBlue: number): StarType => {
    if (!allowSpecial) return 'gold';
    const r = rng();
    if (r < chanceWhite) return 'white';
    if (r < chanceWhite + chanceBlue) return 'blue';
    return 'gold';
  };

  let spanWx = 90;

  switch (kind) {
    case 'single': {
      const alt = lerp(112, 238, rng());
      stars.push(makeStar(id++, formationId, anchorWx, alt, allowSpecial && rng() < 0.35 ? 'white' : 'gold', rng() * 6));
      spanWx = 40;
      break;
    }

    case 'pair': {
      const alt = lerp(115, 255, rng());
      const dx = 52;
      const dy = (rng() - 0.5) * 44;
      stars.push(makeStar(id++, formationId, anchorWx - dx * 0.5, alt - dy * 0.5, 'gold', 0.2));
      stars.push(makeStar(id++, formationId, anchorWx + dx * 0.5, alt + dy * 0.5, specialOrGold(0.25, 0.2), 1.4));
      spanWx = dx;
      break;
    }

    case 'triangle': {
      const baseAlt = lerp(128, 252, rng());
      const w = 52;
      const h = 46;
      const flip = rng() < 0.5 ? 1 : -1;
      stars.push(makeStar(id++, formationId, anchorWx, baseAlt + h * 0.55 * flip, specialOrGold(0.22, 0.22), 0));
      stars.push(makeStar(id++, formationId, anchorWx - w, baseAlt - h * 0.4 * flip, 'gold', 1.1));
      stars.push(makeStar(id++, formationId, anchorWx + w, baseAlt - h * 0.4 * flip, 'gold', 2.2));
      spanWx = w * 2;
      break;
    }

    case 'crown': {
      // Iconic diamond+center or 5-star arc cluster (high dopamine chain!)
      const centerAlt = lerp(155, 265, rng());
      const useDiamond = rng() < 0.55;
      if (useDiamond) {
        const r = 48;
        stars.push(
          makeStar(
            id++,
            formationId,
            anchorWx,
            centerAlt,
            allowRainbow ? 'rainbow' : specialOrGold(0.25, 0.3),
            0,
          ),
        );
        stars.push(makeStar(id++, formationId, anchorWx - r, centerAlt, 'gold', 0.8));
        stars.push(makeStar(id++, formationId, anchorWx + r, centerAlt, 'gold', 1.6));
        stars.push(makeStar(id++, formationId, anchorWx, centerAlt - r, 'gold', 2.4));
        stars.push(makeStar(id++, formationId, anchorWx, centerAlt + r, specialOrGold(0.3, 0), 3.2));
        spanWx = r * 2;
      } else {
        const spread = 128;
        for (let i = 0; i < 5; i++) {
          const u = i / 4;
          const x = anchorWx + (u - 0.5) * spread;
          const y = centerAlt + Math.sin(u * Math.PI) * 56 - 20;
          const t: StarType = i === 2 && allowRainbow ? 'rainbow' : i === 2 ? specialOrGold(0.25, 0.25) : 'gold';
          stars.push(makeStar(id++, formationId, x, y, t, i * 0.7));
        }
        spanWx = spread;
      }
      break;
    }

    case 'wave': {
      // Alternating low & high targets rewarding quick intentional rhythm!
      const lowAlt = lerp(108, 138, rng());
      const highAlt = lerp(240, 295, rng());
      const step = 126;
      const startLow = rng() < 0.5;
      for (let i = 0; i < 3; i++) {
        const alt = (i % 2 === 0) === startLow ? lowAlt : highAlt;
        stars.push(
          makeStar(id++, formationId, anchorWx + (i - 1) * step, alt, i === 1 ? specialOrGold(0.35, 0) : 'gold', i * 1.1),
        );
      }
      spanWx = step * 2 + 40;
      break;
    }

    case 'bridge': {
      // Two rich clusters linked strategically by a single BLUE bridge star!
      const leftAlt = lerp(128, 185, rng());
      const rightAlt = lerp(215, 282, rng());
      const halfSpan = 88;
      // Left mini-pair
      stars.push(makeStar(id++, formationId, anchorWx - halfSpan - 22, leftAlt - 18, 'gold', 0.2));
      stars.push(makeStar(id++, formationId, anchorWx - halfSpan + 16, leftAlt + 20, 'gold', 1.1));
      // Crucial connecting BLUE / RAINBOW bridge star right in the middle
      const midAlt = (leftAlt + rightAlt) * 0.5;
      stars.push(
        makeStar(
          id++,
          formationId,
          anchorWx,
          midAlt,
          allowRainbow ? 'rainbow' : 'blue',
          2.0,
        ),
      );
      // Right mini-pair / trio
      stars.push(makeStar(id++, formationId, anchorWx + halfSpan - 16, rightAlt - 18, 'gold', 2.9));
      stars.push(makeStar(id++, formationId, anchorWx + halfSpan + 24, rightAlt + 18, specialOrGold(0.45, 0), 3.8));
      spanWx = halfSpan * 2 + 48;
      break;
    }

    case 'spiral': {
      const centerAlt = lerp(175, 240, rng());
      const count = 6;
      for (let i = 0; i < count; i++) {
        const ang = i * 1.08 + rng() * 0.2;
        const rad = 22 + i * 13;
        const t: StarType =
          i === 0 && allowRainbow
            ? 'rainbow'
            : i === count - 1
              ? specialOrGold(0.4, 0.2)
              : i === 2
                ? 'blue'
                : 'gold';
        stars.push(
          makeStar(id++, formationId, anchorWx + Math.cos(ang) * rad, centerAlt + Math.sin(ang) * rad * 0.92, t, i * 0.65),
        );
      }
      spanWx = 152;
      break;
    }

    case 'constellation': {
      // Grand 8-star sky showpiece!
      const centerAlt = lerp(180, 232, rng());
      const offsets: Array<[number, number, StarType]> = [
        [-84, -36, 'gold'],
        [-54, 16, 'gold'],
        [-22, -48, 'gold'],
        [0, 0, allowRainbow ? 'rainbow' : 'blue'],
        [24, 48, 'white'],
        [52, -26, 'gold'],
        [82, 22, 'gold'],
        [96, -42, specialOrGold(0.4, 0.2)],
      ];
      offsets.forEach(([ox, oy, t], i) => {
        stars.push(makeStar(id++, formationId, anchorWx + ox, centerAlt + oy, t, i * 0.55));
      });
      spanWx = 192;
      break;
    }
  }

  return {
    stars,
    spanWx,
    nextStarId: id,
    kind,
  };
}

// Place targets by expected arrival time, independent of viewport and spawn lookahead.
// Integrate getCruiseSpeed over the first minute, then hold its terminal speed.
export function courseX(seconds: number): number {
  const { baseCruiseSpeed: base, maxCruiseSpeed: max } = WHEELIE_CONFIG.BIKE;
  const t = Math.min(1, seconds / 60);
  return 100 + base * seconds + (max - base) * (60 * (0.275 * t ** 2 + 0.15 * t ** 3) + Math.max(0, seconds - 60));
}

const pickups: Partial<Record<number, Pickup>> = {
  5: 'clock', 8: 'magnet', 11: 'blast', 14: 'diamond',
  17: 'clock', 19: 'magnet', 22: 'blast', 26: 'diamond', 29: 'blast',
};

export function spawnCourseGroup(index: number, nextStarId: number, rng: Rng): SpawnResult {
  const seconds = index * 2 + 0.75;
  const anchorWx = courseX(seconds);
  const formationId = index + 1;
  if (index === 0) {
    return { stars: [makeStar(nextStarId, formationId, anchorWx, 232, 'gold', 0)],
      nextStarId: nextStarId + 1, kind: 'single', spanWx: 40 };
  }
  const pickup = pickups[index];
  const finale = index >= 25;
  const kind = finale ? 'constellation' : pickup === 'blast' ? 'wave' : pickup ? 'crown' :
    index === 1 ? 'pair' : index === 2 ? 'triangle' : index === 3 ? 'crown' : undefined;
  const group = spawnFormation({ anchorWx, nextStarId, formationId, elapsedSec: seconds, rng }, kind);
  if (finale) {
    // Stretch the last constellations into a pair of wings around a rainbow core.
    for (const side of [-1, 1]) {
      group.stars.push(makeStar(group.nextStarId++, formationId, anchorWx + side * 136,
        group.stars[3].baseAlt + 10, 'gold', 1.7));
    }
    const core = group.stars[3];
    Object.assign(core, { type: 'rainbow' }, WHEELIE_CONFIG.STARS.rainbow);
    group.spanWx = 272;
  }
  if (pickup) {
    const target = group.stars[finale ? 4 : Math.floor(group.stars.length / 2)];
    Object.assign(target, { type: pickup }, WHEELIE_CONFIG.STARS[pickup]);
  }
  return group;
}
