// Type definitions for Patang (TAPPYARD)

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

export interface RivalState extends KiteEntity {
  index: number;
  spec: RivalSpec;
  alive: boolean;
}

export interface ActiveDuel {
  rivalIndex: number;
  hitPoint: Point2D;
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
  time: number;
  clock: number;
  player: KiteEntity;
  target: Point2D;
  rivals: RivalState[];
  duels: ActiveDuel[];
  gust: ThermalGust;
  combo: number;
  perfectPulls: number;
  lastPullKind?: 'normal' | 'perfect' | 'multi' | 'miss';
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
}

export interface PatangAvailableAssets {
  sprites: string[];
  sfx: string[];
}
