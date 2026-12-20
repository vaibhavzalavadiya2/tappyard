import { GATE_RANGE } from './track';
import type { Ride } from './ride';

export function guidance(ride: Ride) {
  const {bike:b, route, saved} = ride;
  if (b.crash) {
    const reason = {
      'Missed the roof':'Carry more speed up the ramp.',
      'Hit cargo':'Keep accelerating to the arrows to clear the crates.',
      'Gate closed':'Brake in the marked zone until the barrier turns green.',
      'Bad landing':'Release the pedals to level out before landing.',
      'Rider down':'Finish the turn before the roof reaches you.',
    };
    return {label:b.crash, hint:reason[b.crash]};
  }
  if (b.air > 0.055) {
    const angle = (b.angle-b.takeoff)*180/Math.PI;
    const degrees = Math.round(Math.abs(angle));
    const label = degrees<60 ? 'Air '+b.air.toFixed(1)+' s' :
      (angle>0?'Backflip ':'Frontflip ')+degrees+'°';
    const hint = degrees<60 ? 'Release to level out' : degrees<205 ? 'Keep turning' : 'Release to land';
    return {label,hint};
  }
  const gate = route.obstacles.find(o=>o.kind==='gate' && o.x>=b.x && o.x-b.x<=GATE_RANGE);
  if (gate?.kind==='gate') {
    if (b.openGate===gate.x) return {label:'Gate open',hint:'Accelerate through',tone:'clear'};
    return {label:'Brake · '+gate.limit+' km/h',hint:'Slow down to open the gate · '+Math.ceil(gate.x-b.x)+' m',tone:'danger'};
  }
  if (saved.x && b.time-saved.time<0.85) return {label:'Checkpoint',hint:saved.x+' m'};
  if (b.time-b.landedAt<0.83) {
    return {label:b.result,hint:b.result==='Landed'?'Level out sooner to keep your combo':''};
  }

  const lip = route.launches.find(s=>s.end+0.65>=b.x);
  if (lip && lip.end-b.x<18) {
    const crates = route.obstacles.some(o=>o.kind==='cargo' && o.x>lip.end && o.x-lip.end<20);
    return {label:crates?'Clear the cargo':b.jumps?'Gap ahead':'Ramp ahead',
      hint:crates?'Hold gas to the arrows, then release':'Build speed • Release at takeoff'};
  }
  const fork=ride.course.forks[ride.upcoming];
  if (fork && fork.start-b.x<38) {
    const high=(ride.mask & (1<<ride.upcoming))!==0;
    return {label:high?'Skyway':'Low road',hint:high?'Long jump • Keep your speed':'Shorter jump • Watch for gates'};
  }
  const label = b.wheelie>0.05?'Wheelie':b.stoppie>0.05?'Stoppie':
    b.surface==='paint'?'Slick paint':b.surface==='steel'?'Steel deck':'';
  return {label,hint:''};
}
