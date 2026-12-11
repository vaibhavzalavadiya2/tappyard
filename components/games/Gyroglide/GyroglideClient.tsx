'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Flame,
  Heart,
  HelpCircle,
  Home,
  Infinity as InfinityIcon,
  Layers,
  Lock,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Settings as SettingsIcon,
  Share2,
  Sliders,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { triggerHaptic } from '@/lib/haptics';
import { addRecentGameId, incrementGamePlayCount, setGameBestScore } from '@/lib/highScores';
import { trackGameRunEnd, trackGameRunStart } from '@/lib/analytics';
import { PROFILE_SYNCED_EVENT, notifyLocalDataChanged } from '@/lib/syncEvents';
import { addWalletDiamonds } from '@/lib/wallet';
import { gyroAudio } from '@/lib/games/gyroglide/audio';
import { GYRO_CANVAS, GYRO_PHYSICS } from '@/lib/games/gyroglide/config';
import {
  beginRotorDrag,
  combineControlInputs,
  createRotorDragTracker,
  decayDragCommand,
  endRotorDrag,
  moveRotorDrag,
  normalizeAngleDeg,
} from '@/lib/games/gyroglide/controls';
import {
  buildPracticeVersion,
  CAMPAIGN_LEVELS,
  generateDailyLevel,
  generateEndlessWave,
  getCampaignLevel,
} from '@/lib/games/gyroglide/levels';
import {
  advancePhysicsFrame,
  angularErrorDeg,
  computeGateAngleAtTime,
  createInitialPhysicsState,
  evaluateGateCrossing,
  signedAngleDiffDeg,
} from '@/lib/games/gyroglide/physics';
import {
  createSceneProps,
  renderGyroglideScene,
  type ComicPopup,
  type RendererAsteroid,
  type RendererStar,
  type SpaceParticle,
} from '@/lib/games/gyroglide/renderer';
import {
  applyGateOutcome,
  buildGyroShareText,
  computeAccuracyPct,
  computeCampaignStars,
  createScoreTracker,
  formatRunTime,
  type ScoreTracker,
} from '@/lib/games/gyroglide/scoring';
import {
  getLocalDateString,
  loadGyroStorage,
  recordCampaignClear,
  recordDailyCompletion,
  recordEndlessRun,
  saveGyroStorage,
} from '@/lib/games/gyroglide/storage';
import type {
  ActiveGate,
  GyroLevel,
  GyroMode,
  GyroPhysicsState,
  GyroRunSummary,
  GyroScreen,
  GyroSettings,
  GyroStorageV1,
  RotorDragTracker,
} from '@/lib/games/gyroglide/types';
import { RidgeHorizon, SpacecraftArt } from './SpacecraftArt';
import './Gyroglide.css';

interface GyroglideClientProps {
  fontClassName?: string;
}

interface EngineState {
  mode: GyroMode;
  level: GyroLevel;
  physics: GyroPhysicsState;
  gates: ActiveGate[];
  scoreTracker: ScoreTracker;
  hull: number;
  maxHull: number;
  particles: SpaceParticle[];
  popups: ComicPopup[];
  dragTracker: RotorDragTracker;
  dragInstantCmd: number;
  dragLastEventAt: number;
  discreteBtnDir: -1 | 0 | 1;
  lastKeyDir: -1 | 0 | 1;
  starsBg: RendererStar[];
  asteroidsBg: RendererAsteroid[];
  finishZ: number;
  finishTimer: number | null;
  endlessWaveIndex: number;
  endlessLastZ: number;
  endlessLastAngle: number;
  endlessSpeed: number;
  endlessNextId: number;
  previousReversed: boolean;
  lastApproachGateId: number;
  lastPopupWord: string;
}

interface HudSnapshot {
  elapsed: number;
  rotorAngle: number;
  rotorRpmPct: number;
  isSaturated: boolean;
  shipAngleDeg: number;
  nextGateAngleDeg: number | null;
  nextGateErrDeg: number | null;
  isAlignedNow: boolean;
  isPerfectNow: boolean;
  nextGateTurnDir: -1 | 0 | 1;
  combo: number;
  score: number;
  hull: number;
  maxHull: number;
  gatesPassed: number;
  totalGates: number;
  gateStatuses: Array<'pending' | 'perfect' | 'clean' | 'near' | 'hit'>;
  levelId: number;
  levelName: string;
  mode: GyroMode;
  activeHint: string | null;
  activeTouchSpin: boolean;
}

const TIER_RANGES: Array<{ tier: 1 | 2 | 3 | 4 | 5 | 6; label: string; min: number; max: number }> = [
  { tier: 1, label: 'T1 (1–8)', min: 1, max: 8 },
  { tier: 2, label: 'T2 (9–18)', min: 9, max: 18 },
  { tier: 3, label: 'T3 (19–28)', min: 19, max: 28 },
  { tier: 4, label: 'T4 (29–38)', min: 29, max: 38 },
  { tier: 5, label: 'T5 (39–45)', min: 39, max: 45 },
  { tier: 6, label: 'T6 (46–50)', min: 46, max: 50 },
];

export default function GyroglideClient({ fontClassName = '' }: GyroglideClientProps) {
  const [storage, setStorage] = useState<GyroStorageV1>(() => loadGyroStorage());
  const [screen, setScreen] = useState<GyroScreen>('menu');
  const [previousScreen, setPreviousScreen] = useState<GyroScreen>('menu');
  const [selectedTier, setSelectedTier] = useState<number>(1);
  const [heroRotorDeg, setHeroRotorDeg] = useState<number>(0);
  const [summary, setSummary] = useState<GyroRunSummary | null>(null);
  const [copiedShare, setCopiedShare] = useState(false);
  const [systemReducedMotion, setSystemReducedMotion] = useState(false);
  const [todayDate] = useState<string>(() => getLocalDateString());

  const [hud, setHud] = useState<HudSnapshot>({
    elapsed: 0,
    rotorAngle: 0,
    rotorRpmPct: 0,
    isSaturated: false,
    shipAngleDeg: 0,
    nextGateAngleDeg: null,
    nextGateErrDeg: null,
    isAlignedNow: false,
    isPerfectNow: false,
    nextGateTurnDir: 0,
    combo: 0,
    score: 0,
    hull: 3,
    maxHull: 3,
    gatesPassed: 0,
    totalGates: 5,
    gateStatuses: [],
    levelId: 1,
    levelName: 'First Spin',
    mode: 'campaign',
    activeHint: null,
    activeTouchSpin: false,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const rotorWheelRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<EngineState | null>(null);
  const storageRef = useRef<GyroStorageV1>(storage);
  const keysHeldRef = useRef<Set<string>>(new Set());
  const rafRef = useRef<number | null>(null);
  const lastFrameTimeRef = useRef<number>(0);
  const lastHudSyncRef = useRef<number>(0);
  const canvasSizeRef = useRef<{ width: number; height: number; dpr: number }>({
    width: GYRO_CANVAS.logicalWidth,
    height: GYRO_CANVAS.logicalHeight,
    dpr: 1,
  });

  useEffect(() => {
    storageRef.current = storage;
    gyroAudio.setEnabled(storage.settings.soundEnabled);
  }, [storage]);

  // Listen to system reduced-motion preference & profile cloud sync
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updateMq = () => setSystemReducedMotion(mq.matches);
    updateMq();
    mq.addEventListener('change', updateMq);

    const onProfileSync = () => {
      setStorage(loadGyroStorage());
    };
    window.addEventListener(PROFILE_SYNCED_EVENT, onProfileSync);
    return () => {
      mq.removeEventListener('change', updateMq);
      window.removeEventListener(PROFILE_SYNCED_EVENT, onProfileSync);
    };
  }, []);

  const effectiveReducedMotion = useMemo(() => {
    if (storage.settings.reducedMotion === 'on') return true;
    if (storage.settings.reducedMotion === 'off') return false;
    return systemReducedMotion;
  }, [storage.settings.reducedMotion, systemReducedMotion]);

  // Subtle decorative hero rotor spin on Menu screen
  useEffect(() => {
    if (screen !== 'menu' || effectiveReducedMotion) return;
    const timer = window.setInterval(() => {
      setHeroRotorDeg((prev) => (prev + 6) % 360);
    }, 33);
    return () => window.clearInterval(timer);
  }, [screen, effectiveReducedMotion]);

  const updateStorage = useCallback((updater: (prev: GyroStorageV1) => GyroStorageV1) => {
    setStorage((prev) => {
      const next = updater(prev);
      saveGyroStorage(next);
      return next;
    });
  }, []);

  const spawnBurstParticles = useCallback(
    (engine: EngineState, x: number, y: number, color: string, count: number) => {
      if (effectiveReducedMotion) return;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + Math.random() * 0.4;
        const spd = 75 + Math.random() * 145;
        engine.particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0.42 + Math.random() * 0.25,
          maxLife: 0.67,
          size: 3 + Math.random() * 3.5,
          color,
        });
      }
      if (engine.particles.length > 96) {
        engine.particles.splice(0, engine.particles.length - 96);
      }
    },
    [effectiveReducedMotion],
  );

  const pushPopup = useCallback(
    (
      engine: EngineState,
      text: string,
      x: number,
      y: number,
      variant: ComicPopup['variant'],
    ) => {
      engine.popups.push({
        text,
        x,
        y,
        life: 0.85,
        maxLife: 0.85,
        variant,
      });
      if (engine.popups.length > 6) {
        engine.popups.splice(0, engine.popups.length - 6);
      }
    },
    [],
  );

  const syncHudFromEngine = useCallback((engine: EngineState) => {
    const nextGate = engine.gates.find((g) => !g.resolved);
    const signedDiff = nextGate
      ? signedAngleDiffDeg(engine.physics.shipAngleNormalized, nextGate.currentAngle)
      : 0;
    const err = nextGate ? Math.round(Math.abs(signedDiff)) : null;
    const turnDir: -1 | 0 | 1 =
      !nextGate || err === null || err <= nextGate.cleanTol
        ? 0
        : signedDiff > 0
          ? 1
          : -1;

    setHud({
      elapsed: engine.physics.elapsed,
      rotorAngle: engine.physics.rotorAngle,
      rotorRpmPct: engine.physics.rotorRpmPct,
      isSaturated: engine.physics.isSaturated,
      shipAngleDeg: Math.round(engine.physics.shipAngleNormalized),
      nextGateAngleDeg: nextGate ? Math.round(nextGate.currentAngle) : null,
      nextGateErrDeg: err,
      isAlignedNow: Boolean(nextGate && err !== null && err <= nextGate.cleanTol),
      isPerfectNow: Boolean(nextGate && err !== null && err <= nextGate.perfectTol),
      nextGateTurnDir: turnDir,
      combo: engine.scoreTracker.combo,
      score: engine.scoreTracker.score,
      hull: engine.hull,
      maxHull: engine.maxHull,
      gatesPassed: engine.scoreTracker.gatesPassed,
      totalGates: engine.mode === 'endless' ? Math.max(engine.scoreTracker.gatesPassed, 1) : engine.gates.length,
      gateStatuses: engine.gates.slice(0, 14).map((g) => (g.resolved ? g.grade ?? 'clean' : 'pending')),
      levelId: engine.level.id,
      levelName: engine.level.name,
      mode: engine.mode,
      activeHint: nextGate?.hint ?? null,
      activeTouchSpin: engine.dragTracker.active || engine.discreteBtnDir !== 0,
    });
  }, []);

  const finalizeRun = useCallback(
    (engine: EngineState, won: boolean) => {
      const totalEvaluated =
        engine.mode === 'endless'
          ? engine.scoreTracker.gatesPassed + engine.scoreTracker.collisions
          : engine.gates.length;
      const accuracyPct = computeAccuracyPct(engine.scoreTracker, Math.max(1, totalEvaluated));
      const stars =
        engine.mode === 'practice'
          ? (won ? 3 : 0)
          : computeCampaignStars(won, accuracyPct, engine.scoreTracker.collisions);

      let isNewBest = false;
      let isNewTimeBest = false;
      let earnedDiamonds = 0;

      if (engine.mode === 'campaign' && won) {
        const prevLevelStars = storageRef.current.levels[engine.level.id]?.stars ?? 0;
        if (stars > prevLevelStars) {
          earnedDiamonds = stars - prevLevelStars;
        }
        updateStorage((prev) => {
          const res = recordCampaignClear(prev, engine.level.id, CAMPAIGN_LEVELS.length, {
            stars,
            elapsed: engine.physics.elapsed,
            score: engine.scoreTracker.score,
            accuracyPct,
            perfectCount: engine.scoreTracker.perfectPasses,
          });
          isNewBest = res.isNewBest;
          isNewTimeBest = res.isNewTimeBest;
          return res.next;
        });
      } else if (engine.mode === 'daily' && won) {
        const alreadyDoneToday = Boolean(storageRef.current.daily.completedDates[todayDate]);
        if (!alreadyDoneToday) earnedDiamonds = 3;
        updateStorage((prev) => {
          const res = recordDailyCompletion(prev, todayDate, {
            score: engine.scoreTracker.score,
            time: Number(engine.physics.elapsed.toFixed(2)),
            perfectPasses: engine.scoreTracker.perfectPasses,
            stars,
            accuracyPct,
          });
          isNewBest = res.isNewBest;
          return res.next;
        });
      } else if (engine.mode === 'endless') {
        updateStorage((prev) => {
          const res = recordEndlessRun(prev, {
            score: engine.scoreTracker.score,
            gatesPassed: engine.scoreTracker.gatesPassed,
            elapsed: engine.physics.elapsed,
          });
          isNewBest = res.isNewBest;
          return res.next;
        });
      }

      if (earnedDiamonds > 0) {
        addWalletDiamonds(earnedDiamonds);
      }

      const bestComposite =
        engine.mode === 'endless'
          ? Math.max(storageRef.current.endless.bestScore, engine.scoreTracker.score)
          : engine.scoreTracker.score;
      setGameBestScore('gyroglide', bestComposite);
      incrementGamePlayCount('gyroglide');
      notifyLocalDataChanged('score');
      trackGameRunEnd('gyroglide', {
        mode: engine.mode,
        level: engine.level.id,
        won: won ? 1 : 0,
        score: engine.scoreTracker.score,
        stars,
      });

      setCopiedShare(false);
      setSummary({
        mode: engine.mode,
        levelId: engine.level.id,
        levelName: engine.level.name,
        won,
        score: engine.scoreTracker.score,
        elapsed: engine.physics.elapsed,
        combo: engine.scoreTracker.combo,
        maxCombo: engine.scoreTracker.maxCombo,
        perfectPasses: engine.scoreTracker.perfectPasses,
        cleanPasses: engine.scoreTracker.cleanPasses,
        nearMisses: engine.scoreTracker.nearMisses,
        collisions: engine.scoreTracker.collisions,
        hull: engine.hull,
        maxHull: engine.maxHull,
        gatesPassed: engine.scoreTracker.gatesPassed,
        totalGates: engine.gates.length,
        accuracyPct,
        stars,
        isNewBest,
        isNewTimeBest,
        dailyDate: engine.mode === 'daily' ? todayDate : undefined,
      });

      if (won) {
        gyroAudio.playLevelComplete();
        if (storageRef.current.settings.hapticsEnabled) triggerHaptic('success');
        setScreen('complete');
      } else {
        if (storageRef.current.settings.hapticsEnabled) triggerHaptic('warning');
        setScreen('gameover');
      }
    },
    [todayDate, updateStorage],
  );

  const launchLevel = useCallback(
    (mode: GyroMode, levelId = 1, skipTutorialCheck = false) => {
      gyroAudio.unlock();
      gyroAudio.playClick();

      if (
        mode === 'campaign' &&
        levelId === 1 &&
        !skipTutorialCheck &&
        !storageRef.current.tutorialSeen
      ) {
        setPreviousScreen('menu');
        setScreen('tutorial');
        return;
      }

      let baseLevel: GyroLevel;
      if (mode === 'daily') {
        baseLevel = generateDailyLevel(todayDate);
      } else if (mode === 'endless') {
        const wave0 = generateEndlessWave(0, 380, 1, 0, 200);
        baseLevel = {
          id: 0,
          tier: 3,
          name: 'Endless Corridor',
          subtitle: 'Survive infinite rising speeds',
          tunnelSpeed: 200,
          hullPoints: 3,
          parTime: 60,
          gates: wave0.gates,
        };
      } else if (mode === 'practice') {
        baseLevel = buildPracticeVersion(getCampaignLevel(levelId));
      } else {
        baseLevel = getCampaignLevel(levelId);
      }

      const props = createSceneProps();
      const gates: ActiveGate[] = baseLevel.gates.map((g) => ({
        ...g,
        currentAngle: normalizeAngleDeg(g.targetAngle),
        resolved: false,
      }));

      const lastGateZ = gates.length > 0 ? gates[gates.length - 1].z : 400;
      const finishZ = lastGateZ + Math.round(baseLevel.tunnelSpeed * 0.55);

      const newEngine: EngineState = {
        mode,
        level: baseLevel,
        physics: createInitialPhysicsState(0),
        gates,
        scoreTracker: createScoreTracker(),
        hull: baseLevel.hullPoints,
        maxHull: baseLevel.hullPoints,
        particles: [],
        popups: [],
        dragTracker: createRotorDragTracker(),
        dragInstantCmd: 0,
        dragLastEventAt: 0,
        discreteBtnDir: 0,
        lastKeyDir: 0,
        starsBg: props.stars,
        asteroidsBg: props.asteroids,
        finishZ,
        finishTimer: null,
        endlessWaveIndex: 1,
        endlessLastZ: lastGateZ,
        endlessLastAngle: gates.length > 0 ? gates[gates.length - 1].targetAngle : 0,
        endlessSpeed: 212,
        endlessNextId: gates.length + 1,
        previousReversed: false,
        lastApproachGateId: -1,
        lastPopupWord: '',
      };

      engineRef.current = newEngine;
      keysHeldRef.current.clear();
      addRecentGameId('gyroglide');
      trackGameRunStart('gyroglide', { mode, level: baseLevel.id });
      syncHudFromEngine(newEngine);
      setSummary(null);
      setScreen('playing');
    },
    [syncHudFromEngine, todayDate],
  );

  // Canvas resize observer scaled cleanly up to DPR 2
  useEffect(() => {
    const container = stageContainerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas || (screen !== 'playing' && screen !== 'paused')) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(GYRO_CANVAS.maxDpr, window.devicePixelRatio || 1);
      const cw = Math.round(rect.width);
      const ch = Math.round(rect.height);
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
      canvasSizeRef.current = { width: cw, height: ch, dpr };
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    return () => ro.disconnect();
  }, [screen]);

  // Auto-pause on hidden tab
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && screen === 'playing') {
        if (engineRef.current) {
          endRotorDrag(engineRef.current.dragTracker);
          engineRef.current.discreteBtnDir = 0;
        }
        keysHeldRef.current.clear();
        setScreen('paused');
      }
    };
    const onBlur = () => {
      keysHeldRef.current.clear();
      if (engineRef.current) {
        engineRef.current.lastKeyDir = 0;
        engineRef.current.discreteBtnDir = 0;
        endRotorDrag(engineRef.current.dragTracker);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
    };
  }, [screen]);

  // Keyboard support: ArrowLeft / A (CCW ship => CW rotor +1), ArrowRight / D (CW ship => CCW rotor -1), P / Escape pause
  useEffect(() => {
    const recomputeKeyDir = () => {
      const held = keysHeldRef.current;
      const left = held.has('ArrowLeft') || held.has('KeyA');
      const right = held.has('ArrowRight') || held.has('KeyD');
      let dir: -1 | 0 | 1 = 0;
      if (left && !right) dir = 1; // CW internal rotor -> CCW ship turn left
      else if (right && !left) dir = -1; // CCW internal rotor -> CW ship turn right
      if (engineRef.current) {
        engineRef.current.lastKeyDir = dir;
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (screen === 'playing') {
          e.preventDefault();
          keysHeldRef.current.clear();
          if (engineRef.current) engineRef.current.lastKeyDir = 0;
          setScreen('paused');
        } else if (screen === 'paused') {
          e.preventDefault();
          setScreen('playing');
        } else if (screen === 'tutorial' || screen === 'settings' || screen === 'levels') {
          e.preventDefault();
          setScreen(previousScreen);
        }
        return;
      }

      if (screen !== 'playing') return;
      if (
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight' ||
        e.code === 'KeyA' ||
        e.code === 'KeyD'
      ) {
        e.preventDefault();
        gyroAudio.unlock();
        keysHeldRef.current.add(e.code);
        recomputeKeyDir();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (keysHeldRef.current.has(e.code)) {
        keysHeldRef.current.delete(e.code);
        recomputeKeyDir();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [previousScreen, screen]);

  // Core 60 FPS animation loop + 120 Hz fixed-step physics
  useEffect(() => {
    if (screen !== 'playing' && screen !== 'paused') {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      return;
    }

    lastFrameTimeRef.current = performance.now();

    const tick = (now: number) => {
      const engine = engineRef.current;
      const canvas = canvasRef.current;
      if (!engine || !canvas) return;

      const rawDt = Math.max(0, (now - lastFrameTimeRef.current) / 1000);
      lastFrameTimeRef.current = now;
      const dt = Math.min(GYRO_PHYSICS.maxFrameDt, rawDt);

      const { width, height, dpr } = canvasSizeRef.current;

      if (screen === 'playing') {
        const settings = storageRef.current.settings;

        // If user stopped moving pointer cleanly between frames, decay instant drag torque to 0
        if (now - engine.dragLastEventAt > 95) {
          engine.dragInstantCmd = 0;
        }

        const dragCmd = decayDragCommand(engine.dragTracker, engine.dragInstantCmd, dt);
        const discreteDir: -1 | 0 | 1 =
          engine.discreteBtnDir !== 0 ? engine.discreteBtnDir : engine.lastKeyDir;
        const cmd = combineControlInputs(dragCmd, discreteDir, settings.sensitivity);

        const activeSpeed =
          engine.mode === 'endless' ? engine.endlessSpeed : engine.level.tunnelSpeed;

        advancePhysicsFrame(
          engine.physics,
          cmd,
          activeSpeed,
          dt,
          settings.stabilizationAssist,
        );

        // Audio feedback for active spin, reversal, and saturation warning
        if (Math.abs(cmd) > 0.14) {
          gyroAudio.playSpinPulse(
            Math.abs(cmd),
            Math.abs(engine.physics.rotorSignedPct),
          );
        }
        if (engine.physics.isReversing && !engine.previousReversed) {
          gyroAudio.playReverse();
        }
        engine.previousReversed = engine.physics.isReversing;
        if (engine.physics.isSaturated) {
          gyroAudio.playSaturationWarn();
        }

        // Update animated gate angles & check gate crossings
        const shipX = width * 0.5;
        const shipY = height * 0.63;

        for (const gate of engine.gates) {
          if (gate.resolved) continue;
          gate.currentAngle = computeGateAngleAtTime(gate, engine.physics.elapsed);

          const distAhead = gate.z - engine.physics.distance;
          if (
            distAhead > 0 &&
            distAhead < 140 &&
            engine.lastApproachGateId !== gate.id &&
            angularErrorDeg(engine.physics.shipAngleNormalized, gate.currentAngle) <= gate.cleanTol
          ) {
            engine.lastApproachGateId = gate.id;
            gyroAudio.playGateApproach();
          }

          if (engine.physics.distance >= gate.z) {
            gate.resolved = true;
            gate.resolvedAt = engine.physics.elapsed;
            const grade = evaluateGateCrossing(engine.physics.shipAngleNormalized, gate);

            // Invulnerability spares hull damage on collision but still registers clean/miss visual
            if (grade === 'hit') {
              gate.grade = 'hit';
              const res = applyGateOutcome(engine.scoreTracker, 'hit');
              void res;

              if (engine.mode !== 'practice' && engine.physics.invulnTimer <= 0) {
                engine.hull = Math.max(0, engine.hull - 1);
                engine.physics.invulnTimer = GYRO_PHYSICS.invulnDurationSec;
                engine.physics.shakeTimer = 0.28;
                engine.physics.shakeIntensity = 7;
                engine.physics.pulseTimer = 0.25;
                gyroAudio.playCollision();
                if (engine.hull === 1) gyroAudio.playHullLoss();
                if (storageRef.current.settings.hapticsEnabled) triggerHaptic('warning');
                spawnBurstParticles(engine, shipX, shipY, '#FF4D6D', 14);
                pushPopup(engine, 'HULL -1!', width * 0.65, height * 0.34, 'hit');
              } else {
                spawnBurstParticles(engine, shipX, shipY, '#FF9F1C', 10);
                pushPopup(engine, 'GRAZE!', width * 0.64, height * 0.34, 'near');
              }

              if (engine.hull <= 0 && engine.mode !== 'practice') {
                finalizeRun(engine, false);
                return;
              }
            } else {
              gate.grade = grade;
              const outcome = applyGateOutcome(engine.scoreTracker, grade);
              engine.physics.pulseTimer = 0.16;

              if (grade === 'perfect') {
                gyroAudio.playPerfectPass(engine.scoreTracker.combo);
                if (storageRef.current.settings.hapticsEnabled) triggerHaptic('medium');
                spawnBurstParticles(engine, shipX, shipY, '#FFD43B', 14);
                pushPopup(engine, 'PERFECT!', width * 0.72, height * 0.28, 'perfect');
              } else if (grade === 'clean') {
                gyroAudio.playCleanPass();
                if (storageRef.current.settings.hapticsEnabled) triggerHaptic('light');
                spawnBurstParticles(engine, shipX, shipY, '#32C7F4', 10);
                pushPopup(engine, `+${outcome.pointsAwarded}`, width * 0.68, height * 0.31, 'combo');
              } else {
                gyroAudio.playNearMiss();
                spawnBurstParticles(engine, shipX, shipY, '#FF9F1C', 8);
                pushPopup(engine, 'CLOSE!', width * 0.68, height * 0.33, 'near');
              }

              if (outcome.milestoneWord) {
                gyroAudio.playMilestone();
                pushPopup(engine, outcome.milestoneWord, width * 0.28, height * 0.25, 'combo');
              }
            }
          }
        }

        // Endless mode continuous wave appending + behind-ship gate trimming
        if (engine.mode === 'endless') {
          const remainingGates = engine.gates.filter((g) => !g.resolved).length;
          if (remainingGates <= 4) {
            const wave = generateEndlessWave(
              engine.endlessWaveIndex,
              engine.endlessLastZ,
              engine.endlessNextId,
              engine.endlessLastAngle,
              engine.endlessSpeed,
            );
            engine.gates.push(
              ...wave.gates.map((g) => ({
                ...g,
                currentAngle: normalizeAngleDeg(g.targetAngle),
                resolved: false,
              })),
            );
            engine.endlessWaveIndex += 1;
            engine.endlessLastZ = wave.nextZ;
            engine.endlessLastAngle = wave.lastAngle;
            engine.endlessSpeed = wave.nextSpeed;
            engine.endlessNextId += wave.gates.length;
          }
          if (engine.gates.length > 26) {
            engine.gates = engine.gates.filter(
              (g) => !g.resolved || g.z >= engine.physics.distance - 220,
            );
          }
        } else {
          // Campaign / Daily / Practice completion check cleanly after last gate finishes
          const allResolved = engine.gates.every((g) => g.resolved);
          if (allResolved && engine.physics.distance >= engine.finishZ) {
            if (engine.finishTimer === null) {
              engine.finishTimer = 0.35;
            }
          }
          if (engine.finishTimer !== null) {
            engine.finishTimer -= dt;
            if (engine.finishTimer <= 0) {
              finalizeRun(engine, true);
              return;
            }
          }
        }

        // Update particles & popups
        for (let i = engine.particles.length - 1; i >= 0; i--) {
          const p = engine.particles[i];
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.life -= dt;
          if (p.life <= 0) engine.particles.splice(i, 1);
        }
        for (let i = engine.popups.length - 1; i >= 0; i--) {
          const pop = engine.popups[i];
          pop.life -= dt;
          if (pop.life <= 0) engine.popups.splice(i, 1);
        }

        if (now - lastHudSyncRef.current >= 36) {
          lastHudSyncRef.current = now;
          syncHudFromEngine(engine);
        }
      }

      // Render Canvas Scene at current DPR
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        renderGyroglideScene(ctx, {
          width,
          height,
          mode: engine.mode,
          physics: engine.physics,
          gates: engine.gates,
          particles: engine.particles,
          popups: engine.popups,
          reducedMotion: effectiveReducedMotion,
          stars: engine.starsBg,
          asteroids: engine.asteroidsBg,
          streakIntensity:
            engine.mode === 'endless'
              ? Math.min(1.6, engine.endlessSpeed / 220)
              : Math.min(1.5, engine.level.tunnelSpeed / 220),
        });
        ctx.restore();
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [effectiveReducedMotion, finalizeRun, pushPopup, screen, spawnBurstParticles, syncHudFromEngine]);

  // Circular Rotor Pointer Handlers (smooth touch + mouse circular dragging)
  const getWheelCenter = () => {
    const el = rotorWheelRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return {
      cx: rect.left + rect.width * 0.5,
      cy: rect.top + rect.height * 0.5,
    };
  };

  const handleWheelPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (screen !== 'playing' || !engineRef.current) return;
    e.preventDefault();
    gyroAudio.unlock();
    e.currentTarget.setPointerCapture(e.pointerId);
    const center = getWheelCenter();
    if (!center) return;
    beginRotorDrag(
      engineRef.current.dragTracker,
      e.pointerId,
      center.cx,
      center.cy,
      e.clientX,
      e.clientY,
      4,
    );
    engineRef.current.dragLastEventAt = performance.now();
  };

  const handleWheelPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (screen !== 'playing' || !engineRef.current) return;
    const tracker = engineRef.current.dragTracker;
    if (!tracker.active || tracker.pointerId !== e.pointerId) return;
    e.preventDefault();
    const center = getWheelCenter();
    if (!center) return;

    const now = performance.now();
    const dt = Math.max(1 / 240, (now - engineRef.current.dragLastEventAt) / 1000);
    engineRef.current.dragLastEventAt = now;

    const cmd = moveRotorDrag(
      tracker,
      center.cx,
      center.cy,
      e.clientX,
      e.clientY,
      dt,
      storageRef.current.settings.sensitivity,
      6,
    );
    engineRef.current.dragInstantCmd = cmd;
  };

  const handleWheelPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!engineRef.current) return;
    if (engineRef.current.dragTracker.pointerId === e.pointerId) {
      endRotorDrag(engineRef.current.dragTracker);
      engineRef.current.dragInstantCmd = 0;
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleShare = async () => {
    if (!summary) return;
    const text = buildGyroShareText(summary);
    gyroAudio.playClick();
    try {
      if (navigator.share) {
        await navigator.share({ title: 'GYROGLIDE', text });
        return;
      }
    } catch {
      // Fall through to clipboard
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopiedShare(true);
      window.setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      setCopiedShare(true);
    }
  };

  const toggleSound = () => {
    updateStorage((prev) => ({
      ...prev,
      settings: { ...prev.settings, soundEnabled: !prev.settings.soundEnabled },
    }));
    gyroAudio.playClick();
  };

  const updateSetting = <K extends keyof GyroSettings>(key: K, val: GyroSettings[K]) => {
    updateStorage((prev) => ({
      ...prev,
      settings: { ...prev.settings, [key]: val },
    }));
  };

  const dailyDoneToday = Boolean(storage.daily.completedDates[todayDate]);
  const currentTierMeta = TIER_RANGES.find((t) => t.tier === selectedTier) ?? TIER_RANGES[0];
  const tierLevels = CAMPAIGN_LEVELS.filter(
    (l) => l.id >= currentTierMeta.min && l.id <= currentTierMeta.max,
  );
  const totalStarsEarned = Object.values(storage.levels).reduce((acc, r) => acc + (r?.stars || 0), 0);

  return (
    <main
      id="game-stage"
      aria-label="GYROGLIDE game stage"
      className={`relative h-[calc(100dvh-3rem)] sm:h-[calc(100dvh-3.5rem)] w-full overflow-hidden select-none ${fontClassName} ${
        effectiveReducedMotion ? 'gyro-reduced-motion' : ''
      }`}
      data-gyro-screen={screen}
    >
      {/* =========================== MENU SCREEN =========================== */}
      {screen === 'menu' && (
        <div className="gyro-paper-bg relative flex h-full w-full flex-col items-center justify-between overflow-hidden px-4 pt-3 pb-10">
          {/* Top Utility Row */}
          <div className="z-10 flex w-full max-w-md items-center justify-between">
            <div className="gyro-ink-box-sm flex items-center gap-2 rounded-full bg-white px-3 py-1.5 text-xs font-extrabold text-[#101525]">
              <Star className="h-3.5 w-3.5 fill-[#FFD13F] text-[#101525]" />
              <span className="gyro-tabular">{totalStarsEarned}/150</span>
              <span className="text-[#7754D6]">•</span>
              <span>LVL {storage.highestUnlockedLevel}/50</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleSound}
                aria-label={storage.settings.soundEnabled ? 'Mute sound' : 'Enable sound'}
                className="gyro-ink-btn flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFD13F] text-[#101525]"
              >
                {storage.settings.soundEnabled ? (
                  <Volume2 className="h-5 w-5" />
                ) : (
                  <VolumeX className="h-5 w-5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  gyroAudio.playClick();
                  setPreviousScreen('menu');
                  setScreen('settings');
                }}
                aria-label="Open settings"
                className="gyro-ink-btn flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFD13F] text-[#101525]"
              >
                <SettingsIcon className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Center Hero Title & Spacecraft */}
          <div className="z-10 flex w-full max-w-md flex-col items-center text-center">
            <div className="relative flex flex-col items-center">
              {/* Decorative Violet Ring & Sparkles */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-2 h-24 w-64 rounded-full border-[5px] border-[#9270F2] opacity-80 -rotate-6"
              />
              <h2 className="gyro-title-stroke relative text-4xl sm:text-5xl font-black tracking-tight text-white uppercase">
                GYROGLIDE
              </h2>
              <div className="mt-1.5 rotate-[-1deg] rounded-full border-[2.5px] border-[#101525] bg-[#FFD13F] px-3.5 py-1 text-[11px] sm:text-xs font-black tracking-wide text-[#101525] shadow-[0_3px_0_#101525]">
                Spin the Core. Rotate the Ship. Beat the Course.
              </div>
            </div>

            <div className="relative my-2 sm:my-3 flex items-center justify-center">
              <SpacecraftArt
                className="gyro-hero-ship h-32 w-36 sm:h-40 sm:w-44"
                rotorDeg={heroRotorDeg}
                showTrail
              />
            </div>

            {/* Primary CTA Stack */}
            <div className="flex w-full max-w-[330px] flex-col gap-2.5">
              <button
                type="button"
                onClick={() => launchLevel('campaign', storage.highestUnlockedLevel)}
                className="gyro-ink-btn flex w-full items-center justify-center gap-3 rounded-2xl bg-[#FFD13F] px-5 py-3 text-[#101525]"
              >
                <Play className="h-7 w-7 fill-white stroke-[#101525] stroke-[2.5]" />
                <div className="flex flex-col items-start leading-none">
                  <span className="text-xl font-black tracking-wide">PLAY</span>
                  <span className="text-xs font-extrabold text-[#101525]/85">
                    Level {storage.highestUnlockedLevel} • {getCampaignLevel(storage.highestUnlockedLevel).name}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  gyroAudio.playClick();
                  const curTier = Math.ceil(storage.highestUnlockedLevel / 10);
                  setSelectedTier(Math.max(1, Math.min(6, curTier)));
                  setPreviousScreen('menu');
                  setScreen('levels');
                }}
                className="gyro-ink-btn flex w-full items-center justify-center gap-2 rounded-2xl bg-[#9270F2] px-5 py-2.5 text-base font-black text-white"
              >
                <Layers className="h-5 w-5" />
                <span>LEVELS (1–50)</span>
              </button>

              {/* Daily Run & Endless Mode */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => launchLevel('daily')}
                  className="gyro-ink-btn flex flex-col items-center justify-center rounded-2xl bg-white px-2.5 py-2 text-[#101525]"
                >
                  <div className="flex items-center gap-1.5 text-xs font-black">
                    <Calendar className="h-4 w-4 text-[#348BFF]" />
                    <span>DAILY RUN</span>
                  </div>
                  <span className="mt-0.5 flex items-center gap-1 text-[11px] font-bold text-[#7754D6]">
                    <Flame className="h-3 w-3 text-[#FF7B00]" />
                    {dailyDoneToday
                      ? `Done • ${storage.daily.streak}d`
                      : storage.daily.streak > 0
                        ? `Streak ${storage.daily.streak}d`
                        : 'Today Ready'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => launchLevel('endless')}
                  className="gyro-ink-btn flex flex-col items-center justify-center rounded-2xl bg-white px-2.5 py-2 text-[#101525]"
                >
                  <div className="flex items-center gap-1.5 text-xs font-black">
                    <InfinityIcon className="h-4 w-4 text-[#9270F2]" />
                    <span>ENDLESS</span>
                  </div>
                  <span className="mt-0.5 text-[11px] font-bold text-[#348BFF] gyro-tabular">
                    Best: {storage.endless.bestGates} gates
                  </span>
                </button>
              </div>

              {/* Secondary Utility Row: How To Play + Practice */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    gyroAudio.playClick();
                    setPreviousScreen('menu');
                    setScreen('tutorial');
                  }}
                  className="gyro-ink-btn flex items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-black text-[#101525]"
                >
                  <HelpCircle className="h-4 w-4 text-[#101525]" />
                  <span>HOW TO PLAY</span>
                </button>

                <button
                  type="button"
                  onClick={() => launchLevel('practice', storage.highestUnlockedLevel, true)}
                  className="gyro-ink-btn flex items-center justify-center gap-1.5 rounded-xl bg-[#EAF3FF] px-3 py-2 text-xs font-black text-[#101525]"
                >
                  <Sliders className="h-4 w-4 text-[#348BFF]" />
                  <span>PRACTICE MODE</span>
                </button>
              </div>
            </div>
          </div>

          <div className="h-2" />
          <RidgeHorizon className="absolute bottom-0 left-0 right-0 h-11 sm:h-14" />
        </div>
      )}

      {/* =========================== TUTORIAL / HOW TO PLAY =========================== */}
      {screen === 'tutorial' && (
        <div className="gyro-paper-bg relative flex h-full w-full flex-col items-center justify-between overflow-y-auto px-4 pt-4 pb-12">
          <div className="z-10 flex w-full max-w-md items-center justify-between">
            <div className="w-10" />
            <h2 className="gyro-banner rounded-2xl px-6 py-2 text-xl sm:text-2xl font-black tracking-wide text-[#101525] uppercase">
              HOW TO PLAY
            </h2>
            <button
              type="button"
              onClick={() => {
                gyroAudio.playClick();
                setScreen(previousScreen);
              }}
              aria-label="Close tutorial"
              className="gyro-ink-btn flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFD13F] text-[#101525]"
            >
              <X className="h-5 w-5 stroke-[3]" />
            </button>
          </div>

          <div className="z-10 my-3 flex w-full max-w-md flex-col gap-2.5">
            {/* Step 1 */}
            <div className="gyro-ink-box flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3">
              <div className="flex items-start gap-3">
                <span className="gyro-ink-box-sm flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFD13F] text-sm font-black text-[#101525]">
                  1
                </span>
                <p className="text-sm font-extrabold leading-snug text-[#101525]">
                  Hold <span className="text-[#348BFF]">↺ LEFT</span> /{' '}
                  <span className="text-[#348BFF]">RIGHT ↻</span>, drag the orange rotor, or press{' '}
                  <span className="text-[#348BFF]">← / →</span> keys.
                </p>
              </div>
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-[3px] border-[#101525] bg-[#242A54]">
                <RotateCw className="h-8 w-8 text-[#FF9F1C]" />
              </div>
            </div>

            {/* Step 2 */}
            <div className="gyro-ink-box flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3">
              <div className="flex items-start gap-3">
                <span className="gyro-ink-box-sm flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFD13F] text-sm font-black text-[#101525]">
                  2
                </span>
                <p className="text-sm font-extrabold leading-snug text-[#101525]">
                  <span className="text-[#7754D6]">Reaction Physics:</span> the orange rotor always spins in the{' '}
                  <span className="text-[#7754D6]">opposite direction</span> to turn your ship!
                </p>
              </div>
              <SpacecraftArt className="h-14 w-16 shrink-0" rotorDeg={25} showTrail={false} />
            </div>

            {/* Step 3 */}
            <div className="gyro-ink-box flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3">
              <div className="flex items-start gap-3">
                <span className="gyro-ink-box-sm flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FFD13F] text-sm font-black text-[#101525]">
                  3
                </span>
                <p className="text-sm font-extrabold leading-snug text-[#101525]">
                  Match your wings to the keyhole outline until the gate turns{' '}
                  <span className="text-[#1D9D55]">BRIGHT GREEN</span>!
                </p>
              </div>
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-[4px] border-[#28C76F] border-b-transparent bg-[#101A39] text-[10px] font-black text-[#64FF9E]">
                GREEN!
              </div>
            </div>

            {/* Tip 4 */}
            <div className="gyro-ink-box-sm rounded-2xl bg-[#FFF6D6] px-4 py-2 text-center text-xs font-extrabold text-[#101525]">
              Pro Tip: Reverse your rotor spin early to brake ship momentum cleanly!
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              updateStorage((prev) => ({ ...prev, tutorialSeen: true }));
              launchLevel('campaign', storage.highestUnlockedLevel, true);
            }}
            className="gyro-ink-btn z-10 flex w-full max-w-[260px] items-center justify-center gap-2 rounded-2xl bg-[#FFD13F] px-6 py-3 text-lg font-black text-[#101525]"
          >
            <Play className="h-5 w-5 fill-[#101525]" />
            <span>GOT IT!</span>
          </button>

          <RidgeHorizon className="absolute bottom-0 left-0 right-0 h-11 sm:h-14" />
        </div>
      )}

      {/* =========================== LEVEL SELECT (50 LEVELS) =========================== */}
      {screen === 'levels' && (
        <div className="gyro-paper-bg relative flex h-full w-full flex-col items-center overflow-hidden px-4 pt-3 pb-12">
          <div className="z-10 flex w-full max-w-lg items-center justify-between">
            <button
              type="button"
              onClick={() => {
                gyroAudio.playClick();
                setScreen('menu');
              }}
              aria-label="Back to menu"
              className="gyro-ink-btn flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#101525]"
            >
              <Home className="h-5 w-5" />
            </button>
            <h2 className="gyro-banner rounded-2xl px-6 py-1.5 text-lg sm:text-xl font-black text-[#101525] uppercase">
              SELECT LEVEL
            </h2>
            <div className="gyro-ink-box-sm rounded-xl bg-white px-2.5 py-1.5 text-xs font-black text-[#101525] gyro-tabular">
              ★ {totalStarsEarned}
            </div>
          </div>

          {/* Tier Filter Pills */}
          <div className="z-10 mt-3 flex w-full max-w-lg flex-wrap items-center justify-center gap-1.5">
            {TIER_RANGES.map((t) => (
              <button
                key={t.tier}
                type="button"
                onClick={() => {
                  gyroAudio.playClick();
                  setSelectedTier(t.tier);
                }}
                className={`gyro-ink-box-sm rounded-xl px-2.5 py-1 text-[11px] font-black transition ${
                  selectedTier === t.tier
                    ? 'bg-[#9270F2] text-white'
                    : 'bg-white text-[#101525] hover:bg-[#EAF3FF]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Level Cards Grid */}
          <div className="z-10 mt-3 grid w-full max-w-lg flex-1 grid-cols-2 sm:grid-cols-4 gap-2.5 overflow-y-auto pb-4 pr-0.5">
            {tierLevels.map((lvl) => {
              const rec = storage.levels[lvl.id];
              const unlocked = lvl.id <= storage.highestUnlockedLevel;
              const stars = rec?.stars ?? 0;
              return (
                <button
                  key={lvl.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => launchLevel('campaign', lvl.id, true)}
                  className={`gyro-ink-btn flex flex-col items-center justify-between rounded-2xl p-2.5 text-center ${
                    unlocked ? 'bg-white text-[#101525]' : 'bg-[#D7E4F8] text-[#4C5C7A]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between text-[10px] font-black">
                    <span className="rounded bg-[#EAF3FF] px-1.5 py-0.5">#{lvl.id}</span>
                    {!unlocked ? (
                      <Lock className="h-3.5 w-3.5" />
                    ) : rec?.bestTime ? (
                      <span className="gyro-tabular text-[#348BFF]">
                        {formatRunTime(rec.bestTime)}
                      </span>
                    ) : null}
                  </div>
                  <div className="my-1 text-xs font-black leading-tight line-clamp-2">
                    {lvl.name}
                  </div>
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3].map((s) => (
                      <Star
                        key={s}
                        className={`h-3.5 w-3.5 ${
                          s <= stars
                            ? 'fill-[#FFD13F] text-[#101525]'
                            : 'fill-[#C8DDF7] text-[#101525]/45'
                        }`}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          <RidgeHorizon className="absolute bottom-0 left-0 right-0 h-9 sm:h-11" />
        </div>
      )}

      {/* =========================== SETTINGS =========================== */}
      {screen === 'settings' && (
        <div className="gyro-paper-bg relative flex h-full w-full flex-col items-center justify-between overflow-y-auto px-4 pt-4 pb-12">
          <div className="z-10 flex w-full max-w-md items-center justify-between">
            <div className="w-10" />
            <h2 className="gyro-banner rounded-2xl px-6 py-1.5 text-xl font-black text-[#101525] uppercase">
              SETTINGS
            </h2>
            <button
              type="button"
              onClick={() => {
                gyroAudio.playClick();
                setScreen(previousScreen);
              }}
              aria-label="Close settings"
              className="gyro-ink-btn flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFD13F] text-[#101525]"
            >
              <X className="h-5 w-5 stroke-[3]" />
            </button>
          </div>

          <div className="gyro-ink-box z-10 my-3 flex w-full max-w-md flex-col gap-3 rounded-2xl bg-white p-4 text-[#101525]">
            <label className="flex items-center justify-between gap-3">
              <span className="text-sm font-black">Sound Effects</span>
              <input
                type="checkbox"
                checked={storage.settings.soundEnabled}
                onChange={(e) => updateSetting('soundEnabled', e.target.checked)}
                className="h-5 w-5 accent-[#9270F2]"
              />
            </label>

            <label className="flex items-center justify-between gap-3 border-t border-[#C8DDF7] pt-3">
              <span className="text-sm font-black">Haptic Feedback</span>
              <input
                type="checkbox"
                checked={storage.settings.hapticsEnabled}
                onChange={(e) => updateSetting('hapticsEnabled', e.target.checked)}
                className="h-5 w-5 accent-[#9270F2]"
              />
            </label>

            <label className="flex flex-col gap-1.5 border-t border-[#C8DDF7] pt-3">
              <div className="flex items-center justify-between text-sm font-black">
                <span>Rotor Sensitivity</span>
                <span className="gyro-tabular text-[#348BFF]">
                  {storage.settings.sensitivity.toFixed(1)}×
                </span>
              </div>
              <input
                type="range"
                min="0.6"
                max="1.6"
                step="0.1"
                value={storage.settings.sensitivity}
                onChange={(e) => updateSetting('sensitivity', parseFloat(e.target.value))}
                className="w-full accent-[#FF9F1C]"
              />
            </label>

            <label className="flex items-center justify-between gap-3 border-t border-[#C8DDF7] pt-3">
              <div>
                <div className="text-sm font-black">Stabilization Assist</div>
                <div className="text-xs font-bold text-[#4C5C7A]">
                  Damps residual spin smoothly when rotor released
                </div>
              </div>
              <input
                type="checkbox"
                checked={storage.settings.stabilizationAssist}
                onChange={(e) => updateSetting('stabilizationAssist', e.target.checked)}
                className="h-5 w-5 accent-[#9270F2]"
              />
            </label>

            <label className="flex items-center justify-between gap-3 border-t border-[#C8DDF7] pt-3">
              <div>
                <div className="text-sm font-black">On-Screen Steer Buttons</div>
                <div className="text-xs font-bold text-[#4C5C7A]">
                  Show L / R tap controls beside circular rotor
                </div>
              </div>
              <input
                type="checkbox"
                checked={storage.settings.showSteerButtons}
                onChange={(e) => updateSetting('showSteerButtons', e.target.checked)}
                className="h-5 w-5 accent-[#9270F2]"
              />
            </label>

            <div className="flex items-center justify-between gap-3 border-t border-[#C8DDF7] pt-3">
              <span className="text-sm font-black">Reduced Motion</span>
              <select
                value={storage.settings.reducedMotion}
                onChange={(e) =>
                  updateSetting(
                    'reducedMotion',
                    e.target.value as GyroSettings['reducedMotion'],
                  )
                }
                className="rounded-lg border-2 border-[#101525] bg-[#EAF3FF] px-2.5 py-1 text-xs font-black"
              >
                <option value="system">System</option>
                <option value="on">Always On</option>
                <option value="off">Off</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              gyroAudio.playClick();
              setScreen(previousScreen);
            }}
            className="gyro-ink-btn z-10 rounded-2xl bg-[#FFD13F] px-8 py-2.5 text-base font-black text-[#101525]"
          >
            DONE
          </button>

          <RidgeHorizon className="absolute bottom-0 left-0 right-0 h-11 sm:h-14" />
        </div>
      )}

      {/* =========================== GAMEPLAY + PAUSED =========================== */}
      {(screen === 'playing' || screen === 'paused') && (
        <div className="relative flex h-full w-full flex-col overflow-hidden bg-[#101A39]">
          {/* TOP HUD BAR */}
          <header className="z-20 flex w-full items-center justify-between gap-2 px-3 pt-2.5 pb-1">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  gyroAudio.playClick();
                  setScreen(screen === 'playing' ? 'paused' : 'playing');
                }}
                aria-label="Pause game"
                className="gyro-ink-btn flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFD13F] text-[#101525]"
              >
                <Pause className="h-4 w-4 fill-[#101525]" />
              </button>

              <div className="gyro-ink-box-sm rounded-full bg-white px-2.5 py-1 text-xs font-black text-[#101525]">
                {hud.mode === 'daily'
                  ? 'Daily'
                  : hud.mode === 'endless'
                    ? 'Endless'
                    : hud.mode === 'practice'
                      ? `P${hud.levelId}`
                      : `Level ${hud.levelId}`}
              </div>
            </div>

            {/* Center Node Progress Bar OR Endless Score Counter */}
            {hud.mode === 'endless' ? (
              <div className="gyro-ink-box-sm flex items-center gap-2 rounded-full bg-[#18245A] px-3 py-1 text-xs font-black text-white gyro-tabular">
                <span className="text-[#FFD43B]">{hud.gatesPassed} GATES</span>
                <span className="text-white/40">|</span>
                <span>{hud.score.toLocaleString()}</span>
              </div>
            ) : (
              <div className="hidden xs:flex sm:flex items-center gap-1 rounded-full bg-[#101525]/55 px-2.5 py-1">
                {hud.gateStatuses.map((st, idx) => (
                  <span
                    key={idx}
                    className={`h-2.5 w-2.5 rounded-full border border-[#101525] ${
                      st === 'pending'
                        ? 'bg-[#6F82BA]'
                        : st === 'hit'
                          ? 'bg-[#FF4D6D]'
                          : 'bg-[#FFD13F]'
                    }`}
                  />
                ))}
                <span className="ml-0.5 text-[11px] font-black text-white">🏁</span>
              </div>
            )}

            {/* Right Hull Hearts + Timer */}
            <div className="flex items-center gap-1.5">
              {hud.mode !== 'practice' && (
                <div
                  className="gyro-ink-box-sm flex items-center gap-0.5 rounded-full bg-[#18245A] px-2 py-1"
                  aria-label={`Hull ${hud.hull} of ${hud.maxHull}`}
                >
                  {Array.from({ length: hud.maxHull }).map((_, i) => (
                    <Heart
                      key={i}
                      className={`h-3.5 w-3.5 ${
                        i < hud.hull
                          ? 'fill-[#F269AA] text-[#101525]'
                          : 'fill-[#28366B] text-[#101525]/60'
                      }`}
                    />
                  ))}
                </div>
              )}

              <div className="gyro-ink-box-sm rounded-full bg-white px-2.5 py-1 text-xs font-black text-[#101525] gyro-tabular">
                {formatRunTime(hud.elapsed)}
              </div>
            </div>
          </header>

          {/* SPACE TUNNEL CANVAS (also supports intuitive hold Left/Right half of screen to turn!) */}
          <div
            ref={stageContainerRef}
            className="relative flex-1 w-full min-h-0 overflow-hidden touch-none"
            onPointerDown={(e) => {
              if (screen !== 'playing' || !engineRef.current) return;
              const rect = e.currentTarget.getBoundingClientRect();
              const xFrac = (e.clientX - rect.left) / Math.max(1, rect.width);
              if (xFrac < 0.44) {
                gyroAudio.unlock();
                engineRef.current.discreteBtnDir = 1;
              } else if (xFrac > 0.56) {
                gyroAudio.unlock();
                engineRef.current.discreteBtnDir = -1;
              }
            }}
            onPointerUp={() => {
              if (engineRef.current) engineRef.current.discreteBtnDir = 0;
            }}
            onPointerLeave={() => {
              if (engineRef.current) engineRef.current.discreteBtnDir = 0;
            }}
            onPointerCancel={() => {
              if (engineRef.current) engineRef.current.discreteBtnDir = 0;
            }}
          >
            <canvas
              ref={canvasRef}
              className="block h-full w-full"
              aria-label="GYROGLIDE space tunnel gameplay canvas"
            />

            {/* Floating Combo & Plain-Language Turn / Alignment Guidance */}
            <div className="pointer-events-none absolute top-2 left-3 right-3 flex items-start justify-between gap-2">
              {hud.combo >= 2 ? (
                <div className="rounded-xl border-[2.5px] border-[#101525] bg-[#9270F2] px-3 py-0.5 text-sm font-black italic text-[#FFD43B] shadow-[0_3px_0_#101525]">
                  COMBO ×{Math.min(5, hud.combo)}
                </div>
              ) : (
                <div />
              )}

              <div className="flex flex-col items-end gap-1">
                {hud.isSaturated && (
                  <div className="rounded-full border-2 border-[#101525] bg-[#FF4D6D] px-2.5 py-0.5 text-[11px] font-black text-white">
                    MAX RPM — REVERSE!
                  </div>
                )}
                {hud.nextGateAngleDeg !== null && (
                  <div
                    data-gate-angle={hud.nextGateAngleDeg}
                    className={`rounded-full border-2 border-[#101525] px-3 py-1 text-xs font-black shadow-[0_2px_0_#101525] ${
                      hud.isPerfectNow
                        ? 'bg-[#FFD43B] text-[#101525]'
                        : hud.isAlignedNow
                          ? 'bg-[#28C76F] text-white'
                          : 'bg-[#18245A]/95 text-[#FFD43B]'
                    }`}
                  >
                    {hud.isPerfectNow
                      ? 'PERFECT LOCK!'
                      : hud.isAlignedNow
                        ? 'GREEN — HOLD STEADY'
                        : hud.nextGateTurnDir === -1
                          ? '↺ TURN LEFT'
                          : 'TURN RIGHT ↻'}
                    <span className="ml-1.5 text-[10px] opacity-80 gyro-tabular">
                      GATE {hud.nextGateAngleDeg > 0 ? `+${hud.nextGateAngleDeg}` : hud.nextGateAngleDeg}°
                    </span>
                  </div>
                )}
              </div>
            </div>

            {hud.activeHint && hud.elapsed < 6 && (
              <div className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border-2 border-[#101525] bg-[#FFD13F] px-3 py-1 text-xs font-black text-[#101525] shadow-[0_3px_0_#101525]">
                {hud.activeHint}
              </div>
            )}
          </div>

          {/* BOTTOM NAVY CONTROL DOCK */}
          <div className="z-20 mx-auto mb-2 w-[98%] max-w-md px-1">
            <div className="relative flex h-[102px] items-center justify-between gap-1 rounded-3xl border-[3px] border-white bg-[#101A39] px-2.5 sm:px-3.5 shadow-[0_5px_0_#0A0F24]">
              {/* Left: Compact Rotor RPM Meter */}
              <div className="flex w-[54px] shrink-0 flex-col items-start">
                <span className="text-[9px] font-black tracking-wider text-white/75">
                  ROTOR
                </span>
                <span
                  className={`text-sm sm:text-base font-black leading-tight gyro-tabular ${
                    hud.isSaturated ? 'text-[#FF4D6D]' : 'text-white'
                  }`}
                >
                  {hud.rotorRpmPct}%
                </span>
                <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full border-[1.5px] border-white bg-[#1B2858]">
                  <div
                    className={`h-full transition-[width] duration-75 ${
                      hud.isSaturated
                        ? 'bg-[#FF4D6D]'
                        : hud.rotorRpmPct > 65
                          ? 'bg-[#FF9F1C]'
                          : 'bg-[#FFD13F]'
                    }`}
                    style={{ width: `${Math.max(4, hud.rotorRpmPct)}%` }}
                  />
                </div>
              </div>

              {/* Center Controls: LEFT Paddle | Circular Orange Rotor | RIGHT Paddle */}
              <div className="relative flex flex-1 items-center justify-center gap-1.5 sm:gap-2">
                {storage.settings.showSteerButtons && (
                  <button
                    type="button"
                    aria-label="Turn ship counter-clockwise"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      gyroAudio.unlock();
                      if (engineRef.current) engineRef.current.discreteBtnDir = 1;
                    }}
                    onPointerUp={() => {
                      if (engineRef.current) engineRef.current.discreteBtnDir = 0;
                    }}
                    onPointerLeave={() => {
                      if (engineRef.current) engineRef.current.discreteBtnDir = 0;
                    }}
                    onPointerCancel={() => {
                      if (engineRef.current) engineRef.current.discreteBtnDir = 0;
                    }}
                    className={`gyro-ink-btn flex h-14 min-w-[64px] sm:min-w-[74px] flex-col items-center justify-center rounded-2xl px-2 text-[#101525] transition ${
                      hud.nextGateTurnDir === -1 && !hud.isAlignedNow
                        ? 'bg-[#FFD13F] ring-2 ring-[#6AE4FF]'
                        : 'bg-white'
                    }`}
                  >
                    <RotateCcw className="h-5 w-5 stroke-[2.6]" />
                    <span className="text-[10px] font-black leading-none mt-0.5">LEFT</span>
                  </button>
                )}

                <div
                  ref={rotorWheelRef}
                  role="slider"
                  aria-label="Reaction wheel rotor"
                  aria-valuemin={-180}
                  aria-valuemax={180}
                  aria-valuenow={hud.shipAngleDeg}
                  tabIndex={0}
                  onPointerDown={handleWheelPointerDown}
                  onPointerMove={handleWheelPointerMove}
                  onPointerUp={handleWheelPointerUp}
                  onPointerCancel={handleWheelPointerUp}
                  className={`relative -mt-4 flex h-[96px] w-[96px] shrink-0 touch-none items-center justify-center rounded-full border-[4px] border-[#101525] bg-white shadow-[0_5px_0_#101525] cursor-grab active:cursor-grabbing ${
                    hud.activeTouchSpin ? 'ring-4 ring-[#32C7F4]/70' : ''
                  }`}
                >
                  {/* Inner Metallic Recess */}
                  <div className="flex h-[76px] w-[76px] items-center justify-center rounded-full border-[3px] border-[#101525] bg-[#242A54]">
                    {/* Spinning 4-blade orange turbine synced strictly with engine rotor */}
                    <svg
                      viewBox="0 0 100 100"
                      className="pointer-events-none h-[68px] w-[68px]"
                      style={{ transform: `rotate(${hud.rotorAngle}deg)` }}
                    >
                      {[0, 90, 180, 270].map((a, idx) => (
                        <path
                          key={a}
                          d="M50 50 L37 13 A38 38 0 0 1 63 13 Z"
                          transform={`rotate(${a} 50 50)`}
                          fill={idx % 2 === 0 ? '#FF9F1C' : '#FFD13F'}
                          stroke="#101525"
                          strokeWidth="3.5"
                          strokeLinejoin="round"
                        />
                      ))}
                      <circle
                        cx="50"
                        cy="50"
                        r="11"
                        fill="#FFD43B"
                        stroke="#101525"
                        strokeWidth="3.5"
                      />
                    </svg>
                  </div>

                  {/* Visual CW/CCW Hint Chevrons */}
                  <ChevronLeft className="pointer-events-none absolute top-1/2 left-0.5 h-3.5 w-3.5 -translate-y-1/2 text-[#101525]/70" />
                  <ChevronRight className="pointer-events-none absolute top-1/2 right-0.5 h-3.5 w-3.5 -translate-y-1/2 text-[#101525]/70" />
                  <span className="pointer-events-none absolute -bottom-2.5 rounded-full border-2 border-[#101525] bg-[#FFD13F] px-2 py-0 text-[9px] font-black text-[#101525]">
                    ROTOR
                  </span>
                </div>

                {storage.settings.showSteerButtons && (
                  <button
                    type="button"
                    aria-label="Turn ship clockwise"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      gyroAudio.unlock();
                      if (engineRef.current) engineRef.current.discreteBtnDir = -1;
                    }}
                    onPointerUp={() => {
                      if (engineRef.current) engineRef.current.discreteBtnDir = 0;
                    }}
                    onPointerLeave={() => {
                      if (engineRef.current) engineRef.current.discreteBtnDir = 0;
                    }}
                    onPointerCancel={() => {
                      if (engineRef.current) engineRef.current.discreteBtnDir = 0;
                    }}
                    className={`gyro-ink-btn flex h-14 min-w-[64px] sm:min-w-[74px] flex-col items-center justify-center rounded-2xl px-2 text-[#101525] transition ${
                      hud.nextGateTurnDir === 1 && !hud.isAlignedNow
                        ? 'bg-[#FFD13F] ring-2 ring-[#6AE4FF]'
                        : 'bg-white'
                    }`}
                  >
                    <RotateCw className="h-5 w-5 stroke-[2.6]" />
                    <span className="text-[10px] font-black leading-none mt-0.5">RIGHT</span>
                  </button>
                )}
              </div>

              {/* Right: Clear Aligned/Angle Status */}
              <div className="flex w-[54px] shrink-0 flex-col items-end">
                <span className="text-[9px] font-black tracking-wider text-white/75">
                  TILT
                </span>
                <span
                  className={`text-base sm:text-lg font-black leading-tight gyro-tabular ${
                    hud.isPerfectNow
                      ? 'text-[#FFD43B]'
                      : hud.isAlignedNow
                        ? 'text-[#28C76F]'
                        : 'text-white'
                  }`}
                >
                  {hud.shipAngleDeg > 0 ? `+${hud.shipAngleDeg}` : hud.shipAngleDeg}°
                </span>
                <span
                  className={`text-[9px] font-black ${
                    hud.isAlignedNow ? 'text-[#64FF9E]' : 'text-white/65'
                  }`}
                >
                  {hud.isAlignedNow ? 'READY ✓' : hud.nextGateErrDeg !== null ? `${hud.nextGateErrDeg}° OFF` : 'CLEAR'}
                </span>
              </div>
            </div>
          </div>

          {/* PAUSE OVERLAY */}
          {screen === 'paused' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#101525]/70 px-4 backdrop-blur-[2px]">
              <div className="gyro-paper-bg gyro-ink-box flex w-full max-w-xs flex-col items-center rounded-3xl p-5 text-[#101525]">
                <h2 className="gyro-banner mb-4 rounded-xl px-5 py-1 text-xl font-black">
                  PAUSED
                </h2>
                <div className="flex w-full flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      gyroAudio.playClick();
                      setScreen('playing');
                    }}
                    className="gyro-ink-btn flex w-full items-center justify-center gap-2 rounded-xl bg-[#FFD13F] py-2.5 text-sm font-black"
                  >
                    <Play className="h-4 w-4 fill-[#101525]" />
                    <span>RESUME</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => launchLevel(hud.mode, hud.levelId, true)}
                    className="gyro-ink-btn flex w-full items-center justify-center gap-2 rounded-xl bg-white py-2 text-sm font-black"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>RESTART</span>
                  </button>
                  {hud.mode === 'campaign' && (
                    <button
                      type="button"
                      onClick={() => launchLevel('practice', hud.levelId, true)}
                      className="gyro-ink-btn flex w-full items-center justify-center gap-2 rounded-xl bg-[#EAF3FF] py-2 text-xs font-black"
                    >
                      <Sliders className="h-4 w-4 text-[#348BFF]" />
                      <span>PRACTICE THIS LEVEL</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      gyroAudio.playClick();
                      setPreviousScreen('paused');
                      setScreen('settings');
                    }}
                    className="gyro-ink-btn flex w-full items-center justify-center gap-2 rounded-xl bg-white py-2 text-xs font-black"
                  >
                    <SettingsIcon className="h-4 w-4" />
                    <span>SETTINGS</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      gyroAudio.playClick();
                      setScreen('menu');
                    }}
                    className="gyro-ink-btn flex w-full items-center justify-center gap-2 rounded-xl bg-[#9270F2] py-2 text-xs font-black text-white"
                  >
                    <Home className="h-4 w-4" />
                    <span>EXIT TO MENU</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================== LEVEL COMPLETE SCREEN =========================== */}
      {screen === 'complete' && summary && (
        <div className="gyro-paper-bg relative flex h-full w-full flex-col items-center justify-between overflow-y-auto px-4 pt-5 pb-12">
          <div className="z-10 flex w-full max-w-md flex-col items-center">
            <h2 className="gyro-banner rounded-2xl px-6 py-2 text-2xl font-black text-[#101525] uppercase">
              {summary.mode === 'daily' ? 'DAILY COMPLETE!' : 'LEVEL COMPLETE!'}
            </h2>

            {/* 3 Sequential Comic Stars */}
            <div className="my-4 flex items-center gap-3">
              {[1, 2, 3].map((s) => (
                <Star
                  key={s}
                  style={{ animationDelay: `${(s - 1) * 140}ms` }}
                  className={`gyro-star-pop h-14 w-14 stroke-[#101525] stroke-[2.2] ${
                    s <= summary.stars ? 'fill-[#FFD13F]' : 'fill-[#C8DDF7]'
                  }`}
                />
              ))}
            </div>

            {/* White Stats Card */}
            <div className="gyro-ink-box w-full max-w-[340px] rounded-2xl bg-white px-4 py-3 text-[#101525]">
              <div className="flex items-center justify-between border-b border-[#C8DDF7] pb-2.5 text-sm font-black">
                <span>Time</span>
                <div className="flex items-center gap-2">
                  <span className="gyro-tabular text-base">{formatRunTime(summary.elapsed)}</span>
                  {summary.isNewTimeBest && (
                    <span className="rounded-full border-2 border-[#101525] bg-[#28C76F] px-2 py-0.5 text-[10px] font-black text-white">
                      NEW BEST!
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between border-b border-[#C8DDF7] py-2.5 text-sm font-black">
                <span>Perfect Passes</span>
                <span className="gyro-tabular text-base">
                  {summary.perfectPasses}/{summary.totalGates}
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-[#C8DDF7] py-2.5 text-sm font-black">
                <span>Max Combo</span>
                <span className="gyro-tabular text-base text-[#7754D6]">
                  ×{Math.min(5, Math.max(1, summary.maxCombo))}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2.5 text-sm font-black">
                <span>Accuracy / Score</span>
                <span className="gyro-tabular text-base">
                  {summary.accuracyPct}% • {summary.score.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="mt-4 flex w-full max-w-[340px] items-center gap-2">
              <button
                type="button"
                onClick={handleShare}
                className="gyro-ink-btn flex items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2.5 text-xs font-black text-[#101525]"
              >
                {copiedShare ? <Check className="h-4 w-4 text-[#28C76F]" /> : <Share2 className="h-4 w-4" />}
                <span>{copiedShare ? 'COPIED' : 'SHARE'}</span>
              </button>

              <button
                type="button"
                onClick={() => launchLevel(summary.mode, summary.levelId, true)}
                className="gyro-ink-btn flex items-center justify-center gap-1.5 rounded-xl bg-white px-3 py-2.5 text-xs font-black text-[#101525]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>REPLAY</span>
              </button>

              {summary.mode === 'campaign' && summary.levelId < CAMPAIGN_LEVELS.length ? (
                <button
                  type="button"
                  onClick={() => launchLevel('campaign', summary.levelId + 1, true)}
                  className="gyro-ink-btn flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#FFD13F] px-3 py-2.5 text-sm font-black text-[#101525]"
                >
                  <span>NEXT LEVEL</span>
                  <Play className="h-4 w-4 fill-[#101525]" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    gyroAudio.playClick();
                    setScreen('menu');
                  }}
                  className="gyro-ink-btn flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#FFD13F] px-3 py-2.5 text-sm font-black text-[#101525]"
                >
                  <Home className="h-4 w-4" />
                  <span>MENU</span>
                </button>
              )}
            </div>
          </div>

          <RidgeHorizon className="absolute bottom-0 left-0 right-0 h-11 sm:h-14" />
        </div>
      )}

      {/* =========================== GAME OVER / ENDLESS SUMMARY =========================== */}
      {screen === 'gameover' && summary && (
        <div className="gyro-paper-bg relative flex h-full w-full flex-col items-center justify-between overflow-y-auto px-4 pt-6 pb-12">
          <div className="z-10 flex w-full max-w-md flex-col items-center">
            <h2 className="gyro-banner rounded-2xl px-6 py-2 text-2xl font-black text-[#101525] uppercase">
              {summary.mode === 'endless' ? 'RUN COMPLETE!' : 'HULL BREACH!'}
            </h2>

            <p className="mt-2 text-xs font-extrabold text-[#101525]/80">
              {summary.levelName} • {summary.gatesPassed} gates cleared
            </p>

            <div className="gyro-ink-box mt-4 w-full max-w-[340px] rounded-2xl bg-white px-4 py-3 text-[#101525]">
              <div className="flex items-center justify-between border-b border-[#C8DDF7] pb-2.5 text-sm font-black">
                <span>Score</span>
                <div className="flex items-center gap-2">
                  <span className="gyro-tabular text-base">{summary.score.toLocaleString()}</span>
                  {summary.isNewBest && (
                    <span className="rounded-full border-2 border-[#101525] bg-[#28C76F] px-2 py-0.5 text-[10px] font-black text-white">
                      NEW BEST!
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center justify-between border-b border-[#C8DDF7] py-2.5 text-sm font-black">
                <span>Perfect Passes</span>
                <span className="gyro-tabular text-base">{summary.perfectPasses}</span>
              </div>
              <div className="flex items-center justify-between border-b border-[#C8DDF7] py-2.5 text-sm font-black">
                <span>Max Combo</span>
                <span className="gyro-tabular text-base text-[#7754D6]">
                  ×{Math.min(5, Math.max(1, summary.maxCombo))}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2.5 text-sm font-black">
                <span>Time</span>
                <span className="gyro-tabular text-base">{formatRunTime(summary.elapsed)}</span>
              </div>
            </div>

            <div className="mt-4 flex w-full max-w-[340px] flex-col gap-2.5">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => launchLevel(summary.mode, summary.levelId, true)}
                  className="gyro-ink-btn flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#FFD13F] py-2.5 text-sm font-black text-[#101525]"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>RETRY</span>
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="gyro-ink-btn flex items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-black text-[#101525]"
                >
                  {copiedShare ? <Check className="h-4 w-4 text-[#28C76F]" /> : <Share2 className="h-4 w-4" />}
                  <span>{copiedShare ? 'COPIED' : 'SHARE'}</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {summary.mode === 'campaign' ? (
                  <button
                    type="button"
                    onClick={() => launchLevel('practice', summary.levelId, true)}
                    className="gyro-ink-btn flex items-center justify-center gap-1.5 rounded-xl bg-white py-2 text-xs font-black text-[#101525]"
                  >
                    <Sliders className="h-4 w-4 text-[#348BFF]" />
                    <span>TRY PRACTICE</span>
                  </button>
                ) : (
                  <div />
                )}
                <button
                  type="button"
                  onClick={() => {
                    gyroAudio.playClick();
                    setScreen('menu');
                  }}
                  className={`gyro-ink-btn flex items-center justify-center gap-1.5 rounded-xl bg-[#9270F2] py-2 text-xs font-black text-white ${
                    summary.mode !== 'campaign' ? 'col-span-2' : ''
                  }`}
                >
                  <Home className="h-4 w-4" />
                  <span>MENU</span>
                </button>
              </div>
            </div>
          </div>

          <RidgeHorizon className="absolute bottom-0 left-0 right-0 h-11 sm:h-14" />
        </div>
      )}
    </main>
  );
}
