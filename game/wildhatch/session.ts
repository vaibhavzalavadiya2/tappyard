import { Battle, STEP } from './battle'
import { Field } from './field'
import { Music } from './audio'
import { fresh, load, write, nextStage, settle, type Save } from './save'

export type Screen='loading'|'error'|'home'|'map'|'lab'|'book'|'market'|'squad'|'fort'|'battle'|'pause'|'results'
export class Session {
 p=fresh()
 screen:Screen='loading'
 battle:Battle|null=null
 prize?:ReturnType<typeof settle>
 field?:Field
 music=new Music()
 stage=1
 selected=-1
 lane=1
 message=''
 until=0
 memory=false
 version=0
 notify=()=>{}
 snapshot=()=>this.version
 subscribe=(cb:()=>void)=>{this.notify=cb;return ()=>{this.notify=()=>{}}}
 redraw=()=>{this.version++;this.notify()}
 root?:HTMLElement
 last=0
 acc=0
 frame=0
 running=false
 stamp=0
 reveal=-1
 scroll=0
 change(fn:(p:Save)=>void){fn(this.p);this.save()}
 clear(){this.selected=-1;this.redraw()}
 skip(){if(this.battle)this.battle.tutorial=false;this.redraw()}
 choose(n:number){this.stage=n;this.redraw()}
 inspect(id:number){this.reveal=id;this.go('lab')}
 toSquad(id:number){this.reveal=id;this.go('squad')}
 remember(y:number){this.scroll=y}
 connect(hooks:Session['hooks']){this.hooks=hooks}
 hooks?:{start:(n:number)=>void,end:(b:Battle)=>void}
 save=()=>{
  this.memory=!write(this.p)
  this.music.volume=this.p.mute?0:this.p.volume/100
  if(!this.music.volume)this.music.stop()
  this.redraw()
 }
 mute=()=>{
  this.p.mute=!this.p.mute
  this.save()
  this.music.unlock()
  if(!this.p.mute&&this.screen==='battle')this.music.start()
 }
 init(root:HTMLElement){
  this.root=root
  this.p=load()
  this.stage=nextStage(this.p)
  this.save()
  this.field=new Field(root.querySelector('canvas')!)
  const observer=new ResizeObserver(()=>{this.field?.resize();this.paint()})
  observer.observe(root)
  const hidden=()=>{if(document.hidden){this.pause();this.music.stop()}}
  document.addEventListener('visibilitychange',hidden)
  void this.open()
  return ()=>{
   this.stamp++;this.stop();this.music.destroy();observer.disconnect()
   document.removeEventListener('visibilitychange',hidden)
   if(this.battle&&!this.battle.result)this.hooks?.end(this.battle)
  }
 }
 async open(stage=0){
  const ticket=++this.stamp
  this.go('loading')
  const region=stage?Math.floor((stage-1)/6):0
  try{
   await this.field?.load(region,this.p)
  }catch{if(ticket===this.stamp)this.go('error');return}
  if(ticket!==this.stamp)return
  if(!stage){this.go('home');return}
  this.stage=stage;this.p.started=true
  this.battle=new Battle(stage,this.p,this.save,this.music.play)
  this.p.tutorial=false;this.save()
  this.hooks?.start(stage)
  this.prize=undefined;this.lane=1;this.acc=0
  this.go('battle')
  if(document.hidden)this.pause()
 }
 start=(stage=this.stage)=>{
  if(stage>nextStage(this.p)||stage<1)return
  this.music.unlock()
  if(this.battle&&!this.battle.result)this.hooks?.end(this.battle)
  this.battle=null
  void this.open(stage)
 }
 go=(screen:Screen)=>{
  this.stop()
  this.screen=screen
  if(screen==='battle')this.music.start()
  this.selected=-1;this.message=''
  this.root?.focus({preventScroll:true})
  if(screen==='home'||screen==='battle'){
   this.running=true;this.last=0;this.frame=requestAnimationFrame(this.animate)
  }
  this.redraw()
 }
 map=()=>{
  if(this.battle&&!this.battle.result)this.hooks?.end(this.battle)
  this.battle=null;this.reveal=-1;this.go('map')
 }
 pause=()=>{if(this.screen==='battle')this.go('pause')}
 resume=()=>{if(this.screen==='pause'){this.music.unlock();this.go('battle')}}
 stop(){
  this.running=false
  cancelAnimationFrame(this.frame)
  this.music.stop()
 }
 paint(alpha=1){
  this.field?.draw(this.battle,this.p,this.battle?(this.battle.tick+alpha)*STEP:performance.now()/1000,alpha)
 }
 animate=(now:number)=>{
  if(!this.running)return
  const b=this.battle
  if(!this.last)this.last=now
  if(b){
   this.acc+=Math.min(.2,(now-this.last)/1000)*(b.teaching?.52:1)
   const before=b.tick
   while(this.acc>=STEP&&!b.result){
    b.step();this.acc-=STEP
   }
   if(b.result){
    this.paint()
    this.prize=settle(this.p,b)
    this.save();this.hooks?.end(b);this.go('results')
    this.music.play(b.result==='Victory'?'win':'loss')
    return
   }
   if(b.hatchTime>before)this.selected=-1
   if(Math.floor(b.tick/3)!==Math.floor(before/3))this.redraw()
   this.paint(this.acc/STEP);this.last=now
  }else if(!this.field?.w||now-this.last>40||this.last===now){
   this.paint();this.last=now
  }
  this.frame=requestAnimationFrame(this.animate)
 }
 feedback(text:string){
  this.message=text;this.until=(this.battle?.tick||0)+39;this.redraw()
 }
 select=(i:number)=>{
  const b=this.battle
  if(!b||this.screen!=='battle')return
  if(i===5&&b.hatch){this.selected=-1;this.feedback(b.command());return}
  if(i===5&&b.egg>=0){b.arm(-1);this.selected=-1;this.feedback('Egg recalled');return}
  if(i<5&&b.squad[i]===undefined){this.feedback('Empty squad slot');return}
  this.selected=this.selected===i?-1:i
  this.feedback('')
 }
 place=(lane:number,i=this.selected)=>{
  const b=this.battle
  if(!b||this.screen!=='battle')return
  this.selected=-1;this.lane=lane
  this.root?.focus({preventScroll:true})
  this.feedback(i===5?b.arm(lane):i<0?'':b.deploy(b.squad[i],lane))
 }
 key=(e:KeyboardEvent)=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.target instanceof HTMLInputElement||e.repeat)return
  const code=e.code
  if(code==='KeyM'){this.mute();return}
  if(this.screen==='pause'&&code==='Escape'){this.resume();return}
  if(this.screen!=='battle')return
  if(code==='Escape'){if(this.selected===-1)this.pause();else this.select(this.selected)}
  else if(/^Digit[1-5]$/.test(code))this.select(+code[5]-1)
  else if(code==='KeyE'||code==='Space'&&this.battle?.hatch)this.select(5)
  else if(code==='ArrowUp'||code==='ArrowDown'){this.lane=(this.lane+(code==='ArrowUp'?2:1))%3;this.redraw()}
  else if(code==='Enter'&&this.selected>=0)this.place(this.lane)
  else return
  e.preventDefault()
 }
}
