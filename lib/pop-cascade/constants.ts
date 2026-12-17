import type { RelicSpec } from './types';

export const BW = 360;
export const BH = 640;
export const GRAV = 1050;
export const MAX_BALL_SPEED = 1100;
export const BR = 7;
export const PR = 9;
export const WL = 8;
export const WR = 352;
export const SLOT_Y = 590;
export const FLOORY = BH - 22; // 618
export const BOARD_TOP = 96;
export const BOARD_LEFT = 4;
export const BOARD_RIGHT = 356;
export const BOARD_BOTTOM = 628;
export const SPAWN_Y = 84;
export const AIM_MIN_X = 24;
export const AIM_MAX_X = 336;
export const TALLY_DURATION_SEC = 1.7;
export const SUBSTEP_MAX_SEC = 0.004;
export const CHAIN_CAP = 90;
export const POP_MIN_LIT = 3;

export const ROUNDS = 8;
export const QUOTA: readonly number[] = [
  0,
  1000,
  2600,
  7000,
  19000,
  52000,
  140000,
  380000,
  1000000,
];

export const RMAX = 3;
export const BASE_SLOT_WIDTHS: readonly number[] = [46, 52, 58, 32, 58, 52, 46];
export const BASE_SLOT_MULTS: readonly number[] = [1, 2, 3, 10, 3, 2, 1];

export const RELICS: readonly RelicSpec[] = [
  {
    id: 'twin',
    n: 'Twin Drop',
    c: '#59a8ff',
    g: '2',
    d: (l) => `A second ball splits off at the first peg${l > 1 ? ` (${l} extra)` : ''}`,
  },
  {
    id: 'wide',
    n: 'Wide Pop',
    c: '#ff7bd5',
    g: '◎',
    d: (l) => `Pop radius +${35 * l}% total (${l > 1 ? `+35% more` : '+35%'} per level)`,
  },
  {
    id: 'dbl',
    n: 'Double Pop',
    c: '#ffd23f',
    g: '!!',
    d: (l) => `+${l} pop${l > 1 ? 's' : ''} per ball`,
  },
  {
    id: 'orange',
    n: 'Orange Crush',
    c: '#ff9a3c',
    g: '+',
    d: (l) => `Orange pegs +${15 * l} chips, +${2 * l} more orange pegs`,
  },
  {
    id: 'purple',
    n: 'Purple Rain',
    c: '#c06bff',
    g: '×',
    d: (l) => `Purple pegs +${l} extra mult, +${l} purple peg${l > 1 ? 's' : ''}`,
  },
  {
    id: 'bomb',
    n: 'Bomb Squad',
    c: '#ff5a5a',
    g: '✸',
    d: (l) => `+${2 * l} bomb pegs each drop`,
  },
  {
    id: 'chain',
    n: 'Chain Link',
    c: '#4cf0a0',
    g: '∞',
    d: (l) => `Each chain blast adds +${(0.1 * l).toFixed(1)} more mult`,
  },
  {
    id: 'jack',
    n: 'Jackpot Lane',
    c: '#fff3a0',
    g: '$',
    d: (l) => `Center slot wider and +${5 * l} multiplier (×${10 + 5 * l})`,
  },
  {
    id: 'magnet',
    n: 'Magnet',
    c: '#9db4ff',
    g: 'U',
    d: (l) => `Ball is pulled toward orange and purple pegs (tier ${l})`,
  },
  {
    id: 'extra',
    n: 'Extra Ball',
    c: '#ffffff',
    g: '●',
    d: (l) => `+${l} ball${l > 1 ? 's' : ''} every round`,
  },
  {
    id: 'lucky',
    n: 'Lucky Clover',
    c: '#4cf0a0',
    g: '♣',
    d: (l) => `+${2 * l} green pegs (each gives a free ball)`,
  },
];

export const PC_PALETTE = {
  bg: '#120a24',
  bgTop: '#2a0f55',
  bgBot: '#0e0620',
  card: '#24103f',
  card2: '#33185a',
  line: '#5a35a0',
  ink: '#fff6ff',
  muted: '#b9a2e0',
  pink: '#ff5fc8',
  cyan: '#38e8ff',
  yellow: '#ffd23f',
  lime: '#4cf0a0',
  orange: '#ff9a3c',
  purple: '#c06bff',
  blue: '#59a8ff',
  bombRing: '#ff4b5c',
  bombBody: '#3a2f5c',
  outline: '#0d0620',
} as const;
