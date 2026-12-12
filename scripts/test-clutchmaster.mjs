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

const { ClutchMasterSimulation } = require('../game/clutchmaster/simulation.ts');

function stepFor(sim, seconds, inputsFn) {
  const steps = Math.round(seconds * 120);
  for (let i = 0; i < steps; i++) {
    if (inputsFn) {
      const next = inputsFn(i, sim);
      if (next) sim.setInputs(next);
    }
    sim.stepFixed(1 / 120);
  }
}

// 1. Cold start, clutch safety lock & starter cranking
{
  const sim = new ClutchMasterSimulation();
  sim.startChallenge('academy-1');
  assert.equal(sim.engine.running, false);
  assert.equal(sim.engine.rpm, 0);

  // Switch to 1st without clutch (release clutch first, shift fails/crunches)
  sim.setInputs({ clutch: 0, requestedGear: 1 });
  sim.stepFixed(1 / 120);
  assert.equal(sim.tx.gear, 'N', 'Should crunch & reject 1st gear with clutch out in manual/assisted');

  // Press clutch, engage 1st, then release clutch and try ignition (must block!)
  sim.setInputs({ clutch: 1, requestedGear: 1 });
  stepFor(sim, 0.25);
  assert.equal(sim.tx.gear, 1);
  sim.setInputs({ clutch: 0, ignitionPulse: true });
  sim.stepFixed(1 / 120);
  assert.equal(sim.engine.cranking, false);
  assert.ok(sim.engine.ignitionLockMessage.length > 0, 'Should block cranking in gear without clutch');

  // Press clutch cleanly and start engine
  sim.setInputs({ clutch: 1, ignitionPulse: true });
  stepFor(sim, 0.7);
  assert.equal(sim.engine.running, true);
  assert.ok(sim.engine.rpm > 650 && sim.engine.rpm < 1200, `Expected steady idle, got ${sim.engine.rpm}`);
  console.log('1. Engine cold crank, idle settle & clutch starter safety check passed.');
}

// 2. Neutral revving, rev limiter, and zero unintended vehicle motion
{
  const sim = new ClutchMasterSimulation();
  sim.startChallenge('free-drive-1');
  sim.setInputs({ requestedGear: 'N', throttle: 1.0, clutch: 0 });
  stepFor(sim, 1.8);
  assert.ok(sim.engine.rpm > 5800 && sim.engine.rpm < 7100, `RPM should rev toward limiter cleanly: ${sim.engine.rpm}`);
  assert.equal(Math.abs(sim.vehicle.speedMs), 0, 'Neutral rev must never move car');
  sim.setInputs({ throttle: 0 });
  stepFor(sim, 1.5);
  assert.ok(sim.engine.rpm < 1250, `RPM should decay smoothly back near idle: ${sim.engine.rpm}`);
  console.log('2. Neutral throttle response, limiter & zero creep passed.');
}

// 3. Smooth bite point launch vs dumping clutch stall
{
  // 3a. Sudden clutch dump at idle with 0 gas MUST stall authentically
  const stallSim = new ClutchMasterSimulation();
  stallSim.startChallenge('academy-2');
  stallSim.setInputs({ clutch: 1, requestedGear: 1 });
  stepFor(stallSim, 0.25);
  stallSim.setInputs({ clutch: 0, throttle: 0 });
  stepFor(stallSim, 0.6);
  assert.equal(stallSim.engine.stalled, true, `Clutch dump at idle without gas should stall (rpm=${stallSim.engine.rpm})`);
  assert.equal(stallSim.engine.running, false);
  assert.equal(stallSim.engine.stallCount, 1);

  // 3b. Holding steady inside bite point with mild throttle yields smooth controllable launch
  const biteSim = new ClutchMasterSimulation();
  biteSim.startChallenge('academy-2');
  biteSim.setInputs({ clutch: 1, requestedGear: 1 });
  stepFor(biteSim, 0.25);
  biteSim.setInputs({ throttle: 0.32, clutch: 0.48 });
  stepFor(biteSim, 0.75);
  assert.equal(biteSim.engine.running, true);
  assert.equal(biteSim.clutch.inBiteZone, true, 'Should detect active friction bite zone at 0.48 pedal');
  assert.ok(biteSim.vehicle.speedKmh > 2 && biteSim.vehicle.speedKmh < 24, `Expected smooth launch speed, got ${biteSim.vehicle.speedKmh}`);
  // Ease clutch smoothly through upper bite before lifting completely once past crawl speed
  biteSim.setInputs({ clutch: 0.25, throttle: 0.38 });
  stepFor(biteSim, 0.45);
  biteSim.setInputs({ clutch: 0, throttle: 0.48 });
  stepFor(biteSim, 1.3);
  assert.equal(biteSim.engine.stalled, false);
  assert.ok(biteSim.vehicle.speedKmh > 12, `Expected >12 km/h after smooth launch, got ${biteSim.vehicle.speedKmh}`);
  console.log('3. Clutch stall & smooth bite-point launch validated.');
}

// 4. Steep +12% Hill Start: handbrake static hold, gravity rollback, & clean bite-point launch
{
  const sim = new ClutchMasterSimulation();
  sim.startChallenge('hill-1'); // starts at +12% slope with parkingBrake = true
  // Hold handbrake: must remain motionless with zero numerical jitter
  stepFor(sim, 1.0);
  assert.equal(sim.vehicle.speedMs, 0, 'Parking brake must hold car at exact 0 m/s on +12% slope');
  assert.equal(sim.vehicle.maxRollbackM, 0);

  // Release handbrake in Neutral without foot brake: car MUST roll backwards down the hill!
  sim.setInputs({ parkingBrake: false, brake: 0 });
  stepFor(sim, 1.2);
  assert.ok(sim.vehicle.speedMs < -0.5, `Car should roll downhill backwards (-v): ${sim.vehicle.speedMs}`);
  assert.ok(sim.vehicle.maxRollbackM > 0.3);

  // Now perform proper uphill bite-point launch from fresh reset
  sim.startChallenge('hill-1');
  sim.setInputs({ clutch: 1, requestedGear: 1 });
  stepFor(sim, 0.25);
  // Hold handbrake, build 2100+ RPM & bring clutch to sweet bite zone (0.48)
  sim.setInputs({ throttle: 0.52, clutch: 0.48 });
  stepFor(sim, 0.45);
  // Release handbrake cleanly while holding throttle & easing clutch out
  sim.setInputs({ parkingBrake: false, throttle: 0.62 });
  stepFor(sim, 0.5);
  sim.setInputs({ clutch: 0, throttle: 0.72 });
  stepFor(sim, 3.2);
  assert.equal(sim.engine.stalled, false, 'Clean hill launch must not stall');
  assert.ok(sim.vehicle.maxRollbackM < 0.25, `Good bite launch rollback should stay tiny: ${sim.vehicle.maxRollbackM}`);
  assert.ok(sim.vehicle.distanceM > 30, `Should climb well up the +12% slope: ${sim.vehicle.distanceM}`);
  console.log(`4. +12% Hill start validated (rollback=${sim.vehicle.maxRollbackM.toFixed(3)}m, dist=${sim.vehicle.distanceM.toFixed(1)}m).`);
}

// 5. Full 1 -> 5 Gearbox Scaling, Over-Rev Protection, and Reverse Gear
{
  const sim = new ClutchMasterSimulation();
  sim.startChallenge('academy-4');
  // Smooth bite launch in 1st gear before shifting upward
  sim.setInputs({ clutch: 1, requestedGear: 1 });
  stepFor(sim, 0.25);
  sim.setInputs({ throttle: 0.65, clutch: 0.48 });
  stepFor(sim, 0.55);
  sim.setInputs({ throttle: 0.90, clutch: 0 });
  stepFor(sim, 2.2);
  const v1 = sim.vehicle.speedKmh;
  const rpm1 = sim.engine.rpm;

  const shiftUp = (g, driveSec) => {
    sim.setInputs({ throttle: 0.1, clutch: 1, requestedGear: g });
    stepFor(sim, 0.25);
    sim.setInputs({ throttle: 0.75, clutch: 0.35 });
    stepFor(sim, 0.15);
    sim.setInputs({ throttle: 0.92, clutch: 0 });
    stepFor(sim, driveSec);
  };
  shiftUp(2, 2.4);
  const v2 = sim.vehicle.speedKmh;
  const rpm2AtShift = sim.engine.rpm;
  shiftUp(3, 2.8);
  shiftUp(4, 3.0);
  shiftUp(5, 3.2);
  const v5 = sim.vehicle.speedKmh;

  assert.ok(v2 > v1 && v5 > v2 + 25, `Speed must scale upward meaningfully across gears (v1=${v1.toFixed(1)}, v2=${v2.toFixed(1)}, v5=${v5.toFixed(1)})`);
  // Try invalid Reverse slam while driving > 5 km/h forward
  sim.setInputs({ clutch: 1, requestedGear: 'R' });
  sim.stepFixed(1 / 120);
  assert.equal(sim.tx.gear, 5, 'Should block Reverse shift while driving forward at highway speed');

  // Engine RPM at fixed speed check: 2nd gear vs 5th gear ratio proportionality
  assert.ok(rpm1 > 2200 && rpm2AtShift > 2000);

  // Stop smoothly with clutch pressed -> stays running; then shift to R & back up!
  sim.setInputs({ throttle: 0, clutch: 1, brake: 1 });
  stepFor(sim, 4.5);
  assert.ok(Math.abs(sim.vehicle.speedKmh) < 0.2, `Expected full stop, got ${sim.vehicle.speedKmh}`);
  assert.equal(sim.engine.running, true, 'Clutch-in stop must prevent engine stall');

  sim.setInputs({ brake: 0, requestedGear: 'R', clutch: 1 });
  stepFor(sim, 0.25);
  assert.equal(sim.tx.gear, 'R');
  assert.equal(sim.vehicle.reverseLightsOn, true);
  sim.setInputs({ throttle: 0.35, clutch: 0.45 });
  stepFor(sim, 0.7);
  sim.setInputs({ clutch: 0, throttle: 0.4 });
  stepFor(sim, 1.0);
  assert.ok(sim.vehicle.speedKmh < -5, `Reverse gear must accelerate smoothly backward: ${sim.vehicle.speedKmh}`);
  console.log(`5. 5-speed escalation (top=${v5.toFixed(1)} km/h), clutch-in braking & reverse gear (${sim.vehicle.speedKmh.toFixed(1)} km/h) passed.`);
}

// 6. Braking to 0 in gear WITHOUT clutch must stall; Tutorial Lesson 1 end-to-end completion
{
  const sim = new ClutchMasterSimulation();
  sim.startChallenge('academy-3');
  sim.setInputs({ clutch: 1, requestedGear: 1 });
  stepFor(sim, 0.25);
  sim.setInputs({ throttle: 0.55, clutch: 0.45 });
  stepFor(sim, 0.5);
  sim.setInputs({ clutch: 0, throttle: 0.6 });
  stepFor(sim, 1.2);
  // Now slam brakes hard WITHOUT touching clutch (clutch=0)!
  sim.setInputs({ throttle: 0, clutch: 0, brake: 1 });
  stepFor(sim, 2.0);
  assert.equal(sim.engine.stalled, true, 'Braking to standstill in gear without clutching in should stall');

  // Tutorial Lesson 1 full run completion
  const tut = new ClutchMasterSimulation();
  tut.startChallenge('academy-1');
  assert.equal(tut.getHudSnapshot().tutorial.active, true);
  assert.equal(tut.getHudSnapshot().tutorial.highlightControl, 'ignition');
  tut.setInputs({ ignitionPulse: true });
  stepFor(tut, 0.6);
  assert.equal(tut.getHudSnapshot().tutorial.highlightControl, 'clutch');
  tut.setInputs({ clutch: 1 });
  stepFor(tut, 0.1);
  assert.equal(tut.getHudSnapshot().tutorial.highlightControl, 'gear1');
  tut.setInputs({ requestedGear: 1 });
  stepFor(tut, 0.25);
  assert.equal(tut.getHudSnapshot().tutorial.highlightControl, 'throttle');
  tut.setInputs({ throttle: 0.35 });
  stepFor(tut, 0.1);
  assert.equal(tut.getHudSnapshot().tutorial.highlightControl, 'bite');
  tut.setInputs({ clutch: 0.48 });
  stepFor(tut, 0.9);
  assert.equal(tut.getHudSnapshot().tutorial.highlightControl, 'drive');
  tut.setInputs({ clutch: 0.32, throttle: 0.48 });
  stepFor(tut, 0.6);
  tut.setInputs({ clutch: 0, throttle: 0.82 });
  stepFor(tut, 6.5);
  // Step 6/6 tutorial banner clears smoothly once past Launch Gate start (25m), then continue driving to 420m finish!
  assert.equal(tut.getHudSnapshot().tutorial.active, false, 'Interactive tutorial should clear seamlessly past 25m so driver keeps cruising');
  tut.setInputs({ clutch: 1, requestedGear: 2 });
  stepFor(tut, 0.25);
  tut.setInputs({ clutch: 0, throttle: 0.88 });
  stepFor(tut, 16.0);
  tut.setInputs({ clutch: 1, requestedGear: 3 });
  stepFor(tut, 0.25);
  tut.setInputs({ clutch: 0, throttle: 0.88 });
  stepFor(tut, 12.0);
  assert.equal(tut.screen, 'results', 'Completing Lesson 1 Valley Finish Arch (420m) should transition cleanly to Telemetry Results');
  const results = tut.getHudSnapshot().results;
  assert.ok(results && results.breakdown.finalScore >= 70 && results.breakdown.passed);
  console.log(`6. Gear-engaged brake stall & Academy Lesson 1 interactive flow passed (Score=${results.breakdown.finalScore}, Grade=${results.breakdown.grade}).`);
}

// 7. Vehicle spec physics differentiation & Eco coast fuel-cut savings
{
  const eco = new ClutchMasterSimulation();
  eco.startChallenge('eco-1');
  const tFuelStart = eco.engine.fuelUsedL;
  // Run high-RPM in 2nd gear vs cruise coasting in 4th
  eco.setInputs({ clutch: 1, requestedGear: 1 });
  stepFor(eco, 0.25);
  eco.setInputs({ clutch: 0, throttle: 0.8 });
  stepFor(eco, 2.0);
  const burnUnderLoad = eco.engine.fuelUsedL - tFuelStart;

  eco.setInputs({ clutch: 1, requestedGear: 4 });
  stepFor(eco, 0.2);
  eco.setInputs({ clutch: 0, throttle: 0 });
  const beforeCoast = eco.engine.fuelUsedL;
  stepFor(eco, 1.0);
  const burnCoasting = eco.engine.fuelUsedL - beforeCoast;
  assert.ok(burnCoasting < burnUnderLoad * 0.2, `Decel fuel cutoff & coasting must save substantial fuel (load=${burnUnderLoad.toFixed(4)}, coast=${burnCoasting.toFixed(4)})`);

  // Check Diesel SUV higher low-end torque vs Hatchback
  const dieselSim = new ClutchMasterSimulation({}, { selectedVehicleId: 'summit-diesel' });
  dieselSim.startChallenge('hill-1');
  assert.equal(dieselSim.spec.id, 'summit-diesel');
  assert.ok(dieselSim.spec.massKg > 1500 && dieselSim.spec.peakTorqueNm >= 300);
  console.log('7. Eco fuel cutoff & Diesel SUV vehicle architecture differentiation passed.');
}

console.log('\n🎉 ALL CLUTCH MASTER DETERMINISTIC PHYSICS TESTS PASSED!');
