// Void Feast — Centralized Tuning, Districts, Colors & Storage Configuration
// All gameplay math, radii, spawns, hunger drain/refill, scoring, and colors live here.

export type GameMode = 'daily' | 'free';
export type ItemKind = 'gem' | 'crate' | 'house' | 'tower';
export type DistrictId = 'residential' | 'market' | 'industrial';
export type ColorIndex = 0 | 1 | 2 | 3;

export interface ItemColorToken {
  index: ColorIndex;
  name: string;
  light: string;
  base: string;
  dark: string;
  rim: string;
  glow: string;
}

export interface DistrictDef {
  id: DistrictId;
  label: string;
  yStart: number;
  yEnd: number;
  pavementTint: string;
  blockTint: string;
  weights: Record<ItemKind, number>;
}

export const VOID_FEAST_CONFIG = {
  GAME_SLUG: 'void-feast',
  GAME_TITLE: 'Void Feast',
  CANONICAL_URL: 'https://tappyard.com/games/void-feast',

  STORAGE_KEYS: {
    ENDLESS_BEST: 'tappyard-voidfeast-best',
    DAILY_BEST_PREFIX: 'tappyard-voidfeast-daily-best-',
    DAILY_PLAYED_PREFIX: 'tappyard-voidfeast-daily-played-',
    DAILY_STREAK: 'tappyard-voidfeast-daily-streak',
    DAILY_LAST_DATE: 'tappyard-voidfeast-daily-last-date',
    RUNS_COUNT: 'tappyard-voidfeast-runs',
    MUTE: 'tappyard-voidfeast-mute',
  },

  // Fixed logical world coordinates (portrait 360 x 520)
  WORLD: {
    width: 360,
    height: 520,
    startX: 180,
    startY: 430,
    startRadius: 16,
    maxRadius: 112,
    minRadiusAfterBomb: 14,
    clampMarginRatio: 0.35, // hole center clamped within [0.35*R .. W - 0.35*R]
  },

  // Movement & touch controls
  CONTROLS: {
    baseSpeed: 150, // maxSpeed = baseSpeed + R * radiusSpeedFactor
    radiusSpeedFactor: 0.9,
    easeDistanceGain: 9, // speed = min(maxSpeed, distance * 9)
    touchYOffsetPx: -46, // touch target shifted 46px above finger so hole remains visible
    arrivalThresholdPx: 1.5,
  },

  // Run timing & hunger
  GAMEPLAY: {
    runDurationSec: 60,
    initialHunger: 100,
    maxHunger: 100,
    hungerDrainBasePerSec: 5.5,
    hungerDrainRampPerSec: 0.09,
    hungerDangerThreshold: 25,
    hungerWarnThreshold: 50,
    captionMaxRuns: 3, // Caption pill visible for first 3 runs, then hidden
    swallowDurationSec: 0.2,
    swallowMinScale: 0.1,
    gulpDurationSec: 0.08,
    gulpScale: 1.06,
    bigGrowthThreshold: 4, // Trigger "BIGGER!" pop + grow chime when targetR jumps by >= 4
    clearBonusHungerMult: 5,
    clearBonusSecondMult: 10,
  },

  // Swallow & Growth math
  PHYSICS: {
    edibleRadiusRatio: 0.95, // swallow when hole.R >= item.r * 0.95
    swallowCenterDistRatio: 0.8, // and dist <= 0.8 * hole.R
    growthAreaFactor: 0.3, // targetR = min(112, sqrt(targetR^2 + 0.3 * item.r^2))
    radiusEaseRate: 10, // R += (targetR - R) * min(1, dt * 10)
  },

  // Scoring, Chain & Golden Feast
  SCORING: {
    pointsPerRadius: 2, // round(r * 2) * mult
    maxChainMultiplier: 5, // mult = min(5, chain)
    refillBase: 4, // (4 + r * 0.5) * (1 + 0.12 * (mult - 1))
    refillRadiusFactor: 0.5,
    refillChainBonusPerMult: 0.12,
    goldenFeastMultiplier: 2,
    goldenFeastHungerRefill: 40,
    goldenFeastRadius: 11,
    nearMissDistancePx: 20, // Passing bomb edge within 20px without hitting awards +25
    nearMissBonusPoints: 25,
    bombWarnDistancePx: 70, // Bombs blink faster + rising warning tone within 70px
  },

  // Bomb penalty
  BOMB: {
    radius: 11,
    shrinkAreaPenalty: 450, // targetR = max(14, sqrt(max(0, targetR^2 - 450)))
    hungerPenalty: 18,
    minStartDist: 120,
  },

  // Spawn counts, radii ranges & separation constraints
  SPAWN: {
    guidedStarterCount: 3,
    guidedMinDist: 60,
    guidedMaxDist: 100,
    guidedGemMinR: 6,
    guidedGemMaxR: 9,
    counts: {
      tower: 2,
      house: 9,
      crate: 20,
      gem: 26,
      bomb: 5,
    },
    radii: {
      gem: { min: 5, max: 10 },
      crate: { min: 12, max: 20 },
      house: { min: 24, max: 36 },
      tower: { min: 44, max: 50 },
    },
    kindThresholds: {
      crateMin: 11,
      houseMin: 22,
      towerMin: 42,
    },
    itemGapPx: 3, // Non-overlapping 3px gap between spawned items/bombs
    startClearanceMarginPx: 30, // Non-bomb items stay >= r + 30px from start (guided gems placed intentionally)
    maxPlacementAttemptsPerItem: 180,
  },

  // Horizontal map districts (Industrial top, Market mid, Residential bottom)
  DISTRICTS: [
    {
      id: 'industrial',
      label: 'Industrial Yard',
      yStart: 0,
      yEnd: 175,
      pavementTint: 'rgba(138, 107, 255, 0.14)',
      blockTint: '#7a80e6',
      weights: { tower: 3, house: 1, crate: 2, gem: 1 },
    },
    {
      id: 'market',
      label: 'Neon Market',
      yStart: 175,
      yEnd: 345,
      pavementTint: 'rgba(61, 224, 197, 0.12)',
      blockTint: '#7f8ff2',
      weights: { tower: 0.4, house: 1, crate: 2, gem: 3 },
    },
    {
      id: 'residential',
      label: 'Sunset Suburbs',
      yStart: 345,
      yEnd: 520,
      pavementTint: 'rgba(255, 107, 157, 0.10)',
      blockTint: '#8a94f5',
      weights: { tower: 0.2, house: 3, crate: 2.5, gem: 1.5 },
    },
  ] as DistrictDef[],

  // 6 x 4 emoji share grid dimensions (columns x rows covering 360 x 520)
  SHARE_GRID: {
    cols: 6,
    rows: 4,
    highThreshold: 0.67, // >= 67% green
    midThreshold: 0.34, // >= 34% yellow
  },

  // 4 shared color tokens across Canvas & CSS
  COLORS: {
    pavement: '#7580ee',
    block: '#8a94f5',
    blockShadow: '#5b65cf',
    road: '#4f59cc',
    roadEdge: '#3e47b0',
    laneDash: 'rgba(190, 200, 255, 0.55)',
    holeRingCyan: '#38bdf8',
    holeRingGlow: 'rgba(34, 211, 238, 0.65)',
    goldLight: '#fff3a1',
    goldBase: '#ffd84a',
    goldDark: '#f59e0b',
    itemColors: [
      {
        index: 0,
        name: 'Pink',
        light: '#ff9ec0',
        base: '#ff6b9d',
        dark: '#b83264',
        rim: '#ffc7dc',
        glow: 'rgba(255, 107, 157, 0.45)',
      },
      {
        index: 1,
        name: 'Teal',
        light: '#7ff3df',
        base: '#3de0c5',
        dark: '#0f9482',
        rim: '#bffcf2',
        glow: 'rgba(61, 224, 197, 0.45)',
      },
      {
        index: 2,
        name: 'Amber',
        light: '#ffdc85',
        base: '#ffc247',
        dark: '#c27808',
        rim: '#ffedb8',
        glow: 'rgba(255, 194, 71, 0.45)',
      },
      {
        index: 3,
        name: 'Violet',
        light: '#b49eff',
        base: '#8a6bff',
        dark: '#4d32bf',
        rim: '#d7cbff',
        glow: 'rgba(138, 107, 255, 0.45)',
      },
    ] as ItemColorToken[],
  },

  // TAPPYARD Shared Economy Rewards
  REWARDS: {
    pointsPerDiamond: 25,
    dailyNewBestBonusDiamonds: 5,
    maxDiamondsPerRun: 50,
  },

  // Canvas & Performance Constants
  RENDER: {
    maxDpr: 2,
    maxDtSec: 0.05, // 50ms dt clamp
    perfFallbackFrameMs: 12,
    optionalBgUrl: '/games/void-feast/bg.webp',
  },
} as const;
