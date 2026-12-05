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
      { filename: absPath },
    );
    fn(
      moduleObj.exports,
      (spec) => {
        const res = resolveTarget(spec, absPath);
        return res ? loadTs(res) : require(spec);
      },
      moduleObj,
      absPath,
      path.dirname(absPath),
    );
    return moduleObj.exports;
  };
}

const loadTs = createTsLoader();
const { PATANG_CONFIG } = loadTs('lib/games/patang/config.ts');
const { LEVELS } = loadTs('lib/games/patang/levels.ts');
const {
  createInitialSimulation,
  inZone,
  isUttarayanSpecialActive,
  markerAt,
  segHit,
  starsFor,
  stepPatangSimulation,
  triggerKheench,
} = loadTs('lib/games/patang/logic.ts');

console.log('--- Patang Unit & Duel Model Suite ---');

// 1. segHit: cross, parallel, miss, endpoint
{
  const cross = segHit(0, 0, 10, 10, 0, 10, 10, 0);
  assert.deepEqual(cross, { x: 5, y: 5 });
  assert.equal(segHit(0, 0, 10, 0, 0, 5, 10, 5), null, 'parallel segments should not intersect');
  assert.equal(segHit(0, 0, 4, 4, 5, 10, 10, 5), null, 'missed segments should return null');
  assert.deepEqual(segHit(0, 0, 10, 10, 10, 10, 20, 0), { x: 10, y: 10 }, 'endpoint intersection');
}
console.log('1. segHit (cross, parallel, miss, endpoint): OK');

// 2. markerAt, inZone, starsFor
{
  for (let t = 0; t <= 20; t += 0.11) {
    const m = markerAt(t, 2.6);
    assert.ok(m >= 0 && m <= 1, `markerAt out of range: ${m}`);
  }
  assert.equal(inZone(0.5, 0.5, 0.3), true);
  assert.equal(inZone(0.649, 0.5, 0.3), true);
  assert.equal(inZone(0.66, 0.5, 0.3), false);

  assert.equal(starsFor(100), 3);
  assert.equal(starsFor(70), 3);
  assert.equal(starsFor(69), 2);
  assert.equal(starsFor(40), 2);
  assert.equal(starsFor(39), 1);
  assert.equal(starsFor(0), 1);
}
console.log('2. markerAt, inZone & starsFor thresholds: OK');

// 3. Level data validation & seasonal banner window
{
  assert.ok(LEVELS.length >= 3 && LEVELS.length <= PATANG_CONFIG.MAX_LEVELS);
  for (const lvl of LEVELS) {
    assert.ok(lvl.id > 0 && lvl.name && lvl.who && lvl.line && lvl.win);
    assert.ok(lvl.zone >= 0.2 && lvl.zone <= 0.45, `zone out of range on level ${lvl.id}`);
    assert.ok(lvl.speed >= 1.5 && lvl.speed <= 4.0, `speed out of range on level ${lvl.id}`);
    assert.ok(lvl.rivals.length >= 1);
    for (const r of lvl.rivals) {
      assert.ok(r.ax > 0 && r.ax < PATANG_CONFIG.LOGICAL_WIDTH, 'anchor inside canvas');
      assert.ok(r.S >= 50 && r.S <= 180, 'rival strength in range');
      assert.ok(r.aggr >= 0.5 && r.aggr <= 1.5, 'rival aggr in range');
      assert.ok(r.hx > 0 && r.hx < PATANG_CONFIG.LOGICAL_WIDTH);
      assert.ok(r.hy > 20 && r.hy < PATANG_CONFIG.GY);
    }
  }
  assert.equal(isUttarayanSpecialActive(new Date(2026, 11, 31)), false);
  assert.equal(isUttarayanSpecialActive(new Date(2027, 0, 1)), true);
  assert.equal(isUttarayanSpecialActive(new Date(2027, 0, 15)), true);
  assert.equal(isUttarayanSpecialActive(new Date(2027, 0, 20)), true);
  assert.equal(isUttarayanSpecialActive(new Date(2027, 0, 21)), false);
}
console.log('3. Level validation & Uttarayan seasonal date window: OK');

// 4. Duel damage model: miss penalty vs hit damage, combo, scripted perfect player, never-presses resolution
{
  const sim = createInitialSimulation(LEVELS[1]);
  sim.duels = [{ rivalIndex: 0, hitPoint: { x: 200, y: 200 } }];
  sim.clock = 0; // marker = 0.5
  sim.zoneCenter = 0.5;
  const hitRes = triggerKheench(sim, () => 0.5);
  assert.deepEqual(hitRes, { acted: true, hit: true });
  assert.equal(sim.rivals[0].s, LEVELS[1].rivals[0].S - PATANG_CONFIG.KHEENCH_DAMAGE);
  assert.equal(sim.combo, 1);

  sim.cooldown = 0;
  sim.zoneCenter = 0.9; // out of zone when marker=0.5
  const missRes = triggerKheench(sim, () => 0.5);
  assert.deepEqual(missRes, { acted: true, hit: false });
  assert.equal(sim.player.s, PATANG_CONFIG.PLAYER_MAX_STRING - PATANG_CONFIG.DHEEL_PENALTY);
  assert.equal(sim.combo, 0);

  // Scripted perfect player beats all 3 levels
  for (const lvl of LEVELS) {
    const s = createInitialSimulation(lvl);
    let entered = null;
    for (let i = 0; i < 60 * 30; i++) {
      const aliveRival = s.rivals.find((r) => r.alive);
      if (aliveRival) {
        s.target.x = Math.min(338, Math.max(22, aliveRival.spec.ax + 34));
        s.target.y = Math.min(320, Math.max(54, aliveRival.y + 42));
      }
      const ev = stepPatangSimulation(s, 1 / 60, () => 0.5);
      if (s.duels.length > 0 && s.cooldown <= 0) {
        const m = markerAt(s.clock, s.level.speed);
        if (inZone(m, s.zoneCenter, s.level.zone)) {
          triggerKheench(s, () => 0.5);
        }
      }
      if (ev.enteredResult) {
        entered = ev.enteredResult;
        break;
      }
    }
    assert.equal(entered, 'win', `Perfect player should win level ${lvl.id}`);
    assert.ok(starsFor(Math.round(s.player.s)) >= 2, `Expected >=2 stars on level ${lvl.id}`);
  }

  // Never-presses player: verifies no stalemate on any level and explicit loss on Levels 2 & 3
  for (const lvl of LEVELS) {
    const s = createInitialSimulation(lvl);
    let entered = null;
    for (let i = 0; i < 60 * 40; i++) {
      const aliveRival = s.rivals.find((r) => r.alive);
      if (aliveRival) {
        s.target.x = Math.min(338, Math.max(22, aliveRival.spec.ax + 30));
        s.target.y = Math.min(320, Math.max(54, aliveRival.y + 50));
      }
      const ev = stepPatangSimulation(s, 1 / 60, () => 0.5);
      if (ev.enteredResult) {
        entered = ev.enteredResult;
        break;
      }
    }
    assert.ok(entered === 'win' || entered === 'lose', `Level ${lvl.id} must not stalemate`);
    if (lvl.id >= 2) {
      assert.equal(entered, 'lose', `Never-presses player must lose level ${lvl.id}`);
    }
  }
}
console.log('4. Duel damage, perfect player wins & passive no-stalemate resolution: OK');
console.log('All Patang unit tests passed.');
