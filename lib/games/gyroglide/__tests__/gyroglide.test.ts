/**
 * GYROGLIDE Unit & Physics Verification Reference Spec
 * Executed via `npm run test:gyroglide` (`scripts/test-gyroglide.mjs`).
 */
import assert from 'node:assert/strict';
import { GYRO_PHYSICS, GYRO_TOLERANCES } from '../config';
import { beginRotorDrag, moveRotorDrag, wrapAngleDelta, createRotorDragTracker } from '../controls';
import { CAMPAIGN_LEVELS, generateDailyLevel, generateEndlessWave } from '../levels';
import {
  advancePhysicsFrame,
  angularErrorDeg,
  createInitialPhysicsState,
  evaluateGateCrossing,
  simulateLevelSolvability,
} from '../physics';
import { applyGateOutcome, computeCampaignStars, createScoreTracker } from '../scoring';
import { computeNextDailyStreak, createDefaultGyroStorage, recordCampaignClear } from '../storage';

export function runGyroglideAssertions(): void {
  const s = createInitialPhysicsState(0);
  for (let i = 0; i < 30; i++) advancePhysicsFrame(s, 1, 180, 1 / 60, false);
  assert.ok(s.rotorOmega > 0 && s.shipOmega < 0);
  assert.ok(Math.abs(s.rotorOmega) <= GYRO_PHYSICS.maxRotorOmega);

  assert.equal(wrapAngleDelta(175, -175), 10);
  const tracker = createRotorDragTracker();
  beginRotorDrag(tracker, 1, 100, 100, 60, 101);
  assert.ok(moveRotorDrag(tracker, 100, 100, 60, 99, 1 / 60) > 0);

  assert.equal(angularErrorDeg(179, -179), 2);
  assert.equal(
    evaluateGateCrossing(0, {
      id: 1,
      z: 200,
      targetAngle: 4,
      type: 'static',
      perfectTol: GYRO_TOLERANCES.perfectDeg,
      cleanTol: GYRO_TOLERANCES.cleanDeg,
      nearMissTol: GYRO_TOLERANCES.nearMissDeg,
      currentAngle: 4,
      resolved: false,
    }),
    'perfect',
  );

  const score = createScoreTracker();
  applyGateOutcome(score, 'perfect');
  assert.equal(score.score, 150);
  assert.equal(computeCampaignStars(true, 95, 0), 3);

  const st = recordCampaignClear(createDefaultGyroStorage(), 1, 50, {
    stars: 3,
    elapsed: 18.2,
    score: 1800,
    accuracyPct: 95,
    perfectCount: 4,
  }).next;
  const st2 = recordCampaignClear(st, 1, 50, {
    stars: 1,
    elapsed: 25,
    score: 900,
    accuracyPct: 50,
    perfectCount: 1,
  }).next;
  assert.equal(st2.levels[1].stars, 3);
  assert.equal(computeNextDailyStreak('2026-12-05', 2, '2026-12-06'), 3);

  for (const level of CAMPAIGN_LEVELS) {
    const check = simulateLevelSolvability(level, { stabilizationAssist: false, maxShipErrorAllowed: 20 });
    assert.equal(check.solvable, true);
  }

  assert.deepEqual(generateDailyLevel('2026-12-05'), generateDailyLevel('2026-12-05'));
  assert.equal(generateEndlessWave(0, 420, 1, 0, 210).gates.length, 6);
}
