// Hand-authored Patang levels.
// [HUMAN] Replace placeholder rival voices, names, and locations before launch (see docs/HUMAN_TODO.md & docs/LEVEL_GUIDE.md).
// Supports up to 20 handcrafted levels cleanly via data entries below.

import { PATANG_CONFIG } from './config';
import type { PatangLevel } from './types';

export const LEVELS: PatangLevel[] = [
  {
    id: 1,
    name: 'Kaka, Pol No. 7',
    who: 'Pol No. 7, old city',
    // [HUMAN] Replace placeholder line in your own voice
    line: 'Come closer, beta. I have been cutting kites since before your father had a moustache.',
    // [HUMAN] Replace placeholder win line in your own voice
    win: 'Kaka laughs and offers you chai. "Not bad. Not bad at all."',
    zone: 0.36,
    speed: 2.1,
    rivals: [
      {
        ax: 300,
        color: '#e4572e',
        S: 80,
        aggr: 0.8,
        hx: 235,
        hy: 150,
        ampx: 48,
        ampy: 34,
        sp: 0.7,
        ph: 0,
      },
    ],
  },
  {
    id: 2,
    name: "Dadi's Challenge",
    who: 'Terrace, third floor',
    // [HUMAN] Replace placeholder line in your own voice
    line: 'I am not moving. You come to me. And bring a stronger string, I can hear that one squeaking.',
    // [HUMAN] Replace placeholder win line in your own voice
    win: 'Dadi adjusts her glasses. "Again tomorrow. Eat something first."',
    zone: 0.28,
    speed: 2.6,
    rivals: [
      {
        ax: 290,
        color: '#7b3f8c',
        S: 135,
        aggr: 1.0,
        hx: 240,
        hy: 120,
        ampx: 26,
        ampy: 16,
        sp: 0.5,
        ph: 1,
      },
    ],
  },
  {
    id: 3,
    name: 'Pinku and Gang',
    who: 'The roof across the lane',
    // [HUMAN] Replace placeholder line in your own voice
    line: 'Three of us, one of you. Do not cry when your kite lands on our roof.',
    // [HUMAN] Replace placeholder win line in your own voice
    win: 'The gang goes quiet. Pinku mutters "Lucky wind."',
    zone: 0.3,
    speed: 3.0,
    rivals: [
      {
        ax: 215,
        color: '#f2a900',
        S: 70,
        aggr: 1.0,
        hx: 170,
        hy: 170,
        ampx: 55,
        ampy: 40,
        sp: 1.0,
        ph: 0,
      },
      {
        ax: 270,
        color: '#3a9d5d',
        S: 70,
        aggr: 1.0,
        hx: 240,
        hy: 110,
        ampx: 50,
        ampy: 34,
        sp: 1.2,
        ph: 2,
      },
      {
        ax: 325,
        color: '#4fb4ee',
        S: 70,
        aggr: 1.0,
        hx: 290,
        hy: 200,
        ampx: 40,
        ampy: 44,
        sp: 0.9,
        ph: 4,
      },
    ],
  },
];

export const PATANG_LEVELS = LEVELS.slice(0, PATANG_CONFIG.MAX_LEVELS);

export function getPatangLevel(levelId: number): PatangLevel {
  return PATANG_LEVELS.find((l) => l.id === levelId) ?? PATANG_LEVELS[0];
}
