'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Calendar,
  Check,
  Copy,
  Flame,
  Gem,
  Heart,
  Home,
  Lightbulb,
  Pause,
  Play,
  RotateCcw,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { getLocalDateString } from '@/game/beltsort/rng';
import { addRecentGameId, incrementGamePlayCount, setGameBestScore } from '@/lib/highScores';
import { trackGameRunEnd, trackGameRunStart } from '@/lib/analytics';
import { triggerHaptic } from '@/lib/haptics';
import { notifyLocalDataChanged, PROFILE_SYNCED_EVENT } from '@/lib/syncEvents';
import { addWalletDiamonds } from '@/lib/wallet';
import { jamOutAudio } from '@/lib/games/jam-out/audio';
import { JAM_OUT_CONFIG } from '@/lib/games/jam-out/config';
import {
  buildOcc,
  DX,
  DY,
  exitCells,
  generateBoardForMode,
  getDailySeedString,
  isFree,
} from '@/lib/games/jam-out/generator';
import {
  advanceComboOnClear,
  buildDailyShareText,
  computeBoardLayout,
  computeDailyStars,
  computeDailyTotalSeconds,
  computeNextStreak,
  computeQuickClearPoints,
  computeQuickLevelBonus,
  computeQuickStars,
  createDefaultJamOutStorage,
  findFirstBlockingHit,
  findFirstFreePiece,
  formatDailyTime,
  getComboMilestoneWord,
  getRecentWeekDates,
  hitTestPiece,
  loadJamOutStorage,
  resetComboState,
  saveJamOutStorage,
  tickComboTimer,
} from '@/lib/games/jam-out/logic';
import {
  renderJamOutScene,
  type BlockerHighlight,
  type JamOutVisualState,
} from '@/lib/games/jam-out/renderer';
import type {
  BoardLayoutMetrics,
  JamOutMode,
  JamOutPiece,
  JamOutScreen,
  JamOutStorageV1,
  SlidingPieceAnim,
} from '@/lib/games/jam-out/types';
import './JamOut.css';

interface JamOutClientProps {
  fontClassName?: string;
}

interface EngineState {
  mode: JamOutMode;
  level: number;
  cols: number;
  rows: number;
  layout: BoardLayoutMetrics;
  pieces: JamOutPiece[];
  totalPieces: number;
  piecesLeft: number;
  sliding: SlidingPieceAnim[];
  elapsedSec: number;
  levelElapsedSec: number;
  timeSec: number;
  taps: number;
  bumps: number;
  hintsRemaining: number;
  hintsUsed: number;
  hearts: number;
  score: number;
  combo: number;
  maxComboRun: number;
  comboTimerSec: number;
  comboPopTimer: number;
  tapLog: ('clear' | 'bump')[];
  unlockTimers: Map<number, number>;
  hintPieceId: number | null;
  hoveredPieceId: number | null;
  blockerHighlight: BlockerHighlight | null;
  boardShakeTimer: number;
  boardBounceTimer: number;
  edgeFlashColor: string | null;
  edgeFlashAlpha: number;
  confettiTimer: number;
  confettiSpawnAccum: number;
  clearLockTimer: number;
  pendingOutcome: 'next_level' | 'daily_win' | 'quick_over' | null;
  sessionDiamonds: number;
  piecesClearedSinceSave: number;
  progressMilestonesHit: Set<number>;
  particles: JamOutVisualState['particles'];
  wordPops: JamOutVisualState['wordPops'];
  floatingTags: JamOutVisualState['floatingTags'];
}

interface ResultSummary {
  mode: JamOutMode;
  levelReached: number;
  stars: 1 | 2 | 3;
  score: number;
  totalSeconds: number;
  taps: number;
  bumps: number;
  streak: number;
  isNewBest: boolean;
  previousDailyBest: number | null;
  diamondsEarned: number;
  maxCombo: number;
  lastBoardCleared: number;
  lastBoardTotal: number;
  shareText: string;
  tapLog: ('clear' | 'bump')[];
}

function getWeekdayShortLabel(dateStr: string): string {
  const parts = dateStr.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
  const day = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2])).getUTCDay();
  return ['S', 'M', 'T', 'W', 'T', 'F', 'S'][day] ?? '';
}

function mergeRecentDate(existing: string[] | undefined, today: string): string[] {
  const set = new Set(existing ?? []);
  set.add(today);
  return Array.from(set).sort().slice(-14);
}

function makeEmptyEngine(): EngineState {
  const layout = computeBoardLayout(9, 12);
  return {
    mode: 'daily',
    level: 1,
    cols: 9,
    rows: 12,
    layout,
    pieces: [],
    totalPieces: 0,
    piecesLeft: 0,
    sliding: [],
    elapsedSec: 0,
    levelElapsedSec: 0,
    timeSec: 0,
    taps: 0,
    bumps: 0,
    hintsRemaining: 1,
    hintsUsed: 0,
    hearts: 3,
    score: 0,
    combo: 0,
    maxComboRun: 0,
    comboTimerSec: 0,
    comboPopTimer: 0,
    tapLog: [],
    unlockTimers: new Map(),
    hintPieceId: null,
    hoveredPieceId: null,
    blockerHighlight: null,
    boardShakeTimer: 0,
    boardBounceTimer: 0,
    edgeFlashColor: null,
    edgeFlashAlpha: 0,
    confettiTimer: 0,
    confettiSpawnAccum: 0,
    clearLockTimer: 0,
    pendingOutcome: null,
    sessionDiamonds: 0,
    piecesClearedSinceSave: 0,
    progressMilestonesHit: new Set(),
    particles: [],
    wordPops: [],
    floatingTags: [],
  };
}

export default function JamOutClient({ fontClassName = '' }: JamOutClientProps) {
  const [screen, setScreen] = useState<JamOutScreen>('menu');
  const [storage, setStorage] = useState<JamOutStorageV1>(createDefaultJamOutStorage);
  const [todayStr, setTodayStr] = useState<string>('2026-12-02');
  const [muted, setMuted] = useState<boolean>(false);
  const [reducedMotion, setReducedMotion] = useState<boolean>(false);

  const [hud, setHud] = useState({
    mode: 'daily' as JamOutMode,
    level: 1,
    displayTime: '0:00.0',
    score: 0,
    piecesLeft: 0,
    bumps: 0,
    hearts: 3,
    hintsRemaining: 1,
    combo: 0,
    punchKey: 0,
    bumpFlash: false,
  });

  const [result, setResult] = useState<ResultSummary | null>(null);
  const [displayQuickCount, setDisplayQuickCount] = useState<number>(0);
  const [shareCopied, setShareCopied] = useState<boolean>(false);
  const [showFallbackShare, setShowFallbackShare] = useState<boolean>(false);

  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engRef = useRef<EngineState>(makeEmptyEngine());
  const screenRef = useRef<JamOutScreen>('menu');
  const storageRef = useRef<JamOutStorageV1>(createDefaultJamOutStorage());
  const todayRef = useRef<string>('2026-12-02');
  const reducedMotionRef = useRef<boolean>(false);

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    storageRef.current = storage;
  }, [storage]);

  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  // Hydrate persisted storage, local date, reduced-motion preference & cloud sync listener
  useEffect(() => {
    const loaded = loadJamOutStorage();
    const today = getLocalDateString();
    todayRef.current = today;
    setTodayStr(today);
    setStorage(loaded);
    storageRef.current = loaded;
    setMuted(jamOutAudio.getMuted() || loaded.soundEnabled === false);

    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setReducedMotion(true);
      reducedMotionRef.current = true;
    }

    const onSync = () => {
      const next = loadJamOutStorage();
      setStorage(next);
      storageRef.current = next;
    };
    window.addEventListener(PROFILE_SYNCED_EVENT, onSync);
    return () => window.removeEventListener(PROFILE_SYNCED_EVENT, onSync);
  }, []);

  const syncHud = useCallback((bumpPunch = false, triggerBumpFlash = false) => {
    const e = engRef.current;
    const totalSec = computeDailyTotalSeconds(e.elapsedSec, e.bumps, e.hintsUsed);
    setHud((prev) => ({
      mode: e.mode,
      level: e.level,
      displayTime: formatDailyTime(totalSec),
      score: e.score,
      piecesLeft: e.piecesLeft,
      bumps: e.bumps,
      hearts: e.hearts,
      hintsRemaining: e.hintsRemaining,
      combo: e.combo,
      punchKey: bumpPunch ? prev.punchKey + 1 : prev.punchKey,
      bumpFlash: triggerBumpFlash ? true : prev.bumpFlash,
    }));
    if (triggerBumpFlash) {
      setTimeout(() => {
        setHud((prev) => ({ ...prev, bumpFlash: false }));
      }, 340);
    }
  }, []);

  const loadBoard = useCallback(
    (mode: JamOutMode, level: number, seedStr: string, preserveScore = false) => {
      const { pieces, C, R } = generateBoardForMode(mode, level, seedStr);
      const layout = computeBoardLayout(C, R);
      const cur = engRef.current;
      cur.mode = mode;
      cur.level = level;
      cur.cols = C;
      cur.rows = R;
      cur.layout = layout;
      cur.pieces = pieces;
      cur.totalPieces = pieces.length;
      cur.piecesLeft = pieces.length;
      cur.sliding = [];
      cur.levelElapsedSec = 0;
      cur.hintsRemaining = JAM_OUT_CONFIG.GAMEPLAY.hintsPerRun;
      cur.hintPieceId = null;
      cur.hoveredPieceId = null;
      cur.blockerHighlight = null;
      cur.unlockTimers = new Map();
      cur.clearLockTimer = 0;
      cur.pendingOutcome = null;
      cur.progressMilestonesHit = new Set();
      cur.wordPops = [];
      cur.floatingTags = [];
      cur.particles = [];
      cur.boardBounceTimer = 0;
      cur.edgeFlashColor = null;
      cur.edgeFlashAlpha = 0;
      cur.confettiTimer = 0;

      if (!preserveScore) {
        cur.elapsedSec = 0;
        cur.taps = 0;
        cur.bumps = 0;
        cur.hintsUsed = 0;
        cur.hearts = JAM_OUT_CONFIG.GAMEPLAY.quickStartingHearts;
        cur.score = 0;
        cur.combo = 0;
        cur.maxComboRun = 0;
        cur.comboTimerSec = 0;
        cur.comboPopTimer = 0;
        cur.sessionDiamonds = 0;
        cur.piecesClearedSinceSave = 0;
        cur.tapLog = [];
      } else {
        cur.combo = 0;
        cur.comboTimerSec = 0;
      }

      syncHud(false, false);
    },
    [syncHud]
  );

  const startDailyPuzzle = useCallback(() => {
    jamOutAudio.unlock();
    jamOutAudio.playButtonClick();
    const today = todayRef.current || getLocalDateString();
    loadBoard('daily', 1, getDailySeedString(today), false);
    setResult(null);
    setShareCopied(false);
    setShowFallbackShare(false);
    setScreen('playing');
    screenRef.current = 'playing';
    addRecentGameId(JAM_OUT_CONFIG.SLUG);
    incrementGamePlayCount(JAM_OUT_CONFIG.SLUG);
    trackGameRunStart('jam-out', { mode: 'daily' });
  }, [loadBoard]);

  const startQuickPlay = useCallback(() => {
    jamOutAudio.unlock();
    jamOutAudio.playButtonClick();
    const seedStr = `jo-q-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    loadBoard('quick', 1, seedStr, false);
    setResult(null);
    setShareCopied(false);
    setShowFallbackShare(false);
    setScreen('playing');
    screenRef.current = 'playing';
    addRecentGameId(JAM_OUT_CONFIG.SLUG);
    incrementGamePlayCount(JAM_OUT_CONFIG.SLUG);
    trackGameRunStart('jam-out', { mode: 'quick' });
  }, [loadBoard]);

  const finalizeRunOutcome = useCallback(
    (outcome: 'next_level' | 'daily_win' | 'quick_over') => {
      const e = engRef.current;
      const today = todayRef.current || getLocalDateString();
      const curStore = storageRef.current;

      const basePiecesCleared = e.piecesClearedSinceSave;
      e.piecesClearedSinceSave = 0;
      const baseBestCombo = Math.max(curStore.bestCombo ?? 0, e.maxComboRun);

      if (outcome === 'next_level') {
        const bonus = computeQuickLevelBonus(e.level);
        e.score += bonus;
        const isMilestone = e.level % JAM_OUT_CONFIG.DIAMONDS.quickMilestoneEveryLevels === 0;
        const levelDiamonds =
          JAM_OUT_CONFIG.DIAMONDS.quickLevelClear +
          (isMilestone ? JAM_OUT_CONFIG.DIAMONDS.quickMilestoneBonus : 0);
        e.sessionDiamonds += levelDiamonds;
        addWalletDiamonds(levelDiamonds);
        notifyLocalDataChanged('wallet');

        const nextBest = Math.max(curStore.bestQuick, e.score);
        const nextStore: JamOutStorageV1 = {
          ...curStore,
          bestQuick: nextBest,
          bestCombo: baseBestCombo,
          totalBoardsCleared: (curStore.totalBoardsCleared ?? 0) + 1,
          totalPiecesCleared: (curStore.totalPiecesCleared ?? 0) + basePiecesCleared,
          recentDates: mergeRecentDate(curStore.recentDates, today),
        };
        setStorage(nextStore);
        storageRef.current = nextStore;
        saveJamOutStorage(nextStore);
        if (e.score > curStore.bestQuick) {
          setGameBestScore(JAM_OUT_CONFIG.SLUG, e.score);
          notifyLocalDataChanged('score');
        }

        const nextLevel = e.level + 1;
        loadBoard('quick', nextLevel, `jo-q-${Date.now()}-${nextLevel}`, true);
        return;
      }

      if (outcome === 'daily_win') {
        const totalSec = computeDailyTotalSeconds(e.elapsedSec, e.bumps, e.hintsUsed);
        const stars = computeDailyStars(e.bumps);
        const isFirstToday = curStore.dailyDate !== today || !curStore.dailyClearedToday;
        const prevThreeStarBonus = curStore.dailyThreeStarDate === today;
        const earnedThreeStarBonus = stars === 3 && !prevThreeStarBonus;
        const nextStreak = computeNextStreak(curStore.streak, curStore.lastPlayed, today);
        const prevBestToday = curStore.dailyDate === today ? curStore.dailyBest : null;
        const isNewBest = prevBestToday === null || totalSec < prevBestToday;
        const nextDailyBest = isNewBest ? totalSec : prevBestToday;

        let diamondsEarned = 0;
        if (isFirstToday) diamondsEarned += JAM_OUT_CONFIG.DIAMONDS.dailyFirstClear;
        if (earnedThreeStarBonus) diamondsEarned += JAM_OUT_CONFIG.DIAMONDS.dailyThreeStarBonus;

        const nextStore: JamOutStorageV1 = {
          ...curStore,
          dailyDate: today,
          dailyBest: nextDailyBest,
          dailyClearedToday: true,
          dailyBestStars:
            curStore.dailyDate === today
              ? Math.max(curStore.dailyBestStars ?? 0, stars)
              : stars,
          dailyThreeStarDate:
            stars === 3 ? today : (curStore.dailyThreeStarDate ?? null),
          streak: nextStreak,
          lastPlayed: today,
          bestCombo: baseBestCombo,
          totalBoardsCleared: (curStore.totalBoardsCleared ?? 0) + 1,
          totalPiecesCleared: (curStore.totalPiecesCleared ?? 0) + basePiecesCleared,
          perfectDailies:
            (curStore.perfectDailies ?? 0) + (e.bumps === 0 ? 1 : 0),
          recentDates: mergeRecentDate(curStore.recentDates, today),
        };
        setStorage(nextStore);
        storageRef.current = nextStore;
        saveJamOutStorage(nextStore);

        if (diamondsEarned > 0) {
          addWalletDiamonds(diamondsEarned);
          notifyLocalDataChanged('wallet');
          jamOutAudio.playDiamondChime();
        }
        notifyLocalDataChanged('progress');

        const shareText = buildDailyShareText({
          dateStr: today,
          stars,
          totalSeconds: totalSec,
          taps: e.taps,
          bumps: e.bumps,
          tapLog: e.tapLog,
        });

        setResult({
          mode: 'daily',
          levelReached: 1,
          stars,
          score: e.score,
          totalSeconds: totalSec,
          taps: e.taps,
          bumps: e.bumps,
          streak: nextStreak,
          isNewBest,
          previousDailyBest: prevBestToday,
          diamondsEarned,
          maxCombo: e.maxComboRun,
          lastBoardCleared: e.totalPieces,
          lastBoardTotal: e.totalPieces,
          shareText,
          tapLog: [...e.tapLog],
        });
        setScreen('result');
        screenRef.current = 'result';
        trackGameRunEnd('jam-out', {
          mode: 'daily',
          score: e.score,
          stars,
          seconds: totalSec,
        });
        return;
      }

      // Quick Play Game Over (0 hearts)
      const isNewBest = e.score > curStore.bestQuick;
      const bestScore = isNewBest ? e.score : curStore.bestQuick;
      const stars = computeQuickStars(e.level);

      const nextStore: JamOutStorageV1 = {
        ...curStore,
        bestQuick: bestScore,
        bestCombo: baseBestCombo,
        totalPiecesCleared: (curStore.totalPiecesCleared ?? 0) + basePiecesCleared,
        recentDates: mergeRecentDate(curStore.recentDates, today),
      };
      setStorage(nextStore);
      storageRef.current = nextStore;
      saveJamOutStorage(nextStore);
      setGameBestScore(JAM_OUT_CONFIG.SLUG, bestScore);
      notifyLocalDataChanged('score');

      setDisplayQuickCount(reducedMotionRef.current ? e.score : 0);
      trackGameRunEnd('jam-out', {
        mode: 'quick',
        score: e.score,
        level: e.level,
        stars,
      });
      setResult({
        mode: 'quick',
        levelReached: e.level,
        stars,
        score: e.score,
        totalSeconds: e.elapsedSec,
        taps: e.taps,
        bumps: e.bumps,
        streak: curStore.streak,
        isNewBest,
        previousDailyBest: null,
        diamondsEarned: e.sessionDiamonds,
        maxCombo: e.maxComboRun,
        lastBoardCleared: Math.max(0, e.totalPieces - e.piecesLeft),
        lastBoardTotal: e.totalPieces,
        shareText: '',
        tapLog: [...e.tapLog],
      });
      setScreen('result');
      screenRef.current = 'result';
    },
    [loadBoard]
  );

  // Smooth 700ms Quick score count-up on Result screen (disabled under reduced-motion)
  useEffect(() => {
    if (screen !== 'result' || !result || result.mode !== 'quick') return;
    if (reducedMotionRef.current) {
      setDisplayQuickCount(result.score);
      return;
    }
    const target = result.score;
    const startMs = performance.now();
    const dur = JAM_OUT_CONFIG.TIMING.scoreCountupMs;
    let raf = 0;
    const step = (now: number) => {
      const p = Math.min(1, (now - startMs) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplayQuickCount(Math.round(target * eased));
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [result, screen]);

  const handleTriggerHint = useCallback(() => {
    if (screenRef.current !== 'playing') return;
    const e = engRef.current;
    if (e.clearLockTimer > 0 || e.hintsRemaining <= 0) return;

    jamOutAudio.unlock();
    const freePiece = findFirstFreePiece(e.pieces, e.cols, e.rows);
    if (!freePiece) return;

    e.hintsRemaining -= 1;
    e.hintsUsed += 1;
    e.hintPieceId = freePiece.id;
    const reset = resetComboState();
    e.combo = reset.combo;
    e.comboTimerSec = reset.timerSec;
    jamOutAudio.playUnlockTick();

    if (e.mode === 'daily') {
      e.floatingTags.push({
        text: '+5s HINT',
        x: 180,
        y: e.layout.oy + 20,
        color: JAM_OUT_CONFIG.PALETTE.teal,
        life: 0,
        maxLife: 0.9,
      });
    }
    syncHud(false, false);
  }, [syncHud]);

  const handleToggleMute = useCallback(() => {
    jamOutAudio.unlock();
    const nextMuted = !muted;
    setMuted(nextMuted);
    jamOutAudio.setMuted(nextMuted);
  }, [muted]);

  const restartActiveMode = useCallback(() => {
    if (engRef.current.mode === 'daily') startDailyPuzzle();
    else startQuickPlay();
  }, [startDailyPuzzle, startQuickPlay]);

  // Auto-pause when tab hides + Keyboard controls (P/Esc pause, H hint, M mute, R instant restart)
  useEffect(() => {
    const onVis = () => {
      if (document.hidden && screenRef.current === 'playing' && engRef.current.clearLockTimer <= 0) {
        setScreen('paused');
        screenRef.current = 'paused';
      }
    };
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
      const k = ev.key.toLowerCase();
      if (k === 'm') {
        ev.preventDefault();
        handleToggleMute();
      } else if (k === 'h' && screenRef.current === 'playing') {
        ev.preventDefault();
        handleTriggerHint();
      } else if (
        k === 'r' &&
        (screenRef.current === 'playing' || screenRef.current === 'paused' || screenRef.current === 'result')
      ) {
        ev.preventDefault();
        restartActiveMode();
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
      }
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [handleToggleMute, handleTriggerHint, restartActiveMode]);

  const spawnConfettiBurst = (x: number, y: number, count: number, biasVx = 0, biasVy = 0) => {
    if (reducedMotionRef.current) return;
    const e = engRef.current;
    const palette = JAM_OUT_CONFIG.PALETTE.pieces;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 140;
      e.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd + biasVx,
        vy: Math.sin(ang) * spd + biasVy - 30,
        size: 5 + Math.random() * 4,
        color: palette[i % palette.length],
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 10,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.45,
        gravity: 240,
        shape: 'confetti',
      });
    }
  };

  const eventToLogicalCoords = (ev: React.PointerEvent<HTMLCanvasElement>): { lx: number; ly: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    return {
      lx: ((ev.clientX - rect.left) / rect.width) * JAM_OUT_CONFIG.CANVAS.logicalWidth,
      ly: ((ev.clientY - rect.top) / rect.height) * JAM_OUT_CONFIG.CANVAS.logicalHeight,
    };
  };

  const handleCanvasHover = useCallback((ev: React.PointerEvent<HTMLCanvasElement>) => {
    if (screenRef.current !== 'playing') return;
    const e = engRef.current;
    if (e.clearLockTimer > 0) {
      e.hoveredPieceId = null;
      return;
    }
    const pt = eventToLogicalCoords(ev);
    if (!pt) return;
    const hovered = hitTestPiece(e.pieces, e.layout, pt.lx, pt.ly);
    e.hoveredPieceId = hovered ? hovered.id : null;
  }, []);

  const handleCanvasLeave = useCallback(() => {
    engRef.current.hoveredPieceId = null;
  }, []);

  const handleCanvasTap = useCallback(
    (ev: React.PointerEvent<HTMLCanvasElement>) => {
      if (screenRef.current !== 'playing') return;
      const e = engRef.current;
      if (e.clearLockTimer > 0) return;

      const pt = eventToLogicalCoords(ev);
      if (!pt) return;

      jamOutAudio.unlock();
      ev.preventDefault();

      const piece = hitTestPiece(e.pieces, e.layout, pt.lx, pt.ly);
      if (!piece) return;

      const occ = buildOcc(e.pieces, e.cols, e.rows);
      const freeNow = isFree(piece, occ, e.cols, e.rows);

      if (freeNow) {
        piece.alive = false;
        e.hoveredPieceId = null;
        e.piecesLeft = Math.max(0, e.piecesLeft - 1);
        e.piecesClearedSinceSave += 1;
        e.taps += 1;
        e.tapLog.push('clear');
        if (e.hintPieceId === piece.id) e.hintPieceId = null;

        const nextCombo = advanceComboOnClear({
          combo: e.combo,
          timerSec: e.comboTimerSec,
        });
        e.combo = nextCombo.combo;
        e.comboTimerSec = nextCombo.timerSec;
        if (e.combo > e.maxComboRun) e.maxComboRun = e.combo;
        if (e.combo >= 2) e.comboPopTimer = 0.25;

        const exitList = exitCells(piece, e.cols, e.rows);
        const exitSteps = exitList.length;
        const distPx = (exitSteps + piece.cells.length + 1) * e.layout.cell;
        e.sliding.push({
          piece: { ...piece },
          t: 0,
          dur: JAM_OUT_CONFIG.TIMING.slideDurationSec,
          exitSteps,
          distPx,
        });

        // Board-edge exit confetti burst
        const head = piece.cells[piece.cells.length - 1];
        const headX = e.layout.ox + (head.x + 0.5) * e.layout.cell;
        const headY = e.layout.oy + (head.y + 0.5) * e.layout.cell;
        const edgeCell = exitList.length > 0 ? exitList[exitList.length - 1] : head;
        const exitEdgeX = e.layout.ox + (edgeCell.x + 0.5 + DX[piece.dir] * 0.5) * e.layout.cell;
        const exitEdgeY = e.layout.oy + (edgeCell.y + 0.5 + DY[piece.dir] * 0.5) * e.layout.cell;
        spawnConfettiBurst(exitEdgeX, exitEdgeY, 10, DX[piece.dir] * 80, DY[piece.dir] * 80);

        if (e.mode === 'quick') {
          const pts = computeQuickClearPoints(e.combo);
          e.score += pts;
          e.floatingTags.push({
            text: e.combo >= 5 ? `+${pts}🔥` : `+${pts}`,
            x: headX,
            y: headY - 8,
            color: pts >= 30 ? JAM_OUT_CONFIG.PALETTE.yellow : JAM_OUT_CONFIG.PALETTE.paper,
            life: 0,
            maxLife: 0.62,
            scale: e.combo >= 5 ? 1.15 : 0.92,
          });
        }

        jamOutAudio.playSlideClear(e.combo);
        try {
          triggerHaptic('light');
        } catch {
          // ignore
        }

        // Combo 3/5/8/12 Milestone Word vs Progress 25/50/75% Word
        let showedComboWord = false;
        const comboWord = getComboMilestoneWord(e.combo);
        if (comboWord) {
          showedComboWord = true;
          const tierColors: Record<string, string> = {
            'COOL!': JAM_OUT_CONFIG.PALETTE.yellow,
            'SUPER!': JAM_OUT_CONFIG.PALETTE.coral,
            'WILD!': JAM_OUT_CONFIG.PALETTE.violet,
            'INSANE!': JAM_OUT_CONFIG.PALETTE.teal,
          };
          const col = tierColors[comboWord] || JAM_OUT_CONFIG.PALETTE.yellow;
          e.wordPops.push({
            text: comboWord,
            x: 180,
            y: 168,
            color: col,
            life: 0,
            maxLife: JAM_OUT_CONFIG.TIMING.bannerDurationSec,
            scale: 1.05,
            isStarburst: true,
          });
          e.edgeFlashColor = col;
          e.edgeFlashAlpha = 0.85;
          jamOutAudio.playMilestoneArpeggio();
          try {
            triggerHaptic('medium');
          } catch {
            // ignore
          }
        }

        // Progress milestones 25 / 50 / 75% (skipped if combo word or another word showing)
        const clearedFrac = (e.totalPieces - e.piecesLeft) / Math.max(1, e.totalPieces);
        const pctSteps: [number, string, string][] = [
          [0.25, 'NICE!', JAM_OUT_CONFIG.PALETTE.sky],
          [0.5, 'GREAT!', JAM_OUT_CONFIG.PALETTE.teal],
          [0.75, 'ALMOST!', JAM_OUT_CONFIG.PALETTE.violet],
        ];
        for (const [thresh, word, col] of pctSteps) {
          if (clearedFrac >= thresh && !e.progressMilestonesHit.has(thresh)) {
            e.progressMilestonesHit.add(thresh);
            if (!showedComboWord && e.wordPops.length === 0 && e.piecesLeft > 0) {
              e.wordPops.push({
                text: word,
                x: 180,
                y: 192,
                color: col,
                life: 0,
                maxLife: 0.78,
                scale: 0.98,
                isStarburst: false,
              });
              e.edgeFlashColor = col;
              e.edgeFlashAlpha = 0.65;
              jamOutAudio.playProgressArpeggio();
            }
          }
        }

        // Board Completely Cleared!
        if (e.piecesLeft === 0) {
          e.clearLockTimer =
            e.mode === 'daily'
              ? JAM_OUT_CONFIG.TIMING.lockAfterDailyClearSec
              : JAM_OUT_CONFIG.TIMING.lockAfterQuickClearSec;
          e.pendingOutcome = e.mode === 'daily' ? 'daily_win' : 'next_level';
          e.boardBounceTimer = JAM_OUT_CONFIG.TIMING.boardBounceDurationSec;
          e.confettiTimer = 1.0;
          e.edgeFlashColor = JAM_OUT_CONFIG.PALETTE.yellow;
          e.edgeFlashAlpha = 1.0;
          e.wordPops.push({
            text: e.mode === 'daily' ? 'CLEARED!' : `LEVEL ${e.level}!`,
            x: 180,
            y: 205,
            color: JAM_OUT_CONFIG.PALETTE.yellow,
            life: 0,
            maxLife: 1.05,
            scale: 1.15,
            isStarburst: true,
          });
          if (e.mode === 'quick') {
            const lvlBonus = computeQuickLevelBonus(e.level);
            const isMilestone = e.level % JAM_OUT_CONFIG.DIAMONDS.quickMilestoneEveryLevels === 0;
            const lvlDiamonds =
              JAM_OUT_CONFIG.DIAMONDS.quickLevelClear +
              (isMilestone ? JAM_OUT_CONFIG.DIAMONDS.quickMilestoneBonus : 0);
            e.floatingTags.push({
              text: `+${lvlBonus} PTS · +${lvlDiamonds}💎`,
              x: 180,
              y: 252,
              color: JAM_OUT_CONFIG.PALETTE.teal,
              life: 0,
              maxLife: 1.0,
              scale: 1.08,
            });
            jamOutAudio.playDiamondChime();
          }
          jamOutAudio.playClearFanfare();
        }

        syncHud(e.mode === 'quick', false);
        return;
      }

      // Blocked Piece -> BUMP + Blocker Clash Highlight!
      piece.bump = JAM_OUT_CONFIG.TIMING.bumpDurationSec;
      e.boardShakeTimer = JAM_OUT_CONFIG.TIMING.bumpDurationSec;
      e.taps += 1;
      e.bumps += 1;
      e.tapLog.push('bump');
      const reset = resetComboState();
      e.combo = reset.combo;
      e.comboTimerSec = reset.timerSec;
      e.edgeFlashColor = JAM_OUT_CONFIG.PALETTE.coral;
      e.edgeFlashAlpha = 0.75;

      const head = piece.cells[piece.cells.length - 1];
      const bx = e.layout.ox + (head.x + 0.5) * e.layout.cell;
      const by = e.layout.oy + (head.y + 0.5) * e.layout.cell;

      const blockingHit = findFirstBlockingHit(piece, occ, e.cols, e.rows);
      if (blockingHit) {
        const tx = e.layout.ox + (blockingHit.cell.x + 0.5) * e.layout.cell;
        const ty = e.layout.oy + (blockingHit.cell.y + 0.5) * e.layout.cell;
        e.blockerHighlight = {
          pieceId: blockingHit.blockerId,
          fromX: bx,
          fromY: by,
          toX: tx,
          toY: ty,
          timer: JAM_OUT_CONFIG.TIMING.blockerFlashDurationSec,
        };
        if (!reducedMotionRef.current) {
          for (let k = 0; k < 7; k++) {
            const ang = (k / 7) * Math.PI * 2;
            const spd = 55 + Math.random() * 75;
            e.particles.push({
              x: tx,
              y: ty,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              size: 4.5 + Math.random() * 2.5,
              color: k % 2 === 0 ? JAM_OUT_CONFIG.PALETTE.coral : JAM_OUT_CONFIG.PALETTE.yellow,
              rot: Math.random() * Math.PI,
              vrot: 9,
              life: 0,
              maxLife: 0.32,
              gravity: 120,
              shape: 'square',
            });
          }
        }
      }

      e.floatingTags.push({
        text: e.mode === 'daily' ? '+3s' : 'BLOCKED',
        x: bx,
        y: by - 12,
        color: JAM_OUT_CONFIG.PALETTE.coral,
        life: 0,
        maxLife: 0.72,
      });

      jamOutAudio.playBump();
      try {
        triggerHaptic('warning');
      } catch {
        // ignore
      }

      if (e.mode === 'quick') {
        e.hearts = Math.max(0, e.hearts - 1);
        if (e.hearts <= 0) {
          e.clearLockTimer = 0.55;
          e.pendingOutcome = 'quick_over';
        }
      }

      syncHud(false, true);
    },
    [syncHud]
  );

  // Main High-DPI Canvas Simulation & Render Loop
  const isCanvasStageActive = screen === 'playing' || screen === 'paused' || screen === 'result';

  useEffect(() => {
    if (!isCanvasStageActive) return;
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const drawFrame = () => {
      const e = engRef.current;
      const dpr = canvas.width / JAM_OUT_CONFIG.CANVAS.logicalWidth;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderJamOutScene(ctx, {
        pieces: e.pieces,
        totalPieces: e.totalPieces,
        piecesLeft: e.piecesLeft,
        sliding: e.sliding,
        layout: e.layout,
        timeSec: e.timeSec,
        levelElapsedSec: e.levelElapsedSec,
        combo: e.combo,
        comboTimerSec: e.comboTimerSec,
        comboPopTimer: e.comboPopTimer,
        unlockTimers: e.unlockTimers,
        hintPieceId: e.hintPieceId,
        hoveredPieceId: e.hoveredPieceId,
        blockerHighlight: e.blockerHighlight,
        boardShakeTimer: e.boardShakeTimer,
        boardBounceTimer: e.boardBounceTimer,
        edgeFlashColor: e.edgeFlashColor,
        edgeFlashAlpha: e.edgeFlashAlpha,
        particles: e.particles,
        wordPops: e.wordPops,
        floatingTags: e.floatingTags,
        reducedMotion: reducedMotionRef.current,
      });
      ctx.restore();
    };

    const syncCanvasDpr = () => {
      const rect = wrap.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const { logicalWidth, logicalHeight, maxDpr } = JAM_OUT_CONFIG.CANVAS;
      const scale = Math.min(rect.width / logicalWidth, rect.height / logicalHeight);
      const cssW = Math.max(120, Math.floor(logicalWidth * scale));
      const cssH = Math.max(146, Math.floor(logicalHeight * scale));
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${cssH}px`;

      const dpr = Math.min(maxDpr, window.devicePixelRatio || 1);
      const targetW = Math.round(logicalWidth * dpr);
      const targetH = Math.round(logicalHeight * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      drawFrame();
    };

    syncCanvasDpr();
    const ro = new ResizeObserver(syncCanvasDpr);
    ro.observe(wrap);

    let rafId = 0;
    let prevMs = performance.now();
    let hudTimerAccum = 0;

    const tick = (nowMs: number) => {
      const rawDt = Math.max(0, (nowMs - prevMs) / 1000);
      prevMs = nowMs;
      const dt = Math.min(JAM_OUT_CONFIG.CANVAS.maxDtSec, rawDt);

      const e = engRef.current;
      e.timeSec += dt;

      if (screenRef.current === 'playing' && dt > 0) {
        e.levelElapsedSec += dt;
        if (e.clearLockTimer <= 0) {
          e.elapsedSec += dt;
        }

        // Daily timer display refresh (~15Hz)
        hudTimerAccum += dt;
        if (e.mode === 'daily' && hudTimerAccum >= 0.066) {
          hudTimerAccum = 0;
          syncHud(false, false);
        }

        // Combo expiry countdown
        if (e.combo > 0) {
          const prevCombo = e.combo;
          const ticked = tickComboTimer({ combo: e.combo, timerSec: e.comboTimerSec }, dt);
          e.combo = ticked.combo;
          e.comboTimerSec = ticked.timerSec;
          if (e.combo !== prevCombo) syncHud(false, false);
        }
        if (e.comboPopTimer > 0) e.comboPopTimer = Math.max(0, e.comboPopTimer - dt);

        // Piece bump shake, blocker clash & board bounce timers
        for (const p of e.pieces) {
          if (p.bump > 0) p.bump = Math.max(0, p.bump - dt);
        }
        if (e.boardShakeTimer > 0) e.boardShakeTimer = Math.max(0, e.boardShakeTimer - dt);
        if (e.boardBounceTimer > 0) e.boardBounceTimer = Math.max(0, e.boardBounceTimer - dt);
        if (e.blockerHighlight) {
          e.blockerHighlight.timer -= dt;
          if (e.blockerHighlight.timer <= 0) e.blockerHighlight = null;
        }
        if (e.edgeFlashAlpha > 0) e.edgeFlashAlpha = Math.max(0, e.edgeFlashAlpha - dt * 2.5);

        // Unlock pulse timers
        for (const [id, rem] of e.unlockTimers.entries()) {
          const next = rem - dt;
          if (next <= 0) e.unlockTimers.delete(id);
          else e.unlockTimers.set(id, next);
        }

        // Slide exit animations & colored tail particle trails
        for (let i = e.sliding.length - 1; i >= 0; i--) {
          const sl = e.sliding[i];
          sl.t += dt;
          if (!reducedMotionRef.current && sl.t > JAM_OUT_CONFIG.TIMING.pullDurationSec && sl.t < sl.dur) {
            const tail = sl.piece.cells[0];
            const s =
              (sl.t - JAM_OUT_CONFIG.TIMING.pullDurationSec) /
              (sl.dur - JAM_OUT_CONFIG.TIMING.pullDurationSec);
            const curOffset = -JAM_OUT_CONFIG.TIMING.pullDistanceRatio * e.layout.cell +
              (sl.distPx + JAM_OUT_CONFIG.TIMING.pullDistanceRatio * e.layout.cell) * s * s;
            const px =
              e.layout.ox + (tail.x + 0.5) * e.layout.cell + DX[sl.piece.dir] * curOffset;
            const py =
              e.layout.oy + (tail.y + 0.5) * e.layout.cell + DY[sl.piece.dir] * curOffset;
            if (Math.random() < 0.7) {
              e.particles.push({
                x: px + (Math.random() - 0.5) * 8,
                y: py + (Math.random() - 0.5) * 8,
                vx: (Math.random() - 0.5) * 28,
                vy: (Math.random() - 0.5) * 28,
                size: 5 + Math.random() * 3,
                color: JAM_OUT_CONFIG.PALETTE.pieces[sl.piece.color % 5],
                rot: 0,
                vrot: 4,
                life: 0,
                maxLife: 0.25,
                gravity: 0,
                shape: 'square',
              });
            }
          }
          if (sl.t >= sl.dur) e.sliding.splice(i, 1);
        }

        // Level/Puzzle clear celebratory confetti rain (170/sec for ~1s)
        if (e.confettiTimer > 0 && !reducedMotionRef.current) {
          e.confettiTimer = Math.max(0, e.confettiTimer - dt);
          e.confettiSpawnAccum += dt * JAM_OUT_CONFIG.GAMEPLAY.confettiRatePerSec;
          const count = Math.floor(e.confettiSpawnAccum);
          e.confettiSpawnAccum -= count;
          for (let c = 0; c < count; c++) {
            e.particles.push({
              x: Math.random() * JAM_OUT_CONFIG.CANVAS.logicalWidth,
              y: -8,
              vx: (Math.random() - 0.5) * 90,
              vy: 120 + Math.random() * 140,
              size: 6 + Math.random() * 4,
              color: JAM_OUT_CONFIG.PALETTE.pieces[c % 5],
              rot: Math.random() * Math.PI * 2,
              vrot: (Math.random() - 0.5) * 12,
              life: 0,
              maxLife: 1.25,
              gravity: 160,
              shape: 'confetti',
            });
          }
        }

        // Update particles, comic words & floating tags
        for (let i = e.particles.length - 1; i >= 0; i--) {
          const p = e.particles[i];
          p.life += dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += p.gravity * dt;
          p.rot += p.vrot * dt;
          if (p.life >= p.maxLife) e.particles.splice(i, 1);
        }
        for (let i = e.wordPops.length - 1; i >= 0; i--) {
          e.wordPops[i].life += dt;
          if (e.wordPops[i].life >= e.wordPops[i].maxLife) e.wordPops.splice(i, 1);
        }
        for (let i = e.floatingTags.length - 1; i >= 0; i--) {
          e.floatingTags[i].life += dt;
          e.floatingTags[i].y -= 28 * dt;
          if (e.floatingTags[i].life >= e.floatingTags[i].maxLife) e.floatingTags.splice(i, 1);
        }

        // Locked clear countdown -> advance level / show result
        if (e.clearLockTimer > 0) {
          e.clearLockTimer = Math.max(0, e.clearLockTimer - dt);
          if (e.clearLockTimer === 0 && e.pendingOutcome) {
            const out = e.pendingOutcome;
            e.pendingOutcome = null;
            finalizeRunOutcome(out);
          }
        }
      }

      drawFrame();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [finalizeRunOutcome, isCanvasStageActive, syncHud]);

  const handleCopyShare = useCallback(async () => {
    if (!result?.shareText) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(result.shareText);
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 2200);
        return;
      }
    } catch {
      // fallback below
    }
    setShowFallbackShare(true);
  }, [result]);

  const dailyDoneToday = storage.dailyDate === todayStr && Boolean(storage.dailyClearedToday);
  const dailyStarsToday = dailyDoneToday ? Math.min(3, Math.max(1, storage.dailyBestStars ?? 1)) : 0;
  const recentWeekDates = getRecentWeekDates(todayStr);
  const playedDateSet = new Set(storage.recentDates ?? []);
  if (dailyDoneToday) playedDateSet.add(todayStr);

  return (
    <div className={`bg-[#dfe7ff] text-[#111111] ${fontClassName}`}>
      <section
        id="game-stage"
        aria-label="Jam Out game stage"
        className="jo-root relative flex h-[calc(100dvh-3rem)] sm:h-[calc(100dvh-3.5rem)] w-full justify-center overflow-x-hidden overflow-y-hidden pb-[env(safe-area-inset-bottom)]"
      >
        <div className="relative flex h-full w-full max-w-[440px] flex-col justify-between px-4 py-2 sm:py-3">
          {/* ================= MENU SCREEN ================= */}
          {screen === 'menu' && (
            <div className="flex h-full w-full flex-col items-center justify-between px-1 py-1.5 overflow-y-auto no-scrollbar">
              {/* Top Utility Strip */}
              <div className="flex w-full items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5 rounded-xl border-[3px] border-[#111111] bg-[#ffd23f] px-3 py-1.5 text-xs font-black shadow-[3px_3px_0_#111111]">
                  <Flame className="h-4 w-4 fill-[#ff5a5f] text-[#111111]" />
                  <span>{storage.streak} Day Streak</span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-label={muted ? 'Unmute Jam Out audio' : 'Mute Jam Out audio'}
                    className="jo-btn jo-btn-white flex h-9 w-9 items-center justify-center"
                  >
                    {muted ? (
                      <VolumeX className="h-3.5 w-3.5 text-[#ff5a5f]" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5 text-[#111111]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      jamOutAudio.unlock();
                      jamOutAudio.playButtonClick();
                      setScreen('stats');
                    }}
                    className="jo-btn jo-btn-white inline-flex min-h-[34px] items-center gap-1 px-2.5 py-1.5 text-xs"
                  >
                    <BarChart3 className="h-3.5 w-3.5" />
                    <span>Stats</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      jamOutAudio.unlock();
                      jamOutAudio.playButtonClick();
                      setScreen('howto');
                    }}
                    className="jo-btn jo-btn-white inline-flex min-h-[34px] items-center gap-1 px-2.5 py-1.5 text-xs"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>Rules</span>
                  </button>
                </div>
              </div>

              {/* Neo-Brutalist Sticker Header + Decorative Sliding Pieces Preview */}
              <div className="my-2 flex w-full flex-col items-center text-center">
                <div className="jo-card -rotate-1 bg-[#ffffff] px-6 py-4">
                  <div className="jo-font-display text-4xl sm:text-5xl font-black uppercase tracking-tight text-[#111111]">
                    JAM OUT
                  </div>
                  <p className="mt-1.5 text-xs sm:text-sm font-bold text-[#111111]/85">
                    {JAM_OUT_CONFIG.TAGLINE}
                  </p>
                </div>

                {/* Mini Neo-Brutalist Animated Sticker Demo Preview */}
                <div className="jo-card mt-2.5 w-full max-w-[260px] overflow-hidden p-2.5">
                  <svg viewBox="0 0 220 92" className="w-full h-auto overflow-visible" aria-hidden="true">
                    {/* Yellow horizontal -> */}
                    <g className="jo-demo-r">
                      <rect x="13" y="13" width="96" height="30" rx="7" fill="#111111" />
                      <rect x="10" y="10" width="96" height="30" rx="7" fill="#ffd23f" stroke="#111111" strokeWidth="3" />
                      <rect x="15" y="14" width="84" height="4" rx="2" fill="rgba(255,255,255,0.45)" />
                      <path d="M88 21 L98 25 L88 29 M80 25 H97" stroke="#111111" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                    </g>

                    {/* Coral vertical down */}
                    <g className="jo-demo-d">
                      <rect x="123" y="13" width="32" height="68" rx="7" fill="#111111" />
                      <rect x="120" y="10" width="32" height="68" rx="7" fill="#ff5a5f" stroke="#111111" strokeWidth="3" />
                      <rect x="124" y="15" width="4" height="56" rx="2" fill="rgba(255,255,255,0.42)" />
                      <path d="M132 62 L136 70 L140 62 M136 53 V69" stroke="#111111" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                    </g>

                    {/* Teal horizontal <- */}
                    <g className="jo-demo-l">
                      <rect x="17" y="53" width="88" height="28" rx="7" fill="#111111" />
                      <rect x="14" y="50" width="88" height="28" rx="7" fill="#2ec4b6" stroke="#111111" strokeWidth="3" />
                      <rect x="19" y="54" width="76" height="4" rx="2" fill="rgba(255,255,255,0.42)" />
                      <path d="M32 60 L22 64 L32 68 M23 64 H40" stroke="#111111" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                    </g>

                    {/* Violet vertical up */}
                    <g className="jo-demo-u">
                      <rect x="171" y="17" width="32" height="64" rx="7" fill="#111111" />
                      <rect x="168" y="14" width="32" height="64" rx="7" fill="#7b6cff" stroke="#111111" strokeWidth="3" />
                      <rect x="172" y="19" width="4" height="52" rx="2" fill="rgba(255,255,255,0.42)" />
                      <path d="M180 30 L184 22 L188 30 M184 23 V39" stroke="#111111" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                    </g>
                  </svg>
                </div>

                {/* Compact 7-Day Activity Stamp Strip */}
                <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-xl border-2 border-[#111111] bg-white px-2.5 py-1 shadow-[2px_2px_0_#111111]">
                  {recentWeekDates.map((d) => {
                    const played = playedDateSet.has(d);
                    const isToday = d === todayStr;
                    return (
                      <div key={d} className="flex flex-col items-center gap-0.5">
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-md border-[1.8px] border-[#111111] text-[9px] font-black ${
                            played
                              ? 'bg-[#ffd23f] text-[#111111]'
                              : isToday
                                ? 'bg-[#dfe7ff] text-[#111111]'
                                : 'bg-slate-100 text-[#111111]/45'
                          }`}
                        >
                          {played ? '✓' : getWeekdayShortLabel(d)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Mode Selection CTA Stack */}
              <div className="flex w-full flex-col gap-2.5 pb-1">
                <button
                  type="button"
                  data-testid="jo-start-daily"
                  onClick={startDailyPuzzle}
                  className="jo-btn jo-btn-yellow flex w-full items-center justify-between px-4 py-3 text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border-[2.5px] border-[#111111] bg-white">
                      <Calendar className="h-5 w-5 text-[#111111]" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="jo-font-display text-lg uppercase leading-none">
                          Daily Puzzle
                        </span>
                        {dailyDoneToday && (
                          <span className="inline-flex items-center gap-0.5 rounded-md border-[1.8px] border-[#111111] bg-white px-1.5 py-0.5 text-[10px] font-black leading-none">
                            {[1, 2, 3].map((st) => (
                              <Star
                                key={st}
                                className={`h-2.5 w-2.5 ${
                                  st <= dailyStarsToday
                                    ? 'fill-[#ffd23f] text-[#111111]'
                                    : 'fill-slate-200 text-[#111111]/30'
                                }`}
                              />
                            ))}
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-xs font-bold text-[#111111]/85">
                        {dailyDoneToday && storage.dailyBest !== null
                          ? `Best ${formatDailyTime(storage.dailyBest)} · ${
                              dailyStarsToday < 3 ? 'Replay for ★★★ (+4 💎)' : 'Beat PB'
                            }`
                          : '9x12 · +6 💎 (+4 💎 for ★★★)'}
                      </div>
                    </div>
                  </div>
                  <Play className="h-6 w-6 fill-current shrink-0" />
                </button>

                <button
                  type="button"
                  data-testid="jo-start-quick"
                  onClick={startQuickPlay}
                  className="jo-btn jo-btn-violet flex w-full items-center justify-between px-4 py-3.5 text-left"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl border-[2.5px] border-[#111111] bg-[#ffd23f] text-[#111111]">
                      <Play className="h-5 w-5 fill-current" />
                    </div>
                    <div>
                      <div className="jo-font-display text-lg uppercase leading-none text-white">
                        Quick Play
                      </div>
                      <div className="mt-1 text-xs font-bold text-white/90">
                        Endless Levels · 3 Hearts · Best: {storage.bestQuick.toLocaleString()}
                      </div>
                    </div>
                  </div>
                  <span className="rounded-lg border-2 border-[#111111] bg-white px-2 py-0.5 text-xs font-black text-[#111111]">
                    PLAY
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* ================= ACTIVE GAMEPLAY STAGE ================= */}
          {isCanvasStageActive && (
            <div className="flex h-full w-full flex-col justify-between gap-1.5">
              {/* Top Neo-Brutalist HUD Tiles */}
              <div className="grid grid-cols-[auto_1fr_auto_auto_auto] items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  aria-label="Pause Jam Out"
                  onClick={() => {
                    jamOutAudio.playButtonClick();
                    setScreen('paused');
                  }}
                  className="jo-btn jo-btn-yellow flex h-10 w-10 items-center justify-center"
                >
                  <Pause className="h-4 w-4 fill-current" />
                </button>

                {/* Time (Daily) or Score + Level (Quick) */}
                <div className="jo-hud-tile flex h-10 flex-col items-center justify-center px-2 leading-none">
                  <span className="text-[9px] font-black uppercase tracking-wider text-[#111111]/65">
                    {hud.mode === 'daily' ? 'TIME' : `LVL ${hud.level} · PTS`}
                  </span>
                  <span
                    key={hud.punchKey}
                    data-testid="jo-hud-primary"
                    className={`jo-font-display text-sm sm:text-base tabular-nums ${
                      hud.punchKey > 0 ? 'jo-punch' : ''
                    }`}
                  >
                    {hud.mode === 'daily' ? hud.displayTime : hud.score.toLocaleString()}
                  </span>
                </div>

                {/* Left Counter */}
                <div className="jo-hud-tile flex h-10 min-w-[50px] flex-col items-center justify-center px-2 leading-none">
                  <span className="text-[9px] font-black uppercase text-[#111111]/65">LEFT</span>
                  <span data-testid="jo-hud-left" className="jo-font-display text-sm sm:text-base tabular-nums">
                    {hud.piecesLeft}
                  </span>
                </div>

                {/* Bumps (Daily) or 3 Hearts (Quick) */}
                <div
                  className={`jo-hud-tile flex h-10 min-w-[66px] flex-col items-center justify-center px-2 leading-none ${
                    hud.bumpFlash ? 'jo-hud-tile-flash' : ''
                  }`}
                >
                  <span className="text-[9px] font-black uppercase opacity-70">
                    {hud.mode === 'daily' ? 'BUMPS' : 'HEARTS'}
                  </span>
                  {hud.mode === 'daily' ? (
                    <span data-testid="jo-hud-bumps" className="jo-font-display text-sm sm:text-base tabular-nums">
                      {hud.bumps}
                    </span>
                  ) : (
                    <div data-testid="jo-hud-hearts" className="mt-0.5 flex items-center gap-0.5">
                      {[1, 2, 3].map((idx) => (
                        <Heart
                          key={idx}
                          className={`h-3.5 w-3.5 ${
                            idx <= hud.hearts
                              ? 'fill-[#ff5a5f] text-[#111111]'
                              : 'fill-slate-200 text-[#111111]/40'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>

                {/* Teal Hint Button with Badge */}
                <button
                  type="button"
                  aria-label="Highlight a free piece hint"
                  disabled={hud.hintsRemaining <= 0}
                  onClick={handleTriggerHint}
                  className="jo-btn jo-btn-teal relative flex h-10 w-10 items-center justify-center"
                >
                  <Lightbulb className="h-4 w-4 text-[#111111]" />
                  <span className="absolute -right-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full border-2 border-[#111111] bg-[#ffd23f] text-[9px] font-black">
                    {hud.hintsRemaining}
                  </span>
                </button>
              </div>

              {/* Centered Canvas Play Stage */}
              <div
                ref={wrapRef}
                className="relative flex min-h-0 flex-1 w-full items-center justify-center"
              >
                <canvas
                  ref={canvasRef}
                  data-testid="jo-board-canvas"
                  aria-label="Jam Out interactive puzzle board"
                  onPointerDown={handleCanvasTap}
                  onPointerMove={handleCanvasHover}
                  onPointerLeave={handleCanvasLeave}
                  className="block touch-none select-none cursor-pointer"
                />
              </div>

              {/* Compact Bottom Mode, Quick Restart & Sound Bar */}
              <div className="flex items-center justify-between text-[11px] font-bold text-[#111111]/80 px-0.5">
                <span>
                  {hud.mode === 'daily' ? `Daily · ${todayStr}` : `Endless Level ${hud.level}`}
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="hidden sm:inline">H Hint · R Reset · P Pause</span>
                  <button
                    type="button"
                    onClick={restartActiveMode}
                    aria-label="Quick Restart board"
                    title="Restart (R)"
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border-2 border-[#111111] bg-white px-2.5 py-1 text-[11px] font-black shadow-[2px_2px_0_#111111] cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3 text-[#111111]" />
                    <span>R</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-label={muted ? 'Unmute Jam Out audio' : 'Mute Jam Out audio'}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border-2 border-[#111111] bg-white px-2.5 py-1 text-[11px] font-black shadow-[2px_2px_0_#111111] cursor-pointer"
                  >
                    {muted ? (
                      <VolumeX className="h-3 w-3 text-[#ff5a5f]" />
                    ) : (
                      <Volume2 className="h-3 w-3 text-[#111111]" />
                    )}
                    <span>{muted ? 'OFF' : 'SFX'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ================= HOW TO PLAY MODAL ================= */}
          {screen === 'howto' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#dfe7ff]/95 p-4">
              <div className="jo-card flex w-full max-w-[390px] flex-col gap-3 p-4">
                <div className="flex items-center justify-between">
                  <h2 className="jo-font-display text-xl uppercase">How to Play</h2>
                  <button
                    type="button"
                    aria-label="Close rules"
                    onClick={() => {
                      jamOutAudio.playButtonClick();
                      setScreen('menu');
                    }}
                    className="jo-btn jo-btn-white flex h-8 w-8 items-center justify-center"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-2.5 text-xs font-bold">
                  <div className="rounded-xl border-[2.5px] border-[#111111] bg-[#ffd23f]/40 p-2.5">
                    1. Tap any colored sticker piece to slide it off the board in its arrow direction.
                  </div>
                  <div className="rounded-xl border-[2.5px] border-[#111111] bg-[#ff5a5f]/25 p-2.5">
                    2. If another piece sits in its path, it bumps (+3s penalty in Daily, -1 heart in Quick).
                  </div>
                  <div className="rounded-xl border-[2.5px] border-[#111111] bg-[#2ec4b6]/30 p-2.5">
                    3. Chain clears within 1.3s to stack Combos (up to x5 Quick multiplier &amp; starbursts)!
                  </div>
                </div>

                <button
                  type="button"
                  onClick={startDailyPuzzle}
                  className="jo-btn jo-btn-yellow w-full py-2.5 text-sm uppercase jo-font-display"
                >
                  Play Today&apos;s Daily
                </button>
              </div>
            </div>
          )}

          {/* ================= STATS MODAL ================= */}
          {screen === 'stats' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#dfe7ff]/95 p-4">
              <div className="jo-card flex w-full max-w-[360px] flex-col gap-3 p-4">
                <div className="flex items-center justify-between">
                  <h2 className="jo-font-display text-xl uppercase">Your Stats</h2>
                  <button
                    type="button"
                    aria-label="Close stats"
                    onClick={() => {
                      jamOutAudio.playButtonClick();
                      setScreen('menu');
                    }}
                    className="jo-btn jo-btn-white flex h-8 w-8 items-center justify-center"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="jo-hud-tile p-2.5">
                    <div className="text-[10px] font-black uppercase text-[#111111]/65">Daily Best</div>
                    <div className="jo-font-display mt-1 text-base">
                      {storage.dailyBest !== null ? formatDailyTime(storage.dailyBest) : '--'}
                    </div>
                  </div>
                  <div className="jo-hud-tile p-2.5">
                    <div className="text-[10px] font-black uppercase text-[#111111]/65">Quick Best</div>
                    <div className="jo-font-display mt-1 text-base">{storage.bestQuick.toLocaleString()}</div>
                  </div>
                  <div className="jo-hud-tile p-2.5">
                    <div className="text-[10px] font-black uppercase text-[#111111]/65">Streak</div>
                    <div className="jo-font-display mt-1 text-base">🔥 {storage.streak}</div>
                  </div>
                  <div className="jo-hud-tile p-2.5">
                    <div className="text-[10px] font-black uppercase text-[#111111]/65">Best Combo</div>
                    <div className="jo-font-display mt-1 text-base">
                      {(storage.bestCombo ?? 0) > 0 ? `x${storage.bestCombo}` : '--'}
                    </div>
                  </div>
                  <div className="jo-hud-tile p-2.5">
                    <div className="text-[10px] font-black uppercase text-[#111111]/65">Boards</div>
                    <div className="jo-font-display mt-1 text-base">
                      {(storage.totalBoardsCleared ?? 0).toLocaleString()}
                    </div>
                  </div>
                  <div className="jo-hud-tile p-2.5">
                    <div className="text-[10px] font-black uppercase text-[#111111]/65">0-Bump</div>
                    <div className="jo-font-display mt-1 text-base">
                      {(storage.perfectDailies ?? 0).toLocaleString()}
                    </div>
                  </div>
                </div>
                <div className="rounded-xl border-2 border-[#111111] bg-[#dfe7ff] px-3 py-1.5 text-center text-xs font-black text-[#111111]/85">
                  Total Pieces Jammed: {(storage.totalPiecesCleared ?? 0).toLocaleString()}
                </div>
              </div>
            </div>
          )}

          {/* ================= PAUSED OVERLAY ================= */}
          {screen === 'paused' && (
            <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#111111]/45 p-4">
              <div className="jo-card flex w-full max-w-[320px] flex-col gap-2.5 p-5 text-center">
                <h2 className="jo-font-display text-2xl uppercase">Paused</h2>
                <button
                  type="button"
                  onClick={() => {
                    jamOutAudio.playButtonClick();
                    setScreen('playing');
                  }}
                  className="jo-btn jo-btn-yellow w-full py-2.5 text-base jo-font-display"
                >
                  Resume
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (hud.mode === 'daily') startDailyPuzzle();
                    else startQuickPlay();
                  }}
                  className="jo-btn jo-btn-white w-full py-2 text-sm"
                >
                  Restart
                </button>
                <button
                  type="button"
                  onClick={() => {
                    jamOutAudio.playButtonClick();
                    setScreen('menu');
                  }}
                  className="jo-btn jo-btn-white w-full py-2 text-sm"
                >
                  Main Menu
                </button>
              </div>
            </div>
          )}

          {/* ================= RESULT SCREEN OVERLAY ================= */}
          {screen === 'result' && result && (
            <div
              data-testid="jo-result-overlay"
              className="absolute inset-0 z-40 flex items-center justify-center bg-[#111111]/45 p-4 overflow-y-auto"
            >
              <div className="jo-card flex w-full max-w-[370px] flex-col items-center gap-3 p-5 text-center">
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {result.isNewBest && (
                    <span className="rounded-lg border-2 border-[#111111] bg-[#ff5a5f] px-3 py-0.5 text-xs font-black uppercase text-white">
                      NEW BEST!
                    </span>
                  )}
                  {result.diamondsEarned > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-lg border-2 border-[#111111] bg-[#2ec4b6] px-2.5 py-0.5 text-xs font-black uppercase text-[#111111]">
                      <Gem className="h-3 w-3" /> +{result.diamondsEarned} 💎
                    </span>
                  )}
                </div>

                <h2 className="jo-font-display text-2xl uppercase">
                  {result.mode === 'daily' ? 'Daily Complete!' : 'Run Over!'}
                </h2>

                {/* 3 Staggered Stars (0.18s stagger, overshoot pop) */}
                <div className="flex items-end justify-center gap-2.5">
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      style={{ animationDelay: `${(s - 1) * JAM_OUT_CONFIG.TIMING.resultStarStaggerSec}s` }}
                      className={`jo-star-pop ${s === 2 ? 'h-12 w-12 -translate-y-1' : 'h-10 w-10'} ${
                        s <= result.stars
                          ? 'fill-[#ffd23f] text-[#111111]'
                          : 'fill-slate-200 text-[#111111]/40'
                      }`}
                    />
                  ))}
                </div>

                {/* Next-Star / Near-Miss Replay Hook */}
                <div className="w-full rounded-xl border-2 border-[#111111] bg-[#ffd23f]/35 px-3 py-1.5 text-xs font-black text-[#111111]">
                  {result.mode === 'daily'
                    ? result.stars < 3
                      ? `${result.bumps - 1} fewer bump${result.bumps - 1 === 1 ? '' : 's'} unlocks ★★★ (+4 💎)!`
                      : result.previousDailyBest !== null && result.isNewBest
                        ? `${(result.previousDailyBest - result.totalSeconds).toFixed(1)}s faster than your best!`
                        : result.bumps === 0
                          ? '0 Bumps — Flawless Daily Solve!'
                          : `Max ★★★ · Peak Combo x${Math.max(1, result.maxCombo)}`
                    : `Cleared ${Math.round(
                        (result.lastBoardCleared / Math.max(1, result.lastBoardTotal)) * 100
                      )}% of Level ${result.levelReached} (${Math.max(
                        0,
                        result.lastBoardTotal - result.lastBoardCleared
                      )} left) · Peak x${Math.max(1, result.maxCombo)}`}
                </div>

                {/* Summary Stat Tiles */}
                <div className="grid w-full grid-cols-2 gap-2 text-left">
                  <div className="jo-hud-tile p-2.5">
                    <div className="text-[10px] font-black uppercase text-[#111111]/65">
                      {result.mode === 'daily' ? 'Final Time' : 'Score'}
                    </div>
                    <div className="jo-font-display text-lg tabular-nums">
                      {result.mode === 'daily'
                        ? formatDailyTime(result.totalSeconds)
                        : displayQuickCount.toLocaleString()}
                    </div>
                  </div>
                  <div className="jo-hud-tile p-2.5">
                    <div className="text-[10px] font-black uppercase text-[#111111]/65">
                      {result.mode === 'daily' ? 'Taps / Bumps' : 'Level Reached'}
                    </div>
                    <div className="jo-font-display text-lg tabular-nums">
                      {result.mode === 'daily'
                        ? `${result.taps} / ${result.bumps}`
                        : `Level ${result.levelReached}`}
                    </div>
                  </div>
                </div>

                {/* Daily Emoji Share Card */}
                {result.mode === 'daily' && result.shareText && (
                  <div className="w-full space-y-2 rounded-xl border-[2.5px] border-[#111111] bg-[#dfe7ff] p-2.5 text-left">
                    <div className="flex items-center justify-between text-xs font-black">
                      <span>Streak: 🔥 {result.streak}</span>
                      <span>Taps: {result.taps}</span>
                    </div>
                    <pre className="overflow-x-auto whitespace-pre-wrap font-mono text-[11px] leading-snug text-[#111111]">
                      {result.shareText}
                    </pre>
                    <button
                      type="button"
                      onClick={handleCopyShare}
                      className="jo-btn jo-btn-teal flex w-full items-center justify-center gap-2 py-2 text-xs uppercase"
                    >
                      {shareCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      <span>{shareCopied ? 'Copied Share Result!' : 'Share Result'}</span>
                    </button>
                    {showFallbackShare && (
                      <textarea
                        readOnly
                        rows={4}
                        value={result.shareText}
                        onFocus={(e) => e.currentTarget.select()}
                        className="w-full rounded border-2 border-[#111111] bg-white p-1.5 text-[11px]"
                      />
                    )}
                  </div>
                )}

                {result.mode === 'quick' && (
                  <div className="flex items-center gap-1.5 text-xs font-black text-[#111111]/80">
                    <Trophy className="h-4 w-4 text-[#7b6cff]" />
                    <span>Best Score: {storage.bestQuick.toLocaleString()}</span>
                  </div>
                )}

                <div className="flex w-full gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (result.mode === 'daily') startDailyPuzzle();
                      else startQuickPlay();
                    }}
                    className="jo-btn jo-btn-yellow flex flex-1 items-center justify-center gap-2 py-2.5 text-sm uppercase jo-font-display"
                  >
                    <RotateCcw className="h-4 w-4" />
                    <span>Play Again</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Return to Menu"
                    onClick={() => {
                      jamOutAudio.playButtonClick();
                      setScreen('menu');
                    }}
                    className="jo-btn jo-btn-white flex items-center justify-center px-3.5 py-2.5"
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
