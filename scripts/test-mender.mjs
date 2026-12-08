import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
const require = createRequire(import.meta.url);
require.extensions['.ts'] = (mod, file) =>
  mod._compile(
    ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText,
    file,
  );
const { Playground, neutral, STEP, firstHit } = require('../game/mender/simulation.ts');
const { crossing, decodeProgress, encodeProgress, decodeCampaign, encodeCampaign } = require('../game/mender/level.ts');
const { whisperingGrove, groveObjects } = require('../game/mender/grove.ts');
const { forgottenWorks, worksObjects } = require('../game/mender/works.ts');
const { stormboundIsles, stormObjects, movingStormAnchor } = require('../game/mender/storm.ts');
const { seaOfMemories, seaObjects } = require('../game/mender/sea.ts');
const { lastThreadFinale, finaleObjects } = require('../game/mender/finale.ts');
const {
  aeralArchipelago,
  OPEN_BEACONS,
  OPEN_LORE_STONES,
  OPEN_SPARKS,
  openObjects,
  movingOpenAnchor,
} = require('../game/mender/openworld.ts');
function run(g, n, controls = {}) {
  return Array.from({ length: n }, () => g.step({ ...neutral(), ...controls })).flat();
}
{
  const g = new Playground();
  run(g, 28, { x: 1 });
  assert.ok(g.p[0] > 0.8);
  run(g, 30);
  const base = g.p[1];
  run(g, 1, { jump: true });
  run(g, 24);
  assert.ok(g.p[1] > base + 0.8);
  run(g, 110);
  assert.equal(g.grounded, true);
  g.p = [-2.7, 0.55, 7];
  run(g, 60, { z: -1 });
  assert.ok(g.p[2] >= 5.849);
  run(g, 1, { jump: true, z: -1 });
  run(g, 73, { z: -1 });
  assert.ok(g.p[1] >= 1.1 && g.p[2] < 5.8);
  console.log('Walk, jump, collision with a step and landing on top passed.');
}
{
  const g = new Playground();
  assert.equal(g.toggle(), 'blocked');
  g.p = [0, 1.5, 1];
  const blocked = new Playground({
    ...crossing,
    solids: [...crossing.solids, { center: [0, 3.4, -0.8], size: [2, 3, 0.4], material: 'stone' }],
  });
  blocked.p = [...g.p];
  assert.equal(blocked.toggle(), 'blocked');
  assert.ok(firstHit([0, 2, 0], [0, -5, 3], crossing.solids[0]) <= 1);
  for (let i = 0; i < 50; i++) {
    assert.equal(g.toggle(), 'attach');
    assert.equal(g.toggle(), 'release');
  }
  g.toggle();
  g.v = [2, 3, -4];
  const v = [...g.v];
  g.toggle();
  assert.deepEqual(g.v, v);
  g.p = [...crossing.anchor];
  g.p[1] -= 1;
  g.v = [0, 0, 0];
  g.rope = 4;
  g.grounded = false;
  run(g, 1);
  assert.equal(g.tension, 0);
  assert.ok(g.v[1] < 0);
  g.p = [0, 0, -2.65];
  g.rope = 4;
  run(g, 1);
  assert.ok(g.tension > 0);
  run(g, 900);
  assert.ok(Number.isFinite(g.p[1]));
  assert.ok(g.distance() < 5.36);
  console.log('Range, occlusion, repeated attach/release, slack, tension and stability passed.');
}
for (const releaseZ of [-4.3, -4.8, -5.3]) {
  const g = new Playground();
  let jumped = false,
    attached = false,
    released = false;
  const events = [];
  for (let i = 0; i < 420 && !g.checkpoint; i++) {
    const jump = !jumped && g.p[2] < 2.3;
    const hook = jumped && !attached && g.p[2] < 1.7;
    const release = attached && !released && g.p[2] < releaseZ;
    events.push(...g.step({ x: 0, z: -1, jump, thread: hook || release }));
    jumped ||= jump;
    attached ||= hook;
    released ||= release;
  }
  assert.ok(
    ['jump', 'attach', 'release', 'checkpoint'].every((e) => events.includes(e)),
    JSON.stringify({ releaseZ, events, pos: g.p }),
  );
  g.p[1] = -12;
  assert.ok(run(g, 1).includes('return'));
  assert.deepEqual(g.v, [0, 0, 0]);
  assert.equal(g.rope, 0);
  assert.equal(g.p[2], crossing.checkpoints[1].feet[2]);
}
for (const bad of [null, '{', '1', '{}', '{"version":999}', '{"version":1,"level":"other"}']) {
  assert.equal(decodeProgress(bad, crossing).checkpoint, 0);
}
const legacy=JSON.stringify({version:1,level:crossing.id,checkpoint:'terrace'});
assert.deepEqual(decodeProgress(legacy,crossing),{checkpoint:1,milestone:'broken'});
for(const [cp,milestone] of [[0,'broken'],[1,'broken'],[1,'tied'],[2,'tied'],[2,'rescued'],[3,'rescued'],[3,'restored']]){
  assert.deepEqual(decodeProgress(encodeProgress(cp,milestone,crossing),crossing),{checkpoint:cp,milestone});
}
assert.equal(decodeProgress(encodeProgress(0,'restored',crossing),crossing).milestone,'broken');
assert.equal(STEP, 1 / 120);
{
  const gap=new Playground(crossing,1);
  gap.p=[0,.4,-18];
  assert.ok(run(gap,150).includes('return'),'unfinished span has no walkable deck');
  const g=new Playground(crossing,1);
  assert.equal(g.toggle(),'attach');
  assert.ok(run(g,1,{tie:true}).includes('misaligned'));
  run(g,35,{pull:true});
  const partial=g.chapter.bridge.angle;
  assert.ok(partial<.9 && partial>.05);
  g.toggle();
  run(g,190);
  assert.ok(g.chapter.bridge.angle>partial+.15);
  g.toggle();
  run(g,180,{pull:true});
  assert.ok(g.chapter.bridge.seated);
  assert.ok(run(g,1,{tie:true}).includes('tied'));
  g.p=[6,-12,-18];
  assert.ok(run(g,1).includes('return'));
  assert.equal(g.chapter.tied,true);
  assert.equal(g.chapter.bridge.angle,0);
  assert.ok(run(g,330,{z:-1}).includes('checkpoint'));
  assert.equal(g.checkpoint,2);
  console.log('Bridge misalignment, pull, release, knot, solid deck and walking to the lantern house passed.');
  // Approach the latch from the bridge, release a partial pull, then rescue Pip.
  assert.equal(g.toggle(),'attach');
  run(g,30,{pull:true});
  assert.ok(g.chapter.latch>0 && !g.chapter.rescued);
  g.toggle();run(g,150);
  assert.ok(g.chapter.latch<.02);
  g.toggle();
  assert.ok(run(g,160,{pull:true}).includes('rescued'));
  const oldPip=[...g.chapter.pip];
  run(g,22,{x:1});
  assert.notDeepEqual(g.chapter.pip,oldPip);
  assert.ok(!run(g,1,{interact:true}).includes('restored'));
  g.p=[6,-12,-26];
  assert.ok(run(g,1).includes('return'));
  assert.equal(g.chapter.rescued,true);
  assert.equal(g.checkpoint,2);
  let jumped=false,hooked=false,released=false;
  const events=[];
  for(let i=0;i<410 && g.checkpoint!==3;i++){
    const jump=!jumped && g.p[2]<-29.2;
    const hook=jumped && !hooked && g.p[2]<-29.8;
    const cut=hooked && !released && g.p[2]<-36.3;
    events.push(...g.step({...neutral(),z:-1,jump,thread:hook||cut}));
    jumped||=jump;hooked||=hook;released||=cut;
  }
  assert.ok(['attach','release','checkpoint'].every(e=>events.includes(e)),JSON.stringify({events,p:g.p}));
  run(g,25,{z:-1});
  assert.ok(run(g,1,{interact:true}).includes('restored'));
  assert.ok(!run(g,1,{interact:true}).includes('restored'));
  console.log('Latch return, Pip rescue and follow, final swing, shrine activation and progress migration passed.');
}
{
  const g = new Playground();
  g.p = [0, 0.55, 1.03];
  g.v = [0, 0, -3];
  run(g, 4);
  assert.equal(g.grounded, false);
  assert.ok(run(g, 1, { jump: true }).includes('jump'));
  g.p = [0, 0.6, 4];
  g.v = [0, -2, 0];
  g.grounded = false;
  run(g, 1, { jump: true });
  assert.ok(run(g, 12).includes('jump'), 'jump pressed just before landing is buffered');
  g.p = [0, 5, -2.65];
  g.v = [0, 17, 0];
  g.grounded = false;
  run(g, 12);
  assert.ok(g.p[1] <= 5.9 - 0.21 - 0.55 + 1e-4, 'ceiling stops upward motion');
  g.p = [0, 1, -2.65];
  g.v = [0, 0, 0];
  g.toggle();
  run(g, 20, { x: 1 });
  assert.ok(g.v[0] > 0.5, 'attached lateral steering');
  console.log('Coyote time, buffered jump, ceiling and lateral swing steering passed.');
}
console.log(
  'Three complete crossings with different release timings, checkpoint respawn and save reload passed.',
);

// Chapter 2: The Whispering Grove full physics verification (chain swings, bough tie, Keeper memory, Seed transport, Heart-Tree revival)
{
  const g2 = new Playground(whisperingGrove, 0, 'dormant');
  assert.equal(g2.chapter.rescued, true, 'Pip accompanies Milo from start of Chapter 2');
  assert.equal(decodeCampaign('bad').activeChapter, 1);
  assert.equal(
    decodeCampaign(encodeCampaign({ version: 1, activeChapter: 2, unlockedChapter: 2, ch2Checkpoint: 2, ch2Milestone: 'carrying', ch2MemoryRead: true })).ch2Milestone,
    'carrying',
  );

  // 1) Chain swing across Hollow Roots (Anchor 1 -> midair release -> Anchor 2 -> Bramble Terrace checkpoint 1)
  let jumped1 = false,
    hooked1 = false,
    rel1 = false,
    hooked2 = false,
    rel2 = false;
  const chainEvents = [];
  for (let i = 0; i < 650 && g2.checkpoint < 1; i++) {
    const jump = !jumped1 && g2.p[2] < 2.2;
    const h1 = jumped1 && !hooked1 && g2.p[2] < 1.8 && g2.canAttach();
    const r1 = hooked1 && !rel1 && g2.p[2] < -2.9;
    const h2 = rel1 && !hooked2 && g2.p[2] < -3.1 && g2.canAttach();
    const r2 = hooked2 && !rel2 && g2.p[2] < -7.5;
    chainEvents.push(
      ...g2.step({ ...neutral(), z: -1, jump, thread: h1 || r1 || h2 || r2 }),
    );
    jumped1 ||= jump;
    hooked1 ||= h1;
    rel1 ||= r1;
    hooked2 ||= h2;
    rel2 ||= r2;
  }
  assert.equal(g2.checkpoint, 1, 'Chain swing must land cleanly on Bramble Terrace checkpoint 1');
  assert.ok(rel1 && hooked2 && rel2, 'Must attach & release both Root Gorge chain anchors cleanly');

  // 2) Keeper Memory Stone inspection + Pull & Tie Living Bough across chasm -> Hollow Heart (checkpoint 2)
  g2.p = [groveObjects.memoryStone[0], 0.55, groveObjects.memoryStone[2] + 1.5];
  g2.v = [0, 0, 0];
  g2.grounded = true;
  assert.equal(g2.atMemoryStone, true);
  assert.ok(run(g2, 1, { interact: true }).includes('memory'));
  assert.equal(g2.chapter.memoryRead, true);

  g2.p = [0, 0.55, -16.8];
  g2.v = [0, 0, 0];
  assert.equal(g2.targetKind, 'bridge');
  assert.equal(g2.toggle(), 'attach');
  assert.ok(run(g2, 1, { tie: true }).includes('misaligned'));
  run(g2, 190, { pull: true });
  assert.equal(g2.chapter.bridge.seated, true);
  assert.ok(run(g2, 1, { tie: true }).includes('bridged'));
  assert.ok(run(g2, 340, { z: -1 }).includes('checkpoint'));
  assert.equal(g2.checkpoint, 2, 'Must walk across tied Living Bough onto Hollow Heart');

  // 3) Take Seed of Light + Final Canopy Chain Swing -> Heart-Tree Sanctuary (checkpoint 3) + Revive
  g2.p = [groveObjects.seedPedestal[0] + 1.4, 0.55, groveObjects.seedPedestal[2]];
  assert.equal(g2.atSeedPedestal, true);
  assert.ok(run(g2, 1, { interact: true }).includes('seed'));
  assert.equal(g2.chapter.milestone, 'carrying');

  g2.p = [0, 0.55, -31.8];
  g2.v = [0, 0, -4.5];
  g2.grounded = true;
  let cj1 = false,
    ch1 = false,
    cr1 = false,
    ch2 = false,
    cr2 = false;
  for (let i = 0; i < 650 && g2.checkpoint < 3; i++) {
    const jump = !cj1 && g2.p[2] < -32.1;
    const h1 = cj1 && !ch1 && g2.p[2] < -32.4 && g2.canAttach();
    const r1 = ch1 && !cr1 && g2.p[2] < -36.5;
    const h2 = cr1 && !ch2 && g2.p[2] < -36.7 && g2.canAttach();
    const r2 = ch2 && !cr2 && g2.p[2] < -40.8;
    g2.step({ ...neutral(), z: cr2 ? 0 : -1, jump, thread: h1 || r1 || h2 || r2 });
    cj1 ||= jump;
    ch1 ||= h1;
    cr1 ||= r1;
    ch2 ||= h2;
    cr2 ||= r2;
  }
  assert.equal(g2.checkpoint, 3, 'Final canopy chain swing must land cleanly on Heart-Tree Sanctuary');
  g2.p = [0, 0.4, -48.6];
  g2.v = [0, 0, 0];
  g2.grounded = true;
  assert.equal(g2.atShrine, true);
  assert.ok(run(g2, 1, { interact: true }).includes('revived'));
  assert.equal(g2.chapter.milestone, 'revived');
  console.log('Chapter 2 (The Whispering Grove) chain swings, Living Bough, Keeper memory, Seed of Light & Heart-Tree revival passed.');
}

// Chapter 3: The Forgotten Works full physics verification (Silent Mill swing, counterweight drop/tie, gear-bridge rotation/tie, Keeper Memory I, Power Conduit redirect, Millrace chain swing & water restoration)
{
  const g3 = new Playground(forgottenWorks, 0, 'stopped');
  assert.equal(g3.chapter.rescued, true, 'Pip accompanies Milo in Chapter 3');
  assert.equal(
    decodeCampaign(
      encodeCampaign({
        version: 1,
        activeChapter: 3,
        unlockedChapter: 3,
        ch2Checkpoint: 3,
        ch2Milestone: 'revived',
        ch2MemoryRead: true,
        ch3Checkpoint: 2,
        ch3Milestone: 'routed',
        ch3MemoryRead: true,
      }),
    ).ch3Milestone,
    'routed',
  );

  // 1) Swing across Silent Mill chasm -> Gear Garden (checkpoint 1)
  let jumped = false,
    hooked = false,
    released = false;
  for (let i = 0; i < 480 && g3.checkpoint < 1; i++) {
    const jump = !jumped && g3.p[2] < 2.2;
    const h = jumped && !hooked && g3.p[2] < 1.8 && g3.canAttach();
    const r = hooked && !released && g3.p[2] < -4.4;
    g3.step({ ...neutral(), z: -1, jump, thread: h || r });
    jumped ||= jump;
    hooked ||= h;
    released ||= r;
  }
  assert.equal(g3.checkpoint, 1, 'Silent Mill swing must land on Gear Garden checkpoint 1');

  // 2) Pull & Lock Counterweight -> Torque-Rotate Gear Bridge -> Cross to Heart of the Mill (checkpoint 2)
  g3.p = [0, 0.55, -11.4];
  g3.v = [0, 0, 0];
  g3.grounded = true;
  assert.equal(g3.targetKind, 'counterweight');
  assert.equal(g3.toggle(), 'attach');
  assert.ok(run(g3, 1, { tie: true }).includes('misaligned'));
  run(g3, 180, { pull: true });
  assert.equal(g3.chapter.counterweight.seated, true, 'Counterweight must seat on lower lock plate');
  assert.ok(run(g3, 1, { tie: true }).includes('weighted'));
  assert.equal(g3.chapter.milestone, 'weighted');

  g3.p = [0, 0.55, -15.6];
  g3.v = [0, 0, 0];
  assert.equal(g3.targetKind, 'rotator');
  assert.equal(g3.toggle(), 'attach');
  assert.ok(run(g3, 1, { tie: true }).includes('misaligned'));
  run(g3, 210, { pull: true });
  assert.equal(g3.chapter.rotator.seated, true, 'Gear bridge turntable must rotate 90deg into north-south lock');
  assert.ok(run(g3, 1, { tie: true }).includes('rotated'));
  assert.equal(g3.chapter.tied, true);

  assert.ok(run(g3, 340, { z: -1 }).includes('checkpoint'), 'Must walk across locked gear bridge to Heart of the Mill');
  assert.equal(g3.checkpoint, 2);

  // 3) Read Keeper Memory I + Redirect Aqueduct Power Conduit
  g3.p = [worksObjects.memoryStone[0] - 1.3, 0.55, worksObjects.memoryStone[2]];
  g3.v = [0, 0, 0];
  g3.grounded = true;
  assert.equal(g3.atMemoryStone, true);
  assert.ok(run(g3, 1, { interact: true }).includes('memory'));
  assert.equal(g3.chapter.memoryRead, true);

  g3.p = [worksObjects.powerConduit[0] + 1.3, 0.55, worksObjects.powerConduit[2]];
  assert.equal(g3.atPowerConduit, true);
  assert.ok(run(g3, 1, { interact: true }).includes('routed'));
  assert.equal(g3.chapter.milestone, 'routed');

  // 4) Millrace 2-Anchor Chain Swing -> Village Basin (checkpoint 3) + Restore Water
  g3.p = [0, 0.55, -33.0];
  g3.v = [0, 0, -4.5];
  g3.grounded = true;
  let cj1 = false,
    ch1 = false,
    cr1 = false,
    ch2 = false,
    cr2 = false;
  for (let i = 0; i < 650 && g3.checkpoint < 3; i++) {
    const jump = !cj1 && g3.p[2] < -33.3;
    const h1 = cj1 && !ch1 && g3.p[2] < -33.6 && g3.canAttach();
    const r1 = ch1 && !cr1 && g3.p[2] < -37.8;
    const h2 = cr1 && !ch2 && g3.p[2] < -38.0 && g3.canAttach();
    const r2 = ch2 && !cr2 && g3.p[2] < -42.2;
    g3.step({ ...neutral(), z: cr2 ? 0 : -1, jump, thread: h1 || r1 || h2 || r2 });
    cj1 ||= jump;
    ch1 ||= h1;
    cr1 ||= r1;
    ch2 ||= h2;
    cr2 ||= r2;
  }
  assert.equal(g3.checkpoint, 3, 'Final Millrace chain swing must land cleanly on Village Basin checkpoint 3');

  g3.p = [0, 0.4, -49.5];
  g3.v = [0, 0, 0];
  g3.grounded = true;
  assert.equal(g3.atShrine, true);
  assert.ok(run(g3, 1, { interact: true }).includes('water_restored'));
  assert.equal(g3.chapter.milestone, 'water_restored');
  console.log('Chapter 3 (The Forgotten Works) counterweight, rotating gear bridge, power conduit, Keeper Memory I, Millrace swing & water restoration passed.');
}

// Chapter 4: The Stormbound Isles full physics verification (moving storm anchor, stabilizer pull/tie, Keeper Memory II, Traveler rescue, dual moving anchors & Eye Beacon calm restoration)
{
  const g4 = new Playground(stormboundIsles, 0, 'stormy');
  assert.equal(g4.chapter.rescued, true, 'Pip travels alongside Milo in Chapter 4');
  assert.equal(
    decodeCampaign(
      encodeCampaign({
        version: 1,
        activeChapter: 4,
        unlockedChapter: 4,
        ch2Checkpoint: 3,
        ch2Milestone: 'revived',
        ch2MemoryRead: true,
        ch3Checkpoint: 3,
        ch3Milestone: 'water_restored',
        ch3MemoryRead: true,
        ch4Checkpoint: 2,
        ch4Milestone: 'travelers_freed',
        ch4MemoryRead: true,
      }),
    ).ch4Milestone,
    'travelers_freed',
  );

  // Verify moving storm anchor oscillates deterministically with elapsed time
  run(g4, 60);
  const movedAnchor = g4.targetPoint;
  assert.notEqual(
    Math.round(movedAnchor[0] * 100),
    0,
    'Storm anchor carriage must oscillate dynamically along horizontal rail',
  );
  g4.respawn();
  g4.elapsed = 0;

  // 1) Time jump & swing onto moving Storm Anchor 0 -> Lightning Relay (checkpoint 1)
  let jumped = false,
    hooked = false,
    released = false;
  for (let i = 0; i < 480 && g4.checkpoint < 1; i++) {
    const jump = !jumped && g4.p[2] < 2.2;
    const h = jumped && !hooked && g4.p[2] < 1.8 && g4.canAttach();
    const r = hooked && !released && g4.p[2] < -4.4;
    g4.step({ ...neutral(), z: -1, jump, thread: h || r });
    jumped ||= jump;
    hooked ||= h;
    released ||= r;
  }
  assert.equal(g4.checkpoint, 1, 'Windward moving-anchor swing must land on Lightning Relay checkpoint 1');

  // 2) Pull & Tie Wind-Tilted Skyway Stabilizer -> Walk to Traveler's Roost (checkpoint 2)
  g4.p = [0, 0.55, -15.6];
  g4.v = [0, 0, 0];
  g4.grounded = true;
  assert.equal(g4.targetKind, 'stabilizer');
  assert.equal(g4.toggle(), 'attach');
  assert.ok(run(g4, 1, { tie: true }).includes('misaligned'));
  run(g4, 210, { pull: true });
  assert.equal(g4.chapter.bridge.seated, true, 'Skyway stabilizer must seat flat before tying');
  assert.ok(run(g4, 1, { tie: true }).includes('stabilized'));
  assert.equal(g4.chapter.tied, true);

  assert.ok(run(g4, 340, { z: -1 }).includes('checkpoint'), "Must cross stabilized skyway to Traveler's Roost");
  assert.equal(g4.checkpoint, 2);

  // 3) Read Old Loom Memory II + Free Stranded Travelers
  g4.p = [stormObjects.memoryStone[0] - 1.3, 0.55, stormObjects.memoryStone[2]];
  g4.v = [0, 0, 0];
  g4.grounded = true;
  assert.equal(g4.atMemoryStone, true);
  assert.ok(run(g4, 1, { interact: true }).includes('memory'));
  assert.equal(g4.chapter.memoryRead, true);

  g4.p = [stormObjects.travelerShelter[0] + 1.3, 0.55, stormObjects.travelerShelter[2]];
  assert.equal(g4.atTravelerShelter, true);
  assert.ok(run(g4, 1, { interact: true }).includes('travelers_freed'));
  assert.equal(g4.chapter.milestone, 'travelers_freed');

  // 4) Dual Moving Storm Anchors across Eye Gorge -> Eye of the Storm (checkpoint 3) + Calm the Eye
  g4.p = [0, 0.55, -33.0];
  g4.v = [0, 0, -4.5];
  g4.grounded = true;
  g4.elapsed = 0;
  let ej1 = false,
    eh1 = false,
    er1 = false,
    eh2 = false,
    er2 = false;
  for (let i = 0; i < 650 && g4.checkpoint < 3; i++) {
    const jump = !ej1 && g4.p[2] < -33.3;
    const h1 = ej1 && !eh1 && g4.p[2] < -33.6 && g4.canAttach();
    const r1 = eh1 && !er1 && g4.p[2] < -37.8;
    const h2 = er1 && !eh2 && g4.p[2] < -38.0 && g4.canAttach();
    const r2 = eh2 && !er2 && g4.p[2] < -42.1;
    g4.step({ ...neutral(), z: er2 ? 0 : -1, jump, thread: h1 || r1 || h2 || r2 });
    ej1 ||= jump;
    eh1 ||= h1;
    er1 ||= r1;
    eh2 ||= h2;
    er2 ||= r2;
  }
  assert.equal(g4.checkpoint, 3, 'Eye Gorge moving-anchor chain swing must land cleanly on Eye of the Storm checkpoint 3');

  g4.p = [0, 0.4, -49.5];
  g4.v = [0, 0, 0];
  g4.grounded = true;
  assert.equal(g4.atShrine, true);
  assert.ok(run(g4, 1, { interact: true }).includes('calm_restored'));
  assert.equal(g4.chapter.milestone, 'calm_restored');
  assert.deepEqual(movingStormAnchor(stormObjects.anchors[0], 0, 1.2, true), stormObjects.anchors[0]);
  console.log('Chapter 4 (The Stormbound Isles) moving anchors, wind, stabilizer, Old Loom Memory II, Travelers rescue & Eye Beacon passed.');
}

// Chapter 5: The Sea of Memories full verification (Lost Lanterns swing, West Memory Bell + Vault Bridge, Keeper Motive Memory III, Archive Seals & Keeper's Door)
{
  const g5 = new Playground(seaOfMemories, 0, 'shrouded');
  assert.equal(g5.chapter.rescued, true);
  assert.equal(
    decodeCampaign(
      encodeCampaign({
        version: 1,
        activeChapter: 5,
        unlockedChapter: 6,
        ch2Checkpoint: 3,
        ch2Milestone: 'revived',
        ch2MemoryRead: true,
        ch3Checkpoint: 3,
        ch3Milestone: 'water_restored',
        ch3MemoryRead: true,
        ch4Checkpoint: 3,
        ch4Milestone: 'calm_restored',
        ch4MemoryRead: true,
        ch5Checkpoint: 2,
        ch5Milestone: 'archive_unsealed',
        ch5MemoryRead: true,
        ch6Checkpoint: 3,
        ch6Milestone: 'world_rewoven',
        ch6MemoryRead: true,
      }),
    ).ch6Milestone,
    'world_rewoven',
  );

  // 1) Lost Lanterns crossing -> Echo Vault (checkpoint 1)
  let jumped = false,
    hooked = false,
    released = false;
  for (let i = 0; i < 420 && g5.checkpoint < 1; i++) {
    const jump = !jumped && g5.p[2] < 2.2;
    const h = jumped && !hooked && g5.p[2] < 1.8 && g5.canAttach();
    const r = hooked && !released && g5.p[2] < -4.2;
    g5.step({ ...neutral(), z: -1, jump, thread: h || r });
    jumped ||= jump;
    hooked ||= h;
    released ||= r;
  }
  assert.equal(g5.checkpoint, 1, 'Lost Lanterns swing must land on Echo Vault checkpoint 1');

  // 2) Pull & Tie West Memory Bell (bell_west -> first_linked), then Vault Draw-Bridge (bridge -> vault_bridged)
  g5.p = [0, 0.55, -11.4];
  g5.v = [0, 0, 0];
  g5.grounded = true;
  assert.equal(g5.targetKind, 'bell_west');
  assert.equal(g5.toggle(), 'attach');
  assert.ok(run(g5, 1, { tie: true }).includes('misaligned'));
  run(g5, 190, { pull: true });
  assert.equal(g5.chapter.counterweight.seated, true);
  assert.ok(run(g5, 1, { tie: true }).includes('first_linked'));
  assert.equal(g5.chapter.milestone, 'first_linked');

  g5.p = [0, 0.55, -15.6];
  g5.v = [0, 0, 0];
  g5.grounded = true;
  assert.equal(g5.targetKind, 'bridge');
  assert.equal(g5.toggle(), 'attach');
  run(g5, 210, { pull: true });
  assert.equal(g5.chapter.bridge.seated, true);
  assert.ok(run(g5, 1, { tie: true }).includes('vault_bridged'));
  assert.equal(g5.chapter.tied, true);

  assert.ok(run(g5, 340, { z: -1 }).includes('checkpoint'), 'Must cross Vault Draw-Bridge onto Inner Archive');
  assert.equal(g5.checkpoint, 2);

  // 3) Keeper Motive Memory III + Attune Archive Seals
  g5.p = [seaObjects.memoryStone[0] + 1.3, 0.55, seaObjects.memoryStone[2]];
  g5.v = [0, 0, 0];
  g5.grounded = true;
  assert.equal(g5.atMemoryStone, true);
  assert.ok(run(g5, 1, { interact: true }).includes('memory'));
  assert.equal(g5.chapter.memoryRead, true);

  g5.p = [seaObjects.archiveSeal[0] - 1.3, 0.55, seaObjects.archiveSeal[2]];
  assert.equal(g5.atArchiveSeal, true);
  assert.ok(run(g5, 1, { interact: true }).includes('archive_unsealed'));
  assert.equal(g5.chapter.milestone, 'archive_unsealed');

  // 4) Dual chain swing across Vault Chasm -> Keeper's Door (checkpoint 3) + Open Door
  g5.p = [0, 0.55, -33.0];
  g5.v = [0, 0, -4.5];
  g5.grounded = true;
  let cj1 = false,
    ch1 = false,
    cr1 = false,
    ch2 = false,
    cr2 = false;
  for (let i = 0; i < 600 && g5.checkpoint < 3; i++) {
    const jump = !cj1 && g5.p[2] < -33.3;
    const h1 = cj1 && !ch1 && g5.p[2] < -33.6 && g5.canAttach();
    const r1 = ch1 && !cr1 && g5.p[2] < -37.8;
    const h2 = cr1 && !ch2 && g5.p[2] < -38.0 && g5.canAttach();
    const r2 = ch2 && !cr2 && g5.p[2] < -42.1;
    g5.step({ ...neutral(), z: cr2 ? 0 : -1, jump, thread: h1 || r1 || h2 || r2 });
    cj1 ||= jump;
    ch1 ||= h1;
    cr1 ||= r1;
    ch2 ||= h2;
    cr2 ||= r2;
  }
  assert.equal(g5.checkpoint, 3, "Vault Chasm chain swing must reach Keeper's Door checkpoint 3");

  g5.p = [0, 0.4, -49.5];
  g5.v = [0, 0, 0];
  g5.grounded = true;
  assert.equal(g5.atShrine, true);
  assert.ok(run(g5, 1, { interact: true }).includes('door_opened'));
  assert.equal(g5.chapter.milestone, 'door_opened');
  console.log("Chapter 5 (The Sea of Memories) Lost Lanterns, West Bell + Vault Bridge, Motive Fragment, Archive Seals & Keeper's Door passed.");
}

// Chapter 6: The Last Thread full verification (Fractured Loom moving anchor, Release/Cut Overloaded Clamp, Flexible Loom Bridge, Keeper Heart, Flex Relay & World Rewoven)
{
  const g6 = new Playground(lastThreadFinale, 0, 'overloaded');
  assert.equal(g6.chapter.rescued, true);

  run(g6, 60);
  assert.notEqual(
    Math.round(g6.targetPoint[0] * 100),
    0,
    'Chapter 6 Fractured Loom anchor 0 must oscillate until World Rewoven',
  );
  g6.respawn();
  g6.elapsed = 0;

  // 1) Fractured Loom moving anchor swing -> Overloaded Core (checkpoint 1)
  let jumped = false,
    hooked = false,
    released = false;
  for (let i = 0; i < 480 && g6.checkpoint < 1; i++) {
    const jump = !jumped && g6.p[2] < 2.2;
    const h = jumped && !hooked && g6.p[2] < 1.8 && g6.canAttach();
    const r = hooked && !released && g6.p[2] < -4.4;
    g6.step({ ...neutral(), z: -1, jump, thread: h || r });
    jumped ||= jump;
    hooked ||= h;
    released ||= r;
  }
  assert.equal(g6.checkpoint, 1, 'Fractured Loom swing must land on Overloaded Core checkpoint 1');

  // 2) Verify bridge cannot target while overloaded; release crimson overload clamp first!
  g6.p = [0, 0.55, -15.2];
  g6.v = [0, 0, 0];
  g6.grounded = true;
  assert.notEqual(g6.targetKind, 'bridge', 'Bridge must remain locked until overloaded rigid clamp is released');

  g6.p = [finaleObjects.overloadClamp[0] + 1.4, 0.55, finaleObjects.overloadClamp[2]];
  assert.equal(g6.atOverloadClamp, true);
  assert.ok(run(g6, 1, { interact: true }).includes('unloaded'));
  assert.equal(g6.chapter.milestone, 'unloaded');

  // 3) Pull & Tie Flexible Loom Bridge -> Keeper's Trial (checkpoint 2)
  g6.p = [0, 0.55, -15.6];
  g6.v = [0, 0, 0];
  g6.grounded = true;
  assert.equal(g6.targetKind, 'bridge');
  assert.equal(g6.toggle(), 'attach');
  assert.ok(run(g6, 1, { tie: true }).includes('misaligned'));
  run(g6, 210, { pull: true });
  assert.equal(g6.chapter.bridge.seated, true);
  assert.ok(run(g6, 1, { tie: true }).includes('rewoven_bridge'));
  assert.equal(g6.chapter.tied, true);

  assert.ok(run(g6, 340, { z: -1 }).includes('checkpoint'), "Must cross Flexible Loom Bridge onto Keeper's Trial");
  assert.equal(g6.checkpoint, 2);

  // 4) Keeper's Heart Memory Stone + Weave Flexible Network Relay
  g6.p = [finaleObjects.memoryStone[0] - 1.3, 0.55, finaleObjects.memoryStone[2]];
  g6.v = [0, 0, 0];
  g6.grounded = true;
  assert.equal(g6.atMemoryStone, true);
  assert.ok(run(g6, 1, { interact: true }).includes('memory'));
  assert.equal(g6.chapter.memoryRead, true);

  g6.p = [finaleObjects.flexRelay[0] + 1.3, 0.55, finaleObjects.flexRelay[2]];
  assert.equal(g6.atFlexRelay, true);
  assert.ok(run(g6, 1, { interact: true }).includes('trial_aligned'));
  assert.equal(g6.chapter.milestone, 'trial_aligned');

  // 5) Final Cathedral Loom Chain Swing -> A World Rewoven (checkpoint 3 + Shrine)
  g6.p = [0, 0.55, -33.0];
  g6.v = [0, 0, -4.5];
  g6.grounded = true;
  let fj1 = false,
    fh1 = false,
    fr1 = false,
    fh2 = false,
    fr2 = false;
  for (let i = 0; i < 620 && g6.checkpoint < 3; i++) {
    const jump = !fj1 && g6.p[2] < -33.3;
    const h1 = fj1 && !fh1 && g6.p[2] < -33.6 && g6.canAttach();
    const r1 = fh1 && !fr1 && g6.p[2] < -37.8;
    const h2 = fr1 && !fh2 && g6.p[2] < -38.0 && g6.canAttach();
    const r2 = fh2 && !fr2 && g6.p[2] < -42.1;
    g6.step({ ...neutral(), z: fr2 ? 0 : -1, jump, thread: h1 || r1 || h2 || r2 });
    fj1 ||= jump;
    fh1 ||= h1;
    fr1 ||= r1;
    fh2 ||= h2;
    fr2 ||= r2;
  }
  assert.equal(g6.checkpoint, 3, 'Final Loom chain swing must land cleanly on Restored Home checkpoint 3');

  g6.p = [0, 0.4, -49.5];
  g6.v = [0, 0, 0];
  g6.grounded = true;
  assert.equal(g6.atShrine, true);
  assert.ok(run(g6, 1, { interact: true }).includes('world_rewoven'));
  assert.equal(g6.chapter.milestone, 'world_rewoven');
  assert.deepEqual(movingStormAnchor(finaleObjects.anchors[0], 0, 1.2, true), finaleObjects.anchors[0]);
  console.log("Chapter 6 (The Last Thread) moving Loom anchor, release overload clamp, Flexible Bridge, Keeper Heart, Flex Relay & A World Rewoven passed.");
}

// Chapter 7: Open World Play (Aeral Sky Archipelago — 360° swing, 11 islands, 10 Sparks, 4 Beacons, 4 Story Echoes, Sun Spire Peak & Save persistence)
{
  const g7 = new Playground(aeralArchipelago, 0, 'exploring');
  assert.equal(g7.chapter.rescued, true);

  // Verify 360-degree directional anchor targeting from Hub edge facing N, E, W, S
  g7.p = [0, 0.55, -5.2];
  g7.heading = 0; // North (-Z)
  assert.deepEqual(g7.targetPoint, openObjects.anchors[0]);
  g7.p = [5.2, 0.55, 0];
  g7.heading = -Math.PI / 2; // East (+X)
  assert.deepEqual(g7.targetPoint, openObjects.anchors[3]);
  g7.p = [0, 0.55, 5.2];
  g7.heading = Math.PI; // South (+Z)
  assert.deepEqual(g7.targetPoint, openObjects.anchors[7]);

  // 1) Collect Plaza Spark + Swing North from Hub -> Whispering Glade (checkpoint 1)
  g7.p = [OPEN_SPARKS[0].pos[0] - 0.5, 0.55, OPEN_SPARKS[0].pos[2]];
  assert.ok(run(g7, 1, { x: 1 }).includes('spark_found'));
  assert.equal(g7.openSparks.has('spark-hub'), true);

  g7.p = [0, 0.55, -2.5];
  g7.v = [0, 0, 0];
  g7.grounded = true;
  let j = false,
    h = false,
    r = false;
  for (let i = 0; i < 420 && g7.checkpoint < 1; i++) {
    const jump = !j && g7.p[2] < -4.2;
    const att = j && !h && g7.p[2] < -4.6 && g7.canAttach();
    const rel = h && !r && g7.p[2] < -11.8;
    g7.step({ ...neutral(), z: -1, jump, thread: att || rel });
    j ||= jump;
    h ||= att;
    r ||= rel;
  }
  assert.equal(g7.checkpoint, 1, 'North swing from Plaza must land on Whispering Glade (checkpoint 1)');

  // 2) Optional North Vine Bridge pull & tie shortcut -> walk to Seed Conservatory (checkpoint 3)
  g7.p = [0, 0.55, -21.8];
  g7.v = [0, 0, 0];
  g7.grounded = true;
  assert.equal(g7.targetKind, 'bridge');
  assert.equal(g7.toggle(), 'attach');
  run(g7, 230, { pull: true });
  assert.equal(g7.chapter.bridge.seated, true);
  assert.ok(run(g7, 1, { tie: true }).includes('bridged'));
  assert.equal(g7.chapter.tied, true);

  assert.ok(run(g7, 360, { z: -1 }).includes('checkpoint'));
  assert.equal(g7.checkpoint, 3, 'Must walk across woven North Vine Bridge to Seed Conservatory');

  // 3) Sideways East Swing (+X) from Plaza -> Mill Turbine Deck (checkpoint 4) -> NE Sun Spire Peak (checkpoint 10)
  g7.p = [2.2, 0.55, 0];
  g7.v = [0, 0, 0];
  g7.grounded = true;
  g7.checkpoint = 0;
  let ej = false,
    eh = false,
    er = false;
  for (let i = 0; i < 420 && g7.checkpoint !== 4; i++) {
    const jump = !ej && g7.p[0] > 4.2;
    const att = ej && !eh && g7.p[0] > 4.6 && g7.canAttach();
    const rel = eh && !er && g7.p[0] > 11.8;
    g7.step({ ...neutral(), x: 1, jump, thread: att || rel });
    ej ||= jump;
    eh ||= att;
    er ||= rel;
  }
  assert.equal(g7.checkpoint, 4, 'Sideways East (+X) swing from Plaza must land on Turbine Deck (checkpoint 4)');

  // Swing North from E1 up to elevated Sun Spire Peak (top Y = +1.2)
  g7.p = [18.5, 0.55, -1.8];
  g7.v = [0, 0, 0];
  g7.grounded = true;
  let pj = false,
    ph = false,
    pr = false;
  for (let i = 0; i < 420 && g7.checkpoint !== 10; i++) {
    const jump = !pj && g7.p[2] < -3.2;
    const att = pj && !ph && g7.p[2] < -3.6 && g7.canAttach();
    const rel = ph && !pr && g7.p[2] < -11.5;
    g7.step({ ...neutral(), z: -1, jump, thread: att || rel });
    pj ||= jump;
    ph ||= att;
    pr ||= rel;
  }
  assert.equal(g7.checkpoint, 10, 'Elevated Peak swing from E1 must land on Sun Spire Peak (checkpoint 10)');

  // 4) Collect all remaining Sparks, read 4 Lore Echoes, light all 4 Biome Beacons -> aeral_united
  for (const lore of OPEN_LORE_STONES) {
    g7.p = [lore.pos[0], lore.pos[1] + 0.55, lore.pos[2]];
    g7.v = [0, 0, 0];
    g7.grounded = true;
    assert.ok(run(g7, 1, { interact: true }).includes('lore_read'));
  }
  assert.equal(g7.openLore.size, 4);

  for (let i = 0; i < OPEN_BEACONS.length; i++) {
    const b = OPEN_BEACONS[i];
    g7.p = [b.pos[0], b.pos[1] + 0.55, b.pos[2]];
    g7.v = [0, 0, 0];
    g7.grounded = true;
    const sigs = run(g7, 1, { interact: true });
    assert.ok(sigs.includes(i === 3 ? 'aeral_united' : 'beacon_lit'));
  }
  assert.equal(g7.openBeacons.size, 4);
  assert.equal(g7.chapter.milestone, 'aeral_united');
  assert.deepEqual(movingOpenAnchor(openObjects.anchors[5], 5, 1.2, true), openObjects.anchors[5]);

  // 5) CampaignSave roundtrip persistence for Open World Play
  const decodedOpen = decodeCampaign(
    encodeCampaign({
      version: 1,
      activeChapter: 7,
      unlockedChapter: 7,
      ch2Checkpoint: 3,
      ch2Milestone: 'revived',
      ch2MemoryRead: true,
      ch3Checkpoint: 3,
      ch3Milestone: 'water_restored',
      ch3MemoryRead: true,
      ch4Checkpoint: 3,
      ch4Milestone: 'calm_restored',
      ch4MemoryRead: true,
      ch5Checkpoint: 3,
      ch5Milestone: 'door_opened',
      ch5MemoryRead: true,
      ch6Checkpoint: 3,
      ch6Milestone: 'world_rewoven',
      ch6MemoryRead: true,
      openCheckpoint: 10,
      openMilestone: 'aeral_united',
      openSparks: OPEN_SPARKS.map((s) => s.id),
      openBeacons: OPEN_BEACONS.map((b) => b.id),
      openLore: OPEN_LORE_STONES.map((l) => l.id),
      openBridgeTied: true,
    }),
  );
  assert.equal(decodedOpen.activeChapter, 7);
  assert.equal(decodedOpen.openCheckpoint, 10);
  assert.equal(decodedOpen.openSparks.length, 10);
  assert.equal(decodedOpen.openBeacons.length, 4);
  console.log('Open World Play (Aeral Archipelago) 360° swing, 11 islands, 10 Sparks, 4 Beacons, 4 Story Echoes, Sun Spire Peak & save persistence passed.');
}
