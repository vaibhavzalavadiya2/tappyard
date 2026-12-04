// TENSION — Shared TypeScript Interfaces & State Types

export type TensionScreen = 'start' | 'tutorial' | 'playing' | 'paused' | 'results';

export type BallVariant = 'normal' | 'heavy' | 'light' | 'bouncy';

export type BallPhase = 'falling' | 'caught' | 'flying';

export interface TensionBall {
  id: number;
  variant: BallVariant;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  phase: BallPhase;
  wallBounces: number;
  wasLaunched: boolean;
  reachedLowDanger: boolean;
  catchAwardedOnSpawn: boolean;
  recoveryAwardedThisFlight: boolean;
  squashTimer: number; // >0 triggers catch/bounce squash-stretch
  trail: { x: number; y: number }[];
}

export interface TensionTarget {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  r: number;
  vx: number;
  vy: number;
  movePhase: number;
  moveAmpX: number;
  moveAmpY: number;
  moveFreq: number;
  pulseTimer: number;
}

export interface RibbonState {
  x: number; // center X
  y: number; // resting Y (485)
  width: number; // 116
  pullX: number; // -100..100
  pullY: number; // 0..125
  recoilY: number; // spring oscillation offset
  recoilVy: number;
  ripplePhase: number;
  rippleAmp: number;
}

export interface TensionParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  ring?: boolean;
}

export interface TensionFloatingCallout {
  text: string;
  subtext?: string;
  x: number;
  y: number;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface TensionStorageV1 {
  bestScore: number;
  bestAccuracy: number;
  bestCombo: number;
  totalGames: number;
  tutorialDone: boolean;
  muted: boolean;
}

export interface RoundStats {
  score: number;
  bestScore: number;
  isNewBest: boolean;
  shotsFired: number;
  hits: number;
  perfectHits: number;
  wallBounceHits: number;
  recoveries: number;
  bestCombo: number;
  accuracyPct: number;
  endReason: 'time' | 'lives';
  diamondsEarned: number;
}

export interface BallPhysicsSpec {
  variant: BallVariant;
  label: string;
  color: string;
  accentColor: string;
  radius: number;
  gravityScale: number;
  launchScale: number;
  wallRestitution: number;
  ceilingRestitution: number;
  ribbonSagScale: number;
}
