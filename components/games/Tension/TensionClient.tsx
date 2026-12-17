'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Gem,
  Heart,
  Home,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { addRecentGameId, incrementGamePlayCount, setGameBestScore } from '@/lib/highScores';
import { trackGameRunEnd, trackGameRunStart } from '@/lib/analytics';
import { triggerHaptic } from '@/lib/haptics';
import { notifyLocalDataChanged, PROFILE_SYNCED_EVENT } from '@/lib/syncEvents';
import { addWalletDiamonds } from '@/lib/wallet';
import { tensionAudio } from '@/lib/games/tension/audio';
import { BALL_SPECS, TENSION_CONFIG } from '@/lib/games/tension/config';
import {
  advanceBallStep,
  checkRibbonCatch,
  checkTargetHit,
  clamp,
  clampPull,
  clampRibbonX,
  computeLaunchVelocity,
  computeShotPoints,
  createDefaultTensionStorage,
  createRibbon,
  getCaughtBallPosition,
  loadTensionStorage,
  saveTensionStorage,
  spawnFallingBall,
  spawnTargetForElapsed,
  stepRibbonSpring,
  stepTargetMotion,
} from '@/lib/games/tension/physics';
import { renderTensionScene } from '@/lib/games/tension/renderer';
import type {
  BallVariant,
  RibbonState,
  RoundStats,
  TensionBall,
  TensionFloatingCallout,
  TensionParticle,
  TensionScreen,
  TensionStorageV1,
  TensionTarget,
} from '@/lib/games/tension/types';
import './Tension.css';

interface TensionClientProps {
  fontClassName?: string;
}

interface EngineState {
  ribbon: RibbonState;
  ball: TensionBall | null;
  target: TensionTarget | null;
  particles: TensionParticle[];
  callouts: TensionFloatingCallout[];
  nextBallId: number;
  score: number;
  lives: number;
  combo: number;
  bestComboRun: number;
  timeRemaining: number;
  elapsedSec: number;
  shotsFired: number;
  hits: number;
  perfectHits: number;
  wallBounceHits: number;
  recoveries: number;
  timeSec: number;
  hitStopTimer: number;
  dangerFlashTimer: number;
  screenShakeTimer: number;
  respawnDelayTimer: number;
  stuckFlightTimer: number;
  isPulling: boolean;
  activePointerId: number | null;
  pullOriginX: number;
  pullOriginY: number;
  tutorialStep: 1 | 2 | 3 | null;
}

function makeInitialEngine(): EngineState {
  return {
    ribbon: createRibbon(),
    ball: null,
    target: null,
    particles: [],
    callouts: [],
    nextBallId: 1,
    score: 0,
    lives: TENSION_CONFIG.GAMEPLAY.startingLives,
    combo: 0,
    bestComboRun: 0,
    timeRemaining: TENSION_CONFIG.GAMEPLAY.roundDurationSec,
    elapsedSec: 0,
    shotsFired: 0,
    hits: 0,
    perfectHits: 0,
    wallBounceHits: 0,
    recoveries: 0,
    timeSec: 0,
    hitStopTimer: 0,
    dangerFlashTimer: 0,
    screenShakeTimer: 0,
    respawnDelayTimer: 0,
    stuckFlightTimer: 0,
    isPulling: false,
    activePointerId: null,
    pullOriginX: 0,
    pullOriginY: 0,
    tutorialStep: null,
  };
}

export default function TensionClient({ fontClassName = '' }: TensionClientProps) {
  const [screen, setScreen] = useState<TensionScreen>('start');
  const [storage, setStorage] = useState<TensionStorageV1>(createDefaultTensionStorage);
  const [muted, setMuted] = useState<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [roundStats, setRoundStats] = useState<RoundStats | null>(null);

  const [hud, setHud] = useState({
    score: 0,
    lives: TENSION_CONFIG.GAMEPLAY.startingLives as number,
    timeLeftCeil: TENSION_CONFIG.GAMEPLAY.roundDurationSec as number,
    combo: 0,
    ballVariant: 'normal' as BallVariant,
  });

  const stageRef = useRef<HTMLElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engRef = useRef<EngineState>(makeInitialEngine());
  const screenRef = useRef<TensionScreen>('start');
  const storageRef = useRef<TensionStorageV1>(createDefaultTensionStorage());
  const reducedMotionRef = useRef<boolean>(false);
  const keysHeldRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    storageRef.current = storage;
  }, [storage]);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      const loaded = loadTensionStorage();
      setStorage(loaded);
      storageRef.current = loaded;
      setMuted(tensionAudio.getMuted() || loaded.muted);

      if (
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
      ) {
        setReducedMotion(true);
        reducedMotionRef.current = true;
      }
    });

    const onFs = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    const onSync = () => {
      const next = loadTensionStorage();
      setStorage(next);
      storageRef.current = next;
    };
    document.addEventListener('fullscreenchange', onFs);
    window.addEventListener(PROFILE_SYNCED_EVENT, onSync);
    return () => {
      active = false;
      document.removeEventListener('fullscreenchange', onFs);
      window.removeEventListener(PROFILE_SYNCED_EVENT, onSync);
    };
  }, []);

  const syncHudFromEngine = useCallback(() => {
    const e = engRef.current;
    const nextCeil = Math.max(0, Math.ceil(e.timeRemaining));
    const nextVariant = e.ball?.variant ?? 'normal';
    setHud((prev) => {
      if (
        prev.score === e.score &&
        prev.lives === e.lives &&
        prev.timeLeftCeil === nextCeil &&
        prev.combo === e.combo &&
        prev.ballVariant === nextVariant
      ) {
        return prev;
      }
      return {
        score: e.score,
        lives: e.lives,
        timeLeftCeil: nextCeil,
        combo: e.combo,
        ballVariant: nextVariant,
      };
    });
  }, []);

  const spawnBurst = useCallback((x: number, y: number, color: string, count: number, ring = false) => {
    const e = engRef.current;
    if (ring) {
      e.particles.push({
        x,
        y,
        vx: 0,
        vy: 0,
        size: 28,
        color,
        life: 0,
        maxLife: 0.34,
        gravity: 0,
        ring: true,
      });
    }
    if (reducedMotionRef.current) return;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const spd = 75 + Math.random() * 145;
      e.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: 3.5 + Math.random() * 3.5,
        color,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.25,
        gravity: 220,
      });
    }
  }, []);

  const pushCallout = useCallback(
    (text: string, x: number, y: number, color: string, scale = 1, subtext?: string) => {
      engRef.current.callouts.push({
        text,
        subtext,
        x,
        y,
        color,
        life: 0,
        maxLife: 0.85,
        scale,
      });
    },
    []
  );

  const finishRound = useCallback((endReason: 'time' | 'lives') => {
    const e = engRef.current;
    const cur = storageRef.current;
    const accuracyPct =
      e.shotsFired > 0 ? Math.round((e.hits / e.shotsFired) * 100) : 0;
    const isNewBest = e.score > cur.bestScore && e.score > 0;
    const bestScore = isNewBest ? e.score : cur.bestScore;

    const diamondsEarned =
      TENSION_CONFIG.DIAMONDS.roundFinish +
      (isNewBest ? TENSION_CONFIG.DIAMONDS.newBestBonus : 0);

    const nextStorage: TensionStorageV1 = {
      ...cur,
      bestScore,
      bestAccuracy: Math.max(cur.bestAccuracy, accuracyPct),
      bestCombo: Math.max(cur.bestCombo, e.bestComboRun),
      totalGames: cur.totalGames + 1,
      tutorialDone: true,
    };

    setStorage(nextStorage);
    storageRef.current = nextStorage;
    saveTensionStorage(nextStorage);
    setGameBestScore(TENSION_CONFIG.SLUG, bestScore);
    addWalletDiamonds(diamondsEarned);
    notifyLocalDataChanged('score');
    notifyLocalDataChanged('wallet');

    if (isNewBest) {
      tensionAudio.playNewBest();
    }

    setRoundStats({
      score: e.score,
      bestScore,
      isNewBest,
      shotsFired: e.shotsFired,
      hits: e.hits,
      perfectHits: e.perfectHits,
      wallBounceHits: e.wallBounceHits,
      recoveries: e.recoveries,
      bestCombo: e.bestComboRun,
      accuracyPct,
      endReason,
      diamondsEarned,
    });
    trackGameRunEnd('tension', {
      score: e.score,
      reason: endReason,
      best_combo: e.bestComboRun,
    });
    setScreen('results');
    screenRef.current = 'results';
  }, []);

  const startCompetitiveRound = useCallback(() => {
    tensionAudio.unlock();
    tensionAudio.playButtonClick();
    const fresh = makeInitialEngine();
    fresh.target = spawnTargetForElapsed(0, null);
    fresh.ball = spawnFallingBall(1, 0);
    fresh.nextBallId = 2;
    engRef.current = fresh;
    setRoundStats(null);
    setScreen('playing');
    screenRef.current = 'playing';
    syncHudFromEngine();
    addRecentGameId(TENSION_CONFIG.SLUG);
    incrementGamePlayCount(TENSION_CONFIG.SLUG);
    trackGameRunStart('tension', { mode: 'competitive' });
  }, [syncHudFromEngine]);

  const startTutorial = useCallback(() => {
    tensionAudio.unlock();
    tensionAudio.playButtonClick();
    const fresh = makeInitialEngine();
    fresh.tutorialStep = 1;
    fresh.target = {
      x: TENSION_CONFIG.ARENA.width * 0.5,
      y: 170,
      baseX: TENSION_CONFIG.ARENA.width * 0.5,
      baseY: 170,
      r: 34,
      vx: 0,
      vy: 0,
      movePhase: 0,
      moveAmpX: 0,
      moveAmpY: 0,
      moveFreq: 0,
      pulseTimer: 0.25,
    };
    fresh.ball = {
      id: 1,
      variant: 'normal',
      x: 245,
      y: 80,
      vx: 0,
      vy: 72,
      r: 13,
      phase: 'falling',
      wallBounces: 0,
      wasLaunched: false,
      reachedLowDanger: false,
      catchAwardedOnSpawn: false,
      recoveryAwardedThisFlight: false,
      squashTimer: 0,
      trail: [],
    };
    fresh.nextBallId = 2;
    engRef.current = fresh;
    setRoundStats(null);
    setScreen('tutorial');
    screenRef.current = 'tutorial';
    syncHudFromEngine();
  }, [syncHudFromEngine]);

  const handlePlayClick = useCallback(() => {
    if (!storageRef.current.tutorialDone) {
      startTutorial();
    } else {
      startCompetitiveRound();
    }
  }, [startCompetitiveRound, startTutorial]);

  const skipTutorialToGame = useCallback(() => {
    const next = { ...storageRef.current, tutorialDone: true };
    setStorage(next);
    storageRef.current = next;
    saveTensionStorage(next);
    startCompetitiveRound();
  }, [startCompetitiveRound]);

  const handleToggleMute = useCallback(() => {
    tensionAudio.unlock();
    const nextMuted = !muted;
    setMuted(nextMuted);
    tensionAudio.setMuted(nextMuted);
  }, [muted]);

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement && stageRef.current?.requestFullscreen) {
        await stageRef.current.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial on unsupported browsers
    }
  }, []);

  const releaseCaughtBall = useCallback(() => {
    const e = engRef.current;
    e.isPulling = false;
    e.activePointerId = null;
    const ball = e.ball;
    if (!ball || ball.phase !== 'caught') return;

    if (e.ribbon.pullY < TENSION_CONFIG.PHYSICS.minLaunchPullY) {
      // Insufficient pull -> settle safely without launching
      e.ribbon.pullX = 0;
      e.ribbon.pullY = 0;
      return;
    }

    const pos = getCaughtBallPosition(e.ribbon, ball.variant);
    const vel = computeLaunchVelocity(e.ribbon.pullX, e.ribbon.pullY, ball.variant);
    const tensionRatio = clamp(e.ribbon.pullY / TENSION_CONFIG.PHYSICS.maxPullY, 0, 1);

    ball.x = pos.x;
    ball.y = pos.y;
    ball.vx = vel.vx;
    ball.vy = vel.vy;
    ball.phase = 'flying';
    ball.wasLaunched = true;
    ball.wallBounces = 0;
    ball.reachedLowDanger = false;
    ball.recoveryAwardedThisFlight = false;
    ball.squashTimer = 0.12;
    ball.trail = [];

    // Trigger elastic recoil overshoot + harmonic wave ripple
    e.ribbon.recoilY = e.ribbon.pullY * 0.42;
    e.ribbon.recoilVy = -420 - tensionRatio * 340;
    e.ribbon.rippleAmp = 6 + tensionRatio * 8;
    e.ribbon.ripplePhase = 0;
    e.ribbon.pullX = 0;
    e.ribbon.pullY = 0;
    e.shotsFired += 1;

    if (screenRef.current === 'tutorial') {
      e.tutorialStep = 3;
    }

    tensionAudio.playSnapLaunch(tensionRatio);
    try {
      triggerHaptic('medium');
    } catch {
      // ignore
    }
  }, []);

  const eventToArenaCoords = (ev: React.PointerEvent<HTMLCanvasElement>): { lx: number; ly: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      lx: ((ev.clientX - rect.left) / rect.width) * TENSION_CONFIG.ARENA.width,
      ly: ((ev.clientY - rect.top) / rect.height) * TENSION_CONFIG.ARENA.height,
    };
  };

  const handlePointerDown = useCallback(
    (ev: React.PointerEvent<HTMLCanvasElement>) => {
      if (screenRef.current !== 'playing' && screenRef.current !== 'tutorial') return;
      tensionAudio.unlock();
      ev.preventDefault();
      const pt = eventToArenaCoords(ev);
      if (!pt) return;

      try {
        ev.currentTarget.setPointerCapture(ev.pointerId);
      } catch {
        // ignore if unsupported
      }

      const e = engRef.current;
      e.activePointerId = ev.pointerId;

      if (e.ball && e.ball.phase === 'caught') {
        e.isPulling = true;
        e.pullOriginX = pt.lx;
        e.pullOriginY = pt.ly;
        if (screenRef.current === 'tutorial' && e.tutorialStep === 1) {
          e.tutorialStep = 2;
        }
      } else {
        e.ribbon.x = clampRibbonX(pt.lx, e.ribbon.width);
      }
    },
    []
  );

  const handlePointerMove = useCallback((ev: React.PointerEvent<HTMLCanvasElement>) => {
    if (screenRef.current !== 'playing' && screenRef.current !== 'tutorial') return;
    const pt = eventToArenaCoords(ev);
    if (!pt) return;
    const e = engRef.current;

    if (e.isPulling && e.activePointerId === ev.pointerId && e.ball?.phase === 'caught') {
      const { pullX, pullY } = clampPull(pt.lx - e.pullOriginX, pt.ly - e.pullOriginY);
      e.ribbon.pullX = pullX;
      e.ribbon.pullY = pullY;
      tensionAudio.updateStretchTension(pullY / TENSION_CONFIG.PHYSICS.maxPullY);
      if (
        screenRef.current === 'tutorial' &&
        e.tutorialStep === 2 &&
        pullY >= TENSION_CONFIG.PHYSICS.minLaunchPullY
      ) {
        e.tutorialStep = 3;
      }
      return;
    }

    // Move ribbon horizontally when not actively stretching
    if (ev.pointerType === 'mouse' || e.activePointerId === ev.pointerId) {
      e.ribbon.x = clampRibbonX(pt.lx, e.ribbon.width);
    }
  }, []);

  const handlePointerUp = useCallback(
    (ev: React.PointerEvent<HTMLCanvasElement>) => {
      const e = engRef.current;
      if (e.activePointerId !== ev.pointerId) return;
      try {
        if (ev.currentTarget.hasPointerCapture(ev.pointerId)) {
          ev.currentTarget.releasePointerCapture(ev.pointerId);
        }
      } catch {
        // ignore
      }
      if (e.isPulling) {
        releaseCaughtBall();
      } else {
        e.activePointerId = null;
      }
    },
    [releaseCaughtBall]
  );

  const handlePointerCancel = useCallback((ev: React.PointerEvent<HTMLCanvasElement>) => {
    const e = engRef.current;
    if (e.activePointerId === ev.pointerId) {
      e.isPulling = false;
      e.activePointerId = null;
      e.ribbon.pullX = 0;
      e.ribbon.pullY = 0;
    }
  }, []);

  // Keyboard controls + Auto-pause on tab switch
  useEffect(() => {
    const onVis = () => {
      if (document.hidden && screenRef.current === 'playing') {
        engRef.current.isPulling = false;
        engRef.current.activePointerId = null;
        setScreen('paused');
        screenRef.current = 'paused';
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
      const k = ev.key.toLowerCase();
      keysHeldRef.current.add(k);

      if (k === 'm') {
        ev.preventDefault();
        handleToggleMute();
      } else if (k === 'p' || k === 'escape') {
        if (screenRef.current === 'playing') {
          ev.preventDefault();
          setScreen('paused');
          screenRef.current = 'paused';
        } else if (screenRef.current === 'paused') {
          ev.preventDefault();
          setScreen('playing');
          screenRef.current = 'playing';
        }
      } else if (k === 'r' && (screenRef.current === 'playing' || screenRef.current === 'paused' || screenRef.current === 'results')) {
        ev.preventDefault();
        startCompetitiveRound();
      } else if ((k === ' ' || k === 'enter') && (screenRef.current === 'playing' || screenRef.current === 'tutorial')) {
        if (engRef.current.ball?.phase === 'caught') {
          ev.preventDefault();
          releaseCaughtBall();
        }
      }
    };
    const onKeyUp = (ev: KeyboardEvent) => {
      keysHeldRef.current.delete(ev.key.toLowerCase());
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleToggleMute, releaseCaughtBall, startCompetitiveRound]);

  // Main Fixed-Timestep Physics & Canvas 2D Render Loop
  const isCanvasVisible =
    screen === 'tutorial' || screen === 'playing' || screen === 'paused' || screen === 'results';

  useEffect(() => {
    if (!isCanvasVisible) return;
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const syncCanvasDpr = () => {
      const rect = wrap.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const { width: LW, height: LH, maxDpr } = TENSION_CONFIG.ARENA;
      const scale = Math.min(rect.width / LW, rect.height / LH);
      canvas.style.width = `${Math.max(180, Math.floor(LW * scale))}px`;
      canvas.style.height = `${Math.max(320, Math.floor(LH * scale))}px`;

      const dpr = Math.min(maxDpr, window.devicePixelRatio || 1);
      const tw = Math.round(LW * dpr);
      const th = Math.round(LH * dpr);
      if (canvas.width !== tw || canvas.height !== th) {
        canvas.width = tw;
        canvas.height = th;
      }
    };

    syncCanvasDpr();
    const ro = new ResizeObserver(syncCanvasDpr);
    ro.observe(wrap);

    let rafId = 0;
    let prevMs = performance.now();
    let accum = 0;
    let hudSyncAccum = 0;

    const stepSimulation = (dt: number) => {
      const e = engRef.current;
      const isTut = screenRef.current === 'tutorial';

      // Keyboard movement / stretching
      const keys = keysHeldRef.current;
      const moveDir =
        (keys.has('arrowright') || keys.has('d') ? 1 : 0) -
        (keys.has('arrowleft') || keys.has('a') ? 1 : 0);
      if (e.ball?.phase === 'caught' && (keys.has('arrowdown') || keys.has('s'))) {
        e.isPulling = true;
        e.ribbon.pullY = clamp(e.ribbon.pullY + 190 * dt, 0, TENSION_CONFIG.PHYSICS.maxPullY);
        e.ribbon.pullX = clamp(
          e.ribbon.pullX + moveDir * 170 * dt,
          -TENSION_CONFIG.PHYSICS.maxPullX,
          TENSION_CONFIG.PHYSICS.maxPullX
        );
        tensionAudio.updateStretchTension(e.ribbon.pullY / TENSION_CONFIG.PHYSICS.maxPullY);
      } else if (moveDir !== 0 && !e.isPulling) {
        e.ribbon.x = clampRibbonX(e.ribbon.x + moveDir * 290 * dt, e.ribbon.width);
      }

      // Countdown timer (competitive mode only)
      if (!isTut) {
        e.elapsedSec += dt;
        e.timeRemaining = Math.max(0, e.timeRemaining - dt);
        if (e.timeRemaining <= 0) {
          finishRound('time');
          return;
        }
      }

      // Target motion
      if (e.target) {
        stepTargetMotion(e.target, dt);
      }

      // Elastic ribbon spring
      stepRibbonSpring(e.ribbon, dt, e.isPulling);

      // Respawn delay after scoring or losing a ball
      if (!e.ball && e.respawnDelayTimer > 0) {
        e.respawnDelayTimer = Math.max(0, e.respawnDelayTimer - dt);
        if (e.respawnDelayTimer === 0) {
          e.ball = spawnFallingBall(e.nextBallId++, isTut ? 0 : e.elapsedSec);
        }
      }

      const ball = e.ball;
      if (!ball) return;

      if (ball.squashTimer > 0) ball.squashTimer = Math.max(0, ball.squashTimer - dt);

      if (ball.phase === 'caught') {
        const pos = getCaughtBallPosition(e.ribbon, ball.variant);
        ball.x = pos.x;
        ball.y = pos.y;
        return;
      }

      const prevY = ball.y;
      const stepRes = advanceBallStep(ball, ball.variant, dt);

      // Wall / Ceiling bounce audio + spark
      if (stepRes.hitLeftWall || stepRes.hitRightWall || stepRes.hitCeiling) {
        const spd = Math.hypot(ball.vx, ball.vy);
        tensionAudio.playWallBounce(spd);
        spawnBurst(ball.x, ball.y, TENSION_CONFIG.PALETTE.secondaryAccent, 4);
      }

      // Track trail
      if (!reducedMotionRef.current && ball.phase === 'flying') {
        ball.trail.push({ x: ball.x, y: ball.y });
        if (ball.trail.length > 9) ball.trail.shift();
      }

      // Track if ball dropped into low danger zone during recovery
      if (ball.wasLaunched && ball.y >= TENSION_CONFIG.PHYSICS.nearMissThresholdY) {
        ball.reachedLowDanger = true;
      }

      // Guard against zero-velocity stall
      if (Math.hypot(ball.vx, ball.vy) < 12 && ball.y < e.ribbon.y) {
        e.stuckFlightTimer += dt;
        if (e.stuckFlightTimer > 1.2) {
          ball.vy += 120;
          e.stuckFlightTimer = 0;
        }
      } else {
        e.stuckFlightTimer = 0;
      }

      // Target collision check (while in flight or falling)
      if (e.target && ball.wasLaunched) {
        const hitRes = checkTargetHit(ball, e.target);
        if (hitRes.hit) {
          if (isTut) {
            tensionAudio.playTargetHit(2, true, false);
            spawnBurst(e.target.x, e.target.y, TENSION_CONFIG.PALETTE.success, 14, true);
            pushCallout('NICE SNAP!', e.target.x, e.target.y - 16, TENSION_CONFIG.PALETTE.success, 1.15);
            const nextStore = { ...storageRef.current, tutorialDone: true };
            setStorage(nextStore);
            storageRef.current = nextStore;
            saveTensionStorage(nextStore);
            setTimeout(() => {
              if (screenRef.current === 'tutorial') {
                startCompetitiveRound();
              }
            }, 650);
            e.ball = null;
            return;
          }

          const { points, nextCombo } = computeShotPoints({
            perfect: hitRes.perfect,
            wallBounces: ball.wallBounces,
            combo: e.combo,
          });
          e.score += points;
          e.combo = nextCombo;
          e.bestComboRun = Math.max(e.bestComboRun, nextCombo);
          e.hits += 1;
          if (hitRes.perfect) {
            e.perfectHits += 1;
            e.hitStopTimer = TENSION_CONFIG.PHYSICS.hitStopPerfectSec;
          }
          if (ball.wallBounces > 0) {
            e.wallBounceHits += 1;
          }

          const color = hitRes.perfect
            ? TENSION_CONFIG.PALETTE.primaryBall
            : TENSION_CONFIG.PALETTE.success;
          const label = hitRes.perfect
            ? `PERFECT +${points}`
            : ball.wallBounces > 0
              ? `BANK +${points}`
              : `+${points}`;
          const sub = nextCombo >= 2 ? `${nextCombo}x COMBO` : undefined;

          pushCallout(label, e.target.x, e.target.y - 12, color, hitRes.perfect ? 1.15 : 1.0, sub);
          spawnBurst(
            e.target.x,
            e.target.y,
            color,
            hitRes.perfect ? 16 : 10,
            true
          );
          tensionAudio.playTargetHit(nextCombo, hitRes.perfect, ball.wallBounces > 0);
          try {
            triggerHaptic(hitRes.perfect ? 'success' : 'light');
          } catch {
            // ignore
          }

          e.target = spawnTargetForElapsed(e.elapsedSec, e.target);
          e.ball = null;
          e.respawnDelayTimer = 0.22;
          syncHudFromEngine();
          return;
        }
      }

      // Check ribbon catch
      if (checkRibbonCatch(ball, prevY, e.ribbon)) {
        ball.phase = 'caught';
        ball.vx = 0;
        ball.vy = 0;
        ball.squashTimer = 0.14;
        ball.trail = [];
        const spec = BALL_SPECS[ball.variant];
        e.ribbon.recoilY = 12 * spec.ribbonSagScale;
        e.ribbon.recoilVy = 110 * spec.ribbonSagScale;
        e.ribbon.rippleAmp = 4.5 * spec.ribbonSagScale;

        // Continuous touch support: if pointer is already held down while sliding, anchor pull right here!
        if (e.activePointerId !== null) {
          e.isPulling = true;
          e.pullOriginX = ball.x;
          e.pullOriginY = e.ribbon.y;
        }

        if (isTut && e.tutorialStep === 1) {
          e.tutorialStep = 2;
        }

        if (!isTut) {
          if (!ball.catchAwardedOnSpawn) {
            ball.catchAwardedOnSpawn = true;
            e.score += TENSION_CONFIG.GAMEPLAY.points.catch;
            pushCallout(
              `+${TENSION_CONFIG.GAMEPLAY.points.catch}`,
              ball.x,
              e.ribbon.y - 26,
              TENSION_CONFIG.PALETTE.text,
              0.88
            );
          } else if (
            ball.wasLaunched &&
            ball.reachedLowDanger &&
            !ball.recoveryAwardedThisFlight
          ) {
            ball.recoveryAwardedThisFlight = true;
            e.recoveries += 1;
            e.score += TENSION_CONFIG.GAMEPLAY.points.nearMissRecovery;
            pushCallout(
              `SAVED +${TENSION_CONFIG.GAMEPLAY.points.nearMissRecovery}`,
              ball.x,
              e.ribbon.y - 28,
              TENSION_CONFIG.PALETTE.secondaryAccent,
              1.0
            );
            tensionAudio.playRecovery();
          }
        }

        tensionAudio.playCatch(ball.variant);
        try {
          triggerHaptic('light');
        } catch {
          // ignore
        }
        syncHudFromEngine();
        return;
      }

      // Ball fell below danger floor -> Lose life (or reset ball in tutorial)
      if (ball.y - ball.r > TENSION_CONFIG.ARENA.dangerFloorY) {
        tensionAudio.playBallLost();
        e.dangerFlashTimer = 0.25;
        e.screenShakeTimer = 0.16;
        e.isPulling = false;
        e.activePointerId = null;

        if (isTut) {
          e.ball = spawnFallingBall(e.nextBallId++, 0);
          e.ball.vy = 72;
          return;
        }

        e.combo = 0;
        e.lives = Math.max(0, e.lives - 1);
        pushCallout('MISSED', ball.x, TENSION_CONFIG.ARENA.dangerFloorY - 22, TENSION_CONFIG.PALETTE.danger, 1.0);
        e.ball = null;

        if (e.lives <= 0) {
          syncHudFromEngine();
          finishRound('lives');
          return;
        }
        e.respawnDelayTimer = 0.36;
        syncHudFromEngine();
      }
    };

    const tick = (nowMs: number) => {
      const rawDt = Math.max(0, (nowMs - prevMs) / 1000);
      prevMs = nowMs;
      const frameDt = Math.min(TENSION_CONFIG.PHYSICS.maxFrameDt, rawDt);

      const e = engRef.current;
      e.timeSec += frameDt;

      if (screenRef.current === 'playing' || screenRef.current === 'tutorial') {
        if (e.dangerFlashTimer > 0) e.dangerFlashTimer = Math.max(0, e.dangerFlashTimer - frameDt);
        if (e.screenShakeTimer > 0) e.screenShakeTimer = Math.max(0, e.screenShakeTimer - frameDt);

        for (let i = e.particles.length - 1; i >= 0; i--) {
          const p = e.particles[i];
          p.life += frameDt;
          p.x += p.vx * frameDt;
          p.y += p.vy * frameDt;
          p.vy += p.gravity * frameDt;
          if (p.life >= p.maxLife) e.particles.splice(i, 1);
        }

        for (let i = e.callouts.length - 1; i >= 0; i--) {
          e.callouts[i].life += frameDt;
          e.callouts[i].y -= 26 * frameDt;
          if (e.callouts[i].life >= e.callouts[i].maxLife) e.callouts.splice(i, 1);
        }

        if (e.hitStopTimer > 0) {
          e.hitStopTimer = Math.max(0, e.hitStopTimer - frameDt);
        } else {
          accum += frameDt;
          const fixedDt = TENSION_CONFIG.PHYSICS.fixedDt;
          while (accum >= fixedDt) {
            accum -= fixedDt;
            stepSimulation(fixedDt);
            if (screenRef.current !== 'playing' && screenRef.current !== 'tutorial') break;
          }
        }

        hudSyncAccum += frameDt;
        if (hudSyncAccum >= 0.1) {
          hudSyncAccum = 0;
          syncHudFromEngine();
        }
      }

      const dpr = canvas.width / TENSION_CONFIG.ARENA.width;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderTensionScene(ctx, {
        ribbon: e.ribbon,
        ball: e.ball,
        target: e.target,
        particles: e.particles,
        callouts: e.callouts,
        combo: e.combo,
        timeSec: e.timeSec,
        isPulling: e.isPulling,
        dangerFlashTimer: e.dangerFlashTimer,
        screenShakeTimer: e.screenShakeTimer,
        reducedMotion: reducedMotionRef.current,
        showPullHint: Boolean(
          e.ball &&
            e.ball.phase === 'caught' &&
            e.shotsFired === 0 &&
            e.ribbon.pullY < TENSION_CONFIG.PHYSICS.minLaunchPullY
        ),
        tutorialStep: screenRef.current === 'tutorial' ? e.tutorialStep : null,
      });
      ctx.restore();

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [finishRound, isCanvasVisible, pushCallout, spawnBurst, startCompetitiveRound, syncHudFromEngine]);

  const activeSpec = BALL_SPECS[hud.ballVariant];

  return (
    <div className={`bg-[#14182b] text-[#f8fafc] ${fontClassName}`}>
      <section
        ref={stageRef}
        id="game-stage"
        aria-label="TENSION physics arcade stage"
        className="tn-root relative flex h-[calc(100dvh-3rem)] sm:h-[calc(100dvh-3.5rem)] w-full items-center justify-center overflow-hidden pb-[env(safe-area-inset-bottom)]"
      >
        <div className="mx-auto flex h-full w-full max-w-5xl items-center justify-center gap-6 px-3 py-2 sm:px-6 sm:py-3">
          {/* Desktop Left Context Panel (optional records & ball guide) */}
          <aside className="hidden lg:flex w-60 flex-col gap-3">
            <div className="tn-card p-4">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#5de2d0]">
                <Trophy className="h-4 w-4" />
                <span>Personal Best</span>
              </div>
              <div className="tn-font-title mt-1.5 text-3xl text-[#ffd166] tabular-nums">
                {storage.bestScore.toLocaleString()}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-[#94a3b8]">
                <div className="tn-pill px-2.5 py-1.5">
                  <div className="text-[10px] uppercase">Accuracy</div>
                  <div className="font-extrabold text-[#f8fafc]">{storage.bestAccuracy}%</div>
                </div>
                <div className="tn-pill px-2.5 py-1.5">
                  <div className="text-[10px] uppercase">Best Combo</div>
                  <div className="font-extrabold text-[#f8fafc]">x{Math.max(1, storage.bestCombo)}</div>
                </div>
              </div>
            </div>

            <div className="tn-card p-4 text-xs text-[#94a3b8] space-y-2">
              <div className="font-extrabold uppercase tracking-wider text-[#f8fafc]">
                Ball Weights
              </div>
              <div><span className="font-bold text-[#ffd166]">Standard:</span> Balanced arc</div>
              <div><span className="font-bold text-[#f59e0b]">Heavy:</span> Deeper sag, slower launch</div>
              <div><span className="font-bold text-[#5de2d0]">Light:</span> Fast snap, higher float</div>
              <div><span className="font-bold text-[#f472b6]">Bouncy:</span> Strong wall rebounds</div>
            </div>
          </aside>

          {/* Center Portrait Arena Column */}
          <div className="relative flex h-full w-full max-w-[420px] flex-col items-center justify-between gap-2">
            {/* START SCREEN */}
            {screen === 'start' && (
              <div className="flex h-full w-full flex-col items-center justify-between py-2">
                <div className="flex w-full items-center justify-between">
                  <div className="tn-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#ffd166]">
                    <Trophy className="h-3.5 w-3.5" />
                    <span>Best: {storage.bestScore.toLocaleString()}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleToggleMute}
                      aria-label={muted ? 'Unmute TENSION audio' : 'Mute TENSION audio'}
                      className="tn-btn tn-pill flex h-9 w-9 items-center justify-center"
                    >
                      {muted ? <VolumeX className="h-4 w-4 text-[#ff647c]" /> : <Volume2 className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={startTutorial}
                      className="tn-btn tn-pill inline-flex items-center gap-1.5 px-3 py-2 text-xs"
                    >
                      <BookOpen className="h-3.5 w-3.5 text-[#5de2d0]" />
                      <span>Tutorial</span>
                    </button>
                  </div>
                </div>

                {/* Title & Tactile Toy Illustration */}
                <div className="tn-card flex w-full flex-col items-center p-6 text-center">
                  <span className="rounded-full bg-[#a78bfa]/20 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-[#a78bfa]">
                    60s Precision Physics
                  </span>
                  <h2 className="tn-font-title mt-3 text-5xl font-bold tracking-tight text-[#f8fafc]">
                    TENSION
                  </h2>
                  <p className="mt-1.5 text-sm font-bold text-[#5de2d0]">
                    {TENSION_CONFIG.TAGLINE}
                  </p>

                  <svg viewBox="0 0 240 112" className="mt-5 w-full max-w-[230px]" aria-hidden="true">
                    <circle cx="120" cy="24" r="18" fill="rgba(93,226,208,0.14)" stroke="#5DE2D0" strokeWidth="3" />
                    <circle cx="120" cy="24" r="7" fill="#FFD166" />
                    <path d="M120 78 Q120 52 120 44" stroke="rgba(248,250,252,0.55)" strokeWidth="2.5" strokeDasharray="3 5" />
                    <path d="M46 72 Q120 116 194 72" fill="none" stroke="#A78BFA" strokeWidth="6.5" strokeLinecap="round" />
                    <circle cx="46" cy="72" r="5" fill="#F8FAFC" />
                    <circle cx="194" cy="72" r="5" fill="#F8FAFC" />
                    <circle cx="120" cy="84" r="11" fill="#FFD166" />
                    <circle cx="116" cy="80" r="2.6" fill="rgba(255,255,255,0.6)" />
                  </svg>

                  <p className="mt-3 text-xs leading-relaxed text-[#94a3b8]">
                    Slide the elastic ribbon to catch falling balls, pull downward to build launch tension, and snap into the target ring.
                  </p>
                </div>

                <button
                  type="button"
                  data-testid="tn-play-btn"
                  onClick={handlePlayClick}
                  className="tn-btn flex w-full items-center justify-center gap-2.5 bg-[#ffd166] py-4 text-lg text-[#14182b] shadow-lg"
                >
                  <Play className="h-5 w-5 fill-current" />
                  <span className="tn-font-title uppercase">Play 60s Round</span>
                </button>
              </div>
            )}

            {/* ACTIVE GAMEPLAY / TUTORIAL STAGE */}
            {isCanvasVisible && (
              <>
                {/* Minimal High-Readability Top HUD */}
                <div className="flex w-full items-center justify-between gap-2">
                  <button
                    type="button"
                    aria-label="Pause TENSION"
                    onClick={() => {
                      tensionAudio.playButtonClick();
                      setScreen('paused');
                    }}
                    className="tn-btn tn-pill flex h-10 w-10 items-center justify-center shrink-0"
                  >
                    <Pause className="h-4 w-4" />
                  </button>

                  {screen === 'tutorial' ? (
                    <div className="tn-pill flex flex-1 items-center justify-between px-3 py-2 text-xs font-extrabold">
                      <span className="text-[#5de2d0]">INTERACTIVE TUTORIAL</span>
                      <button
                        type="button"
                        onClick={skipTutorialToGame}
                        className="min-h-[32px] rounded-lg bg-[#ffd166] px-3 py-1.5 text-xs font-black text-[#14182b] cursor-pointer"
                      >
                        Skip
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="tn-pill flex h-10 flex-1 items-center justify-between px-3">
                        <div>
                          <div className="text-[9px] font-bold uppercase text-[#94a3b8]">Score</div>
                          <div data-testid="tn-hud-score" className="tn-font-title text-base leading-none tabular-nums">
                            {hud.score.toLocaleString()}
                          </div>
                        </div>
                        {hud.combo >= 2 && (
                          <span
                            key={hud.combo}
                            className="tn-pop rounded-full bg-[#ffd166] px-2 py-0.5 text-[11px] font-black text-[#14182b]"
                          >
                            {hud.combo}x
                          </span>
                        )}
                      </div>

                      <div className="tn-pill flex h-10 min-w-[58px] flex-col items-center justify-center px-2.5">
                        <span className="text-[9px] font-bold uppercase text-[#94a3b8]">Time</span>
                        <span
                          data-testid="tn-hud-time"
                          className={`tn-font-title text-base leading-none tabular-nums ${
                            hud.timeLeftCeil <= 10 ? 'text-[#ff647c]' : 'text-[#f8fafc]'
                          }`}
                        >
                          {hud.timeLeftCeil}s
                        </span>
                      </div>

                      <div
                        data-testid="tn-hud-lives"
                        className="tn-pill flex h-10 items-center gap-1 px-2.5"
                        aria-label={`${hud.lives} lives remaining`}
                      >
                        {[1, 2, 3].map((idx) => (
                          <Heart
                            key={idx}
                            className={`h-4 w-4 ${
                              idx <= hud.lives
                                ? 'fill-[#ff647c] text-[#ff647c]'
                                : 'fill-transparent text-[#94a3b8]/40'
                            }`}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>

                {/* Portrait Canvas Container */}
                <div
                  ref={wrapRef}
                  className="relative flex min-h-0 flex-1 w-full items-center justify-center"
                >
                  <canvas
                    ref={canvasRef}
                    data-testid="tn-arena-canvas"
                    aria-label="TENSION physics arena"
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerCancel}
                    className="block rounded-2xl touch-none select-none cursor-crosshair shadow-2xl"
                  />
                </div>

                {/* Compact Bottom Utility Strip */}
                <div className="flex w-full items-center justify-between text-[11px] font-bold text-[#94a3b8] px-1">
                  <span>
                    Ball:{' '}
                    <strong style={{ color: activeSpec.color }}>{activeSpec.label}</strong>
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleToggleMute}
                      aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                      className="tn-btn tn-pill inline-flex min-h-[34px] items-center gap-1.5 px-3 py-1.5 text-[11px]"
                    >
                      {muted ? <VolumeX className="h-3.5 w-3.5 text-[#ff647c]" /> : <Volume2 className="h-3.5 w-3.5" />}
                      <span>{muted ? 'OFF' : 'SFX'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleFullscreen}
                      aria-label="Toggle fullscreen"
                      className="hidden sm:inline-flex tn-btn tn-pill h-[34px] w-[34px] items-center justify-center"
                    >
                      {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Desktop Right Quick Controls Card */}
          <aside className="hidden lg:flex w-60 flex-col gap-3">
            <div className="tn-card p-4 text-xs text-[#94a3b8] space-y-2.5">
              <div className="font-extrabold uppercase tracking-wider text-[#f8fafc]">
                Controls
              </div>
              <div><strong className="text-[#f8fafc]">Mouse / Touch:</strong> Glide horizontally to catch</div>
              <div><strong className="text-[#f8fafc]">Pull Down:</strong> Build elastic power &amp; aim</div>
              <div><strong className="text-[#f8fafc]">Release:</strong> Snap ball toward target ring</div>
              <div><strong className="text-[#f8fafc]">Keys:</strong> A/D or Arrows, Space snap, P pause, R restart</div>
            </div>
            <div className="tn-card p-4 text-xs text-[#94a3b8] space-y-1.5">
              <div className="font-extrabold uppercase tracking-wider text-[#f8fafc]">
                Scoring
              </div>
              <div className="flex justify-between"><span>Catch</span><span className="text-[#f8fafc] font-bold">+10</span></div>
              <div className="flex justify-between"><span>Target Hit</span><span className="text-[#72e6a0] font-bold">+100 × Combo</span></div>
              <div className="flex justify-between"><span>Perfect Bullseye</span><span className="text-[#ffd166] font-bold">+150 × Combo</span></div>
              <div className="flex justify-between"><span>Wall Bank Shot</span><span className="text-[#5de2d0] font-bold">+50 × Combo</span></div>
              <div className="flex justify-between"><span>Near-Miss Save</span><span className="text-[#5de2d0] font-bold">+25</span></div>
            </div>
          </aside>
        </div>

        {/* PAUSED OVERLAY */}
        {screen === 'paused' && (
          <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#14182b]/75 p-4">
            <div className="tn-card flex w-full max-w-[320px] flex-col gap-2.5 p-5 text-center">
              <h2 className="tn-font-title text-2xl uppercase">Paused</h2>
              <button
                type="button"
                onClick={() => {
                  tensionAudio.playButtonClick();
                  setScreen('playing');
                }}
                className="tn-btn w-full bg-[#ffd166] py-3 text-base text-[#14182b]"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={startCompetitiveRound}
                className="tn-btn tn-pill w-full py-2.5 text-sm"
              >
                Restart Round (R)
              </button>
              <button
                type="button"
                onClick={() => {
                  tensionAudio.playButtonClick();
                  setScreen('start');
                }}
                className="tn-btn tn-pill w-full py-2.5 text-sm"
              >
                Main Menu
              </button>
            </div>
          </div>
        )}

        {/* ROUND RESULTS OVERLAY */}
        {screen === 'results' && roundStats && (
          <div
            data-testid="tn-results-overlay"
            className="absolute inset-0 z-40 flex items-center justify-center bg-[#14182b]/80 p-4 overflow-y-auto"
          >
            <div className="tn-card flex w-full max-w-[360px] flex-col items-center gap-3 p-5 text-center">
              <div className="flex flex-wrap items-center justify-center gap-2">
                {roundStats.isNewBest && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#ffd166] px-3 py-1 text-xs font-black uppercase text-[#14182b]">
                    <Sparkles className="h-3.5 w-3.5" /> New Personal Best!
                  </span>
                )}
                {roundStats.diamondsEarned > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#5de2d0]/20 border border-[#5de2d0]/50 px-3 py-1 text-xs font-black text-[#5de2d0]">
                    <Gem className="h-3.5 w-3.5" /> +{roundStats.diamondsEarned}
                  </span>
                )}
              </div>

              <h2 className="tn-font-title text-2xl uppercase">
                {roundStats.endReason === 'time' ? "Time's Up!" : 'Out of Lives'}
              </h2>

              <div className="tn-pill w-full py-3">
                <div className="text-[11px] font-bold uppercase text-[#94a3b8]">Final Score</div>
                <div className="tn-font-title text-4xl text-[#ffd166] tabular-nums">
                  {roundStats.score.toLocaleString()}
                </div>
                <div className="mt-1 flex items-center justify-center gap-1 text-xs text-[#94a3b8]">
                  <Award className="h-3.5 w-3.5 text-[#a78bfa]" />
                  <span>Best: {roundStats.bestScore.toLocaleString()}</span>
                </div>
              </div>

              <div className="grid w-full grid-cols-2 gap-2 text-left text-xs">
                <div className="tn-pill p-2.5">
                  <div className="text-[10px] uppercase text-[#94a3b8]">Accuracy</div>
                  <div className="tn-font-title text-lg text-[#f8fafc]">
                    {roundStats.accuracyPct}%{' '}
                    <span className="text-xs font-normal text-[#94a3b8]">
                      ({roundStats.hits}/{roundStats.shotsFired})
                    </span>
                  </div>
                </div>
                <div className="tn-pill p-2.5">
                  <div className="text-[10px] uppercase text-[#94a3b8]">Perfect Hits</div>
                  <div className="tn-font-title text-lg text-[#72e6a0]">{roundStats.perfectHits}</div>
                </div>
                <div className="tn-pill p-2.5">
                  <div className="text-[10px] uppercase text-[#94a3b8]">Best Combo</div>
                  <div className="tn-font-title text-lg text-[#ffd166]">
                    x{Math.max(1, roundStats.bestCombo)}
                  </div>
                </div>
                <div className="tn-pill p-2.5">
                  <div className="text-[10px] uppercase text-[#94a3b8]">Recoveries</div>
                  <div className="tn-font-title text-lg text-[#5de2d0]">{roundStats.recoveries}</div>
                </div>
              </div>

              <div className="flex w-full gap-2 pt-1">
                <button
                  type="button"
                  data-testid="tn-play-again-btn"
                  onClick={startCompetitiveRound}
                  className="tn-btn flex flex-1 items-center justify-center gap-2 bg-[#ffd166] py-3 text-sm uppercase text-[#14182b]"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Play Again</span>
                </button>
                <button
                  type="button"
                  aria-label="Return to Start Screen"
                  onClick={() => {
                    tensionAudio.playButtonClick();
                    setScreen('start');
                  }}
                  className="tn-btn tn-pill flex items-center justify-center px-3.5 py-3"
                >
                  <Home className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
