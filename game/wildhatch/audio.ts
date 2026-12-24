import { path } from './content'

// Positions measured in the Sound recording, seconds, playback rate, relative gain.
const cues:Record<string,[number,number,number,number]>={
 egg:[27.96,.83,1.34,.94],hatch:[16.09,1.88,1,.69],
 power0:[18.58,.99,.84,1],power1:[21,.92,1.14,.9],
 power2:[23.03,.56,1.5,.5],power3:[24.98,.52,.83,.65],
 power4:[26.06,.92,.78,.69],power5:[25.79,1.36,.64,.74],
 sweep:[22.98,.69,1,.52],heal:[27.97,.87,1.07,.6],cut:[24.99,.32,1.33,.57],
 hit:[30.06,.45,1,.37],bolt:[23.02,.33,1.55,.23],deploy:[18.63,.35,1.24,.52],
 siege:[25.93,1.02,.9,.83],win:[16.1,2.12,1.08,.87],loss:[26.05,1.1,.57,.8]
}
export class Music {
 private ctx?:AudioContext
 private active=new Map<AudioBufferSourceNode,string>()
 private buffer?:AudioBuffer
 private fetcher?:AbortController
 private playing=false
 volume=.5
 unlock(){
  if(!window.AudioContext)return
  try{
   const c=this.ctx??=new AudioContext()
   if(c.state==='suspended')void c.resume().catch(()=>{})
   if(!this.fetcher&&this.volume){
    this.fetcher=new AbortController()
    fetch(path+'sound.mp3',{signal:this.fetcher.signal})
     .then(response=>response.arrayBuffer()).then(bytes=>c.decodeAudioData(bytes))
     .then(data=>{
      if(c!==this.ctx)return
      this.buffer=data
      if(this.playing)this.start()
     }).catch(()=>{if(this.ctx===c)this.fetcher=undefined})
   }
  }catch{/* Sound is optional on browsers without Web Audio. */}
 }
 start(){
  this.playing=true
  if(!this.buffer||!this.ctx||!this.volume)return
  const loop=this.ctx.createBufferSource()
  loop.buffer=this.buffer
  loop.loop=true
  loop.loopEnd=16
  loop.connect(this.master(.17))
  this.active.set(loop,'music')
  loop.start()
 }
 private master(scale:number){
  const gain=this.ctx!.createGain()
  gain.gain.value=this.volume*scale
  gain.connect(this.ctx!.destination)
  return gain
 }
 play=(cue:string)=>{
  const c=this.ctx
  if(!c||!this.buffer||!this.volume||!cues[cue])return
  if(cue==='cut')for(const [voice,k] of this.active)if(k==='heal')voice.stop()
  if(this.active.size>=10)return
  const [offset,length,rate,level]=cues[cue]
  const source=c.createBufferSource()
  source.buffer=this.buffer
  source.playbackRate.value=rate
  const gain=this.master(level),now=c.currentTime,end=now+length/rate
  gain.gain.setValueAtTime(0,now)
  gain.gain.linearRampToValueAtTime(this.volume*level,now+.005)
  gain.gain.setValueAtTime(this.volume*level,end-.045)
  gain.gain.linearRampToValueAtTime(0,end)
  source.connect(gain)
  this.active.set(source,cue)
  source.onended=()=>{this.active.delete(source);source.disconnect();gain.disconnect()}
  source.start(now,offset,length)
 }
 stop(){
  this.playing=false
  for(const v of this.active.keys()){v.stop();v.disconnect()}
  this.active.clear()
 }
 destroy(){
  this.stop()
  this.fetcher?.abort()
  this.fetcher=undefined
  this.buffer=undefined
  void this.ctx?.close()
  this.ctx=undefined
 }
}
