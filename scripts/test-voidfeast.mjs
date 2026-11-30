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
    return moduleObj.exports;
  };
}

const loadTs = createTsLoader();
const { VOID_FEAST_CONFIG } = loadTs('game/voidfeast/config.ts');
const { updateDailyStreakValue } = loadTs('game/beltsort/logic.ts');
const {
  buildVoidFeastShareText,
  canSwallowItem,
  clampHolePosition,
  computeCityClearBonus,
  computeGrowthTargetRadius,
  computeHungerDrain,
  createVoidFeastRng,
  evaluateBombHit,
  evaluateSwallow,
  formatZoneEmojiGrid,
  generateCityLayout,
  getZoneStatuses,
  simulateNearestEdibleBot,
} = loadTs('game/voidfeast/logic.ts');

// 1. Seeded city generation is deterministic across runs & distinct across dates
{
  const cityA = generateCityLayout(createVoidFeastRng('daily', '2026-11-30'));
  const cityB = generateCityLayout(createVoidFeastRng('daily', '2026-11-30'));
  const cityC = generateCityLayout(createVoidFeastRng('daily', '2026-12-01'));

  assert.deepEqual(cityA.items, cityB.items);
  assert.deepEqual(cityA.bombs, cityB.bombs);
  assert.notDeepEqual(cityA.items, cityC.items);
  assert.ok(cityA.items.length >= 50, 'City should generate plentiful items');
  assert.equal(cityA.bombs.length, VOID_FEAST_CONFIG.SPAWN.counts.bomb);
  assert.equal(cityA.items.filter((i) => i.golden).length, 1, 'Exactly one Golden Feast orb');
  console.log('✅ PASS: Daily City seeded generation is deterministic and contains Golden Feast');
}

// 2. Non-overlapping spacing (>= 3px gap), guided starter gems & bomb start clearance (>= 120px)
{
  const city = generateCityLayout(createVoidFeastRng('daily', '2026-11-30'));
  const allPlaced = [...city.items, ...city.bombs];
  for (let i = 0; i < allPlaced.length; i++) {
    for (let j = i + 1; j < allPlaced.length; j++) {
      const a = allPlaced[i];
      const b = allPlaced[j];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      assert.ok(
        dist >= a.r + b.r + VOID_FEAST_CONFIG.SPAWN.itemGapPx - 0.15,
        `Items ${i} and ${j} overlap: dist=${dist}, req=${a.r + b.r + 3}`
      );
    }
  }

  const { startX, startY } = VOID_FEAST_CONFIG.WORLD;
  for (const bomb of city.bombs) {
    const d = Math.hypot(bomb.x - startX, bomb.y - startY);
    assert.ok(d >= VOID_FEAST_CONFIG.BOMB.minStartDist, `Bomb too close to start: ${d}`);
  }

  const guidedNearby = city.items.filter((it) => {
    const d = Math.hypot(it.x - startX, it.y - startY);
    return !it.golden && it.kind === 'gem' && d >= 58 && d <= 102;
  });
  assert.ok(guidedNearby.length >= 3, `Expected 3 starter gems 60..100px from start, got ${guidedNearby.length}`);
  console.log('✅ PASS: Zero overlaps (3px gap), bombs >= 120px from start, and 3 starter gems placed');
}

// 3. Swallow rule, growth formula & clamping inside world bounds
{
  assert.equal(canSwallowItem(100, 100, 16, { x: 105, y: 105, r: 16 }), true);
  assert.equal(canSwallowItem(100, 100, 16, { x: 100, y: 100, r: 16.84 }), true);
  assert.equal(canSwallowItem(100, 100, 16, { x: 100, y: 100, r: 24 }), false);
  assert.equal(canSwallowItem(100, 100, 16, { x: 114, y: 100, r: 8 }), false); // > 0.8 * 16 = 12.8

  const grown = computeGrowthTargetRadius(16, 16);
  const expected = Math.sqrt(16 * 16 + 0.3 * 16 * 16);
  assert.ok(Math.abs(grown - expected) < 1e-6);
  assert.equal(computeGrowthTargetRadius(111.5, 50), 112);

  const clampedTL = clampHolePosition(-50, -50, 20);
  const clampedBR = clampHolePosition(999, 999, 20);
  assert.equal(clampedTL.x, 7);
  assert.equal(clampedTL.y, 7);
  assert.equal(clampedBR.x, 360 - 7);
  assert.equal(clampedBR.y, 520 - 7);
  console.log('✅ PASS: Swallow predicate, area growth curve, and world clamping accurate');
}

// 4. Chain multiplier, hunger drain/refill, Golden Feast & Bomb penalty (never < 14 radius)
{
  const s1 = evaluateSwallow({
    item: { r: 10, colorIndex: 1, golden: false },
    currentChain: 0,
    lastColorIndex: null,
    currentTargetR: 16,
    currentHunger: 50,
  });
  assert.equal(s1.outcome.nextChain, 1);
  assert.equal(s1.outcome.multiplier, 1);
  assert.equal(s1.outcome.points, 20);
  assert.equal(s1.outcome.hungerRefill, 9);

  // Matching color increments chain -> x2, Golden Feast matches any color & x2 points + 40% hunger
  const s2 = evaluateSwallow({
    item: { r: 10, colorIndex: 1, golden: false },
    currentChain: s1.outcome.nextChain,
    lastColorIndex: s1.nextLastColor,
    currentTargetR: s1.outcome.nextTargetR,
    currentHunger: 50,
  });
  assert.equal(s2.outcome.nextChain, 2);
  assert.equal(s2.outcome.multiplier, 2);
  assert.equal(s2.outcome.points, 40);

  const g = evaluateSwallow({
    item: { r: 11, colorIndex: 3, golden: true },
    currentChain: 2,
    lastColorIndex: 1,
    currentTargetR: 20,
    currentHunger: 45,
  });
  assert.equal(g.outcome.nextChain, 3);
  assert.equal(g.outcome.multiplier, 3);
  assert.equal(g.outcome.points, Math.round(11 * 2) * 3 * 2);
  assert.equal(g.nextHunger, 85);

  // Non-matching resets to 1
  const reset = evaluateSwallow({
    item: { r: 10, colorIndex: 0, golden: false },
    currentChain: 5,
    lastColorIndex: 1,
    currentTargetR: 25,
    currentHunger: 98,
  });
  assert.equal(reset.outcome.nextChain, 1);
  assert.equal(reset.nextHunger, 100);

  // Hunger drain & Bomb shrink floor at 14
  assert.ok(Math.abs(computeHungerDrain(10, 1) - (5.5 + 0.9)) < 1e-6);
  const bSmall = evaluateBombHit(15, 10);
  assert.equal(bSmall.nextTargetR, 14);
  assert.equal(bSmall.nextHunger, 0);
  const bBig = evaluateBombHit(30, 50);
  assert.ok(Math.abs(bBig.nextTargetR - Math.sqrt(900 - 450)) < 1e-6);
  assert.equal(bBig.nextHunger, 32);
  console.log('✅ PASS: Chain multipliers, Golden Feast, hunger drain/refill & bomb floor >= 14');
}

// 5. End bonuses, 6x4 zone share grid & Daily streak logic
{
  assert.equal(computeCityClearBonus(40, 12.4), 40 * 5 + 124);

  const totals = new Array(24).fill(3);
  totals[0] = 0; // white empty
  const eaten = new Array(24).fill(0);
  eaten[1] = 2; // 66.7% -> >= 34% yellow? Wait: 2/3 = 0.6666 -> mid!
  eaten[2] = 3; // 100% -> high!
  eaten[3] = 1; // 33.3% -> < 34% -> low!
  const statuses = getZoneStatuses(totals, eaten);
  assert.equal(statuses[0], 'empty');
  assert.equal(statuses[1], 'mid');
  assert.equal(statuses[2], 'high');
  assert.equal(statuses[3], 'low');

  const grid = formatZoneEmojiGrid(totals, eaten);
  const lines = grid.split('\n');
  assert.equal(lines.length, 4);
  assert.ok(grid.startsWith('⬜🟨🟩⬛'));

  const share = buildVoidFeastShareText({
    dateStr: '2026-11-30',
    score: 840,
    size: 34,
    cityPct: 48,
    streak: 4,
    zoneTotals: totals,
    zoneEaten: eaten,
  });
  assert.ok(share.includes('Void Feast — Daily City 2026-11-30'));
  assert.ok(share.includes('Score: 840 | Size: 34 | City: 48%'));
  assert.ok(share.includes('https://tappyard.com/games/void-feast'));

  assert.deepEqual(updateDailyStreakValue('2026-11-30', null, 0), { streak: 1, lastDate: '2026-11-30' });
  assert.deepEqual(updateDailyStreakValue('2026-11-30', '2026-11-29', 3), { streak: 4, lastDate: '2026-11-30' });
  assert.deepEqual(updateDailyStreakValue('2026-11-30', '2026-11-30', 4), { streak: 4, lastDate: '2026-11-30' });
  assert.deepEqual(updateDailyStreakValue('2026-12-03', '2026-11-30', 4), { streak: 1, lastDate: '2026-12-03' });
  console.log('✅ PASS: End bonuses, 6x4 zone emoji share card & Daily streak calculation');
}

// 6. Acceptance Criterion: Simple nearest-edible bot survives >= 30s & eats >= 5 items in first 10s
{
  const testDates = ['2026-11-30', '2026-12-01', '2026-12-02'];
  const results = testDates.map((d) => ({
    date: d,
    ...simulateNearestEdibleBot('daily', d, 60),
  }));

  for (const r of results) {
    assert.ok(
      r.itemsEatenFirst10Sec >= 5,
      `Bot ate only ${r.itemsEatenFirst10Sec} items in first 10s on ${r.date}`
    );
    assert.ok(
      r.survivedSec >= 30 || r.endReason === 'cleared',
      `Bot starved early at ${r.survivedSec}s (< 30s) on ${r.date} (reason=${r.endReason})`
    );
  }
  console.log(
    `✅ PASS: Nearest-edible bot fairness across 3 seeds -> ${results
      .map((r) => `${r.date}: ${r.survivedSec}s (${r.itemsEatenFirst10Sec} in 10s, ${r.cityPct}% city, ${r.score} pts)`)
      .join(' | ')}`
  );
}

console.log('\n🎉 All 6 Void Feast unit & bot acceptance test suites passed!');
