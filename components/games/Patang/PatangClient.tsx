'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Compass,
  Copy,
  Flame,
  Gem,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Star,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import { addRecentGameId, setGameBestScore } from '@/lib/highScores';
import { addWalletDiamonds } from '@/lib/wallet';
import { trackGameRunEnd, trackGameRunStart } from '@/lib/analytics';
import { PROFILE_SYNCED_EVENT } from '@/lib/syncEvents';
import { patangAssets } from '@/lib/games/patang/assets';
import { patangAudio } from '@/lib/games/patang/audio';
import { KITE_PATTERNS, MANJHA_KITS, PATANG_CONFIG } from '@/lib/games/patang/config';
import { getPatangLevel, PATANG_LEVELS } from '@/lib/games/patang/levels';
import {
  clampPlayerTarget,
  createInitialSimulation,
  getEffectiveSpeed,
  getEffectiveZone,
  inPerfectZone,
  inZone,
  loadPatangStorage,
  markerAt,
  savePatangStorage,
  setPatangDheel,
  starsFor,
  stepPatangSimulation,
  totalPatangStars,
  triggerKheench,
  triggerSwoopKheench,
  windAt,
} from '@/lib/games/patang/logic';
import { renderPatangScene } from '@/lib/games/patang/renderer';
import type {
  KitePatternId,
  ManjhaKitId,
  PatangAvailableAssets,
  PatangScreen,
  PatangSimulationState,
  PatangStorageV1,
  RivalTactic,
} from '@/lib/games/patang/types';
import './Patang.css';

interface PatangClientProps {
  fontClassName?: string;
  availableAssets?: PatangAvailableAssets;
}

interface RivalHudItem {
  color: string;
  pct: number;
  alive: boolean;
  tactic: RivalTactic;
  catchable: boolean;
}

interface HudSnapshot {
  playerPct: number;
  duelLive: boolean;
  inSweetSpot: boolean;
  inPerfectCore: boolean;
  rivalWarning: boolean;
  rivalExposed: boolean;
  dheelActive: boolean;
  slackCharge: number;
  manjhaHeat: number;
  hotManjha: boolean;
  upperAdv: boolean;
  windKnots: number;
  lineLoad: number;
  windDir: 'E' | 'W';
  rivalsLeft: number;
  totalRivals: number;
  caughtKites: number;
  dodgedPulls: number;
  combo: number;
  score: number;
  cooldownPct: number;
  flashing: boolean;
  spoolDeg: number;
  rivals: RivalHudItem[];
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
  const [kitId, setKitId] = useState<ManjhaKitId>(() => loadPatangStorage().kitId ?? 'bareilly');
  const kitIdRef = useRef<ManjhaKitId>(kitId);
  const [kitePattern, setKitePattern] = useState<KitePatternId>(
    () => loadPatangStorage().kitePattern ?? 'cheekh',
  );
  const kitePatternRef = useRef<KitePatternId>(kitePattern);

  const [muted, setMuted] = useState<boolean>(() => Boolean(loadPatangStorage().muted));
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);
  const reducedMotionRef = useRef<boolean>(false);

  const [resultInfo, setResultInfo] = useState<{
    outcome: 'win' | 'lose';
    stars: 1 | 2 | 3;
    stringLeft: number;
    score: number;
    perfectPulls: number;
    caughtKites: number;
    dodgedPulls: number;
    diamondsEarned: number;
  } | null>(null);
  const [copiedShare, setCopiedShare] = useState<boolean>(false);

  const [hud, setHud] = useState<HudSnapshot>({
    playerPct: 100,
    duelLive: false,
    inSweetSpot: false,
    inPerfectCore: false,
    rivalWarning: false,
    rivalExposed: false,
    dheelActive: false,
    slackCharge: 35,
    manjhaHeat: 0,
    hotManjha: false,
    upperAdv: false,
    windKnots: 6,
    lineLoad: 3,
    windDir: 'E',
    rivalsLeft: 1,
    totalRivals: 1,
    caughtKites: 0,
    dodgedPulls: 0,
    combo: 0,
    score: 0,
    cooldownPct: 0,
    flashing: false,
    spoolDeg: 0,
    rivals: [
      {
        color: PATANG_LEVELS[0].rivals[0].color,
        pct: 100,
        alive: true,
        tactic: 'cruise',
        catchable: false,
      },
    ],
  });

  const simRef = useRef<PatangSimulationState>(
    createInitialSimulation(PATANG_LEVELS[0], kitId, kitePattern),
  );
  const keysRef = useRef<Set<string>>(new Set());
  const dragPointerRef = useRef<number | null>(null);
  const dheelPointerRef = useRef<number | null>(null);
  const wasInZoneRef = useRef<boolean>(false);
  const lastSpoolTickRef = useRef<number>(0);
  const sawSoundClockRef = useRef<number>(0);
  const [glideSteer, setGlideSteer] = useState<boolean>(true);
  const glideSteerRef = useRef<boolean>(true);
  const dprScaleRef = useRef<{ sx: number; sy: number }>({ sx: 1, sy: 1 });

  const currentLevel = getPatangLevel(selectedLevelId);
  const activeKit = MANJHA_KITS[kitId];
  const activePattern = KITE_PATTERNS[kitePattern];

  const setScreenSync = useCallback((next: PatangScreen) => {
    keysRef.current.clear();
    dragPointerRef.current = null;
    dheelPointerRef.current = null;
    simRef.current.pointerGuiding = false;
    simRef.current.dheelActive = false;
    screenRef.current = next;
    setScreen(next);
  }, []);

  const chooseKit = useCallback((nextKit: ManjhaKitId) => {
    kitIdRef.current = nextKit;
    setKitId(nextKit);
    simRef.current.kitId = nextKit;
    const cur = loadPatangStorage();
    savePatangStorage({ ...cur, kitId: nextKit });
  }, []);

  const choosePattern = useCallback((nextPattern: KitePatternId) => {
    kitePatternRef.current = nextPattern;
    setKitePattern(nextPattern);
    simRef.current.kitePattern = nextPattern;
    const cur = loadPatangStorage();
    savePatangStorage({ ...cur, kitePattern: nextPattern });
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
      if (loaded.kitId) {
        kitIdRef.current = loaded.kitId;
        setKitId(loaded.kitId);
      }
      if (loaded.kitePattern) {
        kitePatternRef.current = loaded.kitePattern;
        setKitePattern(loaded.kitePattern);
      }
    };
    window.addEventListener(PROFILE_SYNCED_EVENT, onSync);

    return () => {
      mq.removeEventListener?.('change', apply);
      window.removeEventListener(PROFILE_SYNCED_EVENT, onSync);
      patangAudio.stopWindLoop();
    };
  }, []);

  // ResizeObserver for crisp DPR-capped (<=2) logical 360x440 Canvas 2D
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
    const playerPct = sim.player.s > 0 ? Math.max(1, Math.round(sim.player.s)) : 0;
    const duelLive = sim.duels.length > 0 && sim.outcome === 'none';
    const effZone = getEffectiveZone(sim);
    const effSpeed = getEffectiveSpeed(sim);
    const marker = markerAt(sim.clock, effSpeed);
    const inSweetSpot = duelLive && inZone(marker, sim.zoneCenter, effZone);
    const inPerfectCore = duelLive && inPerfectZone(marker, sim.zoneCenter, effZone);

    const duelSet = new Set(sim.duels.map((d) => d.rivalIndex));
    const rivalWarning =
      duelLive &&
      sim.rivals.some((r) => r.alive && duelSet.has(r.index) && r.tactic === 'windup');
    const rivalExposed =
      duelLive &&
      sim.rivals.some((r) => r.alive && duelSet.has(r.index) && r.tactic === 'exposed');

    const rivalsLeft = sim.rivals.filter((r) => r.alive).length;
    const cooldownPct = Math.round(
      (sim.cooldown / PATANG_CONFIG.KHEENCH_COOLDOWN_SEC) * 100,
    );
    const flashing = sim.stringFlashTimer > 0;
    const slackCharge = Math.round(sim.slackCharge);
    const manjhaHeat = Math.round(sim.manjhaHeat);
    const windKnots = Math.round(Math.abs(sim.windX) * 0.45) + 4;
    const lineLoad = Math.round(sim.player.tension * 10);
    const windDir: 'E' | 'W' = sim.windX >= 0 ? 'E' : 'W';
    const spoolDeg = Math.round((sim.spoolAngle * 57.3) / 18) * 18;

    const rivalsSummary: RivalHudItem[] = sim.rivals.map((r) => ({
      color: r.spec.color,
      pct: Math.max(0, Math.round((r.s / Math.max(1, r.maxS)) * 100)),
      alive: r.alive,
      tactic: r.tactic,
      catchable: r.catchable,
    }));

    setHud((prev) => {
      const rivalsChanged =
        prev.rivals.length !== rivalsSummary.length ||
        rivalsSummary.some(
          (item, i) =>
            item.pct !== prev.rivals[i].pct ||
            item.alive !== prev.rivals[i].alive ||
            item.tactic !== prev.rivals[i].tactic ||
            item.catchable !== prev.rivals[i].catchable,
        );

      if (
        !rivalsChanged &&
        prev.playerPct === playerPct &&
        prev.duelLive === duelLive &&
        prev.inSweetSpot === inSweetSpot &&
        prev.inPerfectCore === inPerfectCore &&
        prev.rivalWarning === rivalWarning &&
        prev.rivalExposed === rivalExposed &&
        prev.dheelActive === sim.dheelActive &&
        prev.slackCharge === slackCharge &&
        prev.manjhaHeat === manjhaHeat &&
        prev.hotManjha === sim.hotManjha &&
        prev.upperAdv === (sim.angleAdv === 'upper') &&
        prev.windKnots === windKnots &&
        prev.lineLoad === lineLoad &&
        prev.windDir === windDir &&
        prev.rivalsLeft === rivalsLeft &&
        prev.totalRivals === sim.rivals.length &&
        prev.caughtKites === sim.caughtKites &&
        prev.dodgedPulls === sim.dodgedPulls &&
        prev.combo === sim.combo &&
        prev.score === sim.score &&
        prev.cooldownPct === cooldownPct &&
        prev.flashing === flashing &&
        prev.spoolDeg === spoolDeg
      ) {
        return prev;
      }
      return {
        playerPct,
        duelLive,
        inSweetSpot,
        inPerfectCore,
        rivalWarning,
        rivalExposed,
        dheelActive: sim.dheelActive,
        slackCharge,
        manjhaHeat,
        hotManjha: sim.hotManjha,
        upperAdv: sim.angleAdv === 'upper',
        windKnots,
        lineLoad,
        windDir,
        rivalsLeft,
        totalRivals: sim.rivals.length,
        caughtKites: sim.caughtKites,
        dodgedPulls: sim.dodgedPulls,
        combo: sim.combo,
        score: sim.score,
        cooldownPct,
        flashing,
        spoolDeg,
        rivals: rivalsSummary,
      };
    });
  }, []);

  function returnToMenu() {
    simRef.current = createInitialSimulation(currentLevel, kitIdRef.current, kitePatternRef.current);
    syncHudFromSim(simRef.current);
    setResultInfo(null);
    setScreenSync('menu');
  }

  const openIntroForLevel = useCallback(
    (levelId: number) => {
      patangAudio.unlock();
      const lvl = getPatangLevel(levelId);
      selectedLevelIdRef.current = lvl.id;
      setSelectedLevelId(lvl.id);
      simRef.current = createInitialSimulation(lvl, kitIdRef.current, kitePatternRef.current);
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
    simRef.current = createInitialSimulation(lvl, kitIdRef.current, kitePatternRef.current);
    setResultInfo(null);
    setCopiedShare(false);
    addRecentGameId('patang');
    trackGameRunStart('patang', { level: lvl.id, kit: kitIdRef.current });
    patangAudio.startWindLoop();
    syncHudFromSim(simRef.current);
    setScreenSync('playing');
  }, [setScreenSync, syncHudFromSim]);

  const finishLevel = useCallback(
    (outcome: 'win' | 'lose') => {
      patangAudio.stopWindLoop();
      const sim = simRef.current;
      sim.dheelActive = false;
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
          totalCaught: (cur.totalCaught ?? 0) + sim.caughtKites,
        };
        savePatangStorage(updated);
        setStorage(updated);
        setGameBestScore('patang', Math.max(totalPatangStars(updated), sim.score));
        diamondsEarned =
          (prevBest === 0 ? stars * 2 + 2 : Math.max(0, nextBest - prevBest) * 2 + 1) +
          sim.caughtKites;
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
        caughtKites: sim.caughtKites,
        dodgedPulls: sim.dodgedPulls,
        diamondsEarned,
      });
      trackGameRunEnd('patang', {
        level: sim.level.id,
        outcome,
        stars,
        string_left: leftPct,
        score: sim.score,
        caught: sim.caughtKites,
      });
      setScreenSync('result');
    },
    [setScreenSync],
  );

  const handleDheelChange = useCallback(
    (active: boolean) => {
      patangAudio.unlock();
      if (screenRef.current !== 'playing') {
        simRef.current.dheelActive = false;
        return;
      }
      const dodged = setPatangDheel(simRef.current, active);
      if (dodged) {
        patangAudio.playDheelDodge();
        vibrateSafe([14, 14, 22], reducedMotionRef.current);
      }
      syncHudFromSim(simRef.current);
    },
    [syncHudFromSim],
  );

  const handleKheench = useCallback(() => {
    patangAudio.unlock();
    if (screenRef.current !== 'playing') return;
    const sim = simRef.current;

    // In open sky without crossed lines: fire an agile Swoop Slash dash!
    if (sim.duels.length === 0) {
      const swooped = triggerSwoopKheench(sim);
      if (swooped) {
        patangAudio.playSwoop();
        vibrateSafe(12, reducedMotionRef.current);
        syncHudFromSim(sim);
      }
      return;
    }

    const { acted, hit } = triggerKheench(sim);
    if (!acted) return;

    if (hit) {
      const kind =
        sim.lastPullKind === 'multi' ||
        sim.lastPullKind === 'perfect' ||
        sim.lastPullKind === 'counter' ||
        sim.lastPullKind === 'finisher'
          ? sim.lastPullKind
          : 'normal';
      patangAudio.playKheenchHit(kind, sim.combo);
      vibrateSafe(kind === 'normal' ? 18 : [22, 18, 24], reducedMotionRef.current);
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

  // Auto-pause on tab hidden / blur + keyboard controls (WASD/Arrows, Space/K Kheench, Shift/E Dheel, P/Esc Pause)
  useEffect(() => {
    const clearInputs = () => {
      keysRef.current.clear();
      if (simRef.current.dheelActive) {
        simRef.current.dheelActive = false;
      }
    };

    const onVisibility = () => {
      clearInputs();
      if (document.hidden && screenRef.current === 'playing') {
        patangAudio.stopWindLoop();
        setScreenSync('paused');
      }
    };

    const onBlur = () => {
      clearInputs();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (screenRef.current === 'playing') {
          e.preventDefault();
          clearInputs();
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
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE') {
        e.preventDefault();
        if (!e.repeat) handleDheelChange(true);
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
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE') {
        handleDheelChange(false);
      }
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
  }, [handleDheelChange, handleKheench, setScreenSync, toggleMute]);

  // Main 60fps Canvas loop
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
        const keys = keysRef.current;
        let kx = 0;
        let ky = 0;
        if (keys.has('ArrowLeft') || keys.has('KeyA')) kx -= 1;
        if (keys.has('ArrowRight') || keys.has('KeyD')) kx += 1;
        if (keys.has('ArrowUp') || keys.has('KeyW')) ky -= 1;
        if (keys.has('ArrowDown') || keys.has('KeyS')) ky += 1;
        if (kx !== 0 || ky !== 0) {
          const len = Math.hypot(kx, ky) || 1;
          const speed = 240;
          sim.target = clampPlayerTarget(
            sim.target.x + (kx / len) * speed * dt,
            sim.target.y + (ky / len) * speed * dt,
          );
        }

        const prevCuts = sim.rivals.filter((r) => !r.alive).length;
        const ev = stepPatangSimulation(sim, dt);
        patangAudio.updateWind(sim.windX, sim.player.tension);
        const nowCuts = sim.rivals.filter((r) => !r.alive).length;

        const effZone = getEffectiveZone(sim);
        const effSpeed = getEffectiveSpeed(sim);
        const marker = markerAt(sim.clock, effSpeed);
        const nowDuelZone =
          sim.duels.length > 0 &&
          sim.outcome === 'none' &&
          inZone(marker, sim.zoneCenter, effZone);
        if (nowDuelZone && !wasInZoneRef.current) {
          patangAudio.playZoneTick(inPerfectZone(marker, sim.zoneCenter, effZone));
        }
        wasInZoneRef.current = nowDuelZone;

        // Subtle tactile Charkhi ratchet clicks when feeding Dheel or yanking Kheench
        if (Math.abs(sim.spoolAngle - lastSpoolTickRef.current) >= 2.8) {
          lastSpoolTickRef.current = sim.spoolAngle;
          if (Math.abs(sim.spoolSpeed) > 4) {
            patangAudio.playSpoolClick(sim.spoolSpeed < 0);
          }
        }
        if (sim.duels.length > 0 && sim.outcome === 'none') {
          sawSoundClockRef.current += dt;
          if (sawSoundClockRef.current >= 0.36 - sim.player.tension * 0.2) {
            sawSoundClockRef.current = 0;
            patangAudio.playSawSpark(sim.hotManjha);
          }
        } else {
          sawSoundClockRef.current = 0.16;
        }

        if (ev.duelStarted) patangAudio.playDuelCross();
        if (ev.swoopHit) patangAudio.playKheenchHit('normal', Math.max(1, sim.combo));
        if (ev.rivalWarned) patangAudio.playRivalWarn();
        if (ev.dheelDodged) {
          patangAudio.playDheelDodge();
          vibrateSafe([14, 14, 20], reducedMotionRef.current);
        }
        if (ev.gustCaught) {
          patangAudio.playGustCatch();
          vibrateSafe(15, reducedMotionRef.current);
        }
        if (ev.kiteCaught) {
          patangAudio.playKiteCatch();
          vibrateSafe([20, 18, 25], reducedMotionRef.current);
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
        sim.time += dt;
        sim.windX = windAt(sim.time);
        sim.windTravel += sim.windX * dt;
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
    const ly = ((clientY - r.top) / r.height) * PATANG_CONFIG.LOGICAL_HEIGHT - (isTouch ? 24 : 0);
    simRef.current.target = clampPlayerTarget(lx, ly);
    simRef.current.pointerGuiding = true;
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
    if (dragPointerRef.current !== null) return;
    dragPointerRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    mapPointerToTarget(e.clientX, e.clientY, e.pointerType === 'touch');
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (screenRef.current !== 'playing') return;
    const isDrag = dragPointerRef.current === e.pointerId;
    const isMouseHover = e.pointerType === 'mouse' && glideSteerRef.current;
    if (!isDrag && !isMouseHover) return;
    mapPointerToTarget(e.clientX, e.clientY, e.pointerType === 'touch');
  };

  const releaseCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragPointerRef.current !== e.pointerId) return;
    if (e.pointerType !== 'mouse' || !glideSteerRef.current) {
      simRef.current.pointerGuiding = false;
    }
    dragPointerRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {}
  };

  const handleCanvasPointerLeave = () => {
    if (dragPointerRef.current === null) {
      simRef.current.pointerGuiding = false;
    }
  };

  const handleShare = async () => {
    if (!resultInfo) return;
    const starBar = '★'.repeat(resultInfo.stars) + '☆'.repeat(3 - resultInfo.stars);
    const txt = `Patang Duel ${currentLevel.id} (${currentLevel.name}) — KAI PO CHE! ${starBar} (${resultInfo.stringLeft}% string left, ${resultInfo.score} pts) tappyard.com/games/patang`;
    try {
      await navigator.clipboard.writeText(txt);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      setCopiedShare(false);
    }
  };

  const lastCut = hud.rivalsLeft === 0;
  const canCatch = lastCut && hud.rivals.some(r => r.catchable);
  const nextLevelObj = PATANG_LEVELS.find((l) => l.id === currentLevel.id + 1);
  const totalEarnedStars = totalPatangStars(storage);

  return (
    <main
      ref={stageRef}
      className={`pt-root relative flex h-[calc(100dvh-3rem)] sm:h-[calc(100dvh-3.5rem)] w-full flex-col items-center justify-center overflow-hidden px-2 py-2 sm:py-3 ${fontClassName || ''}`}
      data-screen={screen}
    >
      {/* Unified Theater Container: Focused Single-Column on Mobile/Tablet, 3-Column Championship Console on lg Desktop */}
      <div className="relative flex h-full w-full max-w-[560px] lg:max-w-[1080px] items-center justify-center gap-5">
        {/* LEFT DESKTOP PANEL: Charkhi Spool, Manjha Kit & Wind Telemetry */}
        <aside className="hidden lg:flex h-full max-h-[640px] w-[236px] shrink-0 flex-col justify-between gap-2.5 overflow-y-auto py-1 pr-0.5">
          <div className="pt-card flex flex-col gap-2.5 rounded-2xl p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#e4572e]">
                Equipped Kite & Manjha
              </span>
              <span
                className="rounded-full border border-[#3b2a20] px-2 py-0.5 text-[10px] font-bold text-[#fffaf0]"
                style={{ background: activeKit.accent }}
              >
                {activeKit.tag}
              </span>
            </div>

            <div className="flex items-center gap-3 rounded-xl border-2 border-[#3b2a20] bg-[#fff1d6] p-2.5">
              {/* Live Spinning Charkhi Spool Icon */}
              <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-[#3b2a20] bg-[#fffaf0]">
                <svg
                  viewBox="0 0 36 36"
                  className="h-8 w-8 transition-transform duration-75"
                  style={{ transform: `rotate(${hud.spoolDeg}deg)` }}
                  aria-hidden="true"
                >
                  <circle cx="18" cy="18" r="14" fill={activeKit.accent} stroke="#3b2a20" strokeWidth="2.5" />
                  <circle cx="18" cy="18" r="6" fill="#ffcf4d" stroke="#3b2a20" strokeWidth="2" />
                  <line x1="18" y1="4" x2="18" y2="32" stroke="#3b2a20" strokeWidth="2" />
                  <line x1="4" y1="18" x2="32" y2="18" stroke="#3b2a20" strokeWidth="2" />
                </svg>
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold text-[#3b2a20]">{activeKit.name}</div>
                <div className="text-[11px] font-semibold text-[#3b2a20]/70">{activePattern.name}</div>
              </div>
            </div>

            {/* Whip Charge (Slack Charge) Meter */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="flex items-center gap-1 text-[#0284c7]">
                  <Wind size={13} /> Whip Slack
                </span>
                <span className="tabular-nums">
                  {hud.slackCharge}%{hud.slackCharge >= 60 ? ' ⚡' : ''}
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full border-2 border-[#3b2a20] bg-[#fff1d6]">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${hud.slackCharge}%`,
                    background: hud.slackCharge >= 60 ? '#f2a900' : '#38bdf8',
                  }}
                />
              </div>
              <p className="text-[10px] font-semibold text-[#3b2a20]/70">
                Hold DHEEL to charge 60%+ for Whip Kheench (+10 dmg & wider green)!
              </p>
            </div>

            {/* Manjha Heat & Pecha Leverage */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px] font-bold">
                <span className="flex items-center gap-1 text-[#e4572e]">
                  <Flame size={13} /> Manjha Heat
                </span>
                <span className="tabular-nums">
                  {hud.manjhaHeat}%{hud.hotManjha ? ' 🔥' : ''}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full border-2 border-[#3b2a20] bg-[#fff1d6]">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${hud.manjhaHeat}%`,
                    background: hud.hotManjha ? '#e4572e' : '#f2a900',
                  }}
                />
              </div>
            </div>

            {/* Wind Compass & Mouse Mode */}
            <div className="flex items-center justify-between rounded-xl border-2 border-[#3b2a20] bg-[#fffaf0] px-3 py-2">
              <div className="flex items-center gap-2 text-xs font-bold">
                <Compass
                  size={16}
                  className={`text-[#e4572e] transition-transform duration-200 ${
                    hud.windDir === 'W' ? '-rotate-90' : 'rotate-90'
                  }`}
                />
                <span>Festival Wind</span>
              </div>
              <span className="rounded-md bg-[#fff1d6] px-2 py-0.5 text-xs font-bold tabular-nums border border-[#3b2a20]">
                {hud.windDir === 'E' ? '→ E' : '← W'} · {hud.windKnots} kt
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                const next = !glideSteer;
                glideSteerRef.current = next;
                setGlideSteer(next);
              }}
              className="pt-btn flex items-center justify-between rounded-xl bg-[#fffaf0] px-3 py-1.5 text-[11px] font-bold text-[#3b2a20] cursor-pointer"
            >
              <span>Mouse Steer</span>
              <span className="rounded bg-[#ffe8b5] px-2 py-0.5 border border-[#3b2a20]">
                {glideSteer ? 'Hover Glide' : 'Click & Drag'}
              </span>
            </button>
          </div>

          <div className="pt-card flex flex-col gap-2 rounded-2xl p-4 text-xs">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#3b2a20]/75">
              Rooftop Pecha Guide
            </div>
            <div className="flex items-start gap-2">
              <span className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[#e4572e] border border-[#3b2a20]" />
              <p className="leading-snug text-[#3b2a20]/85">
                <strong>KHEENCH:</strong> Tap in green/gold to cut, or tap in open sky to{' '}
                <strong>Swoop Slash</strong>!
              </p>
            </div>
            <div className="flex items-start gap-2">
              <span className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[#38bdf8] border border-[#3b2a20]" />
              <p className="leading-snug text-[#3b2a20]/85">
                <strong>DHEEL:</strong> Soar on the wind & dodge{' '}
                <strong>PULLING!</strong> attacks for a <strong>1.65x Counter!</strong>
              </p>
            </div>
            <div className="flex items-start gap-2">
              <span className="mt-0.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[#f2a900] border border-[#3b2a20]" />
              <p className="leading-snug text-[#3b2a20]/85">
                <strong>LUTIYO:</strong> Catch falling cut kites for <strong>+15% String</strong> &{' '}
                <strong>+1 Gem</strong>!
              </p>
            </div>
          </div>
        </aside>

        {/* CENTER ARENA COLUMN (Preserved for Mobile, Tablet & Desktop) */}
        <div className="relative flex h-full w-full max-w-[560px] flex-col items-center justify-between gap-1.5 sm:gap-2">
          {/* Top Paper-and-Ink Compact HUD Strip */}
          <div className="flex w-full shrink-0 items-center justify-between gap-1.5 px-0.5 sm:px-1">
            <div className="flex min-w-0 items-center gap-1 rounded-full border-2 border-[#3b2a20] bg-[#fffaf0] px-2 sm:px-2.5 py-1 text-xs font-bold shadow-[0_3px_0_#3b2a20]">
              <span className="sm:hidden">D{currentLevel.id}</span>
              <span className="hidden sm:inline">Duel {currentLevel.id}</span>
              <span className="text-[#e4572e]">·</span>
              <span className="max-w-[52px] sm:max-w-[78px] truncate">{currentLevel.name}</span>
              <span className="ml-0.5 flex items-center gap-0.5 shrink-0" aria-label={`${hud.rivalsLeft} rivals remaining`}>
                {hud.rivals.map((r, idx) => (
                  <span
                    key={idx}
                    className={`inline-block h-2 w-2 sm:h-2.5 sm:w-2.5 rotate-45 border border-[#3b2a20] transition-opacity ${
                      r.alive ? 'opacity-100' : 'opacity-25'
                    }`}
                    style={{ background: r.color }}
                  />
                ))}
              </span>
            </div>

            <div
              className={`flex flex-1 min-w-[96px] max-w-[168px] items-center gap-1.5 rounded-full border-2 border-[#3b2a20] bg-[#fffaf0] px-2.5 py-1 text-xs font-bold shadow-[0_3px_0_#3b2a20] ${
                hud.flashing && !reducedMotion ? 'pt-string-flash' : ''
              }`}
              aria-label={`Manja string integrity ${hud.playerPct} percent`}
            >
              <span className="hidden sm:inline shrink-0 text-[10px] uppercase tracking-wide text-[#3b2a20]/75">
                Manja
              </span>
              <div className="h-2.5 flex-1 min-w-[34px] overflow-hidden rounded-full border border-[#3b2a20] bg-[#fff1d6]">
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
              <span className="shrink-0 w-8 text-right tabular-nums text-[11px]">{hud.playerPct}%</span>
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
                aria-label="Patang kite arena. Drag across the sky or use WASD/arrows to cross rival strings, Hold Shift/DHEEL to dodge pulls, and press KHEENCH, Right-Click, or Space to cut."
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={releaseCanvasPointer}
                onPointerCancel={releaseCanvasPointer}
                onLostPointerCapture={releaseCanvasPointer}
                onPointerLeave={handleCanvasPointerLeave}
                onContextMenu={(e) => e.preventDefault()}
              />

              {/* Compact Top-Inside Arena Live Badges (visible only while flying) */}
              {screen === 'playing' && (
                <div className="pointer-events-none absolute inset-x-2 top-2 z-10 flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1 rounded-full border border-[#3b2a20]/80 bg-[#fffaf0]/90 px-2 py-0.5 text-[10px] font-bold shadow-xs">
                    <Wind size={11} className="text-[#0284c7]" />
                    <span>
                      {hud.windDir === 'E' ? '→' : '←'} {hud.windKnots}kt
                    </span>
                    {hud.slackCharge >= 60 && (
                      <span className="ml-1 rounded bg-[#f2a900] px-1 text-[9px] text-[#3b2a20]">
                        ⚡WHIP
                      </span>
                    )}
                  </div>
                  <div className="pt-tension" aria-label={'Line tension ' + hud.lineLoad * 10 + '%'}>
                    {hud.lineLoad <= 1 ? 'Slack' : hud.lineLoad >= 7 ? 'Taut' : 'Line'}
                    <span><i style={{width: hud.lineLoad * 10 + '%'}} /></span>
                  </div>
                  <div className="flex items-center gap-1 rounded-full border border-[#3b2a20]/80 bg-[#fffaf0]/90 px-2 py-0.5 text-[10px] font-bold shadow-xs">
                    <span className="tabular-nums">{hud.score.toLocaleString()} pts</span>
                    {hud.combo >= 2 && (
                      <span className="rounded bg-[#e4572e] px-1 text-[9px] text-[#fffaf0]">
                        x{hud.combo}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* MENU OVERLAY */}
              {screen === 'menu' && (
                <div
                  data-testid="pt-menu"
                  className="pt-scroll absolute inset-0 z-20 flex flex-col justify-between gap-1.5 sm:gap-2 bg-[#fff1d6]/72 backdrop-blur-[2px] p-2.5 sm:p-3.5"
                >
                  <div className="pt-card rounded-2xl px-3 py-2 text-center">
                    <div className="inline-flex items-center gap-1.5 rounded-full border-2 border-[#3b2a20] bg-[#f2a900] px-2.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wider text-[#3b2a20]">
                      Uttarayan Rooftop Duels · 8 Stages
                    </div>
                    <h2 className="pt-display mt-0.5 text-2xl sm:text-3xl text-[#3b2a20]">PATANG</h2>
                    <p className="text-[10.5px] font-semibold text-[#3b2a20]/80">
                      Swoop Cut · Dheel Dodge · Gold Crits · Catch Kites
                    </p>
                  </div>

                  {/* Tactical Manjha & Patang Pattern Strip */}
                  <div className="pt-card flex flex-col gap-1 rounded-2xl p-2">
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wide text-[#3b2a20]/80">
                      <span>Manjha &amp; Kite Style</span>
                      <div className="flex items-center gap-1">
                        {(Object.keys(KITE_PATTERNS) as KitePatternId[]).map((pid) => {
                          const pSpec = KITE_PATTERNS[pid];
                          const active = kitePattern === pid;
                          return (
                            <button
                              key={pid}
                              type="button"
                              onClick={() => choosePattern(pid)}
                              title={pSpec.name}
                              aria-label={`Select ${pSpec.name} kite design`}
                              className={`flex h-8 w-8 items-center justify-center rounded-lg border-2 cursor-pointer transition-colors ${
                                active
                                  ? 'border-[#3b2a20] bg-[#ffe8b5] shadow-[0_2px_0_#3b2a20]'
                                  : 'border-transparent bg-[#fff1d6]/70 hover:bg-[#ffe8b5]/60'
                              }`}
                            >
                              <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                                <polygon points="12,2 21,11 12,20 3,11" fill={pSpec.primary} stroke="#3b2a20" strokeWidth="1.6" />
                                <polygon points="12,2 21,11 12,11" fill={pSpec.secondary} />
                                <polygon points="12,11 12,20 3,11" fill={pSpec.secondary} opacity="0.85" />
                                <path d="M5,11 Q12,6 19,11" fill="none" stroke="#3b2a20" strokeWidth="1.1" />
                                <polygon points="12,20 9.5,23 14.5,23" fill={pSpec.primary} stroke="#3b2a20" strokeWidth="1.1" />
                              </svg>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {(Object.keys(MANJHA_KITS) as ManjhaKitId[]).map((kid) => {
                        const k = MANJHA_KITS[kid];
                        const active = kitId === kid;
                        return (
                          <button
                            key={kid}
                            type="button"
                            onClick={() => chooseKit(kid)}
                            className={`pt-btn rounded-xl px-1.5 py-1 text-center cursor-pointer ${
                              active ? 'bg-[#ffe8b5]' : 'bg-[#fffaf0]'
                            }`}
                          >
                            <div className="text-[10px] font-extrabold text-[#3b2a20] truncate">
                              {k.name.split(' ')[0]}
                            </div>
                            <div className="text-[9px] font-semibold text-[#3b2a20]/70 truncate">
                              {k.tag}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Level Picker (8 handcrafted duels in 2x4 all-visible grid) */}
                  <div className="pt-card flex flex-col gap-1 rounded-2xl p-2">
                    <div className="flex items-center justify-between text-[11px] font-bold px-0.5">
                      <span>Choose Rival Duel</span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#fff1d6] px-2 py-0.5 border border-[#3b2a20]">
                        <Star size={11} className="fill-[#f2a900] text-[#3b2a20]" />
                        {totalEarnedStars} / {PATANG_LEVELS.length * 3}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1 sm:gap-1.5">
                      {PATANG_LEVELS.map((lvl) => {
                        const bestStars = storage.best[lvl.id] ?? 0;
                        const active = lvl.id === selectedLevelId;
                        return (
                          <button
                            key={lvl.id}
                            type="button"
                            data-testid={`pt-level-${lvl.id}`}
                            onClick={() => openIntroForLevel(lvl.id)}
                            className={`pt-btn flex flex-col justify-between rounded-xl px-2 py-1.5 text-left text-xs cursor-pointer ${
                              active ? 'bg-[#ffe8b5]' : 'bg-[#fffaf0]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-bold text-[#3b2a20] truncate text-[11px]">
                                {lvl.id}. {lvl.name}
                              </span>
                              {lvl.sky === 'dusk' && (
                                <span className="shrink-0 rounded bg-[#f97316]/20 px-1 py-0 text-[8px] font-extrabold uppercase text-[#b45309]">
                                  Dusk
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex items-center justify-between gap-1">
                              <span className="text-[9.5px] text-[#3b2a20]/70 truncate">
                                {lvl.rivals.length} {lvl.rivals.length === 1 ? 'kite' : 'kites'}
                              </span>
                              <div className="flex items-center gap-0.5 shrink-0">
                                {[1, 2, 3].map((idx) => (
                                  <Star
                                    key={idx}
                                    size={11}
                                    className={
                                      idx <= bestStars
                                        ? 'fill-[#f2a900] text-[#3b2a20]'
                                        : 'fill-transparent text-[#3b2a20]/30'
                                    }
                                  />
                                ))}
                              </div>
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
                    className="pt-btn pt-display w-full shrink-0 rounded-2xl bg-[#e4572e] py-2.5 text-xl text-[#fffaf0] cursor-pointer"
                  >
                    Fly Kite — Duel {selectedLevelId}
                  </button>
                </div>
              )}

              {/* RIVAL SPEECH-BUBBLE INTRO CARD */}
              {screen === 'intro' && (
                <div
                  data-testid="pt-intro"
                  className="pt-scroll absolute inset-0 z-20 flex flex-col justify-between bg-[#3b2a20]/25 p-3.5 sm:p-4 backdrop-blur-[1.5px]"
                >
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={returnToMenu}
                      className="pt-btn rounded-full bg-[#fffaf0] px-3 py-1 text-xs font-bold cursor-pointer"
                    >
                      ← Rivals
                    </button>
                    <span className="rounded-full border-2 border-[#3b2a20] bg-[#fffaf0] px-3 py-0.5 text-xs font-bold">
                      {currentLevel.rivals.length}{' '}
                      {currentLevel.rivals.length === 1 ? 'Rival Kite' : 'Rival Kites'}
                    </span>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    <div className="pt-bubble rounded-2xl p-3.5 sm:p-4">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#e4572e]">
                        {currentLevel.who}
                      </div>
                      <h2 className="pt-display text-2xl text-[#3b2a20]">{currentLevel.name}</h2>
                      <p className="mt-1 text-xs sm:text-sm font-medium leading-snug text-[#3b2a20]">
                        &ldquo;{currentLevel.line}&rdquo;
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 text-[10px] font-bold">
                      <div className="rounded-xl border-2 border-[#3b2a20] bg-[#fffaf0] px-2 py-1.5 text-center">
                        1. Steer / Cross strings
                      </div>
                      <div className="rounded-xl border-2 border-[#3b2a20] bg-[#bae6fd] px-2 py-1.5 text-center">
                        2. DHEEL dodges pulls
                      </div>
                      <div className="rounded-xl border-2 border-[#3b2a20] bg-[#ffcf4d] px-2 py-1.5 text-center">
                        3. KHEENCH cuts!
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid="pt-start-duel"
                    onClick={startDuel}
                    className="pt-btn pt-display w-full rounded-2xl bg-[#3a9d5d] py-3 text-xl text-[#fffaf0] cursor-pointer"
                  >
                    Start Duel!
                  </button>
                </div>
              )}

              {/* PAUSE OVERLAY */}
              {screen === 'paused' && (
                <div
                  data-testid="pt-paused"
                  className="pt-scroll absolute inset-0 z-20 flex items-center justify-center bg-[#3b2a20]/45 p-5 backdrop-blur-xs"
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
                      onClick={returnToMenu}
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
                  className="pt-scroll absolute inset-0 z-20 flex items-center justify-center bg-[#3b2a20]/45 p-4 backdrop-blur-xs"
                >
                  <div className="pt-card flex w-full max-w-[305px] flex-col items-center gap-2.5 rounded-2xl p-4 sm:p-5 text-center">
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
                        <div className="flex items-center gap-2 py-0.5" aria-label={`${resultInfo.stars} out of 3 stars`}>
                          {[1, 2, 3].map((idx) => (
                            <Star
                              key={idx}
                              size={28}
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
                            <span className="inline-flex items-center gap-0.5 rounded-full bg-[#ffcf4d]/45 border border-[#3b2a20] px-2 py-0.5">
                              <Sparkles size={11} /> {resultInfo.perfectPulls} Gold
                            </span>
                          )}
                          {resultInfo.caughtKites > 0 && (
                            <span className="rounded-full bg-[#bae6fd] border border-[#3b2a20] px-2 py-0.5">
                              {resultInfo.caughtKites} Caught
                            </span>
                          )}
                          {resultInfo.diamondsEarned > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#3a9d5d] text-[#fffaf0] border border-[#3b2a20] px-2 py-0.5">
                              <Gem size={11} /> +{resultInfo.diamondsEarned}
                            </span>
                          )}
                        </div>
                        <div className="w-full rounded-xl border-2 border-[#3b2a20] bg-[#fff1d6] px-3 py-2 text-xs font-semibold italic text-[#3b2a20]">
                          {currentLevel.win}
                        </div>
                        <div className="flex w-full gap-2 pt-0.5">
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
                          Your string snapped! Use DHEEL (Shift/E) to dodge rival pulls and aim KHEENCH on the green/gold bar.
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
                      onClick={returnToMenu}
                      className="pt-btn w-full rounded-xl bg-[#fffaf0] py-2 text-xs font-bold text-[#3b2a20] cursor-pointer"
                    >
                      All Rivals
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Bottom Dual-Action Tactical Control Deck (shown during flight/pause) or compact guide pill in Menu */}
          {(screen === 'playing' || screen === 'paused') ? (
            <div className="pt-controls flex w-full shrink-0 items-stretch justify-between gap-1.5 sm:gap-2 px-0.5 pb-0.5">
              {/* DHEEL Button (Slack / Wind Climb / Dodge Rival Pull!) */}
              <button
                type="button"
                data-testid="pt-dheel"
                disabled={screen !== 'playing' || lastCut || hud.playerPct === 0}
                onPointerDown={(e) => {
                  e.preventDefault();
                  if (dheelPointerRef.current !== null || e.button !== 0) return;
                  dheelPointerRef.current = e.pointerId;
                  try {
                    e.currentTarget.setPointerCapture(e.pointerId);
                  } catch {}
                  handleDheelChange(true);
                }}
                onPointerUp={(e) => {
                  if (dheelPointerRef.current === e.pointerId) {
                    dheelPointerRef.current = null;
                    handleDheelChange(false);
                  }
                }}
                onPointerCancel={() => {
                  dheelPointerRef.current = null;
                  handleDheelChange(false);
                }}
                onLostPointerCapture={() => {
                  dheelPointerRef.current = null;
                  handleDheelChange(false);
                }}
                className={`pt-dheel relative shrink-0 rounded-2xl px-3 sm:px-3.5 py-1.5 sm:py-2 cursor-pointer disabled:opacity-50 ${
                  hud.dheelActive ? 'pt-dheel-active' : ''
                } ${screen === 'playing' && hud.rivalWarning ? 'pt-dheel-warn' : ''}`}
              >
                <span className="pt-display block text-base sm:text-lg leading-none">
                  {screen === 'playing' && hud.rivalWarning ? 'DODGE!' : 'DHEEL'}
                </span>
                <span className="mt-0.5 block text-[9.5px] font-bold uppercase tracking-wide opacity-90">
                  {hud.rivalWarning
                    ? 'Hold Now!'
                    : hud.dheelActive
                      ? 'Soaring ↑'
                      : 'Hold · Slack'}
                </span>
              </button>

              {/* Center Compact Status & Tension Pod */}
              <div className="flex min-w-0 flex-1 flex-col justify-center rounded-xl border-2 border-[#3b2a20] bg-[#fffaf0] px-2.5 py-1 text-[10.5px] font-bold shadow-[0_3px_0_#3b2a20]">
                <span className="text-[#ad391e] leading-tight">
                  {lastCut ? (canCatch ? 'Catch the loose kite!' : 'Kai Po Che!') : hud.duelLive
                    ? hud.inSweetSpot
                      ? 'NOW! Tap KHEENCH in green zone!'
                      : hud.rivalWarning
                        ? 'RIVAL PULL! Hold DHEEL!'
                        : 'Crossed! Wait for green'
                    : hud.rivalsLeft === 1
                      ? 'Cross the rival line'
                      : `Cross a line · ${hud.rivalsLeft} rivals`}
                </span>
                <div className="mt-0.5 flex items-center justify-between gap-1 text-[9.5px] font-semibold text-[#3b2a20]/70">
                  <span className="truncate">
                    {lastCut ? (canCatch ? 'Steer into it' : 'Duel won') : hud.rivalExposed
                      ? '⚡ Counter 1.6x!'
                      : hud.hotManjha
                        ? '🔥 Hot Manjha +22%'
                        : hud.upperAdv
                          ? '▲ Upper Cut +18%'
                          : hud.slackCharge >= 60
                            ? '⚡ Whip Charged'
                            : 'Pull in green'}
                  </span>
                  <span className="hidden sm:inline shrink-0 tabular-nums">{hud.windDir === 'E' ? '→' : '←'}{hud.windKnots}kt</span>
                </div>
              </div>

              {/* KHEENCH Button (Razor Pull Cut / Open-Sky Swoop Slash) */}
              <button
                type="button"
                data-testid="pt-kheench"
                disabled={screen !== 'playing' || lastCut || hud.playerPct === 0}
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleKheench();
                }}
                onClick={(e) => {
                  if (e.detail === 0) handleKheench();
                }}
                className={`pt-kheench relative shrink-0 overflow-hidden rounded-2xl px-3.5 sm:px-5 py-1.5 sm:py-2 cursor-pointer disabled:opacity-50 ${
                  screen === 'playing' && hud.duelLive ? 'pt-kheench-live' : ''
                } ${
                  screen === 'playing' && hud.inSweetSpot
                    ? hud.inPerfectCore
                      ? '!bg-[#3a9d5d] !text-[#fffaf0] ring-2 ring-[#ffcf4d]'
                      : '!bg-[#3a9d5d] !text-[#fffaf0]'
                    : ''
                }`}
              >
                <span className="pt-display relative z-10 block text-base sm:text-lg leading-none">
                  {screen === 'playing' && hud.inSweetSpot ? 'PULL NOW!' : 'KHEENCH!'}
                </span>
                <span className="relative z-10 mt-0.5 block text-[9.5px] font-bold uppercase tracking-wide opacity-90">
                  {lastCut ? 'Line cut' : !hud.duelLive
                    ? 'Swoop Slash'
                    : hud.rivalExposed
                      ? 'Counter 1.6x!'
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
          ) : (
            <div className="flex w-full shrink-0 items-center justify-center rounded-xl border-2 border-[#3b2a20] bg-[#fffaf0] px-3 py-1.5 text-[11px] font-bold text-[#3b2a20]/80 shadow-[0_3px_0_#3b2a20]">
              Glide / Drag Sky / WASD · Space = KHEENCH · Shift = DHEEL · Catch Kites!
            </div>
          )}
        </div>

        {/* RIGHT DESKTOP PANEL: Live Rooftop Scorecard, Rival Status & Hotkeys */}
        <aside className="hidden lg:flex h-full max-h-[640px] w-[228px] shrink-0 flex-col justify-between gap-3 py-1">
          <div className="pt-card flex flex-col gap-3 rounded-2xl p-4">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#e4572e]">
                Duel Scorecard
              </span>
              {hud.combo >= 2 && (
                <span className="inline-flex items-center gap-0.5 rounded-full bg-[#e4572e] px-2 py-0.5 text-[10px] font-bold text-[#fffaf0]">
                  <Flame size={10} /> x{hud.combo}
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl border-2 border-[#3b2a20] bg-[#fff1d6] p-2">
                <div className="text-[10px] font-bold text-[#3b2a20]/70">SCORE</div>
                <div className="pt-display text-lg text-[#3b2a20] tabular-nums">
                  {hud.score.toLocaleString()}
                </div>
              </div>
              <div className="rounded-xl border-2 border-[#3b2a20] bg-[#fff1d6] p-2">
                <div className="text-[10px] font-bold text-[#3b2a20]/70">CAUGHT</div>
                <div className="pt-display text-lg text-[#3a9d5d] tabular-nums">
                  {hud.caughtKites} 🪁
                </div>
              </div>
            </div>

            {/* Rival Kites Status List */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wide text-[#3b2a20]/75">
                Rival Kites ({hud.rivalsLeft}/{hud.totalRivals})
              </div>
              {hud.rivals.map((r, i) => (
                <div
                  key={i}
                  className={`flex flex-col gap-1 rounded-xl border border-[#3b2a20] p-2 text-[11px] font-bold transition-opacity ${
                    r.alive ? 'bg-[#fffaf0]' : 'bg-[#fff1d6]/60 opacity-65'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <span
                        className="inline-block h-2.5 w-2.5 rotate-45 border border-[#3b2a20]"
                        style={{ background: r.color }}
                      />
                      Rival {i + 1}
                    </span>
                    <span
                      className={
                        !r.alive
                          ? 'text-[#3a9d5d]'
                          : r.tactic === 'windup'
                            ? 'text-[#e4572e] animate-pulse'
                            : r.tactic === 'exposed'
                              ? 'text-[#0284c7]'
                              : 'text-[#3b2a20]/70'
                      }
                    >
                      {!r.alive
                        ? r.catchable
                          ? 'FALLING!'
                          : 'CUT!'
                        : r.tactic === 'windup'
                          ? '⚠ PULL!'
                          : r.tactic === 'exposed'
                            ? '⚡ EXPOSED'
                            : `${r.pct}%`}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full border border-[#3b2a20]/60 bg-[#fff1d6]">
                    <div
                      className="h-full transition-all duration-100"
                      style={{
                        width: `${r.alive ? r.pct : 0}%`,
                        background: r.tactic === 'exposed' ? '#0284c7' : r.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-card flex flex-col gap-2 rounded-2xl p-4 text-[11px] font-bold">
            <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-[#3b2a20]/75">
              <ShieldAlert size={13} className="text-[#e4572e]" /> Desktop Hotkeys
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[10px]">
              <div className="rounded-lg border border-[#3b2a20] bg-[#fffaf0] px-2 py-1">
                <kbd className="font-extrabold text-[#e4572e]">WASD</kbd> / Drag
              </div>
              <div className="rounded-lg border border-[#3b2a20] bg-[#fffaf0] px-2 py-1">
                <kbd className="font-extrabold text-[#e4572e]">Space</kbd> / R-Click
              </div>
              <div className="rounded-lg border border-[#3b2a20] bg-[#fffaf0] px-2 py-1">
                <kbd className="font-extrabold text-[#0284c7]">Shift/E</kbd> Dheel
              </div>
              <div className="rounded-lg border border-[#3b2a20] bg-[#fffaf0] px-2 py-1">
                <kbd className="font-extrabold">P</kbd> Pause · <kbd className="font-extrabold">M</kbd> Mute
              </div>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
