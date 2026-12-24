import {Coins} from 'lucide-react'
import {art,path} from './content'
export function Icon({id}:{id:number}){
 return <span aria-hidden className="wh-icon" style={{backgroundImage:'url('+(id===-1?path+'13.webp':art(id))+')'}}/>
}
export function Balance({n}:{n:number}){
 return <b className="wh-coins"><Coins size={21}/>{n}</b>
}

