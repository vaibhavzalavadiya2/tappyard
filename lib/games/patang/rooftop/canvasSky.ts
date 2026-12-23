import { clamp, type Flight, type Point } from './match'
import { drawSail, makePaper, sails } from './sail'

// Lightweight view for a failed or lost WebGL context. Flight still owns
// motion, collisions, the reel and all scoring, including during a switch.
export class CanvasSky {
  private c: CanvasRenderingContext2D
  private paper: HTMLCanvasElement[] = []
  private sail(index:number) {
    return this.paper[index] ??= makePaper(index,512)
  }
  private width = 1
  private height = 1

  constructor(private canvas: HTMLCanvasElement) {
    this.c = canvas.getContext('2d')!
    this.resize()
  }
  resize() {
    const w=this.width=Math.max(1,this.canvas.clientWidth)
    const h=this.height=Math.max(1,this.canvas.clientHeight)
    const scale=Math.min(devicePixelRatio,1.5,Math.sqrt(900000/(w*h)))
    this.canvas.width=Math.round(w*scale)
    this.canvas.height=Math.round(h*scale)
    this.c.setTransform(scale,0,0,scale,0,0)
  }

  steering(target:Point) { return target }

  private cord(a:Point,b:Point,sag:number,color:string) {
    const c=this.c
    c.beginPath()
    c.moveTo(a.x,a.y)
    c.quadraticCurveTo((a.x+b.x)/2,(a.y+b.y)/2+sag,b.x,b.y)
    c.strokeStyle=color
    c.lineWidth=2
    c.stroke()
  }

  private badge(p:Point,label:string,amount?:number) {
    const c=this.c
    const x=clamp(p.x,35,this.width-35)
    c.fillStyle='#092536da'
    c.fillRect(x-32,p.y-11,64,22)
    c.fillStyle=amount===undefined?'#ffde85':'#abf8ff'
    c.font='bold 12px sans-serif'
    c.textAlign='center'
    c.fillText(label,x,p.y+4)
    if(amount!==undefined) c.fillRect(x-32,p.y+11,64*amount/100,3)
  }

  private hand(p:Point,side:number,scale:number,open:number) {
    const c=this.c
    c.save()
    c.translate(p.x,p.y)
    c.scale(scale*side,scale)
    c.lineCap='round'
    const stroke=(color:string,width:number,x:number,y:number,a:number,b:number)=>{
      c.strokeStyle=color
      c.lineWidth=width
      c.beginPath()
      c.moveTo(x,y)
      c.lineTo(a,b)
      c.stroke()
    }
    stroke('#145e70',58,-74,73,-310,345)
    stroke('#b95e3a',47,-69,70,-31,30)
    stroke('#f2ac43',6,-78,41,-39,76)
    for(let i=0;i<3;i++) stroke('#9d492e',16,-43,12+i*12,-14-i*4,15+i*12)
    c.strokeStyle='#c07046'
    c.beginPath()
    c.moveTo(-46,19)
    c.quadraticCurveTo(-27,-38,0,-6)
    c.stroke()
    stroke('#d38157',20,-40,45,-3,8+open*5)
    stroke('#eeaa88',10,-10,15+open*5,-6,11+open*5)
    c.restore()
  }

  paint(t:number,selected:number,run:Flight|null,aim:Point|null) {
    const w=this.width,h=this.height,c=this.c
    c.clearRect(0,0,w,h)
    const portrait=w/h<.92
    for(let i=0;i<13;i++){
      const x=(i*.618%1+.032*Math.sin(t*.57+i))*w
      const y=(.46+i%5*.044+.02*Math.cos(t+i))*h
      c.save()
      c.translate(x,y)
      c.rotate(.72+.32*Math.cos(t+i))
      c.fillStyle=sails[i%4].dark
      c.globalAlpha=.73
      c.fillRect(-4,-4,7+i%4,7+i%4)
      c.restore()
    }
    if (!run) {
      const x=w*((portrait?.5:.705)+.02*Math.sin(t)),y=h*(.397+.02*Math.cos(t))
      const size=portrait?Math.min(w*.62,h*.31):Math.min(w*.4,h*.6)
      this.cord({x,y},{x:w*.24,y:h*1.1},46,'#ffeeb5')
      drawSail(c,this.sail(selected),selected,x,y,size,.28+.1*Math.sin(t),.42,t)
      return
    }
    run.edge=Math.min(.62,.96*w/h*clamp(.58/Math.sqrt(w/h),.43,.69))
    const size=Math.min(w*.178,h*.15)*clamp(1.16-run.length*.003,.84,1.1)
    const player={x:clamp(run.player.x*w,size*.54,w-size*.54),y:run.player.y*h}
    const left={x:w*(.28-.05*run.stroke),y:h*(.68+.04*run.stroke-.04*run.feeding)}
    const right={x:w*(.71+.09*run.stroke-.08*run.feeding),y:h*(.71+.06*run.stroke-.06*run.feeding)}
    const r={x:run.rival.x*w,y:run.rival.y*h}
    const contact=run.contact
    const spark=contact && {
      x:clamp(.5+Math.atan2(contact.x,-contact.z)/(2.35*run.edge),.1,.9)*w,
      y:clamp(Math.max(r.y,player.y)+size*.85,.32*h,.61*h),
    }
    if(run.mode==='festival' && !run.caught) {
      const i=(selected+1+((run.cuts-(run.falling?1:0))%3))%4
      const danger=run.warning||run.attack
      if(run.falling) {
        r.y+=(2.4-run.falling)*h*.174
        r.x+=w*.044*Math.sin(t*4)
      } else {
        const color=danger?'#ff735e':'#91f5ff'
        this.cord({x:w*(run.cuts%2?.18:.855),y:h*.775},spark||r,12,color)
        if(spark) this.cord(spark,r,6,color)
        this.badge({x:r.x,y:r.y+size*.61+14},danger?'PULL!':run.name,run.enemy)
      }
      drawSail(c,this.sail(i),i,r.x,r.y,size*.86,run.falling?t*5:.5*Math.cos(t*2),.32,t)
    }
    this.cord(left,spark||player,32*(1-run.tension),run.strain?'#ff6944':'#fff6bf')
    this.cord(left,right,6+25*run.feeding,'#ffdf97')
    this.cord(right,{x:w*.56,y:h*1.1},24,'#ffdf97')
    if(spark) {
      const glow=c.createRadialGradient(spark.x,spark.y,1,spark.x,spark.y,28)
      glow.addColorStop(0,'white')
      glow.addColorStop(.33,'#ffe278')
      glow.addColorStop(1,'#ff992100')
      c.fillStyle=glow
      c.fillRect(spark.x-28,spark.y-28,56,56)
      this.cord(spark,player,4,'#fff6bf')
    }
    drawSail(c,this.sail(selected),selected,player.x,player.y,size,run.heading,run.body.bank,t)
    this.badge({x:player.x,y:player.y-size*.57-16},'YOU')
    const scale=Math.min(w/480,h/565)
    this.hand(left,1,scale,run.feeding)
    this.hand(right,-1,scale,run.feeding)
    if(aim) {
      c.beginPath()
      c.arc(aim.x*w,aim.y*h,12,0,Math.PI*2)
      c.strokeStyle='#ffeecf'
      c.stroke()
    }
  }

  dispose() {
    this.paper.forEach(image=>{ image.width=image.height=0 })
    this.canvas.width=this.canvas.height=0
  }
}
