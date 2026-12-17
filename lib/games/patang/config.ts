// Centralized constants & tactical kit specs for Patang (TAPPYARD)

import type { KitePatternSpec, ManjhaKitId, ManjhaKitSpec, KitePatternId } from './types';
import { UTTARAYAN_BANNER } from '@/lib/patangSeasonal';

export const MANJHA_KITS: Record<ManjhaKitId, ManjhaKitSpec> = {
  bareilly: {
    id: 'bareilly',
    name: 'Bareilly Glass',
    subtitle: 'All-round razor cotton',
    tag: 'Balanced',
    damageMult: 1,
    zoneMult: 1,
    speedMult: 1,
    dheelGainMult: 1,
    accent: '#e4572e',
  },
  surti: {
    id: 'surti',
    name: 'Surti Silk',
    subtitle: 'Wider zone + nimble Dheel',
    tag: 'Control',
    damageMult: 0.94,
    zoneMult: 1.24,
    speedMult: 0.9,
    dheelGainMult: 1.35,
    accent: '#0ea5e9',
  },
  panda: {
    id: 'panda',
    name: 'Panda Black',
    subtitle: 'Lethal Kheench blade power',
    tag: 'Heavy Cut',
    damageMult: 1.26,
    zoneMult: 0.88,
    speedMult: 1.08,
    dheelGainMult: 0.92,
    accent: '#f2a900',
  },
};

export const KITE_PATTERNS: Record<KitePatternId, KitePatternSpec> = {
  cheekh: {
    id: 'cheekh',
    name: 'Crimson Cheekh',
    primary: '#e4572e',
    secondary: '#ffcf4d',
  },
  chand: {
    id: 'chand',
    name: 'Chand-Tara',
    primary: '#1d4ed8',
    secondary: '#ffe58f',
  },
  tiranga: {
    id: 'tiranga',
    name: 'Festival Gold',
    primary: '#f97316',
    secondary: '#3a9d5d',
  },
  kaala: {
    id: 'kaala',
    name: 'Kala Baaz',
    primary: '#262322',
    secondary: '#f2a900',
  },
};

export const PATANG_CONFIG = {
  SLUG: 'patang',
  TITLE: 'Patang',
  LOGICAL_WIDTH: 360,
  LOGICAL_HEIGHT: 440,
  MAX_DPR: 2,
  MAX_DT: 0.05,

  // Rooftop & Anchor Coordinates
  GY: 392,
  AX: 58,
  AY: 398,
  RIVAL_AY: 398,

  // Kite Bounds & Start
  PLAYER_START_X: 96,
  PLAYER_START_Y: 168,
  PLAYER_TARGET_CLAMP: { minX: 22, maxX: 338, minY: 50, maxY: 322 },
  KITE_CLAMP: { minX: 16, maxX: 344, minY: 36, maxY: 342 },
  PLAYER_FOLLOW_RATE: 6.2,
  RIVAL_FOLLOW_RATE: 2.6,
  RIVAL_PULL_FACTOR: 0.12,

  // Real Kite Aerodynamics & Hot Manjha Sawing
  BANK_RESPONSE: 9.5,
  UPPER_CUT_BONUS: 1.18,
  HOT_MANJHA_THRESHOLD: 65,
  HOT_MANJHA_DPS_MULT: 1.22,
  MANJHA_SAW_HEAT_RATE: 24,

  // Wind Constants
  WIND_PLAYER_SCALE: 0.5,
  WIND_RIVAL_SCALE: 0.25,

  // Combat & String Integrity
  PLAYER_MAX_STRING: 100,
  RIVAL_PASSIVE_DPS: 5,
  RIVAL_COMBO_FACTOR: 0.15,
  PLAYER_PASSIVE_DPS: 6,
  KHEENCH_DAMAGE: 34,
  PERFECT_CORE_RATIO: 0.34,
  PERFECT_CRIT_BONUS: 14,
  PERFECT_HEAL_PCT: 6,
  SWOOP_SLASH_DMG: 20,
  SWOOP_DASH_SEC: 0.28,
  SWOOP_COOLDOWN_SEC: 0.42,
  PECHA_GRACE_SEC: 0.62,
  FINISHER_THRESHOLD: 34,
  FINISHER_BONUS: 16,
  VULNERABLE_DURATION: 2.6,
  DHEEL_DODGE_HEAL: 6,
  DHEEL_DODGE_SCORE: 125,
  CATCH_KITE_HEAL: 15,
  CATCH_KITE_SCORE: 250,
  GUST_HEAL_PCT: 12,
  GUST_SPAWN_SEC: 6.5,
  HIT_STOP_SEC: 0.055,
  DHEEL_PENALTY: 12,
  KHEENCH_COOLDOWN_SEC: 0.36,
  ZONE_CENTER_MIN: 0.2,
  ZONE_CENTER_MAX: 0.8,
  MAX_LEVELS: 20,

  // Post-Cut Lock Timers
  WIN_LOCK_SEC: 1.6,
  LOSE_LOCK_SEC: 1.3,
  SHAKE_DURATION_SEC: 0.25,

  // Palette Tokens (Paper & Ink Daylight Festival Aesthetic)
  PALETTE: {
    ink: '#3b2a20',
    cream: '#fff1d6',
    paper: '#fffaf0',
    chili: '#e4572e',
    turmeric: '#f2a900',
    leaf: '#3a9d5d',
    sky: '#4fb4ee',
    plum: '#7b3f8c',
    gold: '#ffcf4d',
  },

  // Storage (strict single-key contract documented on /privacy)
  STORAGE_KEY: 'pt.v1',

  // Seasonal Uttarayan Banner Window (1 Jan 2027 - 20 Jan 2027 inclusive, local calendar)
  UTTARAYAN_BANNER,
} as const;
