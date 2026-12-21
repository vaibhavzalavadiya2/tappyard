import { Vector3 } from 'three'

export const dt = 1 / 120
export const eyeHeight = 1.62
export const origin = new Vector3(-.14, 1.56, -.45)
export const limit = (v:number, low:number, high:number) => Math.min(high, Math.max(low, v))
export const lineSegments = 32

// Metres, seconds, +Y up. The local wind window is centered on -Z.
export function ray(azimuth:number, elevation:number, dest:Vector3) {
  const c = Math.cos(elevation)
  return dest.set(Math.sin(azimuth)*c, Math.sin(elevation), -Math.cos(azimuth)*c)
}

export class KiteBody {
  readonly position = ray(-.19,.345,new Vector3()).multiplyScalar(52).add(origin)
  readonly velocity = new Vector3()
  private radial = new Vector3()
  private right = new Vector3()
  private up = new Vector3()
  private force = new Vector3()
  private airflow = new Vector3()
  tension = .42
  bank = 0
  load = 0
  gust = 0
  reelSpeed = 0
  azimuth = -.19
  elevation = .345

  // A light fighter with an effective moving mass that includes airborne line.
  // Resolve pressure into radial drag and steering lift, then integrate with
  // semi-implicit Euler. The string can pull toward the hand but cannot push.
  advance(t:number, crossWind:number, heading:number, spin:number, steer:number,
          slack:boolean, tug:boolean, length:number, rate:number, edge:number) {
    const r = this.radial.subVectors(this.position,origin)
    const span = r.length()
    r.multiplyScalar(1/span)
    const v = this.velocity
    const right = this.right.set(-r.z,0,r.x).normalize()
    const up = this.up.crossVectors(right,r)
    const radialSpeed = v.dot(r)
    this.reelSpeed = rate
    this.gust = 6.2 + 1.1*Math.sin(1.7*t) + .7*Math.sin(3.29*t)
    this.airflow.set(crossWind/3.6,.42*Math.sin(t*2.4),-this.gust).addScaledVector(v,-.28)
    const through = Math.max(1,this.airflow.dot(r))
    const pressure = .5*1.225*.32*through*through
    const mass = .125 + length*.0007
    const stretch = span - length
    const pull = Math.max(0, 39*stretch + 3.9*(radialSpeed-rate))
    this.load = pull
    const target = slack ? .055 : tug ? .90 + Math.min(.1,pull*.002) : .17+Math.min(.55,pull*.055)
    this.tension += (target-this.tension)*(1-Math.exp(-14*dt))
    this.bank += (limit(spin*.12+v.dot(right)*.012,-.85,.85)-this.bank)*dt*9
    const force = this.force.set(0,-9.81*mass,0)
    force.addScaledVector(r,pressure*.8-pull)
    const control = slack ? .26 : tug ? 1.24 : 1
    const drive = (steer*control + (tug ? .37 : 0)) * (5.8 + .36*pressure)
    const lateral = Math.sin(heading)*drive + this.airflow.dot(right)*.29
    const trim = (.363-this.elevation)*12*(1-steer) + .13*Math.sin(t*2.5)
    const lift = Math.cos(heading)*drive + mass*9.81*up.y + trim + (slack ? -1.45 : 0)
    force.addScaledVector(right,lateral - v.dot(right)*.55)
    force.addScaledVector(up,lift - v.dot(up)*.62)
    v.addScaledVector(force,dt/mass)
    this.position.addScaledVector(v,dt)
    r.subVectors(this.position,origin)
    const distance = r.length()
    r.normalize()
    // Safety stop for a sudden yank at the elastic limit.
    if (distance > length*1.024) {
      this.position.copy(origin).addScaledVector(r,length*1.024)
      v.addScaledVector(r,Math.min(0,rate-v.dot(r)))
    }
    const az = Math.atan2(r.x,-r.z)
    const el = Math.asin(limit(r.y,-1,1))
    this.azimuth = limit(az,-edge,edge)
    this.elevation = limit(el,.125,.585)
    if (az !== this.azimuth || el !== this.elevation) {
      if (az !== this.azimuth) v.addScaledVector(right,-v.dot(right))
      if (el !== this.elevation) v.addScaledVector(up,-v.dot(up))
      ray(this.azimuth,this.elevation,r)
      this.position.copy(origin).addScaledVector(r,Math.min(distance,length*1.024))
    }
  }
}

// Sample the same curved 3D lines used by the renderer. Extra paid-out
// string becomes sag, and crosswind bows the middle of the span sideways.
export class Manja {
  points = Array.from({length:lineSegments+1},()=>new Vector3())
  shape(start:Vector3, end:Vector3, length:number, wind:number, load:number) {
    const span = start.distanceTo(end)
    // Excess loose line coils by the reel instead of dipping through the roof.
    const sag = Math.min(span*.028,Math.sqrt(.375*span*Math.max(0,length-span))) + span*.033/(1+load*.3)
    for (let i=0;i<=lineSegments;i++) {
      const s = i/lineSegments
      const a = 4*s*(1-s)
      const p = this.points[i].lerpVectors(start,end,s)
      p.y -= a*sag
      p.x += a*(.018*sag+span*.00058)*wind
      // The elevated terraces begin at |x|=3.5 and run from z=-6 to -10.
      // Route slack over the coping, blending the constraint into the span.
      if(start === origin) {
        const near = limit((Math.abs(p.x)-2.3)/.88,0,1)*limit((7-Math.abs(p.z+8))/4,0,1)
        const clearance = Math.min(3.08,1.54-p.z*.28)
        p.y += Math.max(0,clearance-p.y)*near
      }
    }
  }
  bind(at:number, to:Vector3) {
    const delta = to.clone().sub(this.points[at])
    for(let i=1;i<lineSegments;i++) {
      this.points[i].addScaledVector(delta,i<at ? i/at : (lineSegments-i)/(lineSegments-at))
    }
  }
}

// Find a crossing in the ground plane, then check vertical separation.
// A small capture radius accounts for flutter between samples. Loaded lines
// stay wrapped around one another until the flier turns back out of the pech.
export function pech(a:Manja,b:Manja,wrapped:boolean):Vector3|null {
  let j=0
  for(let i=2;i<=lineSegments;i++) {
    const p=a.points[i]
    while(j<lineSegments-1 && b.points[j+1].z>p.z) j++
    const q=b.points[j], next=b.points[j+1]
    const f=(p.z-q.z)/(next.z-q.z)
    if (!(f>=0 && f<=1)) continue
    const x=q.x+(next.x-q.x)*f
    const y=q.y+(next.y-q.y)*f
    const dx = p.x-x
    const dy = p.y-y
    if(Math.abs(dx)>(wrapped?2.2:1.15) || Math.abs(dy)>(wrapped?5.5:1.65)) continue
    const k=limit(Math.round(j+f),1,lineSegments-1)
    const hit = p.clone().lerp(b.points[k],.5)
    a.bind(Math.min(i,lineSegments-1),hit)
    b.bind(k,hit)
    return hit
  }
  return null
}
