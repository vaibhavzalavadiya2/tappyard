import { WheelieAudioSystem } from '@/lib/games/wheelie-bloom/audio';
import { addRecentGameId, incrementGamePlayCount } from '@/lib/highScores';
import { trackGameRunStart, trackGameRunEnd } from '@/lib/analytics';
import { STEP } from './bike';
import { BLOOM_SECONDS, LINK_SECONDS, BOOST_SECONDS } from './stunts';
import { Ride } from './ride';
import type { Course } from './courses';
import { guidance } from './guidance';
import { impact, stepImpact, TUMBLE_TIME, type Tumble } from './crash';
import { createView } from './scene';

export type Phase = 'ready' | 'ride' | 'paused' | 'finish' | 'crash';
export type Command = 'gas' | 'brake';
const baseStats = {
  score:0, combo:0, bestCombo:0, blooms:0, petals:0, tanks:1,
  boost:0, canBoost:true, bloom:0, link:0, points:0, move:'',
};
export type Display = typeof baseStats & {
  tone?: string; mask: number; checkpoint: number; retries: number; upcoming: number;
  phase: Phase; speed: number; metres: number; elapsed: number; label: string;
  gas: boolean; brake: boolean; muted: boolean; wheelie: number;
  air: boolean; hint: string; jumps: number; flips: number; perfect: number;
};
export const initial: Display = {
  ...baseStats,mask:0,checkpoint:0,retries:0,upcoming:-1,
  phase:'ready',speed:0,metres:0,elapsed:0,label:'',gas:false,brake:false,muted:false,wheelie:0,
  air:false,hint:'',jumps:0,flips:0,perfect:0,
};
const actions: Record<string,Command> = {KeyD:'gas',ArrowRight:'gas',KeyA:'brake',ArrowLeft:'brake'};

export function runtime(canvas: HTMLCanvasElement, course: Course, update: (display:Display)=>void) {
  const view=createView(canvas,course);
  let run=new Ride(course);
  let bike=run.bike;
  let fall:Tumble|null = null;
  let phase:Phase = 'ready';
  const held=new Map<string,Command>();
  const audio=new WheelieAudioSystem();
  try { audio.setMuted(localStorage.getItem('wb-rush-muted')==='yes'); } catch {}
  let last=performance.now(), lag=0, raf=0, lastHud=0;
  const size = () => {
    view.resize(Math.max(1,canvas.clientWidth),Math.max(1,canvas.clientHeight));
    view.render(run,0,fall);
  };
  const observer=new ResizeObserver(size);
  observer.observe(canvas);
  size();

  function controls(){
    let brake=false,gas=false;
    for(const value of held.values()){
      if(value==='brake')brake=true;
      else gas=true;
    }
    return {gas,brake};
  }
  function sync() {
    const input=controls();
    const air=bike.air>0.055;
    const s=run.stunts;
    const boost=Math.max(0,s.boostUntil-bike.time)/BOOST_SECONDS;
    const bloom=Math.max(0,s.bloomUntil-bike.time);
    const points=bike.time-s.lastAt<0.9 ? s.lastPoints : 0;
    const guide=guidance(run);
    if (bloom>BLOOM_SECONDS-1.1 && !guide.tone && !air && !bike.crash) {
      guide.label='Bloom mode';
      guide.hint='Double points · Free nitro';
    }
    update({phase, ...input, air, ...guide, mask:run.mask, checkpoint:run.saved.x,
      score:s.score, combo:s.combo, bestCombo:s.bestCombo, petals:s.petals, blooms:s.blooms,
      boost,bloom,points,tanks:s.tanks,move:s.lastMove, canBoost:!input.brake && s.canBoost(bike),
      link:Math.max(0,s.linkUntil-bike.time)/LINK_SECONDS,
      retries:run.retries, upcoming:run.upcoming, jumps:bike.jumps, flips:bike.flips, perfect:bike.perfect,
      speed:Math.round(bike.vx*3.6), metres:Math.min(course.finish,Math.floor(bike.x)),
      elapsed:bike.time, wheelie:bike.bestWheelie, muted:audio.isMuted()});
    audio.updateContinuous({ active:phase==='ride',holding:(input.gas||boost>0)&&!input.brake,charge:bike.throttle,speedRatio:bike.vx/26 });
  }
  function requestFrame() {
    if(!raf && (phase==='ride' || (fall && fall.elapsed<TUMBLE_TIME))) {
      raf=requestAnimationFrame(frame);
    }
  }
  function resetView() {
    held.clear();
    bike=run.bike;fall=null;
    lag=0;phase='ready';view.render(run,0,null,true);sync();
  }
  function restart() {
    run=new Ride(course);
    resetView();
  }
  function retry() {
    if (!run.saved.x) { restart(); return; }
    run.retry();
    resetView();
  }
  function choose(high:boolean) {
    if (phase!=='ride' && phase!=='ready') return;
    run.choose(high);
    view.render(run,0);
    sync();
  }
  function pause() {
    if(phase!=='ride' && phase!=='paused')return;
    held.clear();
    phase=phase==='ride'?'paused':'ride';
    last=performance.now();lag=0;sync();
    requestFrame();
  }
  function sound(){
    audio.unlock();audio.setMuted(!audio.isMuted());
    try { localStorage.setItem('wb-rush-muted',audio.isMuted()?'yes':'no'); } catch {}
    sync();
  }
  function start() {
    if(phase==='ready'){
      phase='ride';
      last=performance.now();lag=0;
      requestFrame();
      const main=canvas.parentElement;
      if(main && main.getBoundingClientRect().top<0)main.scrollIntoView({block:'end',behavior:'instant'});
      addRecentGameId('wheelie-bloom');
      incrementGamePlayCount('wheelie-bloom');
      trackGameRunStart('wheelie-bloom',{mode:'rooftop',course:course.theme,checkpoint:run.saved.x});
    }
  }
  function nitro() {
    if((phase!=='ready' && phase!=='ride') || controls().brake || !run.stunts.ignite(bike)) return;
    audio.unlock();
    start();
    audio.playMaxChargePulse();
    sync();
  }
  function press(source:string,action:Command) {
    if(phase!=='ready' && phase!=='ride')return;
    audio.unlock();
    if(action==='gas')start();
    held.set(source,action);sync();
  }
  function release(source:string) {
    if(held.delete(source))sync();
  }
  function keyDown(e:KeyboardEvent){
    if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
    if(e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable=true]'))return;
    if (e.code==='KeyN' || (e.code==='Space' && !(e.target instanceof Element && e.target.closest('button,a')))) {
      if(phase==='ride'||phase==='ready'){ e.preventDefault(); nitro(); }
      return;
    }
    if(e.code==='Escape'||e.code==='KeyP'){pause();return;}
    if(e.code==='KeyR'){
      if(phase==='crash')retry();else restart();
      return;
    }
    if(run.upcoming>=0 && ['KeyW','KeyS','ArrowUp','ArrowDown'].includes(e.code)){
      e.preventDefault();
      choose(e.code==='KeyW'||e.code==='ArrowUp');
      return;
    }
    if(!actions[e.code])return;
    e.preventDefault();
    press(e.code,actions[e.code]);
  }
  function keyUp(e:KeyboardEvent){release(e.code);}
  function blur(){held.clear();if(phase==='ride')pause();else sync();}
  function visibility(){if(document.hidden)blur();}
  window.addEventListener('keydown',keyDown);
  window.addEventListener('keyup',keyUp);
  window.addEventListener('blur',blur);
  document.addEventListener('visibilitychange',visibility);

  function frame(now:number){
    raf=0;
    const elapsed=Math.min(0.1,Math.max(0,(now-last)/1000));
    last=now;
    if(phase==='ride'){
      lag+=elapsed;
      const input=controls();
      const {score,blooms}=run.stunts;
      const checkpoint=run.saved.x;
      const gate=bike.openGate;
      const jumps=bike.jumps;
      const perfect=bike.perfect;
      while(lag>=STEP && !bike.crash && !bike.finished){
        run.step(input);
        lag-=STEP;
      }
      if (checkpoint!==run.saved.x) audio.playChainStarNote(5);
      if (gate!==bike.openGate) audio.playChainStarNote(3);
      if (run.stunts.blooms>blooms) audio.playFeverIgnite();
      else if (run.stunts.score>score) audio.playChainStarNote(run.stunts.combo+1);
      if (jumps!==bike.jumps) {
        if (bike.perfect>perfect) audio.playPerfectBell();
        else audio.playChainStarNote(1);
      }
      if (bike.crash || bike.finished) {
        held.clear();
        if (bike.crash) {
          phase='crash';
          fall=impact(bike);
          audio.playFireworkBurst(0.62,false);
        } else {
          phase='finish';
          audio.playBestCelebration();
        }
        trackGameRunEnd('wheelie-bloom',{mode:'rooftop',course:course.theme,route:run.mask,outcome:phase,metres:Math.floor(bike.x),
          score:run.stunts.score,best_combo:run.stunts.bestCombo,blooms:run.stunts.blooms,
          flips:bike.flips,duration_ms:Math.round(bike.time*1000)});
      }
      view.render(run,elapsed,fall);
      if(now-lastHud>=48 || bike.finished || bike.crash){lastHud=now; sync();}
    } else if (fall && fall.elapsed<TUMBLE_TIME) {
      lag+=elapsed;
      while(lag>=STEP){
        stepImpact(fall,run.route);
        lag-=STEP;
      }
      view.render(run,elapsed,fall);
    }
    requestFrame();
  }
  sync();
  return { press, release, nitro, pause, sound, restart, retry, choose, dispose(){
    cancelAnimationFrame(raf);
    observer.disconnect();
    window.removeEventListener('keydown',keyDown);
    window.removeEventListener('keyup',keyUp);
    window.removeEventListener('blur',blur);
    document.removeEventListener('visibilitychange',visibility);
    audio.dispose();view.dispose();
  }};
}
