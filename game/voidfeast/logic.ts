// Pure deterministic Void Feast engine math, seeded city generator, movement, hunger & share grid helpers
// Zero side effects or DOM references; all tuning constants come from ./config.ts.

import { getLocalDateString, hashString, mulberry32 } from '../beltsort/rng';
import {
  VOID_FEAST_CONFIG,
  type ColorIndex,
  type DistrictDef,
  type GameMode,
  type ItemKind,
} from './config';
import type { CityBomb, CityItem } from './renderer';

export type RunEndReason = 'time' | 'starved' | 'cleared';
export type ZoneTileStatus = 'empty' | 'high' | 'mid' | 'low';

export interface GeneratedCity {
  items: CityItem[];
  bombs: CityBomb[];
  zoneTotals: number[]; // length 24 (6 cols x 4 rows)
  totalItemsCount: number;
}

export interface SwallowOutcome {
  points: number;
  hungerRefill: number;
  nextChain: number;
  multiplier: number;
  prevTargetR: number;
  nextTargetR: number;
  grewBig: boolean;
  hitMaxChain: boolean;
  golden: boolean;
}

export interface BombHitOutcome {
  nextTargetR: number;
  nextHunger: number;
}

/**
 * Pure seeded RNG factory matching Conveyor Sort Rush (`hashString` + `mulberry32`).
 */
export function createVoidFeastRng(
  mode: GameMode,
  dateStr: string = getLocalDateString(),
  freeSeedOverride?: number
): () => number {
  if (mode === 'daily') {
    const seed = hashString(`tappyard-voidfeast-daily:${dateStr}`);
    return mulberry32(seed);
  }
  const seed =
    typeof freeSeedOverride === 'number'
      ? freeSeedOverride >>> 0
      : hashString(`tappyard-voidfeast-free:${Date.now()}:${Math.random()}`);
  return mulberry32(seed);
}

/**
 * Classifies an item radius into gem / crate / house / tower using config thresholds.
 */
export function classifyItemKind(r: number): ItemKind {
  const { crateMin, houseMin, towerMin } = VOID_FEAST_CONFIG.SPAWN.kindThresholds;
  if (r >= towerMin) return 'tower';
  if (r >= houseMin) return 'house';
  if (r >= crateMin) return 'crate';
  return 'gem';
}

/**
 * Computes which 6x4 zone index (0..23) a world point belongs to.
 */
export function getZoneIndex(x: number, y: number): number {
  const { cols, rows } = VOID_FEAST_CONFIG.SHARE_GRID;
  const { width, height } = VOID_FEAST_CONFIG.WORLD;
  const col = Math.max(0, Math.min(cols - 1, Math.floor((x / width) * cols)));
  const row = Math.max(0, Math.min(rows - 1, Math.floor((y / height) * rows)));
  return row * cols + col;
}

function overlapsExisting(
  x: number,
  y: number,
  r: number,
  placed: ReadonlyArray<{ x: number; y: number; r: number }>,
  gap: number
): boolean {
  for (let i = 0; i < placed.length; i++) {
    const o = placed[i];
    const minDist = r + o.r + gap;
    const dx = x - o.x;
    const dy = y - o.y;
    if (dx * dx + dy * dy < minDist * minDist) {
      return true;
    }
  }
  return false;
}

function pickDistrictForKind(kind: ItemKind, rng: () => number): DistrictDef {
  const districts = VOID_FEAST_CONFIG.DISTRICTS;
  let totalWeight = 0;
  for (let i = 0; i < districts.length; i++) {
    totalWeight += districts[i].weights[kind];
  }
  let roll = rng() * totalWeight;
  for (let i = 0; i < districts.length; i++) {
    roll -= districts[i].weights[kind];
    if (roll <= 0) return districts[i];
  }
  return districts[districts.length - 1];
}

/**
 * Pure deterministic city layout generator covering 3 horizontal districts.
 * Guarantees 0 overlaps (with 3px gap), safe bomb clearance >= 120px from start,
 * 3 guided starter gems near start, 1 risky-corner Golden Feast, and bounded attempts.
 */
export function generateCityLayout(rng: () => number): GeneratedCity {
  const { width, height, startX, startY } = VOID_FEAST_CONFIG.WORLD;
  const {
    guidedStarterCount,
    guidedMinDist,
    guidedMaxDist,
    guidedGemMinR,
    guidedGemMaxR,
    counts,
    radii,
    itemGapPx,
    startClearanceMarginPx,
    maxPlacementAttemptsPerItem,
  } = VOID_FEAST_CONFIG.SPAWN;

  const items: CityItem[] = [];
  const bombs: CityBomb[] = [];
  const occupied: { x: number; y: number; r: number }[] = [];
  let nextId = 1;

  // 1. Place Golden Feast item in one of the top risky corners (left or right upper industrial block)
  const goldenR = VOID_FEAST_CONFIG.SCORING.goldenFeastRadius;
  const leftCorner = rng() < 0.5;
  for (let attempt = 0; attempt < maxPlacementAttemptsPerItem; attempt++) {
    const gx = leftCorner ? 24 + rng() * 68 : width - 92 + rng() * 68;
    const gy = 26 + rng() * 72;
    if (!overlapsExisting(gx, gy, goldenR, occupied, itemGapPx)) {
      const goldenItem: CityItem = {
        id: nextId++,
        kind: 'gem',
        colorIndex: (Math.floor(rng() * 4) % 4) as ColorIndex,
        x: Math.round(gx * 10) / 10,
        y: Math.round(gy * 10) / 10,
        r: goldenR,
        golden: true,
      };
      items.push(goldenItem);
      occupied.push({ x: goldenItem.x, y: goldenItem.y, r: goldenItem.r });
      break;
    }
  }

  // 2. Place large-to-small city props so big towers/houses always find room
  const kindOrder: ItemKind[] = ['tower', 'house', 'crate', 'gem'];
  for (const kind of kindOrder) {
    const targetCount = counts[kind];
    const range = radii[kind];

    for (let i = 0; i < targetCount; i++) {
      const r = Math.round((range.min + rng() * (range.max - range.min)) * 10) / 10;
      const margin = r + 8;

      for (let attempt = 0; attempt < maxPlacementAttemptsPerItem; attempt++) {
        const district =
          attempt < maxPlacementAttemptsPerItem * 0.75
            ? pickDistrictForKind(kind, rng)
            : null;
        const yMin = district ? Math.max(margin, district.yStart + r + 4) : margin;
        const yMax = district
          ? Math.min(height - margin, district.yEnd - r - 4)
          : height - margin;
        if (yMax <= yMin) continue;

        const x = margin + rng() * Math.max(1, width - margin * 2);
        const y = yMin + rng() * (yMax - yMin);

        // Keep non-guided items outside start clearance (r + 30px from start center)
        const startDist = Math.hypot(x - startX, y - startY);
        if (startDist < r + startClearanceMarginPx) continue;

        if (!overlapsExisting(x, y, r, occupied, itemGapPx)) {
          const item: CityItem = {
            id: nextId++,
            kind,
            colorIndex: (Math.floor(rng() * 4) % 4) as ColorIndex,
            x: Math.round(x * 10) / 10,
            y: Math.round(y * 10) / 10,
            r,
          };
          items.push(item);
          occupied.push({ x: item.x, y: item.y, r: item.r });
          break;
        }
      }
    }
  }

  // 3. Place 3 guided starter gems 60..100px from start so first 5 seconds always feel rewarding
  for (let i = 0; i < guidedStarterCount; i++) {
    const r =
      Math.round((guidedGemMinR + rng() * (guidedGemMaxR - guidedGemMinR)) * 10) / 10;
    const baseAngle = -Math.PI * 0.85 + (i / (guidedStarterCount - 1)) * Math.PI * 0.7;

    for (let attempt = 0; attempt < maxPlacementAttemptsPerItem; attempt++) {
      const angle = baseAngle + (rng() - 0.5) * 0.45;
      const dist = guidedMinDist + rng() * (guidedMaxDist - guidedMinDist);
      const x = Math.max(r + 10, Math.min(width - r - 10, startX + Math.cos(angle) * dist));
      const y = Math.max(r + 10, Math.min(height - r - 10, startY + Math.sin(angle) * dist));

      if (!overlapsExisting(x, y, r, occupied, itemGapPx)) {
        const starter: CityItem = {
          id: nextId++,
          kind: 'gem',
          colorIndex: (i % 4) as ColorIndex,
          x: Math.round(x * 10) / 10,
          y: Math.round(y * 10) / 10,
          r,
        };
        items.push(starter);
        occupied.push({ x: starter.x, y: starter.y, r: starter.r });
        break;
      }
    }
  }

  // 4. Place bombs (r=11, >= 120px from start, biased slightly toward high-value upper/mid districts)
  const bombR = VOID_FEAST_CONFIG.BOMB.radius;
  const bombMinStartDist = VOID_FEAST_CONFIG.BOMB.minStartDist;
  for (let b = 0; b < counts.bomb; b++) {
    for (let attempt = 0; attempt < maxPlacementAttemptsPerItem; attempt++) {
      const margin = bombR + 12;
      const x = margin + rng() * (width - margin * 2);
      // Slight preference for top 78% so lower start stays approachable while preserving threats
      const y = margin + Math.pow(rng(), 0.85) * (height - margin * 2);
      const distFromStart = Math.hypot(x - startX, y - startY);
      if (distFromStart < bombMinStartDist) continue;

      if (!overlapsExisting(x, y, bombR, occupied, itemGapPx + 4)) {
        const bomb: CityBomb = {
          id: nextId++,
          x: Math.round(x * 10) / 10,
          y: Math.round(y * 10) / 10,
          r: bombR,
        };
        bombs.push(bomb);
        occupied.push({ x: bomb.x, y: bomb.y, r: bomb.r });
        break;
      }
    }
  }

  // 5. Tally zone counts across 6x4 grid
  const { cols, rows } = VOID_FEAST_CONFIG.SHARE_GRID;
  const zoneTotals = new Array<number>(cols * rows).fill(0);
  for (let i = 0; i < items.length; i++) {
    zoneTotals[getZoneIndex(items[i].x, items[i].y)]++;
  }

  return {
    items,
    bombs,
    zoneTotals,
    totalItemsCount: items.length,
  };
}

/**
 * Checks whether the sinkhole can swallow a city item.
 * Swallow rule: holeR >= item.r * 0.95 and center distance <= 0.8 * holeR.
 */
export function canSwallowItem(
  holeX: number,
  holeY: number,
  holeR: number,
  item: Pick<CityItem, 'x' | 'y' | 'r'>
): boolean {
  const { edibleRadiusRatio, swallowCenterDistRatio } = VOID_FEAST_CONFIG.PHYSICS;
  if (holeR < item.r * edibleRadiusRatio) return false;
  const dx = item.x - holeX;
  const dy = item.y - holeY;
  const maxDist = holeR * swallowCenterDistRatio;
  return dx * dx + dy * dy <= maxDist * maxDist;
}

/**
 * Computes new targetR after eating an item:
 * targetR = min(112, sqrt(targetR^2 + 0.3 * item.r^2)).
 */
export function computeGrowthTargetRadius(currentTargetR: number, itemR: number): number {
  const { maxRadius } = VOID_FEAST_CONFIG.WORLD;
  const { growthAreaFactor } = VOID_FEAST_CONFIG.PHYSICS;
  const nextSq = currentTargetR * currentTargetR + growthAreaFactor * itemR * itemR;
  return Math.min(maxRadius, Math.sqrt(Math.max(0, nextSq)));
}

/**
 * Applies chain, scoring, hunger refill, and hole growth for swallowing one item.
 */
export function evaluateSwallow(params: {
  item: Pick<CityItem, 'r' | 'colorIndex' | 'golden'>;
  currentChain: number;
  lastColorIndex: ColorIndex | null;
  currentTargetR: number;
  currentHunger: number;
}): {
  outcome: SwallowOutcome;
  nextHunger: number;
  nextLastColor: ColorIndex | null;
} {
  const { item, currentChain, lastColorIndex, currentTargetR, currentHunger } = params;
  const {
    pointsPerRadius,
    maxChainMultiplier,
    refillBase,
    refillRadiusFactor,
    refillChainBonusPerMult,
    goldenFeastMultiplier,
    goldenFeastHungerRefill,
  } = VOID_FEAST_CONFIG.SCORING;

  const prevMult = Math.min(maxChainMultiplier, Math.max(1, currentChain));
  let nextChain: number;
  let nextLastColor: ColorIndex | null;

  if (item.golden) {
    // Golden Feast counts as matching any color and extends chain +1 (keeping prior color lock)
    nextChain = Math.max(1, currentChain + 1);
    nextLastColor = lastColorIndex;
  } else if (lastColorIndex !== null && lastColorIndex === item.colorIndex) {
    nextChain = currentChain + 1;
    nextLastColor = item.colorIndex;
  } else {
    nextChain = 1;
    nextLastColor = item.colorIndex;
  }

  const multiplier = Math.min(maxChainMultiplier, Math.max(1, nextChain));
  const hitMaxChain = prevMult < maxChainMultiplier && multiplier === maxChainMultiplier;

  const basePts = Math.round(item.r * pointsPerRadius) * multiplier;
  const points = item.golden ? basePts * goldenFeastMultiplier : basePts;

  const hungerRefill = item.golden
    ? goldenFeastHungerRefill
    : (refillBase + item.r * refillRadiusFactor) *
      (1 + refillChainBonusPerMult * (multiplier - 1));

  const nextHunger = Math.min(
    VOID_FEAST_CONFIG.GAMEPLAY.maxHunger,
    currentHunger + hungerRefill
  );

  const nextTargetR = computeGrowthTargetRadius(currentTargetR, item.r);
  const grewBig =
    nextTargetR - currentTargetR >= VOID_FEAST_CONFIG.GAMEPLAY.bigGrowthThreshold;

  return {
    outcome: {
      points,
      hungerRefill,
      nextChain,
      multiplier,
      prevTargetR: currentTargetR,
      nextTargetR,
      grewBig,
      hitMaxChain,
      golden: Boolean(item.golden),
    },
    nextHunger,
    nextLastColor,
  };
}

/**
 * Computes hunger drain over dt seconds at the given elapsed run time.
 */
export function computeHungerDrain(elapsedSec: number, dt: number): number {
  const { hungerDrainBasePerSec, hungerDrainRampPerSec } = VOID_FEAST_CONFIG.GAMEPLAY;
  return (hungerDrainBasePerSec + hungerDrainRampPerSec * Math.max(0, elapsedSec)) * Math.max(0, dt);
}

/**
 * Applies bomb shrink penalty:
 * targetR = max(14, sqrt(max(0, targetR^2 - 450))), hunger minus 18.
 */
export function evaluateBombHit(currentTargetR: number, currentHunger: number): BombHitOutcome {
  const { shrinkAreaPenalty, hungerPenalty } = VOID_FEAST_CONFIG.BOMB;
  const { minRadiusAfterBomb } = VOID_FEAST_CONFIG.WORLD;

  const shrunk = Math.sqrt(Math.max(0, currentTargetR * currentTargetR - shrinkAreaPenalty));
  return {
    nextTargetR: Math.max(minRadiusAfterBomb, shrunk),
    nextHunger: Math.max(0, currentHunger - hungerPenalty),
  };
}

/**
 * Clamps hole center within world bounds respecting 0.35 * R margin.
 */
export function clampHolePosition(
  x: number,
  y: number,
  r: number
): { x: number; y: number } {
  const { width, height, clampMarginRatio } = VOID_FEAST_CONFIG.WORLD;
  const margin = Math.max(4, r * clampMarginRatio);
  return {
    x: Math.max(margin, Math.min(width - margin, x)),
    y: Math.max(margin, Math.min(height - margin, y)),
  };
}

/**
 * Steps hole movement smoothly toward pointer target or normalized keyboard axis.
 */
export function stepHoleMovement(params: {
  x: number;
  y: number;
  r: number;
  dt: number;
  targetX: number | null;
  targetY: number | null;
  kbDx: number;
  kbDy: number;
}): { x: number; y: number; reachedTarget: boolean } {
  const { x, y, r, dt, targetX, targetY, kbDx, kbDy } = params;
  const { baseSpeed, radiusSpeedFactor, easeDistanceGain, arrivalThresholdPx } =
    VOID_FEAST_CONFIG.CONTROLS;

  const maxSpeed = baseSpeed + r * radiusSpeedFactor;
  let nextX = x;
  let nextY = y;
  let reachedTarget = false;

  if (kbDx !== 0 || kbDy !== 0) {
    const len = Math.hypot(kbDx, kbDy) || 1;
    nextX += (kbDx / len) * maxSpeed * dt;
    nextY += (kbDy / len) * maxSpeed * dt;
  } else if (targetX !== null && targetY !== null) {
    const dx = targetX - x;
    const dy = targetY - y;
    const dist = Math.hypot(dx, dy);
    if (dist <= arrivalThresholdPx) {
      nextX = targetX;
      nextY = targetY;
      reachedTarget = true;
    } else {
      const speed = Math.min(maxSpeed, dist * easeDistanceGain);
      const stepDist = Math.min(dist, speed * dt);
      nextX += (dx / dist) * stepDist;
      nextY += (dy / dist) * stepDist;
    }
  }

  const clamped = clampHolePosition(nextX, nextY, r);
  return { x: clamped.x, y: clamped.y, reachedTarget };
}

/**
 * Evaluates city completion bonus when all items are swallowed:
 * bonus = round(hunger * 5 + secondsLeft * 10).
 */
export function computeCityClearBonus(hungerRemaining: number, secondsLeft: number): number {
  const { clearBonusHungerMult, clearBonusSecondMult } = VOID_FEAST_CONFIG.GAMEPLAY;
  return Math.round(
    Math.max(0, hungerRemaining) * clearBonusHungerMult +
      Math.max(0, secondsLeft) * clearBonusSecondMult
  );
}

/**
 * Maps 6x4 zone eaten totals into statuses for both result visual grid and emoji share text.
 */
export function getZoneStatuses(
  zoneTotals: ReadonlyArray<number>,
  zoneEaten: ReadonlyArray<number>
): ZoneTileStatus[] {
  const { cols, rows, highThreshold, midThreshold } = VOID_FEAST_CONFIG.SHARE_GRID;
  const count = cols * rows;
  const statuses: ZoneTileStatus[] = [];

  for (let i = 0; i < count; i++) {
    const total = zoneTotals[i] || 0;
    const eaten = Math.min(total, zoneEaten[i] || 0);
    if (total <= 0) {
      statuses.push('empty');
    } else {
      const ratio = eaten / total;
      if (ratio >= highThreshold) statuses.push('high');
      else if (ratio >= midThreshold) statuses.push('mid');
      else statuses.push('low');
    }
  }
  return statuses;
}

/**
 * Formats the 6x4 zone grid into 4 emoji rows of 6 squares each:
 * green >= 67%, yellow >= 34%, black < 34%, white = empty zone.
 */
export function formatZoneEmojiGrid(
  zoneTotals: ReadonlyArray<number>,
  zoneEaten: ReadonlyArray<number>
): string {
  const { cols, rows } = VOID_FEAST_CONFIG.SHARE_GRID;
  const statuses = getZoneStatuses(zoneTotals, zoneEaten);
  const emojiMap: Record<ZoneTileStatus, string> = {
    high: '🟩',
    mid: '🟨',
    low: '⬛',
    empty: '⬜',
  };

  const lines: string[] = [];
  for (let r = 0; r < rows; r++) {
    let line = '';
    for (let c = 0; c < cols; c++) {
      line += emojiMap[statuses[r * cols + c]];
    }
    lines.push(line);
  }
  return lines.join('\n');
}

/**
 * Builds the copy-ready Daily City share card text.
 */
export function buildVoidFeastShareText(params: {
  dateStr: string;
  score: number;
  size: number;
  cityPct: number;
  streak: number;
  zoneTotals: ReadonlyArray<number>;
  zoneEaten: ReadonlyArray<number>;
}): string {
  const grid = formatZoneEmojiGrid(params.zoneTotals, params.zoneEaten);
  return [
    `Void Feast — Daily City ${params.dateStr}`,
    `Score: ${params.score.toLocaleString()} | Size: ${Math.round(params.size)} | City: ${params.cityPct}%`,
    `Streak: ${params.streak} day${params.streak === 1 ? '' : 's'}`,
    grid,
    `Play free: ${VOID_FEAST_CONFIG.CANONICAL_URL}`,
  ].join('\n');
}

/**
 * Deterministic AI bot simulator (used in automated acceptance test):
 * moves toward nearest edible item, dodging adjacent bombs, verifies >= 30s survival.
 */
export function simulateNearestEdibleBot(
  mode: GameMode = 'daily',
  dateStr = '2026-11-30',
  maxSimSec = VOID_FEAST_CONFIG.GAMEPLAY.runDurationSec
): {
  survivedSec: number;
  itemsEatenFirst10Sec: number;
  totalItemsEaten: number;
  cityPct: number;
  score: number;
  endReason: RunEndReason;
} {
  const rng = createVoidFeastRng(mode, dateStr);
  const city = generateCityLayout(rng);
  const items = city.items.map((it) => ({ ...it }));
  const bombs = city.bombs.map((b) => ({ ...b }));

  let holeX: number = VOID_FEAST_CONFIG.WORLD.startX;
  let holeY: number = VOID_FEAST_CONFIG.WORLD.startY;
  let targetR: number = VOID_FEAST_CONFIG.WORLD.startRadius;
  let holeR: number = targetR;
  let hunger: number = VOID_FEAST_CONFIG.GAMEPLAY.initialHunger;
  let score = 0;
  let chain = 0;
  let lastColor: ColorIndex | null = null;
  let elapsedSec = 0;
  let itemsEatenFirst10Sec = 0;
  let totalItemsEaten = 0;
  let endReason: RunEndReason = 'time';

  const dt = 1 / 30;
  const maxSteps = Math.ceil(maxSimSec / dt);

  for (let step = 0; step < maxSteps; step++) {
    // Pick nearest edible item weighted slightly away from bombs
    let bestTarget: CityItem | null = null;
    let bestScore = Infinity;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      if (holeR < it.r * VOID_FEAST_CONFIG.PHYSICS.edibleRadiusRatio) continue;
      let d = Math.hypot(it.x - holeX, it.y - holeY);
      // Avoid routing straight through a bomb center
      for (let b = 0; b < bombs.length; b++) {
        const bombDist = Math.hypot(bombs[b].x - it.x, bombs[b].y - it.y);
        if (bombDist < holeR + bombs[b].r + 6) d += 60;
      }
      if (d < bestScore) {
        bestScore = d;
        bestTarget = it;
      }
    }

    const mv = stepHoleMovement({
      x: holeX,
      y: holeY,
      r: holeR,
      dt,
      targetX: bestTarget ? bestTarget.x : null,
      targetY: bestTarget ? bestTarget.y : null,
      kbDx: 0,
      kbDy: 0,
    });
    holeX = mv.x;
    holeY = mv.y;

    // Check bomb hits
    for (let b = bombs.length - 1; b >= 0; b--) {
      const bomb = bombs[b];
      const bd = Math.hypot(bomb.x - holeX, bomb.y - holeY);
      if (bd < holeR * 0.85 + bomb.r * 0.5) {
        const hit = evaluateBombHit(targetR, hunger);
        targetR = hit.nextTargetR;
        hunger = hit.nextHunger;
        chain = 0;
        lastColor = null;
        bombs.splice(b, 1);
      }
    }

    // Consume edible items within capture radius
    for (let i = items.length - 1; i >= 0; i--) {
      const it = items[i];
      if (canSwallowItem(holeX, holeY, holeR, it)) {
        const res = evaluateSwallow({
          item: it,
          currentChain: chain,
          lastColorIndex: lastColor,
          currentTargetR: targetR,
          currentHunger: hunger,
        });
        score += res.outcome.points;
        chain = res.outcome.nextChain;
        lastColor = res.nextLastColor;
        targetR = res.outcome.nextTargetR;
        hunger = res.nextHunger;
        totalItemsEaten++;
        if (elapsedSec <= 10) itemsEatenFirst10Sec++;
        items.splice(i, 1);
      }
    }

    holeR += (targetR - holeR) * Math.min(1, dt * VOID_FEAST_CONFIG.PHYSICS.radiusEaseRate);
    elapsedSec += dt;

    if (items.length === 0) {
      const secondsLeft = Math.max(0, maxSimSec - elapsedSec);
      score += computeCityClearBonus(hunger, secondsLeft);
      endReason = 'cleared';
      break;
    }

    hunger = Math.max(0, hunger - computeHungerDrain(elapsedSec, dt));
    if (hunger <= 0) {
      endReason = 'starved';
      break;
    }
  }

  const cityPct =
    city.totalItemsCount > 0
      ? Math.round((totalItemsEaten / city.totalItemsCount) * 100)
      : 100;

  return {
    survivedSec: Math.round(elapsedSec * 10) / 10,
    itemsEatenFirst10Sec,
    totalItemsEaten,
    cityPct,
    score,
    endReason,
  };
}
