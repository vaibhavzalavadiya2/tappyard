'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Gem,
  Pause,
  Play,
  RotateCcw,
  Star,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { addRecentGameId, setGameBestScore } from '@/lib/highScores';
import { addWalletDiamonds } from '@/lib/wallet';
import { trackGameRunEnd, trackGameRunStart } from '@/lib/analytics';
import { PROFILE_SYNCED_EVENT } from '@/lib/syncEvents';
import { patangAssets } from '@/lib/games/patang/assets';
import { patangAudio } from '@/lib/games/patang/audio';
import { PATANG_CONFIG } from '@/lib/games/patang/config';
import { getPatangLevel, PATANG_LEVELS } from '@/lib/games/patang/levels';
import {
  clampPlayerTarget,
  createInitialSimulation,
  inPerfectZone,
  inZone,
  loadPatangStorage,
  markerAt,
  savePatangStorage,
  starsFor,
  stepPatangSimulation,
  totalPatangStars,
  triggerKheench,
} from '@/lib/games/patang/logic';
import { renderPatangScene } from '@/lib/games/patang/renderer';
import type {
  PatangAvailableAssets,
  PatangScreen,
  PatangSimulationState,
  PatangStorageV1,
} from '@/lib/games/patang/types';
import './Patang.css';

interface PatangClientProps {
  fontClassName?: string;
  availableAssets?: PatangAvailableAssets;
}

interface HudSnapshot {
  playerPct: number;
  duelLive: boolean;
  inSweetSpot: boolean;
  inPerfectCore: boolean;
  rivalsLeft: number;
  totalRivals: number;
  combo: number;
  score: number;
  cooldownPct: number;
  flashing: boolean;
}

function vibrateSafe(pattern: number | number[], reducedMotion: boolean): void {
  if (reducedMotion || typeof navigator === 'undefined' || !navigator.vibrate) return;
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  if (ua && !ua.hasBeenActive) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Gracefully ignore when browser disallows haptics
  }
}

export default function PatangClient({ fontClassName, availableAssets }: PatangClientProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [screen, setScreen] = useState<PatangScreen>('menu');
  const screenRef = useRef<PatangScreen>('menu');

  const [selectedLevelId, setSelectedLevelId] = useState<number>(PATANG_LEVELS[0].id);
  const selectedLevelIdRef = useRef<number>(PATANG_LEVELS[0].id);

  const [storage, setStorage] = useState<PatangStorageV1>(() => loadPatangStorage());
  const [muted, setMuted] = useState<boolean>(() => Boolean(loadPatangStorage().muted));
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const reducedMotionRef = useRef<boolean>(false);

  const [resultInfo, setResultInfo] = useState<{
    outcome: 'win' | 'lose';
    stars: 1 | 2 | 3;
    stringLeft: number;
    score: number;
    perfectPulls: number;
    diamondsEarned: number;
  } | null>(null);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  const [hud, setHud] = useState<HudSnapshot>({
    playerPct: 100,
    duelLive: false,
    inSweetSpot: false,
    inPerfectCore: false,
    rivalsLeft: 1,
    totalRivals: 1,
    combo: 0,
    score: 0,
    cooldownPct: 0,
    flashing: false,
  });

  const simRef = useRef<PatangSimulationState>(createInitialSimulation(PATANG_LEVELS[0]));
  const keysRef = useRef<Set<string>>(new Set());
  const dragPointerRef = useRef<number | null>(null);
  const wasInZoneRef = useRef<boolean>(false);
  const dprScaleRef = useRef<{ sx: number; sy: number }>({ sx: 1, sy: 1 });

  const currentLevel = getPatangLevel(selectedLevelId);

  const setScreenSync = useCallback((next: PatangScreen) => {
    screenRef.current = next;
    setScreen(next);
  }, []);

  // Configure optional [HUMAN] images & recorded sounds without 404 probes
  useEffect(() => {
    patangAssets.loadFromManifest(availableAssets);
    patangAudio.configureAssets(availableAssets);
  }, [availableAssets]);

  // Watch prefers-reduced-motion & sync pt.v1 on cloud sync
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const apply = () => {
      reducedMotionRef.current = mq.matches;
      setReducedMotion(mq.matches);
    };
    apply();
    mq.addEventListener?.('change', apply);

    const onSync = () => {
      const loaded = loadPatangStorage();
      setStorage(loaded);
      if (typeof loaded.muted === 'boolean') setMuted(loaded.muted);
    };
    window.addEventListener(PROFILE_SYNCED_EVENT, onSync);

    return () => {
      mq.removeEventListener?.('change', apply);
      window.removeEventListener(PROFILE_SYNCED_EVENT, onSync);
      patangAudio.stopWindLoop();
    };
  }, []);

  // ResizeObserver for sharp DPR-capped (<=2) logical 360x440 Canvas 2D
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, PATANG_CONFIG.MAX_DPR);
      const pw = Math.max(1, Math.round(rect.width * dpr));
      const ph = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
      dprScaleRef.current = {
        sx: pw / PATANG_CONFIG.LOGICAL_WIDTH,
        sy: ph / PATANG_CONFIG.LOGICAL_HEIGHT,
      };
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    window.addEventListener('resize', resize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, []);

  const syncHudFromSim = useCallback((sim: PatangSimulationState) => {
    const playerPct = Math.max(0, Math.round(sim.player.s));
    const duelLive = sim.duels.length > 0 && sim.outcome === 'none';
    const marker = markerAt(sim.clock, sim.level.speed);
    const inSweetSpot = duelLive && inZone(marker, sim.zoneCenter, sim.level.zone);
    const inPerfectCore = duelLive && inPerfectZone(marker, sim.zoneCenter, sim.level.zone);
    const rivalsLeft = sim.rivals.filter((r) => r.alive).length;
    const cooldownPct = Math.round(
      (sim.cooldown / PATANG_CONFIG.KHEENCH_COOLDOWN_SEC) * 100,
    );
    const flashing = sim.stringFlashTimer > 0;

    setHud((prev) => {
      if (
        prev.playerPct === playerPct &&
        prev.duelLive === duelLive &&
        prev.inSweetSpot === inSweetSpot &&
        prev.inPerfectCore === inPerfectCore &&
        prev.rivalsLeft === rivalsLeft &&
        prev.totalRivals === sim.rivals.length &&
        prev.combo === sim.combo &&
        prev.score === sim.score &&
        prev.cooldownPct === cooldownPct &&
        prev.flashing === flashing
      ) {
        return prev;
      }
      return {
        playerPct,
        duelLive,
        inSweetSpot,
        inPerfectCore,
        rivalsLeft,
        totalRivals: sim.rivals.length,
        combo: sim.combo,
        score: sim.score,
        cooldownPct,
        flashing,
      };
    });
  }, []);

  const openIntroForLevel = useCallback(
    (levelId: number) => {
      patangAudio.unlock();
      const lvl = getPatangLevel(levelId);
      selectedLevelIdRef.current = lvl.id;
      setSelectedLevelId(lvl.id);
      simRef.current = createInitialSimulation(lvl);
      setResultInfo(null);
      setCopiedShare(false);
      syncHudFromSim(simRef.current);
      setScreenSync('intro');
    },
    [setScreenSync, syncHudFromSim],
  );

  const startDuel = useCallback(() => {
    patangAudio.unlock();
    const lvl = getPatangLevel(selectedLevelIdRef.current);
    simRef.current = createInitialSimulation(lvl);
    setResultInfo(null);
    setCopiedShare(false);
    addRecentGameId('patang');
    trackGameRunStart('patang', { level: lvl.id });
    patangAudio.startWindLoop();
    syncHudFromSim(simRef.current);
    setScreenSync('playing');
  }, [setScreenSync, syncHudFromSim]);

  const finishLevel = useCallback(
    (outcome: 'win' | 'lose') => {
      patangAudio.stopWindLoop();
      const sim = simRef.current;
      const leftPct = Math.max(0, Math.round(sim.player.s));
      const stars = outcome === 'win' ? starsFor(leftPct) : 1;

      let diamondsEarned = 0;
      if (outcome === 'win') {
        const cur = loadPatangStorage();
        const prevBest = cur.best[sim.level.id] ?? 0;
        const nextBest = Math.max(prevBest, stars);
        const updated: PatangStorageV1 = {
          ...cur,
          best: { ...cur.best, [sim.level.id]: nextBest },
        };
        savePatangStorage(updated);
        setStorage(updated);
        setGameBestScore('patang', Math.max(totalPatangStars(updated), sim.score));
        diamondsEarned = prevBest === 0 ? stars * 2 + 2 : Math.max(0, nextBest - prevBest) * 2 + 1;
        if (diamondsEarned > 0) {
          addWalletDiamonds(diamondsEarned);
        }
      }

      setResultInfo({
        outcome,
        stars,
        stringLeft: leftPct,
        score: sim.score,
        perfectPulls: sim.perfectPulls,
        diamondsEarned,
      });
      trackGameRunEnd('patang', {
        level: sim.level.id,
        outcome,
        stars,
        string_left: leftPct,
        score: sim.score,
      });
      setScreenSync('result');
    },
    [setScreenSync],
  );

  const handleKheench = useCallback(() => {
    patangAudio.unlock();
    if (screenRef.current !== 'playing') return;
    const sim = simRef.current;
    const { acted, hit } = triggerKheench(sim);
    if (!acted) return;

    if (hit) {
      const kind =
        sim.lastPullKind === 'multi' || sim.lastPullKind === 'perfect'
          ? sim.lastPullKind
          : 'normal';
      patangAudio.playKheenchHit(kind, sim.combo);
      vibrateSafe(kind === 'normal' ? 18 : [22, 18, 22], reducedMotionRef.current);
    } else {
      patangAudio.playMiss();
      vibrateSafe([20, 30, 20], reducedMotionRef.current);
    }
    syncHudFromSim(sim);
  }, [syncHudFromSim]);

  const toggleMute = useCallback(() => {
    patangAudio.unlock();
    const next = !patangAudio.getMuted();
    patangAudio.setMuted(next);
    setMuted(next);
  }, []);

  // Auto-pause on tab hidden + keyboard controls (WASD/Arrows, Space, P/Esc, M)
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && screenRef.current === 'playing') {
        patangAudio.stopWindLoop();
        setScreenSync('paused');
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (screenRef.current === 'playing') {
          e.preventDefault();
          patangAudio.stopWindLoop();
          setScreenSync('paused');
        } else if (screenRef.current === 'paused') {
          e.preventDefault();
          patangAudio.startWindLoop();
          setScreenSync('playing');
        }
        return;
      }
      if (e.code === 'KeyM' && !e.repeat) {
        e.preventDefault();
        toggleMute();
        return;
      }

      if (screenRef.current !== 'playing') return;

      if (e.code === 'Space' || e.code === 'KeyK') {
        e.preventDefault();
        if (!e.repeat) handleKheench();
        return;
      }
      if (
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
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
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleKheench, setScreenSync, toggleMute]);

  // Main 60fps Canvas loop (active physics when playing, ambient festival breeze behind menus)
  useEffect(() => {
    let raf = 0;
    let lastTs = 0;

    const frame = (ts: number) => {
      raf = window.requestAnimationFrame(frame);
      const dt = lastTs ? Math.min(PATANG_CONFIG.MAX_DT, (ts - lastTs) / 1000) : 1 / 60;
      lastTs = ts;

      const sim = simRef.current;
      const mode = screenRef.current;

      if (mode === 'playing') {
        // Apply keyboard WASD / Arrow steering cleanly
        const keys = keysRef.current;
        let kx = 0;
        let ky = 0;
        if (keys.has('ArrowLeft') || keys.has('KeyA')) kx -= 1;
        if (keys.has('ArrowRight') || keys.has('KeyD')) kx += 1;
        if (keys.has('ArrowUp') || keys.has('KeyW')) ky -= 1;
        if (keys.has('ArrowDown') || keys.has('KeyS')) ky += 1;
        if (kx !== 0 || ky !== 0) {
          const len = Math.hypot(kx, ky) || 1;
          const speed = 235;
          sim.target = clampPlayerTarget(
            sim.target.x + (kx / len) * speed * dt,
            sim.target.y + (ky / len) * speed * dt,
          );
        }

        const prevCuts = sim.rivals.filter((r) => !r.alive).length;
        const ev = stepPatangSimulation(sim, dt);
        const nowCuts = sim.rivals.filter((r) => !r.alive).length;

        const nowDuelZone =
          sim.duels.length > 0 &&
          sim.outcome === 'none' &&
          inZone(markerAt(sim.clock, sim.level.speed), sim.zoneCenter, sim.level.zone);
        if (nowDuelZone && !wasInZoneRef.current) {
          const coreHit = inPerfectZone(
            markerAt(sim.clock, sim.level.speed),
            sim.zoneCenter,
            sim.level.zone,
          );
          patangAudio.playZoneTick(coreHit);
        }
        wasInZoneRef.current = nowDuelZone;

        if (ev.duelStarted) {
          patangAudio.playDuelCross();
        }
        if (ev.gustCaught) {
          patangAudio.playGustCatch();
          vibrateSafe(15, reducedMotionRef.current);
        }
        if (ev.cutsCount > 0 || nowCuts > prevCuts) {
          patangAudio.playRivalCut();
          vibrateSafe([25, 30, 45], reducedMotionRef.current);
        }
        if (ev.playerCut) {
          patangAudio.playPlayerCut();
          vibrateSafe([40, 45, 40], reducedMotionRef.current);
        }
        if (ev.enteredResult) {
          finishLevel(ev.enteredResult);
        }
        syncHudFromSim(sim);
      } else if (mode === 'menu' || mode === 'intro') {
        // Gentle idle festival motion behind UI cards
        sim.time += dt;
        for (const r of sim.rivals) {
          if (!r.alive) continue;
          const sp = r.spec;
          r.x = sp.hx + Math.cos(sim.time * sp.sp * 0.7 + sp.ph) * sp.ampx * 0.5;
          r.y = sp.hy + Math.sin(sim.time * sp.sp * 0.9 + sp.ph) * sp.ampy * 0.5;
        }
      }

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        const { sx, sy } = dprScaleRef.current;
        ctx.setTransform(sx, 0, 0, sy, 0, 0);
        renderPatangScene(ctx, sim, reducedMotionRef.current);
      }
    };

    raf = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(raf);
  }, [finishLevel, syncHudFromSim]);

  // Convert pointer coordinates into logical 360x440 target coordinates
  const mapPointerToTarget = (clientX: number, clientY: number, isTouch: boolean) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const r = canvas.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return;
    const lx = ((clientX - r.left) / r.width) * PATANG_CONFIG.LOGICAL_WIDTH;
    const ly = ((clientY - r.top) / r.height) * PATANG_CONFIG.LOGICAL_HEIGHT - (isTouch ? 18 : 0);
    simRef.current.target = clampPlayerTarget(lx, ly);
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    patangAudio.unlock();
    if (screenRef.current !== 'playing') return;
    if (e.pointerType === 'mouse' && e.button === 2) {
      e.preventDefault();
      handleKheench();
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    dragPointerRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    mapPointerToTarget(e.clientX, e.clientY, e.pointerType === 'touch');
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (screenRef.current !== 'playing') return;
    if (dragPointerRef.current !== e.pointerId) return;
    mapPointerToTarget(e.clientX, e.clientY, e.pointerType === 'touch');
  };

  const releaseCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragPointerRef.current !== e.pointerId) return;
    dragPointerRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}
  };

  const handleShare = async () => {
    if (!resultInfo) return;
    const starBar = '★'.repeat(resultInfo.stars) + '☆'.repeat(3 - resultInfo.stars);
    const txt = `Patang Duel ${currentLevel.id} (${currentLevel.name}) — KAI PO CHE! ${starBar} (${resultInfo.stringLeft}% string left) tappyard.com/games/patang`;
    try {
      await navigator.clipboard.writeText(txt);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      setCopiedShare(false);
    }
  };

  const nextLevelObj = PATANG_LEVELS.find((l) => l.id === currentLevel.id + 1);
  const totalEarnedStars = totalPatangStars(storage);

  return (
    <main
      ref={stageRef}
      className={`pt-root relative flex h-[calc(100dvh-3rem)] sm:h-[calc(100dvh-3.5rem)] w-full flex-col items-center justify-center overflow-hidden px-2 py-2 sm:py-3 ${fontClassName || ''}`}
      data-screen={screen}
    >
      {/* Centered 360x440 Logical Arena Card */}
      <div className="relative flex h-full w-full max-w-[440px] flex-col items-center justify-between gap-2">
        {/* Top Paper-and-Ink Compact HUD Strip */}
        <div className="flex w-full shrink-0 items-center justify-between gap-1.5 sm:gap-2 px-0.5 sm:px-1">
          <div className="flex items-center gap-1 rounded-full border-2 border-[#3b2a20] bg-[#fffaf0] px-2.5 sm:px-3 py-1 text-xs font-bold shadow-[0_3px_0_#3b2a20] shrink-0">
            <span className="sm:hidden">D{currentLevel.id}</span>
            <span className="hidden sm:inline">Duel {currentLevel.id}</span>
            <span className="text-[#e4572e]">·</span>
            <span className="max-w-[74px] sm:max-w-[115px] truncate">{currentLevel.name}</span>
          </div>

          <div
            className={`flex flex-1 min-w-[96px] max-w-[165px] items-center gap-1.5 rounded-full border-2 border-[#3b2a20] bg-[#fffaf0] px-2.5 py-1 text-xs font-bold shadow-[0_3px_0_#3b2a20] ${
              hud.flashing && !reducedMotion ? 'pt-string-flash' : ''
            }`}
            aria-label={`Manja string integrity ${hud.playerPct} percent`}
          >
            <span className="hidden sm:inline text-[10px] uppercase tracking-wide text-[#3b2a20]/75">String</span>
            <div className="h-2.5 flex-1 min-w-[44px] overflow-hidden rounded-full border border-[#3b2a20] bg-[#fff1d6]">
              <div
                className="h-full transition-all duration-100"
                style={{
                  width: `${hud.playerPct}%`,
                  background:
                    hud.playerPct >= 70
                      ? '#3a9d5d'
                      : hud.playerPct >= 40
                        ? '#f2a900'
                        : '#e4572e',
                }}
              />
            </div>
            <span className="w-8 text-right tabular-nums text-[11px]">{hud.playerPct}%</span>
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute sound' : 'Mute sound'}
              className="pt-btn flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-[#fffaf0] text-[#3b2a20] cursor-pointer"
            >
              {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
            </button>
            {(screen === 'playing' || screen === 'paused') && (
              <button
                type="button"
                onClick={() => {
                  if (screen === 'playing') {
                    patangAudio.stopWindLoop();
                    setScreenSync('paused');
                  } else {
                    patangAudio.startWindLoop();
                    setScreenSync('playing');
                  }
                }}
                aria-label={screen === 'paused' ? 'Resume game' : 'Pause game'}
                className="pt-btn flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-[#fffaf0] text-[#3b2a20] cursor-pointer"
              >
                {screen === 'paused' ? <Play size={15} /> : <Pause size={15} />}
              </button>
            )}
          </div>
        </div>

        {/* Main 9:11 Canvas Frame */}
        <div className="relative flex min-h-0 flex-1 w-full items-center justify-center">
          <div className="relative aspect-[360/440] h-full max-h-full max-w-full overflow-hidden rounded-2xl border-[3px] border-[#3b2a20] bg-[#72c5f2] shadow-[0_7px_0_#3b2a20,0_14px_30px_rgba(59,42,32,0.22)]">
            <canvas
              ref={canvasRef}
              data-testid="pt-canvas"
              className="block h-full w-full touch-none select-none cursor-crosshair"
              aria-label="Patang kite arena. Drag across the sky or use arrow keys to cross rival strings, then press KHEENCH, Right-Click, or Space."
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={releaseCanvasPointer}
              onPointerCancel={releaseCanvasPointer}
              onLostPointerCapture={releaseCanvasPointer}
              onContextMenu={(e) => e.preventDefault()}
            />

            {/* MENU OVERLAY */}
            {screen === 'menu' && (
              <div
                data-testid="pt-menu"
                className="absolute inset-0 z-20 flex flex-col justify-between bg-[#fff1d6]/72 backdrop-blur-[2px] p-4"
              >
                <div className="pt-card rounded-2xl p-3.5 text-center">
                  <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#3b2a20] bg-[#f2a900] px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider text-[#3b2a20]">
                    Uttarayan Rooftop Duels · 8 Stages
                  </div>
                  <h2 className="pt-display mt-1.5 text-3xl sm:text-4xl text-[#3b2a20]">PATANG</h2>
                  <p className="mt-1 text-xs font-semibold text-[#3b2a20]/80">
                    Cross strings · Hit Gold Core · Catch Thermals (+12%)
                  </p>
                </div>

                {/* Level Picker (8 handcrafted duels) */}
                <div className="pt-card flex flex-col gap-2 rounded-2xl p-3">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>Choose Rival Duel</span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#fff1d6] px-2 py-0.5 border border-[#3b2a20]">
                      <Star size={12} className="fill-[#f2a900] text-[#3b2a20]" />
                      {totalEarnedStars} / {PATANG_LEVELS.length * 3}
                    </span>
                  </div>
                  <div className="flex max-h-48 sm:max-h-52 flex-col gap-1.5 overflow-y-auto pr-0.5">
                    {PATANG_LEVELS.map((lvl) => {
                      const bestStars = storage.best[lvl.id] ?? 0;
                      const active = lvl.id === selectedLevelId;
                      return (
                        <button
                          key={lvl.id}
                          type="button"
                          data-testid={`pt-level-${lvl.id}`}
                          onClick={() => openIntroForLevel(lvl.id)}
                          className={`pt-btn flex items-center justify-between rounded-xl px-3 py-2 text-left text-xs cursor-pointer ${
                            active ? 'bg-[#ffe8b5]' : 'bg-[#fffaf0]'
                          }`}
                        >
                          <div className="min-w-0 pr-2">
                            <div className="font-bold text-[#3b2a20] truncate flex items-center gap-1.5">
                              <span>{lvl.id}. {lvl.name}</span>
                              {lvl.sky === 'dusk' && (
                                <span className="rounded bg-[#f97316]/20 px-1.5 py-0 text-[9px] font-extrabold uppercase text-[#b45309]">
                                  Sunset
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[#3b2a20]/70 truncate">
                              {lvl.who} · {lvl.rivals.length} {lvl.rivals.length === 1 ? 'kite' : 'kites'}
                            </div>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            {[1, 2, 3].map((idx) => (
                              <Star
                                key={idx}
                                size={14}
                                className={
                                  idx <= bestStars
                                    ? 'fill-[#f2a900] text-[#3b2a20]'
                                    : 'fill-transparent text-[#3b2a20]/30'
                                }
                              />
                            ))}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="pt-play-menu"
                  onClick={() => openIntroForLevel(selectedLevelId)}
                  className="pt-btn pt-display w-full rounded-2xl bg-[#e4572e] py-3 text-xl text-[#fffaf0] cursor-pointer"
                >
                  Fly Kite — Duel {selectedLevelId}
                </button>
              </div>
            )}

            {/* RIVAL SPEECH-BUBBLE INTRO CARD */}
            {screen === 'intro' && (
              <div
                data-testid="pt-intro"
                className="absolute inset-0 z-20 flex flex-col justify-between bg-[#3b2a20]/25 p-4 backdrop-blur-[1.5px]"
              >
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setScreenSync('menu')}
                    className="pt-btn rounded-full bg-[#fffaf0] px-3 py-1 text-xs font-bold cursor-pointer"
                  >
                    ← Rivals
                  </button>
                  <span className="rounded-full border-2 border-[#3b2a20] bg-[#fffaf0] px-3 py-0.5 text-xs font-bold">
                    {currentLevel.rivals.length}{' '}
                    {currentLevel.rivals.length === 1 ? 'Rival Kite' : 'Rival Kites'}
                  </span>
                </div>

                <div className="flex flex-col gap-3">
                  <div className="pt-bubble rounded-2xl p-4">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#e4572e]">
                      {currentLevel.who}
                    </div>
                    <h2 className="pt-display text-2xl text-[#3b2a20]">{currentLevel.name}</h2>
                    <p className="mt-1.5 text-sm font-medium leading-snug text-[#3b2a20]">
                      &ldquo;{currentLevel.line}&rdquo;
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-[11px] font-bold">
                    <div className="rounded-xl border-2 border-[#3b2a20] bg-[#fffaf0] px-2.5 py-2 text-center">
                      1. Drag sky / WASD to cross strings
                    </div>
                    <div className="rounded-xl border-2 border-[#3b2a20] bg-[#fffaf0] px-2.5 py-2 text-center">
                      2. Hit KHEENCH / Space in green zone
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  data-testid="pt-start-duel"
                  onClick={startDuel}
                  className="pt-btn pt-display w-full rounded-2xl bg-[#3a9d5d] py-3.5 text-xl text-[#fffaf0] cursor-pointer"
                >
                  Start Duel!
                </button>
              </div>
            )}

            {/* PAUSE OVERLAY */}
            {screen === 'paused' && (
              <div
                data-testid="pt-paused"
                className="absolute inset-0 z-20 flex items-center justify-center bg-[#3b2a20]/45 p-5 backdrop-blur-xs"
              >
                <div className="pt-card flex w-full max-w-[270px] flex-col items-center gap-3 rounded-2xl p-5 text-center">
                  <h2 className="pt-display text-3xl text-[#3b2a20]">PAUSED</h2>
                  <p className="text-xs font-semibold text-[#3b2a20]/80">
                    Duel {currentLevel.id}: {currentLevel.name}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      patangAudio.startWindLoop();
                      setScreenSync('playing');
                    }}
                    className="pt-btn w-full rounded-xl bg-[#3a9d5d] py-2.5 text-sm font-bold text-[#fffaf0] cursor-pointer"
                  >
                    Resume Duel
                  </button>
                  <button
                    type="button"
                    onClick={startDuel}
                    className="pt-btn flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#fff1d6] py-2 text-xs font-bold text-[#3b2a20] cursor-pointer"
                  >
                    <RotateCcw size={14} /> Restart Duel
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreenSync('menu')}
                    className="pt-btn w-full rounded-xl bg-[#fffaf0] py-2 text-xs font-bold text-[#3b2a20] cursor-pointer"
                  >
                    Choose Rival
                  </button>
                </div>
              </div>
            )}

            {/* RESULT CARD OVERLAY */}
            {screen === 'result' && resultInfo && (
              <div
                data-testid="pt-result"
                data-outcome={resultInfo.outcome}
                className="absolute inset-0 z-20 flex items-center justify-center bg-[#3b2a20]/45 p-4 backdrop-blur-xs"
              >
                <div className="pt-card flex w-full max-w-[300px] flex-col items-center gap-3 rounded-2xl p-5 text-center">
                  <div
                    className={`rounded-full border-2 border-[#3b2a20] px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider ${
                      resultInfo.outcome === 'win'
                        ? 'bg-[#f2a900] text-[#3b2a20]'
                        : 'bg-[#7b3f8c] text-[#fffaf0]'
                    }`}
                  >
                    {resultInfo.outcome === 'win' ? 'Victory on the Rooftop' : 'Manja Cut'}
                  </div>

                  <h2 className="pt-display text-3xl text-[#3b2a20]">
                    {resultInfo.outcome === 'win' ? 'KAI PO CHE!' : 'DUEL LOST'}
                  </h2>

                  {resultInfo.outcome === 'win' ? (
                    <>
                      <div className="flex items-center gap-2 py-1" aria-label={`${resultInfo.stars} out of 3 stars`}>
                        {[1, 2, 3].map((idx) => (
                          <Star
                            key={idx}
                            size={30}
                            style={{ animationDelay: `${(idx - 1) * 110}ms` }}
                            className={`pt-star-pop ${
                              idx <= resultInfo.stars
                                ? 'fill-[#f2a900] text-[#3b2a20]'
                                : 'fill-[#fff1d6] text-[#3b2a20]/35'
                            }`}
                          />
                        ))}
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] font-bold">
                        <span className="rounded-full bg-[#fff1d6] border border-[#3b2a20] px-2.5 py-0.5">
                          String: {resultInfo.stringLeft}%
                        </span>
                        <span className="rounded-full bg-[#fff1d6] border border-[#3b2a20] px-2.5 py-0.5">
                          Score: {resultInfo.score.toLocaleString()}
                        </span>
                        {resultInfo.perfectPulls > 0 && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-[#ffcf4d]/40 border border-[#3b2a20] px-2 py-0.5">
                            <Sparkles size={11} /> {resultInfo.perfectPulls} Perfect
                          </span>
                        )}
                        {resultInfo.diamondsEarned > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#3a9d5d] text-[#fffaf0] border border-[#3b2a20] px-2 py-0.5">
                            <Gem size={11} /> +{resultInfo.diamondsEarned}
                          </span>
                        )}
                      </div>
                      <div className="w-full rounded-xl border-2 border-[#3b2a20] bg-[#fff1d6] px-3 py-2.5 text-xs font-semibold italic text-[#3b2a20]">
                        {currentLevel.win}
                      </div>
                      <div className="flex w-full gap-2 pt-1">
                        {nextLevelObj ? (
                          <button
                            type="button"
                            data-testid="pt-next-level"
                            onClick={() => openIntroForLevel(nextLevelObj.id)}
                            className="pt-btn flex-1 rounded-xl bg-[#3a9d5d] py-2.5 text-sm font-bold text-[#fffaf0] cursor-pointer"
                          >
                            Next: Duel {nextLevelObj.id}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={startDuel}
                            className="pt-btn flex-1 rounded-xl bg-[#3a9d5d] py-2.5 text-sm font-bold text-[#fffaf0] cursor-pointer"
                          >
                            Fly Again
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={handleShare}
                          className="pt-btn flex items-center justify-center gap-1 rounded-xl bg-[#fffaf0] px-3 py-2.5 text-xs font-bold text-[#3b2a20] cursor-pointer"
                        >
                          {copiedShare ? <Check size={14} /> : <Copy size={14} />}
                          {copiedShare ? 'Copied' : 'Share'}
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <p className="text-xs font-semibold leading-relaxed text-[#3b2a20]/85">
                        Your string snapped before the final cut. Aim for the green zone — a mistimed KHEENCH costs 12% DHEEL.
                      </p>
                      <button
                        type="button"
                        data-testid="pt-retry"
                        onClick={startDuel}
                        className="pt-btn w-full rounded-xl bg-[#e4572e] py-2.5 text-sm font-bold text-[#fffaf0] cursor-pointer"
                      >
                        Retry Duel {currentLevel.id}
                      </button>
                    </>
                  )}

                  <button
                    type="button"
                    onClick={() => setScreenSync('menu')}
                    className="pt-btn w-full rounded-xl bg-[#fffaf0] py-2 text-xs font-bold text-[#3b2a20] cursor-pointer"
                  >
                    All Rivals
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Two-Thumb Control Deck */}
        <div className="flex w-full shrink-0 items-center justify-between gap-2.5 px-1 pb-0.5">
          <div className="flex flex-1 flex-col rounded-xl border-2 border-[#3b2a20] bg-[#fffaf0] px-3 py-1.5 text-[11px] font-bold shadow-[0_3px_0_#3b2a20]">
            <span className="text-[#e4572e]">
              {screen !== 'playing'
                ? 'Left thumb drags sky · Space / Right thumb pulls'
                : hud.duelLive
                  ? hud.inSweetSpot
                    ? 'NOW! Tap KHEENCH in green zone!'
                    : 'Strings crossed! Wait for the green bar…'
                  : `Move across ${hud.rivalsLeft === 1 ? 'rival string' : `${hud.rivalsLeft} rival strings`} to duel`}
            </span>
            <span className="text-[10px] font-semibold text-[#3b2a20]/70">
              {hud.combo > 0 ? `Combo x${hud.combo} · ` : ''}
              {hud.score > 0 ? `${hud.score.toLocaleString()} pts · ` : ''}
              Drag/WASD · Space / Right-Click = KHEENCH
            </span>
          </div>

          <button
            type="button"
            data-testid="pt-kheench"
            disabled={screen !== 'playing'}
            onPointerDown={(e) => {
              e.preventDefault();
              handleKheench();
            }}
            onClick={(e) => {
              if (e.detail === 0) handleKheench();
            }}
            className={`pt-kheench relative shrink-0 overflow-hidden rounded-2xl px-5 py-2 cursor-pointer disabled:opacity-55 ${
              screen === 'playing' && hud.duelLive ? 'pt-kheench-live' : ''
            } ${
              screen === 'playing' && hud.inSweetSpot
                ? hud.inPerfectCore
                  ? '!bg-[#3a9d5d] !text-[#fffaf0] ring-2 ring-[#ffcf4d]'
                  : '!bg-[#3a9d5d] !text-[#fffaf0]'
                : ''
            }`}
          >
            <span className="pt-display relative z-10 block text-lg leading-none">
              {screen === 'playing' && hud.inSweetSpot ? 'PULL NOW!' : 'KHEENCH!'}
            </span>
            <span className="relative z-10 mt-0.5 block text-[10px] font-bold uppercase tracking-wide opacity-90">
              {screen !== 'playing'
                ? 'Pull String'
                : !hud.duelLive
                  ? 'Cross String'
                  : hud.inPerfectCore
                    ? 'Gold Crit!'
                    : hud.inSweetSpot
                      ? 'Hit Green!'
                      : 'Wait Green'}
            </span>
            {hud.cooldownPct > 0 && screen === 'playing' && (
              <span
                className="absolute inset-y-0 left-0 bg-[#3b2a20]/20"
                style={{ width: `${hud.cooldownPct}%` }}
                aria-hidden="true"
              />
            )}
          </button>
        </div>
      </div>
    </main>
  );
}
