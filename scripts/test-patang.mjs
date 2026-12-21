import assert from 'node:assert/strict';
import * as THREE from 'three';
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
        if (spec === 'three') return THREE;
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
  getEffectiveSpeed,
  inZone,
  isUttarayanSpecialActive,
  markerAt,
  segHit,
  starsFor,
  stepPatangSimulation,
  setPatangDheel,
  triggerSwoopKheench,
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
const { hand, lineCurve, linePoint, nearestLine } = loadTs('lib/games/patang/flight.ts');
const steady = () => 0.5;
function simulate(s, frames, hz = 60) {
  for (let i=0;i<frames;i++) stepPatangSimulation(s, 1/hz, steady);
}
{
  const flights = [30,60,120].map(hz => {
    const s = createInitialSimulation(LEVELS[0]);
    s.target = { x: 228, y: 96 };
    simulate(s,1,hz);
    assert.ok(s.player.x < 104 && s.player.vx > 0, 'instant jump to cursor');
    simulate(s,hz-1,hz);
    assert.ok(s.player.x > 210 && s.player.y < 115);
    assert.ok(s.player.lineLength > 275 && s.player.tension >= 0 && s.player.tension <= 1);
    return s;
  });
  for (const s of flights) {
    assert.ok(Math.abs(s.player.x-flights[0].player.x)<1);
    assert.ok(Math.abs(s.player.y-flights[0].player.y)<1);
  }
  const s=flights[1], before=s.player.lineLength;
  setPatangDheel(s,true,steady);
  simulate(s,24);
  assert.ok(s.player.lineLength>before+15 && s.spoolSpeed<0);
  assert.ok(s.player.tension<0.1 && s.player.y<90);
  const loose=lineCurve(s);
  assert.ok(linePoint(loose,0.5).y>(loose.a.y+loose.b.y)/2+10);
  assert.deepEqual(loose.a,hand(s));
  setPatangDheel(s,false);
  simulate(s,12);
  assert.ok(s.spoolSpeed>0 && s.player.tension>0.15);
  assert.ok(triggerSwoopKheench(s,steady));
  assert.ok(!triggerSwoopKheench(s,steady),'dash cooldown');
  assert.ok(nearestLine(s));
}
console.log('5. Flight at 30/60/120 Hz, line payout, sag, tension, dash cooldown: OK');
{
  const s=createInitialSimulation(LEVELS[0]);
  s.target={x:330,y:205};
  simulate(s,60);
  assert.equal(s.duels.length,1);
  const contact=s.duels[0].hitPoint;
  for(const curve of [lineCurve(s),lineCurve(s,s.rivals[0])]) {
    let error=Infinity;
    for(let i=0;i<=500;i++) {
      const v=linePoint(curve,i/500);
      error=Math.min(error,Math.hypot(v.x-contact.x,v.y-contact.y));
    }
    assert.ok(error<0.7,'contact spark must lie on the painted line');
  }
  setPatangDheel(s,true,steady);
  s.rivals[0].tactic='windup';
  const ev=stepPatangSimulation(s,1/60,steady);
  assert.ok(ev.dheelDodged);
  assert.equal(s.rivals[0].tactic,'exposed');
  simulate(s,3);
  assert.equal(s.dodgedPulls,1);
  setPatangDheel(s,false);
  s.zoneCenter=markerAt(s.clock,getEffectiveSpeed(s));
  const speed=s.player.vx;
  assert.ok(triggerKheench(s,steady).hit);
  assert.ok(s.player.vx<speed-60,'pull toward hand');
  s.rivals[0].s=0;
  simulate(s,10);
  assert.ok(s.rivals[0].cut && s.rivals[0].stubPoint);
  assert.ok(s.rivals[0].catchable);
  s.player.x=s.rivals[0].x;
  s.player.y=s.rivals[0].y;
  simulate(s,5);
  assert.equal(s.caughtKites,1,'catch once after the cut');
}
console.log('6. Visible Pecha, held Dheel counter, recoil, severing and catch: OK');
{
  const {Flight, neutral, STEP} = loadTs('lib/games/patang/rooftop/match.ts');
  const {Manja, pech, origin} = loadTs('lib/games/patang/rooftop/aero.ts');
  const {Vector3} = THREE;
  const a = new Manja(), b = new Manja();
  function lines(height) {
    a.shape(new Vector3(-5,0,0),new Vector3(5,10,-20),24,0,4);
    b.shape(new Vector3(5,height,0),new Vector3(-5,10+height,-20),24,0,4);
  }
  lines(6);
  assert.equal(pech(a,b,false),null,'overpass at different altitude');
  lines(0);
  const hit = pech(a,b,false);
  assert.ok(hit && [a,b].every(thread=>thread.points.some(p=>p.distanceTo(hit)<.001)));

  const advance = (f, seconds, controls) => {
    for(let i=0;i<Math.round(seconds/STEP);i++) f.step({...neutral(),...controls});
  };
  const f = new Flight('free');
  advance(f, .9,{aim:{x:.85,y:.22}});
  assert.ok(f.player.x>.42 && f.player.y<.38 && f.player.x<.85);
  advance(f,1,{slack:true});
  assert.ok(f.length>60 && Math.abs(f.spin)>2);
  assert.ok(f.body.position.distanceTo(origin)<f.length && f.body.load===0,'loose line cannot push');
  assert.ok(f.line.points[16].y < (origin.y+f.body.position.y)/2,'line sags');
  advance(f,8,{pull:true});
  assert.ok(f.length===12 && f.tension>.9 && f.strength===100 && !f.contact);

  assert.ok(f.body.position.distanceTo(origin)<=f.length*1.0241);
  const slip = new Flight('festival');
  advance(slip,3.59,{dx:1});
  advance(slip,.5,{slack:true});
  assert.ok(slip.events.includes('dodge'));
  const lost = new Flight('festival');
  advance(lost,8,{pull:true});
  assert.ok(lost.over && lost.events.filter(e=>e==='lost').length===1);
  const idle = new Flight('festival');
  advance(idle,60,{slack:true});
  assert.equal(idle.cuts,0,'permanent slack cannot farm cuts');
  for(const edge of [.29,.62]) for(let seed=0;seed<8;seed++) {
    const run = new Flight('festival',seed);
    run.edge=edge;
    for (let i=0;i<30/STEP;i++) {
      run.step({...neutral(),dx:run.cuts%2?-1:1,pull:!!run.contact && i%60<18,slack:run.warning||run.attack>0});
    }
    assert.ok(run.cuts>=3 && !run.over);
  }
  const grip = new Flight('free');
  advance(grip,.15,{pull:true});
  assert.ok(grip.stroke>.8 && grip.body.reelSpeed<0);
  advance(grip,.5,{slack:true});
  assert.ok(grip.feeding>.9 && grip.stroke<.01 && grip.body.reelSpeed>0);
  const roof = new Manja();
  roof.shape(origin,new Vector3(30,5,-40),65,4,0);
  for(const p of roof.points) {
    if(p.z<-6 && p.z>-10 && p.x>3.5) assert.ok(p.y>2.76,'line clears parapet');
  }
  const catchRun = new Flight('festival');
  catchRun.falling=2.09;
  catchRun.strength=63;
  catchRun.opponent.copy(catchRun.body.position);
  advance(catchRun,.1,{});
  assert.ok(catchRun.caught && catchRun.strength===85);
  advance(catchRun,2.1,{});
  assert.ok(!catchRun.caught && !catchRun.falling && catchRun.enemy===100);
}
console.log('Rooftop flight, curved collisions, slack, overpull, defense, consecutive cuts and catches passed.');
console.log('All Patang unit tests passed.');
