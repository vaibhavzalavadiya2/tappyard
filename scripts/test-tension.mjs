import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const root = process.cwd();

function createTsLoader() {
  const cache = new Map();
  function resolveTarget(specifier, fromFile) {
    let basePath;
    if (specifier.startsWith('@/')) basePath = path.join(root, specifier.slice(2));
    else if (specifier.startsWith('./') || specifier.startsWith('../')) {
      basePath = path.resolve(path.dirname(fromFile), specifier);
    } else return null;
    for (const c of [basePath, `${basePath}.ts`, `${basePath}.tsx`]) {
      if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
    }
    throw new Error(`Cannot resolve "${specifier}" from ${fromFile}`);
  }
  return function loadTs(filePath) {
    const absPath = path.isAbsolute(filePath) ? filePath : path.join(root, filePath);
    if (cache.has(absPath)) return cache.get(absPath);
    const source = fs.readFileSync(absPath, 'utf8');
    const transpiled = ts.transpileModule(source, {
      fileName: absPath,
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        esModuleInterop: true,
        strict: true,
      },
    });
    const moduleObj = { exports: {} };
    cache.set(absPath, moduleObj.exports);
    const fn = vm.runInThisContext(
      `(function(exports, require, module, __filename, __dirname) {\n${transpiled.outputText}\n})`,
      { filename: absPath }
    );
    fn(
      moduleObj.exports,
      (spec) => {
        const res = resolveTarget(spec, absPath);
        return res ? loadTs(res) : require(spec);
      },
      moduleObj,
      absPath,
      path.dirname(absPath)
    );
    return moduleObj.exports;
  };
}

const loadTs = createTsLoader();
const { TENSION_CONFIG, BALL_SPECS } = loadTs('lib/games/tension/config.ts');
const {
  advanceBallStep,
  checkRibbonCatch,
  checkTargetHit,
  clampPull,
  computeLaunchVelocity,
  computeShotPoints,
  createRibbon,
  getCaughtBallPosition,
  getDifficultyAtElapsed,
  predictTrajectoryPoints,
  spawnFallingBall,
  spawnTargetForElapsed,
  stepRibbonSpring,
} = loadTs('lib/games/tension/physics.ts');

console.log('--- TENSION Automated Physics & Scoring Suite ---');

// 1. Directional launch & clamping
{
  const leftPull = computeLaunchVelocity(-60, 80, 'normal');
  assert.ok(leftPull.vx > 0, 'Pulling left must launch right (+vx)');
  assert.ok(leftPull.vy < 0, 'Launch must travel upward (-vy)');

  const rightPull = computeLaunchVelocity(60, 80, 'normal');
  assert.ok(rightPull.vx < 0, 'Pulling right must launch left (-vx)');

  const weakPull = computeLaunchVelocity(0, 20, 'normal');
  const strongPull = computeLaunchVelocity(0, 120, 'normal');
  assert.ok(Math.abs(strongPull.vy) > Math.abs(weakPull.vy), 'Farther pull increases launch speed');

  const clamped = clampPull(250, -30);
  assert.equal(clamped.pullX, TENSION_CONFIG.PHYSICS.maxPullX);
  assert.equal(clamped.pullY, 0);
}
console.log('1. Launch direction, power scaling & pull clamping: OK');

// 2. Exact trajectory prediction vs live fixed-timestep flight agreement (with wall bounce)
{
  const ribbon = createRibbon();
  ribbon.x = 180;
  ribbon.pullX = 90; // strong left launch -> bounces off left wall
  ribbon.pullY = 95;

  const pred = predictTrajectoryPoints(ribbon, 'bouncy', 40);
  assert.ok(pred.length > 10);
  assert.ok(pred.some((p) => p.bounced), 'Strong angled pull should predict a wall bounce');

  const start = getCaughtBallPosition(ribbon, 'bouncy');
  const vel = computeLaunchVelocity(ribbon.pullX, ribbon.pullY, 'bouncy');
  const live = {
    x: start.x,
    y: start.y,
    vx: vel.vx,
    vy: vel.vy,
    r: BALL_SPECS.bouncy.radius,
    wallBounces: 0,
  };
  const dt = TENSION_CONFIG.PHYSICS.trajectoryDt / 2;
  for (let i = 0; i < pred.length; i++) {
    advanceBallStep(live, 'bouncy', dt);
    advanceBallStep(live, 'bouncy', dt);
    assert.ok(Math.abs(live.x - pred[i].x) < 1e-6, `Step ${i} X mismatch`);
    assert.ok(Math.abs(live.y - pred[i].y) < 1e-6, `Step ${i} Y mismatch`);
  }
}
console.log('2. Predicted trajectory matches live wall-bounce physics 100%: OK');

// 3. Ribbon catch, spring recoil damping & target hit detection
{
  const ribbon = createRibbon();
  const ball = spawnFallingBall(1, 0, () => 0.5);
  ball.x = ribbon.x;
  ball.y = ribbon.y + 2;
  ball.vy = 140;
  assert.equal(checkRibbonCatch(ball, ribbon.y - 10, ribbon), true);

  ball.x = ribbon.x + 120;
  assert.equal(checkRibbonCatch(ball, ribbon.y - 10, ribbon), false);

  ribbon.recoilY = 30;
  for (let i = 0; i < 180; i++) stepRibbonSpring(ribbon, 1 / 60, false);
  assert.ok(Math.abs(ribbon.recoilY) < 0.25, 'Ribbon spring must damp smoothly to rest');

  const target = spawnTargetForElapsed(0, null, () => 0.5);
  ball.x = target.x;
  ball.y = target.y;
  const centerHit = checkTargetHit(ball, target);
  assert.deepEqual(centerHit, { hit: true, perfect: true });

  ball.x = target.x + target.r + ball.r - 2;
  const edgeHit = checkTargetHit(ball, target);
  assert.deepEqual(edgeHit, { hit: true, perfect: false });
}
console.log('3. Ribbon catch bounds, damped spring & target/perfect collision: OK');

// 4. Scoring, combo cap (5x), wall bounce bonus & difficulty stages
{
  const s1 = computeShotPoints({ perfect: false, wallBounces: 0, combo: 0 });
  assert.deepEqual(s1, { points: 100, nextCombo: 1 });

  const s5 = computeShotPoints({ perfect: true, wallBounces: 1, combo: 5 });
  assert.deepEqual(s5, { points: (150 + 50) * 5, nextCombo: 5 });

  assert.deepEqual(getDifficultyAtElapsed(5).allowedVariants, ['normal']);
  assert.ok(getDifficultyAtElapsed(20).moveAmpX > 0);
  assert.ok(getDifficultyAtElapsed(35).allowedVariants.includes('heavy'));
  assert.ok(getDifficultyAtElapsed(50).targetRadius < getDifficultyAtElapsed(5).targetRadius);
}
console.log('4. Scoring, combo multiplier cap, bank bonus & 0-60s difficulty curve: OK');
console.log('ALL TENSION AUTOMATED TESTS PASSED!');
