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
