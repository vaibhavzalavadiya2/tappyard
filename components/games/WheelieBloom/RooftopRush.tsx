'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, ChevronsRight, Flag, Flower2, Pause, Play, RotateCcw, Volume2, VolumeX, Zap } from 'lucide-react';
import { runtime, initial, type Command } from '@/game/rooftop-rush/runtime';
import { courses } from '@/game/rooftop-rush/courses';
import { LOCK_DISTANCE } from '@/game/rooftop-rush/ride';
import { BLOOM_TARGET } from '@/game/rooftop-rush/stunts';
import './RooftopRush.css';

export default function RooftopRush({fontClassName,onSwitch}:{fontClassName:string;onSwitch:()=>void}) {
  const [index,setIndex]=useState(0);
  const course=courses[index];
  const canvas=useRef<HTMLCanvasElement>(null);
  const game=useRef<ReturnType<typeof runtime> | null>(null);
  const [hud,setHud]=useState(initial);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const target=canvas.current;
    if(!target)return;
    function fail(){game.current?.dispose();game.current=null;setFailed(true);}
    target.addEventListener('webglcontextlost',fail);
    try {game.current=runtime(target,course,setHud);}
    catch(error){console.error('Rooftop Rush could not start',error);fail();}
    return ()=>{
      target.removeEventListener('webglcontextlost',fail);
      game.current?.dispose();game.current=null;
    };
  },[course]);
  const route=course.routes[hud.mask] ?? course.routes[0];
  const next=courses[index+1];
  const fork=course.forks[hud.upcoming];
  const high=fork && (hud.mask & (1<<hud.upcoming))!==0;
  const select=(n:number)=>{
    setHud(initial);
    setIndex((n+courses.length)%courses.length);
  };
  const ready=hud.phase==='ready';
  const ride=hud.phase==='ride';
  const paused=hud.phase==='paused';
  const crashed=hud.phase==='crash';
  const blooming=hud.bloom>0;
  const summary=<p className="rr-result">{hud.score} pts · Best ×{hud.bestCombo} · {hud.blooms} {hud.blooms===1?'Bloom':'Blooms'}</p>;
  const pedal=(key:Command,name:string,shortcut:string)=>(
    <button className={'rr-pedal rr-'+key+(hud.air?' rr-air':'')} aria-label={name} aria-pressed={hud[key]}
      onPointerDown={e=>{
        e.preventDefault();
        if(e.button!==0)return;
        e.currentTarget.setPointerCapture(e.pointerId);
        game.current?.press(String(e.pointerId),key);
      }}
      onLostPointerCapture={e=>game.current?.release(String(e.pointerId))}
      onPointerUp={e=>game.current?.release(String(e.pointerId))}
      onPointerCancel={e=>game.current?.release(String(e.pointerId))}
      onKeyDown={e=>{
        if(!['Space','Enter'].includes(e.code))return;
        e.preventDefault();
        if(!e.repeat)game.current?.press(e.code,key);
      }}
      onBlur={()=>{game.current?.release('Space');game.current?.release('Enter');}}
      onKeyUp={e=>game.current?.release(e.code)}
      onContextMenu={e=>e.preventDefault()}>
      <span>{hud.air?(key==='gas'?'Backflip':'Frontflip'):name}</span><kbd>{shortcut}</kbd>
    </button>
  );
  return <main className={'wb-stage rr-stage wb-display '+fontClassName} aria-label="Wheelie Bloom — Rooftop Rush">
    <canvas ref={canvas} aria-label="3D rooftop motorcycle course" />
    {!failed && <>
      <div className="rr-top">
        <div className="rr-speed"><b>{hud.speed}</b> km/h</div>
        <div className="rr-distance">
          <div><span>{hud.metres} m</span><span><Flag size={13}/> {course.finish} m</span></div>
          <div className="rr-line">
            <div style={{width:hud.metres/course.finish*100+'%'}} />
            {route.launches.map((ramp,i)=><i key={ramp.end} className={i<hud.jumps?'rr-clear':''}
              style={{left:ramp.end/course.finish*100+'%'}} />)}
          </div>
        </div>
        <div className="rr-actions">
          <button aria-label={hud.muted?'Enable sound':'Mute sound'} onClick={()=>game.current?.sound()}>
            {hud.muted?<VolumeX/>:<Volume2/>}</button>
          <button aria-label="Restart ride" title="Restart (R)" onClick={()=>game.current?.restart()}><RotateCcw/></button>
          {ride && <button aria-label="Pause ride" onClick={()=>game.current?.pause()}><Pause/></button>}
        </div>
        {ride && <div className={'rr-stunts'+(blooming?' rr-bloom':'')}>
          <div className="rr-score">
            {hud.score} pts
            {hud.combo>0 && <span>×{hud.combo}<i style={{width:hud.link*100+'%'}}/></span>}
            {hud.points>0 && <small key={hud.score}>+{hud.points} {hud.move}</small>}
          </div>
          <div className="rr-flowers"><Flower2 size={18}/>
            {blooming ? 'Bloom ×2 · '+hud.bloom.toFixed(1)+' s' : <>Bloom
              <span aria-label={hud.petals+' of '+BLOOM_TARGET+' stunts'}>
                {Array.from({length:BLOOM_TARGET},(_,i)=><i key={i} className={hud.petals>i?'rr-lit':''}/>)}
              </span>
            </>}
          </div>
        </div>}
      </div>
      {ready && <>
        <div className="rr-start">
          <div className="rr-kicker"><i/> Wheelie Bloom <i/></div>
          <h1>Rooftop <em>Rush</em></h1>
          <p>Hold gas to ride <ChevronsRight size={22}/></p>
          <small>{hud.checkpoint?'Checkpoint · '+hud.checkpoint+' m':
            course.forks.length?'Brake at gates · Pick your route':'Four jumps · Release to land'}</small>
        </div>
        <div className="rr-course" role="group" aria-label="Choose a course">
          <button aria-label="Previous course" onClick={()=>select(index-1)}><ChevronLeft/></button>
          <div aria-live="polite">
            <span>0{index+1} / 0{courses.length} · {course.difficulty}</span>
            <strong>{course.name}</strong>
            <small>{course.finish} m · {course.forks.length===0?'4 jumps':
              course.forks.length===1?'1 fork':'2 forks'}</small>
          </div>
          <button aria-label="Next course" onClick={()=>select(index+1)}><ChevronRight/></button>
        </div>
      </>}
      {ride && hud.label && <div className={'rr-flash rr-'+(hud.tone??'normal')}>{hud.label}
        {hud.hint && <small>{hud.hint}</small>}
      </div>}
      {(ready||ride) && <div className="rr-dashboard">
        {pedal('brake','Brake','A / ←')}
        {ready ? <button className="rr-switch" onClick={onSwitch}>Play Classic</button> :
          fork ? <div className="rr-fork" role="group" aria-label="Route at next fork">
            <span><span>{hud.elapsed.toFixed(1)} s · </span>Fork in {Math.max(1,fork.start-hud.metres-LOCK_DISTANCE)} m</span>
            <div>
              <button aria-pressed={!high} onClick={()=>game.current?.choose(false)}>
                <ArrowRight/> Low road <kbd>S</kbd>
              </button>
              <button aria-pressed={!!high} onClick={()=>game.current?.choose(true)}>
                <ArrowUpRight/> Skyway <kbd>W</kbd>
              </button>
            </div>
          </div> : <span className="rr-clock">{hud.elapsed.toFixed(1)} s</span>}
        {pedal('gas','Gas','D / →')}
        <button className={'rr-nitro'+(blooming?' rr-free':'')} aria-label="Nitro"
          title="Nitro (N or Space) · Earn more by landing stunts"
          disabled={!hud.canBoost} onClick={()=>game.current?.nitro()}>
          <span><Zap size={17} fill="currentColor"/>{blooming?'Free nitro':'Nitro'} <kbd>N</kbd></span>
          <span className="rr-fuel" aria-label={blooming?'Free':hud.tanks+' of 2 charges'}>
            {hud.boost>0 ? <i><b style={{width:hud.boost*100+'%'}}/></i> :
              [0,1].map(i=><i key={i}><b style={{width:(blooming?1:Math.max(0,Math.min(1,hud.tanks-i)))*100+'%'}}/></i>)}
          </span>
        </button>
      </div>}
    </>}
    {crashed && !failed && <>
      <div className="rr-flash rr-crash" role="status">{hud.label}
        <small>{hud.metres} m · {hud.hint}</small>
        {summary}
      </div>
      <div className="rr-retry">
        <button className="rr-primary" onClick={()=>game.current?.retry()}><RotateCcw/> {hud.checkpoint?'Retry '+hud.checkpoint+' m':'Retry'} <kbd>R</kbd></button>
        <button className="rr-switch" onClick={onSwitch}>Play Classic</button>
      </div>
    </>}
    {(paused || failed || hud.phase==='finish') && <div className="rr-overlay">
      <div className="rr-card">
        <div className="rr-kicker">{course.name}</div>
        <h2>{failed?'3D unavailable':paused?'Paused':'Finish!'}</h2>
        {failed ? <p>Rooftop Rush needs WebGL 2. Classic is available here.</p> : <>
          {summary}
          <p>{hud.metres} m · {hud.elapsed.toFixed(2)} s · Best wheelie {hud.wheelie.toFixed(1)} s<br/>
            {hud.jumps} {hud.jumps===1?'jump':'jumps'} · {hud.perfect} perfect · {hud.flips} {hud.flips===1?'flip':'flips'}</p>
          {course.forks.length>0 && <p>{course.forks.map((f,i)=>f.start<=hud.metres?
            (hud.mask & (1<<i)?'Skyway':'Low road'):'Upcoming fork').join(' · ')}
            {hud.retries>0 && ' · Checkpoint run'}</p>}
          {paused && <>
            <p>Link three stunts within six seconds of each other for double points and free nitro. Tap Nitro or press N on the ground.</p>
            <button className="rr-primary" onClick={()=>game.current?.pause()}><Play/> Resume</button>
          </>}
          {!paused && next && <button className="rr-primary" onClick={()=>select(index+1)}>
            Next · {next.name}<ArrowRight/></button>}
          <button className={paused||next?'':'rr-primary'} onClick={()=>game.current?.restart()}><RotateCcw/> Ride again</button>
        </>}
        <button onClick={onSwitch}>Play Classic</button>
      </div>
    </div>}
  </main>;
}
