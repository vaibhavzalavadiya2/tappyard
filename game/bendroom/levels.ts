// BENDROOM — 50 Curated Campaign Levels, Deterministic Daily Challenge, Progression & Share Helper

import { safeStorageGet, safeStorageSet, updateDailyStreakValue } from '../beltsort/logic';
import { getLocalDateString, hashString, mulberry32 } from '../beltsort/rng';
import { BENDROOM_CONFIG } from './config';
import type {
  BendroomLevelDef,
  BendroomSaveProgress,
  CrystalShape,
  ObstacleDef,
} from './types';

function makeTri(
  id: string,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number
): ObstacleDef {
  return {
    id,
    kind: 'triangle',
    x: (ax + bx + cx) / 3,
    y: (ay + by + cy) / 3,
    points: [
      { x: ax, y: ay },
      { x: bx, y: by },
      { x: cx, y: cy },
    ],
  };
}

function makeCornerWedge(
  id: string,
  corner: 'tl' | 'tr' | 'bl' | 'br',
  size = 64
): ObstacleDef {
  if (corner === 'tl') return makeTri(id, 4, 4, 4 + size, 4, 4, 4 + size);
  if (corner === 'tr') return makeTri(id, 356, 4, 356, 4 + size, 356 - size, 4);
  if (corner === 'bl') return makeTri(id, 4, 516, 4 + size, 516, 4, 516 - size);
  return makeTri(id, 356, 516, 356 - size, 516, 356, 516 - size);
}

const SHAPES: [CrystalShape, CrystalShape, CrystalShape] = ['diamond', 'hex', 'star'];

function crystals3(
  p1: [number, number],
  p2: [number, number],
  p3: [number, number]
) {
  return [
    { x: p1[0], y: p1[1], shape: SHAPES[0] },
    { x: p2[0], y: p2[1], shape: SHAPES[1] },
    { x: p3[0], y: p3[1], shape: SHAPES[2] },
  ];
}

export const BENDROOM_LEVELS: BendroomLevelDef[] = [
  // ================= LEVELS 1–5: LEARNING =================
  {
    id: 1,
    name: 'First Wave',
    tier: 'Learning',
    parMoves: 2,
    marbleStart: { x: 180, y: 405 },
    crystals: crystals3([180, 325], [180, 248], [180, 170]),
    portal: { x: 180, y: 86 },
    obstacles: [],
    hint: 'Pull a wall outward, then release to send an energy wave.',
  },
  {
    id: 2,
    name: 'Side Swell',
    tier: 'Learning',
    parMoves: 3,
    marbleStart: { x: 76, y: 260 },
    crystals: crystals3([145, 255], [220, 240], [278, 178]),
    portal: { x: 278, y: 92 },
    obstacles: [{ id: 'b2-1', kind: 'block', x: 132, y: 120, w: 62, h: 48 }],
    hint: 'Pull the Left wall to glide across, then guide upward.',
  },
  {
    id: 3,
    name: 'Corner Sweep',
    tier: 'Learning',
    parMoves: 3,
    marbleStart: { x: 82, y: 425 },
    crystals: crystals3([195, 425], [285, 305], [285, 175]),
    portal: { x: 215, y: 85 },
    obstacles: [{ id: 'b3-1', kind: 'block', x: 165, y: 245, w: 68, h: 86 }],
    hint: 'Push around the center block along the outer walls.',
  },
  {
    id: 4,
    name: 'Wedge Ricochet',
    tier: 'Learning',
    parMoves: 3,
    marbleStart: { x: 86, y: 405 },
    crystals: crystals3([86, 260], [105, 128], [248, 118]),
    portal: { x: 282, y: 235 },
    obstacles: [
      makeCornerWedge('t4-1', 'tl', 72),
      { id: 'b4-1', kind: 'block', x: 205, y: 275, w: 58, h: 58 },
    ],
    hint: 'Pull near a wall edge directly opposite where you want to steer.',
  },
  {
    id: 5,
    name: 'S-Curve Lane',
    tier: 'Learning',
    parMoves: 3,
    marbleStart: { x: 78, y: 432 },
    crystals: crystals3([185, 365], [180, 250], [272, 130]),
    portal: { x: 272, y: 74 },
    obstacles: [
      { id: 'b5-1', kind: 'block', x: 90, y: 285, w: 110, h: 38 },
      { id: 'b5-2', kind: 'block', x: 270, y: 210, w: 110, h: 38 },
    ],
  },

  // ================= LEVELS 6–10: BASIC SKILL =================
  {
    id: 6,
    name: 'Twin Pillars',
    tier: 'Skill',
    parMoves: 4,
    marbleStart: { x: 180, y: 440 },
    crystals: crystals3([78, 300], [180, 240], [282, 175]),
    portal: { x: 180, y: 80 },
    obstacles: [
      { id: 'b6-1', kind: 'block', x: 118, y: 345, w: 46, h: 46 },
      { id: 'b6-2', kind: 'block', x: 242, y: 155, w: 46, h: 46 },
    ],
  },
  {
    id: 7,
    name: 'Soft Pocket',
    tier: 'Skill',
    parMoves: 4,
    marbleStart: { x: 75, y: 115 },
    crystals: crystals3([195, 115], [275, 225], [175, 325]),
    portal: { x: 268, y: 432 },
    obstacles: [
      { id: 'bm7-1', kind: 'bumper', x: 180, y: 210, radius: 24 },
      { id: 'b7-1', kind: 'block', x: 115, y: 410, w: 72, h: 42 },
    ],
  },
  {
    id: 8,
    name: 'Orbital Halo',
    tier: 'Skill',
    parMoves: 4,
    marbleStart: { x: 180, y: 430 },
    crystals: crystals3([78, 260], [180, 128], [282, 260]),
    portal: { x: 180, y: 342 },
    obstacles: [{ id: 'bm8-1', kind: 'bumper', x: 180, y: 250, radius: 30 }],
  },
  {
    id: 9,
    name: 'Diamond Split',
    tier: 'Skill',
    parMoves: 4,
    marbleStart: { x: 180, y: 446 },
    crystals: crystals3([76, 260], [284, 260], [180, 145]),
    portal: { x: 180, y: 74 },
    obstacles: [
      makeTri('t9-1', 180, 210, 232, 265, 180, 320),
      makeTri('t9-2', 180, 210, 128, 265, 180, 320),
    ],
  },
  {
    id: 10,
    name: 'Zigzag Steps',
    tier: 'Skill',
    parMoves: 5,
    marbleStart: { x: 76, y: 436 },
    crystals: crystals3([274, 360], [82, 240], [274, 130]),
    portal: { x: 96, y: 74 },
    obstacles: [
      { id: 'b10-1', kind: 'block', x: 145, y: 315, w: 120, h: 28 },
      { id: 'b10-2', kind: 'block', x: 215, y: 190, w: 120, h: 28 },
    ],
  },

  // ================= LEVELS 11–20: OBSTACLE NAVIGATION =================
  {
    id: 11,
    name: 'Double Reef',
    tier: 'Obstacles',
    parMoves: 4,
    marbleStart: { x: 84, y: 100 },
    crystals: crystals3([276, 100], [180, 260], [84, 420]),
    portal: { x: 276, y: 420 },
    obstacles: [
      { id: 'b11-1', kind: 'block', x: 135, y: 185, w: 72, h: 36 },
      { id: 'b11-2', kind: 'block', x: 225, y: 335, w: 72, h: 36 },
      { id: 'bm11-1', kind: 'bumper', x: 278, y: 220, radius: 18 },
    ],
  },
  {
    id: 12,
    name: 'Neon Crucible',
    tier: 'Obstacles',
    parMoves: 5,
    marbleStart: { x: 196, y: 315 },
    crystals: crystals3([88, 126], [268, 132], [278, 350]),
    portal: { x: 180, y: 446 },
    obstacles: [
      { id: 'b12-1', kind: 'block', x: 180, y: 228, w: 54, h: 54 },
      { id: 'b12-2', kind: 'block', x: 84, y: 272, w: 46, h: 46 },
      { id: 'b12-3', kind: 'block', x: 282, y: 210, w: 46, h: 46 },
      { id: 'sp12-1', kind: 'spike', x: 96, y: 378, radius: 18 },
    ],
  },
  {
    id: 13,
    name: 'Pinball Crown',
    tier: 'Obstacles',
    parMoves: 5,
    marbleStart: { x: 180, y: 448 },
    crystals: crystals3([84, 305], [180, 170], [276, 305]),
    portal: { x: 180, y: 74 },
    obstacles: [
      { id: 'bm13-1', kind: 'bumper', x: 122, y: 235, radius: 20 },
      { id: 'bm13-2', kind: 'bumper', x: 238, y: 235, radius: 20 },
      { id: 'bm13-3', kind: 'bumper', x: 180, y: 315, radius: 20 },
      makeCornerWedge('t13-1', 'tl', 54),
      makeCornerWedge('t13-2', 'tr', 54),
    ],
  },
  {
    id: 14,
    name: 'Center Keyhole',
    tier: 'Obstacles',
    parMoves: 4,
    marbleStart: { x: 90, y: 430 },
    crystals: crystals3([260, 415], [180, 260], [95, 105]),
    portal: { x: 270, y: 105 },
    obstacles: [
      { id: 'b14-1', kind: 'block', x: 65, y: 260, w: 96, h: 36 },
      { id: 'b14-2', kind: 'block', x: 295, y: 260, w: 96, h: 36 },
    ],
  },
  {
    id: 15,
    name: 'Spike Vault',
    tier: 'Obstacles',
    parMoves: 4,
    marbleStart: { x: 80, y: 435 },
    crystals: crystals3([80, 250], [185, 115], [282, 270]),
    portal: { x: 282, y: 430 },
    obstacles: [
      { id: 'sp15-1', kind: 'spike', x: 175, y: 295, radius: 19 },
      { id: 'sp15-2', kind: 'spike', x: 195, y: 205, radius: 19 },
      { id: 'b15-1', kind: 'block', x: 185, y: 425, w: 48, h: 66 },
    ],
  },
  {
    id: 16,
    name: 'Mirror Cross',
    tier: 'Obstacles',
    parMoves: 5,
    marbleStart: { x: 180, y: 260 },
    crystals: crystals3([82, 92], [278, 92], [278, 428]),
    portal: { x: 82, y: 428 },
    obstacles: [
      makeCornerWedge('t16-1', 'tl', 46),
      makeCornerWedge('t16-2', 'tr', 46),
      makeCornerWedge('t16-3', 'br', 46),
      makeCornerWedge('t16-4', 'bl', 46),
      { id: 'b16-1', kind: 'block', x: 180, y: 168, w: 46, h: 40 },
      { id: 'b16-2', kind: 'block', x: 180, y: 352, w: 46, h: 40 },
    ],
  },
  {
    id: 17,
    name: 'Crescent Alcove',
    tier: 'Obstacles',
    parMoves: 5,
    marbleStart: { x: 75, y: 260 },
    crystals: crystals3([180, 96], [285, 260], [180, 424]),
    portal: { x: 180, y: 260 },
    obstacles: [
      { id: 'b17-1', kind: 'block', x: 122, y: 196, w: 34, h: 74 },
      { id: 'b17-2', kind: 'block', x: 238, y: 324, w: 34, h: 74 },
      { id: 'bm17-1', kind: 'bumper', x: 245, y: 165, radius: 18 },
      { id: 'sp17-1', kind: 'spike', x: 112, y: 350, radius: 17 },
    ],
  },
  {
    id: 18,
    name: 'Crossroads',
    tier: 'Obstacles',
    parMoves: 5,
    marbleStart: { x: 78, y: 100 },
    crystals: crystals3([282, 100], [282, 425], [82, 425]),
    portal: { x: 180, y: 260 },
    obstacles: [
      { id: 'b18-1', kind: 'block', x: 180, y: 112, w: 44, h: 70 },
      { id: 'b18-2', kind: 'block', x: 180, y: 408, w: 44, h: 70 },
      { id: 'sp18-1', kind: 'spike', x: 96, y: 260, radius: 18 },
      { id: 'sp18-2', kind: 'spike', x: 264, y: 260, radius: 18 },
    ],
  },
  {
    id: 19,
    name: 'Chamber Bay',
    tier: 'Obstacles',
    parMoves: 5,
    marbleStart: { x: 80, y: 440 },
    crystals: crystals3([80, 120], [280, 120], [180, 325]),
    portal: { x: 276, y: 432 },
    obstacles: [
      { id: 'b19-1', kind: 'block', x: 180, y: 215, w: 86, h: 36 },
      { id: 'b19-2', kind: 'block', x: 212, y: 410, w: 32, h: 90 },
      { id: 'bm19-1', kind: 'bumper', x: 280, y: 295, radius: 20 },
    ],
  },
  {
    id: 20,
    name: 'Prism Choke',
    tier: 'Obstacles',
    parMoves: 5,
    marbleStart: { x: 180, y: 448 },
    crystals: crystals3([82, 315], [278, 195], [180, 88]),
    portal: { x: 82, y: 92 },
    obstacles: [
      makeTri('t20-1', 110, 220, 180, 260, 110, 300),
      makeTri('t20-2', 250, 220, 180, 260, 250, 300),
      { id: 'sp20-1', kind: 'spike', x: 276, y: 375, radius: 18 },
      { id: 'b20-1', kind: 'block', x: 185, y: 158, w: 58, h: 34 },
    ],
  },

  // ================= LEVELS 21–30: ADVANCED PHYSICS =================
  {
    id: 21,
    name: 'Sliding Shield',
    tier: 'Advanced',
    parMoves: 6,
    marbleStart: { x: 180, y: 438 },
    crystals: crystals3([105, 330], [255, 200], [180, 118]),
    portal: { x: 180, y: 68 },
    obstacles: [
      {
        id: 'mv21-1',
        kind: 'moving_block',
        x: 180,
        y: 265,
        w: 112,
        h: 26,
        moveDx: 82,
        moveDy: 0,
        moveSpeed: 1.7,
      },
    ],
  },
  {
    id: 22,
    name: 'Twin Shuttles',
    tier: 'Advanced',
    parMoves: 6,
    marbleStart: { x: 180, y: 445 },
    crystals: crystals3([82, 345], [278, 255], [108, 145]),
    portal: { x: 272, y: 80 },
    obstacles: [
      {
        id: 'mv22-1',
        kind: 'moving_block',
        x: 180,
        y: 315,
        w: 96,
        h: 24,
        moveDx: 86,
        moveDy: 0,
        moveSpeed: 1.9,
        movePhase: 0,
      },
      {
        id: 'mv22-2',
        kind: 'moving_block',
        x: 180,
        y: 195,
        w: 96,
        h: 24,
        moveDx: 86,
        moveDy: 0,
        moveSpeed: 1.9,
        movePhase: Math.PI,
      },
    ],
  },
  {
    id: 23,
    name: 'Windmill Axis',
    tier: 'Advanced',
    parMoves: 4,
    marbleStart: { x: 84, y: 432 },
    crystals: crystals3([84, 108], [276, 108], [276, 432]),
    portal: { x: 180, y: 78 },
    obstacles: [
      {
        id: 'sn23-1',
        kind: 'spinner',
        x: 180,
        y: 265,
        armLength: 146,
        armThickness: 16,
        spinSpeed: 1.45,
      },
    ],
  },
  {
    id: 24,
    name: 'Spring Kick',
    tier: 'Advanced',
    parMoves: 4,
    marbleStart: { x: 76, y: 430 },
    crystals: crystals3([178, 355], [276, 175], [88, 106]),
    portal: { x: 278, y: 82 },
    obstacles: [
      { id: 'sb24-1', kind: 'spring_bumper', x: 282, y: 390, radius: 22 },
      { id: 'b24-1', kind: 'block', x: 168, y: 215, w: 64, h: 42 },
    ],
  },
  {
    id: 25,
    name: 'Orbit & Surge',
    tier: 'Advanced',
    parMoves: 5,
    marbleStart: { x: 180, y: 446 },
    crystals: crystals3([76, 260], [284, 260], [180, 125]),
    portal: { x: 180, y: 74 },
    obstacles: [
      {
        id: 'sn25-1',
        kind: 'spinner',
        x: 180,
        y: 260,
        armLength: 118,
        armThickness: 14,
        spinSpeed: -1.75,
      },
      { id: 'sb25-1', kind: 'spring_bumper', x: 86, y: 395, radius: 20 },
      { id: 'sb25-2', kind: 'spring_bumper', x: 274, y: 395, radius: 20 },
    ],
  },
  {
    id: 26,
    name: 'Piston Lift',
    tier: 'Advanced',
    parMoves: 5,
    marbleStart: { x: 84, y: 432 },
    crystals: crystals3([282, 412], [278, 130], [82, 118]),
    portal: { x: 180, y: 76 },
    obstacles: [
      {
        id: 'mv26-1',
        kind: 'moving_block',
        x: 180,
        y: 260,
        w: 32,
        h: 98,
        moveDx: 0,
        moveDy: 105,
        moveSpeed: 1.75,
      },
      { id: 'bm26-1', kind: 'bumper', x: 278, y: 260, radius: 20 },
    ],
  },
  {
    id: 27,
    name: 'Counter Gears',
    tier: 'Advanced',
    parMoves: 5,
    marbleStart: { x: 180, y: 446 },
    crystals: crystals3([78, 325], [282, 200], [180, 105]),
    portal: { x: 180, y: 66 },
    obstacles: [
      {
        id: 'sn27-1',
        kind: 'spinner',
        x: 120,
        y: 225,
        armLength: 92,
        armThickness: 13,
        spinSpeed: 1.9,
      },
      {
        id: 'sn27-2',
        kind: 'spinner',
        x: 240,
        y: 315,
        armLength: 92,
        armThickness: 13,
        spinSpeed: -1.9,
      },
    ],
  },
  {
    id: 28,
    name: 'Hyper Bank',
    tier: 'Advanced',
    parMoves: 5,
    marbleStart: { x: 76, y: 112 },
    crystals: crystals3([274, 128], [268, 355], [84, 412]),
    portal: { x: 180, y: 260 },
    obstacles: [
      makeCornerWedge('t28-1', 'tr', 58),
      { id: 'sb28-1', kind: 'spring_bumper', x: 274, y: 235, radius: 21 },
      { id: 'b28-1', kind: 'block', x: 130, y: 195, w: 46, h: 46 },
      { id: 'sp28-1', kind: 'spike', x: 180, y: 385, radius: 18 },
    ],
  },
  {
    id: 29,
    name: 'Patrol Lane',
    tier: 'Advanced',
    parMoves: 5,
    marbleStart: { x: 84, y: 442 },
    crystals: crystals3([276, 425], [84, 240], [276, 98]),
    portal: { x: 84, y: 78 },
    obstacles: [
      {
        id: 'mv29-1',
        kind: 'moving_block',
        x: 180,
        y: 315,
        w: 88,
        h: 24,
        moveDx: 80,
        moveDy: 0,
        moveSpeed: 2.0,
      },
      { id: 'sp29-1', kind: 'spike', x: 180, y: 185, radius: 19 },
      { id: 'bm29-1', kind: 'bumper', x: 280, y: 225, radius: 18 },
    ],
  },
  {
    id: 30,
    name: 'Kinetic Relay',
    tier: 'Advanced',
    parMoves: 6,
    marbleStart: { x: 180, y: 448 },
    crystals: crystals3([84, 345], [276, 200], [180, 112]),
    portal: { x: 282, y: 80 },
    obstacles: [
      {
        id: 'mv30-1',
        kind: 'moving_block',
        x: 180,
        y: 350,
        w: 88,
        h: 24,
        moveDx: 72,
        moveDy: 0,
        moveSpeed: 2.1,
      },
      {
        id: 'sn30-1',
        kind: 'spinner',
        x: 180,
        y: 195,
        armLength: 108,
        armThickness: 14,
        spinSpeed: 1.75,
      },
      { id: 'sb30-1', kind: 'spring_bumper', x: 78, y: 145, radius: 20 },
    ],
  },

  // ================= LEVELS 31–40: COMBINATION PUZZLES =================
  {
    id: 31,
    name: 'Phase Gate',
    tier: 'Combination',
    parMoves: 4,
    marbleStart: { x: 180, y: 438 },
    crystals: crystals3([88, 345], [272, 345], [180, 145]),
    portal: { x: 180, y: 74 },
    obstacles: [
      { id: 'b31-1', kind: 'block', x: 64, y: 255, w: 120, h: 24 },
      { id: 'b31-2', kind: 'block', x: 296, y: 255, w: 120, h: 24 },
      {
        id: 'gt31-1',
        kind: 'gate',
        x: 180,
        y: 255,
        w: 110,
        h: 16,
        openSec: 2.3,
        closedSec: 1.5,
      },
    ],
  },
  {
    id: 32,
    name: 'Split Airlock',
    tier: 'Combination',
    parMoves: 5,
    marbleStart: { x: 180, y: 444 },
    crystals: crystals3([78, 175], [282, 175], [180, 325]),
    portal: { x: 180, y: 76 },
    obstacles: [
      { id: 'b32-1', kind: 'block', x: 180, y: 245, w: 72, h: 32 },
      {
        id: 'gt32-1',
        kind: 'gate',
        x: 72,
        y: 245,
        w: 136,
        h: 16,
        openSec: 2.1,
        closedSec: 1.7,
        gatePhase: 0,
      },
      {
        id: 'gt32-2',
        kind: 'gate',
        x: 288,
        y: 245,
        w: 136,
        h: 16,
        openSec: 2.1,
        closedSec: 1.7,
        gatePhase: 1.9,
      },
    ],
  },
  {
    id: 33,
    name: 'Chrono Vault',
    tier: 'Combination',
    parMoves: 6,
    marbleStart: { x: 82, y: 434 },
    crystals: crystals3([280, 365], [180, 265], [278, 118]),
    portal: { x: 82, y: 88 },
    obstacles: [
      { id: 'b33-1', kind: 'block', x: 100, y: 175, w: 120, h: 24 },
      {
        id: 'gt33-1',
        kind: 'gate',
        x: 222,
        y: 175,
        w: 120,
        h: 16,
        openSec: 2.2,
        closedSec: 1.6,
      },
      {
        id: 'sn33-1',
        kind: 'spinner',
        x: 180,
        y: 330,
        armLength: 106,
        armThickness: 13,
        spinSpeed: 1.6,
      },
    ],
  },
  {
    id: 34,
    name: 'Pulse Timing',
    tier: 'Combination',
    parMoves: 5,
    marbleStart: { x: 180, y: 446 },
    crystals: crystals3([76, 300], [284, 300], [180, 125]),
    portal: { x: 180, y: 74 },
    obstacles: [
      {
        id: 'gt34-1',
        kind: 'gate',
        x: 180,
        y: 185,
        w: 140,
        h: 16,
        openSec: 2.0,
        closedSec: 1.8,
      },
      { id: 'b34-1', kind: 'block', x: 54, y: 185, w: 104, h: 24 },
      { id: 'b34-2', kind: 'block', x: 306, y: 185, w: 104, h: 24 },
      {
        id: 'mv34-1',
        kind: 'moving_block',
        x: 180,
        y: 300,
        w: 76,
        h: 26,
        moveDx: 58,
        moveDy: 0,
        moveSpeed: 2.0,
      },
    ],
  },
  {
    id: 35,
    name: 'Gravity Core',
    tier: 'Combination',
    parMoves: 4,
    marbleStart: { x: 82, y: 432 },
    crystals: crystals3([264, 355], [180, 178], [268, 108]),
    portal: { x: 84, y: 92 },
    obstacles: [
      {
        id: 'mg35-1',
        kind: 'magnet',
        x: 180,
        y: 255,
        radius: 90,
        magnetMode: 'attract',
        magnetForce: 430,
      },
      { id: 'b35-1', kind: 'block', x: 180, y: 380, w: 54, h: 36 },
    ],
  },
  {
    id: 36,
    name: 'Repulsor Core',
    tier: 'Combination',
    parMoves: 5,
    marbleStart: { x: 180, y: 446 },
    crystals: crystals3([76, 260], [284, 260], [180, 102]),
    portal: { x: 180, y: 66 },
    obstacles: [
      {
        id: 'mg36-1',
        kind: 'magnet',
        x: 180,
        y: 260,
        radius: 86,
        magnetMode: 'repel',
        magnetForce: 460,
      },
      { id: 'sp36-1', kind: 'spike', x: 180, y: 260, radius: 18 },
    ],
  },
  {
    id: 37,
    name: 'Polarity Twist',
    tier: 'Combination',
    parMoves: 6,
    marbleStart: { x: 80, y: 436 },
    crystals: crystals3([274, 380], [92, 232], [274, 118]),
    portal: { x: 180, y: 76 },
    obstacles: [
      {
        id: 'mg37-1',
        kind: 'magnet',
        x: 120,
        y: 225,
        radius: 76,
        magnetMode: 'attract',
        magnetForce: 400,
      },
      {
        id: 'mg37-2',
        kind: 'magnet',
        x: 245,
        y: 295,
        radius: 72,
        magnetMode: 'repel',
        magnetForce: 440,
      },
      { id: 'sp37-1', kind: 'spike', x: 245, y: 295, radius: 16 },
    ],
  },
  {
    id: 38,
    name: 'Spring Phase',
    tier: 'Combination',
    parMoves: 5,
    marbleStart: { x: 76, y: 432 },
    crystals: crystals3([275, 425], [180, 290], [276, 125]),
    portal: { x: 84, y: 92 },
    obstacles: [
      { id: 'sb38-1', kind: 'spring_bumper', x: 285, y: 345, radius: 22 },
      {
        id: 'gt38-1',
        kind: 'gate',
        x: 180,
        y: 195,
        w: 132,
        h: 16,
        openSec: 2.2,
        closedSec: 1.6,
      },
      { id: 'b38-1', kind: 'block', x: 56, y: 195, w: 108, h: 24 },
      { id: 'b38-2', kind: 'block', x: 304, y: 195, w: 108, h: 24 },
    ],
  },
  {
    id: 39,
    name: 'Magnet Carousel',
    tier: 'Combination',
    parMoves: 6,
    marbleStart: { x: 180, y: 446 },
    crystals: crystals3([84, 305], [276, 305], [180, 125]),
    portal: { x: 180, y: 74 },
    obstacles: [
      {
        id: 'mg39-1',
        kind: 'magnet',
        x: 180,
        y: 255,
        radius: 88,
        magnetMode: 'attract',
        magnetForce: 390,
      },
      {
        id: 'sn39-1',
        kind: 'spinner',
        x: 180,
        y: 255,
        armLength: 120,
        armThickness: 14,
        spinSpeed: 1.5,
      },
      makeCornerWedge('t39-1', 'tl', 48),
      makeCornerWedge('t39-2', 'tr', 48),
    ],
  },
  {
    id: 40,
    name: 'Lock & Vector',
    tier: 'Combination',
    parMoves: 7,
    marbleStart: { x: 80, y: 105 },
    crystals: crystals3([278, 105], [82, 422], [278, 325]),
    portal: { x: 278, y: 432 },
    obstacles: [
      {
        id: 'mv40-1',
        kind: 'moving_block',
        x: 180,
        y: 210,
        w: 98,
        h: 24,
        moveDx: 80,
        moveDy: 0,
        moveSpeed: 2.0,
      },
      {
        id: 'gt40-1',
        kind: 'gate',
        x: 276,
        y: 375,
        w: 112,
        h: 16,
        openSec: 2.0,
        closedSec: 1.6,
      },
      { id: 'b40-1', kind: 'block', x: 192, y: 445, w: 28, h: 136 },
      { id: 'sp40-1', kind: 'spike', x: 120, y: 315, radius: 18 },
    ],
  },

  // ================= LEVELS 41–50: MASTERY =================
  {
    id: 41,
    name: 'Dual Wells',
    tier: 'Mastery',
    parMoves: 5,
    marbleStart: { x: 180, y: 446 },
    crystals: crystals3([78, 315], [282, 225], [180, 128]),
    portal: { x: 180, y: 74 },
    obstacles: [
      {
        id: 'mg41-1',
        kind: 'magnet',
        x: 102,
        y: 295,
        radius: 74,
        magnetMode: 'attract',
        magnetForce: 410,
      },
      {
        id: 'mg41-2',
        kind: 'magnet',
        x: 258,
        y: 215,
        radius: 74,
        magnetMode: 'attract',
        magnetForce: 410,
      },
      { id: 'sp41-1', kind: 'spike', x: 180, y: 260, radius: 19 },
    ],
  },
  {
    id: 42,
    name: 'Ricochet Gauntlet',
    tier: 'Mastery',
    parMoves: 6,
    marbleStart: { x: 78, y: 438 },
    crystals: crystals3([282, 422], [180, 260], [84, 118]),
    portal: { x: 282, y: 82 },
    obstacles: [
      makeCornerWedge('t42-1', 'br', 56),
      makeCornerWedge('t42-2', 'tl', 56),
      { id: 'sb42-1', kind: 'spring_bumper', x: 274, y: 310, radius: 20 },
      { id: 'sp42-1', kind: 'spike', x: 104, y: 255, radius: 18 },
      { id: 'b42-1', kind: 'block', x: 190, y: 158, w: 72, h: 28 },
    ],
  },
  {
    id: 43,
    name: 'Surge Lock',
    tier: 'Mastery',
    parMoves: 6,
    marbleStart: { x: 180, y: 448 },
    crystals: crystals3([84, 345], [278, 225], [100, 120]),
    portal: { x: 275, y: 82 },
    obstacles: [
      {
        id: 'gt43-1',
        kind: 'gate',
        x: 180,
        y: 295,
        w: 120,
        h: 16,
        openSec: 2.0,
        closedSec: 1.7,
      },
      { id: 'b43-1', kind: 'block', x: 58, y: 295, w: 112, h: 24 },
      { id: 'b43-2', kind: 'block', x: 302, y: 295, w: 112, h: 24 },
      {
        id: 'sn43-1',
        kind: 'spinner',
        x: 180,
        y: 170,
        armLength: 116,
        armThickness: 14,
        spinSpeed: -1.9,
      },
    ],
  },
  {
    id: 44,
    name: 'Crosswind Vault',
    tier: 'Mastery',
    parMoves: 6,
    marbleStart: { x: 84, y: 98 },
    crystals: crystals3([282, 118], [180, 260], [84, 412]),
    portal: { x: 282, y: 422 },
    obstacles: [
      {
        id: 'mv44-1',
        kind: 'moving_block',
        x: 180,
        y: 175,
        w: 92,
        h: 22,
        moveDx: 82,
        moveDy: 0,
        moveSpeed: 2.15,
      },
      {
        id: 'mg44-1',
        kind: 'magnet',
        x: 240,
        y: 300,
        radius: 78,
        magnetMode: 'repel',
        magnetForce: 440,
      },
      { id: 'sp44-1', kind: 'spike', x: 112, y: 305, radius: 18 },
      { id: 'sb44-1', kind: 'spring_bumper', x: 180, y: 418, radius: 20 },
    ],
  },
  {
    id: 45,
    name: 'Spike Turbine',
    tier: 'Mastery',
    parMoves: 6,
    marbleStart: { x: 180, y: 448 },
    crystals: crystals3([76, 260], [284, 260], [180, 128]),
    portal: { x: 180, y: 68 },
    obstacles: [
      {
        id: 'sn45-1',
        kind: 'spinner',
        x: 180,
        y: 260,
        armLength: 130,
        armThickness: 15,
        spinSpeed: 2.0,
      },
      { id: 'sp45-1', kind: 'spike', x: 96, y: 375, radius: 17 },
      { id: 'sp45-2', kind: 'spike', x: 264, y: 375, radius: 17 },
      { id: 'sp45-3', kind: 'spike', x: 96, y: 145, radius: 17 },
      { id: 'sp45-4', kind: 'spike', x: 264, y: 145, radius: 17 },
    ],
  },
  {
    id: 46,
    name: 'Phase Labyrinth',
    tier: 'Mastery',
    parMoves: 6,
    marbleStart: { x: 82, y: 442 },
    crystals: crystals3([280, 395], [82, 232], [280, 120]),
    portal: { x: 82, y: 78 },
    obstacles: [
      { id: 'b46-1', kind: 'block', x: 116, y: 330, w: 120, h: 24 },
      {
        id: 'gt46-1',
        kind: 'gate',
        x: 245,
        y: 330,
        w: 110,
        h: 16,
        openSec: 1.9,
        closedSec: 1.7,
      },
      { id: 'b46-2', kind: 'block', x: 244, y: 188, w: 120, h: 24 },
      {
        id: 'gt46-2',
        kind: 'gate',
        x: 115,
        y: 188,
        w: 110,
        h: 16,
        openSec: 1.9,
        closedSec: 1.7,
        gatePhase: 1.8,
      },
    ],
  },
  {
    id: 47,
    name: 'Orbital Bastion',
    tier: 'Mastery',
    parMoves: 6,
    marbleStart: { x: 180, y: 446 },
    crystals: crystals3([78, 300], [282, 180], [180, 118]),
    portal: { x: 180, y: 260 },
    obstacles: [
      {
        id: 'mg47-1',
        kind: 'magnet',
        x: 180,
        y: 260,
        radius: 82,
        magnetMode: 'repel',
        magnetForce: 370,
      },
      { id: 'b47-1', kind: 'block', x: 112, y: 205, w: 30, h: 64 },
      { id: 'b47-2', kind: 'block', x: 248, y: 315, w: 30, h: 64 },
      { id: 'sb47-1', kind: 'spring_bumper', x: 282, y: 412, radius: 20 },
      { id: 'sb47-2', kind: 'spring_bumper', x: 78, y: 108, radius: 20 },
    ],
  },
  {
    id: 48,
    name: 'Temporal Reactor',
    tier: 'Mastery',
    parMoves: 6,
    marbleStart: { x: 78, y: 115 },
    crystals: crystals3([280, 120], [278, 345], [84, 422]),
    portal: { x: 280, y: 432 },
    obstacles: [
      {
        id: 'sn48-1',
        kind: 'spinner',
        x: 180,
        y: 235,
        armLength: 120,
        armThickness: 14,
        spinSpeed: 1.9,
      },
      {
        id: 'mv48-1',
        kind: 'moving_block',
        x: 180,
        y: 350,
        w: 84,
        h: 22,
        moveDx: 68,
        moveDy: 0,
        moveSpeed: 2.2,
      },
      {
        id: 'gt48-1',
        kind: 'gate',
        x: 180,
        y: 125,
        w: 96,
        h: 16,
        openSec: 2.0,
        closedSec: 1.6,
      },
      { id: 'sp48-1', kind: 'spike', x: 84, y: 295, radius: 17 },
    ],
  },
  {
    id: 49,
    name: 'Void Nexus',
    tier: 'Mastery',
    parMoves: 8,
    marbleStart: { x: 180, y: 448 },
    crystals: crystals3([78, 345], [282, 235], [84, 118]),
    portal: { x: 282, y: 80 },
    obstacles: [
      {
        id: 'mg49-1',
        kind: 'magnet',
        x: 180,
        y: 255,
        radius: 86,
        magnetMode: 'attract',
        magnetForce: 420,
      },
      { id: 'sp49-1', kind: 'spike', x: 180, y: 255, radius: 18 },
      {
        id: 'mv49-1',
        kind: 'moving_block',
        x: 180,
        y: 355,
        w: 88,
        h: 22,
        moveDx: 72,
        moveDy: 0,
        moveSpeed: 2.2,
      },
      {
        id: 'gt49-1',
        kind: 'gate',
        x: 180,
        y: 155,
        w: 118,
        h: 16,
        openSec: 2.0,
        closedSec: 1.6,
      },
      { id: 'b49-1', kind: 'block', x: 56, y: 155, w: 108, h: 22 },
      { id: 'b49-2', kind: 'block', x: 304, y: 155, w: 108, h: 22 },
    ],
  },
  {
    id: 50,
    name: "Architect's Finale",
    tier: 'Mastery',
    parMoves: 7,
    marbleStart: { x: 84, y: 440 },
    crystals: crystals3([278, 425], [84, 240], [278, 120]),
    portal: { x: 180, y: 74 },
    obstacles: [
      { id: 'sb50-1', kind: 'spring_bumper', x: 282, y: 318, radius: 21 },
      {
        id: 'sn50-1',
        kind: 'spinner',
        x: 180,
        y: 255,
        armLength: 116,
        armThickness: 14,
        spinSpeed: 2.0,
      },
      {
        id: 'mg50-1',
        kind: 'magnet',
        x: 110,
        y: 155,
        radius: 74,
        magnetMode: 'attract',
        magnetForce: 380,
      },
      {
        id: 'gt50-1',
        kind: 'gate',
        x: 180,
        y: 132,
        w: 104,
        h: 16,
        openSec: 2.1,
        closedSec: 1.5,
      },
      { id: 'sp50-1', kind: 'spike', x: 180, y: 375, radius: 18 },
      makeCornerWedge('t50-1', 'tl', 46),
      makeCornerWedge('t50-2', 'tr', 46),
    ],
  },
];

export function getLevelById(id: number): BendroomLevelDef {
  return BENDROOM_LEVELS.find((lvl) => lvl.id === id) || BENDROOM_LEVELS[0];
}

/**
 * Deterministic Daily Challenge layout selected from validated intermediate-to-mastery levels.
 * Identical date string always maps to the identical level & deterministic layout for all players.
 */
export function getDailyLevelForDate(dateStr: string = getLocalDateString()): BendroomLevelDef {
  const seed = hashString(`bendroom-daily:${dateStr}`);
  const rng = mulberry32(seed);
  // Pick from exciting mid-to-advanced curated pool (levels 11..48)
  const pool = BENDROOM_LEVELS.slice(10, 48);
  const idx = Math.floor(rng() * pool.length);
  return pool[idx] || BENDROOM_LEVELS[11];
}

export const DEFAULT_SAVE_PROGRESS: BendroomSaveProgress = {
  unlockedLevel: 1,
  levelStars: {},
  levelBestMoves: {},
  tutorialDone: false,
  dailyCompletedDates: {},
  dailyStreak: 0,
  dailyLastDate: null,
  settings: {
    soundEnabled: true,
    hapticsEnabled: true,
    reducedMotion: false,
    hintsEnabled: true,
  },
};

export function loadBendroomProgress(): BendroomSaveProgress {
  const raw = safeStorageGet(BENDROOM_CONFIG.STORAGE_KEYS.PROGRESS);
  if (!raw) {
    return {
      ...DEFAULT_SAVE_PROGRESS,
      settings: { ...DEFAULT_SAVE_PROGRESS.settings },
    };
  }

  try {
    const parsed = JSON.parse(raw) as Partial<BendroomSaveProgress>;
    return {
      unlockedLevel: Math.max(
        1,
        Math.min(
          BENDROOM_CONFIG.OBJECTIVES.totalCampaignLevels,
          Number(parsed.unlockedLevel) || 1
        )
      ),
      levelStars:
        parsed.levelStars && typeof parsed.levelStars === 'object' ? parsed.levelStars : {},
      levelBestMoves:
        parsed.levelBestMoves && typeof parsed.levelBestMoves === 'object'
          ? parsed.levelBestMoves
          : {},
      tutorialDone: Boolean(parsed.tutorialDone),
      dailyCompletedDates:
        parsed.dailyCompletedDates && typeof parsed.dailyCompletedDates === 'object'
          ? parsed.dailyCompletedDates
          : {},
      dailyStreak: Math.max(0, Number(parsed.dailyStreak) || 0),
      dailyLastDate: typeof parsed.dailyLastDate === 'string' ? parsed.dailyLastDate : null,
      settings: {
        soundEnabled: parsed.settings?.soundEnabled ?? true,
        hapticsEnabled: parsed.settings?.hapticsEnabled ?? true,
        reducedMotion: parsed.settings?.reducedMotion ?? false,
        hintsEnabled: parsed.settings?.hintsEnabled ?? true,
      },
    };
  } catch {
    return {
      ...DEFAULT_SAVE_PROGRESS,
      settings: { ...DEFAULT_SAVE_PROGRESS.settings },
    };
  }
}

export function saveBendroomProgress(progress: BendroomSaveProgress): void {
  try {
    safeStorageSet(BENDROOM_CONFIG.STORAGE_KEYS.PROGRESS, JSON.stringify(progress));
  } catch {
    // ignore storage limits gracefully
  }
}

export function getTotalStars(progress: BendroomSaveProgress): number {
  return Object.values(progress.levelStars).reduce(
    (sum, s) => sum + (Number.isFinite(s) ? Math.min(3, Math.max(0, s)) : 0),
    0
  );
}

export function computeBendroomDiamonds(
  stars: 1 | 2 | 3,
  isFirstClear: boolean,
  isDailyFirstToday: boolean
): number {
  let reward = 0;
  if (isFirstClear) {
    reward =
      stars === 3
        ? BENDROOM_CONFIG.DIAMONDS.firstClear3Star
        : stars === 2
        ? BENDROOM_CONFIG.DIAMONDS.firstClear2Star
        : BENDROOM_CONFIG.DIAMONDS.firstClear1Star;
  } else if (stars === 3) {
    reward = BENDROOM_CONFIG.DIAMONDS.replay3StarBonus;
  }

  if (isDailyFirstToday) {
    reward += BENDROOM_CONFIG.DIAMONDS.dailyFirstClear;
  }

  return reward;
}

export function buildBendroomDailyShareText(params: {
  dateStr: string;
  levelName: string;
  moves: number;
  parMoves: number;
  stars: 1 | 2 | 3;
  streak: number;
}): string {
  const starStr = '⭐'.repeat(params.stars) + '☆'.repeat(3 - params.stars);
  return [
    `BENDROOM Daily • ${params.dateStr}`,
    `${params.levelName}`,
    `${starStr} | ${params.moves} moves (Par ${params.parMoves})`,
    `🔥 Streak: ${params.streak}d`,
    `https://tappyard.com/games/bendroom`,
  ].join('\n');
}

export { getLocalDateString, updateDailyStreakValue };
