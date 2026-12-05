export type GyroMode = 'campaign' | 'daily' | 'endless' | 'practice';

export type GyroScreen =
  | 'menu'
  | 'levels'
  | 'tutorial'
  | 'playing'
  | 'paused'
  | 'complete'
  | 'gameover'
  | 'settings';

export type GateType =
  | 'static'
  | 'oscillating'
  | 'rotating'
  | 'narrow'
  | 'reverse'
  | 'double';

export type GateGrade = 'perfect' | 'clean' | 'near' | 'hit';

export interface GateSpec {
  id: number;
  /** Tunnel depth in world units ahead of launch point */
  z: number;
  /** Base target angle in degrees [-180, 180] */
  targetAngle: number;
  type: GateType;
  /** Perfect threshold (deg) */
  perfectTol: number;
  /** Clean pass threshold (deg) */
  cleanTol: number;
  /** Near-miss / maximum safe alignment threshold (deg) */
  nearMissTol: number;
  /** Oscillation amplitude in degrees (type === 'oscillating') */
  oscAmp?: number;
  /** Oscillation frequency in rad/s (type === 'oscillating') */
  oscFreq?: number;
  /** Initial phase offset in radians */
  oscPhase?: number;
  /** Continuous rotation speed in deg/s (type === 'rotating') */
  rotSpeed?: number;
  /** Optional hint label shown on approach */
  hint?: string;
}

export interface ActiveGate extends GateSpec {
  /** Resolved instantaneous target angle (deg) */
  currentAngle: number;
  /** True once ship has crossed gate.z */
  resolved: boolean;
  grade?: GateGrade;
  resolvedAt?: number;
}

export interface GyroLevel {
  id: number;
  tier: 1 | 2 | 3 | 4 | 5 | 6;
  name: string;
  subtitle: string;
  tunnelSpeed: number;
  hullPoints: number;
  parTime: number;
  gates: GateSpec[];
}

export interface GyroPhysicsState {
  /** Spacecraft orientation in degrees (unwrapped accumulator for smooth motion) */
  shipAngle: number;
  /** Normalized spacecraft angle [-180, 180] for HUD and comparison */
  shipAngleNormalized: number;
  /** Spacecraft angular velocity (deg/s) */
  shipOmega: number;
  /** Internal reaction-wheel rotor visual angle (deg) */
  rotorAngle: number;
  /** Internal rotor angular velocity (deg/s) */
  rotorOmega: number;
  /** Saturation magnitude 0..100% */
  rotorRpmPct: number;
  /** Normalized signed RPM -1..+1 */
  rotorSignedPct: number;
  /** True when rotor nears RPM saturation ceiling */
  isSaturated: boolean;
  /** Last non-zero applied motor torque sign */
  lastTorqueSign: -1 | 0 | 1;
  /** Current command torque normalized [-1, 1] */
  commandTorque: number;
  /** Effective reaction torque actually transferred after saturation limits */
  effectiveTorque: number;
  /** True while player is reversing against existing rotor momentum */
  isReversing: boolean;
  /** Distance traveled along tunnel in world units */
  distance: number;
  /** Active elapsed time in seconds */
  elapsed: number;
  /** Remaining post-hit invulnerability seconds */
  invulnTimer: number;
  /** Screen-shake remaining duration */
  shakeTimer: number;
  /** Screen-shake pixel magnitude */
  shakeIntensity: number;
  /** Visual scale punch on gate pass / damage */
  pulseTimer: number;
}

export interface RotorDragTracker {
  active: boolean;
  pointerId: number | null;
  lastPointerAngleDeg: number | null;
  angularVelocityDegPerSec: number;
  smoothedCommand: number;
}

export interface GyroRunSummary {
  mode: GyroMode;
  levelId: number;
  levelName: string;
  won: boolean;
  score: number;
  elapsed: number;
  combo: number;
  maxCombo: number;
  perfectPasses: number;
  cleanPasses: number;
  nearMisses: number;
  collisions: number;
  hull: number;
  maxHull: number;
  gatesPassed: number;
  totalGates: number;
  accuracyPct: number;
  stars: 0 | 1 | 2 | 3;
  isNewBest: boolean;
  isNewTimeBest: boolean;
  dailyDate?: string;
}

export interface GyroSettings {
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  sensitivity: number;
  stabilizationAssist: boolean;
  showSteerButtons: boolean;
  reducedMotion: 'system' | 'on' | 'off';
}

export interface GyroLevelRecord {
  stars: 0 | 1 | 2 | 3;
  bestTime: number | null;
  bestScore: number;
  bestAccuracy: number;
  perfectCount: number;
  cleared: boolean;
}

export interface DailyCompletionRecord {
  score: number;
  time: number;
  perfectPasses: number;
  stars: 0 | 1 | 2 | 3;
  accuracyPct: number;
}

export interface GyroStorageV1 {
  version: 1;
  highestUnlockedLevel: number;
  levels: Record<number, GyroLevelRecord>;
  daily: {
    streak: number;
    lastCompletedDate: string | null;
    bestScore: number;
    completedDates: Record<string, DailyCompletionRecord>;
  };
  endless: {
    bestScore: number;
    bestGates: number;
    bestTime: number;
  };
  tutorialSeen: boolean;
  settings: GyroSettings;
}
