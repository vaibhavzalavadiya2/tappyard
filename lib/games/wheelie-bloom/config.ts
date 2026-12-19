import type { FireworkPattern, StarType } from './types';

export const WHEELIE_CONFIG = {
  GAME_SLUG: 'wheelie-bloom',
  SESSION_DURATION_SEC: 60,
  FIXED_DT: 1 / 120,
  MAX_FRAME_DT: 0.05,

  // Retro screen-print palette closely matching the reference poster
  COLORS: {
    skyTop: '#050F2B',
    skyMid: '#071434',
    skyHorizon: '#101F47',
    sunsetTop: '#F7796A',
    sunsetMid: '#EF6258',
    sunsetLow: '#D34849',
    farCity: '#1C2B54',
    midCity: '#132146',
    nearCity: '#0B1634',
    windowLit: '#FFD147',
    windowWarm: '#F59E2F',
    roadBase: '#050B1F',
    roadTopEdge: '#1E2D55',
    roadDash: '#FFF0C5',
    roadNoise: '#0D1736',

    bikeRed: '#F04432',
    bikeRedDark: '#B8291E',
    bikeRedLight: '#FF6B57',
    gold: '#FFD34E',
    goldDeep: '#F2A922',
    cream: '#FFF0C5',
    creamShade: '#E2CDA0',
    darkMetal: '#0C142B',
    midMetal: '#1F2C4C',
    steelLight: '#495A82',
    tireBlack: '#060A18',

    coral: '#FF5966',
    turquoise: '#36D7B5',
    turquoiseLight: '#8CF4DB',
    whiteStar: '#FFFFFF',
    blueStar: '#4EBFFF',
    rainbow: ['#FFD34E', '#FF5966', '#36D7B5', '#4EBFFF', '#FFF0C5'] as const,
  },

  // World units (rear tire ground contact is y = 0, positive alt goes upward)
  BIKE: {
    wheelbase: 76, // distance between rear and front axle
    rearWheelRadius: 21,
    frontWheelRadius: 20,
    maxSafeAngleDeg: 54,
    minWheelieDeg: 9,
    maxSafeAngleRad: (54 * Math.PI) / 180,
    minWheelieRad: (9 * Math.PI) / 180,
    fullChargeDurationSec: 1.28,
    riseAngularAccel: 4.8,
    riseMaxOmega: 2.35,
    riseDamping: 5.5,
    returnMinDurationSec: 0.11,
    returnMaxDurationSec: 0.21,
    minLaunchCharge: 0.06,
    scarfNodes: 9,
    scarfSegLen: 7.8,
    baseCruiseSpeed: 132,
    maxCruiseSpeed: 174,
  },

  // Firework vertical targeting bounds in world units above road
  FIREWORK: {
    minBurstAlt: 118,
    maxBurstAlt: 332,
    minFlightSec: 0.24,
    maxFlightSec: 0.42,
    baseBurstRadius: 58,
    maxChargeRadiusBonus: 18,
    perfectRadius: 25,
    chainStepDelaySec: 0.075,
    perfectChainBonus: 14,
  },

  STARS: {
    gold: { radius: 13, chainRadius: 84, value: 100 } as { radius: number; chainRadius: number; value: number },
    white: { radius: 10, chainRadius: 68, value: 250 } as { radius: number; chainRadius: number; value: number },
    blue: { radius: 13, chainRadius: 118, value: 120 } as { radius: number; chainRadius: number; value: number },
    rainbow: { radius: 14, chainRadius: 124, value: 200 } as { radius: number; chainRadius: number; value: number },
    clock: { radius: 15, chainRadius: 90, value: 100 },
    magnet: { radius: 15, chainRadius: 94, value: 100 },
    blast: { radius: 16, chainRadius: 202, value: 150 },
    diamond: { radius: 15, chainRadius: 86, value: 200 },
  } satisfies Record<StarType, { radius: number; chainRadius: number; value: number }>,

  SCORING: {
    perfectBonus: 50,
    highWheelieBonus: 75,
    rhythmSnapBonus: 50,
    rhythmWindowSec: 1.85,
    feverBonusEnergyOnRhythm: 10,
    feverBonusEnergyOnMulti: 8,
    feverIgnitionScoreBonus: 200,
    comboTiers: [
      { minLaunches: 1, mult: 1.0 },
      { minLaunches: 2, mult: 1.25 },
      { minLaunches: 3, mult: 1.5 },
      { minLaunches: 5, mult: 2.0 },
      { minLaunches: 8, mult: 3.0 },
      { minLaunches: 12, mult: 4.0 },
      { minLaunches: 16, mult: 5.0 },
    ],
  },

  PARTICLES: {
    low: 220,
    medium: 420,
    high: 780,
  },

  TIMINGS: {
    landingCompSec: 0.12,
    impactRingSec: 0.22,
    burstMinSec: 0.56,
    burstMaxSec: 0.88,
    emberFadeMinSec: 0.85,
    emberFadeMaxSec: 1.45,
    calloutSec: 0.85,
    finaleDurationSec: 2.6,
  },

  WORLD: {
    /** Sky height budget used by responsive Camera scaling (below HUD, above road). */
    skyBandUnits: 372,
    /** Total bike silhouette length from rear tire edge to headlight tip. */
    bikeSpanUnits: 144,
    /** Min/max lookahead distance ahead of bike for spawning next formation. */
    spawnGapBase: 265,
    spawnGapMin: 215,
  },
} as const;

export const FIREWORK_PALETTES: Record<
  FireworkPattern,
  { primary: string; secondary: string; accent: string; rayCount: number }
> = {
  chrysanthemum: {
    primary: '#FFD34E',
    secondary: '#FFF0C5',
    accent: '#FFAA2C',
    rayCount: 28,
  },
  coral: {
    primary: '#FF5966',
    secondary: '#FFD34E',
    accent: '#F04432',
    rayCount: 22,
  },
  turquoise: {
    primary: '#36D7B5',
    secondary: '#B2FCE9',
    accent: '#FFD34E',
    rayCount: 24,
  },
  'double-ring': {
    primary: '#FFD34E',
    secondary: '#36D7B5',
    accent: '#FFF0C5',
    rayCount: 20,
  },
  palm: {
    primary: '#FFD34E',
    secondary: '#FF8A5B',
    accent: '#FFF0C5',
    rayCount: 16,
  },
  spiral: {
    primary: '#4EBFFF',
    secondary: '#FFD34E',
    accent: '#FFF0C5',
    rayCount: 20,
  },
  'golden-rain': {
    primary: '#FFE072',
    secondary: '#FFF0C5',
    accent: '#F2A922',
    rayCount: 26,
  },
  rainbow: {
    primary: '#FFD34E',
    secondary: '#FF5966',
    accent: '#36D7B5',
    rayCount: 30,
  },
};

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

/**
 * Computes deterministic cruise speed for elapsed competitive seconds (0..60).
 * Keeps ramp fair and readable so mastery beats pure twitch speed.
 */
export function getCruiseSpeed(elapsedSec: number): number {
  const t = clamp(elapsedSec / WHEELIE_CONFIG.SESSION_DURATION_SEC, 0, 1);
  // Gentle ramp early, steady middle, lively finale without becoming unplayable
  const curved = t * t * 0.45 + t * 0.55;
  return lerp(WHEELIE_CONFIG.BIKE.baseCruiseSpeed, WHEELIE_CONFIG.BIKE.maxCruiseSpeed, curved);
}

/**
 * Maps normalized charge (0..1) to firework explosion altitude in world units.
 * Slightly steeper response in the mid-range gives satisfying control over
 * low, medium, and high star formations.
 */
export function chargeToBurstAltitude(charge: number): number {
  const c = clamp(charge, 0, 1);
  const eased = Math.pow(c, 0.92);
  return lerp(WHEELIE_CONFIG.FIREWORK.minBurstAlt, WHEELIE_CONFIG.FIREWORK.maxBurstAlt, eased);
}

export function chargeToFlightDuration(charge: number): number {
  return lerp(WHEELIE_CONFIG.FIREWORK.minFlightSec, WHEELIE_CONFIG.FIREWORK.maxFlightSec, clamp(charge, 0, 1));
}

export function chargeToBurstRadius(charge: number): number {
  return WHEELIE_CONFIG.FIREWORK.baseBurstRadius + clamp(charge, 0, 1) * WHEELIE_CONFIG.FIREWORK.maxChargeRadiusBonus;
}

export function getComboMultiplier(consecutiveHits: number): number {
  let mult = 1.0;
  for (const tier of WHEELIE_CONFIG.SCORING.comboTiers) {
    if (consecutiveHits >= tier.minLaunches) {
      mult = tier.mult;
    }
  }
  return mult;
}
