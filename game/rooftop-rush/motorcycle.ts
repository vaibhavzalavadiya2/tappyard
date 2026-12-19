import * as T from 'three';
import type { Tumble } from './crash';
import { Parts, type Point } from './parts';
import { HALF_BASE, RADIUS, type Bike, type Wheel } from './bike';

const ink = '#19162b', carbon = '#29283c', silver = '#acb1c1', gold = '#ffaf25';
const red = '#fc3626', orange = '#ff6921', cream = '#fff5cc';
const TAU = Math.PI * 2;
function makeWheel(parent: T.Object3D) {
  const rim = new Parts();
  rim.add(new T.TorusGeometry(RADIUS - 0.083, 0.079, 10, 36), ink, [0,0,0]);
  for (let i = 0; i < 30; i++) {
    const t = i * TAU / 30;
    rim.box([0.342*Math.cos(t), 0.342*Math.sin(t), 0], [0.036,0.045,0.143], carbon, t);
  }
  rim.add(new T.TorusGeometry(0.216,0.023,8,32),gold,[0,0,0.03]);
  for (let i = 0; i < 10; i++) {
    const t = i * TAU / 10;
    rim.tube([0,0,0.04],[0.213*Math.cos(t),0.213*Math.sin(t),0.023],0.012,silver);
  }
  rim.tube([0,0,0.055],[0,0,0.073],0.128,'#736879',0.128,24);
  for (let i = 0; i < 8; i++) {
    const t = i * TAU / 8;
    rim.ball([0.096*Math.cos(t),0.096*Math.sin(t),0.074],[0.015,0.015,0.003],ink);
  }
  rim.tube([0,0,-0.1],[0,0,0.145],0.048,gold);
  return rim.mesh(parent);
}

function chassis(parent: T.Group) {
  const frame = new Parts();
  for (const z of [-0.11,0.11]) {
    frame.tube([-0.54,-0.06,z],[0.42,0.15,z],0.033,red);
    frame.tube([-0.32,-0.07,z],[-0.1,-0.47,z],0.039,orange);
    frame.tube([-0.1,-0.47,z],[0.36,-0.42,z],0.035,red);
    frame.tube([0.36,-0.42,z],[0.51,0.18,z],0.04,red);
  }
  // Engine block, cooling fins, clutch, exhaust and a gold coil-over spring.
  frame.box([0.13,-0.245,0],[0.48,0.4,0.26],ink);
  for (let i = 0; i < 5; i++) frame.box([0.18+i*0.017,-0.21+i*0.044,0],[0.27,0.017,0.32],silver,-0.15);
  frame.tube([0.07,-0.33,0.06],[0.07,-0.33,0.166],0.152,carbon);
  frame.tube([0.07,-0.33,0.17],[0.07,-0.33,0.19],0.096,'#676178');
  frame.tube([0.34,-0.17,0.13],[0.44,-0.43,0.16],0.032,'#ce8051');
  frame.tube([0.44,-0.43,0.16],[0.13,-0.54,0.17],0.032,'#ce8051');
  frame.tube([0.13,-0.54,0.17],[-0.56,-0.19,0.18],0.033,silver);
  frame.tube([-0.51,-0.21,0.18],[-0.97,0.005,0.18],0.077,'#564e63',0.064);
  frame.tube([-0.93,-0.014,0.18],[-0.994,0.023,0.18],0.068,silver);
  for (let i=0;i<8;i++) frame.box([-0.42+i*0.019,-0.34+i*0.037,0],[0.13,0.019,0.125],gold,-0.32);
  // Sculpted tank and tapered scrambler tail.
  frame.ball([0.22,0.055,0],[0.34,0.181,0.184],red,0.16);
  frame.box([0.26,0.092,0.168],[0.375,0.047,0.022],cream,0.21);
  frame.box([0.31,0.018,0.167],[0.238,0.04,0.018],gold,0.21);
  frame.box([-0.4,0.056,0],[0.88,0.101,0.248],carbon,-0.065);
  frame.box([-0.66,0.035,0],[0.61,0.084,0.248],red,-0.14);
  frame.box([-0.49,-0.038,0.105],[0.26,0.134,0.082],cream,-0.1);
  frame.box([-0.48,-0.038,0.153],[0.027,0.105,0.008],ink,-0.2);
  frame.box([-0.42,-0.038,0.153],[0.027,0.105,0.008],ink,-0.2);
  frame.box([-0.972,0.095,0],[0.05,0.052,0.218],'#ff174f');
  frame.tube([0.47,0.1,0],[0.5,0.326,0],0.033,silver);
  frame.tube([0.5,0.326,-0.29],[0.5,0.326,0.29],0.028,ink);
  frame.box([0.629,0.15,0],[0.17,0.228,0.244],red,0.25);
  frame.tube([0.688,0.163,0],[0.748,0.178,0],0.094,cream);
  frame.mesh(parent);
}

function helmet(parent: T.Group) {
  const p = new Parts();
  p.ball([0,0,0],[0.231,0.237,0.221],gold);
  p.ball([-0.026,0.06,0],[0.209,0.19,0.083],cream,-0.08);
  p.ball([0.123,0.016,0],[0.157,0.112,0.216],'#17122d',-0.13);
  p.ball([0.163,0.055,0.149],[0.097,0.031,0.045],'#509fb8',-0.21);
  p.box([0.154,0.127,0],[0.304,0.036,0.31],orange,-0.116);
  p.box([0.135,-0.117,0],[0.196,0.104,0.3],gold,0.18);
  p.tube([-0.04,0,0.2],[-0.04,0,0.232],0.048,ink);
  p.tube([-0.04,0,0.232],[-0.04,0,0.235],0.018,cream);
  return p.mesh(parent);
}

// Cylinders have unit length in their local Y direction.
function link(parent: T.Group, radius: number, color: string, end = radius) {
  const p = new Parts();
  p.tube([0,-0.5,0],[0,0.5,0],radius,color,end);
  const part = p.mesh(parent);
  const axis = new T.Vector3(0,1,0);
  return (a: Point, b: Point) => {
    const start = new T.Vector3(...a), delta = new T.Vector3(...b).sub(start);
    part.position.copy(start).addScaledVector(delta,0.5);
    part.scale.y = delta.length();
    part.quaternion.setFromUnitVectors(axis, delta.normalize());
  };
}

function joint(a: Point, b: Point, length: number, bend: number): Point {
  const dx = b[0]-a[0], dy = b[1]-a[1], d = Math.max(0.001,Math.hypot(dx,dy));
  const offset = bend * Math.sqrt(Math.max(0,length*length - d*d/4)) / d;
  return [(a[0]+b[0])/2 - dy*offset,(a[1]+b[1])/2 + dx*offset,(a[2]+b[2])/2];
}

export function motorcycle(scene: T.Scene) {
  const frame = new T.Group();
  scene.add(frame);
  chassis(frame);
  const wheels = [makeWheel(scene), makeWheel(scene)];
  const suspension = [-1,1].map(side => ({
    upper: link(frame,0.043,gold), lower: link(frame,0.034,silver),
    arm: link(frame,0.039,'#676578',0.062), side,
  }));
  const fender = new Parts();
  fender.box([0,0,0],[0.55,0.052,0.24],red,-0.06);
  const guard = fender.mesh(frame);
  const rider = new T.Group();
  scene.add(rider);
  const body = new Parts();
  body.ball([0,0.231,0],[0.157,0.314,0.189],red);
  body.box([0,0.155,0],[0.287,0.072,0.35],ink);
  body.box([0,0.219,0],[0.283,0.032,0.366],cream);
  const jacket = body.mesh(rider);
  const head = helmet(rider);
  const limbs = [-1,1].map(side => {
    const foot = new Parts();
    foot.box([0.035,0,0],[0.255,0.114,0.124],ink);
    foot.box([0.035,-0.05,0],[0.255,0.027,0.124],gold);
    const boot = foot.mesh(rider);
    boot.position.set(-0.107,-0.39,0.235*side);
    const pad = new Parts();
    pad.ball([0,0,0],[0.091,0.098,0.08],carbon);
    const hand = new Parts();
    hand.ball([0,0,0],[0.084,0.068,0.065],ink);
    return { side, boot, thigh:link(rider,0.121,ink,0.092), shin:link(rider,0.088,carbon,0.072),
      knee:pad.mesh(rider), upper:link(rider,0.089,red,0.081), sleeve:link(rider,0.077,cream,0.055),
      glove:hand.mesh(rider) };
  });
  const scarf = Array.from({length: 7},()=>link(rider,0.041,'#ff5330',0.035));
  const seated: Point = [-0.218,0.151,0];

  function axle(w: Wheel, i: number) {
    const offset = i ? HALF_BASE : -HALF_BASE;
    const c = Math.cos(frame.rotation.z), s = Math.sin(frame.rotation.z);
    const localY = -0.5 + w.compression;
    const point = new T.Vector3(offset*c + 0.5*s, offset*s - 0.5*c + w.compression, 0);
    wheels[i].position.copy(frame.position).add(point);
    wheels[i].rotation.z = w.spin;
    return localY;
  }

  return (bike: Bike, fall: Tumble | null) => {
    frame.position.set(bike.x,bike.y,0);
    frame.rotation.z = bike.angle;
    const rear = axle(bike.rear,0), front = axle(bike.front,1);
    guard.position.set(0.815,front+0.401,0);
    for (const p of suspension) {
      const z = 0.118*p.side;
      p.upper([0.49,0.23,z],[0.675,-0.149,z]);
      p.lower([0.65,-0.095,z],[HALF_BASE,front,z]);
      p.arm([-HALF_BASE,rear,z],[-0.111,-0.321,z]);
    }
    // Normal riding uses the frame as the reference. On impact the same
    // meshes follow the ragdoll's world-space joints instead.
    if (fall) {
      rider.position.set(0,0,0.35);
      rider.rotation.z = 0;
    } else {
      rider.position.copy(frame.position);
      rider.rotation.z = bike.angle;
    }
    const at = (node: { x:number; y:number }, z=0):Point => [node.x,node.y,z];
    const hip = fall ? at(fall.hip) : seated;
    const lean = fall ? Math.atan2(fall.shoulder.x-hip[0],fall.shoulder.y-hip[1]) :
      0.43 + bike.braking*0.22 + bike.front.compression*1.1 - bike.throttle*0.15;
    const shoulder: Point = fall ? at(fall.shoulder) :
      [hip[0]+0.434*Math.sin(lean),hip[1]+0.434*Math.cos(lean),0];
    jacket.position.set(...hip);
    jacket.rotation.z = -lean;
    if (fall) head.position.set(...at(fall.head));
    else head.position.set(shoulder[0]+0.111,shoulder[1]+0.228,0);
    head.rotation.z = fall ? -lean : 0.1 - lean*0.32 - Math.sin(bike.angle)*0.34;
    for (const [i,arm] of limbs.entries()) {
      const z = arm.side*0.212;
      const loose = fall?.limbs[i];
      const seat: Point = [hip[0],hip[1],z*0.63];
      const foot: Point = loose ? at(loose.foot,z) : [-0.109,-0.39,z];
      const knee = loose ? at(loose.knee,z) : joint(seat,foot,0.395,1);
      arm.boot.position.set(...foot);
      arm.boot.rotation.z = loose ? -lean : 0;
      arm.thigh(seat,knee); arm.shin(knee,foot);
      arm.knee.position.set(...knee);
      const start: Point = [shoulder[0],shoulder[1],z*0.76];
      const hand: Point = loose ? at(loose.hand,z) : [0.5,0.326,z];
      const elbow = loose ? at(loose.elbow,z) : joint(start,hand,0.357,-1);
      arm.upper(start,elbow); arm.sleeve(elbow,hand); arm.glove.position.set(...hand);
    }
    let a: Point = [shoulder[0],shoulder[1]+0.08,0];
    scarf.forEach((segment,i) => {
      const wave = Math.sin((bike.time+(fall?.elapsed??0))*16-i)*0.029;
      const b: Point = [a[0]-0.096,a[1]+wave-0.038+Math.min(0.055,bike.vx*0.005),0.035];
      segment(a,b);
      a=b;
    });
  };
}
