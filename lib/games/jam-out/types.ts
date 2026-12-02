// Jam Out — Shared TypeScript Interfaces & State Types

export type JamOutDir = 'L' | 'R' | 'U' | 'D';

export type JamOutMode = 'daily' | 'quick';

export type JamOutScreen = 'menu' | 'playing' | 'paused' | 'result' | 'howto' | 'stats';

export interface GridCell {
  x: number;
  y: number;
}

export interface JamOutPiece {
  id: number;
  cells: GridCell[]; // tail -> ... -> head (last element is head with arrow)
  dir: JamOutDir;
  color: number; // 0..4 index into JAM_OUT_CONFIG.PALETTE.pieces
  alive: boolean;
  bump: number; // active bump shake timer (0..0.28)
}

export interface SlidingPieceAnim {
  piece: JamOutPiece;
  t: number;
  dur: number;
  exitSteps: number;
  distPx: number;
}

export interface JamOutStorageV1 {
  dailyDate: string | null;
  dailyBest: number | null; // Best daily time in seconds (lower is better)
  bestQuick: number; // Highest Quick Play score
  streak: number;
  lastPlayed: string | null;
  dailyClearedToday?: boolean;
  dailyBestStars?: number;
  dailyThreeStarDate?: string | null;
  totalBoardsCleared?: number;
  totalPiecesCleared?: number;
  bestCombo?: number;
  perfectDailies?: number;
  recentDates?: string[];
  soundEnabled?: boolean;
}

export interface BoardLayoutMetrics {
  cols: number;
  rows: number;
  cell: number;
  ox: number;
  oy: number;
  boardWidth: number;
  boardHeight: number;
}

export interface ComboState {
  combo: number;
  timerSec: number;
}
