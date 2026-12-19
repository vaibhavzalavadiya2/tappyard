export type RideMode = 'arcade' | 'daily';

export interface ResultRow {
  score: number;
  day: string;
  bestChain: number;
  accuracy: number;
}
export interface Board {
  arcade: ResultRow[];
  daily: ResultRow[];
}

export function readBoard(source?: Partial<Board>): Board {
  const clean = (rows?: ResultRow[]) => Array.isArray(rows) ? rows.filter(row =>
    row && typeof row.day === 'string' && Number.isSafeInteger(row.score) && row.score >= 0 &&
    Number.isSafeInteger(row.bestChain) && Number.isSafeInteger(row.accuracy)
  ).slice(0, 10) : [];
  return { arcade: clean(source?.arcade), daily: clean(source?.daily) };
}

export function recordRide(board: Board, mode: RideMode, row: ResultRow): Board {
  const previous = mode === 'daily' ? board.daily.filter(r => r.day === row.day) : board.arcade;
  const next = [row, ...previous].sort((a,b) => b.score - a.score || b.accuracy - a.accuracy);
  return { ...board, [mode]: next.slice(0, 10) };
}

export function dailySeed(day: string): number {
  return Number(day.replaceAll('-', ''));
}

export interface Rival {
  name: string;
  target: number;
  seed?: number;
  mode: RideMode;
  day?: string;
}

export function readRival(search: string): Rival | undefined {
  const params = new URLSearchParams(search);
  const score = Number(params.get('score'));
  if (params.get('challenge') !== '1' || !Number.isSafeInteger(score) || score <= 0) return;
  const seed = params.get('course');
  const day = params.get('daily');
  const mode = day && /^\d{4}-\d{2}-\d{2}$/.test(day) && String(dailySeed(day)) === seed ? 'daily' : 'arcade';
  return {
    name: (params.get('by') || 'Rival').trim().slice(0, 16) || 'Rival',
    target: score, mode,
    seed: seed && /^\d{1,10}$/.test(seed) && Number(seed) <= 0xffffffff ? Number(seed) : undefined,
    day: mode === 'daily' && day ? day : undefined,
  };
}

export function courseLink(base: string, seed: number, day?: string): string {
  const link = new URL(base);
  link.searchParams.set('course', String(seed));
  if (day) link.searchParams.set('daily', day);
  return link.href;
}
