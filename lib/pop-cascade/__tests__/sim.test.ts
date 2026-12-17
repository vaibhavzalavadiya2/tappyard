import { describe, expect, it } from 'vitest';
import { CHAIN_CAP, PR, QUOTA, RMAX, ROUNDS, WL, WR } from '../constants';
import {
  canPop,
  drop,
  lv,
  mulberry,
  newRun,
  pick,
  pop,
  popRadius,
  reroll,
  settle,
  slots,
  step,
} from '../sim';
import type { RelicId } from '../types';

function simulateScriptedRun(seed: number) {
  const run = newRun(seed);
  const aims = [142, 198, 250, 178];
  const allEvents = [];
  for (let d = 0; d < aims.length && run.state === 'aim'; d++) {
    drop(run, aims[d]);
    let popped = false;
    for (let f = 0; f < 60 * 30; f++) {
      step(run, 1 / 60);
      if (!popped && canPop(run) && run.bl[0] && run.bl[0].y > 260 && (run.drop?.lit ?? 0) >= 6) {
        pop(run);
        popped = true;
      }
      if (run.state !== 'fly' && run.state !== 'tally') break;
    }
    while (run.ev.length) allEvents.push(run.ev.shift());
  }
  return { events: allEvents, total: run.total, round: run.round, state: run.state };
}

describe('Pop Cascade deterministic sim', () => {
  it('1. Determinism: identical seed and inputs produce identical events and totals', () => {
    const a = simulateScriptedRun(777);
    const b = simulateScriptedRun(777);
    expect(a.events).toEqual(b.events);
    expect(a.total).toBe(b.total);
    expect(a.round).toBe(b.round);
    expect(a.state).toBe(b.state);
  });

  it('2. No stuck balls across 200 seeds: single drop reaches tally within 40 simulated seconds', () => {
    const randAim = mulberry(9001);
    for (let seed = 1; seed <= 200; seed++) {
      const run = newRun(seed * 17 + 3);
      const aimX = 24 + randAim() * (336 - 24);
      expect(drop(run, aimX)).toBe(true);
      let reachedTally = false;
      for (let tick = 0; tick < 40 * 60; tick++) {
        step(run, 1 / 60);
        if (run.state === 'tally') {
          reachedTally = true;
          break;
        }
      }
      expect(reachedTally).toBe(true);
    }
  });

  it('3. Peg geometry: no peg center < 34px from edge and no two pegs < 2*PR apart', () => {
    for (let round = 1; round <= ROUNDS; round++) {
      const run = newRun(42 + round);
      for (let i = 1; i < round; i++) {
        run.state = 'clear';
        run.offer = ['wide', 'dbl', 'extra'];
        pick(run, 'extra');
      }
      for (const p of run.pegs) {
        expect(p.x).toBeGreaterThanOrEqual(34);
        expect(p.x).toBeLessThanOrEqual(326);
        expect(p.x - WL).toBeGreaterThanOrEqual(2 * BR_PLUS_SAFE());
        expect(WR - p.x).toBeGreaterThanOrEqual(2 * BR_PLUS_SAFE());
      }
      for (let i = 0; i < run.pegs.length; i++) {
        for (let j = i + 1; j < run.pegs.length; j++) {
          const d = Math.hypot(run.pegs[i].x - run.pegs[j].x, run.pegs[i].y - run.pegs[j].y);
          expect(d).toBeGreaterThanOrEqual(2 * PR);
        }
      }
    }
    function BR_PLUS_SAFE() {
      return 14;
    }
  });

  it('4. Chain cap: forced pop with 90+ lit pegs never exceeds 90 explosions', () => {
    const run = newRun(123);
    // Add dense pegs so > 90 pegs are lit nearby
    run.pegs = [];
    for (let i = 0; i < 110; i++) {
      run.pegs.push({
        x: 40 + (i % 10) * 28,
        y: 120 + Math.floor(i / 10) * 28,
        type: 'blue',
        lit: true,
        alive: true,
        wob: 0,
        q: false,
      });
    }
    drop(run, 180);
    run.relics.wide = 3;
    run.bl[0].x = 180;
    run.bl[0].y = 260;
    if (run.drop) {
      run.drop.lit = 110;
    }
    for (const p of run.pegs) p.lit = true;
    expect(pop(run)).toBe(true);
    for (let f = 0; f < 60 * 10; f++) {
      step(run, 1 / 60);
      if (run.state !== 'fly') break;
    }
    const maxChainSeen = Math.max(
      run.drop?.chainN ?? 0,
      run.tally?.chain ?? 0,
      run.stats.maxChain,
    );
    expect(maxChainSeen).toBeLessThanOrEqual(CHAIN_CAP);
  });

  it('5. Pop gating: fails with lit < 3, after popsMax, or outside fly', () => {
    const run = newRun(55);
    expect(canPop(run)).toBe(false);
    expect(pop(run)).toBe(false);

    drop(run, 180);
    if (run.drop) run.drop.lit = 2;
    expect(canPop(run)).toBe(false);
    expect(pop(run)).toBe(false);

    if (run.drop) run.drop.lit = 3;
    expect(canPop(run)).toBe(true);
    expect(pop(run)).toBe(true);
    // Single pop max without dbl relic
    expect(canPop(run)).toBe(false);
    expect(pop(run)).toBe(false);
  });

  it('6. Relic effects: each relic modifies its exact mechanic cleanly', () => {
    // Extra Ball -> 5 balls next round
    const extraRun = newRun(11);
    extraRun.relics.extra = 1;
    extraRun.state = 'clear';
    extraRun.offer = ['wide', 'dbl', 'bomb'];
    pick(extraRun, 'wide');
    expect(extraRun.balls).toBe(5);

    // Wide Pop (+35%/lv), Double Pop (+1 pop/lv), Chain Link (+0.1/lv), Twin Drop
    const r = newRun(12);
    r.relics.wide = 2;
    r.relics.dbl = 2;
    r.relics.orange = 1;
    r.relics.purple = 1;
    r.relics.chain = 1;
    r.relics.jack = 1;
    r.relics.twin = 1;
    r.relics.lucky = 1;
    r.relics.bomb = 1;

    drop(r, 180);
    expect(r.drop?.popsMax).toBe(3);
    if (r.drop) r.drop.lit = 4;
    expect(Math.round(popRadius(r))).toBe(Math.round((70 + 10) * 1.7));

    // Jackpot Lane level 1 -> center width 48, center mult 15
    const sl = slots(r);
    expect(sl[3].x1 - sl[3].x0).toBe(48);
    expect(sl[3].m).toBe(15);

    // Peg count checks for Orange Crush (+2), Purple Rain (+1), Lucky (+2), Bomb (+2)
    r.pegs = Array.from({ length: 80 }, (_, idx) => ({
      x: 40 + (idx % 8) * 32,
      y: 120 + Math.floor(idx / 8) * 32,
      type: 'blue',
      lit: false,
      alive: true,
      wob: 0,
      q: false,
    }));
    r.state = 'tally';
    r.tally = { chips: 0, mult: 1, slot: 1, score: 0, lit: 0, chain: 0, pops: 0 };
    r.balls = 2;
    settle(r);
    const orangeCount = r.pegs.filter((p) => p.type === 'orange').length;
    const purpleCount = r.pegs.filter((p) => p.type === 'purple').length;
    const greenCount = r.pegs.filter((p) => p.type === 'green').length;
    const bombCount = r.pegs.filter((p) => p.type === 'bomb').length;
    expect(orangeCount).toBe(9);
    expect(purpleCount).toBe(4);
    expect(greenCount).toBe(3);
    expect(bombCount).toBe(3);

    // Twin Drop -> splits into 2 balls on first peg hit
    const twinRun = newRun(19);
    twinRun.relics.twin = 1;
    drop(twinRun, 180);
    // Position first peg straight beneath ball
    twinRun.pegs = [
      { x: twinRun.bl[0].x, y: 120, type: 'orange', lit: false, alive: true, wob: 0, q: false },
    ];
    for (let f = 0; f < 60 && twinRun.bl.length < 2; f++) step(twinRun, 1 / 60);
    expect(twinRun.bl.length).toBe(2);
  });

  it('7. Score formula floor(chips * mult * slotSum) and 2-decimal mult rounding', () => {
    const run = newRun(77);
    drop(run, 180);
    expect(run.drop).not.toBeNull();
    run.drop!.chips = 37;
    run.drop!.mult = 1.45;
    run.drop!.slotSum = 3;
    run.bl.forEach((b) => (b.alive = false));
    run.drop!.cq = [];
    step(run, 1 / 60);
    expect(run.state).toBe('tally');
    expect(run.tally?.score).toBe(Math.floor(37 * 1.45 * 3));
  });

  it('8. Round flow: quota clear -> gold -> pick -> next round / round 8 victory / defeat', () => {
    const run = newRun(88);
    run.balls = 2;
    run.total = QUOTA[1] - 10;
    run.state = 'tally';
    run.tally = { chips: 10, mult: 1, slot: 2, score: 20, lit: 3, chain: 0, pops: 0 };
    settle(run);
    expect(run.state).toBe('clear');
    expect(run.gold).toBe(2);
    expect(run.offer.length).toBe(3);

    const picked: RelicId = run.offer[0];
    expect(pick(run, picked)).toBe(true);
    expect(lv(run, picked)).toBe(1);
    expect(run.round).toBe(2);
    expect(run.state).toBe('aim');

    // Clear Round 8 + pick -> won
    run.round = ROUNDS;
    run.state = 'clear';
    run.offer = ['extra', 'jack', 'chain'];
    expect(pick(run, 'extra')).toBe(true);
    expect(run.state).toBe('won');

    // Out of balls below quota -> dead
    const loseRun = newRun(89);
    loseRun.balls = 0;
    loseRun.total = 100;
    loseRun.state = 'tally';
    loseRun.tally = { chips: 5, mult: 1, slot: 1, score: 5, lit: 1, chain: 0, pops: 0 };
    settle(loseRun);
    expect(loseRun.state).toBe('dead');
  });

  it('9. Reroll costs 1 gold, fails at 0 gold, yields 3 distinct non-maxed relics', () => {
    const run = newRun(99);
    run.state = 'clear';
    run.gold = 0;
    run.offer = ['twin', 'wide', 'dbl'];
    expect(reroll(run)).toBe(false);

    run.gold = 2;
    // Max out twin and wide so offer excludes them
    run.relics.twin = RMAX;
    run.relics.wide = RMAX;
    expect(reroll(run)).toBe(true);
    expect(run.gold).toBe(1);
    expect(run.offer.length).toBe(3);
    expect(new Set(run.offer).size).toBe(3);
    for (const id of run.offer) {
      expect(lv(run, id)).toBeLessThan(RMAX);
    }
  });
});
