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
const C = loadTs('lib/pop-cascade/constants.ts');
const S = loadTs('lib/pop-cascade/sim.ts');

console.log('--- Pop Cascade Sim Unit Suite (Section 16) ---');

// 1. Determinism
{
  const simRun = (seed) => {
    const run = S.newRun(seed);
    const aims = [142, 198, 250, 178];
    const events = [];
    for (let d = 0; d < aims.length && run.state === 'aim'; d++) {
      S.drop(run, aims[d]);
      let popped = false;
      for (let f = 0; f < 60 * 30; f++) {
        S.step(run, 1 / 60);
        if (!popped && S.canPop(run) && run.bl[0] && run.bl[0].y > 260 && run.drop.lit >= 6) {
          S.pop(run);
          popped = true;
        }
        if (run.state !== 'fly' && run.state !== 'tally') break;
      }
      while (run.ev.length) events.push(run.ev.shift());
    }
    return { events, total: run.total, round: run.round, state: run.state };
  };
  const a = simRun(777);
  const b = simRun(777);
  assert.deepEqual(a.events, b.events);
  assert.equal(a.total, b.total);
  assert.equal(a.round, b.round);
  assert.equal(a.state, b.state);
  console.log('1. Determinism (seed + inputs -> exact event stream): OK');
}

// 2. No stuck balls across 200 seeds
{
  const rand = S.mulberry(9001);
  for (let seed = 1; seed <= 200; seed++) {
    const run = S.newRun(seed * 17 + 3);
    const x = 24 + rand() * (336 - 24);
    assert.equal(S.drop(run, x), true);
    let ok = false;
    for (let f = 0; f < 40 * 60; f++) {
      S.step(run, 1 / 60);
      if (run.state === 'tally') {
        ok = true;
        break;
      }
    }
    assert.ok(ok, `Seed ${seed} stuck before tally`);
  }
  console.log('2. No stuck balls (200 random drops -> tally < 40s): OK');
}

// 3. Peg geometry bounds & spacing
{
  for (let round = 1; round <= C.ROUNDS; round++) {
    const run = S.newRun(42 + round);
    for (let i = 1; i < round; i++) {
      run.state = 'clear';
      run.offer = ['wide', 'dbl', 'extra'];
      S.pick(run, 'extra');
    }
    for (const p of run.pegs) {
      assert.ok(p.x >= 34 && p.x <= 326, `Peg too close to wall x=${p.x}`);
    }
    for (let i = 0; i < run.pegs.length; i++) {
      for (let j = i + 1; j < run.pegs.length; j++) {
        const d = Math.hypot(run.pegs[i].x - run.pegs[j].x, run.pegs[i].y - run.pegs[j].y);
        assert.ok(d >= 2 * C.PR, `Pegs overlap dist=${d}`);
      }
    }
  }
  console.log('3. Peg geometry (bounds & minimum distance 2*PR): OK');
}

// 4. Chain cap <= 90
{
  const run = S.newRun(123);
  run.pegs = [];
  for (let i = 0; i < 110; i++) {
    run.pegs.push({
      x: 40 + (i % 10) * 28,
      y: 120 + Math.floor(i / 10) * 28,
      type: 'blue',
      lit: true,
      alive: true,
      wob: 0,
      q: false,
    });
  }
  S.drop(run, 180);
  run.relics.wide = 3;
  run.bl[0].x = 180;
  run.bl[0].y = 260;
  run.drop.lit = 110;
  for (const p of run.pegs) p.lit = true;
  assert.equal(S.pop(run), true);
  for (let f = 0; f < 60 * 10; f++) {
    S.step(run, 1 / 60);
    if (run.state !== 'fly') break;
  }
  const seen = Math.max(run.drop?.chainN ?? 0, run.tally?.chain ?? 0, run.stats.maxChain);
  assert.ok(seen <= C.CHAIN_CAP && seen === C.CHAIN_CAP, `Expected 90 cap, saw ${seen}`);
  console.log('4. Chain explosion hard cap (<= 90): OK');
}

// 5. Pop gating
{
  const run = S.newRun(55);
  assert.equal(S.canPop(run), false);
  assert.equal(S.pop(run), false);
  S.drop(run, 180);
  run.drop.lit = 2;
  assert.equal(S.canPop(run), false);
  run.drop.lit = 3;
  assert.equal(S.canPop(run), true);
  assert.equal(S.pop(run), true);
  assert.equal(S.canPop(run), false);
  console.log('5. Pop gating (lit < 3, popsMax, non-fly): OK');
}

// 6. Relic effects
{
  const extraRun = S.newRun(11);
  extraRun.relics.extra = 1;
  extraRun.state = 'clear';
  extraRun.offer = ['wide', 'dbl', 'bomb'];
  S.pick(extraRun, 'wide');
  assert.equal(extraRun.balls, 5);

  const r = S.newRun(12);
  r.relics.wide = 2;
  r.relics.dbl = 2;
  r.relics.orange = 1;
  r.relics.purple = 1;
  r.relics.chain = 1;
  r.relics.jack = 1;
  r.relics.lucky = 1;
  r.relics.bomb = 1;
  S.drop(r, 180);
  assert.equal(r.drop.popsMax, 3);
  r.drop.lit = 4;
  assert.equal(Math.round(S.popRadius(r)), Math.round((70 + 10) * 1.7));

  const sl = S.slots(r);
  assert.equal(sl[3].x1 - sl[3].x0, 48);
  assert.equal(sl[3].m, 15);

  r.pegs = Array.from({ length: 80 }, (_, idx) => ({
    x: 40 + (idx % 8) * 32,
    y: 120 + Math.floor(idx / 8) * 32,
    type: 'blue',
    lit: false,
    alive: true,
    wob: 0,
    q: false,
  }));
  r.state = 'tally';
  r.tally = { chips: 0, mult: 1, slot: 1, score: 0, lit: 0, chain: 0, pops: 0 };
  r.balls = 2;
  S.settle(r);
  assert.equal(r.pegs.filter((p) => p.type === 'orange').length, 9);
  assert.equal(r.pegs.filter((p) => p.type === 'purple').length, 4);
  assert.equal(r.pegs.filter((p) => p.type === 'green').length, 3);
  assert.equal(r.pegs.filter((p) => p.type === 'bomb').length, 3);

  const twinRun = S.newRun(19);
  twinRun.relics.twin = 1;
  S.drop(twinRun, 180);
  twinRun.pegs = [{ x: twinRun.bl[0].x, y: 120, type: 'orange', lit: false, alive: true, wob: 0, q: false }];
  for (let f = 0; f < 60 && twinRun.bl.length < 2; f++) S.step(twinRun, 1 / 60);
  assert.equal(twinRun.bl.length, 2);

  // Verify Orange Crush +25 on hit
  const ocRun = S.newRun(21);
  ocRun.relics.orange = 1;
  S.drop(ocRun, 180);
  ocRun.pegs = [{ x: ocRun.bl[0].x, y: 120, type: 'orange', lit: false, alive: true, wob: 0, q: false }];
  for (let f = 0; f < 60 && ocRun.drop.chips === 0; f++) S.step(ocRun, 1 / 60);
  assert.equal(ocRun.drop.chips, 25);

  console.log('6. Relic effects verified (all types & modifiers): OK');
}

// 7. Score formula
{
  const run = S.newRun(77);
  S.drop(run, 180);
  run.drop.chips = 37;
  run.drop.mult = 1.45;
  run.drop.slotSum = 3;
  run.bl.forEach((b) => (b.alive = false));
  run.drop.cq = [];
  S.step(run, 1 / 60);
  assert.equal(run.state, 'tally');
  assert.equal(run.tally.score, Math.floor(37 * 1.45 * 3));
  console.log('7. Score formula floor(chips * mult * slotSum) & mult precision: OK');
}

// 8. Round flow & victory/defeat
{
  const run = S.newRun(88);
  run.balls = 2;
  run.total = C.QUOTA[1] - 10;
  run.state = 'tally';
  run.tally = { chips: 10, mult: 1, slot: 2, score: 20, lit: 3, chain: 0, pops: 0 };
  S.settle(run);
  assert.equal(run.state, 'clear');
  assert.equal(run.gold, 2);
  const picked = run.offer[0];
  assert.equal(S.pick(run, picked), true);
  assert.equal(S.lv(run, picked), 1);
  assert.equal(run.round, 2);

  run.round = C.ROUNDS;
  run.state = 'clear';
  run.offer = ['extra', 'jack', 'chain'];
  assert.equal(S.pick(run, 'extra'), true);
  assert.equal(run.state, 'won');

  const loseRun = S.newRun(89);
  loseRun.balls = 0;
  loseRun.total = 100;
  loseRun.state = 'tally';
  loseRun.tally = { chips: 5, mult: 1, slot: 1, score: 5, lit: 1, chain: 0, pops: 0 };
  S.settle(loseRun);
  assert.equal(loseRun.state, 'dead');
  console.log('8. Round clear, gold conversion, round 8 victory & defeat: OK');
}

// 9. Reroll
{
  const run = S.newRun(99);
  run.state = 'clear';
  run.gold = 0;
  run.offer = ['twin', 'wide', 'dbl'];
  assert.equal(S.reroll(run), false);
  run.gold = 2;
  run.relics.twin = C.RMAX;
  run.relics.wide = C.RMAX;
  assert.equal(S.reroll(run), true);
  assert.equal(run.gold, 1);
  assert.equal(new Set(run.offer).size, 3);
  for (const id of run.offer) assert.ok(S.lv(run, id) < C.RMAX);
  console.log('9. Reroll (gold cost, empty guard, distinct non-maxed offer): OK');
}

console.log('All Pop Cascade unit tests passed.');
