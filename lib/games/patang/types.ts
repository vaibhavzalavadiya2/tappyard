// Type definitions for Patang (TAPPYARD)

export type ManjhaKitId = 'bareilly' | 'surti' | 'panda';
export type KitePatternId = 'cheekh' | 'chand' | 'tiranga' | 'kaala';

export interface ManjhaKitSpec {
  id: ManjhaKitId;
  name: string;
  subtitle: string;
  tag: string;
  damageMult: number;
  zoneMult: number;
  speedMult: number;
  dheelGainMult: number;
  accent: string;
}

export interface KitePatternSpec {
  id: KitePatternId;
  name: string;
  primary: string;
  secondary: string;
}

export interface RivalSpec {
  ax: number;
  color: string;
  S: number;
  aggr: number;
  hx: number;
  hy: number;
  ampx: number;
  ampy: number;
  sp: number;
  ph: number;
  spriteKey?: string;
  avatarKey?: string;
}

export interface PatangLevel {
  id: number;
  name: string;
  who: string;
  line: string;
  win: string;
  zone: number;
  speed: number;
  sky?: 'day' | 'dusk';
  rivals: RivalSpec[];
}

export interface Point2D {
  x: number;
  y: number;
}

export interface KiteEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  bankAngle: number;
  lineLength: number;
  tension: number;
  tailBend: number;
  s: number;
  maxS: number;
  cut: boolean;
  cutVx: number;
  cutVy: number;
  cutRot: number;
  cutSpin: number;
  alpha: number;
  seed: number;
  jitter: number[];
}

export type RivalTactic = 'cruise' | 'windup' | 'pulling' | 'dheel' | 'exposed';

export interface RivalState extends KiteEntity {
  index: number;
  spec: RivalSpec;
  pattern: KitePatternId;
  alive: boolean;
  tactic: RivalTactic;
  tacticTimer: number;
  contactGrace: number;
  catchable: boolean;
  caught: boolean;
  stubPoint?: Point2D;
  stubTimer?: number;
}

export interface ActiveDuel {
  rivalIndex: number;
  hitPoint: Point2D;
  advantage?: 'upper' | 'neutral';
}

export interface ThermalGust {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  spawnTimer: number;
  phase: number;
}

export interface PatangParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  rot: number;
  spin: number;
  kind: 'spark' | 'confetti' | 'string';
}

export interface PatangWordPop {
  text: string;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  scale: number;
}

export interface PatangSimulationState {
  levelIndex: number;
  level: PatangLevel;
  kitId: ManjhaKitId;
  kitePattern: KitePatternId;
  time: number;
  clock: number;
  player: KiteEntity;
  target: Point2D;
  rivals: RivalState[];
  duels: ActiveDuel[];
  gust: ThermalGust;
  dheelActive: boolean;
  slackCharge: number;
  manjhaHeat: number;
  hotManjha: boolean;
  angleAdv: 'upper' | 'neutral';
  pullRecoil: number;
  spoolSpeed: number;
  pointerGuiding: boolean;
  dashTimer: number;
  dashCooldown: number;
  windX: number;
  windTravel: number;
  spoolAngle: number;
  combo: number;
  perfectPulls: number;
  dodgedPulls: number;
  caughtKites: number;
  lastPullKind?: 'normal' | 'perfect' | 'multi' | 'counter' | 'finisher' | 'swoop' | 'miss';
  score: number;
  zoneCenter: number;
  cooldown: number;
  hitStopTimer: number;
  shakeTimer: number;
  flashTimer: number;
  flashColor: string;
  stringFlashTimer: number;
  outcome: 'none' | 'win' | 'lose';
  lockTimer: number;
  particles: PatangParticle[];
  words: PatangWordPop[];
}

export type PatangScreen = 'menu' | 'intro' | 'playing' | 'paused' | 'result';

export interface PatangStorageV1 {
  best: Record<number, number>;
  muted?: boolean;
  kitId?: ManjhaKitId;
  kitePattern?: KitePatternId;
  totalCaught?: number;
}

export interface PatangAvailableAssets {
  sprites: string[];
  sfx: string[];
}
