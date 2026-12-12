import type { AudioSettings, GameSettings, Gear, PersistentProgress } from './types';

export const PHYSICS_HZ = 120;
export const FIXED_DT = 1 / PHYSICS_HZ;
export const MAX_FRAME_DT = 0.05;

export const GRAVITY_MS2 = 9.81;
export const AIR_DENSITY_KG_M3 = 1.225;
export const RPM_TO_RAD_S = (2 * Math.PI) / 60;
export const RAD_S_TO_RPM = 60 / (2 * Math.PI);

export const SETTINGS_STORAGE_KEY = 'tappyard:clutchmaster:settings:v1';
export const PROGRESS_STORAGE_KEY = 'tappyard:clutchmaster:progress:v1';
export const BEST_SCORE_STORAGE_KEY = 'tappyard-clutchmaster-best';

export const GEAR_ORDER: Gear[] = ['N', 1, 2, 3, 4, 5, 'R'];

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  masterVolume: 0.78,
  engineVolume: 0.9,
  environmentVolume: 0.65,
  uiVolume: 0.75,
  muted: false,
};

export const DEFAULT_SETTINGS: GameSettings = {
  assistLevel: 'assisted',
  laneAssist: true,
  cameraMode: 'chase',
  graphicsQuality: 'high',
  reducedMotion: false,
  pedalSensitivity: 1.0,
  steerSensitivity: 1.0,
  audio: DEFAULT_AUDIO_SETTINGS,
};

export const DEFAULT_PROGRESS: PersistentProgress = {
  completedChallengeIds: [],
  bestScoresByChallenge: {},
  bestRollbackByChallenge: {},
  highestAcademyLesson: 1,
  totalCompletedRuns: 0,
  tutorialSkippedOrDone: false,
  selectedVehicleId: 'corsa-hatch',
  rank: 'Learner',
};

export function clamp(val: number, min: number, max: number): number {
  return val < min ? min : val > max ? max : val;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function approach(current: number, target: number, maxDelta: number): number {
  const diff = target - current;
  if (Math.abs(diff) <= maxDelta) return target;
  return current + Math.sign(diff) * maxDelta;
}
