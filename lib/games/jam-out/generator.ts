// Jam Out — Pure Solvable-By-Construction Level Generator
// Pure deterministic TypeScript (zero DOM, zero Math.random).

import type { GridCell, JamOutDir, JamOutMode, JamOutPiece } from './types';

export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function mulberry(a: number): () => number {
  let state = a;
  return function nextRand(): number {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const DX: Record<JamOutDir, number> = { L: -1, R: 1, U: 0, D: 0 };
export const DY: Record<JamOutDir, number> = { L: 0, R: 0, U: -1, D: 1 };

export function exitCells(
  p: Pick<JamOutPiece, 'cells' | 'dir'>,
  C: number,
  R: number
): GridCell[] {
  const out: GridCell[] = [];
  const h = p.cells[p.cells.length - 1];
  let x = h.x + DX[p.dir];
  let y = h.y + DY[p.dir];
  while (x >= 0 && x < C && y >= 0 && y < R) {
    out.push({ x, y });
    x += DX[p.dir];
    y += DY[p.dir];
  }
  return out;
}

export function buildOcc(pieces: JamOutPiece[], C: number, R: number): number[] {
  const occ: number[] = [];
  for (let i = 0; i < C * R; i++) occ.push(-1);
  for (let i = 0; i < pieces.length; i++) {
    if (!pieces[i].alive) continue;
    for (let j = 0; j < pieces[i].cells.length; j++) {
      occ[pieces[i].cells[j].y * C + pieces[i].cells[j].x] = pieces[i].id;
    }
  }
  return occ;
}

export function isFree(p: JamOutPiece, occ: number[], C: number, R: number): boolean {
  const ex = exitCells(p, C, R);
  for (let i = 0; i < ex.length; i++) {
    if (occ[ex[i].y * C + ex[i].x] !== -1) return false;
  }
  return true;
}

export function levelParams(
  mode: JamOutMode | 'idle',
  level: number
): { C: number; R: number; ratio: number } {
  if (mode === 'daily' || mode === 'idle') return { C: 9, R: 12, ratio: 0.75 };
  const s = Math.floor((level - 1) / 2);
  return {
    C: 6 + Math.min(3, s),
    R: 8 + Math.min(4, s),
    ratio: 0.55 + Math.min(0.2, 0.02 * (level - 1)),
  };
}

/* Solvable by construction: pieces are placed in reverse removal order, and a new piece's exit path must be free of every piece placed before it. */
export function genLevel(
  rng: () => number,
  C: number,
  R: number,
  target: number
): JamOutPiece[] {
  const occ: number[] = [];
  const pieces: JamOutPiece[] = [];
  let tries = 0;
  for (let i = 0; i < C * R; i++) occ.push(-1);

  function cand(): { cells: GridCell[]; dir: JamOutDir } {
    const horiz = rng() < 0.5;
    const lr = rng();
    let len = lr < 0.4 ? 2 : lr < 0.8 ? 3 : 4;
    const fwd = rng() < 0.5;
    const cells: GridCell[] = [];
    if (horiz) {
      if (len > C) len = C;
      const x0 = Math.floor(rng() * (C - len + 1));
      const y0 = Math.floor(rng() * R);
      for (let k = 0; k < len; k++) {
        cells.push({ x: fwd ? x0 + k : x0 + len - 1 - k, y: y0 });
      }
      return { cells, dir: fwd ? 'R' : 'L' };
    }
    if (len > R) len = R;
    const x0 = Math.floor(rng() * C);
    const y0 = Math.floor(rng() * (R - len + 1));
    for (let k = 0; k < len; k++) {
      cells.push({ x: x0, y: fwd ? y0 + k : y0 + len - 1 - k });
    }
    return { cells, dir: fwd ? 'D' : 'U' };
  }

  function valid(c: { cells: GridCell[]; dir: JamOutDir }): boolean {
    for (let k = 0; k < c.cells.length; k++) {
      if (occ[c.cells[k].y * C + c.cells[k].x] !== -1) return false;
    }
    const ex = exitCells(c, C, R);
    for (let k = 0; k < ex.length; k++) {
      if (occ[ex[k].y * C + ex[k].x] !== -1) return false;
    }
    return true;
  }

  function blockScore(c: { cells: GridCell[]; dir: JamOutDir }): number {
    let n = 0;
    for (let a = 0; a < pieces.length; a++) {
      const ex = exitCells(pieces[a], C, R);
      let hit = false;
      for (let b = 0; b < ex.length && !hit; b++) {
        for (let k = 0; k < c.cells.length; k++) {
          if (ex[b].x === c.cells[k].x && ex[b].y === c.cells[k].y) {
            hit = true;
            break;
          }
        }
      }
      if (hit) n++;
    }
    return n;
  }

  while (pieces.length < target && tries < 5000) {
    tries++;
    let best: { cells: GridCell[]; dir: JamOutDir } | null = null;
    let bs = -1;
    for (let t = 0; t < 24; t++) {
      const c = cand();
      if (!valid(c)) continue;
      const sc = blockScore(c) + exitCells(c, C, R).length + rng() * 0.6;
      if (sc > bs) {
        bs = sc;
        best = c;
      }
    }
    if (!best) continue;
    const p: JamOutPiece = {
      id: pieces.length,
      cells: best.cells,
      dir: best.dir,
      color: Math.floor(rng() * 5),
      alive: true,
      bump: 0,
    };
    pieces.push(p);
    for (let i = 0; i < p.cells.length; i++) {
      occ[p.cells[i].y * C + p.cells[i].x] = p.id;
    }
  }
  return pieces;
}

export function getTargetPiecesCount(C: number, R: number, ratio: number): number {
  return Math.round((C * R * ratio) / 3);
}

export function generateBoardForMode(
  mode: JamOutMode | 'idle',
  level: number,
  seedInput: string
): { pieces: JamOutPiece[]; C: number; R: number; ratio: number } {
  const { C, R, ratio } = levelParams(mode, level);
  const seed = hashStr(seedInput);
  const rng = mulberry(seed);
  const target = getTargetPiecesCount(C, R, ratio);
  const pieces = genLevel(rng, C, R, target);
  return { pieces, C, R, ratio };
}

export function getDailySeedString(dateStr: string): string {
  return `jo-${dateStr}`;
}
