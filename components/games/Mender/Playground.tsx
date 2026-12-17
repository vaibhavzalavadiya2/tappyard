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
  Compass,
  Droplets,
  KeyRound,
  Orbit,
  Pause,
  Scissors,
  Sparkles,
  Sprout,
  Volume2,
  VolumeX,
  Waves,
  Wind,
  Zap,
} from 'lucide-react';
import type { Hud, startRuntime } from '@/game/mender/runtime';
import { trackGameRunEnd, trackGameRunStart } from '@/lib/analytics';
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
  atTravelerShelter: false,
  atArchiveSeal: false,
  atOverloadClamp: false,
  atFlexRelay: false,
  atOpenBeacon: false,
  atOpenLore: false,
  openBeaconName: '',
  openSparks: 0,
  openBeacons: 0,
  openLore: 0,
  openSparksTotal: 10,
  openBeaconsTotal: 4,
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
const CH4_CHECKPOINTS = ['Windward Cliffs', 'Lightning Relay', "Traveler's Roost", 'Eye of the Storm'];
const CH5_CHECKPOINTS = ['Lost Lanterns', 'Echo Vault', 'Inner Archive', "Keeper's Door"];
const CH6_CHECKPOINTS = ['Fractured Loom', 'Overloaded Core', "Keeper's Trial", 'A World Rewoven'];
const OPEN_CHECKPOINTS = [
  'Workshop Plaza',
  'North: Whispering Glade',
  'NW: Mossy Branch',
  'North: Seed Conservatory',
  'East: Turbine Deck',
  'East: Cascade Aqueduct',
  'West: Lantern Shoal',
  'West: Astronomer Tower',
  'South: Sunlit Pier',
  'South: Haven Courtyard',
  'NE Peak: Sun Spire',
];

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
  const prevHudModeRef = useRef<Hud['mode']>('intro');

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
    // Yield one animation frame so initial hero paint completes before WebGL scene compilation.
    const raf = window.requestAnimationFrame(() => {
      import('@/game/mender/runtime')
        .then(({ startRuntime }) => {
          if (!alive) return;
          runtime.current = startRuntime(el, pin, setHud);
          setReady(true);
        })
        .catch((err) => {
          if (alive) setError(err instanceof Error ? err.message : 'Could not open the crossing.');
        });
    });
    return () => {
      alive = false;
      window.cancelAnimationFrame(raf);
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
    const prev = prevHudModeRef.current;
    prevHudModeRef.current = hud.mode;
    if (prev !== 'playing' && prev !== 'paused' && hud.mode === 'playing') {
      trackGameRunStart('project-mender', { chapter: hud.chapterId });
    } else if (prev !== 'complete' && hud.mode === 'complete') {
      trackGameRunEnd('project-mender', { chapter: hud.chapterId });
    }
    if (hud.mode !== 'playing') resetStick();
  }, [hud.mode, hud.chapterId]);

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
    hud.chapterId === 7
      ? OPEN_CHECKPOINTS
      : hud.chapterId === 6
        ? CH6_CHECKPOINTS
        : hud.chapterId === 5
          ? CH5_CHECKPOINTS
          : hud.chapterId === 4
            ? CH4_CHECKPOINTS
            : hud.chapterId === 3
              ? CH3_CHECKPOINTS
              : hud.chapterId === 2
                ? CH2_CHECKPOINTS
                : CH1_CHECKPOINTS;
  const interactAvailable =
    hud.atShrine ||
    hud.atSeedPedestal ||
    hud.atMemoryStone ||
    hud.atPowerConduit ||
    hud.atTravelerShelter ||
    hud.atArchiveSeal ||
    hud.atOverloadClamp ||
    hud.atFlexRelay ||
    hud.atOpenBeacon ||
    hud.atOpenLore;
  const interactLabel = hud.atOpenBeacon
    ? 'Light Beacon'
    : hud.atOpenLore
      ? 'Read Story'
      : hud.atOverloadClamp
        ? 'Release Link'
        : hud.atFlexRelay
          ? 'Weave Network'
          : hud.atArchiveSeal
            ? 'Attune Seals'
            : hud.atTravelerShelter
              ? 'Free Travelers'
              : hud.atPowerConduit
                ? 'Redirect Power'
                : hud.atSeedPedestal
                  ? 'Take Seed'
                  : hud.atMemoryStone
                    ? 'Listen'
                    : hud.chapterId === 6
                      ? 'Reweave Home'
                      : hud.chapterId === 5
                        ? 'Open Door'
                        : hud.chapterId === 4
                          ? 'Calm the Eye'
                          : hud.chapterId === 3
                            ? 'Open Sluice'
                            : hud.chapterId === 2
                              ? 'Plant Seed'
                              : 'Restore';

  const continueLabel =
    hud.chapterId === 7
      ? hud.milestone === 'aeral_united'
        ? 'Roam United Archipelago'
        : hud.openSparks > 0 || hud.openBeacons > 0 || hud.checkpoint > 0
          ? `Resume at ${checkpointNames[hud.checkpoint] ?? 'Workshop Plaza'}`
          : 'Enter Open World'
      : hud.chapterId === 6
        ? hud.milestone === 'world_rewoven'
          ? 'Revisit Restored World'
          : hud.checkpoint > 0
            ? `Continue at ${checkpointNames[hud.checkpoint] ?? 'checkpoint'}`
            : 'Enter The Last Thread'
        : hud.chapterId === 5
          ? hud.milestone === 'door_opened'
            ? "Revisit Keeper's Door"
            : hud.checkpoint > 0
              ? `Continue at ${checkpointNames[hud.checkpoint] ?? 'checkpoint'}`
              : 'Enter the Sea of Memories'
          : hud.chapterId === 4
            ? hud.milestone === 'calm_restored'
              ? 'Revisit calmed skyway'
              : hud.checkpoint > 0
                ? `Continue at ${checkpointNames[hud.checkpoint] ?? 'checkpoint'}`
                : 'Enter the Stormbound Isles'
            : hud.chapterId === 3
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
        : hud.chapterId === 3
          ? hud.milestone !== 'stopped'
          : hud.chapterId === 4
            ? hud.milestone !== 'stormy'
            : hud.chapterId === 5
              ? hud.milestone !== 'shrouded'
              : hud.chapterId === 6
                ? hud.milestone !== 'overloaded'
                : hud.openSparks > 0 || hud.openBeacons > 0 || hud.openLore > 0);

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
            <span />{' '}
            {hud.chapterId === 7 ? 'Project Mender · Open World Play' : `Project Mender · Chapter ${hud.chapterId}`}
          </div>
          <h2>
            {hud.chapterId === 7
              ? 'Aeral Archipelago'
              : hud.chapterId === 6
                ? 'The Last Thread'
                : hud.chapterId === 5
                  ? 'The Sea of Memories'
                  : hud.chapterId === 4
                    ? 'The Stormbound Isles'
                    : hud.chapterId === 3
                      ? 'The Forgotten Works'
                      : hud.chapterId === 2
                        ? 'The Whispering Grove'
                        : 'The Broken Path'}
          </h2>
          <p>
            {hud.chapterId === 7
              ? 'Free-roam all 11 interconnected sky islands around the Workshop Plaza! Swing North, East, West, South & up to Sun Spire Peak to light 4 Biome Beacons, uncover 4 post-finale Story Echoes & collect 10 Golden Sparks.'
              : hud.chapterId === 6
                ? 'Cross the swaying Fractured Loom, unhook overloaded rigid clamps without snapping the core, weave a flexible sky-network, and reweave Aeral.'
                : hud.chapterId === 5
                  ? 'Swing across the luminous Lantern Sea, chime the West Memory Bell alongside the Vault Draw-Bridge, uncover the Keeper’s motive, and part the Keeper’s Door.'
                  : hud.chapterId === 4
                    ? 'Time your leap onto swaying storm anchors, stabilize the wind-tilted skyway, rescue stranded travelers, and calm the Eye Beacon.'
                    : hud.chapterId === 3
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

          <div className="mdr-chapter-row" role="group" aria-label="Choose chapter">
            <button
              type="button"
              disabled={!ready}
              className={`mdr-chapter-pill ${hud.chapterId === 1 ? 'active' : ''}`}
              onClick={() => runtime.current?.switchChapter(1)}
            >
              Ch 1 · The Broken Path
            </button>
            <button
              type="button"
              disabled={!ready}
              className={`mdr-chapter-pill ${hud.chapterId === 2 ? 'active' : ''}`}
              onClick={() => runtime.current?.switchChapter(2)}
            >
              <Sprout size={14} /> Ch 2 · The Whispering Grove
            </button>
            <button
              type="button"
              disabled={!ready}
              className={`mdr-chapter-pill ${hud.chapterId === 3 ? 'active' : ''}`}
              onClick={() => runtime.current?.switchChapter(3)}
            >
              <Cog size={14} /> Ch 3 · The Forgotten Works
            </button>
            <button
              type="button"
              disabled={!ready}
              className={`mdr-chapter-pill ${hud.chapterId === 4 ? 'active' : ''}`}
              onClick={() => runtime.current?.switchChapter(4)}
            >
              <Wind size={14} /> Ch 4 · The Stormbound Isles
            </button>
            <button
              type="button"
              disabled={!ready}
              className={`mdr-chapter-pill ${hud.chapterId === 5 ? 'active' : ''}`}
              onClick={() => runtime.current?.switchChapter(5)}
            >
              <Waves size={14} /> Ch 5 · The Sea of Memories
            </button>
            <button
              type="button"
              disabled={!ready}
              className={`mdr-chapter-pill ${hud.chapterId === 6 ? 'active' : ''}`}
              onClick={() => runtime.current?.switchChapter(6)}
            >
              <Sparkles size={14} /> Ch 6 · The Last Thread
            </button>
            <button
              type="button"
              disabled={!ready}
              className={`mdr-chapter-pill mdr-open-pill ${hud.chapterId === 7 ? 'active' : ''}`}
              onClick={() => runtime.current?.switchChapter(7)}
            >
              <Compass size={14} /> Open World · Aeral Archipelago
            </button>
          </div>
        </section>
      ) : hud.mode === 'paused' ? (
        <section className="mdr-scrim">
          <div className="mdr-panel">
            <div className="mdr-kicker">
              {hud.chapterId === 7
                ? 'Open World · Aeral Archipelago'
                : hud.chapterId === 6
                  ? 'The Last Thread'
                  : hud.chapterId === 5
                    ? 'The Sea of Memories'
                    : hud.chapterId === 4
                      ? 'The Stormbound Isles'
                      : hud.chapterId === 3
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
                {hud.chapterId === 7 ? 'Reset Open World' : `Replay Chapter ${hud.chapterId}`}
              </button>
            )}
            <div className="mdr-panel-chapters">
              {hud.chapterId !== 1 && (
                <button onClick={() => runtime.current?.switchChapter(1)}>
                  Ch 1: Broken Path
                </button>
              )}
              {hud.chapterId !== 2 && (
                <button onClick={() => runtime.current?.switchChapter(2)}>
                  Ch 2: Whispering Grove
                </button>
              )}
              {hud.chapterId !== 3 && (
                <button onClick={() => runtime.current?.switchChapter(3)}>
                  Ch 3: Forgotten Works
                </button>
              )}
              {hud.chapterId !== 4 && (
                <button onClick={() => runtime.current?.switchChapter(4)}>
                  Ch 4: Stormbound Isles
                </button>
              )}
              {hud.chapterId !== 5 && (
                <button onClick={() => runtime.current?.switchChapter(5)}>
                  Ch 5: Sea of Memories
                </button>
              )}
              {hud.chapterId !== 6 && (
                <button onClick={() => runtime.current?.switchChapter(6)}>
                  Ch 6: The Last Thread
                </button>
              )}
              {hud.chapterId !== 7 && (
                <button onClick={() => runtime.current?.switchChapter(7)}>
                  Open World: Aeral
                </button>
              )}
            </div>
            <Link href="/">Return to TAPPYARD</Link>
          </div>
        </section>
      ) : hud.mode === 'complete' ? (
        <section className="mdr-scrim" data-testid="mdr-complete">
          <div className="mdr-panel">
            <div className="mdr-kicker">
              {hud.chapterId === 7 ? 'Open World · Harmony Restored' : `Chapter ${hud.chapterId} Complete`}
            </div>
            <h2>
              {hud.chapterId === 7
                ? 'Aeral Sky Archipelago United'
                : hud.chapterId === 6
                  ? 'A World Rewoven'
                  : hud.chapterId === 5
                    ? "The Keeper's Door Open"
                    : hud.chapterId === 4
                      ? 'Eye of the Storm Calmed'
                      : hud.chapterId === 3
                        ? 'Waters Flow Across the Works'
                        : hud.chapterId === 2
                          ? 'The Whispering Grove Revived'
                          : 'The Broken Path Restored'}
            </h2>
            <p>
              {hud.chapterId === 7
                ? `All ${hud.openBeaconsTotal} Biome Beacons glow and weave golden skybeams back to Workshop Plaza (${hud.openSparks}/${hud.openSparksTotal} Golden Sparks discovered). Keep roaming freely anytime!`
                : hud.chapterId === 6
                  ? 'Overloaded brass constraints yield to flexible living threads. Reunited survivors gather beneath Aeral’s golden skybeams in A World Rewoven. Ready to explore the Open World?'
                  : hud.chapterId === 5
                    ? 'Twin Vault links resonate and part the Keeper’s Door. Beyond the mist waits the Fractured Loom—and the final test of the Last Thread.'
                    : hud.chapterId === 4
                      ? 'Stranded travelers rest beside warm golden skybeams, and the truth of the old rigid Loom lies clear ahead. Chapter 5: The Sea of Memories awaits.'
                      : hud.chapterId === 3
                        ? 'The aqueduct sluices sing, village hearths glow warm, and the Keeper’s first memory lingers by the millwheel. Chapter 4: The Stormbound Isles awaits.'
                        : hud.chapterId === 2
                          ? 'Golden root filaments unite the hollows and canopy in warm living light. Even trees remember how to bend with the Loom. Chapter 3: The Forgotten Works awaits.'
                          : 'The fallen bridge holds fast, Pip travels at Milo’s side, and the Lantern Shrine shines across the islands. Chapter 2: The Whispering Grove awaits.'}
            </p>
            <button
              autoFocus
              className="mdr-primary"
              onClick={() => runtime.current?.setMode('playing')}
            >
              {hud.chapterId === 7
                ? 'Keep Exploring Open World'
                : hud.chapterId === 6
                  ? 'Explore Rewoven World'
                  : hud.chapterId === 5
                    ? 'Explore opened archive'
                    : hud.chapterId === 4
                      ? 'Explore calmed skyway'
                      : hud.chapterId === 3
                        ? 'Explore restored mill'
                        : hud.chapterId === 2
                          ? 'Explore revived grove'
                          : 'Explore restored shrine'}{' '}
              <ArrowRight size={16} />
            </button>
            <button onClick={() => runtime.current?.restart(true)}>
              {hud.chapterId === 7 ? 'Reset Open World' : `Replay Chapter ${hud.chapterId}`}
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
            ) : hud.chapterId === 3 ? (
              <button
                className="mdr-next-btn"
                onClick={() => runtime.current?.switchChapter(4, true)}
              >
                <Wind size={16} />
                Continue to Chapter 4: The Stormbound Isles
              </button>
            ) : hud.chapterId === 4 ? (
              <button
                className="mdr-next-btn"
                onClick={() => runtime.current?.switchChapter(5, true)}
              >
                <Waves size={16} />
                Continue to Chapter 5: The Sea of Memories
              </button>
            ) : hud.chapterId === 5 ? (
              <button
                className="mdr-next-btn"
                onClick={() => runtime.current?.switchChapter(6, true)}
              >
                <Sparkles size={16} />
                Continue to Chapter 6: The Last Thread
              </button>
            ) : hud.chapterId === 6 ? (
              <button
                className="mdr-next-btn"
                onClick={() => runtime.current?.switchChapter(7, true)}
              >
                <Compass size={16} />
                Continue in Open World: Aeral Archipelago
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
            {hud.chapterId === 7 && (
              <div className="mdr-open-stats" data-testid="mdr-open-stats">
                <span>
                  Sparks {hud.openSparks}/{hud.openSparksTotal}
                </span>
                <span>
                  Beacons {hud.openBeacons}/{hud.openBeaconsTotal}
                </span>
                <span>Lore {hud.openLore}/4</span>
              </div>
            )}
            {hasProgressInCurrent && (
              <button
                className="mdr-replay"
                onClick={() => {
                  runtime.current?.restart(true);
                  canvas.current?.focus();
                }}
              >
                {hud.chapterId === 7 ? 'Reset Open World' : `Replay Chapter ${hud.chapterId}`}{' '}
                <ArrowRight size={14} />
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
            {hud.tool !== null && hud.tool !== 'latch' && (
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
                  {hud.atOpenBeacon ? (
                    <Compass size={19} />
                  ) : hud.atOpenLore ? (
                    <BookOpen size={19} />
                  ) : hud.atOverloadClamp ? (
                    <Scissors size={19} />
                  ) : hud.atFlexRelay ? (
                    <Sparkles size={19} />
                  ) : hud.atArchiveSeal ? (
                    <KeyRound size={19} />
                  ) : hud.atTravelerShelter ? (
                    <Wind size={19} />
                  ) : hud.atMemoryStone ? (
                    <BookOpen size={19} />
                  ) : hud.atPowerConduit ? (
                    <Zap size={19} />
                  ) : hud.atSeedPedestal ? (
                    <Sprout size={19} />
                  ) : hud.chapterId === 5 ? (
                    <Waves size={19} />
                  ) : hud.chapterId === 4 ? (
                    <Wind size={19} />
                  ) : hud.chapterId === 3 ? (
                    <Droplets size={19} />
                  ) : (
                    <Sparkles size={19} />
                  )}
                  {interactLabel}
                </button>
              )}
              {hud.tool !== null && hud.tool !== 'latch' && (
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
