// Jam Out — Pure Rules, Hit-Testing, Combo, Scoring, Stars, Share Card & Storage Logic

import { JAM_OUT_CONFIG } from './config';
import { buildOcc, exitCells, isFree } from './generator';
import type {
  BoardLayoutMetrics,
  ComboState,
  GridCell,
  JamOutPiece,
  JamOutStorageV1,
} from './types';

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function computeBoardLayout(C: number, R: number): BoardLayoutMetrics {
  const {
    maxBoardWidth,
    maxBoardHeight,
    minCellPx,
    maxCellPx,
    logicalWidth,
    topReservePx,
  } = JAM_OUT_CONFIG.CANVAS;
  const cell = clamp(
    Math.floor(Math.min(maxBoardWidth / C, maxBoardHeight / R)),
    minCellPx,
    maxCellPx
  );
  const boardWidth = C * cell;
  const boardHeight = R * cell;
  const ox = Math.round((logicalWidth - boardWidth) / 2);
  const oy = topReservePx + Math.round((maxBoardHeight - boardHeight) / 2);
  return { cols: C, rows: R, cell, ox, oy, boardWidth, boardHeight };
}

/**
 * Hit-tests logical canvas coordinates (lx, ly) against alive pieces.
 * Expanded by 12% of cell size. Topmost (highest array index) piece wins.
 * Checks exact cell interior first top-to-bottom, then 12% expanded margin top-to-bottom
 * so inner taps never misfire onto neighbors while edge taps remain forgiving.
 */
export function hitTestPiece(
  pieces: JamOutPiece[],
  layout: BoardLayoutMetrics,
  lx: number,
  ly: number
): JamOutPiece | null {
  const { ox, oy, cell } = layout;
  const pad = cell * JAM_OUT_CONFIG.CANVAS.hitExpandRatio;

  for (let i = pieces.length - 1; i >= 0; i--) {
    const p = pieces[i];
    if (!p.alive) continue;
    for (let k = 0; k < p.cells.length; k++) {
      const c = p.cells[k];
      const x0 = ox + c.x * cell;
      const y0 = oy + c.y * cell;
      if (lx >= x0 && lx <= x0 + cell && ly >= y0 && ly <= y0 + cell) {
        return p;
      }
    }
  }

  for (let i = pieces.length - 1; i >= 0; i--) {
    const p = pieces[i];
    if (!p.alive) continue;
    for (let k = 0; k < p.cells.length; k++) {
      const c = p.cells[k];
      const x0 = ox + c.x * cell - pad;
      const y0 = oy + c.y * cell - pad;
      const w = cell + pad * 2;
      const h = cell + pad * 2;
      if (lx >= x0 && lx <= x0 + w && ly >= y0 && ly <= y0 + h) {
        return p;
      }
    }
  }

  return null;
}

export function advanceComboOnClear(state: ComboState): ComboState {
  const nextCombo = state.timerSec > 0 ? state.combo + 1 : 1;
  return {
    combo: nextCombo,
    timerSec: JAM_OUT_CONFIG.TIMING.comboWindowSec,
  };
}

export function tickComboTimer(state: ComboState, dtSec: number): ComboState {
  if (state.combo <= 0 || state.timerSec <= 0) {
    return { combo: 0, timerSec: 0 };
  }
  const rem = Math.max(0, state.timerSec - dtSec);
  if (rem === 0) {
    return { combo: 0, timerSec: 0 };
  }
  return { combo: state.combo, timerSec: rem };
}

export function resetComboState(): ComboState {
  return { combo: 0, timerSec: 0 };
}

export function getComboBarTierColor(combo: number): string {
  if (combo >= 12) return JAM_OUT_CONFIG.PALETTE.teal;
  if (combo >= 8) return JAM_OUT_CONFIG.PALETTE.violet;
  if (combo >= 5) return JAM_OUT_CONFIG.PALETTE.coral;
  return JAM_OUT_CONFIG.PALETTE.yellow;
}

export function getComboMilestoneWord(combo: number): string | null {
  if (combo === 3) return 'COOL!';
  if (combo === 5) return 'SUPER!';
  if (combo === 8) return 'WILD!';
  if (combo === 12) return 'INSANE!';
  return null;
}

export function computeQuickClearPoints(combo: number): number {
  const mult = Math.max(1, Math.min(JAM_OUT_CONFIG.GAMEPLAY.maxComboMultiplier, combo));
  return JAM_OUT_CONFIG.GAMEPLAY.quickClearBasePoints * mult;
}

export function computeQuickLevelBonus(level: number): number {
  return 100 + level * 20;
}

export function computeDailyStars(bumps: number): 1 | 2 | 3 {
  if (bumps <= 1) return 3;
  if (bumps <= 4) return 2;
  return 1;
}

export function computeQuickStars(level: number): 1 | 2 | 3 {
  if (level >= 6) return 3;
  if (level >= 3) return 2;
  return 1;
}

export function computeDailyTotalSeconds(
  elapsedSec: number,
  bumps: number,
  hintsUsed: number
): number {
  return (
    elapsedSec +
    bumps * JAM_OUT_CONFIG.TIMING.dailyBumpPenaltySec +
    hintsUsed * JAM_OUT_CONFIG.TIMING.dailyHintPenaltySec
  );
}

export function formatDailyTime(seconds: number): string {
  const clean = Math.max(0, seconds);
  const tenthsTotal = Math.round(clean * 10);
  const mins = Math.floor(tenthsTotal / 600);
  const remTenths = tenthsTotal % 600;
  const secs = Math.floor(remTenths / 10);
  const d = remTenths % 10;
  return `${mins}:${String(secs).padStart(2, '0')}.${d}`;
}

export function buildDailyShareText(params: {
  dateStr: string;
  stars: 1 | 2 | 3;
  totalSeconds: number;
  taps: number;
  bumps: number;
  tapLog: ('clear' | 'bump')[];
}): string {
  const starStr = `${'★'.repeat(params.stars)}${'☆'.repeat(3 - params.stars)}`;
  const timeStr = formatDailyTime(params.totalSeconds);
  const rows: string[] = [];
  for (let i = 0; i < params.tapLog.length; i += 12) {
    const slice = params.tapLog.slice(i, i + 12);
    rows.push(slice.map((e) => (e === 'clear' ? '🟩' : '🟥')).join(''));
  }
  const grid = rows.length > 0 ? `\n${rows.join('\n')}` : '';
  return `TAPPYARD · Jam Out\nDaily ${params.dateStr}\n${starStr} ${timeStr} · ${params.taps} taps · ${params.bumps} bumps${grid}`;
}

/**
 * Pure calendar yesterday calculation in YYYY-MM-DD using UTC arithmetic (immune to DST).
 */
export function getPreviousDateStr(dateStr: string): string {
  const parts = dateStr.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] - 1));
  return dt.toISOString().slice(0, 10);
}

export function computeNextStreak(
  currentStreak: number,
  lastPlayedDate: string | null,
  todayDate: string
): number {
  if (lastPlayedDate === todayDate) {
    return Math.max(1, currentStreak);
  }
  const yesterday = getPreviousDateStr(todayDate);
  if (lastPlayedDate === yesterday) {
    return Math.max(1, currentStreak) + 1;
  }
  return 1;
}

export function findFirstFreePiece(
  pieces: JamOutPiece[],
  C: number,
  R: number
): JamOutPiece | null {
  const occ = buildOcc(pieces, C, R);
  for (let i = 0; i < pieces.length; i++) {
    if (pieces[i].alive && isFree(pieces[i], occ, C, R)) {
      return pieces[i];
    }
  }
  return null;
}

export function getFreePieceIds(pieces: JamOutPiece[], C: number, R: number): Set<number> {
  const occ = buildOcc(pieces, C, R);
  const freeSet = new Set<number>();
  for (let i = 0; i < pieces.length; i++) {
    if (pieces[i].alive && isFree(pieces[i], occ, C, R)) {
      freeSet.add(pieces[i].id);
    }
  }
  return freeSet;
}

export interface BlockingHit {
  blockerId: number;
  cell: GridCell;
}

/**
 * Returns the first blocking piece + cell along a blocked piece's exit ray, or null if free.
 */
export function findFirstBlockingHit(
  piece: JamOutPiece,
  occ: number[],
  C: number,
  R: number
): BlockingHit | null {
  const ex = exitCells(piece, C, R);
  for (let i = 0; i < ex.length; i++) {
    const id = occ[ex[i].y * C + ex[i].x];
    if (id !== -1) {
      return { blockerId: id, cell: ex[i] };
    }
  }
  return null;
}

/**
 * Returns a 7-day calendar window ending at `todayDate` (oldest -> newest).
 */
export function getRecentWeekDates(todayDate: string): string[] {
  const out: string[] = [];
  let cursor = todayDate;
  for (let i = 0; i < 7; i++) {
    if (!cursor) break;
    out.unshift(cursor);
    cursor = getPreviousDateStr(cursor);
  }
  return out;
}

export function createDefaultJamOutStorage(): JamOutStorageV1 {
  return {
    dailyDate: null,
    dailyBest: null,
    bestQuick: 0,
    streak: 0,
    lastPlayed: null,
    dailyClearedToday: false,
    dailyBestStars: 0,
    dailyThreeStarDate: null,
    totalBoardsCleared: 0,
    totalPiecesCleared: 0,
    bestCombo: 0,
    perfectDailies: 0,
    recentDates: [],
    soundEnabled: true,
  };
}

function readSafeNonNegInt(val: unknown): number {
  return typeof val === 'number' && Number.isFinite(val) ? Math.max(0, Math.floor(val)) : 0;
}

export function loadJamOutStorage(): JamOutStorageV1 {
  const defaults = createDefaultJamOutStorage();
  if (typeof window === 'undefined') return defaults;
  try {
    const raw = window.localStorage.getItem(JAM_OUT_CONFIG.STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<JamOutStorageV1>;
    return {
      dailyDate: typeof parsed.dailyDate === 'string' ? parsed.dailyDate : null,
      dailyBest:
        typeof parsed.dailyBest === 'number' && Number.isFinite(parsed.dailyBest)
          ? parsed.dailyBest
          : null,
      bestQuick: readSafeNonNegInt(parsed.bestQuick),
      streak: readSafeNonNegInt(parsed.streak),
      lastPlayed: typeof parsed.lastPlayed === 'string' ? parsed.lastPlayed : null,
      dailyClearedToday: Boolean(parsed.dailyClearedToday),
      dailyBestStars: readSafeNonNegInt(parsed.dailyBestStars),
      dailyThreeStarDate:
        typeof parsed.dailyThreeStarDate === 'string' ? parsed.dailyThreeStarDate : null,
      totalBoardsCleared: readSafeNonNegInt(parsed.totalBoardsCleared),
      totalPiecesCleared: readSafeNonNegInt(parsed.totalPiecesCleared),
      bestCombo: readSafeNonNegInt(parsed.bestCombo),
      perfectDailies: readSafeNonNegInt(parsed.perfectDailies),
      recentDates: Array.isArray(parsed.recentDates)
        ? parsed.recentDates.filter((d): d is string => typeof d === 'string').slice(-14)
        : [],
      soundEnabled: parsed.soundEnabled !== false,
    };
  } catch {
    return defaults;
  }
}

export function saveJamOutStorage(data: JamOutStorageV1): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(JAM_OUT_CONFIG.STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Graceful degradation if storage disabled/full
  }
}
