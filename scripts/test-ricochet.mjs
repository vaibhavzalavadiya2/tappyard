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
    if (specifier.startsWith('@/')) {
      basePath = path.join(root, specifier.slice(2));
    } else if (specifier.startsWith('./') || specifier.startsWith('../')) {
      basePath = path.resolve(path.dirname(fromFile), specifier);
    } else {
      return null;
    }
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
    const localRequire = (specifier) => {
      const resolved = resolveTarget(specifier, absPath);
      return resolved ? loadTs(resolved) : require(specifier);
    };
    const fn = vm.runInThisContext(
      `(function(exports, require, module, __filename, __dirname) {\n${transpiled.outputText}\n})`,
      { filename: absPath }
    );
    fn(moduleObj.exports, localRequire, moduleObj, absPath, path.dirname(absPath));
    cache.set(absPath, moduleObj.exports);
    return moduleObj.exports;
  };
}

const loadTs = createTsLoader();
const { RICOCHET_CONFIG } = loadTs('game/ricochet/config.ts');
const levels = loadTs('game/ricochet/levels.ts');
const physics = loadTs('game/ricochet/physics.ts');

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`✅ PASS: ${name}`);
}

test('Daily RNG yields identical waves for identical date and different waves across dates', () => {
  const rngA1 = levels.createRicochetRng('daily', '2026-11-29');
  const rngA2 = levels.createRicochetRng('daily', '2026-11-29');
  const rngB = levels.createRicochetRng('daily', '2026-11-30');

  const waveA1 = levels.generateWaveRow(3, 1, 1, rngA1);
  const waveA2 = levels.generateWaveRow(3, 1, 1, rngA2);
  const waveB = levels.generateWaveRow(3, 1, 1, rngB);

  assert.deepEqual(waveA1, waveA2);
  assert.notDeepEqual(waveA1.newBlocks, waveB.newBlocks);
});

test('Aim angle clamping rejects overly flat downward drags and enforces minimum launch slope', () => {
  const flatRight = physics.normalizeAimDirection(210, 506, 400, 506, false);
  assert.equal(flatRight.valid, true);
  assert.ok(flatRight.dy < -0.18, `Expected minimum upward dy, got ${flatRight.dy}`);

  const invalidDown = physics.normalizeAimDirection(210, 506, 210, 540, false);
  assert.equal(invalidDown.valid, false);
});

test('Circle collision reflects cleanly off square blocks and 45-degree angled triangles', () => {
  const squareBlock = { id: 1, col: 3, row: 3, hp: 5, maxHp: 5, shape: 'square', hitFlash: 0 };
  const bounds = physics.getCellBounds(3, 3);
  const hitSquare = physics.testCircleBlockCollision(bounds.cx, bounds.y + bounds.h + 4, RICOCHET_CONFIG.BALL_RADIUS, squareBlock);
  assert.ok(hitSquare !== null, 'Expected circle overlap on square bottom face');
  assert.ok(hitSquare.ny > 0.8, `Expected downward normal, got ${hitSquare.ny}`);

  const triBlock = { id: 2, col: 3, row: 4, hp: 5, maxHp: 5, shape: 'tri-tl', hitFlash: 0 };
  const tBounds = physics.getCellBounds(3, 4);
  const hitTri = physics.testCircleBlockCollision(tBounds.cx + 4, tBounds.cy + 4, RICOCHET_CONFIG.BALL_RADIUS, triBlock);
  assert.ok(hitTri !== null, 'Expected circle overlap on tri-tl hypotenuse');
  assert.ok(hitTri.nx > 0.4 && hitTri.ny > 0.4, 'Expected diagonal (+x, +y) normal on tri-tl');
});

test('Bomb block detonation damages adjacent 3x3 blocks and clears pickups on row advance', () => {
  const ctx = {
    balls: [],
    blocks: [
      { id: 1, col: 3, row: 3, hp: 1, maxHp: 6, shape: 'bomb', hitFlash: 0 },
      { id: 2, col: 4, row: 3, hp: 5, maxHp: 5, shape: 'square', hitFlash: 0 },
      { id: 3, col: 1, row: 1, hp: 5, maxHp: 5, shape: 'square', hitFlash: 0 },
    ],
    pickups: [],
    particles: [],
    beams: [],
    shockwaves: [],
    callouts: [],
    firstLandingX: null,
    turnHits: 0,
  };
  const events = {
    hits: 0,
    shatters: 0,
    ballsCollected: 0,
    diamondsCollected: 0,
    lasersFired: 0,
    bombsDetonated: 0,
    firstLandingX: null,
  };

  physics.damageBlockAndHandleExplosion(ctx.blocks[0], 1, ctx, events);
  assert.equal(events.bombsDetonated, 1);
  assert.equal(ctx.blocks[1].hp, 0, 'Neighbor block should be destroyed by bomb splash');
  assert.equal(ctx.blocks[2].hp, 5, 'Distant block should stay untouched');

  const advanced = levels.advanceBoardDownOneRow(
    [{ id: 10, col: 0, row: 7, hp: 2, maxHp: 2, shape: 'square', hitFlash: 0 }],
    [{ id: 11, col: 1, row: 6, kind: 'laserH', triggered: true, hitFlash: 0 }]
  );
  assert.equal(advanced.gameOver, true, 'Row 7 advancing to Row 8 should trigger gameOver');
  assert.equal(advanced.pickups.length, 0, 'Triggered laser pickup should clear after turn');
});

test('Physics step recovers horizontally stalled balls and collects diamonds & +1 orbs', () => {
  const pBounds = physics.getCellBounds(2, 2);
  const ctx = {
    balls: [
      {
        x: 200,
        y: pBounds.cy,
        vx: RICOCHET_CONFIG.BALL_SPEED,
        vy: 1,
        returned: false,
        horizontalBounces: 4,
        triggeredPickups: new Set(),
      },
    ],
    blocks: [],
    pickups: [{ id: 99, col: 2, row: 2, kind: 'diamond', triggered: false, hitFlash: 0 }],
    particles: [],
    beams: [],
    shockwaves: [],
    callouts: [],
    firstLandingX: null,
    turnHits: 0,
  };

  // Place ball near diamond then bounce off wall
  ctx.balls[0].x = pBounds.cx;
  const ev1 = physics.stepRicochetPhysics(ctx, 0.016);
  assert.equal(ev1.diamondsCollected, 1);

  ctx.balls[0].x = RICOCHET_CONFIG.ARENA_W - 4;
  physics.stepRicochetPhysics(ctx, 0.016);
  assert.ok(ctx.balls[0].vy >= 95, `Expected horizontal lock recovery vy >= 95, got ${ctx.balls[0].vy}`);
});

console.log(`\n🎉 All ${passed} Neon Ricochet unit tests passed!`);
