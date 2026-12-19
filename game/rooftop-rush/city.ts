import * as T from 'three';
import type { Theme } from './courses';
import { Parts } from './parts';
import { createSeededRng } from '@/lib/games/wheelie-bloom/rng';

// The sky is drawn behind all geometry in screen space. The buildings, cranes,
// roof furniture and mountains have real depth and move with the camera.
export function buildCity(scene: T.Scene, length: number, theme:Theme) {
  const night=theme==='neon', harbor=theme==='harbor';
  const aspect = { value: 1 };
  const bloom = { value: 0 };
  const sky = new T.Mesh(new T.PlaneGeometry(2,2), new T.ShaderMaterial({
    depthWrite:false, depthTest:false, uniforms:{ aspect, bloom, zone:{value:night?2:harbor?1:0} },
    vertexShader:`varying vec2 v;
      void main(){ v=uv; gl_Position=vec4(position.xy,1.,1.); }`,
    fragmentShader:`varying vec2 v; uniform float aspect; uniform float zone; uniform float bloom;
      void main(){
        vec3 indigo = vec3(.125,.099,.29);
        vec3 plum = vec3(.57,.24,.47);
        vec3 color = mix(vec3(1.,.50,.34),plum,smoothstep(.39,.74,v.y));
        color = mix(color,indigo,smoothstep(.59,1.,v.y));
        color = mix(vec3(1.,.78,.43),color,smoothstep(.23,.56,v.y));
        vec2 p=(v-vec2(.73,.60))*vec2(aspect,1.);
        float d=length(p)/min(1.,aspect*1.5);
        color += vec3(.52,.29,.08)*exp(-d*5.3);
        float stripe = step(.19,fract(v.y*88.))+step(.565,v.y);
        color = mix(color,vec3(1.,.96,.68), (1.-smoothstep(.124,.126,d))*min(1.,stripe));
        if(zone>1.5){
          color=mix(vec3(1.,.23,.62),vec3(.23,.11,.53),smoothstep(.3,.64,v.y));
          color=mix(color,vec3(.026,.034,.155),smoothstep(.5,.97,v.y));
          vec2 pixel=v*vec2(aspect,1.)*135.;
          float star=step(.987,fract(sin(dot(floor(pixel),vec2(19.19,53.71)))*4312.57));
          color+=vec3(.65,.77,1.)*star*(1.-smoothstep(.01,.18,length(fract(pixel)-.5)));
          color+=vec3(.15,.51,.94)*exp(-d*10.);
          color=mix(color,vec3(.68,1.,1.),1.-smoothstep(.082,.084,d));
        } else if(zone>.5){
          color=mix(vec3(1.,.77,.52),vec3(.23,.65,.83),smoothstep(.38,.74,v.y));
          color=mix(color,vec3(.038,.16,.37),smoothstep(.61,1.,v.y));
          color+=vec3(.5,.22,.11)*exp(-d*7.);
          color=mix(color,vec3(1.,1.,.84),1.-smoothstep(.104,.106,d));
        }
        if(bloom>0.){
          float wave=v.y+.06*sin(v.x*8.);
          vec3 glow=mix(vec3(1.,.25,.53),vec3(.33,.1,.59),smoothstep(.36,.83,wave));
          glow+=vec3(.06,.46,.65)*exp(-abs(wave-.63)*15.);
          color=mix(color,glow,bloom*.86*smoothstep(.1,.19,d));
        }
        color -= .045*length(v-.5);
        gl_FragColor = vec4(color,1.);
      }`,
  }));
  sky.frustumCulled=false;
  sky.renderOrder=-100;
  scene.add(sky);
  const rng = createSeededRng(817);
  const skyline = new T.Group();
  scene.add(skyline);
  const box = new T.BoxGeometry();
  const towers: {x:number; y:number; z:number; w:number; h:number; d:number; color:string}[] = [];
  const block = (x:number,y:number,z:number,w:number,h:number,d:number,color:string) =>
    towers.push({x,y,z,w,h,d,color});
  const hills = new Parts();
  for(let i=-7;i<=14;i++){
    const h=13+rng()*13;
    hills.add(new T.ConeGeometry(15+rng()*18,h,7), night?'#49247c':harbor?'#777097':'#744066',[i*16,-h*0.5 - 3 -rng()*7,-86]);
  }
  hills.mesh(skyline,true);
  for(let tier=0;tier<3;tier++){
    const z=[-62,-34,-16][tier];
    const palette=night?[['#582680','#622782','#633397'],['#342066','#32205a','#301754'],['#100e34','#19103a','#1e1249']][tier]:
      harbor?[['#8588ad','#9e8faa','#9c94ad'],['#4b688c','#467594','#476084'],['#254369','#204461','#163158']][tier]:[['#9e4d6c','#be5c70','#964969'],['#643663','#793861','#874166'],['#312453','#392657','#492659']][tier];
    const span=length*0.42+95;
    for(let x=-95;x<span;){
      const w=1.35+rng()*4;
      const h = (tier===0 ? 12 : tier===1 ? 8 : 5)*rng();
      const top=h-[12,8.5,6.5][tier] + (rng()>.87 ? 2.6 : 0);
      const zz=z-rng()*5;
      const tint=palette[Math.floor(rng()*3)];
      block(x,top-17,zz,w,34,2,tint);
      block(x,top+0.21,zz,w*0.65,0.48,1.6,tint);
      if(rng()>.54){
        block(x,top+1.06,zz,0.067,2.2,0.07,tint);
        block(x,top+2.19,zz,0.13,0.125,0.13,'#ffb35b');
      }
      if(tier>0){
        const wide=rng()>0.65;
        for(let i=0;i<14;i++){
          if(rng()<0.36) continue;
          const lit=rng()<0.46;
          const dx=(rng()-.5)*(w-0.6);
          block(x+dx,top-0.3-i*0.47,zz+1.02,wide?0.47:0.17,0.18,0.06,night?(lit?'#57defe':'#9b47d0'):harbor?(lit?'#ffca90':'#537699'):lit?'#ffba68':'#aa5878');
        }
        if(rng()>.64)block(x-w*0.38,top-2.14,zz+1.036,0.07,4.25,0.05,'#f47577');
      }
      x+=w+0.11+rng()*1.3;
    }
  }
  const buildings=new T.InstancedMesh(box,new T.MeshBasicMaterial(),towers.length);
  const matrix=new T.Matrix4();
  towers.forEach(({x,y,z,w,h,d,color},i)=>{
    buildings.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z));
    buildings.setColorAt(i,new T.Color(color));
  });
  skyline.add(buildings);
  const metal=new Parts();
  for(let x=-9;x<length*0.42+30;x+=39){
    const ink=harbor?'#304460':'#552451', z=-24;
    if (night) {
      // Lit broadcast towers and twin rings above the roofline.
      metal.box([x,-5,z],[1.12,17,1.12],'#19103e');
      metal.box([x,4.24,z],[0.14,3.5,0.14],'#33204a');
      metal.ball([x,6,z],[0.14,0.14,0.14],'#ffbaff');
      for(const dy of [0,0.36]){
        metal.add(new T.TorusGeometry(1.74,0.074,6,32).rotateX(1.31),dy?'#ff59d1':'#53efff',[x,2.85+dy,z]);
      }
      metal.box([x+0.38,-1.5,z+0.58],[0.068,8,0.11],'#ff59d1');
      continue;
    }
    if(harbor){
      metal.box([x+5,-6,z],[0.39,14,0.49],ink);
      metal.box([x+6,-2.86,z],[2.38,0.95,1.1],'#bb603a');
      for (let i=0;i<5;i++) metal.box([x+5.14+i*0.43,-2.86,z+0.56],[0.1,0.78,0.06],'#793b42');
      metal.tube([x+5.02,-1.8,z],[x+6,-1,z],0.033,ink);
      metal.tube([x+6.98,-1.8,z],[x+6,-1,z],0.033,ink);
    }
    metal.box([x,-6,z],[0.46,16,0.5],ink);
    metal.box([x+2.6,1,z],[13.3,0.29,0.56],ink);
    metal.box([x-3,0.68,z],[1.42,0.6,0.67],ink);
    metal.tube([x,2,z],[x+8.88,1,z],0.043,ink);
    metal.tube([x,2,z],[x-3.8,1,z],0.043,ink);
    metal.tube([x+6,1,z],[x+6,-2.3,z],0.035,ink);
    metal.box([x+6,-2.42,z],[0.32,0.46,0.35],gold);
    metal.ball([x,2.09,z],[0.14,0.14,0.14],'#ff6948');
  }
  metal.mesh(skyline,true);
  return (x:number, ratio:number, intensity:number)=>{
    bloom.value=intensity;
    aspect.value=ratio;
    skyline.position.x=x*0.63;
  };
}
const gold='#ffc663';
