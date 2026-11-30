import { getLocalDateString, hashString, mulberry32 } from '@/game/beltsort/rng';
import { RICOCHET_CONFIG } from './config';
import type { BlockShape, GridBlock, GridPickup, PickupKind } from './physics';

export interface WaveGenerationResult {
  newBlocks: GridBlock[];
  newPickups: GridPickup[];
  nextId: number;
}

export interface AdvanceWaveResult {
  blocks: GridBlock[];
  pickups: GridPickup[];
  reachedDangerRow: boolean;
  gameOver: boolean;
}

export function createRicochetRng(mode: 'endless' | 'daily', dateStr: string = getLocalDateString()): () => number {
  if (mode === 'daily') {
    const seed = hashString(`tappyard-ricochet-daily:${dateStr}`);
    return mulberry32(seed);
  }
  return Math.random;
}

/**
 * Generates a fresh wave row at row = 0 (steps down cleanly to row = 1 right before player sees it,
 * or spawns at row = 1 after existing rows advance down).
 */
export function generateWaveRow(
  waveNumber: number,
  spawnRow: number,
  startId: number,
  rng: () => number
): WaveGenerationResult {
  let idCursor = startId;
  const cols = RICOCHET_CONFIG.GRID_COLS;
  const slots = Array.from({ length: cols }, (_, i) => i);

  // Fisher-Yates shuffle using provided RNG
  for (let i = slots.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }

  const newBlocks: GridBlock[] = [];
  const newPickups: GridPickup[] = [];

  // Always place 1 guaranteed +1 Ball orb on early waves or ~88% of waves so volley grows steadily
  let cursor = 0;
  if (waveNumber <= 3 || rng() < 0.88) {
    const orbCol = slots[cursor++];
    newPickups.push({
      id: idCursor++,
      col: orbCol,
      row: spawnRow,
      kind: 'plusBall',
      triggered: false,
      hitFlash: 0,
    });
  }

  // Laser beam trigger (Wave 2+, ~38% chance) or TAPPYARD Wallet Diamond (Wave 2+, ~28% chance)
  if (waveNumber >= 2 && cursor < cols - 2 && rng() < 0.42) {
    const kind: PickupKind = rng() < 0.55 ? 'laserH' : 'laserV';
    newPickups.push({
      id: idCursor++,
      col: slots[cursor++],
      row: spawnRow,
      kind,
      triggered: false,
      hitFlash: 0,
    });
  }
  if (waveNumber >= 2 && cursor < cols - 2 && rng() < 0.3) {
    newPickups.push({
      id: idCursor++,
      col: slots[cursor++],
      row: spawnRow,
      kind: 'diamond',
      triggered: false,
      hitFlash: 0,
    });
  }

  // Decide how many blocks to spawn in remaining columns (leaves at least 1 gap column)
  const remaining = cols - cursor;
  const minBlocks = waveNumber === 1 ? 3 : Math.min(remaining - 1, 2);
  const maxBlocks = Math.min(remaining, waveNumber < 4 ? 4 : 5);
  const blockCount = Math.max(
    1,
    minBlocks + Math.floor(rng() * Math.max(1, maxBlocks - minBlocks + 1))
  );

  const triShapes: BlockShape[] = ['tri-tl', 'tri-tr', 'tri-bl', 'tri-br'];

  for (let i = 0; i < blockCount && cursor < cols; i++) {
    const col = slots[cursor++];

    // Balanced HP scaling: base wave + occasional 2x elite block
    const isDouble = waveNumber >= 4 && rng() < 0.24;
    const baseHp = waveNumber <= 2 ? waveNumber : Math.max(2, Math.round(waveNumber * (0.9 + rng() * 0.3)));
    const hp = isDouble ? baseHp * 2 : baseHp;

    let shape: BlockShape = 'square';
    const roll = rng();
    if (waveNumber >= 5 && i === 0 && roll < 0.22) {
      shape = 'bomb';
    } else if (waveNumber >= 2 && roll < 0.34) {
      shape = triShapes[Math.floor(rng() * triShapes.length)];
    }

    newBlocks.push({
      id: idCursor++,
      col,
      row: spawnRow,
      hp,
      maxHp: hp,
      shape,
      hitFlash: 0,
    });
  }

  return { newBlocks, newPickups, nextId: idCursor };
}

/**
 * Steps existing blocks/pickups down 1 row after a volley completes and drops triggered lasers.
 */
export function advanceBoardDownOneRow(
  blocks: GridBlock[],
  pickups: GridPickup[]
): AdvanceWaveResult {
  const movedBlocks = blocks
    .filter((b) => b.hp > 0)
    .map((b) => ({ ...b, row: b.row + 1, hitFlash: 0 }));

  // Clear triggered pickups & any pickups pushed into row >= 8
  const movedPickups = pickups
    .filter((p) => !p.triggered)
    .map((p) => ({ ...p, row: p.row + 1, hitFlash: 0 }))
    .filter((p) => p.row < RICOCHET_CONFIG.GRID_ROWS);

  const gameOver = movedBlocks.some((b) => b.row >= RICOCHET_CONFIG.GRID_ROWS);
  const reachedDangerRow = !gameOver && movedBlocks.some((b) => b.row === RICOCHET_CONFIG.GRID_ROWS - 1);

  return {
    blocks: movedBlocks,
    pickups: movedPickups,
    reachedDangerRow,
    gameOver,
  };
}

export function buildDailyRicochetShareText(params: {
  dateStr: string;
  wave: number;
  totalWaves: number;
  score: number;
  maxBalls: number;
  won: boolean;
}): string {
  const cleared = Math.min(params.totalWaves, params.won ? params.totalWaves : Math.max(0, params.wave - 1));
  const bars = Array.from({ length: 10 }, (_, idx) => {
    const threshold = (idx + 1) * 2;
    if (cleared >= threshold) return '🟦';
    if (cleared >= threshold - 1) return '🟨';
    return '⬛';
  }).join('');

  return [
    `Neon Ricochet Daily (${params.dateStr})`,
    `${params.won ? '🏆 CLEARED' : `Wave ${params.wave}/${params.totalWaves}`} • Score ${params.score.toLocaleString()} • ${params.maxBalls} Orbs`,
    bars,
    'Play free: https://tappyard.com/games/neon-ricochet',
  ].join('\n');
}
