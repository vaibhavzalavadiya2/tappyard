import { GRAVITY, STEP, clamp, type Bike } from './bike';
import { height, sample, type Track } from './track';

export const TUMBLE_TIME = 1.55;
type Particle = { x: number; y: number; lastX: number; lastY: number; radius: number };
type Bone = [Particle, Particle, number];

// The ride ends at the impact. Keep its stats frozen while a separate
// position-based simulation carries the rider and bike across the roof.
export function impact(b: Bike) {
  const c = Math.cos(b.angle), s = Math.sin(b.angle);
  function point(x: number, y: number, radius: number): Particle {
    const dx = c*x - s*y, dy = s*x + c*y;
    const px = b.x+dx, py = b.y+dy;
    const spin = clamp(b.omega,-4,4)-3;
    return {x:px, y:py, radius, lastX:px-STEP*(b.vx*0.7-dy*spin),
      lastY:py-STEP*(3.7+dx*spin)};
  }
  const hip = point(-0.218,0.151,0.14);
  const shoulder = point(-0.025,0.54,0.15);
  const head = point(0.09,0.77,0.23);
  const particles = [hip, shoulder, head];
  const bones: Bone[] = [[hip,shoulder,0.434],[shoulder,head,0.255],[hip,head,0.67]];
  const limbs = [-1,1].map(side=>{
    const knee = point(0.12, -0.1+side*0.065, 0.095);
    const foot = point(-0.11+side*0.07,-0.39,0.09);
    const elbow = point(0.18+side*0.05,0.29,0.08);
    const hand = point(0.5,0.326+side*0.065,0.08);
    particles.push(knee,foot,elbow,hand);
    bones.push([hip,knee,0.395],[knee,foot,0.395],[shoulder,elbow,0.357],[elbow,hand,0.357]);
    return { knee, foot, elbow, hand };
  });
  return {hip,shoulder,head,limbs,bones,particles,elapsed:0,
    frame:{...b, rear:{...b.rear,compression:0},front:{...b.front,compression:0},
      vx:b.vx*0.46, vy:1.7, omega:b.omega>0 ? 5 : -5}};
}

export type Tumble = ReturnType<typeof impact>;

export function stepImpact(fall:Tumble, track:Track) {
  if (fall.elapsed >= TUMBLE_TIME) return;
  fall.elapsed += STEP;
  for (const p of fall.particles) {
    const vx = (p.x-p.lastX)*0.997, vy = (p.y-p.lastY)*0.997;
    p.lastX=p.x; p.lastY=p.y;
    p.x+=vx; p.y+=vy-GRAVITY*STEP*STEP;
  }
  for (let i=0;i<6;i++) {
    for (const [a,b,length] of fall.bones) {
      const dx=b.x-a.x, dy=b.y-a.y;
      const scale=0.5*(1-length/Math.max(0.001,Math.hypot(dx,dy)));
      a.x+=dx*scale; a.y+=dy*scale;
      b.x-=dx*scale; b.y-=dy*scale;
    }
    for (const p of fall.particles) {
      const s=sample(track,p.x);
      if (!s) continue;
      const floor=height(s,p.x)+p.radius;
      if (p.y<floor && p.lastY>floor-0.45) {
        p.y=floor;
        p.lastX+=(p.x-p.lastX)*0.12;
        p.lastY=floor+(floor-p.lastY)*0.12;
      }
    }
  }
  const bike=fall.frame;
  bike.vy-=STEP*GRAVITY;
  bike.x+=bike.vx*STEP; bike.y+=bike.vy*STEP; bike.angle+=bike.omega*STEP;
  bike.rear.spin-=bike.vx*STEP*3;
  bike.front.spin-=bike.vx*STEP*3;
  const roof=sample(track,bike.x);
  if (!roof) return;
  const support=Math.max(0.35,0.36+0.5*Math.cos(bike.angle)+0.82*Math.abs(Math.sin(bike.angle)));
  const floor=height(roof,bike.x)+support;
  if (bike.y<floor && bike.y>floor-0.85) {
    bike.y=floor;
    bike.vy=Math.abs(bike.vy)*0.18;
    bike.vx*=0.93;
    bike.omega*=0.91;
  }
}
