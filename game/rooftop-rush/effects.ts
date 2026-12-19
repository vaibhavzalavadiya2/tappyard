import * as T from 'three';
import type { Ride } from './ride';
import { BLOOM_SECONDS } from './stunts';

const PALETTE = ['#fff692','#ff6694','#73fdfe','#ffe5fc','#d888ff'];

// Use world-space samples of the actual exhaust path. Sampling on the ride
// clock lets the trail stay attached through a flip and freeze on pause.
export function stuntEffects(scene:T.Scene, reduced:boolean) {
  const count=26;
  const history=Array.from({length:count},()=>new T.Vector3());
  const jet=new T.InstancedMesh(new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:0.94,depthWrite:false}),count*2);
  const petals=new T.InstancedMesh(new T.OctahedronGeometry(1),
    new T.MeshBasicMaterial({transparent:true,depthWrite:false,opacity:0.96}),112);
  jet.frustumCulled=petals.frustumCulled=false;
  scene.add(jet,petals);
  const mat=new T.Matrix4(), scale=new T.Vector3(), color=new T.Color();
  for(let i=0;i<petals.count;i++) petals.setColorAt(i,color.set(PALETTE[i%5]));
  const end=new T.Vector3();
  let samples=0, last=-1, lastBloom=-1;
  return (run:Ride,reset:boolean) => {
    const {bike:b,stunts:s}=run;
    const bloom=s.bloomUntil>b.time && !b.crash;
    const boost=s.boostUntil>b.time;
    const age=BLOOM_SECONDS-(s.bloomUntil-b.time);
    if(reset || b.time<last || (!boost&&!bloom)) {
      samples=0;
      last=-1;
    }
    jet.visible=boost||bloom;
    if(jet.visible) {
      const angle=b.angle;
      end.set(b.x-Math.cos(angle), b.y-Math.sin(angle),0.16);
      if (last<0 || b.time-last>=1/75) {
        for(let i=count-1;i>0;i--) history[i].copy(history[i-1]);
        last=b.time;
        samples=Math.min(count,samples+1);
      }
      history[0].copy(end);
      const n=Math.min(samples,reduced?6:boost?count:18);
      jet.count=n*2;
      for(let i=0;i<n;i++) {
        const p=history[i], t=i/n, w=1-t;
        const dx=p.x-0.055*i, dy=p.y+0.04*Math.sin(b.time*12-i);
        const radius=w*(boost?0.115:0.07);
        mat.makeRotationZ(i===0?angle:Math.atan2(history[i-1].y-p.y,history[i-1].x-p.x+0.055));
        mat.scale(scale.set(0.49*w+0.06,radius,0.08)).setPosition(dx,dy,0.18);
        jet.setMatrixAt(i,mat);
        jet.setColorAt(i,color.set(bloom?PALETTE[Math.floor(t*5)]:t<0.23?'#fffdd5':t<0.65?'#58faff':'#358dff'));
        mat.makeRotationZ(i+b.time*2).scale(scale.set(0.125*w,0.04*w,0.02))
          .setPosition(dx,dy+Math.sin(7*i)*t*0.9,0.21);
        jet.setMatrixAt(i+n,mat);
        jet.setColorAt(i+n,color.set(bloom?PALETTE[i%5]:'#9efaff'));
      }
      jet.instanceMatrix.needsUpdate=true;
      if(jet.instanceColor)jet.instanceColor.needsUpdate=true;
    }
    petals.visible=bloom&&!reduced;
    if(!petals.visible)return;
    // Two staggered flower-shaped fireworks in the middle distance.
    if (lastBloom===b.time && !reset) return;
    lastBloom=b.time;
    for(let i=0;i<112;i++){
      const side=i<56?0:1;
      const t=((age+side*0.83)%1.65)/1.65;
      const a=(i%56)*Math.PI/28;
      const r=(1-(1-t)**3)*(2.3+0.97*Math.cos(7*a));
      const size=0.24*(1-t);
      mat.makeRotationZ(a).scale(scale.set(size,size*0.46,0.07))
        .setPosition(b.x+(side?11.2:1.3)+r*Math.cos(a)-3*t,6.6+side*1.4+r*Math.sin(a)-t*t*2.1,-7);
      petals.setMatrixAt(i,mat);
    }
    petals.instanceMatrix.needsUpdate=true;
  };
}
