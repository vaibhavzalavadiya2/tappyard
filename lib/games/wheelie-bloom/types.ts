import type { Career } from './career';
import type { Board, RideMode, Rival } from './competition';

export type GamePhase = 'title' | 'tutorial' | 'playing' | 'paused' | 'finale' | 'gameover';

export type QualityTier = 'low' | 'medium' | 'high';

export type Pickup = 'clock' | 'magnet' | 'blast' | 'diamond';
export type StarType = 'gold' | 'white' | 'blue' | 'rainbow' | Pickup;

export type FireworkPattern =
  | 'chrysanthemum'
  | 'coral'
  | 'turquoise'
  | 'double-ring'
  | 'palm'
  | 'spiral'
  | 'golden-rain'
  | 'rainbow';

export type FormationKind =
  | 'single'
  | 'pair'
  | 'triangle'
  | 'crown'
  | 'wave'
  | 'bridge'
  | 'spiral'
  | 'constellation';

export interface Vec2 {
  x: number;
  y: number;
}

export interface ScarfNode {
  x: number;
  y: number;
  px: number;
  py: number;
}

export interface MotorcycleState {
  /** World X position of the rear wheel ground contact point. */
  worldX: number;
  /** Forward cruising speed in world units per second. */
  speed: number;
  /** Pitch angle around rear axle in radians (0 = level, positive = nose up). */
  angle: number;
  /** Angular velocity in rad/s. */
  angVel: number;
  /** Accumulated charge 0..1 while wheeling. */
  charge: number;
  /** Charge stage integer 0..4 for direct visual/audio cues. */
  chargeStage: 0 | 1 | 2 | 3 | 4;
  /** Time spent holding in current wheelie (seconds). */
  holdTime: number;
  /** Continuous front tire spin angle (radians). */
  wheelAngle: number;
  /** Front fork suspension compression 0..1 (1 = bottomed out on landing). */
  frontCompression: number;
  /** Rear shock compression 0..1. */
  rearCompression: number;
  /** Velocity of front compression spring. */
  frontCompVel: number;
  /** Subtle idle/engine vibration offset in world units. */
  engineVib: number;
  /** Breathing phase for rider torso & idle bike oscillation. */
  idlePhase: number;
  /** True while holding input to perform wheelie. */
  holding: boolean;
  /** True after releasing from a wheelie and dropping front tire toward asphalt. */
  returning: boolean;
  /** One buffered gesture while the previous shot is landing. */
  queuedInput: 'none' | 'held' | 'tap';
  /** Initial angle at release (used for crisp predictable return duration). */
  releaseAngle: number;
  /** Elapsed time inside returning phase. */
  returnElapsed: number;
  /** Target total return duration for this release. */
  returnDuration: number;
  /** Stored charge snapshot locked on release. */
  releasedCharge: number;
  /** True when charge maxed out and triggered brief pulse. */
  maxPulseFired: boolean;
  /** Elapsed time since last landing impact (for visual flash/glow). */
  landingFlash: number;
  /** Elapsed time since launch for brief recoil tilt. */
  recoilTimer: number;
  salute: number;
  /** Trailing multi-segment cloth scarf nodes in world-relative bike space. */
  scarf: ScarfNode[];
}

export interface ImpactEvent {
  impactX: number;
  charge: number;
  burstAlt: number;
  flightDuration: number;
  pattern: FireworkPattern;
  launchColor: string;
}

export interface StarEntity {
  id: number;
  wx: number;
  alt: number;
  baseAlt: number;
  type: StarType;
  radius: number;
  chainRadius: number;
  value: number;
  rotation: number;
  bobPhase: number;
  bobAmp: number;
  state: 'alive' | 'queued' | 'exploded' | 'expired';
  /** Remaining delay before queued chain detonation fires. */
  queueTimer: number;
  /** Firework launch ID that triggered this star. */
  chainId: number;
  /** Depth index inside the chain reaction (0 = directly hit, 1+ = chained). */
  chainOrder: number;
  /** Visual highlight 0..1 from live targeting prediction preview. */
  previewHighlight: number;
  /** True if star is directly inside primary burst radius (vs secondary chain). */
  previewDirect: boolean;
  /** True if this star belongs to the guided tutorial step. */
  isTutorial?: boolean;
  formationId: number;
}

export interface FireworkRocket {
  id: number;
  magnet: boolean;
  fever: boolean;
  wx: number;
  alt: number;
  targetAlt: number;
  elapsed: number;
  duration: number;
  charge: number;
  pattern: FireworkPattern;
  primaryColor: string;
  secondaryColor: string;
  /** True for decorative title/finale shells (excluded from scoring). */
  decorative: boolean;
  /** Trail points in world space for tapered comet streak. */
  trail: Array<{ wx: number; alt: number; age: number }>;
  /** Anticipation swell phase right before burst. */
  anticipating: boolean;
}

export interface ActiveBurst {
  wx: number;
  alt: number;
  age: number;
  duration: number;
  maxRadius: number;
  pattern: FireworkPattern;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  rotation: number;
  rayCount: number;
  intensity: number;
  isPerfect: boolean;
}

export interface FloatingCallout {
  miss?: boolean;
  launchId?: number;
  wx: number;
  alt: number;
  text: string;
  subText?: string;
  color: string;
  age: number;
  duration: number;
  scale: number;
}

export interface ShockwaveRing {
  wx: number;
  alt: number;
  age: number;
  duration: number;
  maxRadius: number;
  color: string;
  flatRoad: boolean;
}

export interface DynamicLight {
  wx: number;
  alt: number;
  color: string;
  intensity: number;
  age: number;
  duration: number;
}

export interface ChainBeam {
  wx1: number;
  alt1: number;
  wx2: number;
  alt2: number;
  color: string;
  age: number;
  duration: number;
  seed: number;
}

export interface ScoreOrb {
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  endX: number;
  endY: number;
  color: string;
  age: number;
  duration: number;
  size: number;
}

export interface ChainRecord {
  id: number;
  multiplier: number;
  bonus: number;
  highWheelie: boolean;
  rhythmSnap: boolean;
  count: number;
  hitCount: number;
  points: number;
  perfectHit: boolean;
  bestPattern: FireworkPattern;
  primaryColor: string;
  secondaryColor: string;
  lastWx: number;
  lastAlt: number;
  settled: boolean;
  settleTimer: number;
}

export interface BurstPrediction {
  impactX: number;
  burstAlt: number;
  burstRadius: number;
  perfectRadius: number;
  flightDuration: number;
  slamDuration: number;
  directStarIds: number[];
  chainStarIds: number[];
  projectedChainCount: number;
  projectedPerfect: boolean;
}

export interface WheelieBloomHudSnapshot {
  mode: RideMode;
  seed: number;
  rival?: Rival;
  board: Board;
  career: Career;
  earnedXp: number;
  day: string;
  fever: number;
  feverLeft: number;
  fevers: number;
  magnetLeft: number;
  diamonds: number;
  bonusSeconds: number;
  scorePulse: number;
  rhythmStreak: number;
  finale: boolean;
  phase: GamePhase;
  score: number;
  bestScore: number;
  isNewBest: boolean;
  timeLeft: number;
  comboCount: number;
  multiplier: number;
  bestChain: number;
  perfectHits: number;
  accuracy: number;
  launches: number;
  hits: number;
  totalGames: number;
  muted: boolean;
  reducedMotion: boolean;
  screenShake: boolean;
  quality: QualityTier;
  tutorialStep: 0 | 1 | 2 | 3; // 0=hold, 1=release, 2=chain, 3=done
}

export interface WheelieBloomSave {
  board: Board;
  career: Career;
  bestScore: number;
  bestChain: number;
  totalGames: number;
  tutorialDone: boolean;
  muted: boolean;
  reducedMotion: boolean;
  screenShake: boolean;
  quality: QualityTier | 'auto';
}
