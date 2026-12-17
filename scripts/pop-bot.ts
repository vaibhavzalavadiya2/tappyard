// Bot calibration script (Section 16): run via `node scripts/run-pop-bot.mjs`
import { AIM_MAX_X, AIM_MIN_X, ROUNDS } from '../lib/pop-cascade/constants';
import { canPop, drop, mulberry, newRun, pick, pop, step } from '../lib/pop-cascade/sim';

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.floor((sorted.length - 1) * p)));
  return sorted[idx];
}

const RUNS = 40;
const dropScoresByRound: Record<number, number[]> = {};
const roundHistogram: Record<number, number> = {};
for (let r = 1; r <= ROUNDS; r++) {
  dropScoresByRound[r] = [];
  roundHistogram[r] = 0;
}

const botRand = mulberry(20261217);

for (let i = 0; i < RUNS; i++) {
  const run = newRun(1000 + i * 31);
  let safety = 0;
  while (run.state !== 'dead' && run.state !== 'won' && safety++ < 200) {
    if (run.state === 'aim') {
      const aimX = AIM_MIN_X + botRand() * (AIM_MAX_X - AIM_MIN_X);
      drop(run, aimX);
      const inFlight = (): boolean => run.state === 'fly' || run.state === 'tally';
      while (inFlight()) {
        const b = run.bl.find((ball) => ball.alive);
        if (b && b.y > 260 && b.vy > 0 && (run.drop?.lit ?? 0) >= 7 && canPop(run)) {
          pop(run);
        }
        step(run, 1 / 60);
      }
      for (const e of run.ev) {
        if (e.k === 'tally') {
          dropScoresByRound[run.round]?.push(e.score);
        }
      }
      run.ev.length = 0;
    } else if (run.state === 'clear') {
      if (run.offer.length > 0) {
        const chosen = run.offer[(botRand() * run.offer.length) | 0];
        pick(run, chosen);
      } else {
        break;
      }
    }
  }
  const reached = run.round;
  roundHistogram[reached] = (roundHistogram[reached] || 0) + 1;
}

console.log(`=== POP CASCADE BOT CALIBRATION (${RUNS} runs) ===`);
for (let r = 1; r <= ROUNDS; r++) {
  const arr = [...dropScoresByRound[r]].sort((a, b) => a - b);
  if (arr.length === 0) {
    console.log(`Round ${r}: (no drops reached)`);
    continue;
  }
  const p10 = percentile(arr, 0.1);
  const p50 = percentile(arr, 0.5);
  const p90 = percentile(arr, 0.9);
  console.log(`Round ${r} (${arr.length} drops): p10=${p10} · median=${p50} · p90=${p90}`);
}
console.log('Rounds reached histogram:', roundHistogram);
