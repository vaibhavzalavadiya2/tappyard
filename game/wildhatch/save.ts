import { pairs, stages, units, sources } from './content'
export const key='tappyard.wildhatch.v1'
export function fresh(){
 return {version:1,gold:300,base:[0,1,2],found:{} as Record<number,{stage:number,source:string}>,
  spare:Array<number>(12).fill(0),pair:0,squad:[0,1,2],best:[] as number[],ranks:[0,0,0],
  tutorial:true,started:false,mute:false,volume:55,reduce:false,flash:true,shake:true}
}
export type Save=ReturnType<typeof fresh>
export const owned=(p:Save)=>[...p.base,...Object.keys(p.found).map(Number)]
export const legal=(p:Save,i:number)=>pairs[i]?.every(id=>p.base.includes(id))
export const nextStage=(p:Save)=>Math.min(stages.length,p.best.length+1)
export function discover(p:Save,id:number,n:number){
 if(p.found[id]||id<12||id>=48)return false
 p.found[id]={stage:n,source:sources[units[id].power]}
 return true
}
export function purchase(p:Save,id:number,sell=false){
 if(!Number.isInteger(id)||id<0||id>=12)return false
 const price=units[id].price
 if(sell){
   if(!p.base.includes(id)||!p.spare[id])return false
   p.spare[id]--
   p.gold+=Math.floor(price/2)
 }else{
   if(p.base.includes(id)||p.gold<price)return false
   p.base.push(id)
   p.gold-=price
 }
 return true
}
export const prices=[100,180]
export function upgrade(p:Save,id:number){
 const price=prices[p.ranks[id]]
 if(!price||price>p.gold)return false
 p.gold-=price
 p.ranks[id]++
 return true
}
export function equip(p:Save,ids:number[]){
 if(!ids.length||ids.length>5||new Set(ids).size!==ids.length||ids.some(id=>!owned(p).includes(id)))return false
 p.squad=[...ids]
 return true
}
export function settle(p:Save,b:{result:string,paid:boolean,n:number,hp:number[]}){
 if(b.paid||!b.result||b.n>nextStage(p))return
 b.paid=true
 const s=stages[b.n-1], first=b.n>p.best.length,win=b.result==='Victory'
 const gold=win?first?s.reward:30:0
 const spare=first&&win&&p.base.includes(s.spare)?s.spare:-1
 if(spare>=0)p.spare[spare]++
 p.gold+=gold
 if(win)p.best[b.n-1]=Math.max(p.best[b.n-1]||0,Math.ceil(b.hp[0]))
 return {gold,first,spare}
}
function validate(raw:string){
 const v:Save=JSON.parse(raw), p=fresh()
 const int=(x:number,max:number)=>Number.isInteger(x)&&x>=0&&x<=max
 if(v?.version!==1||!int(v.gold,1e9)||!Array.isArray(v.base)||!Array.isArray(v.best)||!Array.isArray(v.squad))throw Error()
 p.gold=v.gold
 p.base=[...new Set([...p.base,...v.base.filter(i=>int(i,11))])]
 for(const x of v.best.slice(0,stages.length)){if(!int(x,1100)||!x)break;p.best.push(x)}
 for(const [k,d] of Object.entries(v.found||{})){
   if(int(+k,47)&&+k>=12&&int(d?.stage,nextStage(p))&&d.stage&&stages[d.stage-1].shots.some(s=>s.power===units[+k].power))discover(p,+k,d.stage)
 }
 p.ranks=p.ranks.map((x,i)=>int(v.ranks?.[i],2)?v.ranks[i]:x)
 p.spare=p.spare.map((x,i)=>int(v.spare?.[i],p.best.length)&&p.base.includes(i)?v.spare[i]:x)
 if(int(v.pair,5)&&legal(p,v.pair))p.pair=v.pair
 equip(p,v.squad)
 for(const k of ['started','mute','reduce','shake','flash','tutorial'] as const)if(typeof v[k]==='boolean')p[k]=v[k]
 if(int(v.volume,100))p.volume=v.volume
 return p
}
export function load(){
 try{
   const raw=localStorage.getItem(key)
   if(raw)try{return validate(raw)}catch{
     localStorage.setItem(key+'.damaged',raw)
   }
   const backup=localStorage.getItem(key+'.backup')
   if(backup)return validate(backup)
 }catch{return fresh()}
 const p=fresh()
 if(typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches)p.reduce=true
 return p
}
export function write(p:Save){
 try{
   const raw=JSON.stringify(p)
   localStorage.setItem(key,raw)
   try{localStorage.setItem(key+'.backup',raw)}catch{}
   return true
 }catch{return false}
}
