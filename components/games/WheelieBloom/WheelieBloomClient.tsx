'use client';

import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { HelpCircle, Pause, Play, RotateCcw, Share2, Volume2, VolumeX, X } from 'lucide-react';
import { trackGameRunEnd, trackGameRunStart } from '@/lib/analytics';
import { shareScoreChallenge } from '@/lib/challenge';
import {
  addRecentGameId,
  incrementGamePlayCount,
  setGameBestScore,
} from '@/lib/highScores';
import { WHEELIE_CONFIG } from '@/lib/games/wheelie-bloom/config';
import type { WheelieBloomHudSnapshot } from '@/lib/games/wheelie-bloom/types';
import { WheelieBloomEngine } from './engine/GameEngine';
import Garage, { RideProgress } from './Garage';
import { loadCareer } from '@/lib/games/wheelie-bloom/career';
import './WheelieBloom.css';

interface WheelieBloomClientProps {
  fontClassName?: string;
}

const INITIAL_HUD: WheelieBloomHudSnapshot = {
  mode: 'arcade',
  seed: 0,
  board: { arcade: [], daily: [] },
  career: loadCareer(), earnedXp: 0, day: '',
  fever: 0, feverLeft: 0, fevers: 0, bonusSeconds: 0, scorePulse: 0, rhythmStreak: 0, diamonds: 0, magnetLeft: 0, finale: false,
  phase: 'title',
  score: 0,
  bestScore: 0,
  isNewBest: false,
  timeLeft: WHEELIE_CONFIG.SESSION_DURATION_SEC,
  comboCount: 0,
  multiplier: 1,
  bestChain: 0,
  perfectHits: 0,
  accuracy: 0,
  launches: 0,
  hits: 0,
  totalGames: 0,
  muted: false,
  reducedMotion: false,
  screenShake: true,
  quality: 'high',
  tutorialStep: 0,
};

const RooftopRush = dynamic(() => import('./RooftopRush'), {
  ssr: false,
  loading: () => <main className="wb-stage grid place-items-center text-white">Loading Rooftop Rush…</main>,
});

export default function WheelieBloomClient({ fontClassName = '' }: WheelieBloomClientProps) {
  return <Suspense fallback={<main className="wb-stage grid place-items-center text-white">Loading Wheelie Bloom…</main>}>
    <ModeSwitch fontClassName={fontClassName} />
  </Suspense>;
}

function ModeSwitch({fontClassName}: {fontClassName: string}) {
  const query = useSearchParams();
  const [classic, setClassic] = useState(query.get('challenge') === '1');
  return classic ? <Classic fontClassName={fontClassName} onSwitch={() => setClassic(false)} /> :
    <RooftopRush fontClassName={fontClassName} onSwitch={() => setClassic(true)} />;
}

function Classic({ fontClassName, onSwitch }: { fontClassName: string; onSwitch: () => void }) {
  const stageRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<WheelieBloomEngine | null>(null);
  const [hud, setHud] = useState<WheelieBloomHudSnapshot>(INITIAL_HUD);
  const [helpOpen, setHelpOpen] = useState(false);
  const [garageOpen, setGarageOpen] = useState(false);

  const handleRunStart = useCallback(() => {
    addRecentGameId('wheelie-bloom');
    incrementGamePlayCount('wheelie-bloom');
    trackGameRunStart('wheelie-bloom');
  }, []);

  const handleRunEnd = useCallback(
    (res: { score: number; bestChain: number; perfectHits: number; accuracy: number; isNewBest: boolean }) => {
      if (res.score > 0) {
        setGameBestScore('wheelie-bloom', res.score);
      }
      trackGameRunEnd('wheelie-bloom', {
        score: res.score,
        best_chain: res.bestChain,
        perfect_hits: res.perfectHits,
        accuracy: res.accuracy,
      });
    },
    [],
  );

  useEffect(() => {
    const stage = stageRef.current;
    const canvas = canvasRef.current;
    if (!stage || !canvas) return;

    const engine = new WheelieBloomEngine(canvas, stage, {
      onHudUpdate: (next) => setHud(next),
      onRunStart: handleRunStart,
      onRunEnd: handleRunEnd,
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleRunEnd, handleRunStart]);

  const handleShare = () => {
    shareScoreChallenge({
      gameTitle: 'Wheelie Bloom',
      gameSlug: 'wheelie-bloom',
      score: hud.score,
      metric: 'pts',
    });
  };

  const isPlayingOrTut = hud.phase === 'playing' || hud.phase === 'tutorial';
  const showActiveHud = isPlayingOrTut || hud.phase === 'paused' || hud.phase === 'finale';
  const isFinalSeconds = hud.phase === 'playing' && hud.timeLeft <= 10;

  return (
    <main
      ref={stageRef}
      className={`wb-stage ${fontClassName}`}
      aria-label="Wheelie Bloom — Motorcycle Firework Arcade Game"
    >
      <canvas ref={canvasRef} className="wb-canvas" />

      {/* Minimal Top HUD Bar (Score | Timer | Controls) */}
      {showActiveHud && (
        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between px-3 pt-3 sm:px-6 sm:pt-4"
          style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
        >
          {/* Score & Best & Multiplier */}
          <div className="flex flex-col items-start">
            <div className="flex items-baseline gap-2.5">
              <span
                key={hud.scorePulse}
                className={`wb-display wb-poster-shadow text-3xl sm:text-4xl leading-none text-[#FFF0C5] inline-block ${
                  hud.scorePulse > 0 ? 'wb-score-pop' : ''
                }`}
                aria-label={`Score ${hud.score}`}
              >
                {hud.score.toLocaleString()}
              </span>
              {hud.comboCount >= 2 && (
                <span className="wb-display rounded-md bg-[#FFD34E] px-1.5 py-0.5 text-sm sm:text-base leading-none text-[#050F2B]">
                  {hud.multiplier}× pts
                </span>
              )}
              {hud.rhythmStreak >= 1 && (
                <span className="wb-display rounded-md bg-[#54ffaf] px-1.5 py-0.5 text-xs sm:text-sm leading-none text-[#050F2B]">
                  Rhythm
                </span>
              )}
            </div>
            <span className="wb-display mt-0.5 text-xs tracking-wider text-[#FFD34E]/85">
              Best {Math.max(hud.bestScore, hud.score).toLocaleString()}
            </span>
          </div>

          {/* Remaining Session Timer */}
          <div className="absolute left-1/2 flex -translate-x-1/2 flex-col items-center">
            {hud.phase === 'tutorial' ? (
              <span className="wb-display wb-hud-pill rounded-full px-3 py-1 text-xs sm:text-sm tracking-widest text-[#FFD34E]">
                Practice
              </span>
            ) : (
              <span
                className={`wb-display wb-poster-shadow text-3xl sm:text-4xl leading-none transition-colors ${
                  isFinalSeconds ? 'text-[#FF5966]' : 'text-[#FFF0C5]'
                }`}
                aria-label={`${hud.timeLeft} seconds left`}
              >
                {hud.timeLeft}
              </span>
            )}
          </div>

          {hud.tutorialStep === 3 && hud.phase !== 'finale' && (
            <div className="wb-power wb-display" data-active={hud.feverLeft > 0}>
              {hud.feverLeft ? 'Bloom Fever · 2× · ' + hud.feverLeft + 's' : hud.finale ? 'Grand finale' : 'Bloom Fever'}
              <div className="wb-meter">
                <div style={{ width: (hud.feverLeft ? hud.feverLeft / 8 * 100 : hud.fever) + '%' }} />
              </div>
              {hud.magnetLeft > 0 && <span>Magnet {hud.magnetLeft}s</span>}
            </div>
          )}
          {/* Sound + Pause Actions */}
          <div className="pointer-events-auto flex items-center gap-2" data-wb-ui="true">
            <button
              type="button"
              onClick={() => engineRef.current?.toggleMute()}
              className="wb-hud-pill flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95 cursor-pointer hover:border-[#FFD34E]/60"
              aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
            >
              {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.togglePause()}
              className="wb-hud-pill flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95 cursor-pointer hover:border-[#FFD34E]/60"
              aria-label={hud.phase === 'paused' ? 'Resume game' : 'Pause game'}
            >
              {hud.phase === 'paused' ? <Play className="h-4 w-4 fill-current" /> : <Pause className="h-4 w-4" />}
            </button>
          </div>
        </div>
      )}

      {/* START SCREEN — Full living midnight city scene, zero generic card blocking bike */}
      {hud.phase === 'title' && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-4 sm:p-7">
          {/* Top-right compact sound & help */}
          <div
            className="flex items-center justify-between"
            style={{ paddingTop: 'env(safe-area-inset-top)' }}
          >
            <div className="flex items-center">
              {hud.bestScore > 0 && (
                <span className="wb-display wb-hud-pill rounded-full px-3 py-1 text-xs sm:text-sm tracking-wider text-[#FFD34E]">
                  Best {hud.bestScore.toLocaleString()}
                </span>
              )}
            </div>
            <div className="pointer-events-auto flex items-center gap-2" data-wb-ui="true">
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="wb-hud-pill flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95 cursor-pointer hover:border-[#FFD34E]/60"
                aria-label="How to play"
              >
                <HelpCircle className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleMute()}
                className="wb-hud-pill flex h-10 w-10 items-center justify-center rounded-full transition active:scale-95 cursor-pointer hover:border-[#FFD34E]/60"
                aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
              >
                {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Bold Retro Poster Title Floating Directly in Open Sky */}
          <div className="wb-title-block mb-auto flex flex-col items-center text-center">
            <h2 className="wb-display wb-title-stroke flex flex-col leading-[0.86] tracking-tight">
              <span className="wb-title-line-1 text-[#FFF0C5]">WHEELIE</span>
              <span className="wb-title-line-2 text-[#FFD34E]">BLOOM</span>
            </h2>
            <p className="wb-display wb-poster-shadow wb-title-sub wb-pulse tracking-[0.14em] text-[#FFF0C5]">
              HOLD TO RIDE
            </p>
          </div>
          <div className="wb-dock" data-wb-ui="true">
            <button className="wb-control wb-display" onClick={onSwitch}>Rooftop Rush</button>
            <button className="wb-control wb-display" onClick={() => setGarageOpen(true)}>Garage &amp; missions</button>
          </div>
        </div>
      )}

      {garageOpen && <Garage hud={hud} close={() => setGarageOpen(false)}
        equip={(slot, i) => engineRef.current?.equip(slot, i)} />}

      {/* Compact How To Play Popover (Only when requested via ?) */}
      {helpOpen && (
        <div
          data-wb-help
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#050f2b]/80 p-4"
          data-wb-ui="true"
        >
          <div className="w-full max-w-sm rounded-2xl border-2 border-[#FFD34E]/45 bg-[#0b1634] p-5 text-[#FFF0C5] shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="wb-display text-2xl text-[#FFD34E]">How to Ride</h3>
              <button
                type="button"
                onClick={() => setHelpOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[#FFF0C5]/25 text-[#FFF0C5] cursor-pointer"
                aria-label="Close instructions"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="mt-3 space-y-2.5 text-sm leading-relaxed text-[#FFF0C5]/90">
              <li>
                <strong className="text-[#FFD34E]">1. Hold</strong> anywhere (or Space / W / Up) to pop a wheelie and charge height.
              </li>
              <li>
                <strong className="text-[#54ffaf]">2. Release on green.</strong> Center the ring for a Perfect hit. Land a full wheelie on target for +75.
              </li>
              <li>
                <strong className="text-[#FFD34E]">3. Chain stars</strong> in one shot. Hit consecutive shots to multiply points up to 5×.
              </li>
            </ol>
            <p className="mt-3 text-xs leading-relaxed text-[#9df6df]">
              Fill Bloom Fever for 8s of double points. Green adds 3s, purple pulls in stars, red blasts a wider area. Collect diamonds for your garage.
            </p>
            <button
              type="button"
              onClick={() => {
                setHelpOpen(false);
                engineRef.current?.showInstructionsReplay();
              }}
              className="wb-display mt-4 w-full rounded-xl bg-[#FFD34E] py-2.5 text-lg tracking-wider text-[#050F2B] transition active:scale-95 cursor-pointer"
            >
              Start Practice Ride
            </button>
          </div>
        </div>
      )}

      {/* PAUSE OVERLAY */}
      {hud.phase === 'paused' && (
        <div
          className="absolute inset-0 z-20 flex items-center justify-center bg-[#050f2b]/78 p-4"
          data-wb-ui="true"
        >
          <div className="w-full max-w-xs rounded-2xl border-2 border-[#FFD34E]/45 bg-[#0b1634] p-5 text-center text-[#FFF0C5] shadow-2xl">
            <h2 className="wb-display text-3xl text-[#FFD34E]">Paused</h2>

            <div className="mt-4 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.togglePause()}
                className="wb-display flex w-full items-center justify-center gap-2 rounded-xl bg-[#FFD34E] py-3 text-xl tracking-wider text-[#050F2B] transition active:scale-95 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                Resume
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.startRun(true)}
                className="wb-display flex w-full items-center justify-center gap-2 rounded-xl border border-[#FFF0C5]/30 bg-[#132146] py-2.5 text-lg tracking-wider text-[#FFF0C5] transition active:scale-95 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
                Restart
              </button>
            </div>

            {/* Settings Grid */}
            <div className="mt-4 grid grid-cols-2 gap-2 text-xs font-semibold">
              <button
                type="button"
                onClick={() => engineRef.current?.toggleMute()}
                className="rounded-lg border border-[#FFF0C5]/20 bg-[#132146] py-2 text-[#FFF0C5] cursor-pointer"
              >
                Sound: {hud.muted ? 'Off' : 'On'}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleScreenShake()}
                className="rounded-lg border border-[#FFF0C5]/20 bg-[#132146] py-2 text-[#FFF0C5] cursor-pointer"
              >
                Shake: {hud.screenShake ? 'On' : 'Off'}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.toggleReducedMotion()}
                className="rounded-lg border border-[#FFF0C5]/20 bg-[#132146] py-2 text-[#FFF0C5] cursor-pointer"
              >
                Motion: {hud.reducedMotion ? 'Calm' : 'Full'}
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.cycleQuality()}
                className="rounded-lg border border-[#FFF0C5]/20 bg-[#132146] py-2 uppercase text-[#FFF0C5] cursor-pointer"
              >
                FX: {hud.quality}
              </button>
            </div>

            <button
              type="button"
              onClick={() => engineRef.current?.showInstructionsReplay()}
              className="mt-3 text-xs font-semibold text-[#FFD34E]/85 hover:text-[#FFD34E] underline underline-offset-4 cursor-pointer"
            >
              Replay Guided First Shots
            </button>
          </div>
        </div>
      )}

      {/* RESULTS OVERLAY */}
      {hud.phase === 'gameover' && (
        <div
          className="absolute inset-0 z-20 flex items-center justify-center bg-[#050f2b]/76 p-4"
          data-wb-ui="true"
        >
          <div className="w-full max-w-sm rounded-2xl border-2 border-[#FFD34E]/55 bg-[#0b1634]/95 p-5 sm:p-6 text-center text-[#FFF0C5] shadow-2xl">
            {hud.isNewBest && (
              <span className="wb-display inline-block rounded-full bg-[#FFD34E] px-3 py-0.5 text-xs tracking-widest text-[#050F2B]">
                New Personal Best!
              </span>
            )}
            <p className="wb-display mt-2 text-xs tracking-[0.2em] text-[#FFF0C5]/70">Final Score</p>
            <h2 className="wb-display wb-poster-shadow mt-0.5 text-6xl leading-none text-[#FFD34E]">
              {hud.score.toLocaleString()}
            </h2>

            <RideProgress hud={hud} />
            <dl className="mt-3 grid grid-cols-2 gap-2.5 text-left">
              <div className="rounded-xl border border-[#FFF0C5]/15 bg-[#132146]/80 px-3 py-2">
                <dt className="text-[11px] uppercase tracking-wider text-[#FFF0C5]/65">Personal Best</dt>
                <dd className="wb-display text-2xl leading-tight text-[#FFF0C5]">
                  {hud.bestScore.toLocaleString()}
                </dd>
              </div>
              <div className="rounded-xl border border-[#FFF0C5]/15 bg-[#132146]/80 px-3 py-2">
                <dt className="text-[11px] uppercase tracking-wider text-[#FFF0C5]/65">Best Chain</dt>
                <dd className="wb-display text-2xl leading-tight text-[#36D7B5]">{hud.bestChain} {hud.bestChain === 1 ? 'star' : 'stars'}</dd>
              </div>
              <div className="rounded-xl border border-[#FFF0C5]/15 bg-[#132146]/80 px-3 py-2">
                <dt className="text-[11px] uppercase tracking-wider text-[#FFF0C5]/65">Perfect Hits</dt>
                <dd className="wb-display text-2xl leading-tight text-[#FFD34E]">{hud.perfectHits}</dd>
              </div>
              <div className="rounded-xl border border-[#FFF0C5]/15 bg-[#132146]/80 px-3 py-2">
                <dt className="text-[11px] uppercase tracking-wider text-[#FFF0C5]/65">Accuracy</dt>
                <dd className="wb-display text-2xl leading-tight text-[#FFF0C5]">{hud.accuracy}%</dd>
              </div>
            </dl>

            <button
              type="button"
              onClick={() => engineRef.current?.startRun(true)}
              className="wb-display mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#FFD34E] py-3.5 text-2xl tracking-wider text-[#050F2B] transition hover:brightness-105 active:scale-[0.98] cursor-pointer"
            >
              <RotateCcw className="h-5 w-5" />
              Ride Again
            </button>

            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <button className="wb-control wb-display col-span-2" onClick={() => setGarageOpen(true)}>Garage &amp; missions</button>
              <button
                type="button"
                onClick={handleShare}
                className="wb-display flex items-center justify-center gap-1.5 rounded-xl border border-[#FFF0C5]/28 bg-[#132146] py-2.5 text-base tracking-wider text-[#FFF0C5] transition active:scale-95 cursor-pointer"
              >
                <Share2 className="h-4 w-4" />
                Share Score
              </button>
              <Link
                href="/"
                className="wb-display flex items-center justify-center rounded-xl border border-[#FFF0C5]/28 bg-[#132146] py-2.5 text-base tracking-wider text-[#FFF0C5] transition active:scale-95"
              >
                All Games
              </Link>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
