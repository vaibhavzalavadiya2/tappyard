import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import ts from 'typescript';

// Run the same fixed step as the browser without WebGL, timers or persistent saves.
const modules = new Map();
function load(file) {
  if (modules.has(file)) return modules.get(file);
  const mod = { exports: {} };
  modules.set(file, mod.exports);
  const code = ts.transpileModule(readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  new Function('exports', 'require', code)(mod.exports, id => load(resolve(dirname(file), id + '.ts')));
  return mod.exports;
}
const { createBike, stepBike, STEP } = load(resolve('game/rooftop-rush/bike.ts'));
const { practice, road } = load(resolve('game/rooftop-rush/track.ts'));
const coast = {gas:false,brake:false};
const gas = {gas:true,brake:false};
const brake = {gas:false,brake:true};
function ride(b, input, seconds, course = practice) {
  for(let i=0; i < Math.round(seconds / STEP); i++) stepBike(b, course, input);
  return b;
}

const stopped = ride(createBike(),coast,3);
assert.equal(stopped.x,0);
assert.equal(stopped.vx,0);
assert.ok(stopped.rear.contact && stopped.front.contact);
const launch=ride(createBike(),gas,0.8);
assert.ok(launch.vx > 8 && launch.angle > 0.35);
assert.ok(launch.rear.contact && !launch.front.contact);
assert.ok(launch.rear.compression > stopped.rear.compression);
assert.ok(launch.rear.spin < 0);
const rolling=ride(launch,coast,1);
assert.ok(rolling.front.contact && rolling.rear.contact && Math.abs(rolling.angle) < 0.05);
const braking=ride(ride(createBike(),gas,1.9),brake,0.48);
assert.ok(braking.stoppie > 0 && braking.front.contact && !braking.rear.contact);
ride(braking,brake,1.2);
assert.equal(braking.vx,0);
assert.ok(braking.rear.contact && braking.front.contact);
function stopOn(surface) {
  const bike = createBike();
  bike.vx=17;
  const course={finish:150, segments:[road(-10,200,0,0,surface)]};
  ride(bike,brake,3,course);
  assert.equal(bike.vx,0);
  return bike.x;
}
const distances=['asphalt','steel','paint'].map(stopOn);
assert.ok(distances[0] < distances[1] && distances[1] < distances[2]);
console.log('Braking from 61 km/h on asphalt, steel and paint (m)',distances.map(n=>n.toFixed(1)));
const strip=ride(createBike(),gas,15);
assert.ok(strip.finished && strip.x<practice.finish+0.25 && strip.bestWheelie>1);
assert.deepEqual(strip,ride(createBike(),gas,15));
console.log('P0 passed: stationary, launch, weight transfer, suspension, wheelie, braking, grip and repeatability');

const { rooftops } = load(resolve('game/rooftop-rush/track.ts'));
const { impact, stepImpact, TUMBLE_TIME } = load(resolve('game/rooftop-rush/crash.ts'));

function runCourse(choose) {
  const b = createBike();
  const landings = [];
  for (let i = 0; i < 25 / STEP && !b.finished && !b.crash; i++) {
    const jumps = b.jumps;
    stepBike(b, rooftops, choose(b));
    if (b.jumps !== jumps) landings.push(b.result);
    assert.ok(Number.isFinite(b.x + b.y + b.angle + b.vx + b.vy));
  }
  return { b, landings };
}
const level = b => b.air ? coast : gas;
const clear = runCourse(level);
assert.ok(clear.b.finished && clear.b.x >= rooftops.finish);
assert.equal(clear.b.perfect, 4);
assert.equal(clear.b.flips, 0);
assert.deepEqual(clear, runCourse(level));
console.log('Four clean landings in', clear.b.time.toFixed(2), 's');

const stunt = runCourse(b => {
  if (!b.air) return gas;
  if (b.air > 0.93) return coast;
  return b.jumps % 2 ? brake : gas;
});
assert.ok(stunt.b.finished);
assert.equal(stunt.b.flips, 4);
assert.ok(stunt.b.time > clear.b.time);
assert.match(stunt.landings[0], /backflip/i);
assert.match(stunt.landings[1], /frontflip/i);
console.log('Alternating flips in', stunt.b.time.toFixed(2), 's', stunt.landings);

const reckless = runCourse(() => gas).b;
assert.equal(reckless.crash, 'Bad landing');
assert.equal(reckless.flips, 1);
assert.equal(reckless.jumps, 1);
const upsideDown = runCourse(b => b.air < 0.62 ? gas : coast).b;
assert.equal(upsideDown.crash, 'Rider down');
assert.equal(upsideDown.flips, 0);
const gap = runCourse(b => b.x < 61 ? level(b) : coast).b;
assert.equal(gap.crash, 'Missed the roof');
assert.ok(gap.x > 73 && gap.x < 80);
const lip = runCourse(b => b.x < 111 ? level(b) : coast).b;
assert.equal(lip.crash, 'Missed the roof');
assert.equal(lip.jumps, 2);
assert.ok(lip.x < 122 && lip.vy < 0);

const frozen = structuredClone(reckless);
const fall = impact(reckless);
ride(reckless, gas, 1, rooftops);
for (let i=0; i<2/STEP; i++) stepImpact(fall, rooftops);
assert.deepEqual(reckless, frozen);
assert.ok(fall.elapsed >= TUMBLE_TIME && fall.elapsed < TUMBLE_TIME+STEP);
assert.ok(fall.head.x > reckless.x && fall.head.y >= fall.head.radius);
for (const [a,b,length] of fall.bones) {
  assert.ok(Math.abs(Math.hypot(a.x-b.x,a.y-b.y)-length) < 0.035);
}
console.log('P1 passed: takeoff, both flips, landing quality, missed roofs, crashes, ragdoll and finish');

const { courses } = load(resolve('game/rooftop-rush/courses.ts'));
const { Ride } = load(resolve('game/rooftop-rush/ride.ts'));
const { guidance } = load(resolve('game/rooftop-rush/guidance.ts'));
const { sample, height } = load(resolve('game/rooftop-rush/track.ts'));

// Ride using only ordinary inputs. Choose a branch late enough that an
// accidental change to a previously locked fork would invalidate the run.
function finishRoute(run, mask, early=0, visit=()=>{}, boost=false) {
  const b=run.bike;
  for (let i=0;i<70/STEP && !b.finished && !b.crash;i++) {
    const fork=run.course.forks[run.upcoming];
    if (fork && fork.start-b.x<36) run.choose(Boolean(mask & (1<<run.upcoming)));
    const route=run.route;
    const gate=route.obstacles.find(o=>o.kind==='gate' && o.x>b.x && o.x!==b.openGate);
    const ramp=route.launches.find(s=>s.end+1>=b.x);
    const input=gate && gate.x-b.x<24 ? brake :
      b.air || (ramp && ramp.end-b.x<early) ? coast : gas;
    const last=run.saved.x;
    if (boost && input===gas) run.stunts.ignite(b);
    run.step(input);
    if (run.saved.x!==last) visit(run);
  }
  assert.ok(b.finished, run.course.name+' route '+mask+' stopped at '+b.x+' '+b.crash);
  assert.equal(run.mask,mask);
  assert.equal(b.jumps,run.route.launches.length);
  assert.ok(b.rear.contact || b.front.contact);
  return b.time;
}

for(const course of courses) {
  const times=[];
  for (const [mask,route] of course.routes.entries()) {
    let prev;
    for(const s of route.segments) {
      assert.ok(s.start<s.end);
      if(prev) {
        assert.ok(prev.end<=s.start, 'overlapping decks');
        if (route.launches.includes(prev)) {
          // Sunset Run has a safety deck immediately below its first lip.
          assert.ok(height(prev,prev.end)>s.y);
        } else {
          assert.equal(prev.end,s.start,'gap without takeoff');
          assert.ok(Math.abs(height(prev,prev.end)-s.y)<1e-5);
        }
      }
      prev=s;
    }
    for (const x of [0,...course.checkpoints,course.finish]) {
      assert.equal(sample(route,x-1).grade,0);
      assert.equal(sample(route,x+1).y,0);
    }
    const run=new Ride(course);
    const saved=[];
    const time=finishRoute(run,mask,0,r=>saved.push({saved:r.saved,mask:r.mask}));
    times.push(time);
    assert.deepEqual(saved.map(c=>c.saved.x),course.checkpoints);
    for(const snap of saved){
      const resumed=new Ride(course);
      Object.assign(resumed,snap);
      resumed.retry();
      assert.equal(resumed.bike.vx,0);
      assert.equal(resumed.bike.x,snap.saved.x);
      assert.equal(resumed.bike.time,snap.saved.time);
      assert.equal(resumed.retries,1);
      finishRoute(resumed,mask);
    }
    finishRoute(new Ride(course),mask,1);
    assert.equal(finishRoute(new Ride(course),mask), time);
  }
  if (times.length>1) assert.ok(times.at(-1)<times[0], 'skyway should reward the longer jumps');
  console.log(course.name, 'route times (s)', times.map(n=>n.toFixed(2)));
}
const split = new Ride(courses[1]);
split.choose(true);
assert.equal(split.route.obstacles.some(o=>o.x===128),false);
split.choose(false);
assert.equal(split.route.obstacles.some(o=>o.x===128),true);
split.bike=createBike(112);
split.choose(true);
assert.equal(split.mask,0,'route change after lock');
split.bike.vx=19;
assert.equal(guidance(split).tone,'danger');
for(let i=0;i<180;i++) split.step(gas);
assert.equal(split.bike.crash,'Gate closed');
const safe = new Ride(courses[1]);
safe.bike=createBike(105);
safe.bike.vx=16;
for(let i=0;i<50;i++)safe.step(brake);
assert.equal(guidance(safe).tone,'clear');
for(let i=0;i<350;i++)safe.step(gas);
assert.ok(!safe.bike.crash && safe.bike.x>128);
const cargoHit=new Ride(courses[2]);
for(let i=0;i<600&&!cargoHit.bike.crash;i++) {
  cargoHit.step(cargoHit.bike.x<28?gas:coast);
}
assert.equal(cargoHit.bike.crash,'Hit cargo');
assert.equal(cargoHit.bike.jumps,0);
console.log('P2 passed: every route, each checkpoint, early release, branch locking, cargo and gate collisions');

function advance(run, input, seconds) {
  for (let i=0;i<Math.round(seconds/STEP);i++) run.step(input);
}
const burst=new Ride(courses[0]);
assert.ok(burst.stunts.ignite(burst.bike));
assert.equal(burst.stunts.tanks,0);
advance(burst,coast,0.7);
assert.ok(burst.bike.vx>ride(createBike(),gas,0.7).vx);
assert.ok(!burst.stunts.ignite(burst.bike));
burst.step(brake);
assert.equal(burst.stunts.boostUntil,0);
assert.ok(!burst.stunts.canBoost(burst.bike));
const balance=new Ride(courses[0]);
advance(balance,gas,1.9);
assert.equal(balance.stunts.score,100);
advance(balance,brake,1.6);
assert.equal(balance.stunts.lastMove,'Stoppie');
assert.equal(balance.stunts.score,340);
assert.equal(balance.stunts.tanks,1.5);
advance(balance,coast,6);
assert.equal(balance.stunts.combo,0);
assert.equal(balance.stunts.petals,0);
assert.equal(balance.stunts.score,340);

const jumpBoost=new Ride(courses[0]);
advance(jumpBoost,gas,2);
assert.ok(jumpBoost.stunts.ignite(jumpBoost.bike));
advance(jumpBoost,gas,0.55);
assert.ok(jumpBoost.bike.air>0 && !jumpBoost.stunts.boostUntil);
assert.ok(!jumpBoost.stunts.ignite(jumpBoost.bike));
const chain=new Ride(courses[0]);
const awards=[];
for(let i=0;i<20/STEP && !chain.bike.finished;i++) {
  const s=chain.stunts;
  const before=s.score;
  chain.step(level(chain.bike));
  if(s.score>before) awards.push(s.lastPoints);
}
assert.deepEqual(awards,[100,300,900,1200,750]);
assert.equal(chain.stunts.score,3250);
assert.equal(chain.stunts.tanks,2);
assert.equal(chain.stunts.blooms,1);
assert.ok(chain.bike.finished && chain.stunts.bloomUntil<chain.bike.time);
assert.ok(!chain.stunts.ignite(chain.bike));

const turns=new Ride(courses[0]);
for(let i=0;i<20/STEP && !turns.bike.finished;i++) {
  const b=turns.bike;
  turns.step(!b.air?gas:b.air>0.93?coast:b.jumps%2?brake:gas);
  if(b.jumps===1) assert.equal(turns.stunts.lastPoints,800);
}
assert.equal(turns.bike.flips,4);
assert.ok(turns.stunts.score>chain.stunts.score);
const failedFlip=new Ride(courses[0]);
for(let i=0;i<5/STEP;i++) failedFlip.step(failedFlip.bike.air<0.62?gas:coast);
assert.ok(failedFlip.bike.crash);
assert.equal(failedFlip.stunts.score,100);
assert.equal(failedFlip.stunts.combo,0);
const uneven=new Ride(courses[0]);
for(let i=0;i<5/STEP && !uneven.bike.jumps;i++) uneven.step(uneven.bike.air<0.4?gas:coast);
assert.equal(uneven.bike.result,'Landed');
assert.equal(uneven.stunts.score,100);
assert.equal(uneven.stunts.combo,0);
assert.equal(uneven.stunts.petals,0);
assert.match(guidance(uneven).hint,/combo/);

const free=new Ride(courses[0]);
for(let i=0;i<8/STEP && !free.stunts.blooms;i++) free.step(level(free.bike));
assert.equal(free.stunts.blooms,1);
free.stunts.tanks=0;
advance(free,gas,0.1);
assert.ok(free.stunts.ignite(free.bike));
assert.ok(!free.stunts.ignite(free.bike));
assert.equal(free.stunts.tanks,0);
advance(free,coast,1.25);
assert.ok(free.stunts.canBoost(free.bike));
advance(free,brake,5);
assert.ok(free.bike.time>=free.stunts.bloomUntil && !free.stunts.canBoost(free.bike));

const red=new Ride(courses[1]);
red.bike=createBike(112);
red.bike.vx=19;
assert.ok(red.stunts.ignite(red.bike));
advance(red,gas,1.5);
assert.equal(red.bike.crash,'Gate closed');
assert.equal(red.stunts.boostUntil,0);
for (const course of courses) {
  for (const mask of course.routes.keys()) {
    const normal=finishRoute(new Ride(course),mask);
    const run=new Ride(course);
    let bank;
    const fast=finishRoute(run,mask,0,r=>{bank=r.stunts.checkpoint();},true);
    assert.ok(fast<normal && run.stunts.bestCombo<=5);
    console.log(course.name,mask,'with nitro (s)',fast.toFixed(2));
    if (!bank) continue;
    run.retry();
    assert.deepEqual(run.stunts.checkpoint(),bank);
    assert.equal(run.stunts.combo+run.stunts.petals+run.stunts.bloomUntil+run.stunts.boostUntil,0);
    advance(run,gas,1);
    assert.equal(run.stunts.score,bank.score,'repeat wheelie at checkpoint');
    run.retry();
    assert.deepEqual(run.stunts.checkpoint(),bank);
    finishRoute(run,mask,0,undefined,true);
  }
}
console.log('P3 passed: nitro, stunt awards, combos, Bloom, expiry, gates and checkpoint recovery');
