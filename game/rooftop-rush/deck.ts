import * as T from 'three';
import { Parts } from './parts';
import { type Path, height } from './track';
import { checkpoint, fixtures } from './fixtures';
import type { Course } from './courses';
import type { Ride } from './ride';

function section(scene:T.Scene, path:Path, high=false) {
  const group=new T.Group();
  scene.add(group);
  const structure = new Parts();
  const update=fixtures(group,path.obstacles??[],structure);
  for (const s of path.segments) {
    const x=(s.start+s.end)*0.5, angle=Math.atan(s.grade), w=(s.end-s.start)*Math.hypot(1,s.grade);
    const y=height(s,x);
    const ramp=s.grade>0.12;
    const top=ramp?'#9f4037':s.surface==='steel'?'#757186':s.surface==='paint'?'#337da0':'#49415a';
    structure.box([x,y-0.085/Math.cos(angle),0],[w+0.01,0.17,2.8],top,angle);
    structure.box([x,y-0.45,0],[w+0.018,0.64,2.76],'#242038',angle);
    structure.box([x,y-0.194,1.41],[w+0.02,0.087,0.043],high?'#27e9ff':'#ff6838',angle);
    structure.box([x,y-0.62,1.39],[w,0.038,0.04],'#54436c',angle);
    for (const z of [-1.21,1.21]) structure.box([x,y+0.009,z],[w,0.016,0.075],high?'#72ffff':'#ffa751',angle);
    if (ramp) {
      for (let i=s.start+0.54;i<s.end-0.36;i+=0.96){
        const h=height(s,i);
        for(const side of [-1,1]){
          structure.tube([i-0.36,h-0.36*s.grade+0.03,side*0.94],[i+0.12,h+0.12*s.grade+0.03,0],0.063,high?'#7cffff':'#ffdd55');
        }
        structure.box([i,h-0.39,1.447],[0.17,0.51,0.045],'#ffbd32',angle-0.44);
      }
    }
    if(s.grade>0.4){
      const h=height(s,s.end);
      structure.box([s.end,h+0.84,-1.33],[0.052,1.7,0.052],'#211c38');
      structure.box([s.end,h+1.46,-1.32],[0.94,0.91,0.06],'#2c1b3e');
      for (const offset of [-0.2,0.12]){
        for (const sign of [-1,1]){
          structure.box([s.end+offset,h+1.46+sign*0.132,-1.265],[0.099,0.394,0.06],high?'#6cffff':'#ffdd42',sign*0.69);
        }
      }
    }
    for(let i=s.start+0.82;i<s.end-0.72;i+=2.12){
      const h=height(s,i);
      structure.box([i,h+0.009,0.72],[0.94,0.016,0.049],'#f9c68c',angle);
      structure.box([i,h-0.421,1.411],[0.084,0.294,0.03],'#51405a',-0.6);
      structure.box([i+0.14,h-0.421,1.411],[0.084,0.294,0.03],'#51405a',-0.6);
      structure.box([i,h-0.052,1.415],[0.47,0.042,0.043],'#ffd990',angle);
      if(!high)structure.box([i,h-5.74,0],[2.14,10,2.4],'#171631');
      if(!high)structure.box([i+0.36,h-1.48,1.21],[0.94,0.45,0.021],'#543153');
    }
    for(let i=s.start+1.5;i<s.end-0.45;i+=5){
      structure.box([i,height(s,i)+0.23,-1.24],[0.07,0.47,0.07],'#453955');
      structure.box([i,height(s,i)+0.46,-1.24],[0.115,0.103,0.115],'#ffbc65');
    }
  }
  structure.mesh(group);
  return {group,update};
}

// Show the other road as a thin guide rail behind the playable route.
// Its obstacles and solid deck are never drawn in the bike's plane.
function guide(scene:T.Scene,path:Path,high:boolean) {
  const rail=new Parts();
  for(const s of path.segments){
    const mid=(s.start+s.end)/2;
    const width=(s.end-s.start)*Math.hypot(1,s.grade);
    const angle=Math.atan(s.grade);
    rail.box([mid,height(s,mid)-0.07,-3.8],[width,0.175,0.12],'#403356',angle);
    for(let x=s.start+0.34;x<s.end;x+=0.95){
      rail.box([x,height(s,x),-3.7],[0.54,0.075,0.06],high?'#4bdbfc':'#f8a453',angle);
    }
  }
  return rail.mesh(scene,true);
}

export function buildDeck(scene: T.Scene, course: Course) {
  const shared=section(scene,course.shared);
  const structure=new Parts();
  const finish=course.finish;
  structure.box([finish,1.96,-1.34],[0.095,3.95,0.093],'#231632');
  for(let i=0;i<7;i++){
    for(let j=0;j<4;j++) structure.box([finish+i*0.24+0.13,3.8-j*0.24,-1.34],
      [0.24,0.24,0.04],(i+j)%2?'#fff2d1':'#151228');
  }
  for(let i=0;i<10;i++){
    for(let j=0;j<4;j++) structure.box([finish+j*0.23,0.022,(i-4.5)*0.24],
      [0.23,0.034,0.24],(i+j)%2?'#fff2d1':'#151228');
  }

  for (const x of course.checkpoints) checkpoint(structure,x);
  const forks=course.forks.map(fork=>{
    const x=fork.start;
    structure.box([x,1.4,-1.56],[0.1,2.8,0.1],'#302242');
    for(const upper of [false,true]){
      const h=upper?3.42:2.47;
      const color=upper?'#55eaff':'#ffbc45';
      structure.box([x,h,-1.57],[1.56,0.88,0.13],'#251f3b');
      structure.box([x-0.09,h,-1.46],[0.91,0.12,0.045],color,upper?0.42:0);
      structure.box([x+0.29,h+(upper?0.14:0)+0.1,-1.44],[0.39,0.12,0.06],color,upper?-0.3:-0.65);
      structure.box([x+0.29,h+(upper?0.14:0)-0.1,-1.44],[0.39,0.12,0.06],color,upper?1.2:0.65);
    }
    return {
      high:section(scene,fork.high,true), low:section(scene,fork.low),
      highRail:guide(scene,fork.high,true), lowRail:guide(scene,fork.low,false),
    };
  });
  structure.mesh(scene);
  return (run:Ride)=>{
    shared.update(run.bike);
    forks.forEach((fork,i)=>{
      const high=!!(run.mask & (1<<i));
      fork.high.group.visible=high;
      fork.low.group.visible=!high;
      fork.highRail.visible=!high;
      fork.lowRail.visible=high;
      (high?fork.high:fork.low).update(run.bike);
    });
  };
}
