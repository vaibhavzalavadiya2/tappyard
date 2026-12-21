import * as T from 'three'
import { makePaper, sails } from './sail'
import { lineSegments } from './aero'

export function papers(resolution: number) {
  return sails.map((_,i)=>{
    const map=new T.CanvasTexture(makePaper(i,resolution))
    map.colorSpace=T.SRGBColorSpace
    return map
  })
}

export class Patang {
  group = new T.Group()
  private cloth = new T.PlaneGeometry(1,1,22,18)
  private paper = new T.MeshLambertMaterial({side:T.DoubleSide,alphaTest:.38,fog:false})
  private fringe = new T.BufferGeometry()
  private dye = new T.MeshBasicMaterial({side:T.DoubleSide, fog:false})
  constructor(private textures:T.Texture[]) {
    this.paper.map = textures[0]
    this.paper.emissiveMap = textures[0]
    this.paper.emissive.setScalar(.31)
    this.group.add(new T.Mesh(this.cloth,this.paper))
    const spar = new T.MeshBasicMaterial({color:0x995022,fog:false})
    const rod = new T.Mesh(new T.CylinderGeometry(.003,.003,.938,6),spar)
    rod.position.set(0,.018,.014)
    this.group.add(rod)
    const bow = new T.QuadraticBezierCurve3(new T.Vector3(-.481,.026,-.068),
      new T.Vector3(0,.494,.102),new T.Vector3(.481,.026,-.068))
    this.group.add(new T.Mesh(new T.TubeGeometry(bow,24,.0026,5,false),spar))
    for(const y of [.26,-.11]) {
      const cord = new T.LineCurve3(new T.Vector3(0,y,.014),new T.Vector3(0,0,.118))
      this.group.add(new T.Mesh(new T.TubeGeometry(cord,1,.0016,4,false),
        new T.MeshBasicMaterial({color:0xffdfb2,fog:false})))
    }
    const indices:number[]=[]
    for(let i=0;i<15;i++) for(let j=0;j<5;j++) {
      const a=(i*6+j)*2
      indices.push(a,a+1,a+2,a+1,a+3,a+2)
    }
    this.fringe.setIndex(indices)
    this.fringe.setAttribute('position',new T.BufferAttribute(new Float32Array(15*6*6),3))
    this.group.add(new T.Mesh(this.fringe,this.dye))
  }

  flutter(index:number,t:number,tension:number,bank:number) {
    this.paper.map = this.paper.emissiveMap = this.textures[index]
    this.dye.color.set(sails[index].main)
    const p=this.cloth.getAttribute('position')
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i)
      const flutter = Math.sin(y*32+t*16+8*x)*(.011-.009*tension)
      const z=.009-.36*x*x + .064*Math.sin(8*Math.abs(x))*(.4+tension*.38) + flutter*Math.abs(x)*1.5
      p.setZ(i,z)
    }
    p.needsUpdate = true
    this.cloth.computeVertexNormals()
    const f=this.fringe.getAttribute('position')
    for(let i=0;i<15;i++) for(let j=0;j<=5;j++) {
      const s=j/5
      const x=(i-7)*.011*(1+.58*s)+s*(.04*Math.sin(11*t+s*4+i*.32)-.085*bank)
      const y=-.44-s*(.12+.025*Math.cos(i*12.2+t*6))
      const z=s*(.032*Math.cos(t*16+s*3+i)-.08)
      const k=(i*6+j)*2
      f.setXYZ(k,x-.005,y,z)
      f.setXYZ(k+1,x+.005,y,z)
    }
    f.needsUpdate=true
  }
}

// A camera-facing strip with world-space control points. Subpixel thread
// would disappear at 50 m, so keep a minimum projected width along its span.
export class Cord {
  readonly mesh:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>
  private side=new T.Vector3()
  private tangent=new T.Vector3()
  private view=new T.Vector3()
  constructor(count=lineSegments+1) {
    const g=new T.BufferGeometry(), indices:number[]=[]
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(count*6),3))
    for(let i=0;i<count-1;i++){
      const k=i*2
      indices.push(k,k+1,k+2,k+1,k+3,k+2)
    }
    g.setIndex(indices)
    this.mesh=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide,fog:false}))
    this.mesh.frustumCulled=false
  }
  shape(points:T.Vector3[],camera:T.Camera,pixel:number,color:number) {
    this.mesh.material.color.setHex(color)
    const p=this.mesh.geometry.getAttribute('position')
    for(let i=0;i<points.length;i++){
      const a=points[i]
      const tangent=this.tangent.subVectors(points[Math.min(i+1,points.length-1)],points[Math.max(0,i-1)])
      const view=this.view.subVectors(camera.position,a)
      const side=this.side.crossVectors(tangent,view).normalize().multiplyScalar(pixel*view.length())
      p.setXYZ(2*i,a.x+side.x,a.y+side.y,a.z+side.z)
      p.setXYZ(2*i+1,a.x-side.x,a.y-side.y,a.z-side.z)
    }
    p.needsUpdate=true
  }
}

