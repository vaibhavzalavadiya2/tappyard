import * as T from 'three';
import { Parts } from './parts';
import type { Bike } from './bike';
import type { Obstacle } from './track';

const steel = '#242544';
const yellow = '#ffce37';
const green = '#5dffbd';

function cargo(parts: Parts, item: Extract<Obstacle,{kind:'cargo'}>) {
  const {x,bottom:y,width:w,height:h} = item;
  parts.box([x,y+h/2,0],[w,h,2.22],'#af3927');
  for (const side of [-1,1]) {
    parts.box([x+side*(w/2-0.08),y+h/2,0],[0.15,h,2.32],'#ff7828');
    parts.box([x,y+h/2,1.17],[Math.hypot(w-0.22,h-0.24),0.132,0.07],
      '#ff973e',side*Math.atan2(h-0.24,w-0.22));
    for (let z=-0.86;z<=0.88;z+=0.29)
      parts.box([x+side*w/2,y+h/2,z],[0.052,h-0.24,0.085],'#661e2d');
  }
  for (const dy of [0.085,h-0.085]) {
    parts.box([x,y+dy,0],[w+0.03,0.17,2.38],steel);
    for(let i=-3;i<=3;i++) parts.box([x+i*0.24,y+dy,1.2],[0.125,0.17,0.047],yellow,-0.42);
  }
  for (const dx of [-0.72,0.72]) parts.box([x+dx,y+h,1.1],[0.16,0.05,0.16],'#fff6a9');
}

// Seven-segment speed signs stay sharp at all camera scales.
function digits(p: Parts,x: number,limit: number) {
  const codes = [63,6,91,79,102,109,125,7,127,111];
  const strokes = [[0,1],[1,0.5],[1,-0.5],[0,-1],[-1,-0.5],[-1,0.5],[0,0]];
  String(limit).split('').forEach((digit,i)=>{
    strokes.forEach(([a,b],j)=>{
      if (!(codes[Number(digit)] & (1 << j))) return;
      p.box([x+(i-0.5)*0.61+a*0.21,3.53+b*0.4,-1.33],
        a===0?[0.39,0.086,0.04]:[0.086,0.36,0.04],'#fff6c6');
    });
  });
}

function barrier(parent:T.Group,parts:Parts,x:number,limit:number) {
  parts.box([x,1.85,-1.52],[0.2,3.7,0.21],steel);
  parts.box([x,3.53,-1.51],[1.68,1.38,0.23],yellow);
  parts.box([x,3.53,-1.386],[1.53,1.23,0.055],steel);
  digits(parts,x,limit);
  // Amber approach markings lead to a retractable road blocker.
  for(let i=0;i<7;i++){
    for (const z of [-0.95,0.95]) parts.box([x-2-i*1.75,0.021,z],[0.26,0.026,0.41],yellow);
  }
  const p = new Parts();
  p.box([0,1.14,0],[0.28,2.28,2.59],steel);
  for(let i=0;i<6;i++){
    p.box([0,0.24+i*0.35,0],[0.31,0.16,2.62],'#ff4b31');
    p.box([0,0.23+i*0.35,1.33],[0.3,0.14,0.04],'#ffe57a',-0.32);
  }
  const shutter=p.mesh(parent);
  const lights=new Parts();
  for(const dx of [-0.61,0,0.61])
    lights.ball([x+dx,2.56,-1.46],[0.155,0.155,0.155],'#ffffff');
  const signal=lights.mesh(parent,true);
  return (b:Bike)=>{
    const open=b.openGate===x || b.x>x;
    // A last-second brake still has to clear the front tire visually.
    const progress=open ? Math.min(1,Math.max((b.time-b.openedAt)/0.18,(4+b.x-x)/2.6)) : 0;
    shutter.position.set(x,-2.46*progress,0);
    shutter.visible=progress<1;
    signal.material.color.set(open?green:'#ff3525');
  };
}

export function fixtures(parent:T.Group, obstacles:Obstacle[], parts:Parts) {
  const gates: ReturnType<typeof barrier>[]=[];
  for(const o of obstacles) {
    if(o.kind==='cargo') cargo(parts,o);
    else gates.push(barrier(parent,parts,o.x,o.limit));
  }
  return (b:Bike)=>gates.forEach(update=>update(b));
}

export function checkpoint(parts:Parts,x:number) {
  parts.box([x,1.77,-1.42],[0.09,3.54,0.09],steel);
  parts.box([x+0.56,2.83,-1.42],[1.21,1.22,0.1],'#116665');
  parts.box([x+0.35,2.77,-1.33],[0.39,0.125,0.04],green,-0.8);
  parts.box([x+0.73,2.88,-1.33],[0.71,0.125,0.04],green,0.84);
  for(const d of [-0.18,0.18]) parts.box([x+d,0.02,0],[0.11,0.021,2.41],green);
}
