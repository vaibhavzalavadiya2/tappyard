import * as T from 'three'

// Keep the modeled terraces available if the panorama cannot be loaded.
function buildRooftops(scene:T.Scene) {
  let seed = 821
  const rand = () => (seed = Math.imul(48271,seed)>>>0)/4294967296
  const colors = [0xd38c61,0xebb580,0xe6ae8c,0xac7973,0xb3bdae,0xeaca9a,0x82a5a3,0xd77c5d]
  const dark = 0x3f3842, trim = 0xffd6a0, wood = 0x784736
  const flags = [0xff4933,0xffb11b,0x099da1,0xd62259,0xffe698]
  const cube = new T.BoxGeometry()
  const round = new T.CylinderGeometry(.5,.5,1,14)
  const pot = new T.CylinderGeometry(.5,.36,1,12)
  const dome = new T.SphereGeometry(.5,12,9)
  const cone = new T.CylinderGeometry(.09,.5,1,12)
  const batches = new Map<T.BufferGeometry,{mat:T.Matrix4; color:T.Color}[]>()
  const temp = new T.Object3D()
  function place(shape:T.BufferGeometry,x:number,y:number,z:number,w:number,h:number,d:number,color:number,rz=0,ry=0,rx=0) {
    temp.position.set(x,y,z)
    temp.scale.set(w,h,d)
    temp.rotation.set(rx,ry,rz)
    temp.updateMatrix()
    if(!batches.has(shape)) batches.set(shape,[])
    batches.get(shape)!.push({mat:temp.matrix.clone(),color:new T.Color(color).multiplyScalar(.9+rand()*.15)})
  }
  function tower(x:number,y:number,z:number,size:number) {
    for(let i=0;i<6;i++){
      const r = size*(1-i*.087)
      place(round,x,y+i*size*.26,z,r,size*.25,r,0xe18b52)
      place(round,x,y+i*size*.26-.13*size,z,r*1.13,size*.065,r*1.13,trim)
      for(let j=0;j<8;j++){
        const a = j*Math.PI/4
        place(round,x+Math.cos(a)*r*.49,y+i*size*.26,z+Math.sin(a)*r*.49,r*.1,size*.24,r*.1,0xffc78b)
      }
    }
    place(dome,x,y+size*1.45,z,size*.61,size*.55,size*.61,trim)
    place(cone,x,y+size*1.87,z,size*.26,size*.53,size*.26,0xcb7428)
    place(round,x,y+size*2.27,z,.046,size*.85,.046,wood)
    place(cube,x+size*.18,y+size*2.54,z,size*.4,size*.16,.02,0xff5313,.13)
  }
  function house(x:number,y:number,z:number,w:number,rich:boolean) {
    const d = w*.76
    const color=colors[Math.floor(rand()*colors.length)]
    const face=z+d*.5
    place(cube,x,y-7,z,w,14,d,color)
    place(cube,x,y-.28,z,w+.26,.3,d+.26,wood)
    place(cube,x,y-.06,z,w+.44,.22,d+.44,trim)
    place(cube,x,y+.34,face,w,.72,.19,color)
    place(cube,x,y+.73,face,w+.12,.09,.26,trim)
    const side=rand()>.5 ? 1 : -1
    if (rand()>.25) {
      place(cube,x+w*.18*side,y+1.06,z-.46,w*.46,2.22,d*.48,color)
      place(cube,x+w*.18*side,y+2.21,z-.46,w*.48,.17,d*.54,trim)
      place(cube,x+w*.18*side,y+.96,z-.44+d*.24,1,1.95,.07,dark)
    }
    if (rich) {
      for(let f=0;f<2;f++) {
        for (let a=-1;a<=1;a++) {
          const xx=x+a*w*.31, yy=y-f*3.2-1.87
          place(cube,xx,yy,face+.04,w*.18,2.1,.1,wood)
          place(cube,xx,yy,face+.11,w*.136,1.78,.08,rand()<.16?0xffbb55:dark)
          place(cube,xx,yy,face+.17,.062,1.86,.09,0xaa754c)
          place(cube,xx,yy+.55,face+.17,w*.15,.074,.1,0xaa754c)
          place(cube,xx,yy+1.1,face+.2,w*.226,.13,.58,trim)
          place(cube,xx,yy-.96,face+.16,w*.235,.14,.44,trim)
        }
        place(cube,x,y-f*3.2-3.09,face+.4,w*.93,.18,1.24,trim)
        place(cube,x,y-f*3.2-2.21,face+.95,w*.93,.075,.08,wood)
        for(let i=-10;i<=10;i++) place(round,x+w*i*.046,y-f*3.2-2.63,face+.95,.055,.86,.055,wood)
      }
    }
    if (rand()>.48) {
      const xx=x-side*w*.32
      place(round,xx,y+.77,z,1.46,1.56,1.46,0x38343b)
      for(let i=0;i<4;i++) place(round,xx,y+.18+i*.43,z,1.53,.073,1.53,0x554b50)
      place(round,xx,y+1.56,z,.92,.12,.92,dark)
    }
    if (rand()>.48) {
      const h=3+rand()*2
      place(round,x+w*.29,y+h*.5,z,.031,h,.031,dark)
      place(cube,x+w*.29,y+h-.4,z,1.35,.034,.035,dark,-.18)
    }
  }
  for(let row=0;row<6;row++) {
    for(let i=-6-row;i<=6+row;i++) {
      const w=6+rand()*3.6
      const x=i*8.4 + rand()*2
      house(x,rand()*(5+row*1.42)-4.1,-19-row*11+rand()*2,w,row<2)
    }
  }
  tower(-12,1.3,-29,3.65)
  tower(23,2.4,-42,4.5)
  tower(-4,1.3,-56,2.9)
  // The neighboring roof carries the other end of each opponent's line.
  for(const side of [-1,1]) {
    const x=4.8*side
    place(cube,x+side*2,-4,-8,6.6,12,4,side<0?0xc08665:0xcb7458)
    place(cube,x+side*2,2,-8,6.8,.2,4.16,trim)
    place(cube,x+side*2,2.37,-6.1,6.6,.62,.18,0xcf8250)
    place(cube,x+side*2,2.71,-6.1,6.7,.1,.29,trim)
    for(let j=0;j<4;j++) {
      const xx=x+side*(j*1.48-.17)
      place(cube,xx,.23,-5.94,1,2.35,.11,wood)
      place(cube,xx,.27,-5.87,.8,1.94,.11,0x324253)
      place(cube,xx,1.38,-5.7,1.35,.1,.79,trim)
      for(let k=-1;k<=1;k++) place(cube,xx+.22*k,.24,-5.77,.05,2,.09,0xb8633b)
    }
    // A flyer facing the wind, in a loose kurta and a wrapped scarf.
    const coat=side>0?0x175c72:0xad3224
    const scarf=side>0?0xd85128:0xf1a328
    const skin=0xa95c38
    const cx=x+side*.42
    place(cone,cx,2.94,-7.1,.53,.62,.34,coat)
    place(dome,cx,3.1,-7.09,.45,.72,.31,coat)
    place(dome,cx,3.31,-7.09,.52,.205,.32,coat)
    place(round,cx,3.45,-7.08,.14,.19,.16,skin)
    place(dome,cx,3.64,-7.07,.265,.365,.295,skin)
    place(dome,cx,3.73,-7.093,.304,.26,.321,0x301d1c)
    place(dome,cx+side*.059,3.659,-7.139,.236,.261,.214,0x3b2120)
    place(dome,cx-side*.1,3.605,-6.98,.083,.068,.085,skin)
    place(dome,cx-side*.092,3.655,-6.946,.026,.017,.013,0x321816)
    place(dome,cx,3.427,-7.08,.32,.111,.302,scarf)
    place(cube,cx+side*.138,3.233,-6.923,.101,.417,.037,scarf,side*.23)
    place(round,cx-side*.262,3.285,-7,.139,.285,.15,coat,-side*.88)
    place(round,cx-side*.368,3.406,-6.99,.105,.319,.11,skin,-side*.27)
    place(dome,x,3.58,-7,.12,.163,.107,skin)
    place(round,cx+side*.227,3.166,-7.01,.144,.323,.142,coat,side*.26)
    place(round,cx+side*.117,3.091,-6.895,.104,.336,.096,skin,-side*1.1)
    place(dome,cx-side*.047,3.17,-6.883,.119,.158,.12,skin)
    // Painted courses and small vents break up otherwise featureless roofs.
    for(let i=0;i<12;i++) {
      place(cube,x+side*(i*.51-1.06),2.38,-5.997,.273,.22,.026,wood)
      for(let j=0;j<3;j++) place(cube,x+side*(i*.51-1.06),2.3+.082*j,-5.973,.27,.03,.026,trim)
    }
  }

  // Our roof: sandstone coping, inset brick courses, planter and a wooden firki.
  place(cube,0,-.12,0,12,.24,8,0xac6d50)
  place(cube,0,.39,-2.46,10,.78,.33,0xb66843)
  for(let j=-10;j<=10;j++) {
    place(cube,j*.5,.86,-2.46,.495,.16,.48,0xf5b47d)
    for(let n=0;n<3;n++) place(cube,j*.5+(n%2)*.25,.69-n*.185,-2.282,.494,.174,.04,0xd88b60)
  }
  for(const side of [-1,1]){
    place(cube,side*2,.64,-2.46,.36,1.28,.5,0xd5905f)
    place(cube,side*2,1.31,-2.46,.47,.12,.59,trim)
    const x=side*1.47
    place(pot,x,1.1,-2.47,.39,.34,.39,0xbd5432)
    place(round,x,1.25,-2.47,.42,.07,.42,0xf18c4d)
    for(let i=0;i<34;i++) {
      const angle=rand()*6.28, r=.26*rand()
      place(dome,x+r*Math.cos(angle),1.37+rand()*.26,-2.47+r*Math.sin(angle),.095,.32,.06,rand()<.5?0x5c823d:0x93a53a,rand()*2.4-1.2,angle)
    }
  }
  const reel = (x:number, color:number) => {
    const ax=Math.PI/2
    place(round,x,1.078,-2.44,.039,.65,.039,wood,ax)
    place(round,x,1.078,-2.44,.21,.258,.21,color,ax)
    for(const s of [-1,1]) place(round,x+s*.14,1.078,-2.44,.28,.032,.28,0xd5823a,ax)
    for(let i=-5;i<=5;i++) place(round,x+i*.022,1.078,-2.44,.213,.004,.213,trim,ax)
  }
  reel(.68,0xd02835)
  reel(-.86,0x146981)
  for (let i=0;i<17;i++) {
    const x = (i-8)*.229
    const y = 1.21 + x*x*.126
    place(cube,x,y,-2.214,.241,.007,.009,wood,x*.25)
    place(cone,x,y-.112,-2.209,.17,.22,.018,flags[i%5],Math.PI+x*.24)
  }

  // Chalky limewash with small aggregate, faded patches and rain stains.
  const tile=document.createElement('canvas')
  tile.width=tile.height=512
  const ctx=tile.getContext('2d')!
  ctx.fillStyle='#f7f5f2'
  ctx.fillRect(0,0,512,512)
  for(let i=0;i<330;i++){
    ctx.fillStyle='rgba(90,57,35,.02)'
    ctx.beginPath()
    ctx.ellipse(rand()*512,rand()*512,rand()*29,rand()*56,rand(),0,Math.PI*2)
    ctx.fill()
  }
  for(let i=0;i<170;i++){
    ctx.fillStyle='rgba(60,38,21,.034)'
    ctx.fillRect(rand()*512,0,1+rand()*7,rand()*190)
  }
  const pixels=ctx.getImageData(0,0,512,512)
  for(let i=0;i<pixels.data.length;i+=4){
    const noise=rand()*32-13
    for(let k=0;k<3;k++) pixels.data[i+k]+=noise
  }
  ctx.putImageData(pixels,0,0)
  const limewash=new T.CanvasTexture(tile)
  limewash.colorSpace=T.SRGBColorSpace
  const stucco=new T.MeshLambertMaterial({map:limewash})
  const mat = new T.MeshLambertMaterial()
  for (const [geometry,batch] of batches) {
    const instances=new T.InstancedMesh(geometry,geometry===cube ? stucco : mat,batch.length)
    batch.forEach(({mat,color},i)=>{
      instances.setMatrixAt(i,mat)
      instances.setColorAt(i,color)
    })
    scene.add(instances)
  }
}

export class Ahmedabad {
  private disposed = false
  private readonly panorama: T.Texture
  private readonly sky = new T.Color(0x147e97)
  private loaded = false
  private pan = 0
  private tilt = 0

  constructor(scene: T.Scene) {
    scene.background = this.sky
    this.panorama = new T.TextureLoader().load('/games/patang/ahmedabad.webp', texture => {
      if (this.disposed) return
      texture.colorSpace = T.SRGBColorSpace
      scene.background = texture
      this.loaded = true
    }, undefined, () => {
      if (!this.disposed) buildRooftops(scene)
    })
    lightRooftop(scene)
  }

  // Use the original panorama framing. Keep the sun at the right third
  // in portrait and reserve a small margin for the camera to look around.
  frame(aspect: number, yaw: number, pitch: number) {
    const ratio = 1672 / 941
    const x = Math.min(1 / 1.09, aspect / ratio)
    const y = 1 / T.MathUtils.clamp(aspect * 1.09 / ratio, 1.065, 1.28)
    this.pan = yaw * .18
    this.tilt = (pitch - .155) * .15
    this.panorama.repeat.set(x, y)
    this.panorama.offset.set((1-x)*.66 + x*this.pan, (1-y)*.28 + y*this.tilt)
  }

  // Move the visible end with the photographed roof, keeping the physical
  // pech point and the kite end of the line in world space.
  roof(side: number, camera: T.PerspectiveCamera, target: T.Vector3) {
    if (!this.loaded) return target
    const x = (side > 0 ? .855 : .18) - this.pan
    const y = .775 + this.tilt
    const half = Math.tan(T.MathUtils.degToRad(camera.fov * .5))
    return target.set((2*x-1)*camera.aspect*half, (1-2*y)*half, -1)
      .multiplyScalar(7).applyQuaternion(camera.quaternion).add(camera.position)
  }

  dispose() {
    this.disposed = true
    this.panorama.dispose()
  }
}

function lightRooftop(scene: T.Scene) {
  scene.fog=new T.FogExp2(0xffc28b,.019)
  scene.add(new T.HemisphereLight(0xfff3ec,0xe59585,1.71))
  const sun = new T.DirectionalLight(0xffd493,2.85)
  sun.position.set(6,5,-4)
  scene.add(sun)
  const fill = new T.DirectionalLight(0xfff5ea,1.36)
  fill.position.set(-2,4,3)
  scene.add(fill)
}
