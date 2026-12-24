import { Battle, LINE, type Fighter } from './battle'
import { colors, path, picture } from './content'
import type {Save} from './save'

export const gate=.091, socket=gate+LINE*.01*(1-2*gate)
export const laneY=(i:number)=>.34+i*.195
export function laneAt(rect:DOMRect,x:number,y:number){
 const v=(y-rect.top)/rect.height
 return x<rect.left||x>rect.right||v<.208||v>.81?-1:Math.min(2,Math.floor((v-.208)/.195))
}
type Key=string|number
const caster=[11,23,10,3,12,24]
export class Field {
 c
 w=0
 h=0
 cache=document.createElement('canvas')
 images=new Map<Key,HTMLImageElement>()
 region=-1
 constructor(public canvas:HTMLCanvasElement){
  this.c=canvas.getContext('2d',{alpha:false})!
 }
 async load(region:number,p:Save){
  const keys:Key[]=['teal','ruby','field'+region,21,23,...Array.from({length:16},(_,i)=>i),
   ...p.squad.map(picture),...Array.from({length:6},(_,i)=>picture(12+p.pair*6+i))]
  if(region>0)keys.push(22,24)
  await Promise.all([...new Set(keys)].map(async k=>{
   if(this.images.get(k)?.naturalWidth)return
   const im=new Image()
   im.src=path+k+'.webp'
   this.images.set(k,im)
   await im.decode()
  }))
  this.region=region
  this.resize()
 }
 resize(){
  const {clientWidth:w,clientHeight:h}=this.canvas
  if(!w||!h||this.region<0)return
  this.w=w;this.h=h
  const r=Math.min(devicePixelRatio,w<700?1.5:1.75,Math.sqrt(2400000/(w*h)))
  this.canvas.width=this.cache.width=Math.round(w*r)
  this.canvas.height=this.cache.height=Math.round(h*r)
  const c=this.cache.getContext('2d')!
  this.c.setTransform(r,0,0,r,0,0)
  c.scale(r,r)
  const bg=this.images.get('field'+this.region)!
  // Crop the skyline separately. Remap each path to the same simulation tracks.
  const cuts=[0,this.region?.431:.372,.556,.715,.864,1],dest=[0,.22,.422,.617,.812,1]
  for(let i=0;i<5;i++){
   const y=dest[i]*h, dh=(dest[i+1]-dest[i])*h
   const sw=Math.min(bg.width,bg.height*(cuts[i+1]-cuts[i])*w/dh)
   c.drawImage(bg,(bg.width-sw)/2,cuts[i]*bg.height,sw,(cuts[i+1]-cuts[i])*bg.height,0,y,w,dh+1)
  }
  const shade=c.createLinearGradient(0,h*.78,0,h)
  shade.addColorStop(0,'#061d3900');shade.addColorStop(1,'#031427df')
  c.fillStyle=shade;c.fillRect(0,h*.78,w,h*.22)
 }
 image(key:Key,x:number,y:number,size:number,flip=false){
  const im=this.images.get(key)
  if(!im?.naturalWidth)return
  const c=this.c
  c.save();c.translate(x,y);if(flip)c.scale(-1,1)
  c.drawImage(im,-size/2,-size,size,size);c.restore()
 }
 shadow(x:number,y:number,s:number){
  const c=this.c
  c.fillStyle='#38171e55';c.beginPath();c.ellipse(x,y,s*.42,s*.07,0,0,7);c.fill()
 }
 ring(x:number,y:number,r:number,color:string,ratio=1){
  const c=this.c
  c.strokeStyle=color;c.lineWidth=3;c.beginPath();c.arc(x,y,r,-Math.PI/2,Math.PI*(2*ratio-.5));c.stroke()
 }
 line(x:number,y:number,to:number,ty:number,color:string,width=3){
  const c=this.c
  c.beginPath();c.moveTo(x,y);c.lineTo(to,ty);c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 mark(p:number,x:number,y:number,r:number){
  const c=this.c
  c.save();c.translate(x,y);c.scale(r/12,r/12)
  c.lineWidth=2;c.strokeStyle='#391723';c.fillStyle=colors[p]
  const shape=new Path2D([
   'M0 -14 Q15 0 8 8 Q0 16 -9 7 Q-13 2 -8 -6 L-5 -1 Z',
   'M0 -15 L10 0 L0 15 L-10 0 Z','M1 -14 H11 L3 -3 H9 L-7 15 L-3 3 H-11 Z',
   'M0 -14 Q20 12 0 12 Q-20 12 0 -14','M-10 -7 L0 -12 L10 -7 V5 L0 13 L-10 5Z',
   'M3 -13 Q-8 4 10 6 A12 12 0 1 1 3 -13'
  ][p]);c.stroke(shape);c.fill(shape)
  this.ring(-2,1,3,'#ffffffbc')
  c.restore()
 }
 private fighter(f:Fighter,x:number,y:number,size:number,t:number,focus:boolean,b:Battle){
  const c=this.c,d=f.data,flip=f.team===1
  const gait=Math.sin(t*(f.moving?15:4)+f.uid),wind=f.swing/d.windup
  const s=size*(f.boss?1.31:f===b.hatch?1.18:f.id===4?.86:1)
  const lift=f.leap?Math.sin(Math.PI*f.leap/16)*s*.52:f.air?s*.19:0
  const bottom=y-lift-Math.abs(gait)*s*(f.moving?.046:.012)
  this.shadow(x,y,s)
  if(focus){
   c.save();c.translate(x,y);c.scale(1,.32)
   this.ring(0,0,s*.57,'#fff47b');this.ring(0,0,s*.49,'#ffae19');c.restore()
  }
  c.save();c.translate(x,bottom);if(flip)c.scale(-1,1)
  c.scale(s,s);c.translate(f.hurt?-.07:wind>.44?-.05:wind?.1:0,0)
  c.rotate(f.hurt?-.13:wind>.5?-.09:wind?.14:gait*.025)
  c.scale(1,1+gait*.024)
  const im=this.images.get(picture(f.id))!
  // Local pivots keep the edges of moving parts attached to the torso.
  const draw=(l:number,a:number,r:number,z:number)=>{
   c.drawImage(im,l*im.width,a*im.height,(r-l)*im.width,(z-a)*im.height,l-.5,a-1,r-l+.003,z-a+.003)
  }
  const cut=d.air?.44:.36
  const flex=gait*(f.moving||f.air?1:.15)
  const bite=f.swing?Math.sin(wind*Math.PI):0
  const tail=f.id===15||f.id===0||f.id===4||d.family===2
  const rear=tail?.20:0
  c.save()
  if(d.air){
   c.translate(0,cut-1)
   c.transform(1,0,.18*flex,1+.19*flex,0,0)
   c.translate(0,1-cut)
  }
  draw(0,0,1,cut);c.restore()
  if(tail){
   c.save();c.translate(rear-.5,0)
   c.transform(1,.12*gait+bite*.38,0,1,0,0);c.translate(.5-rear,0)
   draw(0,cut,rear,.74);c.restore()
  }
  draw(rear,cut,.82,.74)
  c.save();c.translate(.32,0);c.transform(1,bite*.22,0,1,0,0);c.translate(-.32,0)
  draw(.82,cut,1,.74);c.restore()
  for(let leg=0;leg<2;leg++){
   c.save();c.translate(0,-.26)
   c.transform(1,0,(leg?1:-1)*flex*(d.air?.06:.23)+(leg?bite*.24:0),1-Math.max(0,leg?flex:-flex)*.1,0,0)
   c.translate(0,.26);draw(.5*leg,.74,.5*(leg+1),1);c.restore()
  }
  if(d.power>=0){
   c.scale(1/s,1/s)
   this.mark(d.power,-s*.31,-s*.57,s*.122)
  }
  c.restore()
  if(f.shield)this.ring(x,bottom-s*.46,s*.53,'#83faff')
  const w=Math.max(24,s*.56),bar=Math.max(4,s*.057),top=bottom-s*.98-bar
  c.fillStyle='#17122b';c.fillRect(x-w/2-2,top-2,w+4,bar+4)
  c.fillStyle=flip?'#ff3440':'#8fff2b';c.fillRect(x-w/2,top,w*f.hp/d.hp,bar)
  c.fillStyle=flip?'#bf1c35':'#0bead7'
  c.beginPath();c.moveTo(x-w/2,top-3);c.lineTo(x-w/2-7,top+3);c.lineTo(x-w/2,top+8);c.fill()
  if(f.silence||f.weak||f.slow||f.burn){
   this.mark(f.silence?3:f.weak?5:f.slow?1:0,x+w*.52,top,10)
   if(f.silence){
    this.line(x-7,top,x+7,top,'#71fb46',5);this.line(x,top-7,x,top+7,'#71fb46',5)
    this.line(x-9,top+9,x+9,top-9,'#ec1038',4)
   }
  }
 }
 draw(b:Battle|null,p:Save,time:number,alpha=1){
  if(!this.w||!this.h)return
  const {w,h,c}=this,t=p.reduce?0:time
  const X=(v:number)=>w*(gate+v/100*(1-2*gate)),Y=(i:number)=>h*laneY(i)
  c.drawImage(this.cache,0,0,w,h)
  c.save()
  if(b&&p.shake&&!p.reduce&&b.fx.some(e=>e.kind==='siege'&&e.age<5))c.translate(Math.sin(120*t)*3,1)
  for(let i=0;i<(w<600?12:24);i++){
   const v=(i*.649+t*.04)%1
   c.fillStyle='#fff9bb90'
   c.fillRect(w*v,h*(.189+.015*Math.sin(i+t)),2,2)
   c.fillStyle='#fff8a79c';c.fillRect((1-v)*w,h*(.26+.52*((i*37%29)/29)) + Math.sin(t+i)*7,2.7,2.7)
  }
  for(const team of [0,1]){
   const height=Math.min(h*.73,w*.95),fw=height*.432
   c.save()
   if(team){c.translate(w,0);c.scale(-1,1)}
   if(!team)c.drawImage(this.images.get('teal')!,w*.12-fw,h*.8-height,fw,height)
   if(team){c.translate(w*.24-fw,0);c.scale(-1,1);c.drawImage(this.images.get('ruby')!,w*.12-fw,h*.8-height,fw,height)}
   c.restore()
   const x=team?w*.945:w*.055
   const tower=w*.12-fw*.27
   const flagX=team?w-tower:tower,flagY=h*.8-height*.71,dir=team?-1:1
   const sway=Math.sin(t*3+team)*3
   const width=Math.min(38,w*.045)
   this.line(flagX,flagY-5,flagX,flagY+width,'#885321',3)
   c.beginPath();c.moveTo(flagX,flagY)
   c.lineTo(flagX+dir*width,flagY+sway)
   c.lineTo(flagX+dir*width*.74,flagY+width*.3+sway)
   c.lineTo(flagX+dir*width,flagY+width*.65+sway)
   c.lineTo(flagX,flagY+width*.62);c.closePath()
   c.fillStyle=team?'#b60932':'#008a90';c.fill()
   c.strokeStyle='#ffd067';c.lineWidth=1.7;c.stroke()
   if(!team)p.ranks.forEach((rank,i)=>{if(rank)this.mark([4,0,2][i],x,h*(.46+i*.08),6+rank*2)})
   if(b&&b.hp[team]<b.max[team]*.75){
    this.line(x,h*.52,x-9,h*.56,'#5a302e',4);this.line(x-9,h*.56,x+3,h*.59,'#5a302e',4)
    for(let j=0;j<6;j++){
     const y=(t*.65+j/6)%1
     c.fillStyle='rgba(39,31,42,'+(.5-y*.49)+')'
     c.beginPath();c.arc(x+Math.sin(y*7)*6,h*(.52-y*.19),6+y*13,0,7);c.fill()
    }
   }
  }
  const s=Math.min(w*.111,h*.138)
  if(!b){
   const r=Math.min(w*.315,h*.39),mobile=w<h
   const y=h*(mobile?.585:.67)
   this.shadow(w*.5,y,r*.69)
   this.image(13,w*.5,y+Math.sin(3*t)*3,r*.68)
   this.image(15,w*.28,y-r*.09+Math.sin(4*t)*6,r)
   this.image(11,w*.73,y-r*.14+Math.cos(4*t)*6,r,true)
   c.restore();return
  }
  // Project formations into lanes before converting to CSS pixels. Keep airborne
  // pass-throughs independent of the ground line, and keep both gates in bounds.
  const formation=new Map<Fighter,number>()
  for(let lane=0;lane<3;lane++){
   const row=b.army.filter(a=>a.lane===lane&&!a.leap)
    .sort((a,b)=>a.x-b.x||a.team-b.team||a.uid-b.uid)
   const gap=Math.min(8.6,100/Math.max(1,row.length-1))
   let last=-gap
   for(let i=0;i<row.length;i++){
    const a=row[i]
    const ideal=a.prev+(a.x-a.prev)*alpha
    const ahead=row[i+1]
    const shift=ahead?Math.max(0,gap-(ahead.x-a.x))*.5:0
    last=Math.min(100-gap*(row.length-i-1),Math.max(ideal-shift,last+gap))
    formation.set(a,last)
   }
  }
  const pos=(a:Fighter)=>X(formation.get(a)??a.x+(a.from-a.x)*a.leap/15)
  if(b.hazard>=0){
   c.fillStyle=['#ff6a194d','#b55b124d','#6feaff69','#ff280857','#51069166'][b.stage.region]
   c.fillRect(X(0),Y(b.hazard)-h*.09,X(100)-X(0),h*.13)
   this.ring(X(36),Y(b.hazard)-h*.04,s*.34,'#fff7b0')
  }
  const target=b.commandAt<=b.tick?b.focus():null
  for(const a of b.army){
   const patient=a.casting&&b.army.find(u=>u.uid===a.casting)
   if(patient)this.line(pos(a),Y(a.lane)-s*.5,pos(patient),Y(a.lane)-s*.4,'#79fc46',5)
  }
  for(const a of b.army){
   let count=0,offset=0
   for(const u of b.army)if(u.lane===a.lane&&u!==a&&Math.abs(u.x-a.x)<9){
    count++
    if(u.uid<a.uid)offset+=.1
   }
   const size=count>=2?s*.78:count?s*.9:s
   this.fighter(a,pos(a),Y(a.lane)+Math.min(.26,offset)*s,size,t,target===a,b)
  }
  for(const u of [...b.incoming,...b.shots]){
   if('passed'in u&&u.passed)continue
   const y=Y(u.lane)-s*.31,x=X(100),color=colors[u.power]
   c.setLineDash([10,8]);this.line(X(LINE),y,x,y,color,3);c.setLineDash([])
   this.image(caster[u.power],x,y+s*.33+Math.sin(8*t)*2,s,true)
  }
  if(b.egg>=0){
   this.image(13,X(LINE),Y(b.egg),Math.max(43,s*.94))
   const hit=b.shots.find(a=>a.lane===b.egg&&!a.passed&&a.cross-b.tick<=9)
   if(hit){
    const x=X(LINE),y=Y(b.egg)
    for(let i=0;i<4;i++)this.line(x+(i%2?1:-1)*s*.08,y-s*(.2+i*.15),x-(i%2?1:-1)*s*.08,y-s*(.35+i*.15),colors[hit.power],4)
   }
  }
  for(const shot of b.shots){
   const x=X(b.shotX(shot,b.tick-1+alpha)),y=Y(shot.lane)-s*.31,r=Math.max(10,s*.165)
   const color=colors[shot.power]
   this.line(x,y,x+s*.64,y,color,9);this.line(x,y,x+s*.5,y,'#ffffdb',3)
   this.mark(shot.power,x,y,r)
   this.ring(x,y,r+4,'#fff',Math.max(0,(shot.cross-b.tick)/(shot.cross-shot.tick)))
  }
  for(const e of b.fx){
   const u=e.age/e.duration,x=X(e.x),to=X(e.to),y=Y(e.lane)-s*.4
   c.save();c.globalAlpha=1-u
   if(e.kind==='fall'){c.translate(x,y);c.rotate(u*.9);this.image(picture(e.id),0,s*.55,s*(1-u*.5),!!e.to)}
   else if(e.kind==='deploy'){c.fillStyle='#fff69970';c.fillRect(0,y-h*.08,w,h*.16)}
   else if(e.kind==='bolt')this.line(x+(to-x)*u,y,x+(to-x)*Math.min(1,u+.3),y,'#fff6bd',4)
   else if(e.kind==='cast'){
    this.line(x,y,to,y,colors[e.id],5);this.ring(to,y,u*s,colors[e.id])
   }else{
    const hatch=e.kind==='hatch'
    if(p.flash&&!p.reduce)this.ring(x,y,s*u*(hatch?1.4:.48),hatch?colors[e.id]:'#fff5bd')
    if(!p.reduce)for(let i=0;i<(w<600?5:8);i++){
     const a=i*Math.PI*.25,dx=Math.cos(a)*s,dy=Math.sin(a)*s
     this.line(x+dx*u*.4,y+dy*u*.4,x+dx*u*.7,y+dy*u*.7,'#fff6b4',3)
     if(i<3&&hatch)c.drawImage(this.images.get(13)!,i*85,114,72,85,x+s*(i-1)*u,y-Math.sin(u*3)*s*.85,s*.22,s*.25)
    }
   }
   c.restore()
  }
  c.restore()
 }
}
