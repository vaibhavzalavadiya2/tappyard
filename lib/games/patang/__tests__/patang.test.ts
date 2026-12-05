// Vitest-compatible unit test specification for Patang (mirrors scripts/test-patang.mjs)
import { describe, expect, it } from 'vitest';
import { PATANG_CONFIG } from '../config';
import { LEVELS } from '../levels';
import {
  createInitialSimulation,
  inZone,
  isUttarayanSpecialActive,
  markerAt,
  segHit,
  starsFor,
  stepPatangSimulation,
  triggerKheench,
} from '../logic';

describe('Patang geometry, timing, levels, and duel simulation', () => {
  it('detects crossing, parallel, missed, and endpoint segments accurately via segHit', () => {
    const cross = segHit(0, 0, 10, 10, 0, 10, 10, 0);
    expect(cross).toEqual({ x: 5, y: 5 });

    expect(segHit(0, 0, 10, 0, 0, 5, 10, 5)).toBeNull(); // parallel
    expect(segHit(0, 0, 4, 4, 5, 10, 10, 5)).toBeNull(); // disjoint miss
    expect(segHit(0, 0, 10, 10, 10, 10, 20, 0)).toEqual({ x: 10, y: 10 }); // endpoint touch
  });

  it('keeps markerAt in [0, 1], enforces inZone boundary, and evaluates starsFor thresholds', () => {
    for (let t = 0; t <= 20; t += 0.13) {
      const m = markerAt(t, 2.6);
      expect(m).toBeGreaterThanOrEqual(0);
      expect(m).toBeLessThanOrEqual(1);
    }
    expect(inZone(0.5, 0.5, 0.3)).toBe(true);
    expect(inZone(0.649, 0.5, 0.3)).toBe(true);
    expect(inZone(0.66, 0.5, 0.3)).toBe(false);

    expect(starsFor(100)).toBe(3);
    expect(starsFor(70)).toBe(3);
    expect(starsFor(69)).toBe(2);
    expect(starsFor(40)).toBe(2);
    expect(starsFor(39)).toBe(1);
    expect(starsFor(0)).toBe(1);
  });

  it('validates all authored levels and seasonal Uttarayan banner dates', () => {
    expect(LEVELS.length).toBeGreaterThanOrEqual(3);
    expect(LEVELS.length).toBeLessThanOrEqual(PATANG_CONFIG.MAX_LEVELS);
    for (const lvl of LEVELS) {
      expect(lvl.id).toBeGreaterThan(0);
      expect(lvl.name.length).toBeGreaterThan(0);
      expect(lvl.who.length).toBeGreaterThan(0);
      expect(lvl.line.length).toBeGreaterThan(0);
      expect(lvl.win.length).toBeGreaterThan(0);
      expect(lvl.zone).toBeGreaterThanOrEqual(0.2);
      expect(lvl.zone).toBeLessThanOrEqual(0.45);
      expect(lvl.speed).toBeGreaterThanOrEqual(1.5);
      expect(lvl.speed).toBeLessThanOrEqual(4.0);
      expect(lvl.rivals.length).toBeGreaterThanOrEqual(1);
      for (const r of lvl.rivals) {
        expect(r.ax).toBeGreaterThan(0);
        expect(r.ax).toBeLessThan(PATANG_CONFIG.LOGICAL_WIDTH);
        expect(r.S).toBeGreaterThanOrEqual(50);
        expect(r.S).toBeLessThanOrEqual(180);
        expect(r.aggr).toBeGreaterThanOrEqual(0.5);
        expect(r.aggr).toBeLessThanOrEqual(1.5);
      }
    }

    expect(isUttarayanSpecialActive(new Date(2026, 11, 31))).toBe(false);
    expect(isUttarayanSpecialActive(new Date(2027, 0, 1))).toBe(true);
    expect(isUttarayanSpecialActive(new Date(2027, 0, 15))).toBe(true);
    expect(isUttarayanSpecialActive(new Date(2027, 0, 20))).toBe(true);
    expect(isUttarayanSpecialActive(new Date(2027, 0, 21))).toBe(false);
  });

  it('resolves every level cleanly for a scripted perfect player and avoids stalemates when passive', () => {
    for (const lvl of LEVELS) {
      const sim = createInitialSimulation(lvl);
      const dt = 1 / 60;
      let won = false;
      for (let i = 0; i < 60 * 30; i++) {
        const nextRival = sim.rivals.find((r) => r.alive);
        if (nextRival) {
          // Cross cleanly over rival string midpoint
          sim.target.x = Math.min(338, Math.max(22, nextRival.spec.ax + (nextRival.x - nextRival.spec.ax) * 0.4 + 34));
          sim.target.y = Math.min(320, Math.max(54, nextRival.y + 40));
        }
        const ev = stepPatangSimulation(sim, dt, () => 0.5);
        if (sim.duels.length > 0 && sim.cooldown <= 0) {
          const m = markerAt(sim.clock, sim.level.speed);
          if (inZone(m, sim.zoneCenter, sim.level.zone)) {
            triggerKheench(sim, () => 0.5);
          }
        }
        if (ev.enteredResult === 'win') {
          won = true;
          break;
        }
      }
      expect(won).toBe(true);
      expect(starsFor(Math.round(sim.player.s))).toBeGreaterThanOrEqual(2);
    }

    // Never-presses player: Levels 2 and 3 lose; Level 1 resolves without stalemate
    for (const lvl of LEVELS) {
      const sim = createInitialSimulation(lvl);
      const dt = 1 / 60;
      let resolved: 'none' | 'win' | 'lose' = 'none';
      for (let i = 0; i < 60 * 40; i++) {
        const targetRival = sim.rivals.find((r) => r.alive);
        if (targetRival) {
          sim.target.x = Math.min(338, Math.max(22, targetRival.spec.ax + 30));
          sim.target.y = Math.min(320, Math.max(54, targetRival.y + 50));
        }
        const ev = stepPatangSimulation(sim, dt, () => 0.5);
        if (ev.enteredResult) {
          resolved = ev.enteredResult;
          break;
        }
      }
      expect(resolved).not.toBe('none');
      if (lvl.id >= 2) {
        expect(resolved).toBe('lose');
      }
    }
  });
});
