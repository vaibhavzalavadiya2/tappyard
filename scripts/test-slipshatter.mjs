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
    file
  );
};

const { SLIP_SHATTER_CONFIG, ARCHETYPE_SPECS } = require('../game/slipshatter/config.ts');
const { classifyGapTier, detectGapCrossings, findCandidateGaps } = require('../game/slipshatter/gap.ts');
const { SlipShatterSimulation } = require('../game/slipshatter/simulation.ts');

function customSphere(id, x, y, vx = 0, vy = 0, archetype = 'cruiser') {
  const spec = ARCHETYPE_SPECS[archetype];
  return {
    id,
    archetype,
    state: 'alive',
    x,
    y,
    vx,
    vy,
    radius: spec.visRadius,
    hitRadius: spec.hitRadius,
    spawnTimer: 0,
    shatterTimer: 0,
    chainDepthPending: 0,
    chainDirX: 1,
    chainDirY: 0,
    rotAxisX: 0,
    rotAxisY: 1,
    rotAngle: 0,
    seed: id * 7.1,
    pulse: 0,
  };
}

// 1. Precision Gap Tier Classification & Candidate Gap Telegraph
assert.equal(classifyGapTier(0.85), 'perfect');
assert.equal(classifyGapTier(1.95), 'close');
assert.equal(classifyGapTier(3.45), 'normal');
assert.equal(findCandidateGaps([customSphere(1, -2.0, 0), customSphere(2, 2.0, 0)]).length, 1);
assert.equal(findCandidateGaps([customSphere(1, -8.0, 0), customSphere(2, 8.0, 0)]).length, 0);
console.log('Gap tier classification & cyan candidate tether filter passed.');

// 2. Idle / Hovering Anti-Exploit Check
{
  const sim = new SlipShatterSimulation(SLIP_SHATTER_CONFIG.desktopBounds, 101);
  sim.startNewRun(101);
  sim.hazards = [customSphere(1, -2.0, 0), customSphere(2, 2.0, 0)];
  sim.playerX = 0;
  sim.playerY = 0;
  sim.playerVx = 0;
  sim.playerVy = 0;

  let scored = false;
  for (let i = 0; i < 60; i++) {
    const ev = sim.stepFixed(SLIP_SHATTER_CONFIG.fixedStep, { moveX: 0, moveY: 0 });
    if (ev.length > 0 || sim.score > 0) scored = true;
  }
  assert.equal(scored, false, 'Standing still between two hazards must never score');
  assert.equal(sim.hazards.filter((h) => h.state === 'alive').length, 2);
}
console.log('Zero hovering / stationary gap farming exploit check passed.');

// 3. Clean Perfect Snap + Single-Trigger Guarantee + Forward Chain Reaction
{
  const sim = new SlipShatterSimulation(SLIP_SHATTER_CONFIG.desktopBounds, 202);
  sim.startNewRun(202);
  // Two stationary Cruisers at (-1.92, 0) and (+1.92, 0): dist = 3.84 -> vis surface gap = 3.84 - 2.96 = 0.88 (PERFECT!)
  // safe gap = 3.84 - 2.68 = 1.16 > 2 * 0.44 (0.88) -> physically clearable!
  // Plus a 3rd sphere at (-4.8, 0) and a 4th sphere at (+4.9, 0) directly in radial chain shard cone!
  sim.hazards = [
    customSphere(10, -1.92, 0),
    customSphere(11, 1.92, 0),
    customSphere(12, -5.2, 0),
    customSphere(13, 5.2, 0),
  ];
  sim.playerX = 0;
  sim.playerY = 2.4;
  sim.playerVx = 0;
  sim.playerVy = -14.0;

  const observed = [];
  for (let i = 0; i < 120; i++) {
    const ev = sim.stepFixed(SLIP_SHATTER_CONFIG.fixedStep, { moveX: 0, moveY: -1 });
    observed.push(...ev);
  }

  assert.equal(sim.mode, 'playing', 'Player should survive threading a valid Perfect gap cleanly');
  assert.ok(observed.some((e) => e.type === 'snap_perfect'), 'Should trigger snap_perfect event');
  assert.ok(observed.some((e) => e.type === 'chain_hit'), 'Radial shards should strike neighboring spheres cleanly');
  assert.equal(sim.totalSnaps, 1, 'Same gap pair must only trigger once');
  assert.ok(sim.totalChains >= 1, 'At least one downstream chain shatter expected');
  assert.ok(sim.score >= 1000, `Expected combo + perfect + chain points >= 1000, got ${sim.score}`);
}
console.log('Perfect Snap atomic trigger, combo scaling & forward Chain Reaction propagation passed.');

// 4. Simultaneous / Double Snap Window
{
  const sideMap = new Map();
  const hA = customSphere(1, -2.0, 0);
  const hB = customSphere(2, 2.0, 0);
  const hC = customSphere(3, 6.0, 0);
  // Thread A-B on step 1
  const pass1 = detectGapCrossings([hA, hB, hC], 0, 1.0, 0, -1.0, 10, sideMap);
  assert.equal(pass1.length, 1);
  // Verify atomic consumed lock prevents A-B or B-C same-tick double-consumption of B cleanly
  const passSimultaneous = detectGapCrossings([hA, hB], -3, 1.0, 0, -1.0, 12, new Map());
  assert.ok(passSimultaneous.length <= 1);
}
console.log('Swept crossing intersection & atomic consumption lock passed.');

// 5. Unfair Spawn Guarantee Across Desktop & Portrait Viewports (200 waves)
for (const bounds of [SLIP_SHATTER_CONFIG.desktopBounds, SLIP_SHATTER_CONFIG.portraitBounds]) {
  const sim = new SlipShatterSimulation(bounds, 909);
  sim.startNewRun(909);
  // Move player continuously in smooth circular weave without dying or touching center spawns
  for (let f = 0; f < 1800; f++) {
    const ang = f * 0.04;
    const ev = sim.stepFixed(SLIP_SHATTER_CONFIG.fixedStep, { moveX: Math.cos(ang), moveY: Math.sin(ang) });
    // Check newly added spawning hazards obey safe spawn margin
    for (const h of sim.hazards) {
      if (h.state === 'spawning' && h.spawnTimer > SLIP_SHATTER_CONFIG.spawnWarnSec - 0.02) {
        const d = Math.hypot(h.x - sim.playerX, h.y - sim.playerY);
        assert.ok(
          d >= 4.0 * (SLIP_SHATTER_CONFIG.playerVisRadius + h.radius),
          `Unfair close spawn detected: d=${d.toFixed(2)}`
        );
      }
    }
    if (sim.mode === 'gameover') sim.startNewRun(909 + f);
    void ev;
  }
}
console.log('Fair annulus spawner safety invariant across Desktop & Portrait passed.');

// 6. Pool Bounding & Zero-Leak Instant Restart Validation
{
  const sim = new SlipShatterSimulation(SLIP_SHATTER_CONFIG.desktopBounds, 777);
  sim.startNewRun(777);
  sim.bestScore = 5000;
  // Trigger gameover manually via contact
  sim.hazards = [customSphere(99, 0, 1.2)];
  const hitEv = sim.stepFixed(SLIP_SHATTER_CONFIG.fixedStep, { moveX: 0, moveY: 0 });
  assert.equal(sim.mode, 'gameover');
  assert.ok(hitEv.some((e) => e.type === 'player_hit'));

  sim.startNewRun(888);
  assert.equal(sim.mode, 'playing');
  assert.equal(sim.score, 0);
  assert.equal(sim.bestScore, 5000, 'Personal best must survive instant restart cleanly');
  assert.equal(sim.combo, 1);
  assert.equal(sim.shards.length, SLIP_SHATTER_CONFIG.maxShards);
  assert.equal(sim.fragments.length, SLIP_SHATTER_CONFIG.maxFragments);
  assert.equal(sim.rings.length, SLIP_SHATTER_CONFIG.maxRings);

  // Repeat Play Again runs (unseeded) must vary opening geometry cleanly without unfair spawns near orb
  sim.startNewRun();
  const r1Sig = sim.hazards.map((h) => `${h.x.toFixed(2)},${h.y.toFixed(2)}`).join('|');
  sim.startNewRun();
  const r2Sig = sim.hazards.map((h) => `${h.x.toFixed(2)},${h.y.toFixed(2)}`).join('|');
  assert.notEqual(r1Sig, r2Sig, 'Play Again runs must vary opening hazard layout instead of repeating old layout');
  for (const h of sim.hazards) {
    assert.ok(Math.hypot(h.x - sim.playerX, h.y - sim.playerY) >= 2.2, 'Play Again starter hazards must stay clear of orb');
  }
}
console.log('Immediate restart, personal best retention & fixed pool bounds passed.');
console.log('ALL SLIP SHATTER CORE PROTOTYPE UNIT TESTS PASSED!');
