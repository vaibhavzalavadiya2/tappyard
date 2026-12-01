// BENDROOM — Centralized Type Definitions

export type BendroomMode = 'campaign' | 'daily' | 'practice';

export type PlayScreen =
  | 'home'
  | 'playing'
  | 'paused'
  | 'complete'
  | 'levels'
  | 'tutorial'
  | 'settings';

export type ObstacleKind =
  | 'block'
  | 'triangle'
  | 'bumper'
  | 'spring_bumper'
  | 'moving_block'
  | 'spinner'
  | 'gate'
  | 'magnet'
  | 'spike';

export type CrystalShape = 'diamond' | 'hex' | 'star';

export interface WallSidePoint {
  restX: number;
  restY: number;
  nx: number;
  ny: number;
  x: number;
  y: number;
  u: number; // Outward normal displacement in logical px
  v: number; // Outward normal velocity
  arcPos: number;
  anchorWeight: number; // ~0.1 near corners, 1 along wall spans
  side: 'top' | 'right' | 'bottom' | 'left' | 'corner';
}

export interface EnergyPulse {
  id: number;
  originX: number;
  originY: number;
  dirX: number;
  dirY: number;
  radius: number;
  maxRadius: number;
  speed: number;
  strength: number;
  stretchRatio: number;
  hitMarble: boolean;
  alpha: number;
}

export interface MarbleState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  mass: number;
  squashX: number;
  squashY: number;
  squashAngle: number;
  trail: { x: number; y: number }[];
  spikeCooldownSec: number;
}

export interface CrystalEntity {
  id: number;
  x: number;
  y: number;
  shape: CrystalShape;
  collected: boolean;
  collectAnim: number; // 0 -> 1 shrinking into marble
  phase: number;
}

export interface ObstacleDef {
  id: string;
  kind: ObstacleKind;
  x: number;
  y: number;
  // Rect dimensions (block, moving_block, gate)
  w?: number;
  h?: number;
  radius?: number;
  // Triangle vertices relative to center or absolute orientation 0..3
  points?: [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }];
  // Moving block params
  moveDx?: number;
  moveDy?: number;
  moveSpeed?: number;
  movePhase?: number;
  // Spinner arm params
  armLength?: number;
  armThickness?: number;
  spinSpeed?: number;
  initialAngle?: number;
  // Timed gate params
  openSec?: number;
  closedSec?: number;
  gatePhase?: number;
  // Magnet zone params
  magnetMode?: 'attract' | 'repel';
  magnetForce?: number;
}

export interface PortalDef {
  x: number;
  y: number;
  radius: number;
}

export type DifficultyTier = 'Learning' | 'Skill' | 'Obstacles' | 'Advanced' | 'Combination' | 'Mastery';

export interface BendroomLevelDef {
  id: number;
  name: string;
  tier: DifficultyTier;
  parMoves: number;
  marbleStart: { x: number; y: number };
  crystals: { x: number; y: number; shape?: CrystalShape }[];
  portal: { x: number; y: number };
  obstacles: ObstacleDef[];
  hint?: string;
}

export interface DragState {
  active: boolean;
  pointerId: number | null;
  anchorNodeIdx: number;
  anchorArcPos: number;
  startX: number;
  startY: number;
  pullPx: number;
  originX: number;
  originY: number;
  inwardX: number;
  inwardY: number;
}

export interface ParticleFx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingTagFx {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface BendroomSettings {
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  reducedMotion: boolean;
  hintsEnabled: boolean;
}

export interface BendroomSaveProgress {
  unlockedLevel: number; // 1..50
  levelStars: Record<number, number>; // levelId -> 1..3
  levelBestMoves: Record<number, number>; // levelId -> best moves
  tutorialDone: boolean;
  dailyCompletedDates: Record<string, { moves: number; stars: number; levelId: number }>;
  dailyStreak: number;
  dailyLastDate: string | null;
  settings: BendroomSettings;
}

export interface PhysicsWorldState {
  mode: BendroomMode;
  level: BendroomLevelDef;
  nodes: WallSidePoint[];
  perimeterLength: number;
  marble: MarbleState;
  crystals: CrystalEntity[];
  portal: { x: number; y: number; radius: number; unlocked: boolean; unlockAnim: number };
  pulses: EnergyPulse[];
  particles: ParticleFx[];
  floatingTags: FloatingTagFx[];
  drag: DragState;
  moves: number;
  crystalsCollected: number;
  timeSec: number;
  completed: boolean;
  nextPulseId: number;
  spikePenaltyFlash: number;
  portalEnterAnim: number;
  hoverNodeIdx: number | null;
}

export interface SimulationStepEvents {
  crystalsGained: number;
  portalJustUnlocked: boolean;
  levelCompleted: boolean;
  marbleBouncedWall: boolean;
  marbleBouncedObstacle: ObstacleKind | null;
  pulseHitMarble: boolean;
  spikeHit: boolean;
}
