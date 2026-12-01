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
const { BENDROOM_CONFIG } = loadTs('game/bendroom/config.ts');
const {
  createPhysicsWorld,
  findClosestDraggableWallNode,
  beginWallDrag,
  updateWallDrag,
  releaseWallDrag,
  triggerSyntheticWallShot,
  stepBendroomSimulation,
  computeLevelStars,
  isPointInsideChamberBounds,
} = loadTs('game/bendroom/physics.ts');
const {
  BENDROOM_LEVELS,
  getLevelById,
  getDailyLevelForDate,
  loadBendroomProgress,
  saveBendroomProgress,
  getTotalStars,
  computeBendroomDiamonds,
  buildBendroomDailyShareText,
} = loadTs('game/bendroom/levels.ts');

console.log('--- BENDROOM Automated Test Suite ---');

// 1. Validate 50-level catalogue metadata & structural bounds
assert.equal(BENDROOM_LEVELS.length, 50, 'Must have exactly 50 handcrafted campaign levels');
const seenIds = new Set();
const tierCounts = new Map();
for (const level of BENDROOM_LEVELS) {
  assert.ok(!seenIds.has(level.id), `Duplicate level id ${level.id}`);
  seenIds.add(level.id);
  tierCounts.set(level.tier, (tierCounts.get(level.tier) ?? 0) + 1);
  assert.equal(level.crystals.length, 3, `Level ${level.id} must have exactly 3 crystals`);
  assert.ok(level.parMoves >= 2 && level.parMoves <= 16, `Level ${level.id} parMoves ${level.parMoves} out of range`);
  assert.ok(isPointInsideChamberBounds(level.marbleStart.x, level.marbleStart.y, 18), `Level ${level.id} marbleStart out of bounds`);
  assert.ok(isPointInsideChamberBounds(level.portal.x, level.portal.y, 26), `Level ${level.id} portal out of bounds`);
  for (let cIdx = 0; cIdx < level.crystals.length; cIdx++) {
    const c = level.crystals[cIdx];
    assert.ok(isPointInsideChamberBounds(c.x, c.y, 16), `Level ${level.id} crystal ${cIdx} out of bounds`);
    assert.ok(Math.hypot(c.x - level.marbleStart.x, c.y - level.marbleStart.y) >= 24, `Level ${level.id} crystal ${cIdx} overlaps marbleStart`);
  }
}
assert.equal(seenIds.size, 50);
console.log('1. Level catalog sanity & bounds check: OK (50 levels)', Object.fromEntries(tierCounts));

// 2. Elastic wall stretch clamp, minimum pull threshold & zero self-intersection
{
  const level1 = getLevelById(1);
  const world = createPhysicsWorld(level1, 'campaign');
  assert.equal(world.nodes.length, BENDROOM_CONFIG.WORLD.boundaryNodeCount);

  const rightNode = findClosestDraggableWallNode(world, BENDROOM_CONFIG.WORLD.width, 260, 60);
  assert.ok(rightNode, 'Should find draggable wall node on right mid-wall');

  // Pull smaller than minMeaningfulPullPx (20px) should not fire or consume a move
  beginWallDrag(world, rightNode.nodeIdx, 1, BENDROOM_CONFIG.WORLD.width + 12, 260);
  stepBendroomSimulation(world, 1 / 60);
  assert.ok(world.drag.pullPx < BENDROOM_CONFIG.ELASTIC.minMeaningfulPullPx);
  const weakRelease = releaseWallDrag(world);
  assert.equal(weakRelease.fired, false, 'Pull < 20px must not fire pulse');
  assert.equal(world.moves, 0, 'Pull < 20px must not increment moves');

  // Extreme pull must clamp displacement to maxDisplacementPx (75px)
  beginWallDrag(world, rightNode.nodeIdx, 2, BENDROOM_CONFIG.WORLD.width + 240, 260);
  for (let i = 0; i < 6; i++) stepBendroomSimulation(world, 1 / 60);
  assert.equal(world.drag.pullPx, BENDROOM_CONFIG.ELASTIC.maxDisplacementPx);

  for (const node of world.nodes) {
    assert.ok(node.u <= BENDROOM_CONFIG.ELASTIC.maxDisplacementPx + 1e-3, `Node outward displacement exceeded max (${node.u})`);
    assert.ok(node.u >= -BENDROOM_CONFIG.ELASTIC.maxInwardRecoilPx - 1e-3, `Node inward recoil exceeded max (${node.u})`);
  }

  // Polygon signed area stays positive (simple non-inverted closed boundary)
  let signedArea2 = 0;
  for (let i = 0; i < world.nodes.length; i++) {
    const a = world.nodes[i];
    const b = world.nodes[(i + 1) % world.nodes.length];
    signedArea2 += a.x * b.y - b.x * a.y;
  }
  assert.ok(signedArea2 > 0, 'Closed chamber polygon orientation must remain clockwise/positive area without inversion');

  // Release fires 1 inward pulse and counts 1 move
  const strongRelease = releaseWallDrag(world);
  assert.equal(strongRelease.fired, true);
  assert.equal(world.moves, 1);
  assert.equal(world.pulses.length, 1);

  // Bounded concurrent active pulses (<= maxActivePulses = 2)
  const topNode = findClosestDraggableWallNode(world, 180, 0, 60);
  const leftNode = findClosestDraggableWallNode(world, 0, 260, 60);
  triggerSyntheticWallShot(world, topNode.nodeIdx, 60);
  triggerSyntheticWallShot(world, leftNode.nodeIdx, 60);
  assert.ok(world.pulses.length <= BENDROOM_CONFIG.PULSE.maxActivePulses, 'Concurrent active pulses must stay bounded');

  // Simulate wave propagating to marble and wall relaxing back toward rest
  let maxSpeedSeen = 0;
  let pulseHit = false;
  for (let s = 0; s < 180; s++) {
    const ev = stepBendroomSimulation(world, 1 / 60);
    if (ev.pulseHitMarble) pulseHit = true;
    const spd = Math.hypot(world.marble.vx, world.marble.vy);
    if (spd > maxSpeedSeen) maxSpeedSeen = spd;
    assert.ok(
      spd <= BENDROOM_CONFIG.MARBLE.maxSpeedPxPerSec + 1e-3,
      `Marble speed exceeded maxSpeedPxPerSec (${spd})`
    );
    assert.ok(
      world.marble.x >= world.marble.radius - 0.5 &&
        world.marble.x <= BENDROOM_CONFIG.WORLD.width - world.marble.radius + 0.5 &&
        world.marble.y >= world.marble.radius - 0.5 &&
        world.marble.y <= BENDROOM_CONFIG.WORLD.height - world.marble.radius + 0.5,
      `Marble escaped chamber (${world.marble.x}, ${world.marble.y})`
    );
  }
  assert.ok(pulseHit, 'Energy pulse should impart momentum to marble');
  assert.ok(maxSpeedSeen > 40, 'Marble must accelerate significantly from inward wave');
}
console.log('2. Elastic deformation, pulse cap, momentum transfer & containment: OK');

// 3. Portal lock rule, star grading, daily determinism & corrupted storage fallback
{
  assert.equal(computeLevelStars(3, 4), 3);
  assert.equal(computeLevelStars(4, 4), 3);
  assert.equal(computeLevelStars(5, 4), 2);
  assert.equal(computeLevelStars(6, 4), 2);
  assert.equal(computeLevelStars(7, 4), 1);

  // Portal must NOT complete level if < 3 crystals collected even when sitting directly on portal
  const baseLvl = getLevelById(1);
  const portalLockWorld = createPhysicsWorld(
    {
      ...baseLvl,
      marbleStart: { x: baseLvl.portal.x, y: baseLvl.portal.y },
    },
    'campaign'
  );
  for (let i = 0; i < 15; i++) {
    stepBendroomSimulation(portalLockWorld, 1 / 60);
  }
  assert.equal(portalLockWorld.portal.unlocked, false, 'Portal stays locked until 3 crystals collected');
  assert.equal(portalLockWorld.completed, false, 'Cannot complete level before collecting all 3 crystals');

  // Collect all 3 crystals cleanly -> portal unlocks -> marble on portal completes
  for (const c of portalLockWorld.crystals) {
    c.collected = true;
  }
  portalLockWorld.crystalsCollected = 3;
  portalLockWorld.portal.unlocked = true;
  const doneEv = stepBendroomSimulation(portalLockWorld, 1 / 60);
  assert.equal(doneEv.levelCompleted, true);
  assert.equal(portalLockWorld.completed, true);

  // Daily determinism
  const d1 = getDailyLevelForDate('2026-12-01');
  const d2 = getDailyLevelForDate('2026-12-01');
  assert.equal(d1.id, d2.id);

  // Diamonds + share text
  assert.ok(computeBendroomDiamonds(3, true, true) > computeBendroomDiamonds(1, false, false));
  const shareTxt = buildBendroomDailyShareText({
    dateStr: '2026-12-01',
    levelName: 'Anchor Point',
    moves: 4,
    parMoves: 5,
    stars: 3,
    streak: 2,
  });
  assert.ok(shareTxt.includes('tappyard.com/games/bendroom'));

  // Corrupted localStorage safety
  globalThis.window = {
    localStorage: {
      getItem: () => '{broken json!!!',
      setItem: () => {},
    },
  };
  const safeProg = loadBendroomProgress();
  assert.equal(safeProg.unlockedLevel, 1);
  assert.equal(getTotalStars(safeProg), 0);
  safeProg.levelStars[1] = 3;
  saveBendroomProgress(safeProg);
  delete globalThis.window;
}
console.log('3. Portal locks, stars, Daily determinism, diamonds, corrupted storage: OK');

// 4. Forward-Physics 50-Level Playability Solver
function cloneWorld(w) {
  return {
    ...w,
    nodes: w.nodes.map((n) => ({ ...n })),
    marble: { ...w.marble, trail: [] },
    crystals: w.crystals.map((c) => ({ ...c })),
    portal: { ...w.portal },
    pulses: w.pulses.map((p) => ({ ...p })),
    particles: [],
    floatingTags: [],
    drag: { ...w.drag },
  };
}

function scoreState(w) {
  if (w.completed) {
    return 1_000_000 - w.moves * 1000;
  }
  let targetX = w.portal.x;
  let targetY = w.portal.y;
  let minCrystalDist = Infinity;
  for (const c of w.crystals) {
    if (!c.collected) {
      const d = Math.hypot(c.x - w.marble.x, c.y - w.marble.y);
      if (d < minCrystalDist) {
        minCrystalDist = d;
        targetX = c.x;
        targetY = c.y;
      }
    }
  }
  const distToGoal = w.crystalsCollected >= 3 ? Math.hypot(w.portal.x - w.marble.x, w.portal.y - w.marble.y) : minCrystalDist;
  const movePenalty = w.moves * 42;
  return w.crystalsCollected * 3500 - distToGoal - movePenalty;
}

function stepAndWaitToSettle(world, maxSteps = 95) {
  let steps = 0;
  while (steps < maxSteps && !world.completed) {
    stepBendroomSimulation(world, 1 / 60);
    steps++;
    const spd = Math.hypot(world.marble.vx, world.marble.vy);
    const hasTimed = world.level.obstacles.some(
      (o) => o.kind === 'moving_block' || o.kind === 'spinner' || o.kind === 'gate'
    );
    if (!hasTimed && world.pulses.length === 0 && spd < 22 && steps > 16) {
      break;
    }
    if (world.pulses.length === 0 && spd < 15 && steps > 24) {
      break;
    }
  }
}

function getCandidateNodes(world) {
  const candidates = [];
  for (let i = 0; i < world.nodes.length; i += 2) {
    if (world.nodes[i].anchorWeight >= 0.45) {
      candidates.push(i);
    }
  }
  return candidates;
}

function solveLevelWithPhysics(level) {
  const baseWorld = createPhysicsWorld(level, 'campaign');
  const candidateNodes = getCandidateNodes(baseWorld);
  const pulls = [52, 75];
  const maxDepth = Math.max(10, level.parMoves + 5);
  const beamWidth = 10;

  let beam = [baseWorld];
  let bestCompleted = null;

  for (let depth = 0; depth < maxDepth; depth++) {
    const nextMap = new Map();

    for (const state of beam) {
      if (state.completed) {
        if (!bestCompleted || state.moves < bestCompleted.moves) bestCompleted = state;
        continue;
      }

      let goalX = state.portal.x;
      let goalY = state.portal.y;
      if (state.crystalsCollected < 3) {
        let bd = Infinity;
        for (const c of state.crystals) {
          if (!c.collected) {
            const d = Math.hypot(c.x - state.marble.x, c.y - state.marble.y);
            if (d < bd) {
              bd = d;
              goalX = c.x;
              goalY = c.y;
            }
          }
        }
      }

      const scoredNodes = candidateNodes
        .map((idx) => {
          const n = state.nodes[idx];
          const inX = -n.nx;
          const inY = -n.ny;
          const distMarbleToLine = Math.abs((state.marble.x - n.restX) * -inY + (state.marble.y - n.restY) * inX);
          const toGoalX = goalX - state.marble.x;
          const toGoalY = goalY - state.marble.y;
          const toGoalLen = Math.hypot(toGoalX, toGoalY) || 1;
          const alignGoal = (inX * toGoalX + inY * toGoalY) / toGoalLen;
          const marbleOnFront = (state.marble.x - n.restX) * inX + (state.marble.y - n.restY) * inY;
          const heuristic = alignGoal * 140 - distMarbleToLine * 0.45 + (marbleOnFront > 0 ? 50 : -150);
          return { idx, heuristic };
        })
        .sort((a, b) => b.heuristic - a.heuristic);

      // Top 7 aligned nodes + 3 spread nodes for bank angles
      const chosenSet = new Set(scoredNodes.slice(0, 7).map((x) => x.idx));
      for (let k = 0; k < candidateNodes.length; k += Math.max(1, Math.floor(candidateNodes.length / 4))) {
        chosenSet.add(candidateNodes[k]);
      }

      for (const idx of chosenSet) {
        for (const pullPx of pulls) {
          const next = cloneWorld(state);
          const shot = triggerSyntheticWallShot(next, idx, pullPx);
          if (!shot.fired) continue;
          stepAndWaitToSettle(next);

          if (next.completed) {
            if (!bestCompleted || next.moves < bestCompleted.moves) {
              bestCompleted = next;
            }
          }

          const bucketKey = `${next.crystals.map((c) => (c.collected ? 1 : 0)).join('')}:${Math.round(
            next.marble.x / 22
          )}:${Math.round(next.marble.y / 22)}`;
          const sc = scoreState(next);
          const existing = nextMap.get(bucketKey);
          if (!existing || sc > existing.score) {
            nextMap.set(bucketKey, { world: next, score: sc });
          }
        }
      }
    }

    if (bestCompleted) {
      return { solved: true, moves: bestCompleted.moves, par: level.parMoves };
    }

    const sortedNext = Array.from(nextMap.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, beamWidth)
      .map((entry) => entry.world);

    if (sortedNext.length === 0) break;
    beam = sortedNext;
  }

  return { solved: false, moves: null, par: level.parMoves };
}

const failures = [];
const overPar = [];
for (const level of BENDROOM_LEVELS) {
  const res = solveLevelWithPhysics(level);
  if (!res.solved) {
    failures.push({ id: level.id, name: level.name, tier: level.tier, par: level.parMoves });
    console.log(`  [FAIL] L${level.id} "${level.name}" (${level.tier}) par=${level.parMoves}`);
  } else {
    if (res.moves > level.parMoves) {
      overPar.push({ id: level.id, name: level.name, solvedMoves: res.moves, par: level.parMoves });
    }
    if (level.id % 10 === 0 || res.moves > level.parMoves) {
      console.log(`  [PASS] L${level.id} "${level.name}": solved in ${res.moves} moves (par ${level.parMoves})`);
    }
  }
}

console.log(`4. Solver run complete: ${50 - failures.length}/50 solved!`);
if (overPar.length > 0) {
  console.log('Levels solved above current parMoves (review calibration):', overPar);
}
if (failures.length > 0) {
  console.error('Unsolved levels:', failures);
}
assert.equal(failures.length, 0, `All 50 levels must be playable/solvable by physics solver (failed: ${JSON.stringify(failures)})`);
console.log('ALL BENDROOM AUTOMATED TESTS PASSED!');
