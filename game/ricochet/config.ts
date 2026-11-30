// Neon Ricochet — Tuned Physics, Economy, and Visual Theme Config

export type RicochetMode = 'endless' | 'daily';

export const RICOCHET_CONFIG = {
  // Logical Arena Coordinate Space (portrait-first, scales cleanly to DPR canvas)
  ARENA_W: 420,
  ARENA_H: 528,
  GRID_COLS: 7,
  GRID_ROWS: 8, // Row 7 = last warning row above danger laser; Row 8 = Game Over
  CELL_SIZE: 56, // 7 * 56 = 392 -> 14px side padding on each wall
  CELL_GAP: 5,
  GRID_LEFT: 14,
  GRID_TOP: 18,
  DANGER_LINE_Y: 466, // 18 + 8 * 56
  FLOOR_Y: 506, // Bottom launcher floor rail

  // Ball Physics
  BALL_RADIUS: 7.5,
  BALL_SPEED: 760,
  FIRE_INTERVAL_SEC: 0.052,
  MIN_LAUNCH_ANGLE_DEG: 12, // Prevents horizontal stall shots
  MAX_REFLECTION_BOUNCES: 2, // Laser Sight power-up wall bounces
  SPEED_OPTIONS: [1, 2, 3] as const,

  // Progression & Modes
  DAILY_TOTAL_WAVES: 20,
  POINTS_PER_HIT: 5,
  POINTS_PER_SHATTER: 25,
  POINTS_WAVE_BONUS: 20,

  // Unified TAPPYARD Diamond Economy
  LASER_SIGHT_COST: 3, // Multi-bounce trajectory sight for next shot
  ROW_PURGE_COST: 5, // Clears lowest row immediately (1 use per run)
  WAVE_MILESTONE_INTERVAL: 5, // Grants +2 💎 every 5 waves
  WAVE_MILESTONE_REWARD: 2,
  DAILY_CLEAR_REWARD: 5,
  MAX_RUN_DIAMONDS: 60,

  STORAGE_KEY_ENDLESS_BEST_SCORE: 'tappyard-ricochet-best',
  STORAGE_KEY_ENDLESS_BEST_WAVE: 'tappyard-ricochet-best-wave',
  STORAGE_KEY_DAILY_PREFIX: 'tappyard-ricochet-daily:',
  STORAGE_KEY_DAILY_STREAK: 'tappyard-ricochet-daily-streak',
  STORAGE_KEY_MUTED: 'tappyard-ricochet-muted',
} as const;

export interface BlockPalette {
  top: string;
  bottom: string;
  rim: string;
  glow: string;
  text: string;
}

export function getBlockPaletteForHp(hp: number, maxHp: number, kind?: string): BlockPalette {
  if (kind === 'bomb') {
    return {
      top: '#fb923c',
      bottom: '#9a3412',
      rim: '#fed7aa',
      glow: 'rgba(249, 115, 22, 0.55)',
      text: '#fff7ed',
    };
  }
  if (hp <= 5) {
    return {
      top: '#38bdf8',
      bottom: '#0369a1',
      rim: '#bae6fd',
      glow: 'rgba(56, 189, 248, 0.45)',
      text: '#ffffff',
    };
  }
  if (hp <= 14) {
    return {
      top: '#34d399',
      bottom: '#047857',
      rim: '#a7f3d0',
      glow: 'rgba(52, 211, 153, 0.45)',
      text: '#ffffff',
    };
  }
  if (hp <= 28) {
    return {
      top: '#fbbf24',
      bottom: '#b45309',
      rim: '#fde68a',
      glow: 'rgba(251, 191, 36, 0.5)',
      text: '#ffffff',
    };
  }
  if (hp <= 50 || maxHp <= 50) {
    return {
      top: '#f472b6',
      bottom: '#9d174d',
      rim: '#fbcfe8',
      glow: 'rgba(244, 114, 182, 0.5)',
      text: '#ffffff',
    };
  }
  if (hp <= 85) {
    return {
      top: '#a78bfa',
      bottom: '#5b21b6',
      rim: '#ddd6fe',
      glow: 'rgba(167, 139, 250, 0.55)',
      text: '#ffffff',
    };
  }
  return {
    top: '#fb7185',
    bottom: '#9f1239',
    rim: '#fecdd3',
    glow: 'rgba(244, 63, 94, 0.6)',
    text: '#ffffff',
  };
}
