'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { popAudio } from '@/lib/pop-cascade/audio';
import { AIM_MAX_X, AIM_MIN_X, ROUNDS } from '@/lib/pop-cascade/constants';
import { canPop, clamp, drop, pick, pop, reroll } from '@/lib/pop-cascade/sim';
import type { RelicId, RunPhase, RunState } from '@/lib/pop-cascade/types';
import { addRecentGameId, incrementGamePlayCount, setGameBestScore } from '@/lib/highScores';
import { trackGameRunEnd, trackGameRunStart } from '@/lib/analytics';
import { Pause, Volume2, VolumeX } from 'lucide-react';
import DraftOverlay from './overlays/Draft';
import EndOverlay from './overlays/End';
import MenuOverlay from './overlays/Menu';
import PauseOverlay from './overlays/Pause';
import { type ActiveOverlay, useGameLoop } from './useGameLoop';
import { useSave } from './useSave';
import './PopCascade.css';

interface PopCascadeGameProps {
  fontClassName?: string;
}

export default function PopCascadeGame({ fontClassName }: PopCascadeGameProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [overlay, setOverlay] = useState<ActiveOverlay>('menu');
  const overlayRef = useRef<ActiveOverlay>('menu');
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isNewBest, setIsNewBest] = useState(false);
  const [overlaySnapshot, setOverlaySnapshot] = useState<RunState | null>(null);
  const [phase, setPhase] = useState<RunPhase>('aim');

  const aimingPointerRef = useRef<number | null>(null);

  const { save, toggleSound, recordRunEnd } = useSave();

  const setOverlaySync = useCallback((next: ActiveOverlay) => {
    overlayRef.current = next;
    setOverlay(next);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => setReducedMotion(mq.matches);
    apply();
    mq.addEventListener?.('change', apply);
    return () => mq.removeEventListener?.('change', apply);
  }, []);

  const { runRef, transformRef, keysRef, startNewRun } = useGameLoop({
    canvasRef,
    activeOverlay: overlay,
    reducedMotion,
    onPhaseChange: setPhase,
    onPhaseOverlay: (nextOverlay, run) => {
      setOverlaySnapshot({
        ...run,
        relics: { ...run.relics },
        offer: [...run.offer],
        stats: { ...run.stats },
      });
      setOverlaySync(nextOverlay);
    },
    onRunEnded: (run) => {
      const won = run.state === 'won';
      const roundsCleared = won ? ROUNDS : Math.max(0, run.round - 1);
      const beatBest =
        roundsCleared > save.bestRound || run.stats.bestDrop > save.bestDrop;
      setIsNewBest(beatBest);
      setGameBestScore('pop-cascade', run.stats.bestDrop);
      recordRunEnd(roundsCleared, run.stats.bestDrop, won);
      trackGameRunEnd('pop-cascade', {
        round: run.round,
        bestDrop: run.stats.bestDrop,
        drops: run.stats.drops,
        won: won ? 1 : 0,
      });
    },
  });

  const handleStartRun = useCallback(() => {
    popAudio.unlock();
    setIsNewBest(false);
    startNewRun();
    addRecentGameId('pop-cascade');
    incrementGamePlayCount('pop-cascade');
    trackGameRunStart('pop-cascade');
    setOverlaySync(null);
  }, [setOverlaySync, startNewRun]);

  const handlePickRelic = useCallback(
    (id: RelicId) => {
      popAudio.unlock();
      const run = runRef.current;
      if (!pick(run, id)) return;
      if (run.state === 'won') {
        const beatBest =
          ROUNDS > save.bestRound || run.stats.bestDrop > save.bestDrop;
        setIsNewBest(beatBest);
        setGameBestScore('pop-cascade', run.stats.bestDrop);
        recordRunEnd(ROUNDS, run.stats.bestDrop, true);
        trackGameRunEnd('pop-cascade', {
          round: ROUNDS,
          bestDrop: run.stats.bestDrop,
          drops: run.stats.drops,
          won: 1,
        });
        setOverlaySnapshot({
          ...run,
          relics: { ...run.relics },
          offer: [...run.offer],
          stats: { ...run.stats },
        });
        setOverlaySync('end');
      } else {
        setOverlaySync(null);
      }
    },
    [recordRunEnd, runRef, save.bestDrop, save.bestRound, setOverlaySync],
  );

  const handleReroll = useCallback(() => {
    popAudio.unlock();
    const run = runRef.current;
    if (reroll(run)) {
      setOverlaySnapshot({
        ...run,
        relics: { ...run.relics },
        offer: [...run.offer],
        stats: { ...run.stats },
      });
    }
  }, [runRef]);

  // Auto-pause on tab hidden or window blur, plus keyboard controls
  useEffect(() => {
    const clearAndPause = () => {
      keysRef.current.clear();
      aimingPointerRef.current = null;
      if (overlayRef.current === null && runRef.current.state !== 'won' && runRef.current.state !== 'dead') {
        setOverlaySync('pause');
      }
    };

    const onVisibility = () => {
      if (document.hidden) clearAndPause();
    };
    const onBlur = () => {
      clearAndPause();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (overlayRef.current === null) {
          e.preventDefault();
          keysRef.current.clear();
          setOverlaySync('pause');
        } else if (overlayRef.current === 'pause') {
          e.preventDefault();
          setOverlaySync(null);
        }
        return;
      }

      if (overlayRef.current !== null) return;

      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (e.repeat) return;
        popAudio.unlock();
        const run = runRef.current;
        if (run.state === 'aim') {
          drop(run, run.aimX);
        } else if (run.state === 'fly' && canPop(run)) {
          pop(run);
        }
        return;
      }

      if (
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'KeyA' ||
        e.code === 'KeyD'
      ) {
        e.preventDefault();
        keysRef.current.add(e.code);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      keysRef.current.delete(e.code);
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [keysRef, runRef, setOverlaySync]);

  // Convert client X -> logical 360 board X
  const mapClientX = (clientX: number): number => {
    const canvas = canvasRef.current;
    if (!canvas) return 180;
    const rect = canvas.getBoundingClientRect();
    const { sc, ox } = transformRef.current;
    const localX = clientX - rect.left - ox;
    return clamp(localX / Math.max(0.01, sc), AIM_MIN_X, AIM_MAX_X);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    popAudio.unlock();
    if (overlayRef.current !== null) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;

    const run = runRef.current;
    if (run.state === 'fly') {
      if (canPop(run)) pop(run);
      return;
    }

    if (run.state === 'aim') {
      const lx = mapClientX(e.clientX);
      run.aimX = lx;
      if (e.pointerType === 'mouse') {
        drop(run, lx);
      } else {
        aimingPointerRef.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {}
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (overlayRef.current !== null) return;
    const run = runRef.current;
    if (run.state !== 'aim') return;

    if (e.pointerType === 'mouse') {
      run.aimX = mapClientX(e.clientX);
    } else if (aimingPointerRef.current === e.pointerId) {
      run.aimX = mapClientX(e.clientX);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (aimingPointerRef.current !== e.pointerId) return;
    aimingPointerRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}
    if (overlayRef.current !== null) return;
    const run = runRef.current;
    if (run.state === 'aim') {
      drop(run, mapClientX(e.clientX));
    }
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (aimingPointerRef.current === e.pointerId) {
      aimingPointerRef.current = null;
    }
  };

  return (
    <main
      className={`pc-root relative flex h-[calc(100dvh-3rem)] sm:h-[calc(100dvh-3.5rem)] w-full flex-col items-center justify-center overflow-hidden px-2 py-1.5 ${fontClassName || ''}`}
      data-game="pop-cascade"
      data-overlay={overlay ?? 'none'}
      data-phase={phase}
    >
      {/* Unified Night-Arcade Cabinet Top Bar */}
      <div className="flex w-full max-w-[440px] shrink-0 items-center justify-between gap-2 pb-1.5">
        <div className="flex w-full items-center justify-between rounded-2xl border-2 border-[#5a35a0] bg-[#24103f]/90 px-3 py-1.5 shadow-[0_4px_0_#0d0620]">
          <span className="pc-display text-base sm:text-lg text-[#fff6ff] tracking-wide">
            POP <span className="text-[#ff5fc8]">CASCADE</span>
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="pc-sound"
              aria-pressed={save.sound}
              aria-label={save.sound ? 'Mute sound' : 'Unmute sound'}
              onClick={toggleSound}
              className="flex min-h-[32px] min-w-[32px] items-center gap-1.5 rounded-full border-2 border-[#0d0620] bg-[#33185a] px-2.5 py-0.5 text-xs font-bold text-[#fff6ff] shadow-[0_2px_0_#0d0620] cursor-pointer hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38e8ff]"
            >
              {save.sound ? (
                <Volume2 className="h-3.5 w-3.5 text-[#38e8ff]" />
              ) : (
                <VolumeX className="h-3.5 w-3.5 text-[#b9a2e0]" />
              )}
              <span className="pc-display hidden sm:inline tracking-wide">
                {save.sound ? 'SOUND' : 'MUTED'}
              </span>
            </button>

            {overlay === null && (
              <button
                type="button"
                data-testid="pc-pause-btn"
                aria-label="Pause game"
                onClick={() => setOverlaySync('pause')}
                className="flex min-h-[32px] min-w-[32px] items-center gap-1.5 rounded-full border-2 border-[#0d0620] bg-[#33185a] px-2.5 py-0.5 text-xs font-bold text-[#fff6ff] shadow-[0_2px_0_#0d0620] cursor-pointer hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38e8ff]"
              >
                <Pause className="h-3.5 w-3.5 text-[#ff5fc8]" />
                <span className="pc-display hidden sm:inline tracking-wide">PAUSE</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Centered Responsive 9:16 Game Viewport */}
      <div className="relative flex min-h-0 flex-1 w-full max-w-[440px] items-center justify-center">
        <div className="relative aspect-[360/640] h-full max-h-full max-w-full overflow-hidden rounded-2xl border-[3px] border-[#5a35a0] bg-[#120a24] shadow-[0_14px_38px_rgba(13,6,32,0.85)]">
          <canvas
            ref={canvasRef}
            data-testid="pc-canvas"
            className="block h-full w-full touch-none select-none cursor-crosshair"
            aria-label="Pop Cascade pachinko board. Drag or move mouse to aim, release or click to drop gumball, tap or press Space to pop lit pegs."
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            onLostPointerCapture={handlePointerCancel}
          />

          {overlay === 'menu' && <MenuOverlay save={save} onPlay={handleStartRun} />}

          {overlay === 'draft' && overlaySnapshot && (
            <DraftOverlay
              run={overlaySnapshot}
              gold={overlaySnapshot.gold}
              round={overlaySnapshot.round}
              offer={overlaySnapshot.offer}
              onPick={handlePickRelic}
              onReroll={handleReroll}
            />
          )}

          {overlay === 'end' && overlaySnapshot && (
            <EndOverlay
              run={overlaySnapshot}
              isNewBest={isNewBest}
              onPlayAgain={handleStartRun}
              onMenu={() => setOverlaySync('menu')}
            />
          )}

          {overlay === 'pause' && (
            <PauseOverlay
              onResume={() => setOverlaySync(null)}
              onQuit={() => setOverlaySync('menu')}
            />
          )}
        </div>
      </div>
    </main>
  );
}
