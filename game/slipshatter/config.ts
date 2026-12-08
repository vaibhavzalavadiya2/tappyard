import type { ArenaBounds, GameSettings, SphereArchetype } from './types';

export const SLIP_SHATTER_CONFIG = {
  fixedStep: 1 / 120,
  maxFrameDt: 0.05,

  // Visual & forgiving hitbox geometry matching Concept 1-6 proportions
  playerVisRadius: 0.56,
  playerHitRadius: 0.44, // ~0.785x visual core for crisp fair near-scrapes
  playerMaxSpeed: 14.4,
  playerAccel: 96,
  touchGain: 0.068,
  railPadding: 0.56,

  // Arena world bounds calibrated to clean integer grid tiles
  desktopBounds: { halfW: 14.0, halfH: 7.9, portrait: false } satisfies ArenaBounds,
  portraitBounds: { halfW: 7.8, halfH: 13.8, portrait: true } satisfies ArenaBounds,

  // Dynamic gap detection windows
  gapMinSafeWidth: 0.86, // Must be slightly > 2 * playerHitRadius (0.88) to survive, with tiny close-approach glow telegraph
  gapPerfectMaxSurface: 1.42,
  gapCloseMaxSurface: 2.8,
  gapNormalMaxSurface: 4.55,
  gapMinPassSpeed: 1.45,
  doubleSnapWindowSec: 0.28,

  // Combo & scoring
  comboBaseTimer: 4.3,
  comboMinTimer: 2.35,
  scoreNormal: 100,
  scoreClose: 200,
  scorePerfect: 400,
  scoreDoubleBonus: 350,
  scoreChainPerHop: 150,

  // Chain reaction projectiles (deterministic, capped depth so movement always rules)
  chainShardSpeed: 20.0,
  chainShardRadius: 0.28,
  chainShardMaxLife: 0.88,
  chainMaxDepth: 3,
  chainStaggerSec: 0.045,

  // Hitstop durations (skipped cleanly in reducedMotion mode)
  hitstopCloseSec: 0.02,
  hitstopPerfectSec: 0.036,
  hitstopChainSec: 0.04,

  // Spawner safety & pacing
  spawnWarnSec: 0.9,
  spawnSafePlayerMult: 5.2,
  maxHazardsCap: 13,

  // Pre-allocated pool limits (zero GC churn)
  maxShards: 72,
  maxFragments: 260,
  maxRings: 36,
  maxPops: 24,
  maxTrail: 28,

  // Canonical color tokens matching Concepts 1-6
  palette: {
    bgDeep: '#070b14',
    bgFloorTop: '#0d1526',
    bgFloorBot: '#080e1a',
    gridLine: '#152540',
    railCyan: '#22d3ee',
    playerWhite: '#ffffff',
    playerLime: '#5bff38',
    hazardRed: '#c8240c',
    hazardOrange: '#ff5d1a',
    hazardCrack: '#ffd166',
    shardHot: '#ff9e3b',
  },
} as const;

export interface ArchetypeSpec {
  visRadius: number;
  hitRadius: number;
  minSpeed: number;
  maxSpeed: number;
  turnRate: number;
  baseShards: number;
  perfectShards: number;
  crackDensity: number;
}

export const ARCHETYPE_SPECS: Record<SphereArchetype, ArchetypeSpec> = {
  cruiser: {
    visRadius: 1.48,
    hitRadius: 1.34,
    minSpeed: 3.1,
    maxSpeed: 4.45,
    turnRate: 0,
    baseShards: 2,
    perfectShards: 4,
    crackDensity: 1.0,
  },
  monolith: {
    visRadius: 2.18,
    hitRadius: 2.0,
    minSpeed: 1.75,
    maxSpeed: 2.65,
    turnRate: 0,
    baseShards: 3,
    perfectShards: 5,
    crackDensity: 0.78,
  },
  seeker: {
    visRadius: 1.06,
    hitRadius: 0.94,
    minSpeed: 4.5,
    maxSpeed: 5.75,
    turnRate: 0.46,
    baseShards: 2,
    perfectShards: 4,
    crackDensity: 1.45,
  },
};

export const DEFAULT_SETTINGS: GameSettings = {
  sound: true,
  shake: 'full',
  reducedMotion: false,
  joystickHint: true,
};

export const SETTINGS_STORAGE_KEY = 'tappyard:slipshatter:settings:v1';
export const BEST_SCORE_STORAGE_KEY = 'tappyard-slipshatter-best';
export const STATS_STORAGE_KEY = 'tappyard:slipshatter:stats:v1';
