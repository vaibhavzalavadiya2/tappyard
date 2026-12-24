import { units, stages, hybrid, lanes, type Forecast } from './content'
import { discover, type Save } from './save'

export const STEP=1/30, END=2700, LINE=18
export type Shot=Forecast & {id:number,cross:number,passed:boolean}
export type Effect={kind:string,x:number,to:number,lane:number,age:number,duration:number,id:number}
export class Fighter {
 data
 hp
 prev
 moving=false
 hurt=0
 swing=0
 target=0
 ready=0
 casting=0
 slow=0
 grounded=0
 immune=0
 silence=0
 shield=0
 weak=0
 burn=0
 exposed=0
 special=0
 charged=false
 leap=0
 from=0
 constructor(public uid:number,public id:number,public team:number,public lane:number,public x:number){
  this.data=units[id]
  this.hp=this.data.hp
  this.prev=x
 }
 get air(){return this.data.air&&!this.grounded&&!this.leap}
 get support(){return this.id===8||this.data.family===4}
 get boss(){return this.id>=49}
}
const distance=(a:Fighter,b:Fighter)=>Math.abs(a.x-b.x)
const clamp=(x:number)=>Math.max(0,Math.min(x,100))
export class Battle {
 tick=0
 stage
 hp
 max
 energy
 cd=Array<number>(48).fill(0)
 squad
 pair
 ranks
 army:Fighter[]=[]
 shots:Shot[]=[]
 fx:Effect[]=[]
 egg=-1
 hatch?:Fighter
 fresh=false
 hatchTime=0
 commandAt=0
 used=false
 deployed=0
 next=0
 budget
 uid=1
 result=''
 reason=''
 paid=false
 lastHit=''
 boss?:Fighter
 shielded
 bolt=[0,0]
 bossLane=1
 bossMove=''
 recovery=0
 hazard=-1
 warning=''
 tutorial
 constructor(public n:number,private profile:Save,public persist=()=>{},public sound=(cue:string)=>{void cue}){
  this.stage=stages[n-1]
  this.squad=[...profile.squad]
  this.ranks=[...profile.ranks]
  this.pair=profile.pair
  this.tutorial=n===1&&profile.tutorial
  this.hp=[1000+50*this.ranks[0],1000]
  this.max=[...this.hp]
  this.energy=5+.25*this.ranks[2]
  this.budget=this.stage.budget
  this.shielded=this.stage.boss>=0
 }
 get teaching(){return this.tutorial&&this.tick>=180&&this.tick<270&&!this.hatch}
 get upcoming(){return this.stage.waves[this.next]}
 get signal(){
  const w=this.upcoming
  return w&&units[w.id].cost<=this.budget&&this.count(1,w.lane)<6?w:undefined
 }
 get incoming(){return this.stage.shots.filter(s=>s.tick>this.tick&&s.tick<=this.tick+78)}
 add(id:number,team:number,lane:number,x=team?100:0){
  const f=new Fighter(this.uid++,id,team,lane,x)
  this.army.push(f)
  return f
 }
 effect(kind:string,x:number,lane:number,to=x,id=0,duration=14){
  if(this.fx.length>=60)this.fx.shift()
  this.fx.push({kind,x,lane,to,id,duration,age:0})
 }
 count(team:number,lane:number){
  return this.army.filter(f=>f.team===team&&f.lane===lane&&!f.boss&&f!==this.hatch).length
 }
 deploy(id:number,lane:number){
  if(this.result||![0,1,2].includes(lane)||!this.squad.includes(id))return 'Choose a card and lane'
  if(this.cd[id]>this.tick)return 'Card cooling down'
  if(this.energy<units[id].cost)return 'Need '+units[id].cost+' energy'
  if(this.count(0,lane)>=6)return 'Lane full'
  this.energy-=units[id].cost
  this.cd[id]=this.tick+60
  this.add(id,0,lane)
  this.deployed++
  this.effect('deploy',0,lane)
  this.sound('deploy')
  return ''
 }
 arm(lane:number){
  if(this.result||this.hatch||![-1,0,1,2].includes(lane))return 'Egg unavailable'
  this.egg=lane
  this.sound('egg')
  if(this.shots.some(s=>s.lane===lane&&s.passed))return 'Too late · armed for next shot'
  return ''
 }
 launch(s:Forecast){
  const cross=this.tick+(this.n<=6?90:81)
  this.shots.push({...s,tick:this.tick,id:this.uid++,passed:false,cross})
  this.sound('power'+s.power)
 }
 shotX(s:Shot,t=this.tick){return 100-(100-LINE)*(t-s.tick)/(s.cross-s.tick)}
 private intercept(){
  // Resolve crossings first, including ties and a launch on the last tick.
  for(const s of this.shots.sort((a,b)=>a.cross-b.cross||a.id-b.id)){
   if(!s.passed&&this.tick>=s.cross){
    s.passed=true
    if(!this.hatch&&this.egg===s.lane){
     const id=hybrid(this.pair,s.power)
     this.hatch=this.add(id,0,s.lane,LINE)
     this.egg=-1
     this.hatchTime=this.tick
     this.fresh=discover(this.profile,id,this.n)
     this.persist()
     this.effect('hatch',LINE,s.lane,LINE,s.power,28)
     this.sound('hatch')
     s.damage=0
    }
   }
   if(s.damage&&this.shotX(s)<=0){
    this.siege(0,s.damage,s.lane)
    this.lastHit='A '+lanes[s.lane].toLowerCase()+' shot cost '+s.damage+' HP.'
    s.damage=0
   }
  }
  this.shots=this.shots.filter(s=>s.damage)
 }
 private siege(team:number,damage:number,lane:number){
  this.hp[team]=Math.max(team===1&&this.shielded?1:0,this.hp[team]-damage)
  this.effect('siege',team?100:0,lane)
  this.sound('siege')
 }
 private hurt(f:Fighter,amount:number,origin:number){
  if(f.hp<=0)return
  const front=f.id===1&&(origin-f.x)*(f.team?-1:1)>0
  f.hp-=Math.max(1,(amount-f.data.armor)*(front?.72:1)*(f.shield?.48:1)*(f.exposed?1.65:1))
  f.hurt=5
  this.effect('hit',f.x,f.lane,origin)
  if(f.hp<=0){
   this.effect('fall',f.x,f.lane,f.team,f.id,15)
   if(f.boss){
    this.shielded=false
    this.bossMove=''
    this.hazard=-1
    this.recovery=0
    this.siege(1,360,f.lane)
    this.effect('break',100,f.lane,100,0,45)
   }
  }
 }
 private snare(f:Fighter,duration:number){
  if(f.immune)return
  f.slow=f.boss?Math.floor(duration/3):duration
  f.grounded=f.slow
  f.immune=f.slow+75
 }
 focus(f=this.hatch){
  if(!f||f.hp<=0)return
  const {power,family}=f.data
  const targets=this.army.filter(t=>t.team!==f.team&&t.hp>0&&(t.lane===f.lane||power===0&&f===this.hatch))
  if(power===4&&family!==1)return f
  const score=(a:Fighter)=>power===0?targets.filter(b=>a.lane===b.lane&&distance(a,b)<22).length:
    power===3&&family===0?(a.support?3:a.data.range>10?2:1):0
  return targets.sort((a,b)=>score(b)-score(a)||distance(f,a)-distance(f,b))[0]
 }
 command(){
  if(this.result||!this.hatch||this.hatch.hp<=0)return 'Command spent'
  if(this.tick<this.commandAt)return 'Command cooling down'
  const target=this.focus()
  if(!target)return 'No target in this lane'
  this.cast(this.hatch,target,true)
  this.used=true
  this.commandAt=this.tick+360
  return ''
 }
 private cast(f:Fighter,t:Fighter,manual:boolean){
  const {power:p,family:k}=f.data
  const scale=manual?1:.45
  const friends=this.army.filter(a=>a.team===f.team&&a.lane===f.lane&&a.hp>0)
  const group=this.army.filter(a=>a.team!==f.team&&a.lane===t.lane&&a.hp>0&&distance(t,a)<(p===2?40:22))
  this.sound(p===3&&k===0?'sweep':'power'+p)
  this.effect('cast',f.x,t.lane,t.x,p,22)
  if(k===4)for(const a of friends)if(!a.silence)a.hp=Math.min(a.data.hp,a.hp+32*scale)
  if(k===5)for(const a of friends)a.shield=Math.max(a.shield,60*scale)
  if(k===3)this.snare(t,60*scale)
  if(k<=2&&f.lane===t.lane&&t!==f){
   f.from=f.x
   f.x=clamp(t.x-5)
   f.leap=15
   f.grounded=45
   f.swing=10
   f.target=t.uid
   if(k===1&&!t.boss)t.x=clamp(t.x+8)
   if(k===2)f.shield=25
  }
  if(p===4){
   for(const a of k===1?friends:[f])a.shield=150*scale
   return
  }
  if(p===3){
   t.silence=120*scale
   t.casting=0
   if(t.support){t.swing=0;this.sound('cut')}
  }
  if(p===5)t.weak=120*scale
  const victims=p===0||p===1?group:p===2?[t,...group.filter(a=>a!==t)].slice(0,3):[t]
  for(const a of victims){
   if(p===1)this.snare(a,90*scale)
   if(p===0)a.burn=90*scale
   if(p===2)this.effect('cast',t.x,a.lane,a.x,2)
   this.hurt(a,[64,35,68,42,0,90][p]*scale,f.x)
  }
 }
 private act(f:Fighter){
  const d=f.data,dir=f.team?-1:1,gate=f.team?0:100
  f.moving=false
  for(const key of ['hurt','slow','grounded','immune','silence','shield','weak','exposed','leap'] as const)
   if(f[key]>0)f[key]=Math.max(0,f[key]-1)
  if(f.burn>0&&--f.burn%30===0)this.hurt(f,13,f.x)
  if(f.hp<=0||f.boss&&(this.bossMove||this.recovery>this.tick))return
  const lane=this.army.filter(a=>a.lane===f.lane&&a.hp>0&&a!==f)
  const allies=lane.filter(a=>a.team===f.team)
  const enemies=lane.filter(a=>a.team!==f.team&&(d.range>10||d.air||!a.air||a.swing>0&&a.data.range<=10))
    .sort((a,b)=>distance(a,f)-distance(b,f))
  if(f.id===10&&this.tick>=f.special&&allies.length){
   const a=allies.find(a=>distance(f,a)<25&&!a.shield)
   if(a){a.shield=82;f.special=this.tick+180}
  }
  if(d.family>=0&&f!==this.hatch&&this.tick>=f.special&&enemies.some(a=>distance(f,a)<27)){
   const target=this.focus(f)
   if(target){this.cast(f,target,false);f.special=this.tick+390;return}
  }
  if(f.swing>0){
   const a=lane.find(a=>a.uid===f.target)
   if(f.casting&&(!a||f.silence||a.silence||a.hp>=a.data.hp)){
    f.swing=f.casting=0
    return
   }
   if(--f.swing)return
   f.ready=this.tick+d.delay-d.windup
   if(f.casting){
    f.casting=0
    if(a){a.hp=Math.min(a.data.hp,a.hp+19);this.sound('heal')}
    return
   }
   const dmg=d.damage*(f.weak?.55:1)
   if(f.target===-1){
    this.siege(1-f.team,Math.round(dmg*(f.id===9?2:f.id===1?.4:1)*(f.team?1:.76)),f.lane)
    if(f.team)this.lastHit=d.name+' reached your '+lanes[f.lane].toLowerCase()+' gate.'
   }else if(a&&distance(f,a)<d.range+6&&a.team!==f.team){
    if(f.id===6)this.snare(a,50)
    if(f.id===3)a.silence=60
    if((f.id===5||d.family===1)&&!f.charged){
     if(!a.boss)a.x=clamp(a.x+dir*10)
     f.charged=true;f.exposed=45
    }
    const pack=f.id===4&&allies.some(b=>b.id===4&&distance(f,b)<15)
    const isolated=f.id===7&&!enemies.some(b=>b!==a&&distance(a,b)<18)&&a.id!==1
    this.hurt(a,dmg*(pack?1.3:isolated?1.6:1),f.x)
    if(d.range>10)this.effect('bolt',f.x,f.lane,a.x)
    if(f.id===9||f.id===11)for(const b of enemies)if(b!==a&&distance(b,a)<13)this.hurt(b,dmg*.5,f.x)
    this.sound(d.sound)
    if(d.air&&d.range<=10)f.grounded=20
   }
   return
  }
  const patient=f.id===8&&!f.silence&&allies.find(a=>!a.silence&&a.hp<a.data.hp&&distance(f,a)<=d.range)
  const target=patient||(f.air&&d.range<=10&&enemies.find(a=>a.support||a.data.range>10))||enemies[0]
  const dist=target?distance(f,target):Infinity
  if(dist<=d.range||Math.abs(gate-f.x)<=d.range&&(!target||dist>d.range&&dir*(target.x-f.x)<0)){
   if(this.tick>=f.ready){
    f.swing=d.windup;f.target=dist<=d.range?target.uid:-1
    f.casting=patient?patient.uid:0
   }
   return
  }
  const sign=target&&target.x<f.x?-1:target?1:dir
  if(allies.some(a=>a.air===f.air&&(a.x-f.x)*sign>0&&(a.x-f.x)*sign<6&&a.uid<f.uid))return
  const leap=f.id===7&&!f.charged&&dist<21&&enemies.length===1
  if(leap){f.charged=true;f.from=f.x;f.leap=11}
  f.moving=true
  f.x=clamp(f.x+sign*(leap?dist-6:d.speed*STEP*(f.slow?.36:1)))
 }
 private encounter(){
  const s=this.stage,t=this.tick
  if(s.boss>=0&&t===180)this.boss=this.add(s.boss,1,1,90)
  if(s.region>0&&s.region<4&&s.boss<0&&t>=360){
   const phase=(t-360)%540
   if(phase===0){
    this.hazard=(s.n+Math.floor((t-360)/540)*2)%3
    this.warning=lanes[this.hazard]+' · '+['','Burrow','Ice patch','Hot ground'][s.region]
   }
   if(phase===75&&s.region===1&&this.budget>=2&&this.count(1,this.hazard)<6){
    this.add(4,1,this.hazard,36);this.budget-=2
   }
   if(phase>=75&&phase<180&&s.region>1)for(const a of this.army){
    if(a.lane!==this.hazard||a.air)continue
    if(s.region===2)a.slow=6
    if(s.region===3&&phase%25===0)this.hurt(a,12,a.x)
   }
   if(phase===(s.region===1?90:180)){this.hazard=-1;this.warning=''}
  }
  const boss=this.boss
  if(boss&&boss.hp>0){
   const elapsed=t-(s.region===4?300:420),period=s.region===4?210:450
   const phase=elapsed%period
   const cycle=Math.floor(elapsed/period)%3
   if(phase===0){
    this.bossLane=s.region>=3?[0,2,1][cycle]:boss.lane
    this.bossMove=['Slam','Burrow','Charge','Breath',['Curse','Freeze','Inferno'][cycle]][s.region]+' · '+lanes[this.bossLane]
    this.hazard=this.bossLane
    this.sound('power4')
   }
   if(phase===90){
    this.bossMove='';this.hazard=-1
    const defenders=this.army.filter(a=>!a.team&&a.lane===this.bossLane&&(!a.air||s.region>=3))
    if(s.region===1)boss.x=Math.max(17,Math.min(45,...defenders.map(a=>a.x))-9)
    if(s.region===2&&!defenders.some(a=>a.id===1))boss.x=Math.max(12,boss.x-17)
    for(const a of defenders){
     if(s.region===4&&cycle===0)a.weak=100
     else if(s.region===4&&cycle===1)this.snare(a,80)
     else if(s.region>=3)a.burn=90
     this.hurt(a,a.id===1?34:s.region>=3?32:71,boss.x)
    }
    if(!defenders.length&&s.region<3)this.siege(0,68,this.bossLane)
    this.effect('cast',boss.x,this.bossLane,0,4,25)
    this.recovery=t+(s.region===4?45:120);boss.exposed=this.recovery-t
   }
  }
  while(this.upcoming?.tick<=t){
   const w=this.upcoming
   if(this.budget>=units[w.id].cost&&this.count(1,w.lane)<6){
    const a=this.add(w.id,1,w.lane)
    if(this.n===1&&!this.next)a.hp-=105
    // The opening Owl channels during the first catch. Replays use the same timing.
    if(this.n===1&&a.id===8&&t<180)a.data={...a.data,delay:32}
    this.budget-=a.data.cost
   }
   this.next++
  }
  for(const shot of s.shots)if(shot.tick===t)this.launch(shot)
 }
 step(){
  if(this.result)return
  this.tick++
  this.energy=Math.min(10,this.energy+1/42)
  this.fx=this.fx.filter(e=>++e.age<e.duration)
  for(const f of this.army)f.prev=f.x
  this.encounter()
  this.intercept()
  for(const f of this.army)if(f.hp>0)this.act(f)
  for(const team of [0,1]){
   if(this.bolt[team]>this.tick)continue
   const x=team*100
   const a=this.army.filter(u=>u.hp>0&&u.team!==team&&Math.abs(x-u.x)<=25)
    .sort((a,b)=>Math.abs(x-a.x)-Math.abs(x-b.x))[0]
   if(!a)continue
   this.bolt[team]=this.tick+26
   this.effect('bolt',x,a.lane,a.x)
   this.hurt(a,team?20:25*(1+this.ranks[1]*.05),x)
  }
  this.army=this.army.filter(f=>f.hp>0)
  const [left,right]=this.hp
  if(!left||!right||this.tick>=END){
   const diff=left*this.max[1]-right*this.max[0]
   this.result=!left&&!right?'Draw':this.shielded?'Defeat':diff>0?'Victory':diff<0?'Defeat':'Draw'
   this.reason=!left&&!right?'Both forts fell':!right?'Enemy fort destroyed':!left?'Your fort fell':
    this.shielded?'Boss survived the bell':!diff?'Equal fort health':'Time · higher fort health wins'
  }
 }
}

