'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { ArrowRight, ArrowDownToLine, ArrowUpFromLine, ChevronLeft, ChevronRight, CircleHelp, Pause, Play, RotateCcw, Sun, Trophy, Volume2, VolumeX, Wind, X } from 'lucide-react'
import { addRecentGameId, getGameBestScore, setGameBestScore } from '@/lib/highScores'
import { addWalletDiamonds } from '@/lib/wallet'
import { trackGameRunEnd, trackGameRunStart } from '@/lib/analytics'
import { patangAudio as audio } from '@/lib/games/patang/audio'
import type { PatangAvailableAssets } from '@/lib/games/patang/types'
import { Flight, STEP, neutral, clamp, type Mode } from '@/lib/games/patang/rooftop/match'
import { sails } from '@/lib/games/patang/rooftop/sail'
import { mountDisplay } from '@/lib/games/patang/rooftop/display'
import './rooftop.css'

type Panel = 'help' | 'pause' | 'end' | null
type Action = 'slack' | 'pull'
const sailKey = 'pt.festival.sail'
const keys = ['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','KeyE','ShiftLeft','ShiftRight']
function readSail() {
  try {
    const n = Number(localStorage.getItem(sailKey))
    if (Number.isInteger(n) && sails[n]) return n
  } catch {}
  return 0
}

function snapshot(f: Flight) {
  return {
    mode:f.mode, cuts:f.cuts, strength:Math.ceil(f.strength), length:Math.round(f.length),
    wind:Math.round(f.wind), hint:f.hint, cut: f.falling > 1.1, strain:f.strain,
    danger:!!(f.contact && (f.warning || f.attack)), contact:!!f.contact,
    pull:f.pulse > 0 || f.held > .15, slack:f.tension < .25,
  }
}

// Keep physics and pointer ownership outside React's render cycle.
class Session {
  flight: Flight | null = null
  input = neutral()
  panel: Panel = null
  steering: number | null = null
  actions = new Map<number,Action>()
  pressed = new Set<string>()
  selected = readSail()
  best = getGameBestScore('patang')
  redraw: () => void = () => {}
  pendingTug = false

  clear() {
    this.steering = null
    this.input = neutral()
    this.pressed.clear()
    this.actions.clear()
    this.pendingTug = false
  }

  sync() {
    const key = (a:string,b:string) => Number(this.pressed.has(a) || this.pressed.has(b))
    this.input.dx = key('KeyD','ArrowRight') - key('KeyA','ArrowLeft')
    this.input.dy = key('KeyS','ArrowDown') - key('KeyW','ArrowUp')
    const actions = [...this.actions.values()]
    const pull = this.pressed.has('Space') || actions.includes('pull')
    if (pull && !this.input.pull) this.pendingTug = true
    this.input.pull = pull
    this.input.slack = !!key('KeyE','ShiftLeft') || this.pressed.has('ShiftRight') || actions.includes('slack')
  }

  finish() {
    const f = this.flight
    if (f) trackGameRunEnd('patang',{mode:f.mode,score:f.cuts,result:f.over?'cut':'leave',seconds:Math.floor(f.time)})
    this.flight = null
    this.clear()
    audio.stopWindLoop()
  }
}

export default function PatangSky({fontClassName,availableAssets}: {fontClassName?:string;availableAssets?:PatangAvailableAssets}) {
  const stage = useRef<HTMLDivElement>(null)
  const session = useRef<Session | null>(null)
  const [hud,setHud] = useState<ReturnType<typeof snapshot>|null>(null)
  const [panel,setPanel] = useState<Panel>(null)
  const [muted,setMuted] = useState(() => audio.getMuted())
  const [selected,setSelected] = useState(readSail)
  const [best,setBest] = useState(() => getGameBestScore('patang'))

  function choose(delta:number) {
    const game = session.current!
    game.selected = (game.selected + delta + sails.length)%sails.length
    setSelected(game.selected)
    game.redraw()
    try { localStorage.setItem(sailKey,String(game.selected)) } catch {}
    audio.unlock()
    audio.playSpoolClick(delta<0)
  }

  function launch(mode:Mode) {
    const game = session.current!
    game.finish()
    game.panel = null
    game.flight = new Flight(mode, Math.random()*12)
    setPanel(null)
    setHud(snapshot(game.flight))
    game.redraw()
    audio.unlock()
    audio.startWindLoop()
    audio.playSwoop()
    addRecentGameId('patang')
    trackGameRunStart('patang',{mode,sail:sails[game.selected].name})
  }

  function home() {
    const game = session.current!
    game.finish()
    game.panel = null
    setPanel(null)
    setHud(null)
    game.redraw()
  }

  const openPanel = useCallback((p:Panel) => {
    const game = session.current!
    game.clear()
    game.panel = p
    setPanel(p)
    game.redraw()
    if (p) audio.stopWindLoop()
    else if (game.flight) audio.startWindLoop()
  },[])

  const toggleSound = useCallback(() => {
    audio.unlock()
    audio.setMuted(!audio.getMuted())
    setMuted(audio.getMuted())
  },[])

  const flying = hud !== null && panel === null
  useLayoutEffect(() => {
    if (!flying) return
    const root = document.documentElement
    const gameArea = stage.current!.parentElement!
    root.classList.add('pk-flying')
    // Cancel momentum from a partially scrolled start page before the first frame.
    window.scrollTo({top:0,left:0,behavior:'instant'})
    const keepGesture = (e:TouchEvent) => {
      if (e.cancelable) e.preventDefault()
    }
    gameArea.addEventListener('touchmove',keepGesture,{passive:false})
    return () => {
      gameArea.removeEventListener('touchmove',keepGesture)
      root.classList.remove('pk-flying')
    }
  },[flying])

  useEffect(() => {
    const game = session.current = new Session()
    audio.configureAssets(availableAssets)
    let frame = 0, last = 0, next = 0, accumulated = 0, time = 0, lastUI = 0, lastClick = 0
    let inView = true, focused = true, dirty = true
    const interval = 1000 / 60
    const visible = () => focused && inView && !document.hidden
    function stop() {
      cancelAnimationFrame(frame)
      frame = last = next = 0
    }
    function schedule() {
      if (!frame && visible()) frame = requestAnimationFrame(tick)
    }
    game.redraw = () => {
      stop()
      dirty = true
      schedule()
    }
    const sky = mountDisplay(stage.current!,game.redraw)
    function tick(now:number) {
      frame = 0
      if (!visible()) return
      const f = game.flight
      if (!f || game.panel) {
        if (dirty) sky.paint(time,game.selected,f,null)
        dirty = false
        accumulated = 0
        return
      }
      // Keep 120 Hz physics independent of high-refresh displays. Carry the
      // next deadline forward to avoid falling to 30 fps on a 60 Hz screen.
      if (now < next - .7) {
        schedule()
        return
      }
      next = (next && now-next < interval ? next : now) + interval
      const dt = last ? Math.min(.1,(now-last)/1000) : 0
      last = now
      time += dt
      accumulated += dt
      const input=game.input.aim ? {...game.input,aim:sky.steering(game.input.aim,f)} : game.input
      while(accumulated >= STEP) {
        f.step(game.pendingTug ? {...input,pull:true} : input)
        game.pendingTug = false
        accumulated -= STEP
      }
      for (const ev of f.events) {
        switch(ev) {
          case 'warn': audio.playRivalWarn(); break
          case 'cross': audio.playDuelCross(); break
          case 'hit': audio.playKheenchHit('normal',1); break
          case 'pull': audio.playSwoop(); break
          case 'dodge': audio.playDheelDodge(); break
          case 'catch': audio.playKiteCatch(); break
          case 'hurt': audio.playSawSpark(true); break
          case 'lost': audio.playPlayerCut(); break
          case 'cut':
            audio.playRivalCut()
            if (f.cuts > game.best) {
              if (f.cuts > getGameBestScore('patang')) addWalletDiamonds(1)
              game.best = setGameBestScore('patang',f.cuts)
              setBest(game.best)
            }
            break
        }
      }
      if (now-lastClick>145 && (game.input.slack || game.input.pull)) {
        audio.playSpoolClick(game.input.slack)
        lastClick = now
      }
      if (now-lastUI>66 || f.events.length) {
        setHud(snapshot(f))
        audio.updateWind(f.wind,f.tension)
        lastUI = now
      }
      f.events.length = 0
      if (f.over) {
        game.finish()
        game.panel = 'end'
        setPanel('end')
      }
      sky.paint(time,game.selected,f,game.input.aim)
      dirty = false
      if (!game.panel) schedule()
    }
    const down = (e:KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code==='KeyM' && !e.repeat) toggleSound()
      if ((e.code==='Escape'||e.code==='KeyP') && !e.repeat && game.panel!=='end') {
        if (game.panel) openPanel(null)
        else if (game.flight) openPanel('pause')
      }
      if (!game.flight || game.panel || !keys.includes(e.code)) return
      e.preventDefault()
      game.pressed.add(e.code)
      game.sync()
    }
    const up = (e:KeyboardEvent) => {
      game.pressed.delete(e.code)
      game.sync()
    }
    const visibility = () => {
      if (!visible()) {
        stop()
        if (game.flight && !game.panel) openPanel('pause')
      } else if (dirty || (game.flight && !game.panel)) schedule()
    }
    const blur = () => { focused = false; visibility() }
    const focus = () => { focused = true; visibility() }
    const intersection = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([entry])=>{
      inView = entry.isIntersecting
      visibility()
    }) : null
    intersection?.observe(stage.current!)
    window.addEventListener('keydown',down)
    window.addEventListener('keyup',up)
    window.addEventListener('blur',blur)
    window.addEventListener('focus',focus)
    document.addEventListener('visibilitychange',visibility)
    schedule()
    return () => {
      stop()
      intersection?.disconnect()
      sky.dispose()
      window.removeEventListener('keydown',down)
      window.removeEventListener('keyup',up)
      window.removeEventListener('blur',blur)
      window.removeEventListener('focus',focus)
      document.removeEventListener('visibilitychange',visibility)
      game.finish()
    }
  },[availableAssets,openPanel,toggleSound])

  function aim(e:PointerEvent<HTMLDivElement>) {
    const game = session.current!
    if (game.steering!==e.pointerId) return
    const bounds = e.currentTarget.getBoundingClientRect()
    game.input.aim = {x:clamp((e.clientX-bounds.left)/bounds.width),y:clamp((e.clientY-bounds.top)/bounds.height)}
  }

  function release(e:PointerEvent) {
    const game = session.current!
    if (game.steering === e.pointerId) {
      game.steering = null
      game.input.aim = null
    }
    game.actions.delete(e.pointerId)
    game.sync()
  }

  function act(e:PointerEvent<HTMLButtonElement>, action:Action) {
    const game = session.current!
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    game.actions.set(e.pointerId,action)
    game.sync()
  }

  const sail = sails[selected]
  return <section className={`pk-sky ${fontClassName || ''}`} aria-label="Patang kite flying game" data-mode={hud?.mode ?? 'home'}
    onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release} onContextMenu={e=>e.preventDefault()}>
    <div className="pk-stage" ref={stage} role="img" aria-label="Kite flight area" onPointerMove={aim}
      onPointerDown={e=>{
        const game = session.current!
        if (!game.flight || game.panel || game.steering!==null) return
        e.preventDefault()
        game.steering = e.pointerId
        e.currentTarget.setPointerCapture(e.pointerId)
        aim(e)
      }}/>
    <div className="pk-shade"/>
    {!panel && <div className="pk-tools">
      <button aria-label={muted?'Unmute':'Mute'} onClick={toggleSound}>{muted?<VolumeX/>:<Volume2/>}</button>
      {hud ? <button aria-label="Pause" onClick={()=>openPanel('pause')}><Pause/></button>
        : <button aria-label="How to fly" onClick={()=>openPanel('help')}><CircleHelp/></button>}
    </div>}
    {!hud && !panel && <>
      <div className="pk-intro">
        <div className="pk-location"><Sun/> Ahmedabad <i/> Uttarayan</div>
        <div className="pk-title">Patang</div>
        <div className="pk-modes">
          <button className="pk-gold" onClick={()=>launch('festival')}><Play fill="currentColor"/> Play Festival <ArrowRight/></button>
          <button className="pk-glass" onClick={()=>launch('free')}><Wind/> Free Flight</button>
        </div>
      </div>
      <div className="pk-record"><Trophy/> Best streak <strong>{best} {best===1?'cut':'cuts'}</strong></div>
      <div className="pk-select">
        <button aria-label="Previous kite" onClick={()=>choose(-1)}><ChevronLeft/></button>
        <i style={{background:sail.main}}/>
        <span aria-live="polite">{sail.name}</span>
        <button aria-label="Next kite" onClick={()=>choose(1)}><ChevronRight/></button>
      </div>
    </>}
    {hud && !panel && <>
      <div className="pk-stats">
        {hud.mode==='festival' ? <><b data-cuts={hud.cuts}>{hud.cuts} {hud.cuts===1?'cut':'cuts'}</b>
          <div className="pk-string">String {hud.strength}%<i style={{width:hud.strength+'%',background:hud.strength<30?'#ff7757':undefined}}/></div></> : <b>Free Flight</b>}
        <span><Wind style={{transform:hud.wind<0?'scaleX(-1)':undefined}}/>{Math.abs(hud.wind)} km/h</span>
      </div>
      {hud.cut && <div className="pk-cheer">Kai Po Che!</div>}
      <div className="pk-play">
        <p className={hud.danger||hud.strain?'pk-alert':hud.contact?'pk-ready':''} role="status">{hud.hint}</p>
        <div className="pk-hands">
          <button className="pk-glass" data-active={hud.slack} onPointerDown={e=>act(e,'slack')}><ArrowUpFromLine/>Dheel <kbd>E</kbd></button>
          <div className="pk-line">{hud.length} m<small>Line out</small></div>
          <button className="pk-gold" data-active={hud.pull} onPointerDown={e=>act(e,'pull')}><ArrowDownToLine/>Kheench <kbd>Space</kbd></button>
        </div>
      </div>
    </>}
    {panel && <div className="pk-scrim">
      <div className="pk-panel" role="dialog" aria-modal="true" aria-labelledby="pk-title">
        {panel==='help' ? <>
          <button className="pk-close" aria-label="Close" onClick={()=>openPanel(null)}><X/></button>
          <h2 id="pk-title">How to fly</h2>
          <p><b>Steer</b> by dragging on the sky or using WASD or arrow keys. Your left hand guides the line. Your right hand pulls it in or feeds it out.</p>
          <p><b>Dheel · E</b> lets line out. Hold it to turn freely or slip a rival’s red attack.</p>
          <p><b>Kheench · Space</b> pulls in line. Tap in short bursts when the strings spark. Fly higher or lower if the strings pass without a spark. Long pulls wear your string.</p>
          <p><b>Chase</b> a falling kite to repair your string. Every new best cut earns a diamond.</p>
          <button className="pk-gold" onClick={()=>openPanel(null)}>Got it</button>
        </> : <>
          <h2 id="pk-title">{panel==='end'?'String cut!':'Paused'}</h2>
          {panel==='end' && <p>{hud?.cuts} cuts · Best streak {best}</p>}
          {panel==='pause' && <button className="pk-gold" onClick={()=>openPanel(null)}><Play/> Resume</button>}
          <button className={panel==='end'?'pk-gold':'pk-glass'} onClick={()=>launch(hud?.mode??'festival')}><RotateCcw/> Fly again</button>
          <button className="pk-glass" onClick={home}>Back to rooftop</button>
        </>}
      </div>
    </div>}
  </section>
}
