import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
require.extensions['.ts'] = (mod, file) => {
  mod._compile(
    ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
    file,
  );
};

const {
  GYRO_PHYSICS,
  GYRO_TOLERANCES,
  createDefaultGyroStorage,
} = (() => ({
  ...require('../lib/games/gyroglide/config.ts'),
  ...require('../lib/games/gyroglide/storage.ts'),
}))();

const {
  createInitialPhysicsState,
  advancePhysicsFrame,
  angularErrorDeg,
  evaluateGateCrossing,
  simulateLevelSolvability,
} = require('../lib/games/gyroglide/physics.ts');

const {
  wrapAngleDelta,
  normalizeAngleDeg,
  createRotorDragTracker,
  beginRotorDrag,
  moveRotorDrag,
} = require('../lib/games/gyroglide/controls.ts');

const {
  createScoreTracker,
  applyGateOutcome,
  computeAccuracyPct,
  computeCampaignStars,
} = require('../lib/games/gyroglide/scoring.ts');

const {
  recordCampaignClear,
  recordDailyCompletion,
  computeNextDailyStreak,
} = require('../lib/games/gyroglide/storage.ts');

const {
  CAMPAIGN_LEVELS,
  generateDailyLevel,
  generateEndlessWave,
  buildPracticeVersion,
} = require('../lib/games/gyroglide/levels.ts');

// 1. Reaction-wheel third-law opposition check (CW rotor -> CCW ship; CCW rotor -> CW ship)
{
  const cw = createInitialPhysicsState(0);
  for (let i = 0; i < 45; i++) {
    advancePhysicsFrame(cw, 1, 180, 1 / 60, true);
  }
  assert.ok(cw.rotorOmega > 0, 'Clockwise motor command must accelerate rotor clockwise (+)');
  assert.ok(cw.rotorAngle > 0, 'Rotor angle must turn clockwise (+)');
  assert.ok(cw.shipOmega < 0, 'Reaction torque must rotate ship counter-clockwise (-)');
  assert.ok(cw.shipAngle < 0, 'Ship angle must turn counter-clockwise (-)');

  const ccw = createInitialPhysicsState(0);
  for (let i = 0; i < 45; i++) {
    advancePhysicsFrame(ccw, -1, 180, 1 / 60, true);
  }
  assert.ok(ccw.rotorOmega < 0, 'Counter-clockwise motor command must spin rotor CCW (-)');
  assert.ok(ccw.shipOmega > 0, 'Reaction torque must rotate ship clockwise (+)');
  assert.ok(ccw.shipAngle > 0, 'Ship angle must turn clockwise (+)');
}

// 2. Rotor saturation & reversal braking authority
{
  const s = createInitialPhysicsState(0);
  for (let i = 0; i < 180; i++) {
    advancePhysicsFrame(s, 1, 160, 1 / 60, false);
  }
  assert.ok(
    Math.abs(s.rotorOmega) <= GYRO_PHYSICS.maxRotorOmega + 1e-6,
    'Rotor RPM must clamp cleanly at ceiling',
  );
  assert.ok(s.isSaturated, 'Saturation flag must trigger near rotor ceiling');
  const prevRotorOmega = s.rotorOmega;
  const prevShipOmega = s.shipOmega;

  // Reverse full torque
  for (let i = 0; i < 30; i++) {
    advancePhysicsFrame(s, -1, 160, 1 / 60, false);
  }
  assert.ok(s.rotorOmega < prevRotorOmega - 250, 'Reversal must strongly brake rotor spin');
  assert.ok(s.shipOmega > prevShipOmega + 120, 'Reversal must swing ship angular velocity clockwise');
  assert.ok(Number.isFinite(s.shipAngle) && Number.isFinite(s.rotorOmega), 'No NaN/Infinity values');
}

// 3. Stabilization assist vs coast inertia when input released
{
  const withAssist = createInitialPhysicsState(0);
  const noAssist = createInitialPhysicsState(0);
  for (let i = 0; i < 30; i++) {
    advancePhysicsFrame(withAssist, 1, 180, 1 / 60, true);
    advancePhysicsFrame(noAssist, 1, 180, 1 / 60, false);
  }
  for (let i = 0; i < 45; i++) {
    advancePhysicsFrame(withAssist, 0, 180, 1 / 60, true);
    advancePhysicsFrame(noAssist, 0, 180, 1 / 60, false);
  }
  assert.ok(
    Math.abs(withAssist.shipOmega) < Math.abs(noAssist.shipOmega),
    'Stabilization assist must damp residual spin faster after release',
  );
}

// 4. Continuous circular drag across -180 / +180 seam
{
  assert.equal(wrapAngleDelta(175, -175), 10);
  assert.equal(wrapAngleDelta(-175, 175), -10);
  assert.equal(normalizeAngleDeg(190), -170);

  const tracker = createRotorDragTracker();
  beginRotorDrag(tracker, 1, 100, 100, 100 - 40, 101); // ~178 deg
  const cmd1 = moveRotorDrag(tracker, 100, 100, 100 - 40, 99, 1 / 60, 1.0); // crossed -180/+180 seam clockwise
  assert.ok(cmd1 > 0, `Expected smooth positive CW torque across 180° seam, got ${cmd1}`);
}

// 5. Prototype 5-gate physics proof (Step 2 Gate check)
{
  const protoCourse = {
    tunnelSpeed: 210,
    gates: [
      { id: 1, z: 320, targetAngle: 0, type: 'static', perfectTol: GYRO_TOLERANCES.perfectDeg, cleanTol: GYRO_TOLERANCES.cleanDeg, nearMissTol: GYRO_TOLERANCES.nearMissDeg },
      { id: 2, z: 620, targetAngle: 45, type: 'static', perfectTol: GYRO_TOLERANCES.perfectDeg, cleanTol: GYRO_TOLERANCES.cleanDeg, nearMissTol: GYRO_TOLERANCES.nearMissDeg },
      { id: 3, z: 920, targetAngle: -45, type: 'static', perfectTol: GYRO_TOLERANCES.perfectDeg, cleanTol: GYRO_TOLERANCES.cleanDeg, nearMissTol: GYRO_TOLERANCES.nearMissDeg },
      { id: 4, z: 1240, targetAngle: 90, type: 'static', perfectTol: GYRO_TOLERANCES.perfectDeg, cleanTol: GYRO_TOLERANCES.cleanDeg, nearMissTol: GYRO_TOLERANCES.nearMissDeg },
      { id: 5, z: 1580, targetAngle: -135, type: 'oscillating', oscAmp: 22, oscFreq: 1.5, oscPhase: 0, perfectTol: GYRO_TOLERANCES.perfectDeg, cleanTol: GYRO_TOLERANCES.cleanDeg, nearMissTol: GYRO_TOLERANCES.nearMissDeg },
    ],
  };
  const proof = simulateLevelSolvability(protoCourse, { stabilizationAssist: false });
  assert.equal(proof.solvable, true, `Prototype 5-gate course must solve cleanly (worstErr=${proof.worstErrorDeg.toFixed(1)})`);
}

// 6. Scoring, Combo & Storage Non-Downgrade
{
  const score = createScoreTracker();
  const r1 = applyGateOutcome(score, 'perfect');
  assert.equal(r1.pointsAwarded, 150);
  for (let i = 0; i < 6; i++) {
    applyGateOutcome(score, 'clean');
  }
  assert.equal(score.combo, 7);
  const r8 = applyGateOutcome(score, 'clean');
  assert.equal(r8.multiplier, 5, 'Combo multiplier must cap at x5');
  assert.equal(computeAccuracyPct(score, 8), 87);
  assert.equal(computeCampaignStars(true, 92, 0), 3);
  assert.equal(computeCampaignStars(true, 92, 1), 2);
  assert.equal(computeCampaignStars(true, 60, 1), 1);

  let st = createDefaultGyroStorage();
  st = recordCampaignClear(st, 1, 50, { stars: 3, elapsed: 18.2, score: 1800, accuracyPct: 95, perfectCount: 4 }).next;
  st = recordCampaignClear(st, 1, 50, { stars: 1, elapsed: 26.5, score: 900, accuracyPct: 55, perfectCount: 1 }).next;
  assert.equal(st.levels[1].stars, 3, 'Stars must never downgrade');
  assert.equal(st.levels[1].bestTime, 18.2, 'Fastest time must never worsen');
  assert.equal(st.levels[1].bestScore, 1800, 'Best score must never downgrade');

  const d1 = recordDailyCompletion(st, '2026-12-05', { score: 2200, time: 24.5, perfectPasses: 5, stars: 3, accuracyPct: 92 }).next;
  const d2 = recordDailyCompletion(d1, '2026-12-06', { score: 2400, time: 23.0, perfectPasses: 6, stars: 3, accuracyPct: 94 }).next;
  assert.equal(d2.daily.streak, 2);
  assert.equal(computeNextDailyStreak('2026-12-04', 4, '2026-12-06'), 1, 'Missed day resets streak to 1');
}

// 7. Boundary angular error check
{
  assert.equal(angularErrorDeg(179, -179), 2);
  assert.equal(
    evaluateGateCrossing(179, {
      id: 1,
      z: 100,
      targetAngle: -179,
      type: 'static',
      perfectTol: 8,
      cleanTol: 15,
      nearMissTol: 22,
      currentAngle: -179,
      resolved: false,
    }),
    'perfect',
  );
}

// 8. Validate ALL 50 Campaign Levels under real reaction-wheel physics (stabilizationAssist: false!)
{
  assert.equal(CAMPAIGN_LEVELS.length, 50, 'Campaign must contain 50 handcrafted levels');
  const failures = [];
  let maxWorst = 0;

  for (const level of CAMPAIGN_LEVELS) {
    const res = simulateLevelSolvability(level, {
      stabilizationAssist: false,
      maxShipErrorAllowed: 20,
    });
    maxWorst = Math.max(maxWorst, res.worstErrorDeg);
    if (!res.solvable) {
      failures.push(`L${level.id}(${level.name}): worstErr=${res.worstErrorDeg.toFixed(1)} grades=${res.grades.join(',')}`);
    }
  }

  assert.equal(
    failures.length,
    0,
    `Unsolvable campaign levels under real physics:\n${failures.join('\n')}`,
  );
  console.log(`All 50 campaign levels solved cleanly via 120 Hz physics solver (worst error=${maxWorst.toFixed(1)} deg).`);
}

// 9. Validate Deterministic Daily Challenge & Practice & Endless wave
{
  const dA = generateDailyLevel('2026-12-05');
  const dB = generateDailyLevel('2026-12-05');
  const dC = generateDailyLevel('2026-12-06');
  assert.deepEqual(dA, dB, 'Same date must produce identical deterministic Daily course');
  assert.notEqual(
    JSON.stringify(dA.gates),
    JSON.stringify(dC.gates),
    'Different dates must produce different Daily courses',
  );

  for (const dateStr of ['2026-12-05', '2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09']) {
    const dLevel = generateDailyLevel(dateStr);
    const check = simulateLevelSolvability(dLevel, { stabilizationAssist: false, maxShipErrorAllowed: 21 });
    assert.equal(check.solvable, true, `Daily ${dateStr} must be solvable (err=${check.worstErrorDeg.toFixed(1)})`);
  }

  const practice = buildPracticeVersion(CAMPAIGN_LEVELS[0]);
  assert.ok(practice.tunnelSpeed < CAMPAIGN_LEVELS[0].tunnelSpeed);
  assert.equal(practice.hullPoints, 99);

  const wave = generateEndlessWave(0, 420, 1, 0, 210);
  assert.equal(wave.gates.length, 6);
  const wCheck = simulateLevelSolvability(
    { tunnelSpeed: 210, gates: wave.gates },
    { stabilizationAssist: false, maxShipErrorAllowed: 21 },
  );
  assert.equal(wCheck.solvable, true, 'Initial endless wave must solve cleanly');
}

console.log('GYROGLIDE physics, controls, 50-level solver validation, Daily, scoring, and storage checks passed.');
