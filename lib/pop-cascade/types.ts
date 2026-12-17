// Pure type definitions for Pop Cascade simulation, rendering, audio, and persistence

export type PegType = 'blue' | 'orange' | 'purple' | 'green' | 'bomb';

export type RelicId =
  | 'twin'
  | 'wide'
  | 'dbl'
  | 'orange'
  | 'purple'
  | 'bomb'
  | 'chain'
  | 'jack'
  | 'magnet'
  | 'extra'
  | 'lucky';

export type RunPhase = 'aim' | 'fly' | 'tally' | 'clear' | 'dead' | 'won';

export interface RelicSpec {
  id: RelicId;
  n: string;
  c: string;
  g: string;
  d: (level: number) => string;
}

export interface SlotDef {
  x0: number;
  x1: number;
  m: number;
}

export interface Peg {
  x: number;
  y: number;
  type: PegType;
  lit: boolean;
  alive: boolean;
  wob: number;
  q: boolean;
  hitCool?: number;
}

export interface Bumper {
  x: number;
  y: number;
  r: number;
  cool?: number;
}

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alive: boolean;
  still: number;
  stuck?: number;
  trail: [number, number][];
}

export interface ChainQueueItem {
  p: Peg;
  t: number;
}

export interface DropState {
  chips: number;
  mult: number;
  hits: number;
  lit: number;
  pops: number;
  popsMax: number;
  slotSum: number;
  landed: number;
  cq: ChainQueueItem[];
  cqT: number;
  chainN: number;
  splitsLeft: number;
  slotsCache: SlotDef[];
}

export interface TallyState {
  chips: number;
  mult: number;
  slot: number;
  score: number;
  lit: number;
  chain: number;
  pops: number;
}

export interface RunStats {
  drops: number;
  pops: number;
  bestDrop: number;
  maxChain: number;
  rounds: number;
}

export type SimEvent =
  | { k: 'round'; round: number; quota: number }
  | { k: 'drop'; x: number }
  | { k: 'hit'; x: number; y: number; type: PegType; first: boolean; hits: number }
  | { k: 'bumper'; x: number; y: number; hits: number }
  | { k: 'split'; x: number; y: number }
  | { k: 'free'; x: number; y: number }
  | { k: 'pop'; x: number; y: number; R: number; n: number }
  | { k: 'boom'; x: number; y: number; n: number; type: PegType }
  | { k: 'land'; x: number; m: number; idx: number }
  | {
      k: 'tally';
      score: number;
      chips: number;
      mult: number;
      slot: number;
      quota: number;
      total: number;
    }
  | { k: 'clear'; round: number; left: number }
  | { k: 'dead' }
  | { k: 'won' };

export interface RunState {
  seed: number;
  rand: () => number;
  t: number;
  round: number;
  relics: Partial<Record<RelicId, number>>;
  gold: number;
  total: number;
  quota: number;
  balls: number;
  state: RunPhase;
  ev: SimEvent[];
  bl: Ball[];
  pegs: Peg[];
  bump: Bumper[];
  drop: DropState | null;
  tally: TallyState | null;
  tallyT: number;
  offer: RelicId[];
  stats: RunStats;
  aimX: number;
}

export interface PopCascadeSaveV1 {
  bestRound: number;
  bestDrop: number;
  runs: number;
  wins: number;
  sound: boolean;
}
