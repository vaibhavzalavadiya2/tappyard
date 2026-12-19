import * as T from 'three';
import { motorcycle } from './motorcycle';
import { clearScene } from './parts';
import { buildCity } from './city';
import type { Ride } from './ride';
import type { Course } from './courses';
import { buildDeck } from './deck';
import { stuntEffects } from './effects';
import { BLOOM_SECONDS } from './stunts';
import { sample, height } from './track';
import type { Tumble } from './crash';

export function createView(canvas: HTMLCanvasElement, course: Course) {
  const renderer = new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.outputColorSpace = T.SRGBColorSpace;
  const scene=new T.Scene();
  const cam=new T.PerspectiveCamera(35,1,0.12,180);
  const sun=new T.DirectionalLight('#fff1ce',2.12);
  sun.position.set(4,7,4);
  const rim=new T.DirectionalLight('#ff8241',3);
  rim.position.set(-3,3,-5);
  scene.add(new T.HemisphereLight('#ffe7ec','#ac86ff',1.63),sun,rim);
  const city=buildCity(scene,course.finish,course.theme);
  const deck=buildDeck(scene,course);
  const pose=motorcycle(scene);
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const effects=stuntEffects(scene,reduced);
  const sparks=new T.InstancedMesh(new T.BoxGeometry(0.12,0.032,0.031),
    new T.MeshBasicMaterial({color:'#ffe495'}),24);
  sparks.frustumCulled=false;
  scene.add(sparks);
  const transform=new T.Matrix4(), scratch=new T.Vector3();
  let lastImpact=-1, sparkX=0, sparkY=0;
  const shadows=[-1,1].map(()=>{
    const mesh=new T.Mesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({
      color:0x130d24,transparent:true,opacity:0.62,depthWrite:false,
    }));
    mesh.rotation.x=-Math.PI/2;
    scene.add(mesh);
    return mesh;
  });
  let zoom=0, floor=0;
  return {
    resize(width:number,height:number) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,1.6,1500/Math.max(width,height)));
      renderer.setSize(width,height,false);
      cam.aspect=width/height;
      cam.updateProjectionMatrix();
    },
    render(run:Ride,dt:number,fall:Tumble|null=null,reset=false) {
      const b=run.bike, track=run.route;
      deck(run);
      if(reset || b.time===0){zoom=0;floor=0;lastImpact=-1;}
      const ease=1-Math.exp(-dt*4.5);
      zoom+=(Math.min(1,b.vx/19)-zoom)*ease;
      floor+=(Math.max(-1,b.y-0.836)*0.46-floor)*ease;
      const portrait=cam.aspect<0.92;
      const h=Math.max(5.9+zoom*5.2+floor*1.35,(5.65+zoom*7.8)/cam.aspect,cam.aspect<1?8.65:0);
      const d=h/(2*Math.tan(cam.fov*Math.PI/360));
      const cx=b.x+(fall?(fall.hip.x-b.x)*0.68:0)+h*Math.min(cam.aspect,2.1)*(portrait?0.105+zoom*0.09:0.145+zoom*0.065);
      const cy=floor+h*0.213;
      cam.position.set(cx+0.015*d,cy+0.103*d,d);
      cam.lookAt(cx,cy,0);
      const remaining=run.stunts.bloomUntil-b.time;
      const intensity=Math.max(0,Math.min(1,remaining*2,(BLOOM_SECONDS-remaining)*3));
      city(cx,cam.aspect,intensity);
      effects(run,reset);
      pose(fall?.frame ?? b,fall);
      const age=fall ? fall.elapsed : b.time-b.landedAt;
      sparks.visible=age<0.42 && b.crash!=='Missed the roof';
      if(sparks.visible){
        const impact=fall?b.time:b.landedAt;
        if(impact!==lastImpact){
          lastImpact=impact;
          sparkX=b.x;
          sparkY=Math.max(0,b.y-0.7);
        }
        for(let i=0;i<sparks.count;i++){
          const x=sparkX+(i%2?1:-1)*(0.76+age*(i%7+1));
          const y=sparkY+age*(3+i%5-11*age);
          transform.makeRotationZ(i+age*9).scale(scratch.setScalar(1-age/0.42));
          sparks.setMatrixAt(i,transform.setPosition(x,y,0.18+(i%3)*0.1));
        }
        sparks.instanceMatrix.needsUpdate=true;
      }
      shadows.forEach((shadow,i)=>{
        const w=i?b.front:b.rear, s=sample(track,w.x);
        shadow.visible=!!s&&!fall;
        if(!s)return;
        const y=height(s,w.x);
        shadow.position.set(w.x,y+0.021,0);
        shadow.rotation.set(-Math.PI/2,0,Math.atan(s.grade),'ZXY');
        shadow.scale.set(0.52,0.215,1);
        shadow.material.opacity=Math.max(0,0.75-0.5*(w.y-0.36-y));
      });
      renderer.render(scene,cam);
    },
    dispose(){ clearScene(scene);renderer.dispose(); },
  };
}
