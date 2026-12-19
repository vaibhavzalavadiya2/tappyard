import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

// Lightweight in-memory TypeScript module loader matching Next/tsconfig aliases cleanly
const cache = new Map();
function loadTs(relPath) {
  const full = path.resolve(relPath);
  if (cache.has(full)) return cache.get(full);
  const src = fs.readFileSync(full, 'utf8');
  const transpiled = ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
    fileName: full,
  }).outputText;

  const mod = { exports: {} };
  cache.set(full, mod.exports);
  const req = (spec) => {
    if (spec.startsWith('@/')) return loadTs(spec.slice(2) + '.ts');
    if (spec.startsWith('./') || spec.startsWith('../')) {
      const target = path.resolve(path.dirname(full), spec.endsWith('.ts') ? spec : spec + '.ts');
      return loadTs(target);
    }
    throw new Error('Unexpected import in pure sim test: ' + spec);
  };
  new Function('require', 'module', 'exports', transpiled)(req, mod, mod.exports);
  cache.set(full, mod.exports);
  return mod.exports;
}

const config = loadTs('lib/games/wheelie-bloom/config.ts');
const rngMod = loadTs('lib/games/wheelie-bloom/rng.ts');
const physics = loadTs('lib/games/wheelie-bloom/physics.ts');
const chain = loadTs('lib/games/wheelie-bloom/chain.ts');
const formations = loadTs('lib/games/wheelie-bloom/formations.ts');

console.log('--- Wheelie Bloom Pure Simulation Test Suite ---');

// 1. Charge & combo math
assert.ok(config.chargeToBurstAltitude(0) < config.chargeToBurstAltitude(0.5));
assert.ok(config.chargeToBurstAltitude(0.5) < config.chargeToBurstAltitude(1));
assert.equal(config.getComboMultiplier(1), 1.0);
assert.equal(config.getComboMultiplier(2), 1.25);
assert.equal(config.getComboMultiplier(3), 1.5);
assert.equal(config.getComboMultiplier(5), 2.0);
assert.equal(config.getComboMultiplier(8), 3.0);
assert.equal(config.getComboMultiplier(12), 4.0);
assert.equal(config.getComboMultiplier(16), 5.0);
assert.equal(config.getComboMultiplier(50), 5.0, 'Combo multiplier must cap at 5x');
console.log('1. Charge curves & combo multiplier tiers: OK');

// 2. Wheelie physics: hold rises smoothly, release launches ONLY on tire contact, predict matches impact!
{
  const bike = physics.createInitialMotorcycle(100);
  const dt = config.WHEELIE_CONFIG.FIXED_DT;
  const speed = 140;

  physics.startWheelieHold(bike);
  let maxPulseCount = 0;
  for (let i = 0; i < 80; i++) {
    const r = physics.stepMotorcycle(bike, dt, speed, { allowLaunch: true });
    assert.equal(r.impact, null, 'Must never launch while still holding');
    if (r.maxChargeJustReached) maxPulseCount++;
  }
  assert.ok(bike.angle > 0.45, 'Front wheel must rise substantially while holding');
  assert.ok(bike.charge > 0.5 && bike.charge < 0.85, 'Charge must grow proportionally to hold duration');

  // Snapshot prediction right before release
  const predicted = physics.predictBurst(bike, []);
  const released = physics.releaseWheelieHold(bike);
  assert.equal(released, true);

  let impactEvent = null;
  let elapsed = 0;
  // Immediate first step after release must NOT launch (front tire still airborne!)
  const firstStep = physics.stepMotorcycle(bike, dt, speed, { allowLaunch: true });
  assert.equal(firstStep.impact, null, 'Firework must NOT launch before front tire contacts road');

  for (let i = 0; i < 60; i++) {
    elapsed += dt;
    const r = physics.stepMotorcycle(bike, dt, speed, { allowLaunch: true });
    if (r.impact) {
      assert.equal(impactEvent, null, 'Must emit exactly one ImpactEvent per release');
      impactEvent = r.impact;
    }
  }
  assert.ok(impactEvent !== null, 'Must emit ImpactEvent upon tire contact');
  assert.ok(
    Math.abs(impactEvent.impactX - predicted.impactX) < 3.5,
    `Predicted impactX (${predicted.impactX.toFixed(1)}) must closely match actual (${impactEvent.impactX.toFixed(1)})`,
  );
  assert.ok(
    Math.abs(impactEvent.burstAlt - predicted.burstAlt) < 1.0,
    'Predicted burstAlt must match actual burstAlt',
  );
  assert.equal(maxPulseCount, 0, 'Short/medium hold should not hit max pulse yet');
  assert.ok(elapsed > 0.08, 'Return slam phase should take realistic duration');
}
console.log('2. Wheelie physics, delayed tire-contact launch & exact prediction match: OK');

// 3. Max charge stability (holding past max never crashes or exceeds safe angle)
{
  const bike = physics.createInitialMotorcycle(0);
  const dt = config.WHEELIE_CONFIG.FIXED_DT;
  physics.startWheelieHold(bike);
  let pulses = 0;
  for (let i = 0; i < 300; i++) {
    const r = physics.stepMotorcycle(bike, dt, 132, { allowLaunch: true });
    if (r.maxChargeJustReached) pulses++;
  }
  assert.equal(pulses, 1, 'Max charge pulse fires exactly once');
  assert.equal(bike.charge, 1);
  assert.ok(bike.angle <= config.WHEELIE_CONFIG.BIKE.maxSafeAngleRad + 0.12, 'Angle stays clamped safely');
}
console.log('3. Max charge stability & single pulse: OK');

// 4. 2-bone analytical IK preserves arm/leg bone lengths
{
  const root = { x: 10, y: -50 };
  const target = { x: 46, y: -49 };
  const joint = physics.solveTwoBoneIK(root, target, 22, 22, 1);
  const d1 = Math.hypot(joint.x - root.x, joint.y - root.y);
  const d2 = Math.hypot(target.x - joint.x, target.y - joint.y);
  assert.ok(Math.abs(d1 - 22) < 0.01 && Math.abs(d2 - 22) < 0.01, 'IK must preserve bone lengths');
}
console.log('4. 2-bone analytical IK bone-length invariant: OK');

// 5. Chain reaction BFS determinism & bridge connectivity
{
  const rng = rngMod.createSeededRng(42);
  const bridge = formations.spawnFormation(
    { nextStarId: 1, formationId: 1, anchorWx: 400, elapsedSec: 30, rng },
    'bridge',
  );
  const blueStar = bridge.stars.find((s) => s.type === 'blue');
  assert.ok(blueStar, 'Bridge formation must contain connecting blue star');

  // Hitting the blue center bridge star directly chains the whole 5-star bridge!
  const preview = chain.computeChainPreview(blueStar.wx, blueStar.alt, 56, bridge.stars);
  assert.equal(preview.isPerfect, true, 'Center hit triggers Perfect status');
  assert.equal(
    preview.directStarIds.length + preview.chainStarIds.length,
    bridge.stars.length,
    'Blue bridge star should link every star in the formation',
  );

  // Trigger live detonation & confirm single-activation state transition
  const init = chain.triggerInitialBurstOnStars(7, blueStar.wx, blueStar.alt, 56, bridge.stars);
  assert.ok(init.directHits.length >= 1);
  const firstHit = init.directHits[0];
  firstHit.state = 'exploded';
  const nextWave = chain.propagateStarChain(firstHit, init.isPerfect ? 14 : 0, bridge.stars);
  assert.ok(nextWave.length >= 1, 'Bridge star explosion must propagate to neighbors');
  assert.ok(nextWave.every((s) => s.queueTimer >= 0.075), 'Propagated stars must stagger sequentially');
}
console.log('5. Deterministic BFS chain preview, bridge connectivity & staggered timers: OK');

// 6. All 8 authored formations stay strictly reachable within burst altitude bounds
{
  const kinds = ['single', 'pair', 'triangle', 'crown', 'wave', 'bridge', 'spiral', 'constellation'];
  const rng = rngMod.createSeededRng(2026);
  for (const kind of kinds) {
    const res = formations.spawnFormation(
      { nextStarId: 1, formationId: 5, anchorWx: 500, elapsedSec: 45, rng },
      kind,
    );
    assert.ok(res.stars.length >= 1, `${kind} must spawn stars`);
    for (const s of res.stars) {
      assert.ok(
        s.alt >= config.WHEELIE_CONFIG.FIREWORK.minBurstAlt - 6 &&
          s.alt <= config.WHEELIE_CONFIG.FIREWORK.maxBurstAlt + 20,
        `${kind} star alt ${s.alt} out of reachable bounds`,
      );
    }
  }
}
console.log('6. All 8 authored formations spawn within reachable altitude bounds: OK');

// Exercise the production fixed-step engine with no real display, timers, or storage.
const storage = new Map();
const surface = {
  addEventListener() {}, removeEventListener() {},
  getBoundingClientRect: () => ({ width: 390, height: 796 }),
  getContext: () => ({ createRadialGradient: () => ({ addColorStop() {} }), fillRect() {} }),
};
globalThis.document = { ...surface, createElement: () => surface };
globalThis.window = {
  ...surface, innerWidth: 390, devicePixelRatio: 2,
  localStorage: { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) },
};
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '' });
globalThis.requestAnimationFrame = () => 1;
globalThis.cancelAnimationFrame = () => {};
const { WheelieBloomEngine } = loadTs('components/games/WheelieBloom/engine/GameEngine.ts');
const dt = config.WHEELIE_CONFIG.FIXED_DT;
function createRide() {
  const events = [];
  const engine = new WheelieBloomEngine(surface, surface, {
    onHudUpdate() {}, onRunStart: () => events.push('start'), onRunEnd: result => events.push(result),
  });
  const advance = seconds => {
    for (let i = 0; i < Math.round(seconds / dt); i++) engine.stepFixed(dt);
  };
  const shot = seconds => {
    engine.handleHoldStart();
    advance(seconds);
    engine.handleHoldEnd();
  };
  return { engine, events, advance, shot };
}
{
  const { engine, events, advance, shot } = createRide();
  shot(0.6); // Actual title press, including the initial speed transition.
  advance(2);
  assert.equal(engine.tutorialStep, 2);
  assert.equal(engine.perfectHits, 1);
  assert.equal(engine.stars.length, 4);
  advance(12); // Reading the cue shouldn't cost a target.
  shot(3.5);
  advance(1);
  assert.equal(engine.stars.length, 4);
  assert.equal(events.length, 0);
  shot(0.5);
  advance(1.25);
  assert.deepEqual(events, ['start']);
  const hud = engine.getHudSnapshot();
  assert.equal(hud.phase, 'playing');
  assert.equal(hud.timeLeft, 60);
  for (const key of ['score','bestChain','perfectHits','launches','hits','accuracy','comboCount']) {
    assert.equal(hud[key], 0, 'Practice leaked into ' + key);
  }
  assert.ok(engine.stars.every(s => !s.isTutorial));
  assert.equal(engine.chains.size + engine.rockets.length, 0);
  engine.dispose();
}
console.log('7. Title to perfect hit, tutorial retry, clean competitive start: OK');
{
  const { engine, advance, shot, events } = createRide();
  engine.startRun();
  shot(0.65);
  const charge = engine.bike.releasedCharge;
  shot(0.04);
  advance(0.33);
  assert.equal(engine.launches, 2);
  assert.equal(engine.rockets[0].charge, charge);
  assert.ok(engine.rockets[1].charge < 0.1);
  shot(0.25);
  engine.handleHoldStart();
  advance(0.4);
  assert.equal(engine.bike.holding, true);
  engine.handleHoldEnd();
  advance(1);
  assert.equal(engine.launches, 4);
  engine.elapsedSec = 59.85;
  shot(0.1);
  advance(4);
  assert.equal(engine.launches, 5, 'Pre-buzzer release must land');
  assert.equal(engine.phase, 'gameover');
  assert.equal(events.length, 2);
  engine.dispose();
}
console.log('8. Buffered tap and hold, final launch and results: OK');

{
  const { engine, advance } = createRide();
  engine.startRun();
  for (const [dx, dy, label] of [[99,0,'TOO EARLY'],[-98,0,'TOO LATE'],[0,96,'TOO LOW'],[0,-97,'TOO HIGH']]) {
    assert.equal(chain.missHint(0, 0, { wx: dx, alt: dy }), label);
  }
  for (const duration of [0.45, 1.3]) {
    engine.handleHoldStart();
    advance(duration);
    const prediction = physics.predictBurst(engine.bike, []);
    const star = formations.spawnTutorialStep(0, prediction.impactX, 100, 10).stars[0];
    star.baseAlt = star.alt = prediction.burstAlt;
    engine.stars = [star];
    const preview = physics.predictBurst(engine.bike, engine.stars, engine.timeSec);
    assert.equal(preview.projectedPerfect, true);
    assert.equal(preview.projectedChainCount, 1);
    engine.handleHoldEnd();
    advance(0.7);
    assert.ok(engine.bike.salute > 0);
    assert.equal(engine.callouts.at(-1).text, 'PERFECT!');
  }
  // 100 + 50, then 1.25x (100 + 50 + 75) with rounded bonus.
  assert.equal(engine.score, 431);
  assert.equal(engine.getHudSnapshot().multiplier, 1.25);
  assert.equal(engine.getHudSnapshot().bestChain, 1);
  engine.stars = [];
  engine.handleHoldStart();
  engine.handleHoldEnd();
  advance(0.5);
  assert.equal(engine.comboCount, 0);
  assert.equal(engine.callouts.at(-1).subText, 'Streak ended');
  assert.equal(engine.score, 431);
  engine.dispose();
}
console.log('9. Directional misses, bullseye preview, high wheelie, streak scoring and reset: OK');

const { RidePowers } = loadTs('lib/games/wheelie-bloom/powerups.ts');
{
  const power = new RidePowers();
  power.hit(true); power.hit(false); power.hit(true);
  assert.equal(power.feverLeft, 8);
  power.hit(true);
  power.step(8);
  assert.equal(power.feverLeft + power.energy, 0);
  assert.equal(power.collect('clock'), '+3 SEC');
  assert.equal(power.bonusSeconds, 3);
  power.collect('magnet');
  assert.equal(power.magnetLeft, 6);
  power.collect('diamond');
  assert.equal(power.diamonds, 1);
  const rng = rngMod.createSeededRng(431);
  const groups = Array.from({length: 30}, (_, i) => formations.spawnCourseGroup(i, i * 20, rng));
  const all = groups.flatMap(g => g.stars);
  const center = groups[25].stars[3];
  const isolated = chain.computeChainPreview(center.wx, center.alt, 75, all);
  assert.equal(isolated.directStarIds.length + isolated.chainStarIds.length, 10);
  const live = groups[25].stars.concat(groups[26].stars).map(s => ({...s}));
  const edge = live[9];
  assert.ok(chain.propagateStarChain(edge, 14, live).every(s => s.formationId === edge.formationId));
  assert.equal(all.filter(s => s.type === 'clock').length, 2);
  assert.equal(all.filter(s => s.type === 'diamond').length, 2);
  assert.ok(groups[25].stars.length === 10);
  const boom = groups[11].stars.find(s => s.type === 'blast');
  assert.ok(boom.chainRadius > 180);
  assert.ok(groups[8].stars.some(s => s.type === 'magnet'));
}
console.log('10. Fever charge/expiry, pickup effects, and finale schedule: OK');

function playCourse(seed = 73) {
  const { engine, advance, events } = createRide();
  const original = Math.random;
  const rewards = new Set();
  const originalNow = Date.now;
  try {
    Date.now = () => seed;
    Math.random = rngMod.createSeededRng(seed);
    engine.startRun();
    for (let i = 0; i < 72 / dt && engine.phase !== 'gameover'; i++) {
      if (engine.phase === 'playing' && !engine.bike.returning) {
        const target = engine.stars.find(s => s.state === 'alive' && s.wx > engine.bike.worldX + 85);
        if (!engine.bike.holding && target && target.wx - engine.bike.worldX < 185) engine.handleHoldStart();
        if (engine.bike.holding) {
          const p = physics.predictBurst(engine.bike, engine.stars, engine.timeSec);
          if (p.projectedPerfect || (p.projectedChainCount && engine.bike.holdTime > 0.48) ||
              engine.bike.holdTime > 1.18) engine.handleHoldEnd();
        }
      }
      advance(dt);
      for (const c of engine.callouts) rewards.add(c.text);
    }
    assert.equal(events.length, 2);
    assert.equal(engine.phase, 'gameover');
    assert.ok(engine.hits > 12);
    assert.ok(engine.powers.fevers >= 2);
    assert.ok(engine.bestChain >= 10);
    assert.ok(engine.score > 10000);
    assert.equal(events[1].score, engine.score);
    assert.ok(engine.elapsedSec >= 60);
    return { hud: engine.getHudSnapshot(), rewards };
  } finally {
    engine.dispose();
    Math.random = original;
    Date.now = originalNow;
  }
}
{
  const { hud, rewards } = playCourse();
  assert.ok(hud.bonusSeconds >= 3);
  assert.ok(hud.diamonds >= 1);
  assert.ok(rewards.has('MAGNET'));
  assert.ok(rewards.has('MEGA BLAST'));
  console.log('11. Full simulated ride, all powers, 10+ star cascade and score settlement: OK');
}

const career = loadTs('lib/games/wheelie-bloom/career.ts');
{
  const first = career.loadCareer({ xp: -1, bike: 99 });
  assert.equal(first.bike, 0);
  assert.equal(first.xp, 0);
  const stats = {score: 17845, hits: 25, bestChain: 10, perfectHits: 5, diamonds: 2, accuracy: 82, fevers: 2};
  const won = career.completeRide(first, stats, '2026-12-19');
  assert.equal(won.xp, 425);
  assert.equal(won.completed.length, 3);
  const repeat = career.completeRide(won, stats, '2026-12-19');
  assert.equal(repeat.xp - won.xp, 200);
  assert.equal(career.completeRide(repeat, stats, '2026-12-20').xp - repeat.xp, 425);
  assert.equal(career.rankFor(5333).next.points, 6000);
  assert.equal(career.rankFor(40000).current.name, 'Legend');
  const {engine} = createRide();
  engine.save.career = won;
  engine.equip('route',5);
  assert.equal(engine.save.career.route,0);
  engine.equip('bike',1);
  engine.equip('route',1);
  engine.dispose();
  const reload = createRide().engine;
  assert.equal(reload.save.career.bike,1);
  assert.equal(reload.save.career.route,1);
  reload.dispose();
  const {drawRoute} = loadTs('components/games/WheelieBloom/rendering/Routes.ts');
  const calls = [];
  const ctx = new Proxy({}, {get: (_, name) => (...args) => calls.push([name,...args])});
  for (let i = 1; i < career.routes.length; i++) {
    drawRoute(ctx, {scale:0.85,width:390,roadY:580},i,200);
    assert.ok(calls.length > 5);
    assert.ok(calls.flat().every(v => typeof v !== 'number' || Number.isFinite(v)));
    calls.length = 0;
  }
}
console.log('12. Missions, ranks, daily rollover, unlock checks, garage persistence and drawing: OK');

{
  const { engine, advance } = createRide();
  engine.startRun();
  // Fire clean quick hits to prove ChainBeam links, Rhythm Snap, and Fever ignition bonus + time cap
  const hitTargetNow = (holdSec, offsets = [0], waitSec = 0.6) => {
    engine.handleHoldStart();
    advance(holdSec);
    const pred = physics.predictBurst(engine.bike, []);
    const group = offsets.map((ox, i) => {
      const s = formations.spawnTutorialStep(0, pred.impactX + ox, 500 + i, 99).stars[0];
      s.baseAlt = s.alt = pred.burstAlt;
      return s;
    });
    engine.stars = group;
    engine.handleHoldEnd();
    let maxBeams = 0;
    const steps = Math.round(waitSec / dt);
    for (let i = 0; i < steps; i++) {
      engine.stepFixed(dt);
      if (engine.chainBeams.length > maxBeams) maxBeams = engine.chainBeams.length;
    }
    return maxBeams;
  };

  // First star at dx=0 (direct), second at dx=102 (outside burst, inside chainRadius -> triggers ChainBeam!)
  const maxBeams = hitTargetNow(0.42, [0, 102], 0.6);
  assert.ok(maxBeams >= 1, 'Chain propagation must spawn electric ChainBeam');
  assert.equal(engine.rhythmStreak, 0, 'First hit must not trigger Rhythm Snap');
  assert.ok(engine.powers.energy >= 40, 'Perfect hit must charge Fever energy');

  // Also test multi-star direct hit bonus energy (>40)
  engine.powers.energy = 0;
  hitTargetNow(0.32, [0, 28], 0.6);
  assert.equal(engine.rhythmStreak, 1, 'Quick consecutive hit must trigger Rhythm Snap');
  assert.ok(engine.powers.energy >= 58, 'Perfect + multi-star + rhythm hit must grant bonus Fever energy');

  // Trigger Fever ignition!
  engine.powers.energy = 65;
  const beforeBonusSec = engine.powers.bonusSeconds;
  const beforeScore = engine.score;
  hitTargetNow(0.32, [0], 0.6);
  assert.ok(engine.powers.feverLeft > 0, 'Energy overflow must ignite Bloom Fever');
  assert.equal(engine.powers.bonusSeconds, beforeBonusSec + 1, 'Fever ignition must grant +1s bonus time');
  assert.ok(engine.score >= beforeScore + 200, 'Fever ignition must award +200 instant bonus');
  assert.ok(engine.callouts.some((c) => c.text === 'FEVER! 2×'), 'Fever ignition must show FEVER! 2× callout');

  // Verify Fever time bonus is capped cleanly at +2s
  engine.powers.feverLeft = 0;
  engine.powers.energy = 90;
  hitTargetNow(0.32, [0], 0.6);
  assert.equal(engine.powers.bonusSeconds, beforeBonusSec + 2, 'Second Fever grants +1s (total +2s)');
  engine.powers.feverLeft = 0;
  engine.powers.energy = 90;
  hitTargetNow(0.32, [0], 0.6);
  assert.equal(engine.powers.bonusSeconds, beforeBonusSec + 2, 'Third Fever must NOT exceed +2s cap');

  // Input must immediately clear hitStopTimer so controls never feel sluggish
  engine.hitStopTimer = 0.05;
  engine.handleHoldStart();
  assert.equal(engine.hitStopTimer, 0, 'Holding must immediately clear hit-stop');

  // Verify reducedMotion suppresses shake/hitStop/zoomPunch
  engine.save.reducedMotion = true;
  engine.hitStopTimer = 0;
  engine.zoomPunch = 0;
  engine.triggerHitStop(0.05);
  engine.triggerZoomPunch(0.06);
  assert.equal(engine.hitStopTimer, 0);
  assert.equal(engine.zoomPunch, 0);
  engine.dispose();
}
console.log('13. Rhythm Snap, Fever ignition bonus/time cap, ChainBeams & reduced-motion guards: OK');
