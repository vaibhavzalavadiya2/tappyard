export type SphereArchetype = 'cruiser' | 'monolith' | 'seeker';

export type HazardState = 'spawning' | 'alive' | 'shattering';

export type GapTier = 'normal' | 'close' | 'perfect';

export type GameMode = 'start' | 'playing' | 'paused' | 'gameover';

export interface ArenaBounds {
  halfW: number;
  halfH: number;
  portrait: boolean;
}

export interface HazardSphere {
  id: number;
  archetype: SphereArchetype;
  state: HazardState;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hitRadius: number;
  spawnTimer: number;
  shatterTimer: number;
  chainDepthPending: number;
  chainDirX: number;
  chainDirY: number;
  rotAxisX: number;
  rotAxisY: number;
  rotAngle: number;
  seed: number;
  pulse: number;
}

export interface CandidateGap {
  key: string;
  idA: number;
  idB: number;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  midX: number;
  midY: number;
  surfaceGap: number;
  safeGap: number;
  tension01: number; // 1 = tightest perfect seam, 0 = outer edge
  tier: GapTier;
}

export interface ChainShard {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
  depth: number;
  sourceId: number;
  yaw: number;
  pitch: number;
  roll: number;
  vSpin: number;
}

export interface GlassFragment {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  scale: number;
  hot: number;
  life: number;
  maxLife: number;
}

export interface ShockRing {
  active: boolean;
  x: number;
  y: number;
  r0: number;
  r1: number;
  life: number;
  maxLife: number;
  tone: 'cyan' | 'lime' | 'orange';
}

export interface PopLabel {
  active: boolean;
  x: number;
  y: number;
  text: string;
  tone: 'cyan' | 'lime' | 'orange' | 'gold';
  life: number;
  maxLife: number;
  scale: number;
}

export interface TrailPoint {
  x: number;
  y: number;
}

export interface ControlInput {
  moveX: number;
  moveY: number;
}

export interface GameSettings {
  sound: boolean;
  shake: 'full' | 'reduced' | 'off';
  reducedMotion: boolean;
  joystickHint: boolean;
}

export type GameEventType =
  | 'snap_normal'
  | 'snap_close'
  | 'snap_perfect'
  | 'snap_double'
  | 'chain_hit'
  | 'player_hit'
  | 'new_best';

export interface GameEvent {
  type: GameEventType;
  combo: number;
  chainDepth?: number;
  points?: number;
}

export interface HudSnapshot {
  mode: GameMode;
  score: number;
  bestScore: number;
  combo: number;
  comboTimer: number;
  comboMaxTimer: number;
  peakCombo: number;
  maxChain: number;
  totalSnaps: number;
  lifetimeSnaps: number;
  totalChains: number;
  elapsed: number;
  isNewBest: boolean;
  activeHazards: number;
}
