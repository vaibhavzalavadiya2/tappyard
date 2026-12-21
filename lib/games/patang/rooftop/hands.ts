import * as T from 'three'
import { Cord } from './rig'
import type { Flight } from './match'

// Cross sections in millimetres, measured from the pinch between forefinger
// and thumb. The palm is wider than it is deep and tapers at the wrist.
type Section = [number, number, number, number, number]
function loft(sections:Section[],material:T.Material) {
  const path = new T.CatmullRomCurve3(sections.map(([x,y,z])=>new T.Vector3(x,y,z)))
  const g=new T.BufferGeometry()
  const position:number[]=[], index:number[]=[], colors:number[]=[]
  const sides=14, rings=(sections.length-1)*4
  const normal=new T.Vector3(), depth=new T.Vector3(), front=new T.Vector3(0,0,1)
  for(let j=0;j<=rings;j++) {
    const u=j/rings
    const p=path.getPoint(u), tangent=path.getTangent(u)
    normal.crossVectors(tangent,front).normalize()
    depth.crossVectors(normal,tangent)
    const low=Math.min(Math.floor(j/4),sections.length-2)
    const s=low===sections.length-2 && j===rings ? 1 : (j%4)/4
    const w=T.MathUtils.lerp(sections[low][3],sections[low+1][3],s)
    const d=T.MathUtils.lerp(sections[low][4],sections[low+1][4],s)
    for(let i=0;i<sides;i++) {
      const a=i/sides*Math.PI*2
      const v=p.clone().addScaledVector(normal,w*Math.cos(a)).addScaledVector(depth,d*Math.sin(a))
      position.push(v.x,v.y,v.z)
      const shade=.84+.16*Math.sin(a)
      colors.push(shade,shade,shade)
      if(j<rings) {
        const k=j*sides+i, l=j*sides+(i+1)%sides
        index.push(k,k+sides,l,l,k+sides,l+sides)
      }
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  g.setIndex(index)
  g.computeVertexNormals()
  return new T.Mesh(g,material)
}

class Hand {
  root=new T.Group()
  thumb=new T.Group()
  fingers=new T.Group()
  constructor(side:number) {
    const skin=new T.MeshStandardMaterial({color:0xb9643f,vertexColors:true,roughness:.79})
    const nail=new T.MeshStandardMaterial({color:0xe49b7c,roughness:.46})
    const crease=new T.MeshLambertMaterial({color:0x89462d})
    const cloth=new T.MeshLambertMaterial({color:0x135163,vertexColors:true})
    const cuff=new T.MeshLambertMaterial({color:0x287789,vertexColors:true})
    const bracelet=new T.MeshLambertMaterial({color:0xb51c12,vertexColors:true})
    const thread=new T.MeshLambertMaterial({color:0xffba32,vertexColors:true})
    const mirror=new T.Group()
    mirror.scale.x=side
    this.root.add(mirror)
    mirror.add(this.thumb,this.fingers)
    const line = (points:number[][],r:number)=>{
      const path=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x,y,z)))
      return new T.Mesh(new T.TubeGeometry(path,8,r,5,false),crease)
    }
    mirror.add(loft([
      [-160,-163,60,35,29],[-107,-99,29,30,24],[-84,-75,13,29,23],
      [-69,-55,4,34,24],[-56,-33,-3,37,22],[-52,-18,-5,31,19],
      [-54,-5,-7,17,14],[-57,1,-7,1,1],
    ],skin))
    // Bent middle, ring and little fingers wrap toward the palm.
    for(let i=0;i<3;i++) {
      const y=-10-i*17, x=-53-i*4, r=10.2-i*.72
      this.fingers.add(loft([
        [x-14,y-13,-11,7,8],[x,y,-16,r+1,r],[x+17,y+5,-14,r,r],
        [x+33,y+2,-8,r+.4,r],[x+38,y-7,1,r-1,r-1],
        [x+31,y-14,6,r-1,r-1],[x+21,y-13,8,6.6,6.8],[x+17,y-11,8,1,1],
      ],skin))
    }
    mirror.add(loft([
      [-69,-37,-10,14,13],[-62,-13,-12,13,13],[-56,7,-11,11,11],
      [-41,23,-8,10,10],[-26,26,-6,10.3,10.1],[-12,20,-5,8.7,9],
      [-3,10,-4,9,9],[1,5,-2,7.6,7.8],[3,1,-1,4.7,5],[4,-2,0,.5,.5],
    ],skin))
    this.thumb.add(loft([
      [-77,-74,14,15,12],[-58,-56,18,20,15],[-38,-43,17,17,14],
      [-24,-33,13,13,12],[-18,-25,11,12,11],[-11,-17,9,11.1,11],
      [-5,-10,7,11.5,10],[0,-6,5,9,9],[3,-4,4,6,6],[6,-2,3,.5,.5],
    ],skin))
    const plate=new T.Mesh(new T.SphereGeometry(1,16,12),nail)
    plate.position.set(-6,-11,16.6)
    plate.scale.set(6.6,9.2,1.8)
    plate.rotation.set(-.26,.2,-.72)
    this.thumb.add(plate)
    this.thumb.add(line([[-25,-20,19],[-19,-25,22],[-14,-30,20]],.53))
    this.thumb.add(line([[-28,-23,19],[-22,-27,22],[-17,-32,19]],.35))
    mirror.add(line([[-44,14,.6],[-40,20,2.2],[-37,26,1.7]],.45))
    const ring = (where:number,radius:number,width:number,m:T.Material)=>{
      const sections:Section[]=[]
      for(const d of [-1,-.72,.72,1]) {
        const t=where+d*width
        const w=radius-Math.abs(d)**5*2
        sections.push([-87-t,-80-t,18+t*.5,w,w*.83])
      }
      mirror.add(loft(sections,m))
    }
    mirror.add(loft([[-310,-320,142,55,48],[-189,-184,70,49,41],[-142,-135,45,40,34],[-122,-115,35,35,30]],cloth))
    ring(36,43,8,cuff)
    ring(30,41,3,cloth)
    ring(28,41,1.6,cuff)
    if(side===1){
      ring(12,34,4,bracelet)
      ring(11,34.5,1.1,thread)
      ring(6,33,1.6,bracelet)
    } else {
      ring(9,33,2.4,thread)
    }
  }

  pose(x:number,y:number,depth:number,roll:number,angle:number,open:number,
       camera:T.PerspectiveCamera,half:number,scale:number) {
    this.root.position.set((x*2-1)*camera.aspect*half,(1-2*y)*half,-1)
      .multiplyScalar(depth).applyQuaternion(camera.quaternion).add(camera.position)
    this.root.quaternion.copy(camera.quaternion)
    this.root.rotateZ(roll)
    this.root.rotateY(angle)
    this.root.scale.setScalar(scale)
    this.thumb.position.set(-open*2,-open*3,open*2)
    this.fingers.position.y=-open*4
    this.fingers.rotation.z=.07*open
  }
}

export class Hands {
  group=new T.Group()
  private left=new Hand(1)
  private right=new Hand(-1)
  private line=new Cord(25)
  private points=Array.from({length:25},()=>new T.Vector3())
  constructor() {
    this.group.add(this.left.root,this.right.root,this.line.mesh)
  }
  animate(f:Flight,camera:T.PerspectiveCamera,half:number,height:number) {
    const portrait=camera.aspect<.92
    const t=f.time, pull=f.stroke, slack=f.feeding
    const feed=Math.sin(t*11)*slack
    const reach=f.body.azimuth*.042
    const tilt=f.body.bank*.18
    const scale=.00096*Math.min(1,camera.aspect*1.33)
    const base=portrait?.666:.718
    const wave=Math.sin(t*2.45)*.009
    this.left.pose(.282+reach-.048*pull+.023*feed,base+wave+.054*pull-.042*slack,
      .53+.042*slack-.04*pull,-.12+tilt*.5,.28,slack*.75+pull*.26,camera,half,scale)
    this.right.pose(.693+reach+.119*pull-.069*slack+.04*feed,base+.047-wave+.084*pull-.075*slack,
      .495-.108*pull+.064*slack,.095-.25*pull+tilt,-.29-.18*pull,slack,camera,half,scale)
    const start=this.left.root.position, end=this.right.root.position
    const tail=this.points[24].set(.12,-.36,-.28).applyQuaternion(camera.quaternion).add(camera.position)
    for(let i=0;i<=24;i++) {
      const u=i<=16?i/16:(i-16)/8
      const p=this.points[i]
      if(i<=16) {
        p.lerpVectors(start,end,u)
        p.y-=4*u*(1-u)*(.014+.065*slack+.008*feed)*(1-pull*.8)
      } else p.lerpVectors(end,tail,u)
    }
    this.line.shape(this.points,camera,half*1.95/height,0xffe3a2)
    return start
  }
}
