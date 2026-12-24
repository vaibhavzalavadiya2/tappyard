'use client'
import Link from 'next/link'
import Menus from './Menus'
import {useState,useRef,useEffect,useSyncExternalStore,type PointerEvent} from 'react'
import {Castle,Pause,Volume2,VolumeX,Shield,Zap,Maximize,Minimize,X} from 'lucide-react'
import {addRecentGameId,setGameBestScore} from '@/lib/highScores'
import {trackGameRunEnd,trackGameRunStart} from '@/lib/analytics'
import {Session} from './session'
import {laneAt,laneY,socket} from './field'
import {art,path,units,lanes,skill,colors,elements,powers,stages} from './content'
import {nextStage} from './save'
import './style.css'

import {Icon,Balance} from './pieces'
function Sound({g}:{g:Session}){
 return <button aria-label={g.p.mute?'Enable sound':'Mute'} onClick={g.mute}>{g.p.mute?<VolumeX/>:<Volume2/>}</button>
}
function Home({g}:{g:Session}){
 const n=nextStage(g.p)
 return <div className="wh-home">
  <div className="wh-sound"><Sound g={g}/></div>
  <div className="wh-title"><strong>WILDHATCH</strong><p>Your enemy creates your next monster.</p></div>
  <div className="wh-start">
   <button className="gold play" onClick={()=>g.start(n)}>{g.p.best.length===30?'Replay':g.p.started?'Continue ·':'Play'} Stage {n}</button>
   {g.p.started&&<div className="row"><button onClick={g.map}>Campaign</button><button onClick={()=>g.go('book')}>Collection</button></div>}
  </div>
 </div>
}
function cardHandlers(g:Session){
 const drag={current:null as {id:number,i:number,x:number,y:number,active:boolean}|null}
 function handle(e:PointerEvent<HTMLButtonElement>,i:number){
  const b=g.battle
  if(!b||g.screen!=='battle')return
  const f=b.hatch
  if(e.type==='pointerdown'){
   if(e.button!==0||drag.current||i===5&&f)return
   e.currentTarget.setPointerCapture(e.pointerId)
   drag.current={id:e.pointerId,i,x:e.clientX,y:e.clientY,active:false}
   return
  }
  const a=drag.current
  if(!a||a.id!==e.pointerId)return
  const el=g.root!.querySelector<HTMLElement>('.wh-ghost')!
  if(e.type==='pointermove'){
   if(Math.hypot(e.clientX-a.x,e.clientY-a.y)>9)a.active=true
   if(a.active){
    el.style.display='block'
    el.style.backgroundImage='url('+(i===5?path+'13.webp':art(b.squad[i]))+')'
    el.style.left=e.clientX+'px';el.style.top=e.clientY+'px'
   }
   return
  }
  el.style.display='none';drag.current=null
  if(e.type!=='pointerup'){g.clear();return}
  if(!a.active){g.select(i);return}
  const lane=laneAt(g.root!.getBoundingClientRect(),e.clientX,e.clientY)
  if(lane<0){g.clear();g.feedback('Drop on a lane');return}
  g.place(lane,i)
 }
 const pointer=(i:number)=>{
  type Handler=(e:PointerEvent<HTMLButtonElement>)=>void
  const h:Handler=e=>handle(e,i)
  return {onPointerDown:h,onPointerMove:h,onPointerUp:h,onPointerCancel:h,onLostPointerCapture:h,
    onClick:(e:React.MouseEvent)=>{if(e.detail===0||i===5&&g.battle?.hatch)g.select(i)}}
 }

 return pointer
}
function Fight({g}:{g:Session}){
 const b=g.battle!,f=b.hatch,sec=90-Math.floor(b.tick/30)
 const [pointer]=useState(()=>cardHandlers(g))
 const action=f?skill(f.id):'Egg'
 const left=Math.ceil((b.commandAt-b.tick)/30)
 const shots=b.shots.filter(s=>!s.passed)
 const hint=b.bossMove||b.warning||(b.fx.some(e=>e.kind==='break')?'Shield broken · 360 siege damage':
  g.message&&b.tick<g.until?g.message:g.selected>=0?'Choose a lane · '+lanes[g.lane]:
  f&&!b.used&&b.tick-b.hatchTime<118?(b.fresh?'Discovered · ':'')+f.data.name+' · Tap '+action:
  f&&b.used&&b.army.some(a=>a.support&&a.silence)?'Healing blocked':
  !f&&shots.length?'Catch ONE attack':
  b.tutorial&&!b.deployed&&b.tick<100?'Tap Lion, then a lane':
  b.tutorial&&!f&&b.incoming.length?'Watch the marked attacks':
  b.tutorial&&f&&f.hp>0&&!b.used?'Tap '+action:
  b.recovery>b.tick?'Exposed · Attack now':b.shielded?'Defeat the boss':'')
 return <>
  <div className="wh-hud">
   {[0,1].map(team=><div className={'wh-bar team'+team} key={team}>
    <i style={{width:b.hp[team]/b.max[team]*100+'%'}}/><strong>{Math.ceil(b.hp[team])}</strong>
    <span>{team&&b.shielded?<Shield/>:<Castle/>}</span></div>)}
   <div className="wh-clock">Stage {b.n}<strong>{Math.floor(sec/60)}:{String(sec%60).padStart(2,'0')}</strong></div>
   <button className="wh-pause" aria-label="Pause" onClick={g.pause}><Pause fill="currentColor"/></button>
  </div>
  <div className="wh-hint" role="status">{hint&&<span>{hint}</span>}
   {b.tutorial&&!f&&b.tick<270&&<button aria-label="Skip guidance" onClick={()=>g.skip()}><X size={15}/></button>}
  </div>
  {lanes.map((name,l)=>{
   const shot=shots.find(s=>s.lane===l),prep=b.incoming.find(s=>s.lane===l)
   const s=shot||prep
   const ready=b.egg===l
   const wave=b.signal
   return <div className="wh-lane" key={l} style={{top:(.208+l*.195)*100+'%'}}>
    <button className={'wh-drop '+(g.selected>=0&&g.lane===l?'focus':'')} aria-label={name+' lane'} onClick={()=>g.place(l)}/>
    {!f&&(s||ready||g.selected===5||shots.length>0)&&<button aria-label={'Catch '+name} aria-describedby={s?'wh-threat-'+l:undefined} className={'wh-socket '+(ready?'armed':'')} style={{left:socket*100+'%',top:(laneY(l)-.208-l*.195-.042)/.195*100+'%'}} onClick={()=>g.place(l,g.selected<0?5:g.selected)}>
     {!ready&&<Icon id={-1}/>}
    </button>}
    {s&&<div id={'wh-threat-'+l} className="wh-forecast" style={{borderColor:colors[s.power]}}>
     <b style={{color:colors[s.power]}}>{elements[s.power]} · {s.damage}</b>
     <small>{!f?ready?units[12+b.pair*6+s.power].name:powers[s.power]:shot?'Fort hit incoming':'Preparing'}</small>
     {shot&&<i style={{background:colors[s.power],width:100*(shot.cross-b.tick)/(shot.cross-shot.tick)+'%'}}/>}
    </div>}
    {!s&&wave?.lane===l&&wave.tick-b.tick<67&&<div className="wh-wave">‹ {units[wave.id].name}</div>}
    {b.boss?.lane===l&&b.boss.hp>0&&<div className="wh-boss">{b.boss.data.name} · {Math.ceil(b.boss.hp)}</div>}
   </div>
  })}
  <div className="wh-dock">
   <div className="wh-energy"><Zap fill="#ffe477"/><i style={{width:b.energy*10+'%'}}/><b>{Math.floor(b.energy)} / 10</b></div>
   <div className="wh-cards">{Array.from({length:5},(_,i)=>{
    const id=b.squad[i],d=units[id],cd=Math.ceil((b.cd[id]-b.tick)/30)
    return d?<button key={i} {...pointer(i)} aria-label={d.name+' · '+d.cost} aria-pressed={g.selected===i} className={'wh-card '+(g.selected===i||i===0&&b.tutorial&&!b.deployed&&b.tick<100?'active':'')}>
     <Icon id={id}/><b>{d.cost}</b>{(cd>0||b.energy<d.cost)&&<em>{cd>0?cd:''}</em>}<small>{d.name}</small>
    </button>:<span key={i} className="wh-empty" aria-label="Empty slot">+</span>
   })}</div>
   <button {...pointer(5)} aria-label={action} className={'wh-command '+(g.selected===5||f&&left<=0&&b.focus()?'active':'')}>
    <Icon id={f?.id??-1}/><b>{f?f.hp<=0?'Spent':left>0?left+'s':action:b.egg>=0?'Recall':'Egg'}</b>
   </button>
  </div>
  <div className="wh-ghost"/>
 </>
}
function PausePanel({g}:{g:Session}){
 const p=g.p
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const el=ref.current!;el.showModal();return ()=>el.close()},[])
 return <dialog ref={ref} aria-label="Pause" onCancel={e=>{e.preventDefault();g.resume()}}>
  <div className="wh-box">
   <h2>Paused</h2>
   <div className="row"><button className="gold" onClick={g.resume}>Resume</button><button onClick={()=>g.start()}>Restart</button></div>
   <div className="row"><Sound g={g}/><input aria-label="Volume" type="range" value={p.volume} onChange={e=>g.change(v=>{v.volume=+e.target.value})}/>
    {g.root?.requestFullscreen&&<button aria-label={document.fullscreenElement?'Exit fullscreen':'Enter fullscreen'} onClick={()=>{void(document.fullscreenElement?document.exitFullscreen():g.root!.requestFullscreen()).then(g.redraw).catch(()=>g.feedback('Fullscreen unavailable'))}}>{document.fullscreenElement?<Minimize/>:<Maximize/>}</button>}</div>
   <div className="row">{(['reduce','shake','flash'] as const).map((k,i)=><button key={k} aria-pressed={p[k]} onClick={()=>g.change(v=>{v[k]=!v[k]})}>{['Reduced motion','Shake','Flash'][i]} · {p[k]?'On':'Off'}</button>)}</div>
   <div className="row"><button onClick={g.map}>Campaign</button><Link href="/">All Games</Link></div>
   <small>Leaving restarts this fight. Discoveries stay yours.</small>
  </div>
 </dialog>
}
function Results({g}:{g:Session}){
 const b=g.battle!,r=g.prize!,win=b.result==='Victory',f=b.hatch
 return <div className="wh-overlay"><section className="wh-box">
  <h2>{win&&b.n===30?'Campaign complete':b.result}</h2>
  <div>{b.reason} · {Math.ceil(b.hp[0])} / {Math.ceil(b.hp[1])}</div>
  <small>{b.lastHit||'No enemy reached your gate.'} {b.shielded?'Focus the boss lane.':!f?'Arm a socket to block a shot.':!b.used?'Use '+skill(f.id)+' as soon as a target appears.':''}</small>
  <div className="row"><Balance n={r.gold}/>{win?r.first?'First clear':'Replay':'Free retry'}{r.spare>=0&&' · Spare '+units[r.spare].name}</div>
  {f&&<button onClick={()=>g.inspect(f.id)}><Icon id={f.id}/>{f.data.name} · View discovery</button>}
  {win&&b.n===30&&<button onClick={()=>g.go('book')}>Find missing recipes · {Object.keys(g.p.found).length}/36</button>}
  {win&&stages[b.n]?.boss>=0&&<small>Next · Defeat {stages[b.n].name} before the bell to break the fort shield.</small>}
  <button className="gold" onClick={()=>g.start(win&&b.n<30?b.n+1:b.n)}>{win&&b.n<30?'Next Stage':'Retry'}</button>
  <div className="row"><button onClick={g.map}>Campaign</button><button onClick={()=>{g.choose(win?nextStage(g.p):b.n);g.go('squad')}}>Change squad</button></div>
 </section></div>
}
export default function Wildhatch(){
 const [g]=useState(()=>new Session())
 const root=useRef<HTMLElement>(null)
 useSyncExternalStore(g.subscribe,g.snapshot,()=>0)
 useEffect(()=>{
  g.connect({
   start:stage=>{addRecentGameId('wildhatch');trackGameRunStart('wildhatch',{stage})},
   end:b=>{if(b.result==='Victory')setGameBestScore('wildhatch',g.p.best.length)
    trackGameRunEnd('wildhatch',{stage:b.n,result:b.result||'leave',seconds:Math.floor(b.tick/30)})}
  })
  return g.init(root.current!)
 },[g])
 const screen=g.screen
 return <main className="wildhatch" ref={root} tabIndex={-1} aria-label="WILDHATCH" onKeyDown={e=>g.key(e.nativeEvent)}
 onClick={e=>{if(g.screen==='battle'&&g.selected>=0&&!(e.target as HTMLElement).closest('button'))g.clear()}}>
  <canvas aria-hidden/>
  {screen==='loading'?<div className="wh-overlay">Opening the gates…</div>:screen==='error'?<div className="wh-overlay"><button onClick={()=>void g.open()}>Art unavailable · Retry</button></div>:
   screen==='home'?<Home g={g}/>:screen==='battle'?<Fight g={g}/>:screen==='pause'?<PausePanel g={g}/>:
   screen==='results'?<Results g={g}/>:<Menus key={screen} g={g}/>}
  {g.memory&&<span className="wh-memory">Progress will only last this session</span>}
 </main>
}
