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
const { JAM_OUT_CONFIG } = loadTs('lib/games/jam-out/config.ts');
const {
  buildOcc,
  generateBoardForMode,
  isFree,
  levelParams,
  getDailySeedString,
} = loadTs('lib/games/jam-out/generator.ts');
const {
  advanceComboOnClear,
  buildDailyShareText,
  computeBoardLayout,
  computeDailyStars,
  computeNextStreak,
  computeQuickStars,
  findFirstBlockingHit,
  getRecentWeekDates,
  resetComboState,
  tickComboTimer,
} = loadTs('lib/games/jam-out/logic.ts');

console.log('--- JAM OUT Automated Verification Suite ---');

// 1. Exact Board Layout geometry checks (Daily 9x12 -> cell 31, ox 41, oy 44; Quick L1 6x8 -> cell 46)
{
  const dailyLayout = computeBoardLayout(9, 12);
  assert.equal(dailyLayout.cell, 31);
  assert.equal(dailyLayout.ox, 41);
  assert.equal(dailyLayout.oy, 44);

  const l1Layout = computeBoardLayout(6, 8);
  assert.equal(l1Layout.cell, 46);
}
console.log('1. Board geometry (Daily 31/41/44 & Quick L1 46): OK');

// 2. Generator solvability for Daily + Quick Levels 1..12 over 300 seeds each (3,900 boards total!)
{
  let dailyInitialFreeSum = 0;
  let dailyInitialTotal = 0;
  const modesToCheck = [
    { label: 'daily', mode: 'daily', level: 1 },
    ...Array.from({ length: 12 }, (_, idx) => ({
      label: `quick-L${idx + 1}`,
      mode: 'quick',
      level: idx + 1,
    })),
  ];

  for (const cfg of modesToCheck) {
    for (let s = 0; s < 300; s++) {
      const seedStr = cfg.mode === 'daily' ? getDailySeedString(`2026-12-${String((s % 28) + 1).padStart(2, '0')}-${s}`) : `q-${cfg.level}-${s}`;
      const { pieces, C, R } = generateBoardForMode(cfg.mode, cfg.level, seedStr);

      assert.ok(pieces.length > 0, `${cfg.label} seed ${s} must produce pieces`);

      // Check zero overlaps + strict bounds
      const seenCells = new Set();
      for (const p of pieces) {
        assert.ok(p.cells.length >= 2 && p.cells.length <= 4, 'Piece length must be 2..4');
        for (const c of p.cells) {
          assert.ok(c.x >= 0 && c.x < C && c.y >= 0 && c.y < R, `Cell out of bounds (${c.x},${c.y}) in ${C}x${R}`);
          const key = `${c.x},${c.y}`;
          assert.ok(!seenCells.has(key), `Overlapping cell ${key} on ${cfg.label} seed ${s}`);
          seenCells.add(key);
        }
      }

      // Track initial free percentage on 9x12 daily
      if (cfg.mode === 'daily') {
        const occ0 = buildOcc(pieces, C, R);
        let free0 = 0;
        for (const p of pieces) {
          if (isFree(p, occ0, C, R)) free0++;
        }
        dailyInitialFreeSum += free0;
        dailyInitialTotal += pieces.length;
      }

      // Greedy solver verification
      const sim = pieces.map((p) => ({ ...p, alive: true }));
      let remaining = sim.length;
      while (remaining > 0) {
        const occ = buildOcc(sim, C, R);
        let clearedThisPass = 0;
        for (const p of sim) {
          if (p.alive && isFree(p, occ, C, R)) {
            p.alive = false;
            remaining--;
            clearedThisPass++;
          }
        }
        assert.ok(clearedThisPass > 0, `Unsolvable deadlock in ${cfg.label} seed ${s} with ${remaining} pieces left`);
      }
    }
  }

  // Same seed -> exact identical board determinism check
  const b1 = generateBoardForMode('daily', 1, 'jo-2026-12-02');
  const b2 = generateBoardForMode('daily', 1, 'jo-2026-12-02');
  assert.deepEqual(b1.pieces, b2.pieces, 'Same seed must produce identical board');

  const avgInitialFreePct = (dailyInitialFreeSum / dailyInitialTotal) * 100;
  assert.ok(
    avgInitialFreePct < 45,
    `9x12 daily average initial free share (${avgInitialFreePct.toFixed(1)}%) must be < 45%`
  );
  console.log(
    `2. 3,900 generated boards (300 seeds x Daily + L1..12) solved 100%, zero overlaps/OOB, Daily initially free avg: ${avgInitialFreePct.toFixed(1)}% (<45%): OK`
  );
}

// 3. Combo window logic, reset on bump/timeout, Stars rules, Share text & Streak boundaries
{
  let comboState = { combo: 0, timerSec: 0 };
  comboState = advanceComboOnClear(comboState);
  assert.equal(comboState.combo, 1);
  assert.equal(comboState.timerSec, JAM_OUT_CONFIG.TIMING.comboWindowSec);

  comboState = tickComboTimer(comboState, 0.8); // still inside 1.3s window
  comboState = advanceComboOnClear(comboState);
  assert.equal(comboState.combo, 2);

  comboState = tickComboTimer(comboState, 1.4); // expires
  assert.equal(comboState.combo, 0);
  assert.equal(comboState.timerSec, 0);

  comboState = advanceComboOnClear({ combo: 4, timerSec: 0.9 });
  assert.equal(comboState.combo, 5);
  comboState = resetComboState(); // bump resets combo
  assert.equal(comboState.combo, 0);

  // Stars rules
  assert.equal(computeDailyStars(0), 3);
  assert.equal(computeDailyStars(1), 3);
  assert.equal(computeDailyStars(2), 2);
  assert.equal(computeDailyStars(4), 2);
  assert.equal(computeDailyStars(5), 1);

  assert.equal(computeQuickStars(1), 1);
  assert.equal(computeQuickStars(2), 1);
  assert.equal(computeQuickStars(3), 2);
  assert.equal(computeQuickStars(5), 2);
  assert.equal(computeQuickStars(6), 3);

  // Share text exact formatting (12 per row)
  const tapLog = Array.from({ length: 14 }, (_, i) => (i === 11 || i === 13 ? 'bump' : 'clear'));
  const share = buildDailyShareText({
    dateStr: '2026-12-02',
    stars: 2,
    totalSeconds: 72.4,
    taps: 27,
    bumps: 3,
    tapLog,
  });
  const lines = share.split('\n');
  assert.equal(lines[0], 'TAPPYARD · Jam Out');
  assert.equal(lines[1], 'Daily 2026-12-02');
  assert.equal(lines[2], '★★☆ 1:12.4 · 27 taps · 3 bumps');
  assert.equal(lines[3], '🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟩🟥');
  assert.equal(lines[4], '🟩🟥');

  // Streak across day, month & year boundaries
  assert.equal(computeNextStreak(0, null, '2026-12-31'), 1);
  assert.equal(computeNextStreak(1, '2026-12-31', '2027-01-01'), 2);
  assert.equal(computeNextStreak(2, '2027-01-01', '2027-01-01'), 2); // same day replay keeps streak
  assert.equal(computeNextStreak(5, '2027-01-01', '2027-01-03'), 1); // missed day resets streak

  // Recent 7-day window crossing month/year boundary
  const week = getRecentWeekDates('2027-01-03');
  assert.equal(week.length, 7);
  assert.equal(week[0], '2026-12-28');
  assert.equal(week[6], '2027-01-03');

  // First blocking hit identification (cells go tail -> head in piece.dir)
  const testPieces = [
    { id: 0, cells: [{ x: 0, y: 1 }, { x: 1, y: 1 }], dir: 'R', color: 0, alive: true, bump: 0 },
    { id: 1, cells: [{ x: 3, y: 1 }, { x: 3, y: 0 }], dir: 'U', color: 1, alive: true, bump: 0 },
  ];
  const occ = buildOcc(testPieces, 6, 8);
  const hit = findFirstBlockingHit(testPieces[0], occ, 6, 8);
  assert.deepEqual(hit, { blockerId: 1, cell: { x: 3, y: 1 } });
  assert.equal(findFirstBlockingHit(testPieces[1], occ, 6, 8), null);
}
console.log('3. Combo window/reset, star rules, 12-per-row share format, blocker hit & streak boundaries: OK');
console.log('ALL JAM OUT AUTOMATED TESTS PASSED!');
