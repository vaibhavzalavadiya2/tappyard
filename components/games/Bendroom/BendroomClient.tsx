'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Gem,
  Grid2x2,
  Home,
  Lightbulb,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Settings,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import GameHeader from '@/components/tappyard/GameHeader';
import { updateDailyStreakValue } from '@/game/beltsort/logic';
import { getLocalDateString } from '@/game/beltsort/rng';
import { BENDROOM_CONFIG } from '@/game/bendroom/config';
import {
  BENDROOM_LEVELS,
  buildBendroomDailyShareText,
  computeBendroomDiamonds,
  getDailyLevelForDate,
  getLevelById,
  getTotalStars,
  loadBendroomProgress,
  saveBendroomProgress,
} from '@/game/bendroom/levels';
import {
  beginWallDrag,
  computeLevelStars,
  createPhysicsWorld,
  findClosestDraggableWallNode,
  releaseWallDrag,
  stepBendroomSimulation,
  triggerSyntheticWallShot,
  updateWallDrag,
} from '@/game/bendroom/physics';
import { clientPointToWorldCoords, renderBendroomScene } from '@/game/bendroom/renderer';
import { bendroomAudio } from '@/game/bendroom/audio';
import type {
  BendroomLevelDef,
  BendroomMode,
  BendroomSaveProgress,
  PhysicsWorldState,
  PlayScreen,
} from '@/game/bendroom/types';
import { triggerHaptic } from '@/lib/haptics';
import { addRecentGameId, incrementGamePlayCount, setGameBestScore } from '@/lib/highScores';
import { notifyLocalDataChanged, PROFILE_SYNCED_EVENT } from '@/lib/syncEvents';
import { addWalletDiamonds } from '@/lib/wallet';
import '../BeltSort/BeltSort.css';
import './Bendroom.css';

function trackGameEvent(eventName: 'run_start' | 'run_end', params: Record<string, string | number>) {
  if (typeof window === 'undefined') return;
  const g = (window as unknown as { gtag?: (...args: unknown[]) => void }).gtag;
  if (typeof g === 'function') {
    try {
      g('event', eventName, params);
    } catch {
      // ignore analytics error
    }
  }
}

interface CompletionResult {
  levelId: number;
  levelName: string;
  mode: BendroomMode;
  moves: number;
  parMoves: number;
  stars: 1 | 2 | 3;
  bestMoves: number;
  isNewBest: boolean;
  diamondsEarned: number;
  streak: number;
  shareText: string;
}

const DEFAULT_PROGRESS: BendroomSaveProgress = {
  unlockedLevel: 1,
  levelStars: {},
  levelBestMoves: {},
  tutorialDone: false,
  dailyCompletedDates: {},
  dailyStreak: 0,
  dailyLastDate: null,
  settings: {
    soundEnabled: true,
    hapticsEnabled: true,
    reducedMotion: false,
    hintsEnabled: true,
  },
};

function getPageTierSummary(pageIndex: number): string {
  if (pageIndex === 0) return 'Levels 1–15 · Learning & Early Obstacles';
  if (pageIndex === 1) return 'Levels 16–30 · Pinball & Moving Physics';
  if (pageIndex === 2) return 'Levels 31–45 · Gates, Magnets & Mastery';
  return 'Levels 46–50 · Architect Gauntlet';
}

interface BendroomClientProps {
  fontClassName?: string;
}

export default function BendroomClient({ fontClassName = '' }: BendroomClientProps) {
  const [screen, setScreen] = useState<PlayScreen>('home');
  const [progress, setProgress] = useState<BendroomSaveProgress>(DEFAULT_PROGRESS);
  const [todayDateStr, setTodayDateStr] = useState<string>('2026-12-01');
  const [muted, setMuted] = useState<boolean>(false);
  const [levelPage, setLevelPage] = useState<number>(0);

  // Active gameplay HUD mirror state (updated cleanly when values change, not every tick!)
  const [hudState, setHudState] = useState({
    levelId: 1,
    levelName: 'First Wave',
    parMoves: 2,
    mode: 'campaign' as BendroomMode,
    moves: 0,
    crystalsCollected: 0,
    isPulling: false,
    pullMeaningful: false,
    hintText: '',
  });
  const [hintDismissed, setHintDismissed] = useState<boolean>(false);
  const [completion, setCompletion] = useState<CompletionResult | null>(null);
  const [shareCopied, setShareCopied] = useState<boolean>(false);
  const [showFallbackShare, setShowFallbackShare] = useState<boolean>(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const playWrapRef = useRef<HTMLDivElement>(null);
  const playCanvasRef = useRef<HTMLCanvasElement>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);

  const worldRef = useRef<PhysicsWorldState>(createPhysicsWorld(getLevelById(1), 'campaign'));
  const previewWorldRef = useRef<PhysicsWorldState>(createPhysicsWorld(getLevelById(12), 'practice'));
  const screenRef = useRef<PlayScreen>('home');
  const progressRef = useRef<BendroomSaveProgress>(DEFAULT_PROGRESS);
  const todayDateRef = useRef<string>('2026-12-01');
  const completionLockRef = useRef<boolean>(false);

  // Keyboard wall selector/charger state
  const kbSideIdxRef = useRef<number>(2); // 0=top, 1=right, 2=bottom, 3=left
  const kbChargingRef = useRef<boolean>(false);
  const kbChargePxRef = useRef<number>(0);

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    progressRef.current = progress;
  }, [progress]);

  // Hydrate persisted progress, local date, OS reduced-motion preference & audio sync after SSR
  useEffect(() => {
    const loaded = loadBendroomProgress();
    const osReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (osReduced && !loaded.settings.reducedMotion) {
      loaded.settings.reducedMotion = true;
    }
    const today = getLocalDateString();
    todayDateRef.current = today;
    setTodayDateStr(today);
    setProgress(loaded);
    progressRef.current = loaded;
    setMuted(bendroomAudio.getMuted() || !loaded.settings.soundEnabled);
    setLevelPage(Math.floor((loaded.unlockedLevel - 1) / BENDROOM_CONFIG.OBJECTIVES.levelsPerPage));

    const handleSyncRefresh = () => {
      const refreshed = loadBendroomProgress();
      setProgress(refreshed);
      progressRef.current = refreshed;
    };
    window.addEventListener(PROFILE_SYNCED_EVENT, handleSyncRefresh);
    return () => window.removeEventListener(PROFILE_SYNCED_EVENT, handleSyncRefresh);
  }, []);

  const persistProgress = useCallback((next: BendroomSaveProgress) => {
    setProgress(next);
    progressRef.current = next;
    saveBendroomProgress(next);
    const totalStars = getTotalStars(next);
    setGameBestScore(BENDROOM_CONFIG.GAME_SLUG, totalStars);
    notifyLocalDataChanged('progress');
    notifyLocalDataChanged('score');
  }, []);

  const syncHudFromWorld = useCallback((w: PhysicsWorldState) => {
    const meaningful = w.drag.active && w.drag.pullPx >= BENDROOM_CONFIG.ELASTIC.minMeaningfulPullPx;
    setHudState({
      levelId: w.level.id,
      levelName: w.level.name,
      parMoves: w.level.parMoves,
      mode: w.mode,
      moves: w.moves,
      crystalsCollected: w.crystalsCollected,
      isPulling: w.drag.active,
      pullMeaningful: meaningful,
      hintText: w.level.hint ?? '',
    });
  }, []);

  const startLevel = useCallback(
    (level: BendroomLevelDef, mode: BendroomMode) => {
      bendroomAudio.unlockAudio();
      completionLockRef.current = false;
      kbChargingRef.current = false;
      kbChargePxRef.current = 0;

      const freshWorld = createPhysicsWorld(level, mode);
      worldRef.current = freshWorld;
      setHintDismissed(false);
      setCompletion(null);
      setShareCopied(false);
      setShowFallbackShare(false);
      syncHudFromWorld(freshWorld);
      setScreen('playing');
      screenRef.current = 'playing';

      addRecentGameId(BENDROOM_CONFIG.GAME_SLUG);
      incrementGamePlayCount(BENDROOM_CONFIG.GAME_SLUG);
      trackGameEvent('run_start', { game: BENDROOM_CONFIG.GAME_SLUG, mode, level: level.id });
    },
    [syncHudFromWorld]
  );

  const handleStartCampaignCurrent = useCallback(() => {
    const targetLevelId = Math.max(
      1,
      Math.min(BENDROOM_CONFIG.OBJECTIVES.totalCampaignLevels, progressRef.current.unlockedLevel)
    );
    startLevel(getLevelById(targetLevelId), 'campaign');
  }, [startLevel]);

  const handleStartDaily = useCallback(() => {
    const today = todayDateRef.current || getLocalDateString();
    const dailyLvl = getDailyLevelForDate(today);
    startLevel(dailyLvl, 'daily');
  }, [startLevel]);

  const handleStartPractice = useCallback(
    (levelId?: number) => {
      const targetId = levelId ?? Math.max(1, progressRef.current.unlockedLevel);
      startLevel(getLevelById(targetId), 'practice');
    },
    [startLevel]
  );

  const handleRestartLevel = useCallback(() => {
    bendroomAudio.playClick();
    const cur = worldRef.current;
    startLevel(cur.level, cur.mode);
  }, [startLevel]);

  const handleToggleMute = useCallback(() => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    bendroomAudio.setMuted(nextMuted);
    const updated: BendroomSaveProgress = {
      ...progressRef.current,
      settings: {
        ...progressRef.current.settings,
        soundEnabled: !nextMuted,
      },
    };
    persistProgress(updated);
  }, [muted, persistProgress]);

  const finalizeLevelCompletion = useCallback(
    (world: PhysicsWorldState) => {
      if (completionLockRef.current) return;
      completionLockRef.current = true;

      bendroomAudio.playLevelComplete();
      if (progressRef.current.settings.hapticsEnabled) {
        triggerHaptic('success');
      }

      const level = world.level;
      const mode = world.mode;
      const moves = Math.max(1, world.moves);
      const stars: 1 | 2 | 3 = mode === 'practice' ? 3 : computeLevelStars(moves, level.parMoves);

      const curProg = progressRef.current;
      const prevStars = curProg.levelStars[level.id] ?? 0;
      const prevBest = curProg.levelBestMoves[level.id];
      const isNewBest = mode !== 'practice' && (prevBest === undefined || moves < prevBest);
      const bestMoves = isNewBest ? moves : prevBest ?? moves;

      let diamondsEarned = 0;
      let newStreak = curProg.dailyStreak;
      const today = todayDateRef.current || getLocalDateString();

      if (mode === 'campaign') {
        const isFirstClear = prevStars === 0;
        const upgradedTo3 = !isFirstClear && prevStars < 3 && stars === 3;
        diamondsEarned = isFirstClear
          ? computeBendroomDiamonds(stars, true, false)
          : upgradedTo3
            ? computeBendroomDiamonds(3, false, false)
            : 0;

        const nextUnlocked = Math.min(
          BENDROOM_CONFIG.OBJECTIVES.totalCampaignLevels,
          Math.max(curProg.unlockedLevel, level.id + 1)
        );

        const nextProg: BendroomSaveProgress = {
          ...curProg,
          unlockedLevel: nextUnlocked,
          tutorialDone: true,
          levelStars: {
            ...curProg.levelStars,
            [level.id]: Math.max(prevStars, stars),
          },
          levelBestMoves: {
            ...curProg.levelBestMoves,
            [level.id]: bestMoves,
          },
        };
        persistProgress(nextProg);
      } else if (mode === 'daily') {
        const alreadyDoneToday = Boolean(curProg.dailyCompletedDates[today]);
        const isFirstDailyToday = !alreadyDoneToday;
        diamondsEarned = computeBendroomDiamonds(stars, false, isFirstDailyToday);

        if (isFirstDailyToday) {
          newStreak = updateDailyStreakValue(curProg.dailyLastDate ?? '', today, curProg.dailyStreak).streak;
        }

        const prevDaily = curProg.dailyCompletedDates[today];
        const nextDailyMoves = prevDaily ? Math.min(prevDaily.moves, moves) : moves;
        const nextDailyStars = prevDaily ? Math.max(prevDaily.stars, stars) : stars;

        const nextProg: BendroomSaveProgress = {
          ...curProg,
          tutorialDone: true,
          dailyStreak: newStreak,
          dailyLastDate: today,
          dailyCompletedDates: {
            ...curProg.dailyCompletedDates,
            [today]: {
              moves: nextDailyMoves,
              stars: nextDailyStars,
              levelId: level.id,
            },
          },
        };
        persistProgress(nextProg);
      }

      if (diamondsEarned > 0) {
        addWalletDiamonds(diamondsEarned);
        notifyLocalDataChanged('wallet');
      }

      trackGameEvent('run_end', {
        game: BENDROOM_CONFIG.GAME_SLUG,
        mode,
        level: level.id,
        moves,
        stars,
      });

      const shareText =
        mode === 'daily'
          ? buildBendroomDailyShareText({
              dateStr: today,
              levelName: level.name,
              moves,
              parMoves: level.parMoves,
              stars,
              streak: newStreak,
            })
          : '';

      setCompletion({
        levelId: level.id,
        levelName: level.name,
        mode,
        moves,
        parMoves: level.parMoves,
        stars,
        bestMoves,
        isNewBest,
        diamondsEarned,
        streak: newStreak,
        shareText,
      });

      // Short celebratory delay so player sees the marble spiral into the glowing portal
      setTimeout(() => {
        if (screenRef.current === 'playing') {
          setScreen('complete');
          screenRef.current = 'complete';
        }
      }, 360);
    },
    [persistProgress]
  );

  // Auto-pause on tab hidden or window blur during active play
  useEffect(() => {
    const pauseIfPlaying = () => {
      if (screenRef.current === 'playing' && !worldRef.current.completed) {
        if (worldRef.current.drag.active) {
          worldRef.current.drag.active = false;
          worldRef.current.drag.pointerId = null;
        }
        setScreen('paused');
        screenRef.current = 'paused';
      }
    };
    const onVis = () => {
      if (document.hidden) pauseIfPlaying();
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('blur', pauseIfPlaying);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('blur', pauseIfPlaying);
    };
  }, []);

  // Keyboard Accessibility (Arrows/WASD pick wall, hold Space/Enter to stretch, release to fire)
  useEffect(() => {
    const getWallTargetNode = (sideIdx: number): number => {
      const world = worldRef.current;
      const targets: [number, number][] = [
        [BENDROOM_CONFIG.WORLD.width * 0.5, 0],
        [BENDROOM_CONFIG.WORLD.width, BENDROOM_CONFIG.WORLD.height * 0.5],
        [BENDROOM_CONFIG.WORLD.width * 0.5, BENDROOM_CONFIG.WORLD.height],
        [0, BENDROOM_CONFIG.WORLD.height * 0.5],
      ];
      const [tx, ty] = targets[((sideIdx % 4) + 4) % 4];
      return findClosestDraggableWallNode(world, tx, ty, 90)?.nodeIdx ?? 8;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'm') {
        e.preventDefault();
        handleToggleMute();
        return;
      }

      if (screenRef.current !== 'playing' && screenRef.current !== 'paused') return;

      if (k === 'p' || k === 'escape') {
        e.preventDefault();
        if (screenRef.current === 'playing') {
          setScreen('paused');
          screenRef.current = 'paused';
        } else if (screenRef.current === 'paused') {
          setScreen('playing');
          screenRef.current = 'playing';
        }
        return;
      }

      if (screenRef.current !== 'playing') return;

      if (k === 'r') {
        e.preventDefault();
        handleRestartLevel();
        return;
      }

      if (k === 'arrowup' || k === 'w') {
        e.preventDefault();
        kbSideIdxRef.current = 0;
        worldRef.current.hoverNodeIdx = getWallTargetNode(0);
      } else if (k === 'arrowright' || k === 'd') {
        e.preventDefault();
        kbSideIdxRef.current = 1;
        worldRef.current.hoverNodeIdx = getWallTargetNode(1);
      } else if (k === 'arrowdown' || k === 's') {
        e.preventDefault();
        kbSideIdxRef.current = 2;
        worldRef.current.hoverNodeIdx = getWallTargetNode(2);
      } else if (k === 'arrowleft' || k === 'a') {
        e.preventDefault();
        kbSideIdxRef.current = 3;
        worldRef.current.hoverNodeIdx = getWallTargetNode(3);
      } else if ((k === ' ' || k === 'enter') && !e.repeat) {
        e.preventDefault();
        bendroomAudio.unlockAudio();
        const nodeIdx = getWallTargetNode(kbSideIdxRef.current);
        const node = worldRef.current.nodes[nodeIdx];
        if (node) {
          kbChargingRef.current = true;
          kbChargePxRef.current = 14;
          beginWallDrag(
            worldRef.current,
            nodeIdx,
            null,
            node.restX + node.nx * 14,
            node.restY + node.ny * 14
          );
          syncHudFromWorld(worldRef.current);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((k === ' ' || k === 'enter') && kbChargingRef.current) {
        kbChargingRef.current = false;
        const rel = releaseWallDrag(worldRef.current);
        if (rel.fired) {
          const stretchRatio = Math.min(
            1,
            rel.pullPx / BENDROOM_CONFIG.ELASTIC.maxDisplacementPx
          );
          bendroomAudio.playWallRelease(stretchRatio);
          if (progressRef.current.settings.hapticsEnabled) triggerHaptic('medium');
        }
        syncHudFromWorld(worldRef.current);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleRestartLevel, handleToggleMute, syncHudFromWorld]);

  // Main High-DPI Canvas Simulation & Render Loop (Active Play Stage)
  const isPlayStageActive = screen === 'playing' || screen === 'paused' || screen === 'complete';

  useEffect(() => {
    if (!isPlayStageActive) return;
    const canvas = playCanvasRef.current;
    const wrap = playWrapRef.current;
    if (!canvas || !wrap) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const drawPlayScene = () => {
      const world = worldRef.current;
      const dpr = canvas.width / BENDROOM_CONFIG.WORLD.canvasWidth;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const l1BottomNode =
        findClosestDraggableWallNode(
          world,
          BENDROOM_CONFIG.WORLD.width * 0.5,
          BENDROOM_CONFIG.WORLD.height,
          90
        )?.nodeIdx ?? 42;
      renderBendroomScene(ctx, world, {
        reducedMotion: progressRef.current.settings.reducedMotion,
        showTutorialHand:
          world.level.id === 1 && world.moves === 0 && screenRef.current === 'playing',
        tutorialTargetNodeIdx: l1BottomNode,
      });
      ctx.restore();
    };

    const syncCanvasDpr = () => {
      const rect = wrap.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const { canvasWidth, canvasHeight } = BENDROOM_CONFIG.WORLD;
      const scale = Math.min(rect.width / canvasWidth, rect.height / canvasHeight);
      const cssW = Math.max(120, Math.floor(canvasWidth * scale));
      const cssH = Math.max(156, Math.floor(canvasHeight * scale));
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;

      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const targetW = Math.round(canvasWidth * dpr);
      const targetH = Math.round(canvasHeight * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      drawPlayScene();
    };

    syncCanvasDpr();
    const ro = new ResizeObserver(syncCanvasDpr);
    ro.observe(wrap);

    let rafId = 0;
    let prevMs = performance.now();
    let lastMoves = -1;
    let lastCrystals = -1;
    let lastPullMeaningful = false;

    const tick = (nowMs: number) => {
      const rawDt = Math.max(0, (nowMs - prevMs) / 1000);
      prevMs = nowMs;
      const dt = Math.min(BENDROOM_CONFIG.FX.maxFrameDtSec, rawDt);

      const currentScreen = screenRef.current;
      const world = worldRef.current;

      if (currentScreen === 'playing' || currentScreen === 'complete') {
        // Keyboard hold charge ramp
        if (currentScreen === 'playing' && kbChargingRef.current && world.drag.active) {
          kbChargePxRef.current = Math.min(
            BENDROOM_CONFIG.ELASTIC.maxDisplacementPx,
            kbChargePxRef.current + 120 * dt
          );
          const anchor = world.nodes[world.drag.anchorNodeIdx];
          if (anchor) {
            updateWallDrag(
              world,
              anchor.restX + anchor.nx * kbChargePxRef.current,
              anchor.restY + anchor.ny * kbChargePxRef.current
            );
          }
        }

        if (currentScreen === 'playing' && dt > 0) {
          const events = stepBendroomSimulation(world, dt);

          if (events.crystalsGained > 0) {
            bendroomAudio.playCrystal(world.crystalsCollected);
            if (progressRef.current.settings.hapticsEnabled) triggerHaptic('light');
          }
          if (events.portalJustUnlocked) {
            bendroomAudio.playPortalUnlock();
          }
          if (events.marbleBouncedWall) {
            bendroomAudio.playImpact('wall');
          } else if (events.marbleBouncedObstacle === 'spike') {
            bendroomAudio.playImpact('spike');
            if (progressRef.current.settings.hapticsEnabled) triggerHaptic('warning');
          } else if (events.marbleBouncedObstacle === 'spring_bumper') {
            bendroomAudio.playImpact('spring_bumper');
          } else if (events.marbleBouncedObstacle) {
            bendroomAudio.playImpact('block');
          }
          if (events.levelCompleted) {
            finalizeLevelCompletion(world);
          }

          const meaningfulNow =
            world.drag.active && world.drag.pullPx >= BENDROOM_CONFIG.ELASTIC.minMeaningfulPullPx;
          if (
            world.moves !== lastMoves ||
            world.crystalsCollected !== lastCrystals ||
            meaningfulNow !== lastPullMeaningful
          ) {
            lastMoves = world.moves;
            lastCrystals = world.crystalsCollected;
            lastPullMeaningful = meaningfulNow;
            syncHudFromWorld(world);
          }
        }

        const dpr = canvas.width / BENDROOM_CONFIG.WORLD.canvasWidth;
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const l1BottomNode =
          findClosestDraggableWallNode(
            world,
            BENDROOM_CONFIG.WORLD.width * 0.5,
            BENDROOM_CONFIG.WORLD.height,
            90
          )?.nodeIdx ?? 42;
        renderBendroomScene(ctx, world, {
          reducedMotion: progressRef.current.settings.reducedMotion,
          showTutorialHand: world.level.id === 1 && world.moves === 0 && currentScreen === 'playing',
          tutorialTargetNodeIdx: l1BottomNode,
        });
        ctx.restore();
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [finalizeLevelCompletion, syncHudFromWorld, isPlayStageActive]);

  // Animated Ambient Preview Chamber on Screen 1 Home Screen (Reference Panel 1)
  useEffect(() => {
    if (screen !== 'home') return;
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const previewWorld = createPhysicsWorld(getLevelById(12), 'practice');
    previewWorldRef.current = previewWorld;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(BENDROOM_CONFIG.WORLD.canvasWidth * dpr);
    canvas.height = Math.round(BENDROOM_CONFIG.WORLD.canvasHeight * dpr);

    let rafId = 0;
    let prevMs = performance.now();
    let waveTimer = 0.7;
    let sideCursor = 0;

    const tickPreview = (nowMs: number) => {
      const rawDt = Math.max(0, (nowMs - prevMs) / 1000);
      prevMs = nowMs;
      const dt = Math.min(0.05, rawDt);

      waveTimer -= dt;
      if (waveTimer <= 0) {
        waveTimer = progressRef.current.settings.reducedMotion ? 3.2 : 1.95;
        const pts: [number, number][] = [
          [BENDROOM_CONFIG.WORLD.width, 280],
          [180, BENDROOM_CONFIG.WORLD.height],
          [0, 260],
          [180, 0],
        ];
        const [px, py] = pts[sideCursor % pts.length];
        sideCursor++;
        const nodeMatch = findClosestDraggableWallNode(previewWorld, px, py, 90);
        if (nodeMatch) {
          triggerSyntheticWallShot(previewWorld, nodeMatch.nodeIdx, 60);
        }
      }

      stepBendroomSimulation(previewWorld, dt);
      // Reset crystals gently if all collected in background preview loop
      if (previewWorld.completed || previewWorld.crystalsCollected >= 3) {
        for (const c of previewWorld.crystals) {
          c.collected = false;
          c.collectAnim = 0;
        }
        previewWorld.crystalsCollected = 0;
        previewWorld.portal.unlocked = false;
        previewWorld.completed = false;
        previewWorld.portalEnterAnim = 0;
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderBendroomScene(ctx, previewWorld, {
        reducedMotion: progressRef.current.settings.reducedMotion,
      });
      ctx.restore();
      rafId = requestAnimationFrame(tickPreview);
    };

    rafId = requestAnimationFrame(tickPreview);
    return () => cancelAnimationFrame(rafId);
  }, [screen]);

  // Canvas Pointer Handlers (Strict Elastic Wall Grab -> Stretch -> Release)
  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (screenRef.current !== 'playing') return;
      const canvas = playCanvasRef.current;
      if (!canvas) return;
      bendroomAudio.unlockAudio();

      const { wx, wy } = clientPointToWorldCoords(canvas, e.clientX, e.clientY);
      const grabR =
        e.pointerType === 'touch'
          ? BENDROOM_CONFIG.ELASTIC.grabRadiusPx + 14
          : BENDROOM_CONFIG.ELASTIC.grabRadiusPx;

      const match = findClosestDraggableWallNode(worldRef.current, wx, wy, grabR);
      if (!match) return;

      e.preventDefault();
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore if unsupported
      }

      if (beginWallDrag(worldRef.current, match.nodeIdx, e.pointerId, wx, wy)) {
        bendroomAudio.playStretchFeedback(0.15);
        if (progressRef.current.settings.hapticsEnabled) triggerHaptic('light');
        syncHudFromWorld(worldRef.current);
      }
    },
    [syncHudFromWorld]
  );

  const handleCanvasPointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (screenRef.current !== 'playing') return;
      const canvas = playCanvasRef.current;
      if (!canvas) return;

      const { wx, wy } = clientPointToWorldCoords(canvas, e.clientX, e.clientY);
      const world = worldRef.current;

      if (world.drag.active) {
        e.preventDefault();
        const prevPull = world.drag.pullPx;
        updateWallDrag(world, wx, wy);
        if (
          prevPull < BENDROOM_CONFIG.ELASTIC.minMeaningfulPullPx &&
          world.drag.pullPx >= BENDROOM_CONFIG.ELASTIC.minMeaningfulPullPx
        ) {
          bendroomAudio.playStretchFeedback(
            world.drag.pullPx / BENDROOM_CONFIG.ELASTIC.maxDisplacementPx
          );
          if (progressRef.current.settings.hapticsEnabled) triggerHaptic('light');
        }
      } else {
        const hover = findClosestDraggableWallNode(
          world,
          wx,
          wy,
          BENDROOM_CONFIG.ELASTIC.grabRadiusPx
        );
        world.hoverNodeIdx = hover ? hover.nodeIdx : null;
      }
    },
    []
  );

  const handleCanvasPointerEnd = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      const world = worldRef.current;
      if (!world.drag.active) return;

      e.preventDefault();
      try {
        if (playCanvasRef.current?.hasPointerCapture(e.pointerId)) {
          playCanvasRef.current.releasePointerCapture(e.pointerId);
        }
      } catch {
        // ignore
      }

      const rel = releaseWallDrag(world);
      if (rel.fired) {
        const stretchRatio = Math.min(
          1,
          rel.pullPx / BENDROOM_CONFIG.ELASTIC.maxDisplacementPx
        );
        bendroomAudio.playWallRelease(stretchRatio);
        if (progressRef.current.settings.hapticsEnabled) triggerHaptic('medium');
      }
      syncHudFromWorld(world);
    },
    [syncHudFromWorld]
  );

  const handleCopyShareCard = useCallback(async () => {
    if (!completion?.shareText) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(completion.shareText);
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 2200);
        return;
      }
    } catch {
      // fall through to manual box
    }
    setShowFallbackShare(true);
  }, [completion]);

  const totalStarsEarned = useMemo(() => getTotalStars(progress), [progress]);
  const totalMaxStars = BENDROOM_CONFIG.OBJECTIVES.totalCampaignLevels * 3;
  const dailyDoneToday = Boolean(progress.dailyCompletedDates[todayDateStr]);
  const totalPages = Math.ceil(
    BENDROOM_CONFIG.OBJECTIVES.totalCampaignLevels / BENDROOM_CONFIG.OBJECTIVES.levelsPerPage
  );
  const pageLevels = useMemo(() => {
    const start = levelPage * BENDROOM_CONFIG.OBJECTIVES.levelsPerPage;
    return BENDROOM_LEVELS.slice(start, start + BENDROOM_CONFIG.OBJECTIVES.levelsPerPage);
  }, [levelPage]);

  const activeTipMessage = useMemo(() => {
    if (hudState.levelId === 1) {
      if (hudState.pullMeaningful) return 'Now release! Watch the wave launch the marble.';
      if (hudState.moves === 0) return 'Drag the bottom wall downward outward, then release!';
      return 'Collect all 3 crystals to unlock and enter the swirling exit portal.';
    }
    if (hudState.mode === 'practice') {
      return 'Practice Sandbox: unlimited waves. Experiment with angles & obstacles!';
    }
    return hudState.hintText || 'Pull any glowing wall outward, then release to send an energy wave.';
  }, [hudState.hintText, hudState.levelId, hudState.mode, hudState.moves, hudState.pullMeaningful]);

  return (
    <div ref={stageRef} className={`bg-[#070b24] text-[#f6faff] ${fontClassName}`}>
      <GameHeader
        title="BENDROOM"
        category="Puzzle"
        gameId="bendroom"
        rightActions={
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Unmute game audio' : 'Mute game audio'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-800/80 text-slate-200 transition hover:bg-slate-700"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-cyan-300" />}
          </button>
        }
      />

      {/* Full-screen Play Viewport below GameHeader (0 page scroll when playing/navigating) */}
      <section
        id="game-stage"
        aria-label="BENDROOM interactive game stage"
        className="br-root relative flex h-[calc(100dvh-3rem)] sm:h-[calc(100dvh-3.5rem)] w-full flex-col items-center overflow-hidden"
      >
        {/* ================= ACTIVE GAMEPLAY CANVAS LAYER (Mounted while playing/paused/complete) ================= */}
        {(screen === 'playing' || screen === 'paused' || screen === 'complete') && (
          <div className="relative flex h-full w-full max-w-[560px] flex-col justify-between px-2 py-1.5 sm:py-2.5">
            {/* Top In-Level HUD Bar (Reference Panel 2) */}
            <header className="relative z-10 flex w-full items-center justify-between gap-2 px-1">
              <button
                type="button"
                aria-label="Pause game"
                onClick={() => {
                  bendroomAudio.playClick();
                  setScreen('paused');
                }}
                className="br-hud-icon-btn shrink-0"
              >
                <Pause className="h-4 w-4 fill-current" />
              </button>

              <div className="flex flex-col items-center gap-1 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    bendroomAudio.playClick();
                    setScreen('levels');
                  }}
                  title="Choose Level"
                  className="br-hud-pill px-4 py-1 text-center cursor-pointer transition hover:brightness-110"
                >
                  <span className="bs-font-display text-sm sm:text-base tracking-wide text-white uppercase">
                    {hudState.mode === 'daily'
                      ? `DAILY · L${hudState.levelId}`
                      : hudState.mode === 'practice'
                        ? `PRACTICE · L${hudState.levelId}`
                        : `LEVEL ${hudState.levelId}`}
                  </span>
                </button>

                {/* Crystal Counter Pill (0/3) */}
                <div className="br-hud-pill inline-flex items-center gap-1.5 px-3 py-0.5 text-xs font-bold">
                  <span
                    aria-hidden="true"
                    className="inline-block h-2.5 w-2.5 rotate-45 rounded-[2px] bg-gradient-to-br from-pink-200 via-fuchsia-400 to-purple-600 shadow-[0_0_8px_#ec62de]"
                  />
                  <span className="bs-font-body text-white tabular-nums">
                    {hudState.crystalsCollected} / 3
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <div className="br-hud-pill flex flex-col items-center px-3 py-0.5 leading-tight">
                  <span className="text-[9px] font-bold tracking-wider text-cyan-200/85 uppercase">
                    {hudState.mode === 'practice' ? 'MODE' : 'MOVES'}
                  </span>
                  <span className="bs-font-display text-sm text-white tabular-nums">
                    {hudState.mode === 'practice' ? `${hudState.moves} / ∞` : `${hudState.moves} / ${hudState.parMoves}`}
                  </span>
                </div>

                <button
                  type="button"
                  aria-label="Restart level"
                  onClick={handleRestartLevel}
                  className="br-hud-icon-btn shrink-0"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              </div>
            </header>

            {/* Center Responsive High-DPI Elastic Canvas Stage */}
            <div
              ref={playWrapRef}
              className="relative flex min-h-0 flex-1 w-full items-center justify-center py-1"
            >
              <canvas
                ref={playCanvasRef}
                aria-label={`BENDROOM level ${hudState.levelId} elastic chamber canvas`}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerEnd}
                onPointerCancel={handleCanvasPointerEnd}
                className="block touch-none select-none cursor-grab active:cursor-grabbing"
              />
            </div>

            {/* Bottom Contextual Hint Pill (matching Reference Panel 2) */}
            <div className="relative z-10 flex min-h-[38px] items-center justify-center px-1 pb-0.5">
              {progress.settings.hintsEnabled && !hintDismissed ? (
                <div className="br-hint-pill flex w-full max-w-[440px] items-center justify-between gap-2 px-3 py-1.5 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <Lightbulb className="h-4 w-4 shrink-0 text-amber-300 drop-shadow-[0_0_6px_rgba(255,212,92,0.8)]" />
                    <span className="bs-font-body truncate text-slate-100/95 sm:whitespace-normal">
                      {activeTipMessage}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label="Dismiss hint"
                    onClick={() => setHintDismissed(true)}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-300/80 hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-[11px] font-medium text-slate-400">
                  <span>{hudState.levelName}</span>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={() => {
                      bendroomAudio.playClick();
                      setScreen('tutorial');
                    }}
                    className="text-cyan-300 underline decoration-cyan-300/40 hover:text-cyan-200"
                  >
                    How to Play
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ================= SCREEN 1: HOME SCREEN ================= */}
        {screen === 'home' && (
          <div className="relative flex h-full w-full max-w-[520px] flex-col items-center justify-between px-4 py-2.5 sm:py-4 overflow-y-auto">
            {/* Top Utility Row */}
            <div className="flex w-full items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  bendroomAudio.playClick();
                  setScreen('levels');
                }}
                className="br-hud-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-cyan-100 transition hover:brightness-110"
              >
                <Grid2x2 className="h-3.5 w-3.5 text-cyan-300" />
                <span>Levels</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label="Practice Sandbox"
                  onClick={() => handleStartPractice(progress.unlockedLevel)}
                  className="br-hud-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-100 transition hover:brightness-110"
                >
                  <Sparkles className="h-3.5 w-3.5 text-fuchsia-300" />
                  <span>Practice</span>
                </button>
                <button
                  type="button"
                  aria-label="Open settings"
                  onClick={() => {
                    bendroomAudio.playClick();
                    setScreen('settings');
                  }}
                  className="br-hud-icon-btn h-9 w-9"
                >
                  <Settings className="h-4 w-4 text-cyan-200" />
                </button>
              </div>
            </div>

            {/* Iconic Curved BENDROOM Title + Tagline */}
            <div className="br-wordmark-wrap text-center mt-0.5">
              <div className="br-wordmark-arc">
                <div className="br-wordmark text-4xl sm:text-5xl font-black leading-none tracking-wide">
                  BENDROOM
                </div>
              </div>
              <p className="bs-font-body mt-1 rounded-full border border-cyan-400/25 bg-indigo-950/60 px-3.5 py-0.5 text-xs sm:text-sm font-semibold text-cyan-100/95 shadow-sm">
                {BENDROOM_CONFIG.TAGLINE}
              </p>
            </div>

            {/* Live Elastic Preview Stage matching Panel 1 */}
            <div className="relative flex min-h-0 flex-1 w-full items-center justify-center my-1">
              <div className="relative h-full max-h-[270px] sm:max-h-[320px] aspect-[520/680] flex items-center justify-center">
                <canvas
                  ref={previewCanvasRef}
                  aria-label="Live BENDROOM elastic chamber preview"
                  className="h-full w-full pointer-events-none"
                />
              </div>
            </div>

            {/* Primary CTA Stack */}
            <div className="flex w-full max-w-[380px] flex-col gap-2.5 pb-1">
              <button
                type="button"
                onClick={handleStartCampaignCurrent}
                className="br-btn-gold flex w-full items-center justify-center gap-2.5 py-3 sm:py-3.5 text-xl sm:text-2xl font-black tracking-wide"
              >
                <span className="bs-font-display">
                  {progress.unlockedLevel > 1 ? `PLAY · LVL ${progress.unlockedLevel}` : 'PLAY'}
                </span>
                <Play className="h-6 w-6 fill-current" />
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleStartDaily}
                  className="br-btn-indigo relative flex items-center justify-center gap-2 px-3 py-2.5 text-xs sm:text-sm font-extrabold transition hover:brightness-110 active:translate-y-0.5"
                >
                  <Calendar className="h-4 w-4 shrink-0 text-cyan-300" />
                  <div className="flex flex-col items-start leading-tight text-left">
                    <span className="bs-font-display inline-flex items-center gap-1.5 uppercase tracking-wide">
                      DAILY
                      {!dailyDoneToday && (
                        <span className="h-2 w-2 rounded-full bg-amber-300 shadow-[0_0_6px_rgba(255,212,92,0.9)]" />
                      )}
                    </span>
                    <span className="text-[10px] font-semibold text-cyan-200/80">
                      {dailyDoneToday
                        ? `Cleared ✓ · 🔥${progress.dailyStreak}`
                        : `Challenge · 🔥${progress.dailyStreak}`}
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    bendroomAudio.playClick();
                    setScreen('tutorial');
                  }}
                  className="br-btn-indigo flex items-center justify-center gap-2 px-3 py-2.5 text-xs sm:text-sm font-extrabold transition hover:brightness-110 active:translate-y-0.5"
                >
                  <BookOpen className="h-4 w-4 shrink-0 text-amber-300" />
                  <div className="flex flex-col items-start leading-tight text-left">
                    <span className="bs-font-display uppercase tracking-wide">HOW TO</span>
                    <span className="text-[10px] font-semibold text-slate-300/85">3-Step Guide</span>
                  </div>
                </button>
              </div>

              {/* Campaign Progress Bar Strip */}
              <button
                type="button"
                onClick={() => {
                  bendroomAudio.playClick();
                  setScreen('levels');
                }}
                className="br-hud-pill flex w-full items-center gap-2.5 px-3 py-2 text-left transition hover:brightness-110"
              >
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-400/20 border border-amber-300/50">
                  <Trophy className="h-3.5 w-3.5 text-amber-300" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between text-[11px] font-bold">
                    <span className="text-slate-200">Campaign Progress</span>
                    <span className="text-amber-300 tabular-nums">
                      {progress.unlockedLevel} / {BENDROOM_CONFIG.OBJECTIVES.totalCampaignLevels} · ⭐ {totalStarsEarned}
                    </span>
                  </div>
                  <div className="mt-1 h-2 w-full overflow-hidden rounded-full bg-slate-900/90 border border-blue-400/25">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-400 to-amber-300 transition-all duration-300"
                      style={{
                        width: `${Math.max(
                          4,
                          Math.round(
                            (progress.unlockedLevel / BENDROOM_CONFIG.OBJECTIVES.totalCampaignLevels) *
                              100
                          )
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* ================= SCREEN 5: LEVEL SELECT GRID ================= */}
        {screen === 'levels' && (
          <div className="relative z-30 flex h-full w-full max-w-[540px] flex-col justify-between px-4 py-3 overflow-y-auto">
            {/* Header Row matching Reference Panel 4 */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                aria-label="Back to home"
                onClick={() => {
                  bendroomAudio.playClick();
                  setScreen('home');
                }}
                className="br-hud-icon-btn"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>

              <span className="br-wordmark text-2xl sm:text-3xl font-black">BENDROOM</span>

              <div className="br-hud-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-extrabold">
                <Star className="h-4 w-4 fill-amber-300 text-amber-300" />
                <span className="tabular-nums text-white">
                  {totalStarsEarned} / {totalMaxStars}
                </span>
              </div>
            </div>

            {/* Tier & Page Subtitle */}
            <div className="my-2 text-center">
              <span className="inline-block rounded-full border border-blue-400/35 bg-indigo-950/75 px-3.5 py-1 text-xs font-bold text-cyan-200">
                {getPageTierSummary(levelPage)}
              </span>
            </div>

            {/* Grid with Left/Right Pagination Chevrons */}
            <div className="flex flex-1 min-h-0 items-center gap-1.5 sm:gap-2.5 my-1">
              <button
                type="button"
                aria-label="Previous levels page"
                disabled={levelPage === 0}
                onClick={() => {
                  bendroomAudio.playClick();
                  setLevelPage((p) => Math.max(0, p - 1));
                }}
                className="br-hud-icon-btn h-9 w-9 shrink-0 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>

              <div className="grid flex-1 grid-cols-4 sm:grid-cols-5 gap-2 sm:gap-2.5 content-center">
                {pageLevels.map((lvl) => {
                  const unlocked = lvl.id <= progress.unlockedLevel;
                  const isCurrent = lvl.id === progress.unlockedLevel;
                  const stars = progress.levelStars[lvl.id] ?? 0;

                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => startLevel(lvl, 'campaign')}
                      aria-label={
                        unlocked
                          ? `Play Level ${lvl.id}: ${lvl.name}, ${stars} stars`
                          : `Level ${lvl.id} locked`
                      }
                      className={`br-level-tile min-h-[64px] sm:min-h-[70px] ${
                        !unlocked
                          ? 'br-level-tile-locked'
                          : isCurrent
                            ? 'br-level-tile-current'
                            : ''
                      }`}
                    >
                      {unlocked ? (
                        <>
                          <span className="bs-font-display text-lg sm:text-xl leading-none text-white">
                            {lvl.id}
                          </span>
                          <div className="mt-1.5 flex items-center gap-0.5">
                            {[1, 2, 3].map((s) => (
                              <Star
                                key={s}
                                className={`h-3 w-3 ${
                                  s <= stars
                                    ? 'fill-amber-300 text-amber-300 drop-shadow-[0_0_4px_rgba(255,212,92,0.75)]'
                                    : 'fill-slate-800/80 text-slate-600/80'
                                }`}
                              />
                            ))}
                          </div>
                        </>
                      ) : (
                        <Lock className="h-5 w-5 text-slate-400/75" />
                      )}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                aria-label="Next levels page"
                disabled={levelPage >= totalPages - 1}
                onClick={() => {
                  bendroomAudio.playClick();
                  setLevelPage((p) => Math.min(totalPages - 1, p + 1));
                }}
                className="br-hud-icon-btn h-9 w-9 shrink-0 disabled:opacity-30 disabled:cursor-not-allowed"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>

            {/* Pagination Dots + Practice Launcher */}
            <div className="flex flex-col items-center gap-2 pt-2 pb-1">
              <div className="flex items-center gap-2">
                {Array.from({ length: totalPages }).map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Page ${idx + 1}`}
                    onClick={() => {
                      bendroomAudio.playClick();
                      setLevelPage(idx);
                    }}
                    className={`h-2.5 rounded-full transition-all ${
                      idx === levelPage ? 'w-7 bg-cyan-300' : 'w-2.5 bg-slate-600 hover:bg-slate-400'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={() => handleStartPractice(progress.unlockedLevel)}
                className="br-btn-indigo inline-flex items-center gap-2 px-4 py-2 text-xs font-extrabold text-fuchsia-200 transition hover:brightness-110"
              >
                <Sparkles className="h-3.5 w-3.5 text-fuchsia-300" />
                <span>Practice Level {progress.unlockedLevel} (No Move Limit)</span>
              </button>
            </div>
          </div>
        )}

        {/* ================= SCREEN 5B: HOW TO PLAY (3-STEP VISUAL TUTORIAL) ================= */}
        {screen === 'tutorial' && (
          <div className="relative z-30 flex h-full w-full max-w-[680px] flex-col justify-between px-4 py-3 overflow-y-auto">
            <div className="flex items-center justify-between">
              <button
                type="button"
                aria-label="Close tutorial"
                onClick={() => {
                  bendroomAudio.playClick();
                  setScreen('home');
                }}
                className="br-hud-icon-btn"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>

              <div className="br-hud-pill px-6 py-1.5">
                <h2 className="bs-font-display text-lg sm:text-xl tracking-wide text-white uppercase">
                  HOW TO PLAY
                </h2>
              </div>

              <div className="w-9" />
            </div>

            {/* 3 Illustrated Visual Steps (matching Reference Panel 5) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 my-2">
              {/* Step 1: PULL */}
              <div className="br-card br-pop-in flex flex-row sm:flex-col items-center gap-3 p-3 text-left sm:text-center">
                <div className="flex items-center justify-center rounded-xl bg-[#070d2c] border border-blue-400/35 p-2 shrink-0 w-24 h-24 sm:w-full sm:h-28">
                  <svg viewBox="0 0 120 96" className="h-full w-full" aria-hidden="true">
                    <path
                      d="M16 14 L82 14 Q98 14 96 48 Q98 82 82 82 L16 82"
                      fill="none"
                      stroke="#30DDF4"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                    <path
                      d="M78 14 Q112 48 78 82"
                      fill="none"
                      stroke="#EC62DE"
                      strokeWidth="5"
                      strokeLinecap="round"
                    />
                    <circle cx="96" cy="48" r="10" fill="rgba(48,221,244,0.3)" stroke="#FFF" strokeWidth="2" />
                    <path d="M72 43 L65 48 L72 53 M62 43 L55 48 L62 53" fill="none" stroke="#FFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1.5">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-cyan-400 text-xs font-black text-slate-950">
                      1
                    </span>
                    <span className="bs-font-display text-base text-white">PULL</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-200/90 leading-snug">
                    Grab any glowing wall section and drag it outward.
                  </p>
                </div>
              </div>

              {/* Step 2: RELEASE */}
              <div className="br-card br-pop-in flex flex-row sm:flex-col items-center gap-3 p-3 text-left sm:text-center">
                <div className="flex items-center justify-center rounded-xl bg-[#070d2c] border border-blue-400/35 p-2 shrink-0 w-24 h-24 sm:w-full sm:h-28">
                  <svg viewBox="0 0 120 96" className="h-full w-full" aria-hidden="true">
                    <line x1="94" y1="14" x2="94" y2="82" stroke="#9B68FF" strokeWidth="5" strokeLinecap="round" />
                    <path d="M84 22 A36 36 0 0 0 84 74" fill="none" stroke="#30DDF4" strokeWidth="3.5" strokeLinecap="round" />
                    <path d="M71 28 A26 26 0 0 0 71 68" fill="none" stroke="#38BDF8" strokeWidth="2.5" strokeLinecap="round" />
                    <circle cx="44" cy="48" r="11" fill="#30DDF4" stroke="#FFF" strokeWidth="2" />
                    <path d="M62 48 L50 48" stroke="#FFF" strokeWidth="2" strokeDasharray="3 3" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1.5">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-cyan-400 text-xs font-black text-slate-950">
                      2
                    </span>
                    <span className="bs-font-display text-base text-white">RELEASE</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-200/90 leading-snug">
                    Let go to snap the wall and launch an energy wave at the marble.
                  </p>
                </div>
              </div>

              {/* Step 3: MOVE & WIN */}
              <div className="br-card br-pop-in flex flex-row sm:flex-col items-center gap-3 p-3 text-left sm:text-center">
                <div className="flex items-center justify-center rounded-xl bg-[#070d2c] border border-blue-400/35 p-2 shrink-0 w-24 h-24 sm:w-full sm:h-28">
                  <svg viewBox="0 0 120 96" className="h-full w-full" aria-hidden="true">
                    <circle cx="88" cy="58" r="16" fill="none" stroke="#30DDF4" strokeWidth="3.5" />
                    <circle cx="88" cy="58" r="9" fill="none" stroke="#398BFF" strokeWidth="2.5" />
                    <circle cx="88" cy="58" r="3" fill="#FFF" />
                    <polygon points="62,16 72,26 62,36 52,26" fill="#EC62DE" stroke="#FFF" strokeWidth="1.8" />
                    <circle cx="28" cy="56" r="10" fill="#30DDF4" stroke="#FFF" strokeWidth="2" />
                    <line x1="40" y1="50" x2="54" y2="34" stroke="#67E8F9" strokeWidth="2" strokeDasharray="3 3" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1.5">
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-cyan-400 text-xs font-black text-slate-950">
                      3
                    </span>
                    <span className="bs-font-display text-base text-white">MOVE & WIN</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-200/90 leading-snug">
                    Collect all 3 crystals to unlock the portal and finish under Par!
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pb-1">
              <button
                type="button"
                onClick={() => startLevel(getLevelById(1), 'campaign')}
                className="br-btn-gold flex w-full sm:w-auto items-center justify-center gap-2 px-8 py-3 text-lg font-black"
              >
                <span className="bs-font-display">PLAY LEVEL 1</span>
                <Play className="h-5 w-5 fill-current" />
              </button>
              <button
                type="button"
                onClick={() => handleStartPractice(1)}
                className="br-btn-indigo flex w-full sm:w-auto items-center justify-center gap-2 px-5 py-3 text-sm font-bold"
              >
                <Sparkles className="h-4 w-4 text-fuchsia-300" />
                <span>Practice Mode</span>
              </button>
            </div>
          </div>
        )}

        {/* ================= OVERLAY: LEVEL COMPLETE (Reference Panel 3) ================= */}
        {screen === 'complete' && completion && (
          <div className="fixed sm:absolute inset-0 z-40 flex items-center justify-center bg-[#060920]/82 backdrop-blur-md p-3 overflow-y-auto">
            <div className="br-pop-in flex w-full max-w-[390px] flex-col items-center">
              {/* Ribbon Banner */}
              <div className="br-ribbon-banner w-full py-2.5 text-center">
                <h2 className="bs-font-display text-xl sm:text-2xl font-black tracking-wide text-amber-200 uppercase drop-shadow">
                  {completion.mode === 'daily'
                    ? 'DAILY COMPLETE!'
                    : completion.mode === 'practice'
                      ? 'PRACTICE CLEAR!'
                      : completion.levelId === BENDROOM_CONFIG.OBJECTIVES.totalCampaignLevels
                        ? 'CAMPAIGN COMPLETE!'
                        : 'LEVEL COMPLETE!'}
                </h2>
              </div>

              {/* 3 Animated Gold Stars */}
              <div className="my-3 flex items-end justify-center gap-3">
                {[1, 2, 3].map((s) => {
                  const earned = s <= completion.stars;
                  return (
                    <Star
                      key={s}
                      style={{ animationDelay: `${s * 110}ms` }}
                      className={`br-star-pop ${s === 2 ? 'h-14 w-14 -translate-y-1.5' : 'h-11 w-11'} ${
                        earned
                          ? 'fill-amber-300 text-amber-300 drop-shadow-[0_0_14px_rgba(255,212,92,0.85)]'
                          : 'fill-slate-800/80 text-slate-600/80'
                      }`}
                    />
                  );
                })}
              </div>

              {/* Stats Panel */}
              <div className="br-card w-full p-4">
                <div className="mb-2 text-center text-xs font-bold uppercase tracking-wider text-cyan-200/85">
                  Level {completion.levelId} · {completion.levelName}
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex items-center justify-between border-b border-blue-400/20 pb-1.5">
                    <span className="font-semibold text-slate-200">Moves</span>
                    <span className="bs-font-display text-base text-white tabular-nums">
                      {completion.moves}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-b border-blue-400/20 pb-1.5">
                    <span className="font-semibold text-slate-200">Par Moves</span>
                    <span className="bs-font-display text-base text-cyan-200 tabular-nums">
                      ≤ {completion.parMoves}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-200">Best Moves</span>
                    <div className="flex items-center gap-2">
                      <span className="bs-font-display text-base text-amber-300 tabular-nums">
                        {completion.bestMoves}
                      </span>
                      {completion.isNewBest && (
                        <span className="rounded-md bg-emerald-500 px-1.5 py-0.5 text-[10px] font-black text-white">
                          NEW!
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Crystals Summary Bar */}
                <div className="mt-3 flex items-center justify-between rounded-xl border border-blue-400/35 bg-[#0b153c] px-3 py-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-block h-3 w-3 rotate-45 rounded-[2px] bg-gradient-to-br from-pink-200 via-fuchsia-400 to-purple-600" />
                    <span className="text-sm font-bold text-white">Crystals</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="bs-font-display text-sm text-white">3 / 3</span>
                    <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-white">
                      <Check className="h-3.5 w-3.5 stroke-[3]" />
                    </span>
                  </div>
                </div>

                {/* Diamonds Earned Badge */}
                {completion.diamondsEarned > 0 && (
                  <div className="mt-2.5 flex items-center justify-center gap-1.5 rounded-xl bg-cyan-500/15 border border-cyan-400/35 py-1.5 text-xs font-extrabold text-cyan-200">
                    <Gem className="h-4 w-4 text-cyan-300" />
                    <span>+{completion.diamondsEarned} TAPPYARD Diamonds Added!</span>
                  </div>
                )}

                {/* Daily Share Card */}
                {completion.mode === 'daily' && completion.shareText && (
                  <div className="mt-3 flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={handleCopyShareCard}
                      className="br-btn-cyan flex w-full items-center justify-center gap-2 py-2 text-xs font-black uppercase tracking-wide"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      <span>{shareCopied ? 'Daily Result Copied ✓' : 'Copy Daily Share Card'}</span>
                    </button>
                    {showFallbackShare && (
                      <textarea
                        readOnly
                        rows={4}
                        value={completion.shareText}
                        onFocus={(e) => e.currentTarget.select()}
                        className="w-full rounded-lg border border-blue-400/40 bg-slate-950/90 p-2 text-[11px] text-slate-200"
                      />
                    )}
                  </div>
                )}
              </div>

              {/* Action Row: HOME · NEXT ▶ · REPLAY (Reference Panel 3) */}
              <div className="mt-3.5 flex w-full items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    bendroomAudio.playClick();
                    setScreen('home');
                  }}
                  aria-label="Go to Home"
                  className="br-btn-indigo flex flex-col items-center justify-center px-4 py-2 text-[10px] font-extrabold uppercase"
                >
                  <Home className="h-5 w-5" />
                  <span className="mt-0.5">HOME</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (completion.mode === 'daily') {
                      setScreen('home');
                      return;
                    }
                    const nextId = completion.levelId + 1;
                    if (nextId <= BENDROOM_CONFIG.OBJECTIVES.totalCampaignLevels) {
                      startLevel(getLevelById(nextId), completion.mode);
                    } else {
                      setScreen('levels');
                    }
                  }}
                  className="br-btn-gold flex flex-1 items-center justify-center gap-2 py-3 text-lg sm:text-xl font-black"
                >
                  <span className="bs-font-display">
                    {completion.mode === 'daily'
                      ? 'DONE'
                      : completion.levelId < BENDROOM_CONFIG.OBJECTIVES.totalCampaignLevels
                        ? 'NEXT'
                        : 'LEVELS'}
                  </span>
                  <Play className="h-5 w-5 fill-current" />
                </button>

                <button
                  type="button"
                  onClick={handleRestartLevel}
                  aria-label="Replay Level"
                  className="br-btn-indigo flex flex-col items-center justify-center px-4 py-2 text-[10px] font-extrabold uppercase"
                >
                  <RotateCcw className="h-5 w-5" />
                  <span className="mt-0.5">REPLAY</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ================= OVERLAY: PAUSE MENU ================= */}
        {screen === 'paused' && (
          <div className="fixed sm:absolute inset-0 z-40 flex items-center justify-center bg-[#060920]/80 backdrop-blur-md p-4">
            <div className="br-card br-pop-in flex w-full max-w-[330px] flex-col gap-2.5 p-5 text-center">
              <h2 className="bs-font-display text-2xl font-black text-white uppercase">PAUSED</h2>
              <p className="text-xs font-semibold text-cyan-200/85">
                Level {hudState.levelId} · {hudState.levelName}
              </p>

              <button
                type="button"
                onClick={() => {
                  bendroomAudio.playClick();
                  setScreen('playing');
                }}
                className="br-btn-gold mt-1 flex w-full items-center justify-center gap-2 py-2.5 text-lg font-black"
              >
                <Play className="h-5 w-5 fill-current" />
                <span className="bs-font-display">RESUME</span>
              </button>

              <button
                type="button"
                onClick={handleRestartLevel}
                className="br-btn-indigo flex w-full items-center justify-center gap-2 py-2.5 text-sm font-bold"
              >
                <RotateCcw className="h-4 w-4 text-cyan-300" />
                <span>Restart Level</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  bendroomAudio.playClick();
                  setScreen('levels');
                }}
                className="br-btn-indigo flex w-full items-center justify-center gap-2 py-2.5 text-sm font-bold"
              >
                <Grid2x2 className="h-4 w-4 text-cyan-300" />
                <span>Level Select</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  bendroomAudio.playClick();
                  setScreen('home');
                }}
                className="br-btn-indigo flex w-full items-center justify-center gap-2 py-2.5 text-sm font-bold"
              >
                <Home className="h-4 w-4 text-amber-300" />
                <span>Home Screen</span>
              </button>
            </div>
          </div>
        )}

        {/* ================= OVERLAY: SETTINGS ================= */}
        {screen === 'settings' && (
          <div className="fixed sm:absolute inset-0 z-40 flex items-center justify-center bg-[#060920]/82 backdrop-blur-md p-4">
            <div className="br-card br-pop-in flex w-full max-w-[350px] flex-col gap-3 p-5">
              <div className="flex items-center justify-between">
                <h2 className="bs-font-display text-xl font-black text-white uppercase">Settings</h2>
                <button
                  type="button"
                  aria-label="Close settings"
                  onClick={() => {
                    bendroomAudio.playClick();
                    setScreen('home');
                  }}
                  className="br-hud-icon-btn h-8 w-8"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {(
                [
                  { key: 'soundEnabled', label: 'Sound Effects' },
                  { key: 'hapticsEnabled', label: 'Vibration Feedback' },
                  { key: 'reducedMotion', label: 'Reduced Motion' },
                  { key: 'hintsEnabled', label: 'In-Level Hints' },
                ] as const
              ).map((item) => {
                const enabled = progress.settings[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      bendroomAudio.playClick();
                      const nextSettings = {
                        ...progressRef.current.settings,
                        [item.key]: !enabled,
                      };
                      if (item.key === 'soundEnabled') {
                        setMuted(enabled);
                        bendroomAudio.setMuted(enabled);
                      }
                      persistProgress({
                        ...progressRef.current,
                        settings: nextSettings,
                      });
                    }}
                    className="flex items-center justify-between rounded-xl border border-blue-400/25 bg-[#0b153c] px-3.5 py-2.5 text-sm font-bold text-white transition hover:border-cyan-400/50"
                  >
                    <span>{item.label}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-black ${
                        enabled ? 'bg-emerald-500 text-white' : 'bg-slate-700 text-slate-300'
                      }`}
                    >
                      {enabled ? 'ON' : 'OFF'}
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  bendroomAudio.playClick();
                  setScreen('tutorial');
                }}
                className="br-btn-indigo mt-1 flex w-full items-center justify-center gap-2 py-2.5 text-xs font-extrabold uppercase"
              >
                <BookOpen className="h-4 w-4 text-amber-300" />
                <span>Replay 3-Step Tutorial</span>
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
