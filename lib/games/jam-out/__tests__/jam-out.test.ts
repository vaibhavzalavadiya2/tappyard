// Jam Out Unit Test Specification (Vitest-compatible structure matching scripts/test-jamout.mjs)
import { describe, expect, it } from 'vitest';
import { JAM_OUT_CONFIG } from '../config';
import { buildOcc, generateBoardForMode, getDailySeedString, isFree } from '../generator';
import {
  advanceComboOnClear,
  buildDailyShareText,
  computeBoardLayout,
  computeDailyStars,
  computeNextStreak,
  computeQuickStars,
  findFirstBlockingHit,
  getRecentWeekDates,
  resetComboState,
  tickComboTimer,
} from '../logic';

describe('Jam Out generator and core mechanics', () => {
  it('solves 300 seeds each across Daily (9x12) and Quick levels 1-12 with zero overlaps or OOB cells', () => {
    let freeSum = 0;
    let totalPieces = 0;
    const modes = [
      { mode: 'daily' as const, level: 1 },
      ...Array.from({ length: 12 }, (_, i) => ({ mode: 'quick' as const, level: i + 1 })),
    ];

    for (const m of modes) {
      for (let s = 0; s < 300; s++) {
        const seed = m.mode === 'daily' ? getDailySeedString(`2026-12-${s}`) : `q-${m.level}-${s}`;
        const { pieces, C, R } = generateBoardForMode(m.mode, m.level, seed);
        const occSeen = new Set<string>();
        for (const p of pieces) {
          for (const c of p.cells) {
            expect(c.x).toBeGreaterThanOrEqual(0);
            expect(c.x).toBeLessThan(C);
            expect(c.y).toBeGreaterThanOrEqual(0);
            expect(c.y).toBeLessThan(R);
            const k = `${c.x},${c.y}`;
            expect(occSeen.has(k)).toBe(false);
            occSeen.add(k);
          }
        }
        if (m.mode === 'daily') {
          const occ0 = buildOcc(pieces, C, R);
          freeSum += pieces.filter((p) => isFree(p, occ0, C, R)).length;
          totalPieces += pieces.length;
        }
        const sim = pieces.map((p) => ({ ...p, alive: true }));
        let rem = sim.length;
        while (rem > 0) {
          const occ = buildOcc(sim, C, R);
          let cleared = 0;
          for (const p of sim) {
            if (p.alive && isFree(p, occ, C, R)) {
              p.alive = false;
              rem--;
              cleared++;
            }
          }
          expect(cleared).toBeGreaterThan(0);
        }
      }
    }

    expect((freeSum / totalPieces) * 100).toBeLessThan(45);
    expect(computeBoardLayout(9, 12)).toMatchObject({ cell: 31, ox: 41, oy: 44 });
  });

  it('produces identical deterministic boards for identical seeds', () => {
    const a = generateBoardForMode('daily', 1, 'jo-2026-12-02');
    const b = generateBoardForMode('daily', 1, 'jo-2026-12-02');
    expect(a.pieces).toEqual(b.pieces);
  });

  it('enforces combo window, bump reset, star thresholds, share formatting and streak boundaries', () => {
    let combo = advanceComboOnClear({ combo: 0, timerSec: 0 });
    expect(combo.combo).toBe(1);
    combo = tickComboTimer(combo, 0.7);
    combo = advanceComboOnClear(combo);
    expect(combo.combo).toBe(2);
    combo = tickComboTimer(combo, JAM_OUT_CONFIG.TIMING.comboWindowSec + 0.1);
    expect(combo.combo).toBe(0);
    expect(resetComboState()).toEqual({ combo: 0, timerSec: 0 });

    expect(computeDailyStars(1)).toBe(3);
    expect(computeDailyStars(4)).toBe(2);
    expect(computeDailyStars(5)).toBe(1);
    expect(computeQuickStars(1)).toBe(1);
    expect(computeQuickStars(3)).toBe(2);
    expect(computeQuickStars(6)).toBe(3);

    const share = buildDailyShareText({
      dateStr: '2026-12-02',
      stars: 2,
      totalSeconds: 72.4,
      taps: 27,
      bumps: 3,
      tapLog: [...Array(11).fill('clear'), 'bump'],
    });
    expect(share).toContain('TAPPYARD · Jam Out');
    expect(share).toContain('★★☆ 1:12.4 · 27 taps · 3 bumps');
    expect(share).toContain('🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟥');

    expect(computeNextStreak(1, '2026-12-31', '2027-01-01')).toBe(2);
    expect(computeNextStreak(2, '2027-01-01', '2027-01-01')).toBe(2);
    expect(computeNextStreak(5, '2027-01-01', '2027-01-03')).toBe(1);

    expect(getRecentWeekDates('2027-01-03')).toEqual([
      '2026-12-28',
      '2026-12-29',
      '2026-12-30',
      '2026-12-31',
      '2027-01-01',
      '2027-01-02',
      '2027-01-03',
    ]);

    const pieces = [
      { id: 0, cells: [{ x: 0, y: 1 }, { x: 1, y: 1 }], dir: 'R' as const, color: 0, alive: true, bump: 0 },
      { id: 1, cells: [{ x: 3, y: 1 }, { x: 3, y: 0 }], dir: 'U' as const, color: 1, alive: true, bump: 0 },
    ];
    const occ = buildOcc(pieces, 6, 8);
    expect(findFirstBlockingHit(pieces[0], occ, 6, 8)).toEqual({
      blockerId: 1,
      cell: { x: 3, y: 1 },
    });
    expect(findFirstBlockingHit(pieces[1], occ, 6, 8)).toBeNull();
  });
});
