'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import {
  Anchor,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  BookOpen,
  Cog,
  Droplets,
  Orbit,
  Pause,
  Sparkles,
  Sprout,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { Hud, startRuntime } from '@/game/mender/runtime';
import './mender.css';

const initial: Hud = {
  mode: 'intro',
  chapterId: 1,
  unlockedChapter: 1,
  checkpoint: 0,
  milestone: 'broken',
  tool: null,
  attached: false,
  inRange: false,
  bridgeSeated: false,
  atShrine: false,
  atSeedPedestal: false,
  atMemoryStone: false,
  atPowerConduit: false,
  memoryRead: false,
  muted: false,
  tension: 0,
  title: 'Cross the gap',
  kicker: 'The Broken Path',
  hint: '',
};

const CH1_CHECKPOINTS = ['Workshop Ledge', 'Lantern Terrace', 'Lantern House', 'Shrine Island'];
const CH2_CHECKPOINTS = ['Hollow Roots', 'Bramble Terrace', 'Hollow Heart', 'Heart-Tree'];
const CH3_CHECKPOINTS = ['Silent Mill', 'Gear Garden', 'Heart of the Mill', 'Village Basin'];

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
  const checkpointNames =
    hud.chapterId === 3
      ? CH3_CHECKPOINTS
      : hud.chapterId === 2
        ? CH2_CHECKPOINTS
        : CH1_CHECKPOINTS;
  const interactAvailable =
    hud.atShrine || hud.atSeedPedestal || hud.atMemoryStone || hud.atPowerConduit;
  const interactLabel = hud.atPowerConduit
    ? 'Redirect Power'
    : hud.atSeedPedestal
      ? 'Take Seed'
      : hud.atMemoryStone
        ? 'Listen'
        : hud.chapterId === 3
          ? 'Open Sluice'
          : hud.chapterId === 2
            ? 'Plant Seed'
            : 'Restore';

  const continueLabel =
    hud.chapterId === 3
      ? hud.milestone === 'water_restored'
        ? 'Revisit restored mill'
        : hud.checkpoint > 0
          ? `Continue at ${checkpointNames[hud.checkpoint] ?? 'checkpoint'}`
          : 'Enter the Forgotten Works'
      : hud.chapterId === 2
        ? hud.milestone === 'revived'
          ? 'Revisit revived grove'
          : hud.checkpoint > 0
            ? `Continue at ${checkpointNames[hud.checkpoint] ?? 'checkpoint'}`
            : 'Enter the Whispering Grove'
        : hud.milestone === 'restored'
          ? 'Revisit restored shrine'
          : hud.checkpoint > 0
            ? `Continue at ${checkpointNames[hud.checkpoint] ?? 'checkpoint'}`
            : 'Enter the broken path';

  const hasProgressInCurrent =
    hud.checkpoint > 0 ||
    (hud.chapterId === 1
      ? hud.milestone !== 'broken'
      : hud.chapterId === 2
        ? hud.milestone !== 'dormant'
        : hud.milestone !== 'stopped');

  return (
    <main
      className="mender"
      data-mode={hud.mode}
      data-chapter={hud.chapterId}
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
          <div className="mdr-tools">
            <button
              aria-label="Pause game"
              className="mdr-tool"
              onClick={() => runtime.current?.setMode('paused')}
            >
              <Pause size={17} />
            </button>
            <button
              aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
              className="mdr-sound"
              onClick={() => {
                runtime.current?.toggleMute();
                canvas.current?.focus();
              }}
            >
              {hud.muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </button>
          </div>
        )}
      </header>

      {error ? (
        <section className="mdr-panel" role="alert">
          <h2>The crossing is unavailable</h2>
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
            <span /> Project Mender · Chapter {hud.chapterId}
          </div>
          <h2>
            {hud.chapterId === 3
              ? 'The Forgotten Works'
              : hud.chapterId === 2
                ? 'The Whispering Grove'
                : 'The Last Thread'}
          </h2>
          <p>
            {hud.chapterId === 3
              ? 'Swing across Silent Mill, lower counterweights & rotate the Gear Garden turntable, redirect aqueduct power, and restore water to the village.'
              : hud.chapterId === 2
                ? 'Chain-swing across Hollow Roots, bend the Sleeping Bough to Hollow Heart, and carry the Seed of Light to awaken the Heart-Tree.'
                : 'Guide Milo across The Broken Path with a golden elastic thread. Mend the fallen bridge, free Pip, and rekindle the Lantern Shrine.'}
          </p>
          <button
            className="mdr-primary"
            disabled={!ready}
            onClick={() => runtime.current?.setMode('playing')}
          >
            {ready ? continueLabel : 'Opening the crossing…'} <ArrowRight size={17} />
          </button>

          {ready && (
            <div className="mdr-chapter-row" role="group" aria-label="Choose chapter">
              <button
                type="button"
                className={`mdr-chapter-pill ${hud.chapterId === 1 ? 'active' : ''}`}
                onClick={() => runtime.current?.switchChapter(1)}
              >
                Ch 1 · The Broken Path
              </button>
              <button
                type="button"
                className={`mdr-chapter-pill ${hud.chapterId === 2 ? 'active' : ''}`}
                onClick={() => runtime.current?.switchChapter(2)}
              >
                <Sprout size={14} /> Ch 2 · The Whispering Grove
              </button>
              <button
                type="button"
                className={`mdr-chapter-pill ${hud.chapterId === 3 ? 'active' : ''}`}
                onClick={() => runtime.current?.switchChapter(3)}
              >
                <Cog size={14} /> Ch 3 · The Forgotten Works
              </button>
            </div>
          )}
        </section>
      ) : hud.mode === 'paused' ? (
        <section className="mdr-scrim">
          <div className="mdr-panel">
            <div className="mdr-kicker">
              {hud.chapterId === 3
                ? 'The Forgotten Works'
                : hud.chapterId === 2
                  ? 'The Whispering Grove'
                  : 'The Broken Path'}
            </div>
            <h2>Paused</h2>
            <p>
              {checkpointNames[hud.checkpoint] ?? checkpointNames[0]} · Local progress saved
            </p>
            <button
              autoFocus
              className="mdr-primary"
              onClick={() => runtime.current?.setMode('playing')}
            >
              Resume <ArrowRight size={16} />
            </button>
            <button onClick={() => runtime.current?.restart()}>Restart checkpoint</button>
            {hasProgressInCurrent && (
              <button onClick={() => runtime.current?.restart(true)}>
                Replay Chapter {hud.chapterId}
              </button>
            )}
            {hud.chapterId !== 1 && (
              <button onClick={() => runtime.current?.switchChapter(1)}>
                Switch to Chapter 1: Broken Path
              </button>
            )}
            {hud.chapterId !== 2 && (
              <button onClick={() => runtime.current?.switchChapter(2)}>
                Switch to Chapter 2: Whispering Grove
              </button>
            )}
            {hud.chapterId !== 3 && (
              <button onClick={() => runtime.current?.switchChapter(3)}>
                Switch to Chapter 3: Forgotten Works
              </button>
            )}
            <Link href="/">Return to TAPPYARD</Link>
          </div>
        </section>
      ) : hud.mode === 'complete' ? (
        <section className="mdr-scrim" data-testid="mdr-complete">
          <div className="mdr-panel">
            <div className="mdr-kicker">Chapter {hud.chapterId} Complete</div>
            <h2>
              {hud.chapterId === 3
                ? 'Waters Flow Across the Works'
                : hud.chapterId === 2
                  ? 'The Whispering Grove Revived'
                  : 'The Broken Path Restored'}
            </h2>
            <p>
              {hud.chapterId === 3
                ? 'The aqueduct sluices sing, village hearths glow warm, and the Keeper’s first memory lingers by the millwheel. Chapters 4–6 lie ahead.'
                : hud.chapterId === 2
                  ? 'Golden root filaments unite the hollows and canopy in warm living light. Even trees remember how to bend with the Loom. Chapter 3: The Forgotten Works awaits.'
                  : 'The fallen bridge holds fast, Pip travels at Milo’s side, and the Lantern Shrine shines across the islands. Chapter 2: The Whispering Grove awaits.'}
            </p>
            <button
              autoFocus
              className="mdr-primary"
              onClick={() => runtime.current?.setMode('playing')}
            >
              {hud.chapterId === 3
                ? 'Explore restored mill'
                : hud.chapterId === 2
                  ? 'Explore revived grove'
                  : 'Explore restored shrine'}{' '}
              <ArrowRight size={16} />
            </button>
            <button onClick={() => runtime.current?.restart(true)}>
              Replay Chapter {hud.chapterId}
            </button>
            {hud.chapterId === 1 ? (
              <button
                className="mdr-next-btn"
                onClick={() => runtime.current?.switchChapter(2, true)}
              >
                <Sprout size={16} />
                Continue to Chapter 2: The Whispering Grove
              </button>
            ) : hud.chapterId === 2 ? (
              <button
                className="mdr-next-btn"
                onClick={() => runtime.current?.switchChapter(3, true)}
              >
                <Cog size={16} />
                Continue to Chapter 3: The Forgotten Works
              </button>
            ) : (
              <button onClick={() => runtime.current?.switchChapter(1)}>
                Return to Chapter 1: The Broken Path
              </button>
            )}
            <Link href="/">Return to TAPPYARD</Link>
          </div>
        </section>
      ) : (
        <>
          <section className="mdr-objective" aria-label="Objective">
            <div className="mdr-kicker">{hud.kicker}</div>
            <h2>{hud.title}</h2>
            <p aria-live="polite">{hud.hint}</p>
            {hasProgressInCurrent && (
              <button
                className="mdr-replay"
                onClick={() => {
                  runtime.current?.restart(true);
                  canvas.current?.focus();
                }}
              >
                Replay Chapter {hud.chapterId} <ArrowRight size={14} />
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
            {(hud.tool === 'bridge' ||
              hud.tool === 'counterweight' ||
              hud.tool === 'rotator') && (
              <span>
                <kbd>Q</kbd> Tie
              </span>
            )}
            {interactAvailable && (
              <span>
                <kbd>Enter</kbd> {interactLabel}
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
              {interactAvailable && (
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
                  {hud.atPowerConduit ? (
                    <Zap size={19} />
                  ) : hud.atMemoryStone ? (
                    <BookOpen size={19} />
                  ) : hud.atSeedPedestal ? (
                    <Sprout size={19} />
                  ) : hud.chapterId === 3 ? (
                    <Droplets size={19} />
                  ) : (
                    <Sparkles size={19} />
                  )}
                  {interactLabel}
                </button>
              )}
              {(hud.tool === 'bridge' ||
                hud.tool === 'counterweight' ||
                hud.tool === 'rotator') && (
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
