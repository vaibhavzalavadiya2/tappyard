import {useState,useRef,useLayoutEffect} from 'react'
import './menus.css'
import {ChevronLeft,ChevronRight,Lock,BookOpen,FlaskConical,Castle,Store,Users,Crown,Coins} from 'lucide-react'
import {stages,units,elements,colors,regions,pairs,path,skill,sources} from './content'
import {nextStage,owned,legal,prices,purchase,upgrade,equip} from './save'
import {Icon,Balance} from './pieces'
import type {Session} from './session'

type Props={g:Session}
const title={map:'Campaign',market:'Beast Market',lab:'Evolution Lab',book:'Discovery Book',fort:'Fort upgrades',squad:'Squad'}
const tools=['squad','lab','market','book','fort'] as const
const pairName=(i:number)=>pairs[i].map(id=>units[id].name).join(' + ')
const market=[1,3,4,5,6,7,8,9,10,11,0,2]
const list=Array.from({length:48},(_,i)=>i)
function MapView({g}:Props){
 const p=g.p,s=stages[g.stage-1],limit=nextStage(p)
 const ref=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{if(ref.current)ref.current.scrollTop=g.scroll},[g])
 return <>
 <div className="wh-scroll" ref={ref} onScroll={e=>g.remember(e.currentTarget.scrollTop)}>
  <div className="wh-regions">{regions.slice(0,Math.ceil(stages.length/6)).map((name,i)=>
   <section key={name} style={{backgroundImage:'linear-gradient(#04234222,#041026ae),url('+path+'field'+i+'.webp)'}}>
    <h3>{name}</h3>
    <div className="wh-route">{stages.slice(i*6,i*6+6).map(v=><button key={v.n} aria-pressed={v===s} aria-label={'Stage '+v.n} onClick={()=>{g.choose(v.n);if(ref.current)ref.current.scrollTop=ref.current.scrollHeight}}
      className={v.n<=p.best.length?'cleared':''}>{v.boss>=0?<Crown/>:v.n>limit?<Lock size={15}/>:null}{v.n}</button>)}</div>
   </section>)}</div>
  <section className="wh-preview">
   <h2>{s.n} · {s.name}</h2>
   {s.boss>=0&&<b>Defeat the boss before time runs out to break the fort shield.</b>}
   <p>{s.hint}</p>
   <div className="row">{[...new Set(s.shots.map(a=>a.power))].map(i=><b key={i} style={{color:colors[i]}}>{i===5&&limit<12?'???':elements[i]+' · '+sources[i]}</b>)}</div>
   <div className="row">{p.squad.map(i=><Icon key={i} id={i}/>)}</div>
   <div>Egg · {pairName(p.pair)}</div>
   <small>{p.best[s.n-1]?'Best '+p.best[s.n-1]+' HP · Replay +30':'First clear +'+s.reward} gold</small>
   {s.n===1&&<button aria-pressed={p.tutorial} onClick={()=>g.change(a=>{a.tutorial=!a.tutorial})}>Guidance · {p.tutorial?'On':'Off'}</button>}
  </section>
 </div>
 <div className="wh-actions">
  <nav>{tools.map((k,i)=>{const Symbol=[Users,FlaskConical,Store,BookOpen,Castle][i];return <button key={k} onClick={()=>g.go(k)}><Symbol size={20}/>{k}</button>})}</nav>
  <button className="gold" disabled={s.n>limit} onClick={()=>g.start()}>{s.n>limit?'Clear Stage '+(s.n-1):'Battle · Stage '+s.n}</button>
 </div></>
}
function Market({g}:Props){
 const p=g.p
 const [sell,setSell]=useState(false),[index,setIndex]=useState(1),[confirm,setConfirm]=useState(false)
 const start=useRef(0)
 const id=market[index],d=units[id],price=sell?Math.floor(d.price/2):d.price
 const has=p.base.includes(id),blocked=sell?!p.spare[id]:has||p.gold<price
 function select(i:number){setIndex((i+market.length)%market.length);setConfirm(false)}
 function trade(){
  if(sell&&!confirm){setConfirm(true);return}
  if(!blocked)g.change(v=>purchase(v,id,sell))
  setConfirm(false)
 }
 return <>
 <div className="wh-scroll">
  <div className="row">{['Buy','Sell'].map((name,i)=><button key={name} aria-pressed={sell===!!i} onClick={()=>{setSell(!!i);select(i?Math.max(0,market.findIndex(x=>p.spare[x])):1)}}>{name}</button>)}</div>
  <div className="wh-carousel" onTouchStart={e=>start.current=e.touches[0].clientX} onTouchEnd={e=>{
    const diff=e.changedTouches[0].clientX-start.current
    if(Math.abs(diff)>45)select(index-Math.sign(diff))
  }}>
   <button aria-label="Previous beast" onClick={()=>select(index-1)}><ChevronLeft/></button>
   {[-1,0,1].map(offset=>{
    const v=market[(index+offset+market.length)%market.length],a=units[v]
    return <button className="wh-product" aria-pressed={!offset} key={v} onClick={()=>select(index+offset)}>
     <Icon id={v}/><h3>{a.name}</h3><span>{a.role}</span>
     <b><Coins size={18}/>{sell?p.spare[v]+' spare · '+Math.floor(a.price/2):p.base.includes(v)?'Owned':a.price}</b>
    </button>
   })}
   <button aria-label="Next beast" onClick={()=>select(index+1)}><ChevronRight/></button>
  </div>
  <div className="wh-detail">{sell?'Only spare copies can be sold. The original stays yours.':d.trait}</div>
 </div>
 <div className="wh-actions">
  <span>{blocked?sell?'No spare copies':has?'Owned · Base value '+price:'Need '+(price-p.gold)+' more gold':p.gold+' → '+(p.gold+(sell?price:-price))+' gold'}</span>
  <button className="gold" disabled={blocked} onClick={trade}>{confirm?'Confirm sale · +'+price:(sell?'Sell ':'Buy ')+d.name}</button>
  {confirm&&<button onClick={()=>setConfirm(false)}>Cancel</button>}
 </div>
 </>
}
function Lab({g}:Props){
 const p=g.p,id=g.reveal,d=units[id]
 const [pair,setPair]=useState(d?d.family:p.pair)
 const found=p.found[id]
 const okay=legal(p,pair)
 return <>
  <div className="wh-scroll">
   <div className="wh-lab">
    <div className="wh-hero"><Icon id={id}/><h2>{d?d.name:pairName(pair)}</h2></div>
    <div className="wh-stack">
     {pairs[pair].map(i=><div key={i}><Icon id={i}/><div>{units[i].name}<small>{p.base.includes(i)?units[i].role:'Unlock in Market'}</small></div></div>)}
     <div><Icon id={-1}/><div>{d?elements[d.power]:'Catch an attack'}<small>{d?'Enemy '+found.source+' · Stage '+found.stage:'One free egg per battle'}</small></div></div>
    </div>
   </div>
   {d?<div className="wh-detail">{d.role} · {skill(id)} · {d.trait}</div>:<div className="row">{pairs.map((_,i)=>i).sort((a,b)=>+legal(p,b)-+legal(p,a)).map(i=>
    <button key={i} aria-pressed={pair===i} onClick={()=>setPair(i)}>{!legal(p,i)&&<Lock size={15}/>}{pairName(i)}</button>)}</div>}
  </div>
  <div className="wh-actions">{d?<button className="gold" onClick={()=>g.toSquad(id)}>Add to squad</button>:okay?
   <button className="gold" onClick={()=>{g.change(v=>{v.pair=pair});g.map()}}>Prepare egg</button>:
   <button className="gold" onClick={()=>g.go('market')}>Get missing parent</button>}</div>
 </>
}
function Collection({g,book}:{g:Session,book:boolean}){
 const p=g.p,ids=owned(p)
 const first=g.reveal>=0?g.reveal:book?list.find(i=>i>=12&&!p.found[i])??0:0
 const [id,select]=useState(first)
 const [deck,set]=useState(!book&&g.reveal>=0&&p.squad.length<5&&!p.squad.includes(first)?[...p.squad,first]:p.squad)
 const [undo,remember]=useState<number[][]>(deck===p.squad?[]:[p.squad])
 const [slot,pick]=useState(-1)
 const d=units[id],has=ids.includes(id),stage=stages.find(s=>s.shots.some(a=>a.power===d.power))
 const secret=d.power===5&&nextStage(p)<12
 function update(value:number[]){
  remember([...undo,deck]);set(value);pick(-1)
 }
 function add(i:number){
  select(i)
  if(book||deck.includes(i))return
  if(slot>=0)update(deck.map((v,n)=>n===slot?i:v))
  else if(deck.length<5)update([...deck,i])
 }
 function choose(i:number){
  if(slot===i){pick(-1);return}
  if(slot>=0){
   const a=[...deck];a[slot]=deck[i];a[i]=deck[slot];update(a);return
  }
  if(!deck.includes(id)&&deck.length===5){update(deck.map((v,n)=>n===i?id:v));return}
  select(deck[i]);pick(i)
 }
 return <>
  <div className="wh-scroll">
   <div className="wh-detail">{book?p.base.length+'/12 base · '+Object.keys(p.found).length+'/36 hybrids':deck.length+'/5 · Tap a slot to swap or remove'}</div>
   <div className="wh-grid">{(book?list:ids).map(i=><button key={i} aria-label={ids.includes(i)||i<12?units[i].name:'Recipe '+(i-11)} className={ids.includes(i)?'':'unknown'} aria-pressed={id===i} onClick={()=>add(i)}>
     <Icon id={i}/>{ids.includes(i)||i<12?units[i].name:'?'}{!book&&<small>{units[i].cost} · {units[i].attack}</small>}
   </button>)}</div>
  </div>
  <div className="wh-actions">
   {!book&&<div className="row">{deck.map((v,i)=><button key={v} aria-label={'Slot '+(i+1)} aria-pressed={slot===i} onClick={()=>choose(i)}><Icon id={v}/></button>)}</div>}
   <span>{has?d.name+' · '+d.cost+' energy · '+d.role+' · '+d.attack+' · '+d.trait+(d.air?' · Avoid ranged fire':d.range>10?' · Avoid divers':' · Avoid snares'):
     id<12?'Market · '+d.name+' · '+d.price+' gold':pairName(d.family)+' · '+(secret?'Unknown power':elements[d.power])}
    {!book&&deck.length===5&&!deck.includes(id)&&<b> · Choose a slot to replace</b>}</span>
   <div className="row">
   {book?<>{has&&id>=12&&<button onClick={()=>g.inspect(id)}>View recipe</button>}
    {has?<button className="gold" onClick={()=>g.toSquad(id)}>Add to squad</button>:
    <button onClick={()=>g.go(id<12?'market':'lab')}>{id<12?'Market':'Lab'}</button>}
    {stage&&<button disabled={stage.n>nextStage(p)} onClick={()=>{g.choose(stage.n);g.map()}}>{stage.n>nextStage(p)?'Clear Stage '+(stage.n-1):'Stage '+stage.n}</button>}</>:
    <><button disabled={slot<0||deck.length<=1} onClick={()=>update(deck.filter((_,i)=>i!==slot))}>Remove</button>
    <button disabled={!undo.length} onClick={()=>{set(undo[undo.length-1]);remember(undo.slice(0,-1));pick(-1)}}>Undo</button>
    <button className="gold" onClick={()=>{g.change(v=>equip(v,deck));g.map()}}>Confirm</button></>}
   </div>
  </div>
 </>
}
function Fort({g}:Props){
 const p=g.p
 return <div className="wh-scroll"><div className="wh-stack">{['Walls','Tower','Production'].map((name,i)=>{
  const r=p.ranks[i],cost=prices[r]
  const value=(v:number)=>[1000+v*50+' HP',25*(1+.05*v)+' bolt damage',5+v*.25+' energy'][i]
  return <div key={name}><Castle/><div>{name} · {r}/2<small>{value(r)} {cost?'→ '+value(r+1):''}</small></div>
   <button disabled={!cost||cost>p.gold} onClick={()=>g.change(v=>upgrade(v,i))}>{cost?'+'+(r+1)+' · '+cost+' gold':'Max'}</button></div>
 })}</div></div>
}
export default function Menus({g}:Props){
 const k=g.screen as keyof typeof title
 return <section className={'wh-menu wh-'+k} style={{backgroundImage:'url('+path+(k==='market'?'market':k==='map'?'field'+Math.floor((g.stage-1)/6):'lab')+'.webp)'}}>
  <div className="wh-top"><button aria-label="Back" onClick={()=>k==='map'?void g.open():g.map()}><ChevronLeft/></button>
   <h2>{title[k]}</h2><Balance n={g.p.gold}/></div>
  {k==='map'?<MapView g={g}/>:k==='market'?<Market g={g}/>:k==='lab'?<Lab g={g}/>:k==='fort'?<Fort g={g}/>:<Collection g={g} book={k==='book'}/>}
 </section>
}
