import type { GyroSettings } from './types';

export const GYRO_PALETTE = {
  navy: '#101A39',
  deepSpace: '#111A42',
  spaceMid: '#18245A',
  white: '#FFFFFF',
  paperBlue: '#EAF3FF',
  gridBlue: '#C8DDF7',
  cyan: '#32C7F4',
  brightCyan: '#6AE4FF',
  blue: '#348BFF',
  lightBlue: '#A9C8FF',
  violet: '#9270F2',
  deepViolet: '#7754D6',
  asteroidLight: '#B08EF9',
  asteroidMid: '#7D5BD1',
  asteroidDark: '#4D3296',
  orange: '#FF9F1C',
  amber: '#FF7B00',
  yellow: '#FFD13F',
  brightYellow: '#FFD43B',
  pink: '#F269AA',
  teal: '#34C7C0',
  emerald: '#28C76F',
  danger: '#FF4D6D',
  ink: '#101525',
} as const;

export const GYRO_CANVAS = {
  logicalWidth: 390,
  logicalHeight: 540,
  maxDpr: 2,
} as const;

export const GYRO_PHYSICS = {
  /** Fixed simulation frequency (Hz) */
  fixedStepHz: 120,
  fixedDt: 1 / 120,
  maxFrameDt: 0.05,

  /** Reaction wheel inertia vs ship hull inertia (ratio 1 : 2.65) */
  rotorInertia: 1.0,
  bodyInertia: 2.65,

  /** Base motor torque (deg * rotorInertia / s^2) */
  motorTorque: 1380,
  /** Maximum rotor speed before reaction-wheel saturation (deg/s -> 180 RPM visual / 1080 deg/s) */
  maxRotorOmega: 1080,
  /** Soft saturation onset threshold (82% of maxRotorOmega) */
  saturationOnsetPct: 82,
  /** Saturation warning indicator threshold */
  saturationWarningPct: 86,

  /** Natural passive viscous damping (arcade momentum vs drift balance) */
  bodyDamping: 0.95,
  rotorDamping: 0.55,
  /** Extra rotational settling damping ONLY when torque input is ~0 & assist enabled */
  assistBodyDamping: 3.1,
  /** Maximum spacecraft angular velocity (deg/s) */
  maxBodyOmega: 380,

  /** Maximum angular speed clamp for manual drag velocity mapping (deg/s) */
  maxInputOmegaDegPerSec: 720,
  /** Drag angular velocity -> normalized torque scaling (1.0 = full torque at ~380 deg/s finger circle) */
  dragOmegaForFullTorque: 360,
  /** Input smoothing rate */
  dragSmoothHz: 22,

  /** Post-collision recovery */
  invulnDurationSec: 1.05,
  gateLookaheadZ: 920,
  gateCullBehindZ: -110,
} as const;

export const GYRO_TOLERANCES = {
  perfectDeg: 8,
  cleanDeg: 15,
  nearMissDeg: 22,
  narrowScale: 0.72,
} as const;

export const GYRO_SCORING = {
  cleanPoints: 100,
  perfectPoints: 150,
  nearMissPoints: 50,
  maxComboMultiplier: 5,
  starTwoPct: 70,
  starThreePct: 90,
} as const;

export const GYRO_STORAGE_KEY = 'gg.v1';

export const DEFAULT_GYRO_SETTINGS: GyroSettings = {
  soundEnabled: true,
  hapticsEnabled: true,
  sensitivity: 1.0,
  stabilizationAssist: true,
  showSteerButtons: true,
  reducedMotion: 'system',
};
