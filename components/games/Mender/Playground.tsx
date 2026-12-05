'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import {
  Anchor,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Orbit,
  Pause,
  Sparkles,
} from 'lucide-react';
import type { Hud, startRuntime } from '@/game/mender/runtime';
import './mender.css';

const initial: Hud = {
  mode: 'intro',
  checkpoint: 0,
  milestone: 'broken',
  tool: null,
  attached: false,
  inRange: false,
  bridgeSeated: false,
  atShrine: false,
  tension: 0,
  title: 'Cross the gap',
  kicker: 'The Broken Path',
  hint: '',
};

const checkpointNames = ['Workshop Ledge', 'Lantern Terrace', 'Lantern House', 'Shrine Island'];

export default function Playground() {
  const canvas = useRef<HTMLCanvasElement>(null),
    marker = useRef<HTMLButtonElement>(null);
  const runtime = useRef<ReturnType<typeof startRuntime> | null>(null);
  const stickId = useRef<number | null>(null),
    knob = useRef<HTMLSpanElement>(null);
  const [hud, setHud] = useState(initial),
    [ready, setReady] = useState(false),
    [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const el = canvas.current!,
      pin = marker.current!;
    let alive = true;
    const stop = () => {
      runtime.current?.dispose();
      runtime.current = null;
    };
    function lost(e: Event) {
      e.preventDefault();
      alive = false;
      stop();
      setReady(false);
      setError(
        'The graphics context was interrupted. Reopen the crossing to return to your checkpoint.',
      );
    }
    el.addEventListener('webglcontextlost', lost);
    import('@/game/mender/runtime')
      .then(({ startRuntime }) => {
        if (!alive) return;
        runtime.current = startRuntime(el, pin, setHud);
        setReady(true);
      })
      .catch((err) => {
        if (alive) setError(err instanceof Error ? err.message : 'Could not open the crossing.');
      });
    return () => {
      alive = false;
      stop();
      el.removeEventListener('webglcontextlost', lost);
    };
  }, [attempt]);

  function resetStick() {
    stickId.current = null;
    if (knob.current) knob.current.style.transform = '';
    if (runtime.current) runtime.current.controls.stick = { x: 0, y: 0 };
  }
  useEffect(() => {
    if (hud.mode !== 'playing') resetStick();
  }, [hud.mode]);

  function steer(e: PointerEvent<HTMLDivElement>) {
    if (stickId.current !== e.pointerId || !runtime.current) return;
    const r = e.currentTarget.getBoundingClientRect(),
      x = (e.clientX - r.left - r.width / 2) / (r.width * 0.35),
      y = (e.clientY - r.top - r.height / 2) / (r.height * 0.35);
    const len = Math.max(1, Math.hypot(x, y));
    runtime.current.controls.stick = { x: x / len, y: y / len };
    if (knob.current)
      knob.current.style.transform =
        'translate(' + (x / len) * r.width * 0.26 + 'px,' + (y / len) * r.height * 0.26 + 'px)';
  }

  function action(kind: 'jump' | 'thread' | 'tie' | 'interact') {
    if (runtime.current && hud.mode === 'playing') runtime.current.controls[kind] = true;
  }

  function setPull(down: boolean) {
    if (runtime.current) runtime.current.controls.pull = down && hud.mode === 'playing';
  }

  const playing = hud.mode === 'playing' && !error;
  const continueLabel =
    hud.milestone === 'restored'
      ? 'Revisit restored shrine'
      : hud.checkpoint > 0
        ? `Continue at ${checkpointNames[hud.checkpoint] ?? 'checkpoint'}`
        : 'Enter the broken path';

  return (
    <main
      className="mender"
      data-mode={hud.mode}
      data-checkpoint={hud.checkpoint}
      data-milestone={hud.milestone}
    >
      <canvas
        key={attempt}
        ref={canvas}
        tabIndex={0}
        aria-label="Milo’s 3D journey. Drag to look around. Move with WASD or arrows, jump with Space, attach with E, pull with F, tie with Q, and interact with Enter."
      />
      <button
        ref={marker}
        hidden
        className="mdr-marker"
        aria-label={hud.attached ? 'Release golden thread' : 'Attach golden thread'}
        onClick={() => {
          action('thread');
          canvas.current?.focus();
        }}
      />
      <header className="mdr-top">
        <Link href="/" className="mdr-back">
          <ArrowLeft size={16} /> TAPPYARD
        </Link>
        {playing && (
          <button
            aria-label="Pause game"
            className="mdr-tool"
            onClick={() => runtime.current?.setMode('paused')}
          >
            <Pause size={17} />
          </button>
        )}
      </header>

      {error ? (
        <section className="mdr-panel" role="alert">
          <h1>The crossing is unavailable</h1>
          <p>{error}</p>
          <button
            className="mdr-primary"
            onClick={() => {
              setError('');
              setHud(initial);
              setReady(false);
              setAttempt((n) => n + 1);
            }}
          >
            Reopen crossing
          </button>
        </section>
      ) : hud.mode === 'intro' ? (
        <section className="mdr-intro">
          <div className="mdr-kicker">
            <span /> Project Mender · Chapter 1
          </div>
          <h1>The Last Thread</h1>
          <p>
            Guide Milo across The Broken Path with a golden elastic thread. Mend the fallen bridge,
            free Pip, and rekindle the Lantern Shrine.
          </p>
          <button
            className="mdr-primary"
            disabled={!ready}
            onClick={() => runtime.current?.setMode('playing')}
          >
            {ready ? continueLabel : 'Opening the crossing…'} <ArrowRight size={17} />
          </button>
        </section>
      ) : hud.mode === 'paused' ? (
        <section className="mdr-scrim">
          <div className="mdr-panel">
            <div className="mdr-kicker">The Broken Path</div>
            <h1>Paused</h1>
            <p>
              {checkpointNames[hud.checkpoint] ?? 'Workshop Ledge'} · Local progress saved
            </p>
            <button
              autoFocus
              className="mdr-primary"
              onClick={() => runtime.current?.setMode('playing')}
            >
              Resume <ArrowRight size={16} />
            </button>
            <button onClick={() => runtime.current?.restart()}>Restart checkpoint</button>
            {(hud.checkpoint > 0 || hud.milestone !== 'broken') && (
              <button onClick={() => runtime.current?.restart(true)}>Replay Chapter 1</button>
            )}
            <Link href="/">Return to TAPPYARD</Link>
          </div>
        </section>
      ) : hud.mode === 'complete' ? (
        <section className="mdr-scrim" data-testid="mdr-complete">
          <div className="mdr-panel">
            <div className="mdr-kicker">Chapter 1 Complete</div>
            <h1>The Broken Path Restored</h1>
            <p>
              The fallen bridge holds fast, Pip travels at Milo’s side, and the Lantern Shrine shines
              across the islands. Chapters 2–6 are still ahead.
            </p>
            <button
              autoFocus
              className="mdr-primary"
              onClick={() => runtime.current?.setMode('playing')}
            >
              Explore restored shrine <ArrowRight size={16} />
            </button>
            <button onClick={() => runtime.current?.restart(true)}>Replay Chapter 1</button>
            <Link href="/">Return to TAPPYARD</Link>
          </div>
        </section>
      ) : (
        <>
          <section className="mdr-objective" aria-label="Objective">
            <div className="mdr-kicker">{hud.kicker}</div>
            <h1>{hud.title}</h1>
            <p aria-live="polite">{hud.hint}</p>
            {(hud.checkpoint > 0 || hud.milestone !== 'broken') && (
              <button className="mdr-replay" onClick={() => runtime.current?.restart(true)}>
                Replay Chapter 1 <ArrowRight size={14} />
              </button>
            )}
            {hud.attached && hud.tool === null && (
              <label>
                Thread tension <meter min="0" max="10" value={hud.tension} />
              </label>
            )}
          </section>

          <div className="mdr-keyhelp">
            <span>
              <kbd>WASD</kbd> Move
            </span>
            <span>
              <kbd>Space</kbd> Jump
            </span>
            <span>
              <kbd>E</kbd> {hud.attached ? 'Release' : 'Thread'}
            </span>
            {hud.tool !== null && (
              <span>
                <kbd>F</kbd> Pull
              </span>
            )}
            {hud.tool === 'bridge' && (
              <span>
                <kbd>Q</kbd> Tie
              </span>
            )}
            {hud.atShrine && (
              <span>
                <kbd>Enter</kbd> Restore
              </span>
            )}
            <span>
              <kbd>Drag</kbd> Look
            </span>
            <span>
              <kbd>Esc</kbd> Pause
            </span>
          </div>

          <div className="mdr-touch">
            <div
              className="mdr-stick"
              aria-label="Movement joystick"
              onPointerDown={(e) => {
                if (stickId.current !== null) return;
                stickId.current = e.pointerId;
                e.currentTarget.setPointerCapture(e.pointerId);
                steer(e);
              }}
              onPointerMove={steer}
              onLostPointerCapture={(e) => {
                if (stickId.current === e.pointerId) resetStick();
              }}
              onPointerUp={(e) => {
                if (stickId.current === e.pointerId) resetStick();
              }}
              onPointerCancel={(e) => {
                if (stickId.current === e.pointerId) resetStick();
              }}
            >
              <span ref={knob} />
            </div>

            <div className="mdr-buttons">
              {hud.atShrine && (
                <button
                  data-action="interact"
                  className="available"
                  onPointerDown={(e) => {
                    if (e.button === 0) {
                      e.preventDefault();
                      action('interact');
                    }
                  }}
                  onClick={(e) => {
                    if (e.detail === 0) action('interact');
                  }}
                >
                  <Sparkles size={19} />
                  Restore
                </button>
              )}
              {hud.tool === 'bridge' && (
                <button
                  data-action="tie"
                  className={hud.bridgeSeated ? 'available' : ''}
                  onPointerDown={(e) => {
                    if (e.button === 0) {
                      e.preventDefault();
                      action('tie');
                    }
                  }}
                  onClick={(e) => {
                    if (e.detail === 0) action('tie');
                  }}
                >
                  <Anchor size={19} />
                  Tie
                </button>
              )}
              {hud.tool !== null && (
                <button
                  data-action="pull"
                  className="available"
                  onPointerDown={(e) => {
                    if (e.button === 0) {
                      e.preventDefault();
                      e.currentTarget.setPointerCapture(e.pointerId);
                      setPull(true);
                    }
                  }}
                  onPointerUp={() => setPull(false)}
                  onPointerCancel={() => setPull(false)}
                  onLostPointerCapture={() => setPull(false)}
                >
                  <ArrowDown size={19} />
                  Pull
                </button>
              )}
              {(['jump', 'thread'] as const).map((kind) => (
                <button
                  key={kind}
                  data-action={kind}
                  className={kind === 'thread' && (hud.inRange || hud.attached) ? 'available' : ''}
                  onPointerDown={(e) => {
                    if (e.button === 0) {
                      e.preventDefault();
                      action(kind);
                    }
                  }}
                  onClick={(e) => {
                    if (e.detail === 0) action(kind);
                  }}
                >
                  {kind === 'jump' ? <ArrowUp size={19} /> : <Orbit size={19} />}
                  {kind === 'jump' ? 'Jump' : hud.attached ? 'Release' : 'Thread'}
                </button>
              ))}
            </div>
          </div>
        </>
      )}
    </main>
  );
}
