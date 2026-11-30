'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  Check,
  Clock,
  Copy,
  Crown,
  Flame,
  Gem,
  Link2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Utensils,
  Volume2,
  VolumeX,
} from 'lucide-react';
import GameHeader from '@/components/tappyard/GameHeader';
import GameThumbnail from '@/components/tappyard/GameThumbnail';
import ChallengerBanner from '@/components/tappyard/ChallengerBanner';
import {
  computeDiamondsEarned,
  formatTimeMMSS,
  safeStorageGet,
  safeStorageSet,
  updateDailyStreakValue,
} from '@/game/beltsort/logic';
import { getLocalDateString } from '@/game/beltsort/rng';
import { triggerHaptic } from '@/lib/haptics';
import { addWalletDiamonds } from '@/lib/wallet';
import {
  addRecentGameId,
  getGameBestScore,
  incrementGamePlayCount,
  setGameBestScore,
} from '@/lib/highScores';
import { PROFILE_SYNCED_EVENT } from '@/lib/syncEvents';
import { GAMES_CATALOGUE } from '@/data/games';
import {
  VOID_FEAST_CONFIG,
  type ColorIndex,
  type GameMode,
} from '@/game/voidfeast/config';
import {
  buildVoidFeastShareText,
  canSwallowItem,
  computeCityClearBonus,
  computeHungerDrain,
  createVoidFeastRng,
  evaluateBombHit,
  evaluateSwallow,
  generateCityLayout,
  getZoneIndex,
  getZoneStatuses,
  stepHoleMovement,
  type RunEndReason,
  type ZoneTileStatus,
} from '@/game/voidfeast/logic';
import { voidFeastAudio } from '@/game/voidfeast/audio';
import {
  createVoidFeastSpriteCache,
  type VoidFeastSpriteCache,
} from '@/game/voidfeast/sprites';
import {
  renderVoidFeastScene,
  type CityBomb,
  type CityItem,
  type FeastParticle,
  type FloatingPopText,
  type RingPulseFx,
  type VoidRenderState,
} from '@/game/voidfeast/renderer';
import '../BeltSort/BeltSort.css';
import './VoidFeast.css';

interface VoidFeastClientProps {
  hasCustomBg?: boolean;
  fontClassName?: string;
}

type PlayPhase = 'start' | 'playing' | 'paused' | 'gameover';

function trackGameEvent(
  eventName: 'run_start' | 'run_end',
  params: Record<string, string | number>
) {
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

interface VoidFeastEngineState {
  phase: PlayPhase;
  mode: GameMode;
  dailyDateStr: string;
  items: CityItem[];
  swallowing: CityItem[];
  bombs: CityBomb[];
  particles: FeastParticle[];
  rings: RingPulseFx[];
  pops: FloatingPopText[];
  zoneTotals: number[];
  zoneEaten: number[];
  totalItemsCount: number;
  eatenCount: number;
  holeX: number;
  holeY: number;
  holeR: number;
  targetR: number;
  pointerTargetX: number | null;
  pointerTargetY: number | null;
  activePointerId: number | null;
  hunger: number;
  timeRemainingSec: number;
  elapsedSec: number;
  score: number;
  displayedScore: number;
  chain: number;
  bestChain: number;
  lastColorIndex: ColorIndex | null;
  maxChainNotified: boolean;
  endReason: RunEndReason;
  gulpTimer: number;
  redFlashAlpha: number;
  shakeTimer: number;
  heartbeatTimer: number;
  timeSec: number;
  lowPerfMode: boolean;
  frameTimeEmaMs: number;
}

const DEFAULT_ZONE_STATUSES: ZoneTileStatus[] = new Array(24).fill('low');

export default function VoidFeastClient({
  hasCustomBg = false,
  fontClassName = '',
}: VoidFeastClientProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const spriteCacheRef = useRef<VoidFeastSpriteCache | null>(null);
  const pressedKeysRef = useRef<Set<string>>(new Set());
  const shareTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const reducedMotionRef = useRef(false);

  // React UI display state
  const [phase, setPhase] = useState<PlayPhase>('start');
  const [mode, setMode] = useState<GameMode>('daily');
  const [dailyDateStr, setDailyDateStr] = useState('');
  const [scoreDisplay, setScoreDisplay] = useState(0);
  const [chainMultDisplay, setChainMultDisplay] = useState(1);
  const [chainPopKey, setChainPopKey] = useState(0);
  const [timeRemainingDisplay, setTimeRemainingDisplay] = useState<number>(
    VOID_FEAST_CONFIG.GAMEPLAY.runDurationSec
  );
  const [hungerDisplay, setHungerDisplay] = useState<number>(
    VOID_FEAST_CONFIG.GAMEPLAY.initialHunger
  );
  const [cityPctDisplay, setCityPctDisplay] = useState(0);
  const [sizeDisplay, setSizeDisplay] = useState<number>(
    VOID_FEAST_CONFIG.WORLD.startRadius
  );
  const [runsCount, setRunsCount] = useState(0);
  const [freeBest, setFreeBest] = useState(0);
  const [dailyBest, setDailyBest] = useState(0);
  const [dailyStreak, setDailyStreak] = useState(0);
  const [isMuted, setIsMuted] = useState(false);

  // Toast + result state
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [endReason, setEndReason] = useState<RunEndReason>('time');
  const [bestChainRun, setBestChainRun] = useState(1);
  const [diamondsEarnedRun, setDiamondsEarnedRun] = useState(0);
  const [zoneStatusesRun, setZoneStatusesRun] = useState<ZoneTileStatus[]>(
    DEFAULT_ZONE_STATUSES
  );
  const [shareText, setShareText] = useState('');
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'fallback'>('idle');

  const engineRef = useRef<VoidFeastEngineState>({
    phase: 'start',
    mode: 'daily',
    dailyDateStr: '',
    items: [],
    swallowing: [],
    bombs: [],
    particles: [],
    rings: [],
    pops: [],
    zoneTotals: new Array(24).fill(0),
    zoneEaten: new Array(24).fill(0),
    totalItemsCount: 0,
    eatenCount: 0,
    holeX: VOID_FEAST_CONFIG.WORLD.startX,
    holeY: VOID_FEAST_CONFIG.WORLD.startY,
    holeR: VOID_FEAST_CONFIG.WORLD.startRadius,
    targetR: VOID_FEAST_CONFIG.WORLD.startRadius,
    pointerTargetX: null,
    pointerTargetY: null,
    activePointerId: null,
    hunger: VOID_FEAST_CONFIG.GAMEPLAY.initialHunger,
    timeRemainingSec: VOID_FEAST_CONFIG.GAMEPLAY.runDurationSec,
    elapsedSec: 0,
    score: 0,
    displayedScore: 0,
    chain: 0,
    bestChain: 1,
    lastColorIndex: null,
    maxChainNotified: false,
    endReason: 'time',
    gulpTimer: 0,
    redFlashAlpha: 0,
    shakeTimer: 0,
    heartbeatTimer: 0,
    timeSec: 0,
    lowPerfMode: false,
    frameTimeEmaMs: 8,
  });

  const syncStorageMeta = useCallback(() => {
    const todayStr = getLocalDateString();
    setDailyDateStr(todayStr);

    const bestFreeStored = Math.max(
      getGameBestScore(VOID_FEAST_CONFIG.GAME_SLUG),
      parseInt(safeStorageGet(VOID_FEAST_CONFIG.STORAGE_KEYS.ENDLESS_BEST) || '0', 10) || 0
    );
    setFreeBest(bestFreeStored);

    const bestDailyStored =
      parseInt(
        safeStorageGet(`${VOID_FEAST_CONFIG.STORAGE_KEYS.DAILY_BEST_PREFIX}${todayStr}`) ||
          '0',
        10
      ) || 0;
    setDailyBest(bestDailyStored);

    const streakVal =
      parseInt(safeStorageGet(VOID_FEAST_CONFIG.STORAGE_KEYS.DAILY_STREAK) || '0', 10) ||
      0;
    setDailyStreak(streakVal);

    const runVal =
      parseInt(safeStorageGet(VOID_FEAST_CONFIG.STORAGE_KEYS.RUNS_COUNT) || '0', 10) || 0;
    setRunsCount(runVal);

    const mutedVal = voidFeastAudio.getMuted();
    setIsMuted(mutedVal);
  }, []);

  // Load initial city preview + storage state after mount (SSR/Cache-Components safe)
  useEffect(() => {
    const todayStr = getLocalDateString();
    const eng = engineRef.current;
    eng.dailyDateStr = todayStr;
    const rng = createVoidFeastRng('daily', todayStr);
    const previewCity = generateCityLayout(rng);
    eng.items = previewCity.items;
    eng.bombs = previewCity.bombs;
    eng.zoneTotals = previewCity.zoneTotals;
    eng.zoneEaten = new Array(24).fill(0);
    eng.totalItemsCount = previewCity.totalItemsCount;
    eng.eatenCount = 0;

    syncStorageMeta();

    if (typeof window !== 'undefined' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      reducedMotionRef.current = mq.matches;
      const onChange = (ev: MediaQueryListEvent) => {
        reducedMotionRef.current = ev.matches;
      };
      mq.addEventListener('change', onChange);
      window.addEventListener(PROFILE_SYNCED_EVENT, syncStorageMeta);
      return () => {
        mq.removeEventListener('change', onChange);
        window.removeEventListener(PROFILE_SYNCED_EVENT, syncStorageMeta);
      };
    }

    window.addEventListener(PROFILE_SYNCED_EVENT, syncStorageMeta);
    return () => {
      window.removeEventListener(PROFILE_SYNCED_EVENT, syncStorageMeta);
    };
  }, [syncStorageMeta]);

  const showQuickToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((cur) => (cur === msg ? null : cur));
    }, 1250);
  }, []);

  const finishRun = useCallback((reason: RunEndReason) => {
    const eng = engineRef.current;
    if (eng.phase === 'gameover') return;

    if (reason === 'cleared') {
      const bonus = computeCityClearBonus(eng.hunger, eng.timeRemainingSec);
      eng.score += bonus;
      voidFeastAudio.cityCleared();
      triggerHaptic('success');
    } else if (reason === 'starved') {
      voidFeastAudio.bomb();
      triggerHaptic('warning');
    }

    eng.displayedScore = eng.score;
    eng.endReason = reason;
    eng.phase = 'gameover';
    eng.pointerTargetX = null;
    eng.pointerTargetY = null;
    eng.activePointerId = null;

    const finalScore = Math.max(0, Math.round(eng.score));
    const finalSize = Math.round(eng.holeR);
    const finalCityPct =
      eng.totalItemsCount > 0
        ? Math.min(100, Math.round((eng.eatenCount / eng.totalItemsCount) * 100))
        : 0;
    const todayStr = eng.dailyDateStr || getLocalDateString();

    let isNewDailyBest = false;
    let nextStreak =
      parseInt(safeStorageGet(VOID_FEAST_CONFIG.STORAGE_KEYS.DAILY_STREAK) || '0', 10) ||
      0;

    if (eng.mode === 'daily') {
      const dailyKey = `${VOID_FEAST_CONFIG.STORAGE_KEYS.DAILY_BEST_PREFIX}${todayStr}`;
      const prevDaily = parseInt(safeStorageGet(dailyKey) || '0', 10) || 0;
      if (finalScore > prevDaily) {
        safeStorageSet(dailyKey, String(finalScore));
        setDailyBest(finalScore);
        isNewDailyBest = finalScore > 0;
      }

      const lastDate = safeStorageGet(VOID_FEAST_CONFIG.STORAGE_KEYS.DAILY_LAST_DATE);
      const streakRes = updateDailyStreakValue(todayStr, lastDate, nextStreak);
      nextStreak = streakRes.streak;
      safeStorageSet(VOID_FEAST_CONFIG.STORAGE_KEYS.DAILY_STREAK, String(nextStreak));
      safeStorageSet(VOID_FEAST_CONFIG.STORAGE_KEYS.DAILY_LAST_DATE, streakRes.lastDate);
      safeStorageSet(
        `${VOID_FEAST_CONFIG.STORAGE_KEYS.DAILY_PLAYED_PREFIX}${todayStr}`,
        'true'
      );
      setDailyStreak(nextStreak);
    }

    // Update overall personal best (Endless / Free Play & Daily Unified High Score)
    const prevGlobalBest = Math.max(
      getGameBestScore(VOID_FEAST_CONFIG.GAME_SLUG),
      parseInt(safeStorageGet(VOID_FEAST_CONFIG.STORAGE_KEYS.ENDLESS_BEST) || '0', 10) || 0
    );
    if (finalScore > prevGlobalBest) {
      setGameBestScore(VOID_FEAST_CONFIG.GAME_SLUG, finalScore);
      safeStorageSet(VOID_FEAST_CONFIG.STORAGE_KEYS.ENDLESS_BEST, String(finalScore));
      setFreeBest(finalScore);
    }

    const earnedDiamonds = computeDiamondsEarned(finalScore, isNewDailyBest);
    if (earnedDiamonds > 0) {
      addWalletDiamonds(earnedDiamonds);
    }

    incrementGamePlayCount(VOID_FEAST_CONFIG.GAME_SLUG);

    const nextRuns =
      (parseInt(safeStorageGet(VOID_FEAST_CONFIG.STORAGE_KEYS.RUNS_COUNT) || '0', 10) ||
        0) + 1;
    safeStorageSet(VOID_FEAST_CONFIG.STORAGE_KEYS.RUNS_COUNT, String(nextRuns));
    setRunsCount(nextRuns);

    const zoneStatuses = getZoneStatuses(eng.zoneTotals, eng.zoneEaten);
    const shareMsg = buildVoidFeastShareText({
      dateStr: todayStr,
      score: finalScore,
      size: finalSize,
      cityPct: finalCityPct,
      streak: Math.max(1, nextStreak),
      zoneTotals: eng.zoneTotals,
      zoneEaten: eng.zoneEaten,
    });

    setEndReason(reason);
    setScoreDisplay(finalScore);
    setSizeDisplay(finalSize);
    setCityPctDisplay(finalCityPct);
    setBestChainRun(Math.max(1, eng.bestChain));
    setDiamondsEarnedRun(earnedDiamonds);
    setZoneStatusesRun(zoneStatuses);
    setShareText(shareMsg);
    setCopyState('idle');
    setPhase('gameover');

    trackGameEvent('run_end', {
      game: VOID_FEAST_CONFIG.GAME_SLUG,
      mode: eng.mode,
      reason,
      score: finalScore,
      city_pct: finalCityPct,
      best_chain: Math.max(1, eng.bestChain),
    });
  }, []);

  const startRun = useCallback((nextMode: GameMode) => {
    voidFeastAudio.unlockAudio();

    const todayStr = getLocalDateString();
    const rng = createVoidFeastRng(nextMode, todayStr);
    const city = generateCityLayout(rng);
    const eng = engineRef.current;

    eng.phase = 'playing';
    eng.mode = nextMode;
    eng.dailyDateStr = todayStr;
    eng.items = city.items;
    eng.swallowing = [];
    eng.bombs = city.bombs;
    eng.particles = [];
    eng.rings = [];
    eng.pops = [];
    eng.zoneTotals = city.zoneTotals;
    eng.zoneEaten = new Array(24).fill(0);
    eng.totalItemsCount = city.totalItemsCount;
    eng.eatenCount = 0;

    eng.holeX = VOID_FEAST_CONFIG.WORLD.startX;
    eng.holeY = VOID_FEAST_CONFIG.WORLD.startY;
    eng.holeR = VOID_FEAST_CONFIG.WORLD.startRadius;
    eng.targetR = VOID_FEAST_CONFIG.WORLD.startRadius;
    eng.pointerTargetX = null;
    eng.pointerTargetY = null;
    eng.activePointerId = null;

    eng.hunger = VOID_FEAST_CONFIG.GAMEPLAY.initialHunger;
    eng.timeRemainingSec = VOID_FEAST_CONFIG.GAMEPLAY.runDurationSec;
    eng.elapsedSec = 0;
    eng.score = 0;
    eng.displayedScore = 0;
    eng.chain = 0;
    eng.bestChain = 1;
    eng.lastColorIndex = null;
    eng.maxChainNotified = false;
    eng.endReason = 'time';
    eng.gulpTimer = 0;
    eng.redFlashAlpha = 0;
    eng.shakeTimer = 0;
    eng.heartbeatTimer = 0.25;

    setMode(nextMode);
    setDailyDateStr(todayStr);
    setPhase('playing');
    setScoreDisplay(0);
    setChainMultDisplay(1);
    setTimeRemainingDisplay(VOID_FEAST_CONFIG.GAMEPLAY.runDurationSec);
    setHungerDisplay(VOID_FEAST_CONFIG.GAMEPLAY.initialHunger);
    setCityPctDisplay(0);
    setSizeDisplay(VOID_FEAST_CONFIG.WORLD.startRadius);
    setToastMsg(null);
    setCopyState('idle');

    const storedDailyBest =
      parseInt(
        safeStorageGet(`${VOID_FEAST_CONFIG.STORAGE_KEYS.DAILY_BEST_PREFIX}${todayStr}`) ||
          '0',
        10
      ) || 0;
    setDailyBest(storedDailyBest);

    addRecentGameId(VOID_FEAST_CONFIG.GAME_SLUG);
    trackGameEvent('run_start', {
      game: VOID_FEAST_CONFIG.GAME_SLUG,
      mode: nextMode,
    });
  }, []);

  const togglePause = useCallback(() => {
    const eng = engineRef.current;
    if (eng.phase === 'playing') {
      eng.phase = 'paused';
      eng.pointerTargetX = null;
      eng.pointerTargetY = null;
      eng.activePointerId = null;
      pressedKeysRef.current.clear();
      setPhase('paused');
    } else if (eng.phase === 'paused') {
      eng.phase = 'playing';
      setPhase('playing');
    }
  }, []);

  const handleToggleMute = useCallback(() => {
    voidFeastAudio.unlockAudio();
    const muted = voidFeastAudio.toggleMute();
    setIsMuted(muted);
  }, []);

  // Auto-pause on hidden tab & keyboard bindings
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.hidden && engineRef.current.phase === 'playing') {
        engineRef.current.phase = 'paused';
        engineRef.current.pointerTargetX = null;
        engineRef.current.pointerTargetY = null;
        engineRef.current.activePointerId = null;
        pressedKeysRef.current.clear();
        setPhase('paused');
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (
        k === 'arrowup' ||
        k === 'arrowdown' ||
        k === 'arrowleft' ||
        k === 'arrowright' ||
        k === 'w' ||
        k === 'a' ||
        k === 's' ||
        k === 'd'
      ) {
        if (engineRef.current.phase === 'playing') {
          e.preventDefault();
          voidFeastAudio.unlockAudio();
          pressedKeysRef.current.add(k);
          // Keyboard direction immediately takes priority over last pointer tap target
          engineRef.current.pointerTargetX = null;
          engineRef.current.pointerTargetY = null;
        }
      } else if (k === 'p' || k === 'escape') {
        if (engineRef.current.phase === 'playing' || engineRef.current.phase === 'paused') {
          e.preventDefault();
          togglePause();
        }
      } else if (k === 'm') {
        e.preventDefault();
        handleToggleMute();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      pressedKeysRef.current.delete(e.key.toLowerCase());
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [handleToggleMute, togglePause]);

  // Main 60fps requestAnimationFrame loop (fixed dt clamp <= 50ms + ResizeObserver DPR scaling)
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (!spriteCacheRef.current) {
      spriteCacheRef.current = createVoidFeastSpriteCache(hasCustomBg);
    }

    const syncCanvasSize = () => {
      const rect = wrap.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(VOID_FEAST_CONFIG.RENDER.maxDpr, window.devicePixelRatio || 1);
      const targetW = Math.round(rect.width * dpr);
      const targetH = Math.round(rect.height * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };

    syncCanvasSize();
    const ro = new ResizeObserver(syncCanvasSize);
    ro.observe(wrap);

    let rafId = 0;
    let prevMs = performance.now();
    let hudSyncAccum = 0;

    const tick = (nowMs: number) => {
      const frameStartMs = performance.now();
      const rawDt = Math.max(0, (nowMs - prevMs) / 1000);
      prevMs = nowMs;
      const dt = Math.min(VOID_FEAST_CONFIG.RENDER.maxDtSec, rawDt);

      const eng = engineRef.current;
      eng.timeSec += dt;

      if (eng.phase === 'playing' && dt > 0) {
        // 1. Timers
        eng.elapsedSec += dt;
        eng.timeRemainingSec = Math.max(
          0,
          VOID_FEAST_CONFIG.GAMEPLAY.runDurationSec - eng.elapsedSec
        );
        if (eng.gulpTimer > 0) eng.gulpTimer = Math.max(0, eng.gulpTimer - dt);
        if (eng.redFlashAlpha > 0) eng.redFlashAlpha = Math.max(0, eng.redFlashAlpha - dt * 1.8);
        if (eng.shakeTimer > 0) eng.shakeTimer = Math.max(0, eng.shakeTimer - dt);

        // 2. Movement (Keyboard OR Pointer/Touch target)
        let kbDx = 0;
        let kbDy = 0;
        const keys = pressedKeysRef.current;
        if (keys.has('arrowleft') || keys.has('a')) kbDx -= 1;
        if (keys.has('arrowright') || keys.has('d')) kbDx += 1;
        if (keys.has('arrowup') || keys.has('w')) kbDy -= 1;
        if (keys.has('arrowdown') || keys.has('s')) kbDy += 1;

        const mv = stepHoleMovement({
          x: eng.holeX,
          y: eng.holeY,
          r: eng.holeR,
          dt,
          targetX: eng.pointerTargetX,
          targetY: eng.pointerTargetY,
          kbDx,
          kbDy,
        });
        eng.holeX = mv.x;
        eng.holeY = mv.y;
        if (mv.reachedTarget && eng.activePointerId === null) {
          eng.pointerTargetX = null;
          eng.pointerTargetY = null;
        }

        // 3. Bombs: warning chirp (<70px), near-miss bonus (<20px passed without touch), & collision
        for (let b = eng.bombs.length - 1; b >= 0; b--) {
          const bomb = eng.bombs[b];
          const centerDist = Math.hypot(bomb.x - eng.holeX, bomb.y - eng.holeY);
          const edgeDist = centerDist - eng.holeR - bomb.r;

          if (centerDist < eng.holeR * 0.85 + bomb.r * 0.5) {
            const hit = evaluateBombHit(eng.targetR, eng.hunger);
            eng.targetR = hit.nextTargetR;
            eng.hunger = hit.nextHunger;
            eng.chain = 0;
            eng.lastColorIndex = null;
            eng.maxChainNotified = false;
            setChainMultDisplay(1);

            eng.redFlashAlpha = 0.42;
            eng.shakeTimer = reducedMotionRef.current ? 0 : 0.28;

            eng.pops.push({
              x: eng.holeX,
              y: Math.max(26, eng.holeY - eng.holeR - 10),
              text: 'BOMB!',
              color: '#ff6b6b',
              life: 0.75,
              maxLife: 0.75,
              scale: 1.2,
            });
            eng.rings.push({
              x: bomb.x,
              y: bomb.y,
              rStart: bomb.r,
              rEnd: eng.holeR + 28,
              color: '#ff3b30',
              life: 0.35,
              maxLife: 0.35,
            });

            if (!reducedMotionRef.current) {
              const pCount = eng.lowPerfMode ? 6 : 12;
              for (let p = 0; p < pCount; p++) {
                const ang = (p / pCount) * Math.PI * 2;
                const spd = 70 + Math.random() * 75;
                eng.particles.push({
                  x: bomb.x,
                  y: bomb.y,
                  vx: Math.cos(ang) * spd,
                  vy: Math.sin(ang) * spd,
                  size: 3.5,
                  color: p % 2 === 0 ? '#ff3b30' : '#fca5a5',
                  alpha: 1,
                  life: 0.4,
                  maxLife: 0.4,
                });
              }
            }

            eng.bombs.splice(b, 1);
            voidFeastAudio.bomb();
            triggerHaptic('warning');
            continue;
          }

          if (edgeDist <= VOID_FEAST_CONFIG.SCORING.bombWarnDistancePx && edgeDist > 0) {
            voidFeastAudio.bombWarn();
          }

          if (
            edgeDist > 0 &&
            edgeDist <= VOID_FEAST_CONFIG.SCORING.nearMissDistancePx &&
            !bomb.nearMissed
          ) {
            bomb.nearCandidate = true;
          } else if (
            bomb.nearCandidate &&
            !bomb.nearMissed &&
            edgeDist > VOID_FEAST_CONFIG.SCORING.nearMissDistancePx + 4
          ) {
            bomb.nearMissed = true;
            bomb.nearCandidate = false;
            eng.score += VOID_FEAST_CONFIG.SCORING.nearMissBonusPoints;
            voidFeastAudio.nearMiss();
            eng.pops.push({
              x: bomb.x,
              y: Math.max(24, bomb.y - 18),
              text: `CLOSE! +${VOID_FEAST_CONFIG.SCORING.nearMissBonusPoints}`,
              color: '#67e8f9',
              life: 0.72,
              maxLife: 0.72,
              scale: 1.05,
            });
          }
        }

        // 4. Swallow edible items within capture radius
        for (let i = eng.items.length - 1; i >= 0; i--) {
          const item = eng.items[i];
          if (!canSwallowItem(eng.holeX, eng.holeY, eng.holeR, item)) continue;

          eng.items.splice(i, 1);
          eng.swallowing.push({
            ...item,
            swallowTimer: 0,
            swallowStartX: item.x,
            swallowStartY: item.y,
          });

          eng.eatenCount++;
          eng.zoneEaten[getZoneIndex(item.x, item.y)]++;

          const { outcome, nextHunger, nextLastColor } = evaluateSwallow({
            item,
            currentChain: eng.chain,
            lastColorIndex: eng.lastColorIndex,
            currentTargetR: eng.targetR,
            currentHunger: eng.hunger,
          });

          const prevMult = Math.min(
            VOID_FEAST_CONFIG.SCORING.maxChainMultiplier,
            Math.max(1, eng.chain)
          );
          if (item.colorIndex !== eng.lastColorIndex && !item.golden) {
            eng.maxChainNotified = false;
          }

          eng.score += outcome.points;
          eng.chain = outcome.nextChain;
          eng.lastColorIndex = nextLastColor;
          eng.bestChain = Math.max(eng.bestChain, outcome.nextChain);
          eng.targetR = outcome.nextTargetR;
          eng.hunger = nextHunger;
          eng.gulpTimer = VOID_FEAST_CONFIG.GAMEPLAY.gulpDurationSec;

          if (outcome.multiplier > prevMult || outcome.nextChain === 1) {
            setChainMultDisplay(outcome.multiplier);
            setChainPopKey((k) => k + 1);
          }

          if (outcome.hitMaxChain && !eng.maxChainNotified) {
            eng.maxChainNotified = true;
            showQuickToast('MAX CHAIN x5!');
          }

          const token = VOID_FEAST_CONFIG.COLORS.itemColors[item.colorIndex];
          const burstColor = outcome.golden ? VOID_FEAST_CONFIG.COLORS.goldBase : token.base;

          eng.rings.push({
            x: eng.holeX,
            y: eng.holeY,
            rStart: eng.holeR * 0.9,
            rEnd: eng.holeR + 18,
            color: outcome.golden ? '#ffe36e' : '#38bdf8',
            life: 0.28,
            maxLife: 0.28,
          });

          eng.pops.push({
            x: item.x,
            y: Math.max(24, item.y - 10),
            text: outcome.golden ? `GOLDEN x2! +${outcome.points}` : `+${outcome.points}`,
            color: outcome.golden ? '#ffe36e' : '#ffffff',
            life: reducedMotionRef.current ? 0.45 : 0.72,
            maxLife: reducedMotionRef.current ? 0.45 : 0.72,
            scale: outcome.golden ? 1.22 : 1.0,
          });

          if (outcome.grewBig) {
            voidFeastAudio.grow();
            eng.pops.push({
              x: eng.holeX,
              y: Math.max(26, eng.holeY - eng.holeR - 14),
              text: 'BIGGER!',
              color: '#67e8f9',
              life: 0.8,
              maxLife: 0.8,
              scale: 1.25,
            });
          } else {
            voidFeastAudio.swallow(eng.chain, outcome.golden);
          }

          if (!reducedMotionRef.current) {
            const pCount = eng.lowPerfMode ? 4 : outcome.golden ? 12 : 7;
            for (let p = 0; p < pCount; p++) {
              const ang = (p / pCount) * Math.PI * 2 + Math.random() * 0.4;
              const spd = 45 + Math.random() * 55;
              eng.particles.push({
                x: item.x,
                y: item.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 12,
                size: outcome.golden ? 3.5 : 2.8,
                color: burstColor,
                alpha: 1,
                life: 0.34,
                maxLife: 0.34,
              });
            }
          }

          triggerHaptic(outcome.golden ? 'medium' : 'light');
        }

        // 5. Smooth radius & displayed score interpolation
        eng.holeR +=
          (eng.targetR - eng.holeR) *
          Math.min(1, dt * VOID_FEAST_CONFIG.PHYSICS.radiusEaseRate);
        eng.displayedScore += (eng.score - eng.displayedScore) * Math.min(1, dt * 14);

        // 6. Animate swallowing items, particles, rings, pops
        for (let i = eng.swallowing.length - 1; i >= 0; i--) {
          const sw = eng.swallowing[i];
          sw.swallowTimer = (sw.swallowTimer || 0) + dt;
          if (sw.swallowTimer >= VOID_FEAST_CONFIG.GAMEPLAY.swallowDurationSec) {
            eng.swallowing.splice(i, 1);
          }
        }
        for (let i = eng.particles.length - 1; i >= 0; i--) {
          const pt = eng.particles[i];
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.life -= dt;
          pt.alpha = Math.max(0, pt.life / pt.maxLife);
          if (pt.life <= 0) eng.particles.splice(i, 1);
        }
        for (let i = eng.rings.length - 1; i >= 0; i--) {
          eng.rings[i].life -= dt;
          if (eng.rings[i].life <= 0) eng.rings.splice(i, 1);
        }
        for (let i = eng.pops.length - 1; i >= 0; i--) {
          const pop = eng.pops[i];
          pop.y -= 26 * dt;
          pop.life -= dt;
          if (pop.life <= 0) eng.pops.splice(i, 1);
        }

        // 7. Hunger drain & heartbeat alert below 25%
        eng.hunger = Math.max(0, eng.hunger - computeHungerDrain(eng.elapsedSec, dt));
        if (eng.hunger > 0 && eng.hunger < VOID_FEAST_CONFIG.GAMEPLAY.hungerDangerThreshold) {
          eng.heartbeatTimer -= dt;
          if (eng.heartbeatTimer <= 0) {
            voidFeastAudio.hungerHeartbeat();
            eng.heartbeatTimer = 0.65;
          }
        }

        // 8. Check end conditions (City Cleared / Starved / Time Up)
        if (eng.items.length === 0) {
          finishRun('cleared');
        } else if (eng.hunger <= 0) {
          finishRun('starved');
        } else if (eng.timeRemainingSec <= 0) {
          finishRun('time');
        } else {
          // Throttled DOM HUD updates (~20Hz) so React doesn't re-render unnecessarily
          hudSyncAccum += dt;
          if (hudSyncAccum >= 0.05) {
            hudSyncAccum = 0;
            setScoreDisplay(Math.round(eng.displayedScore));
            setTimeRemainingDisplay(eng.timeRemainingSec);
            setHungerDisplay(Math.round(eng.hunger));
            setSizeDisplay(Math.round(eng.holeR));
            const pct =
              eng.totalItemsCount > 0
                ? Math.min(100, Math.round((eng.eatenCount / eng.totalItemsCount) * 100))
                : 0;
            setCityPctDisplay(pct);
          }
        }
      }

      // Render Canvas 2D frame
      const renderState: VoidRenderState = {
        items: eng.items,
        swallowing: eng.swallowing,
        bombs: eng.bombs,
        particles: eng.particles,
        rings: eng.rings,
        pops: eng.pops,
        holeX: eng.holeX,
        holeY: eng.holeY,
        holeR: eng.holeR,
        gulpTimer: eng.gulpTimer,
        redFlashAlpha: eng.redFlashAlpha,
        shakeTimer: eng.shakeTimer,
        pointerTargetX: eng.phase === 'playing' ? eng.pointerTargetX : null,
        pointerTargetY: eng.phase === 'playing' ? eng.pointerTargetY : null,
        timeSec: eng.timeSec,
        reducedMotion: reducedMotionRef.current,
        lowPerfMode: eng.lowPerfMode,
      };

      if (spriteCacheRef.current) {
        renderVoidFeastScene(
          ctx,
          canvas.width,
          canvas.height,
          renderState,
          spriteCacheRef.current
        );
      }

      // Adaptive performance guard: turn off glow + halve particles if EMA frame time > 12ms
      const frameCostMs = performance.now() - frameStartMs;
      eng.frameTimeEmaMs = eng.frameTimeEmaMs * 0.9 + frameCostMs * 0.1;
      eng.lowPerfMode = eng.frameTimeEmaMs > VOID_FEAST_CONFIG.RENDER.perfFallbackFrameMs;

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [finishRun, hasCustomBg, showQuickToast]);

  // Pointer helpers safely ignored unless playing
  const updatePointerTarget = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const eng = engineRef.current;
    if (eng.phase !== 'playing') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const worldX = ((e.clientX - rect.left) / rect.width) * VOID_FEAST_CONFIG.WORLD.width;
    let worldY = ((e.clientY - rect.top) / rect.height) * VOID_FEAST_CONFIG.WORLD.height;
    if (e.pointerType === 'touch') {
      worldY += VOID_FEAST_CONFIG.CONTROLS.touchYOffsetPx;
    }

    eng.pointerTargetX = Math.max(0, Math.min(VOID_FEAST_CONFIG.WORLD.width, worldX));
    eng.pointerTargetY = Math.max(0, Math.min(VOID_FEAST_CONFIG.WORLD.height, worldY));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (engineRef.current.phase !== 'playing') return;
    voidFeastAudio.unlockAudio();
    engineRef.current.activePointerId = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore pointer capture failure
    }
    updatePointerTarget(e);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const eng = engineRef.current;
    if (eng.phase !== 'playing') return;
    if (eng.activePointerId === e.pointerId || e.buttons > 0) {
      updatePointerTarget(e);
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (engineRef.current.activePointerId === e.pointerId) {
      engineRef.current.activePointerId = null;
      // Intentionally preserve pointerTargetX/Y so hole continues moving to last target after release
    }
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
  };

  const hungerClass =
    hungerDisplay > VOID_FEAST_CONFIG.GAMEPLAY.hungerWarnThreshold
      ? 'vf-hunger-green'
      : hungerDisplay >= VOID_FEAST_CONFIG.GAMEPLAY.hungerDangerThreshold
        ? 'vf-hunger-yellow'
        : 'vf-hunger-red vf-hunger-danger';

  const endHeadline =
    endReason === 'cleared'
      ? 'City Cleared!'
      : endReason === 'starved'
        ? 'Starved!'
        : "Time's Up!";

  const showCaptionPill = runsCount < VOID_FEAST_CONFIG.GAMEPLAY.captionMaxRuns;
  const companionGames = GAMES_CATALOGUE.filter(
    (g) => g.id !== VOID_FEAST_CONFIG.GAME_SLUG
  ).slice(0, 2);

  return (
    <section
      className={`bs-root vf-root bs-font-body w-full flex flex-col bg-gradient-to-b from-[#0b1233] via-[#131d52] to-[#080d24] text-white select-none ${fontClassName}`}
    >
      <GameHeader
        title="Void Feast"
        category="Arcade"
        icon={<Gem className="w-4 h-4 text-cyan-300" />}
        disableFullscreenShortcut
        rightActions={
          <button
            type="button"
            onClick={(e) => {
              e.currentTarget.blur();
              handleToggleMute();
            }}
            aria-label={isMuted ? 'Unmute sound' : 'Mute sound'}
            title={isMuted ? 'Unmute sound (M)' : 'Mute sound (M)'}
            className="typo-button shrink-0 h-8 sm:h-9 w-8 sm:w-9 rounded-xl text-slate-300 hover:text-white bg-slate-900/90 border border-slate-800 hover:border-slate-700 transition-colors flex items-center justify-center cursor-pointer active:scale-95"
          >
            {isMuted ? (
              <VolumeX className="w-3.5 h-3.5 text-rose-400" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-emerald-300" />
            )}
          </button>
        }
      />

      <main
        id="game-stage"
        className="relative w-full h-[calc(100dvh-3rem)] sm:h-[calc(100dvh-3.5rem)] overflow-hidden bg-gradient-to-b from-[#0d1646] via-[#162468] to-[#0a0f2b] flex flex-col items-center"
      >
        <ChallengerBanner gameSlug={VOID_FEAST_CONFIG.GAME_SLUG} currentScore={scoreDisplay} />

        {/* Centered Portrait Column matching Conveyor Sort Rush */}
        <div className="relative z-10 w-full max-w-[480px] h-full mx-auto px-2.5 sm:px-4 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))] flex flex-col gap-1.5 sm:gap-2">
          {/* 1. Top Row: Round Blue Pause Button (48px+ target), Score, Chain, Time/Daily */}
          <div className="flex items-stretch gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={togglePause}
              disabled={phase !== 'playing' && phase !== 'paused'}
              aria-label={phase === 'paused' ? 'Resume game' : 'Pause game'}
              className="bs-gloss-btn bs-btn-blue w-12 h-12 sm:w-[52px] sm:h-[52px] rounded-full shrink-0 flex items-center justify-center cursor-pointer self-center disabled:opacity-60"
            >
              {phase === 'paused' ? (
                <Play className="w-6 h-6 text-white fill-white ml-0.5 drop-shadow-[0_2px_2px_rgba(0,0,0,0.4)]" />
              ) : (
                <Pause className="w-6 h-6 text-white fill-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.4)]" />
              )}
            </button>

            <div className="bs-panel rounded-2xl px-2 py-1 flex-1 min-w-0 flex flex-col items-center justify-center leading-none">
              <span className="flex items-center gap-1 text-[9.5px] sm:text-[11px] font-bold text-white/95 tracking-wide mb-0.5 bs-text-stroke">
                <Trophy className="w-3 h-3 text-amber-300" />
                SCORE
              </span>
              <span className="bs-font-display bs-outline-num text-xl sm:text-2xl leading-none tabular-nums">
                {scoreDisplay.toLocaleString()}
              </span>
            </div>

            <div
              key={chainPopKey}
              className="bs-panel vf-panel-pop rounded-2xl px-2.5 py-1 min-w-[64px] sm:min-w-[78px] flex flex-col items-center justify-center leading-none shrink-0"
            >
              <span className="flex items-center gap-1 text-[9.5px] sm:text-[11px] font-bold text-white/95 tracking-wide mb-0.5 bs-text-stroke">
                <Link2 className="w-3 h-3 text-sky-300" />
                CHAIN
              </span>
              <span className="bs-font-display text-xl sm:text-2xl leading-none tabular-nums text-[#ff9ec0] bs-text-stroke">
                x{chainMultDisplay}
              </span>
            </div>

            {mode === 'daily' ? (
              <div className="bs-panel rounded-2xl px-2 py-1 min-w-[82px] sm:min-w-[96px] flex flex-col items-center justify-center leading-none shrink-0">
                <span className="text-[8.5px] sm:text-[9.5px] font-bold text-sky-200 tracking-wide whitespace-nowrap">
                  Daily
                </span>
                <span className="bs-font-display text-base sm:text-lg leading-none tabular-nums text-white bs-text-stroke">
                  {formatTimeMMSS(timeRemainingDisplay)}
                </span>
                <span className="text-[8px] sm:text-[9px] font-bold text-amber-200 mt-0.5 tabular-nums whitespace-nowrap">
                  Best: {Math.max(dailyBest, scoreDisplay).toLocaleString()}
                </span>
              </div>
            ) : (
              <div className="bs-panel rounded-2xl px-2.5 py-1 min-w-[74px] sm:min-w-[88px] flex flex-col items-center justify-center leading-none shrink-0">
                <span className="flex items-center gap-1 text-[9.5px] sm:text-[11px] font-bold text-white/95 tracking-wide mb-0.5 bs-text-stroke">
                  <Clock className="w-3 h-3 text-cyan-300" />
                  TIME
                </span>
                <span className="bs-font-display text-xl sm:text-2xl leading-none tabular-nums text-white bs-text-stroke">
                  {formatTimeMMSS(timeRemainingDisplay)}
                </span>
              </div>
            )}
          </div>

          {/* 2. Full-Width Hunger Progress Bar */}
          <div className="shrink-0">
            <div
              role="progressbar"
              aria-label="Sinkhole hunger level"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={hungerDisplay}
              className="bs-panel w-full h-7 sm:h-8 rounded-full p-1 flex items-center gap-2 overflow-hidden"
            >
              <div className="w-6 h-6 rounded-full bg-white/15 border border-white/30 flex items-center justify-center shrink-0">
                <Utensils className="w-3.5 h-3.5 text-white" />
              </div>
              <span className="text-[10px] sm:text-xs font-extrabold tracking-wider text-white bs-text-stroke shrink-0">
                HUNGER
              </span>
              <div className="relative flex-1 h-4 sm:h-4.5 rounded-full bg-[#060b24] border border-white/15 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-100 ${hungerClass}`}
                  style={{ width: `${Math.max(0, Math.min(100, hungerDisplay))}%` }}
                />
                <span className="absolute inset-0 flex items-center justify-center text-[11px] sm:text-xs font-black text-white bs-text-stroke tabular-nums">
                  {hungerDisplay}%
                </span>
              </div>
            </div>
          </div>

          {/* 3. Portrait City Canvas Container + Corner Overlay Chips */}
          <div className="relative flex-1 min-h-0 flex items-center justify-center py-0.5">
            <div
              ref={wrapRef}
              className="relative h-full max-w-full aspect-[360/520] rounded-3xl overflow-hidden border-2 border-[#5aa9ff]/80 shadow-[0_12px_30px_rgba(4,8,30,0.65)] bg-[#4f59cc]"
            >
              <canvas
                ref={canvasRef}
                aria-label="Void Feast top-down city playfield"
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUpOrCancel}
                onPointerCancel={handlePointerUpOrCancel}
                className="w-full h-full block cursor-crosshair"
                style={{ touchAction: 'none' }}
              />

              {/* Top-left City Eaten % Chip */}
              <div className="bs-panel absolute top-2.5 left-2.5 z-10 px-2.5 py-1 rounded-full flex items-center gap-1.5 pointer-events-none">
                <span className="text-[10px] sm:text-[11px] font-bold text-sky-200 uppercase">
                  City
                </span>
                <span className="bs-font-display bs-outline-num text-sm sm:text-base tabular-nums leading-none">
                  {cityPctDisplay}%
                </span>
              </div>

              {/* Top-right Size Chip */}
              <div className="bs-panel absolute top-2.5 right-2.5 z-10 px-2.5 py-1 rounded-full flex items-center gap-1.5 pointer-events-none">
                <span className="text-[10px] sm:text-[11px] font-bold text-sky-200 uppercase">
                  Size
                </span>
                <span className="bs-font-display bs-outline-num text-sm sm:text-base tabular-nums leading-none">
                  {sizeDisplay}
                </span>
              </div>

              {/* Max Chain / Milestone Non-blocking Toast */}
              {toastMsg && (
                <div className="bs-pop-banner absolute top-12 left-1/2 -translate-x-1/2 z-20 px-4 py-1.5 rounded-full bg-[#0b1233]/95 border-2 border-[#ffe36e] shadow-xl flex items-center gap-1.5 whitespace-nowrap pointer-events-none">
                  <Sparkles className="w-4 h-4 text-[#ffe36e]" />
                  <span className="bs-font-display text-sm sm:text-base text-[#ffe36e] tracking-wide">
                    {toastMsg}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* 4. Caption Pill Under Canvas (First 3 runs only) */}
          {showCaptionPill && (
            <div className="shrink-0 flex justify-center">
              <div className="bs-panel rounded-full px-3.5 py-1.5 text-center max-w-full">
                <p className="text-[10.5px] sm:text-xs font-bold text-sky-100 leading-tight bs-text-stroke">
                  Eat the same color in a row to build a chain. Chains refill hunger faster.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* START OVERLAY */}
        {phase === 'start' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#070d26]/60 backdrop-blur-xs">
            <div className="bs-panel rounded-3xl p-5 sm:p-6 max-w-xs w-full text-center flex flex-col items-center gap-3.5">
              <h2 className="bs-font-display bs-outline-num text-3xl leading-tight">
                Void Feast
              </h2>
              <p className="text-xs sm:text-sm text-sky-100/90 leading-relaxed">
                Steer the sinkhole to swallow gems, crates, houses &amp; towers before hunger runs out. Dodge bombs!
              </p>

              {/* Daily City CTA */}
              <button
                type="button"
                onClick={() => startRun('daily')}
                className="bs-gloss-btn bs-btn-gold w-full min-h-[54px] px-4 rounded-2xl text-[#451a03] cursor-pointer flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-[#451a03] shrink-0" />
                  <div className="text-left leading-tight">
                    <div className="bs-font-display text-lg">Daily City</div>
                    <div className="text-[10px] font-extrabold opacity-85 flex items-center gap-1">
                      <span>60s Seeded</span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-0.5">
                        <Flame className="w-3 h-3 fill-[#451a03]" />
                        {dailyStreak}d
                      </span>
                    </div>
                  </div>
                </div>
                <span className="text-xs font-extrabold bg-[#451a03]/15 px-2.5 py-1 rounded-full tabular-nums">
                  Best: {dailyBest.toLocaleString()}
                </span>
              </button>

              {/* Free Play CTA */}
              <button
                type="button"
                onClick={() => startRun('free')}
                className="bs-gloss-btn bs-btn-blue w-full min-h-[54px] px-4 rounded-2xl text-white cursor-pointer flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2">
                  <Play className="w-5 h-5 text-white fill-white shrink-0" />
                  <div className="text-left leading-tight">
                    <div className="bs-font-display text-lg bs-text-stroke">Free Play</div>
                    <div className="text-[10px] font-semibold text-sky-100">
                      Random 60s City
                    </div>
                  </div>
                </div>
                <span className="text-xs font-bold bg-[#08123a]/60 border border-sky-300/35 px-2.5 py-1 rounded-full tabular-nums">
                  Best: {freeBest.toLocaleString()}
                </span>
              </button>

              <a
                href="#game-details"
                className="text-[11px] font-semibold text-sky-200/80 hover:text-white transition-colors pt-1"
              >
                How to Play &amp; Controls ↓
              </a>
            </div>
          </div>
        )}

        {/* PAUSE OVERLAY */}
        {phase === 'paused' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center p-4 bg-[#070d26]/70 backdrop-blur-sm">
            <div className="bs-panel rounded-3xl p-6 max-w-xs w-full text-center flex flex-col gap-3">
              <h2 className="bs-font-display bs-outline-num text-3xl">Paused</h2>
              <button
                type="button"
                onClick={togglePause}
                className="bs-gloss-btn bs-btn-gold min-h-[48px] w-full rounded-2xl bs-font-display text-lg text-[#451a03] cursor-pointer flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-[#451a03]" />
                <span>Resume</span>
              </button>
              <button
                type="button"
                onClick={() => startRun(mode)}
                className="bs-gloss-btn bs-btn-blue min-h-[48px] w-full rounded-2xl bs-font-display text-lg text-white bs-text-stroke cursor-pointer flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Restart</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  engineRef.current.phase = 'start';
                  setPhase('start');
                }}
                className="bs-gloss-btn bs-btn-locked min-h-[48px] w-full rounded-2xl bs-font-display text-base text-white bs-text-stroke cursor-pointer"
              >
                Back to Menu
              </button>
            </div>
          </div>
        )}

        {/* RESULT OVERLAY */}
        {phase === 'gameover' && (
          <div className="absolute inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#070d26]/75 backdrop-blur-sm overflow-y-auto">
            <div className="bs-panel rounded-3xl p-4 sm:p-5 max-w-xs w-full text-center flex flex-col gap-2.5 my-auto">
              <div className="text-[11px] font-bold uppercase tracking-widest text-sky-300">
                {mode === 'daily' ? `Daily City • ${dailyDateStr}` : 'Free Play'}
              </div>
              <h2 className="bs-font-display bs-outline-num text-3xl leading-none">
                {endHeadline}
              </h2>

              <div className="py-2 rounded-2xl bg-[#09102e]/80 border border-sky-400/30">
                <div className="text-[11px] font-bold text-sky-200 uppercase">Score</div>
                <div className="bs-font-display bs-outline-num text-4xl tabular-nums leading-tight">
                  {scoreDisplay.toLocaleString()}
                </div>
                {diamondsEarnedRun > 0 && (
                  <div className="mt-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-xs font-bold text-cyan-200">
                    <Gem className="w-3.5 h-3.5 text-cyan-300" />
                    <span>+{diamondsEarnedRun} Diamonds Earned</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-4 gap-1.5 text-xs">
                <div className="p-1.5 rounded-xl bg-[#09102e]/70 border border-sky-400/20">
                  <div className="text-[9.5px] text-sky-200">Size</div>
                  <div className="font-bold text-cyan-300 tabular-nums">{sizeDisplay}</div>
                </div>
                <div className="p-1.5 rounded-xl bg-[#09102e]/70 border border-sky-400/20">
                  <div className="text-[9.5px] text-sky-200">City</div>
                  <div className="font-bold text-emerald-300 tabular-nums">{cityPctDisplay}%</div>
                </div>
                <div className="p-1.5 rounded-xl bg-[#09102e]/70 border border-sky-400/20">
                  <div className="text-[9.5px] text-sky-200">Chain</div>
                  <div className="font-bold text-[#ff9ec0] tabular-nums">
                    {bestChainRun}
                  </div>
                </div>
                <div className="p-1.5 rounded-xl bg-[#09102e]/70 border border-sky-400/20">
                  <div className="text-[9.5px] text-sky-200">Best</div>
                  <div className="font-bold text-amber-300 tabular-nums">
                    {(mode === 'daily' ? dailyBest : freeBest).toLocaleString()}
                  </div>
                </div>
              </div>

              {/* Visual 6x4 Colored Zone Grid */}
              <div className="p-2.5 rounded-2xl bg-[#09102e]/90 border border-sky-400/30 flex flex-col gap-2">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-sky-200">City Zones ({cityPctDisplay}%)</span>
                  {mode === 'daily' && (
                    <span className="text-amber-300 flex items-center gap-1">
                      <Flame className="w-3 h-3 fill-amber-400" />
                      {dailyStreak} Day Streak
                    </span>
                  )}
                </div>

                <div
                  className="grid grid-cols-6 gap-1 w-32 mx-auto"
                  aria-label="6 by 4 city zone progress grid"
                >
                  {zoneStatusesRun.map((status, idx) => {
                    const cls =
                      status === 'high'
                        ? 'bg-emerald-400 border-emerald-200/80 shadow-[0_0_6px_rgba(52,211,153,0.45)]'
                        : status === 'mid'
                          ? 'bg-amber-400 border-amber-200/80'
                          : status === 'low'
                            ? 'bg-slate-800 border-slate-600'
                            : 'bg-white/90 border-slate-200';
                    return (
                      <div
                        key={idx}
                        className={`h-3 rounded-[3px] border ${cls}`}
                        title={`Zone ${idx + 1}: ${status}`}
                      />
                    );
                  })}
                </div>

                {/* Copy Result (Daily only) */}
                {mode === 'daily' && (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
                          try {
                            await navigator.clipboard.writeText(shareText);
                            setCopyState('copied');
                            setTimeout(() => setCopyState('idle'), 2200);
                            return;
                          } catch {
                            // Fall back to visible selectable textarea
                          }
                        }
                        setCopyState('fallback');
                        setTimeout(() => {
                          shareTextareaRef.current?.focus();
                          shareTextareaRef.current?.select();
                        }, 40);
                      }}
                      className="bs-gloss-btn bs-btn-blue min-h-[48px] w-full rounded-xl bs-font-display text-sm text-white bs-text-stroke cursor-pointer flex items-center justify-center gap-1.5"
                    >
                      {copyState === 'copied' ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-300" />
                          <span>Copied Result!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          <span>Copy Daily Result</span>
                        </>
                      )}
                    </button>

                    {copyState === 'fallback' && (
                      <div className="text-left space-y-1">
                        <div className="text-[10px] text-amber-200">
                          Clipboard blocked — text selected below to copy:
                        </div>
                        <textarea
                          ref={shareTextareaRef}
                          readOnly
                          value={shareText}
                          onClick={(e) => e.currentTarget.select()}
                          rows={4}
                          className="w-full rounded-lg bg-[#05091d] border border-sky-400/40 p-2 text-[10px] text-white font-mono focus:outline-none"
                        />
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => startRun(mode)}
                  className="bs-gloss-btn bs-btn-gold min-h-[48px] flex-1 rounded-2xl bs-font-display text-lg text-[#451a03] cursor-pointer flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Play Again</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    engineRef.current.phase = 'start';
                    setPhase('start');
                  }}
                  className="bs-gloss-btn bs-btn-blue min-h-[48px] px-3.5 rounded-2xl bs-font-display text-sm text-white bs-text-stroke cursor-pointer"
                >
                  Menu
                </button>
              </div>

              {/* Try Another Game row */}
              <div className="pt-2 border-t border-sky-400/25">
                <div className="text-[10px] font-bold text-sky-200 uppercase tracking-wider mb-1.5">
                  Try Another Game
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {companionGames.map((g) => (
                    <Link
                      key={g.id}
                      href={g.route}
                      className="flex items-center gap-2 p-1.5 rounded-xl bg-[#09102e]/85 border border-sky-400/30 hover:border-[#ffe36e] transition-colors text-left"
                    >
                      <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0">
                        <GameThumbnail id={g.thumbnail} title={g.title} variant="avatar" />
                      </div>
                      <span className="text-[11px] font-bold text-white line-clamp-2 leading-tight">
                        {g.title}
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </section>
  );
}
