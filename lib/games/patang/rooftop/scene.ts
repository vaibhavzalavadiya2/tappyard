import * as T from 'three'
import { clamp, type Flight, type Point } from './match'
import { Hands } from './hands'
import { eyeHeight, lineSegments, origin } from './aero'
import { Ahmedabad } from './city'
import { Cord, papers, Patang } from './rig'

class Label {
  private surface=document.createElement('canvas')
  private brush=this.surface.getContext('2d')!
  private texture=new T.CanvasTexture(this.surface)
  private last=''
  sprite=new T.Sprite(new T.SpriteMaterial({map:this.texture,depthTest:false,transparent:true,fog:false}))
  constructor() {
    this.surface.width=168
    this.surface.height=76
    this.texture.colorSpace=T.SRGBColorSpace
    this.sprite.renderOrder=8
  }
  update(text:string,color:string,health=0) {
    const key=text+color+Math.ceil(health)
    if(this.last===key) return
    this.last=key
    const c=this.brush
    c.clearRect(0,0,168,76)
    c.fillStyle='#071e32e5'
    c.beginPath()
    if (c.roundRect) c.roundRect(18,2,132,50,24)
    else c.rect(18,2,132,50)
    c.fill()
    c.fillStyle=color
    c.textAlign='center'
    c.font='bold 25px Arial'
    c.fillText(text,84,36)
    if(health>0){
      c.fillStyle='#14293f'
      c.fillRect(22,56,124,8)
      c.fillStyle=color
      c.fillRect(22,56,1.24*health,8)
    }
    this.texture.needsUpdate=true
  }
}

function flare() {
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=128
  const c=canvas.getContext('2d')!
  const grad=c.createRadialGradient(64,64,1,64,64,64)
  grad.addColorStop(0,'#ffffff')
  grad.addColorStop(.2,'#ffd455db')
  grad.addColorStop(1,'#ff690000')
  c.fillStyle=grad
  c.fillRect(0,0,128,128)
  c.translate(64,64)
  c.fillStyle='#fff5b6'
  for(let i=0;i<17;i++){
    c.rotate(2.4)
    c.fillRect(14+i%5*8,0,6+i%3*4,2.4)
  }
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  return new T.Sprite(new T.SpriteMaterial({map:tex,fog:false,blending:T.AdditiveBlending,depthTest:false}))
}

export class Sky {
  private scene=new T.Scene()
  private renderer:T.WebGLRenderer
  private camera=new T.PerspectiveCamera(54,1,.025,220)
  private hands=new Hands()
  private compact=matchMedia('(pointer: coarse)').matches || window.innerWidth<720
  private textures=papers(this.compact ? 256 : 512)
  private quality=1
  private sampleStart=0
  private sampleCount=0
  private panorama:Ahmedabad
  private player=new Patang(this.textures)
  private rival=new Patang(this.textures)
  private mine=new Cord()
  private theirs=new Cord()
  private lead=new Cord(15)
  private renderedLine=Array.from({length:lineSegments+1},()=>new T.Vector3())
  private rivalLine=Array.from({length:lineSegments+1},()=>new T.Vector3())
  private gripShift=new T.Vector3()
  private pointerRay=new T.Vector3()
  private heroLine=Array.from({length:15},()=>new T.Vector3())
  private you=new Label()
  private enemy=new Label()
  private spark=flare()
  private focus=new T.Mesh(new T.RingGeometry(.86,1,32),new T.MeshBasicMaterial({color:0xfff1ce,fog:false}))
  private distant:T.InstancedMesh[]=[]
  private kiteTransform=new T.Object3D()
  private w=1
  private h=1
  private half=.5
  private pitch=.18
  private yaw=0
  private at=new T.Vector3()
  private up=new T.Vector3()
  private right=new T.Vector3()
  private dir=new T.Vector3()
  private sceneTime=0
  constructor(private canvas:HTMLCanvasElement,context:WebGL2RenderingContext) {
    this.renderer=new T.WebGLRenderer({canvas,context,alpha:false})
    this.renderer.debug.onShaderError = () => { throw new Error('Patang shader unavailable') }
    this.panorama=new Ahmedabad(this.scene)
    this.scene.add(this.hands.group,this.player.group,this.rival.group,this.mine.mesh,this.theirs.mesh,this.lead.mesh,
      this.you.sprite,this.enemy.sprite,this.spark,this.focus)
    const quad=new T.PlaneGeometry(1,1)
    const mats=this.textures.map(map=>new T.MeshBasicMaterial({map,alphaTest:.4,side:T.DoubleSide}))
    // Batch the background fliers by paper design.
    for (const mat of mats) {
      const group=new T.InstancedMesh(quad,mat,this.compact ? 4 : 7)
      group.frustumCulled=false
      group.instanceMatrix.setUsage(T.DynamicDrawUsage)
      this.distant.push(group)
      this.scene.add(group)
    }
    this.resize()
  }
  resize() {
    this.w=Math.max(1,this.canvas.clientWidth)
    this.h=Math.max(1,this.canvas.clientHeight)
    this.camera.aspect=this.w/this.h
    this.half=clamp(.58/Math.sqrt(this.camera.aspect),.43,.69)
    this.camera.fov=2*Math.atan(this.half)*180/Math.PI
    this.camera.updateProjectionMatrix()
    const pixels = this.compact ? 680000 : 1250000
    const ratio = Math.min(devicePixelRatio,this.compact ? 1.35 : 1.5,Math.sqrt(pixels/(this.w*this.h)))
    const width = Math.round(this.w*ratio*this.quality)
    const height = Math.round(this.h*ratio*this.quality)
    if (this.canvas.width!==width || this.canvas.height!==height) this.renderer.setSize(width,height,false)
  }

  // Ignore the first second of shader warm-up. On sustained slow frames
  // reduce only the drawing buffer, leaving camera, controls and physics intact.
  private adapt(t:number) {
    if (t<1 || this.quality<.72) return
    if (!this.sampleStart) this.sampleStart=t
    this.sampleCount++
    if (t-this.sampleStart < 2) return
    if (this.sampleCount/(t-this.sampleStart)<38) {
      this.quality*=.84
      this.resize()
    }
    this.sampleCount=0
    this.sampleStart=t
  }
  private onScreen(x:number,y:number,depth:number,out:T.Vector3) {
    return out.set((2*x-1)*this.half*this.camera.aspect,(1-2*y)*this.half,-1)
      .multiplyScalar(depth).applyQuaternion(this.camera.quaternion).add(this.camera.position)
  }
  // Convert a screen gesture into a bearing in the moving wind window.
  steering(target:Point,run:Flight) {
    const r=this.pointerRay.set((2*target.x-1)*this.camera.aspect*this.half,
        (1-2*target.y)*this.half,-1).normalize().applyQuaternion(this.camera.quaternion)
    return {x:.5+Math.atan2(r.x,-r.z)/(2.35*run.edge),y:.78-Math.asin(r.y)*1.04}
  }
  private distance(v:T.Vector3) {
    return this.at.subVectors(v,this.camera.position).dot(this.dir)
  }
  private badge(label:Label,kite:T.Group,offset:number) {
    const scale=this.distance(kite.position)*this.half*2/this.h
    const p=this.at.copy(kite.position).project(this.camera)
    const y=(1-p.y)/2 + offset*(kite.scale.x/scale*.55+18)/this.h
    this.onScreen(clamp((1+p.x)/2,38/this.w,1-38/this.w),clamp(y,.14,.655),2,label.sprite.position)
    label.sprite.scale.set(84,38,1).multiplyScalar(4*this.half/this.h)
  }

  paint(t:number,selected:number,run:Flight|null,aim:Point|null) {
    const {camera,player,rival,w,h}=this
    const portrait=w/h<.92
    const dt=Math.max(0,t-this.sceneTime)
    this.sceneTime=t
    const smooth=1-Math.exp(-dt*4.2)
    const body=run?.body
    if(run) run.edge=Math.min(.62,.96*this.half*camera.aspect)
    this.pitch+=((body ? .193+(body.elevation-.345)*.45 : .155)-this.pitch)*smooth
    this.yaw+=((body ? body.azimuth*.32 : .026*Math.sin(t*.26))-this.yaw)*smooth
    camera.position.set(this.yaw*.44+.012*Math.sin(t*1.65),eyeHeight+.009*Math.cos(t*2),0)
    camera.rotation.set(this.pitch,-this.yaw,0,'YXZ')
    camera.updateMatrixWorld()
    this.panorama.frame(camera.aspect,this.yaw,this.pitch)
    camera.getWorldDirection(this.dir)
    this.up.set(0,1,0).applyQuaternion(camera.quaternion)
    this.right.set(1,0,0).applyQuaternion(camera.quaternion)
    const pixel=this.half/h
    this.adapt(t)
    const kite=this.kiteTransform
    this.distant.forEach((group,k)=>{
      for(let n=0;n<group.count;n++) {
        const i=n*4+k
        const a=i*2.398
        kite.position.set(Math.sin(a)*38+Math.sin(t*.57+i)*2,7+9*(i%7)/7+Math.cos(i+t)*1.4,-39-i%8*3)
        kite.rotation.set(.22,.45*Math.cos(a+t),.74*Math.cos(t*.89+i*1.5))
        kite.scale.setScalar(.54+.63*(i%5)/5)
        kite.updateMatrix()
        group.setMatrixAt(n,kite.matrix)
      }
      group.instanceMatrix.needsUpdate=true
    })
    const active=!!run && run.mode==='festival'
    this.hands.group.visible=this.mine.mesh.visible=!!run
    this.lead.mesh.visible=!run
    this.you.sprite.visible=!!run
    this.rival.group.visible=active && !run?.caught
    this.enemy.sprite.visible=this.theirs.mesh.visible=active && !run?.falling
    this.spark.visible=!!run?.contact
    this.focus.visible=!!aim && !!run
    if(!run || !body){
      const x=(portrait?.5:.713)+.023*Math.sin(t*.86)
      const y=(portrait?.395:.386)+.022*Math.cos(t*1.22)
      this.onScreen(x,y,2.25,player.group.position)
      player.group.quaternion.copy(camera.quaternion)
      player.group.rotateZ(-.29-.16*Math.cos(t*.94))
      player.group.rotateY(-.41+.21*Math.sin(t))
      player.group.rotateX(.29+.07*Math.cos(t*2))
      player.group.scale.setScalar(4.5*this.half*(portrait ? Math.min(.31,.63*w/h) : Math.min(.62,.42*w/h)))
      player.flutter(selected,t,.53,.23)
      const knot=this.heroLine[0].set(0,0,.118)
      player.group.localToWorld(knot)
      const base=this.onScreen(portrait?.12:.27,1.18,.48,this.heroLine[14])
      for(let i=1;i<14;i++){
        const u=i/14
        this.heroLine[i].lerpVectors(knot,base,u).addScaledVector(this.up,-.42*u*(1-u))
      }
      this.lead.shape(this.heroLine,camera,pixel*1.8,0xffffd7)
    } else {
      const size = Math.min(this.half*.28,this.half*camera.aspect*.37)
      const yaw=body.azimuth
      player.group.position.copy(body.position)
      player.group.rotation.set(body.elevation-.13,-yaw,-run.heading,'YXZ')
      player.group.rotateY(body.bank*.83)
      player.group.rotateX(.16*run.stroke+.04*Math.sin(t*5))
      const depth=this.distance(body.position)
      player.group.scale.setScalar(Math.min(4.6+depth*.035,depth*size*1.35)*Math.min(1,size/.13))
      player.flutter(selected,t,body.tension,body.bank)
      this.you.update('YOU','#ffe69d')
      this.badge(this.you,player.group,-1)
      const points=this.renderedLine
      const pinch=this.hands.animate(run,camera,this.half,h)
      this.gripShift.subVectors(pinch,origin)
      // Ease the offset of the hand over the first metres. Preserve the
      // simulation's world-space crossing and avoid mutating its samples.
      for(let i=0;i<=lineSegments;i++) {
        const u=Math.min(1,i/4)
        points[i].copy(run.line.points[i]).addScaledVector(this.gripShift,(1-u)*(1-u))
      }
      player.group.localToWorld(points[points.length-1].set(0,0,.118))
      this.mine.shape(points,camera,pixel*2.35,run.strain?0xff6734:0xfff4b7)
      if(aim){
        this.onScreen(aim.x,aim.y,2,this.focus.position)
        this.focus.quaternion.copy(camera.quaternion)
        this.focus.scale.setScalar(pixel*46)
      }
      if(active) {
        const their=(selected+1+((run.cuts-(run.falling?1:0))%3))%4
        const danger=run.warning || run.attack>0
        rival.group.position.copy(run.opponent)
        rival.group.rotation.set(.24,Math.sin(t)*.41,run.falling ? 2+run.falling*5 : .7*Math.cos(run.age*1.51))
        rival.group.scale.setScalar(5.45*Math.min(1,size/.13))
        rival.flutter(their,t,.65,.28)
        this.enemy.update(danger?'PULL!':run.name,danger?'#ff9375':'#a4f8ff',run.enemy)
        this.badge(this.enemy,rival.group,1)
        if (!run.falling) {
          const path = run.other.points
          const roof = this.panorama.roof(run.terrace.x,camera,this.gripShift.copy(path[0]))
          const shift = roof.sub(path[0])
          const contact = run.contact
          const knot = contact ? path.findIndex(p=>p.distanceToSquared(contact)<1e-8) : lineSegments
          for(let i=0;i<=lineSegments;i++) {
            const weight = Math.max(0,1-i/(knot>0 ? knot : lineSegments))
            this.rivalLine[i].copy(path[i]).addScaledVector(shift,weight)
          }
          this.theirs.shape(this.rivalLine,camera,pixel*2.2,danger?0xff6848:0x8df9ff)
        }
        if(run.contact) {
          this.spark.position.copy(run.contact)
          this.spark.scale.setScalar(this.distance(run.contact)*pixel*(run.pulse?180:112))
          this.spark.material.rotation=t*6
        }
      }
    }
    this.renderer.render(this.scene,camera)
  }
  dispose() {
    const materials=new Set<T.Material>()
    this.scene.traverse(obj=>{
      if(obj instanceof T.Mesh || obj instanceof T.Sprite) {
        obj.geometry.dispose()
        for(const m of Array.isArray(obj.material)?obj.material:[obj.material]) materials.add(m)
      }
      if(obj instanceof T.InstancedMesh) obj.dispose()
    })
    materials.forEach(m=>{
      if('map' in m && m.map instanceof T.Texture) m.map.dispose()
      m.dispose()
    })
    this.panorama.dispose()
    this.renderer.dispose()
    this.renderer.forceContextLoss()
  }
}
