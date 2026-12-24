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

const game = name=>loadTs('game/wildhatch/'+name+'.ts')
const {Battle,END}=game('battle')
const {fresh,write,load,purchase,settle,equip,upgrade}=game('save')
const {stages,units,pairs,hybrid,pairFor,picture}=game('content')
const advance=(b,t)=>{while(b.tick<t&&!b.result)b.step()}
for(const [lane,hp,id] of [[0,930,12],[1,840,15],[-1,770,undefined]]){
 const b=new Battle(1,fresh())
 b.arm(lane)
 advance(b,269)
 assert.equal(b.hatch,undefined)
 advance(b,270)
 assert.equal(b.hatch?.id,id)
 assert.equal(b.egg,-1)
 const owl=b.army.find(a=>a.id===8)
 if(id){
   assert.equal(b.shots.length,1)
   assert.equal(b.command(),'')
   if(id===15){
     assert.equal(owl.silence,120)
     assert.equal(owl.casting,0)
   }
 }else{
   assert.match(b.arm(0),/late/)
   advance(b,291)
   assert.equal(b.hp[0],hp)
   b.arm(2)
   advance(b,630)
   assert.equal(b.hatch.id,12)
   continue
 }
 advance(b,291)
 assert.equal(b.hp[0],hp)
}
export const inputs={}
function attempt(n,lane,policy=0,save=fresh(),record=false){
 const b=new Battle(n,save)
 if(record)inputs[n]={lane,actions:{}}
 b.arm(lane)
 while(!b.result){
  if(b.tick%10===0){
   const boss=b.boss?.hp>0?b.boss:null
   const front=b.army.filter(f=>f.team).sort((a,c)=>a.x-c.x)[0]
   const l=boss?boss.lane:policy===0?1:policy===1?0:policy===2?2:policy===3?(front?.lane??1):b.deployed%3
   const card=[0,0,2,0,1][b.deployed%5]
   const placed=!b.deploy(card,l)
   const cast=b.hatch&&!b.command()
   if(record&&(placed||cast))inputs[n].actions[b.tick/10]={card:placed?card:-1,l,cast}
  }
  b.step()
 }
 return b
}

global.localStorage={items:new Map(),getItem(k){return this.items.get(k)},setItem(k,v){this.items.set(k,v)}}
{
 const p=fresh()
 assert.ok(purchase(p,3));assert.equal(p.gold,180)
 assert.ok(!purchase(p,3));assert.ok(purchase(p,4));assert.equal(p.gold,30)
 assert.ok(!purchase(p,7));assert.ok(!purchase(p,1,true));assert.ok(!purchase(p,12,true))
 const b=new Battle(1,p,()=>write(p))
 b.arm(1);advance(b,270);assert.equal(load().found[15].source,'Scorpion')
 b.hp[0]=0;b.step()
 assert.equal(b.result,'Defeat');assert.equal(settle(p,b).gold,0)
 const q=load()
 assert.ok(equip(q,[0,2,15]));assert.ok(!equip(q,[]));assert.ok(!equip(q,[1,1]))
 const replay=new Battle(1,q)
 assert.equal(replay.egg,-1);replay.arm(1);advance(replay,270)
 assert.equal(replay.fresh,false);assert.equal(Object.keys(q.found).length,1)
 assert.ok(q.base.includes(0)&&q.base.includes(2))
 for(const n of [1,2,2]){
  const win={n,hp:[120,0],result:'Victory',paid:false}
  settle(q,win);assert.equal(settle(q,win),undefined)
 }
 assert.equal(q.gold,260);assert.ok(purchase(q,1,true));assert.equal(q.gold,305)
 assert.ok(!purchase(q,1,true));assert.ok(upgrade(q,0)&&upgrade(q,0));assert.ok(!upgrade(q,0))
 assert.equal(q.gold,25)
}
{
 const b=new Battle(1,fresh())
 b.arm(0);b.arm(-1)
 advance(b,269);assert.equal(b.hatch,undefined)
 b.arm(0);b.arm(1);advance(b,270)
 assert.equal(b.hatch.id,15)
 advance(b,700);assert.equal(b.hatch.id,15)
 const last=new Battle(1,fresh())
 last.tick=END-1;last.next=100;last.arm(0);last.hp=[200,200]
 for(const s of stages[0].shots.slice(0,2)){
  last.launch({...s,lane:0});last.shots.at(-1).cross=END
 }
 last.shots.reverse();last.step()
 assert.equal(last.hatch.id,12);assert.equal(last.shots.length,1);assert.equal(last.result,'Draw')
 const both=new Battle(1,fresh());both.hp=[0,0];both.step();assert.equal(both.result,'Draw')
 const boss=new Battle(6,fresh());advance(boss,181);boss.siege(1,2000,1)
 assert.equal(boss.hp[1],1);boss.tick=END-1;boss.step();assert.equal(boss.result,'Defeat')
 const fight=new Battle(1,fresh())
 assert.ok(fight.deploy(0,-1));assert.equal(fight.energy,5);assert.equal(fight.deploy(0,1),'')
 assert.match(fight.deploy(0,1),/cool/);assert.match(fight.deploy(1,1),/energy/)
 for(let i=0;i<5;i++)fight.add(1,0,1)
 fight.energy=10;assert.match(fight.deploy(1,1),/full/);assert.equal(fight.energy,10)
 fight.arm(1);fight.add(3,1,1,13);advance(fight,59)
 assert.equal(fight.egg,1);assert.ok(fight.bolt[0]>0)
 const air=new Battle(1,fresh());air.next=100
 const eagle=air.add(2,0,2,30),spider=air.add(6,1,2,43)
 advance(air,16);assert.ok(eagle.grounded);assert.ok(spider.hp>0)
 const duel=new Battle(1,fresh())
 duel.deploy(0,1);duel.arm(1);advance(duel,270)
 const owl=duel.army.find(a=>a.id===8)
 assert.ok(owl.casting)
 assert.equal(duel.focus(),owl)
 assert.ok(owl.hp>0)
 duel.command();assert.equal(owl.casting,0);assert.equal(owl.silence,120)
 advance(duel,271);assert.equal(owl.silence,119)
}
for(const [i,[a,b]] of pairs.entries()){
 assert.equal(pairFor(b,a),i)
 for(let j=0;j<6;j++)assert.equal(units[hybrid(i,j)].power,j)
}
for(let i=0;i<units.length;i++)assert.ok(fs.existsSync('public/games/wildhatch/'+picture(i)+'.webp'))
assert.equal(stages.length,30)
assert.equal(stages.filter(s=>s.boss>=0).length,5)
assert.equal(new Set(units.slice(0,48).map(d=>d.name)).size,48)
assert.equal(new Set(units.slice(12,48).map((_,i)=>picture(12+i))).size,36)
assert.equal(stages.find(s=>s.shots.some(v=>v.power===5)).n,12)
const campaign=fresh()
const times=[]
for(const s of stages){
 assert.equal(game('save').nextStage(campaign),s.n)
 assert.ok(s.hint&&s.waves.every(w=>units[w.id]&&w.lane>=0&&w.lane<3))
 assert.ok(s.shots.every(a=>game('content').sources[a.power]&&a.tick<END-90))
 assert.ok(fs.existsSync('public/games/wildhatch/field'+s.region+'.webp'))
 const policies=[4,3,0,1,2]
 const wins=policies.filter(p=>attempt(s.n,s.shots[0].lane,p).result==='Victory')
 assert.ok(wins.length,'starter strategy required on '+s.n)
 const b=attempt(s.n,s.shots[0].lane,wins[0],campaign,true)
 assert.equal(b.result,'Victory')
 assert.equal(b.shielded,false)
 assert.equal(settle(campaign,b).gold,s.reward)
 times.push(b.tick/30)
 if(process.env.VERBOSE)console.log(s.n,wins,b.tick/30,b.hp)
}
assert.equal(game('save').nextStage(campaign),30)
assert.ok([0,1,2,3,4].some(p=>attempt(1,1,p).result==='Victory'))
assert.equal(campaign.gold,3700)
for(let id=3;id<12;id++)assert.ok(purchase(campaign,id))
for(let family=0;family<6;family++){
 campaign.pair=family
 for(let power=0;power<6;power++){
  const stage=stages.find(s=>s.shots.some(v=>v.power===power))
  const shot=stage.shots.find(v=>v.power===power)
  const b=new Battle(stage.n,campaign)
  advance(b,shot.tick);b.arm(shot.lane);advance(b,shot.tick+90)
  assert.equal(b.hatch?.id,hybrid(family,power))
  assert.ok(equip(campaign,[b.hatch.id]))
 }
}
assert.equal(Object.keys(campaign.found).length,36)
assert.ok(write(campaign))
localStorage.setItem(game('save').key,'{')
assert.equal(Object.keys(load().found).length,36)
global.localStorage={getItem(){throw Error()},setItem(){throw Error()}}
assert.equal(load().gold,300);assert.equal(write(campaign),false)
const healer=new Battle(1,fresh())
healer.next=999
const victim=healer.add(1,1,1,60)
victim.hp=100
const supporter=healer.add(8,1,1,63)
supporter.silence=120
advance(healer,119);assert.equal(victim.hp,100)
advance(healer,135);assert.ok(victim.hp>100)
// Feed input around a catch with a nine-frame, 5 FPS span. No frame is a game tick.
const {Session}=game('session')
const run=new Session()
run.battle=new Battle(1,fresh())
run.running=true
run.battle.tutorial=false
run.battle.arm(1)
advance(run.battle,251)
global.requestAnimationFrame=()=>1
for(let i=1;i<=9;i++)run.animate(200*i)
assert.equal(run.battle.hatch?.id,15)
assert.equal(run.battle.shots.length,0)
assert.equal(run.battle.hp[0],840)
const timeout=new Battle(1,fresh())
timeout.tick=END-1;timeout.next=999
timeout.max=[1050,1000];timeout.hp=[525,500]
timeout.step();assert.equal(timeout.result,'Draw')
assert.equal(timeout.deploy(0,1),'Choose a card and lane')
const blocked=new Battle(1,fresh())
blocked.next=999
blocked.arm(1);advance(blocked,270)
assert.match(blocked.command(),/target/);assert.equal(blocked.commandAt,0)
blocked.add(8,1,1,81)
assert.equal(blocked.command(),'');assert.match(blocked.command(),/cooling/)
blocked.hatch.hp=0;blocked.step();assert.match(blocked.command(),/spent/)
console.log('PASS · 30 stages, 150 strategy trials, 36 recipes, saves, economy, commands and combat')
console.log('Starter route, seconds',times.map(Math.round).join(', '))


