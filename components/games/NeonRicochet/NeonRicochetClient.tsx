'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import {
  Calendar,
  Check,
  Copy,
  Crosshair,
  FastForward,
  Flame,
  Gem,
  Infinity as InfinityIcon,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
  ArrowDownToLine,
} from 'lucide-react';
import GameHeader from '@/components/tappyard/GameHeader';
import ChallengerBanner from '@/components/tappyard/ChallengerBanner';
import { RICOCHET_CONFIG, type RicochetMode } from '@/game/ricochet/config';
import {
  computeAimPreview,
  getCellBounds,
  normalizeAimDirection,
  stepRicochetPhysics,
  type ActiveBall,
  type BeamFlash,
  type FloatingCallout,
  type GridBlock,
  type GridPickup,
  type RicochetParticle,
  type ShockwaveFx,
  type StepWorldContext,
} from '@/game/ricochet/physics';
import {
  advanceBoardDownOneRow,
  buildDailyRicochetShareText,
  createRicochetRng,
  generateWaveRow,
} from '@/game/ricochet/levels';
import {
  createRicochetRenderCache,
  renderRicochetScene,
  type RicochetRenderCache,
} from '@/game/ricochet/renderer';
import { ricochetAudio } from '@/game/ricochet/audio';
import { getLocalDateString } from '@/game/beltsort/rng';
import { addWalletDiamonds, getWalletDiamonds, spendWalletDiamonds, subscribeWallet } from '@/lib/wallet';
import {
  addRecentGameId,
  getGameBestScore,
  incrementGamePlayCount,
  setGameBestScore,
} from '@/lib/highScores';
import { triggerHaptic } from '@/lib/haptics';
import './NeonRicochet.css';

interface NeonRicochetClientProps {
  fontClassName?: string;
}

import { trackGameEvent as trackRicochetEvent } from '@/lib/analytics';

type PlayPhase = 'playing' | 'paused' | 'gameover';

export default function NeonRicochetClient({ fontClassName = '' }: NeonRicochetClientProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderCacheRef = useRef<RicochetRenderCache | null>(null);

  // React UI state
  const [mode, setMode] = useState<RicochetMode>('endless');
  const [phase, setPhase] = useState<PlayPhase>('playing');
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(0);
  const [bestWave, setBestWave] = useState(0);
  const [wave, setWave] = useState(1);
  const [readyBalls, setReadyBalls] = useState(1);
  const [walletDiamonds, setWalletDiamonds] = useState(0);
  const [runDiamonds, setRunDiamonds] = useState(0);
  const [isFiring, setIsFiring] = useState(false);
  const [canRecall, setCanRecall] = useState(false);
  const [speedMult, setSpeedMult] = useState<1 | 2 | 3>(1);
  const [laserSight, setLaserSight] = useState(false);
  const [purgeUsed, setPurgeUsed] = useState(false);
  const [inDanger, setInDanger] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isNewBest, setIsNewBest] = useState(false);
  const [wonDaily, setWonDaily] = useState(false);
  const [dailyStreak, setDailyStreak] = useState(0);
  const [showAimHint, setShowAimHint] = useState(true);
  const [copiedShare, setCopiedShare] = useState(false);
  const [dailyDate, setDailyDate] = useState('');
  const shareBoxRef = useRef<HTMLTextAreaElement | null>(null);
  const runTrackedRef = useRef(false);

  // Mutable high-frequency simulation state inside ref for zero-GC 60fps loop
  const simRef = useRef<{
    blocks: GridBlock[];
    pickups: GridPickup[];
    balls: ActiveBall[];
    particles: RicochetParticle[];
    beams: BeamFlash[];
    shockwaves: ShockwaveFx[];
    callouts: FloatingCallout[];
    nextEntityId: number;
    rng: () => number;
    mode: RicochetMode;
    phase: PlayPhase;
    wave: number;
    score: number;
    ballCount: number;
    pendingExtraBalls: number;
    runDiamonds: number;
    launchX: number;
    firstLandingX: number | null;
    isFiring: boolean;
    ballsToSpawn: number;
    spawnCooldown: number;
    shotDirX: number;
    shotDirY: number;
    isAiming: boolean;
    aimDirX: number;
    aimDirY: number;
    aimValid: boolean;
    kbAngleDeg: number;
    speedMult: 1 | 2 | 3;
    laserSight: boolean;
    inDanger: boolean;
    turnHits: number;
    firingElapsed: number;
    shakeTimer: number;
    shakeMag: number;
    timeSec: number;
    dailyDate: string;
  }>({
    blocks: [],
    pickups: [],
    balls: [],
    particles: [],
    beams: [],
    shockwaves: [],
    callouts: [],
    nextEntityId: 1,
    rng: Math.random,
    mode: 'endless',
    phase: 'playing',
    wave: 1,
    score: 0,
    ballCount: 1,
    pendingExtraBalls: 0,
    runDiamonds: 0,
    launchX: RICOCHET_CONFIG.ARENA_W * 0.5,
    firstLandingX: null,
    isFiring: false,
    ballsToSpawn: 0,
    spawnCooldown: 0,
    shotDirX: 0,
    shotDirY: -1,
    isAiming: false,
    aimDirX: 0.2,
    aimDirY: -0.98,
    aimValid: false,
    kbAngleDeg: -75,
    speedMult: 1,
    laserSight: false,
    inDanger: false,
    turnHits: 0,
    firingElapsed: 0,
    shakeTimer: 0,
    shakeMag: 0,
    timeSec: 0,
    dailyDate: '',
  });

  const syncStorageMeta = useCallback(() => {
    try {
      setBestScore(getGameBestScore('neon-ricochet'));
      const bw = parseInt(localStorage.getItem(RICOCHET_CONFIG.STORAGE_KEY_ENDLESS_BEST_WAVE) || '1', 10) || 1;
      setBestWave(bw);
      const streakVal = parseInt(localStorage.getItem(RICOCHET_CONFIG.STORAGE_KEY_DAILY_STREAK) || '0', 10) || 0;
      setDailyStreak(streakVal);
      const mutedVal = localStorage.getItem(RICOCHET_CONFIG.STORAGE_KEY_MUTED) === 'true';
      setIsMuted(mutedVal);
      ricochetAudio.setMuted(mutedVal);
    } catch {
      // ignore storage failure
    }
  }, []);

  const startFreshRun = useCallback(
    (nextMode: RicochetMode) => {
      const s = simRef.current;
      const dateStr = getLocalDateString();
      const rng = createRicochetRng(nextMode, dateStr);

      const wave1 = generateWaveRow(1, 1, 1, rng);

      s.blocks = wave1.newBlocks;
      s.pickups = wave1.newPickups;
      s.nextEntityId = wave1.nextId;
      s.balls = [];
      s.particles = [];
      s.beams = [];
      s.shockwaves = [];
      s.callouts = [];
      s.rng = rng;
      s.mode = nextMode;
      s.phase = 'playing';
      s.wave = 1;
      s.score = 0;
      s.ballCount = 1;
      s.pendingExtraBalls = 0;
      s.runDiamonds = 0;
      s.launchX = RICOCHET_CONFIG.ARENA_W * 0.5;
      s.firstLandingX = null;
      s.isFiring = false;
      s.ballsToSpawn = 0;
      s.spawnCooldown = 0;
      s.isAiming = false;
      s.aimValid = false;
      s.kbAngleDeg = -76;
      s.speedMult = 1;
      s.laserSight = false;
      s.inDanger = false;
      s.turnHits = 0;
      s.firingElapsed = 0;
      s.shakeTimer = 0;
      s.dailyDate = dateStr;

      setMode(nextMode);
      setDailyDate(dateStr);
      setPhase('playing');
      setScore(0);
      setWave(1);
      setReadyBalls(1);
      setRunDiamonds(0);
      setIsFiring(false);
      setCanRecall(false);
      setSpeedMult(1);
      setLaserSight(false);
      setPurgeUsed(false);
      setInDanger(false);
      setIsNewBest(false);
      setWonDaily(false);
      setShowAimHint(true);
      setCopiedShare(false);

      addRecentGameId('neon-ricochet');
      runTrackedRef.current = false;
    },
    []
  );

  useEffect(() => {
    const unsubWallet = subscribeWallet((d) => setWalletDiamonds(d));
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      syncStorageMeta();
      setWalletDiamonds(getWalletDiamonds());
      startFreshRun('endless');
    });
    return () => {
      active = false;
      unsubWallet();
    };
  }, [syncStorageMeta, startFreshRun]);

  const finishRun = useCallback((won: boolean) => {
    const s = simRef.current;
    if (s.phase === 'gameover') return;
    s.phase = 'gameover';
    s.isFiring = false;
    s.isAiming = false;
    setPhase('gameover');
    setIsFiring(false);
    setWonDaily(won);

    incrementGamePlayCount('neon-ricochet');
    if (s.mode === 'endless') {
      const prevBest = getGameBestScore('neon-ricochet');
      const nextBest = setGameBestScore('neon-ricochet', s.score);
      setBestScore(nextBest);
      if (s.score > prevBest && s.score > 0) setIsNewBest(true);

      try {
        const prevWave = parseInt(localStorage.getItem(RICOCHET_CONFIG.STORAGE_KEY_ENDLESS_BEST_WAVE) || '0', 10) || 0;
        if (s.wave > prevWave) {
          localStorage.setItem(RICOCHET_CONFIG.STORAGE_KEY_ENDLESS_BEST_WAVE, String(s.wave));
          setBestWave(s.wave);
        }
      } catch {
        // ignore
      }
    } else {
      try {
        const key = `${RICOCHET_CONFIG.STORAGE_KEY_DAILY_PREFIX}${s.dailyDate}`;
        const prevDaily = parseInt(localStorage.getItem(key) || '0', 10) || 0;
        if (s.score > prevDaily) {
          localStorage.setItem(key, String(s.score));
        }
        if (won) {
          const prevStreak = parseInt(localStorage.getItem(RICOCHET_CONFIG.STORAGE_KEY_DAILY_STREAK) || '0', 10) || 0;
          const nextStreak = prevStreak + 1;
          localStorage.setItem(RICOCHET_CONFIG.STORAGE_KEY_DAILY_STREAK, String(nextStreak));
          setDailyStreak(nextStreak);
          const reward = Math.min(RICOCHET_CONFIG.MAX_RUN_DIAMONDS - s.runDiamonds, RICOCHET_CONFIG.DAILY_CLEAR_REWARD);
          if (reward > 0) {
            s.runDiamonds += reward;
            setRunDiamonds(s.runDiamonds);
            addWalletDiamonds(reward);
          }
        }
      } catch {
        // ignore
      }
    }

    if (won) {
      ricochetAudio.victory();
      triggerHaptic('success');
    } else {
      ricochetAudio.gameOver();
      triggerHaptic('warning');
    }

    trackRicochetEvent('run_end', {
      game: 'neon-ricochet',
      mode: s.mode,
      wave: s.wave,
      score: s.score,
      won: won ? 1 : 0,
    });
  }, []);

  const completeTurnAndAdvanceWave = useCallback(() => {
    const s = simRef.current;

    if (s.firstLandingX !== null) {
      s.launchX = s.firstLandingX;
    }
    s.firstLandingX = null;
    s.ballCount += s.pendingExtraBalls;
    s.pendingExtraBalls = 0;
    s.isFiring = false;
    s.balls = [];
    s.ballsToSpawn = 0;
    s.firingElapsed = 0;
    s.laserSight = false;
    s.speedMult = 1;

    setReadyBalls(s.ballCount);
    setIsFiring(false);
    setCanRecall(false);
    setLaserSight(false);
    setSpeedMult(1);

    // Clear bonus if board completely emptied mid-run
    if (s.blocks.length === 0) {
      s.score += 100 + s.wave * 15;
      s.callouts.push({
        x: RICOCHET_CONFIG.ARENA_W * 0.5,
        y: RICOCHET_CONFIG.ARENA_H * 0.36,
        text: 'ALL CLEAR! +100',
        color: '#fde047',
        alpha: 1,
        vy: -30,
      });
    }

    // Daily mode victory check when Wave 20 finishes cleanly
    if (s.mode === 'daily' && s.wave >= RICOCHET_CONFIG.DAILY_TOTAL_WAVES && s.blocks.length === 0) {
      setScore(s.score);
      finishRun(true);
      return;
    }

    // Advance blocks & pickups down 1 row
    const advanced = advanceBoardDownOneRow(s.blocks, s.pickups);
    s.blocks = advanced.blocks;
    s.pickups = advanced.pickups;

    if (advanced.gameOver) {
      s.inDanger = true;
      setInDanger(true);
      finishRun(false);
      return;
    }

    // Advance wave counter
    s.wave += 1;
    s.score += RICOCHET_CONFIG.POINTS_WAVE_BONUS;

    // Milestone diamond reward every 5 waves
    if (s.wave % RICOCHET_CONFIG.WAVE_MILESTONE_INTERVAL === 0 && s.runDiamonds < RICOCHET_CONFIG.MAX_RUN_DIAMONDS) {
      const reward = Math.min(RICOCHET_CONFIG.WAVE_MILESTONE_REWARD, RICOCHET_CONFIG.MAX_RUN_DIAMONDS - s.runDiamonds);
      if (reward > 0) {
        s.runDiamonds += reward;
        setRunDiamonds(s.runDiamonds);
        addWalletDiamonds(reward);
        s.callouts.push({
          x: RICOCHET_CONFIG.ARENA_W * 0.5,
          y: 72,
          text: `WAVE ${s.wave}! +${reward} 💎`,
          color: '#67e8f9',
          alpha: 1,
          vy: -25,
        });
      }
    }

    // Spawn new top row at row = 1 (keeping row = 0 clear for clean top margin bounce)
    if (s.mode === 'endless' || s.wave <= RICOCHET_CONFIG.DAILY_TOTAL_WAVES) {
      const nextRow = generateWaveRow(s.wave, 1, s.nextEntityId, s.rng);
      s.blocks.push(...nextRow.newBlocks);
      s.pickups.push(...nextRow.newPickups);
      s.nextEntityId = nextRow.nextId;
    }

    s.inDanger = advanced.reachedDangerRow;
    setInDanger(advanced.reachedDangerRow);
    if (advanced.reachedDangerRow) {
      ricochetAudio.danger();
    }
    setWave(s.wave);
    setScore(s.score);
  }, [finishRun]);

  const fireVolley = useCallback((dx: number, dy: number) => {
    const s = simRef.current;
    if (s.phase !== 'playing' || s.isFiring) return;

    ricochetAudio.init();
    ricochetAudio.launch();
    triggerHaptic('light');

    if (!runTrackedRef.current) {
      runTrackedRef.current = true;
      trackRicochetEvent('run_start', { game: 'neon-ricochet', mode: s.mode });
    }

    s.isFiring = true;
    s.isAiming = false;
    s.aimValid = false;
    s.balls = [];
    s.firstLandingX = null;
    s.turnHits = 0;
    s.firingElapsed = 0;
    s.shotDirX = dx;
    s.shotDirY = dy;
    s.ballsToSpawn = s.ballCount;
    s.spawnCooldown = 0;

    setIsFiring(true);
    setCanRecall(false);
    setShowAimHint(false);
  }, []);

  const handleRecallBalls = useCallback(() => {
    const s = simRef.current;
    if (!s.isFiring || s.phase !== 'playing') return;
    const anchorX = s.firstLandingX ?? s.launchX;
    s.ballsToSpawn = 0;
    s.balls = s.balls.map((ball) => ({
      ...ball,
      returned: true,
      x: anchorX,
      y: RICOCHET_CONFIG.FLOOR_Y,
      vx: 0,
      vy: 0,
    }));
    ricochetAudio.button();
    completeTurnAndAdvanceWave();
  }, [completeTurnAndAdvanceWave]);

  const handleCycleSpeed = useCallback(() => {
    const s = simRef.current;
    if (!s.isFiring) return;
    const next: 1 | 2 | 3 = s.speedMult === 1 ? 2 : s.speedMult === 2 ? 3 : 1;
    s.speedMult = next;
    setSpeedMult(next);
    ricochetAudio.button();
  }, []);

  const handleBuyLaserSight = useCallback(() => {
    const s = simRef.current;
    if (s.phase !== 'playing' || s.isFiring || s.laserSight) return;
    if (!spendWalletDiamonds(RICOCHET_CONFIG.LASER_SIGHT_COST)) return;
    s.laserSight = true;
    setLaserSight(true);
    ricochetAudio.orbPickup();
    triggerHaptic('medium');
  }, []);

  const handleRowPurge = useCallback(() => {
    const s = simRef.current;
    if (s.phase !== 'playing' || s.isFiring || purgeUsed || s.blocks.length === 0) return;
    if (!spendWalletDiamonds(RICOCHET_CONFIG.ROW_PURGE_COST)) return;

    const maxRow = Math.max(...s.blocks.map((b) => b.row));
    const cleared = s.blocks.filter((b) => b.row === maxRow);
    const boundsY = getCellBounds(0, maxRow).cy;

    s.beams.push({
      axis: 'h',
      x: RICOCHET_CONFIG.ARENA_W * 0.5,
      y: boundsY,
      alpha: 1,
      color: '#fde047',
    });

    for (const b of cleared) {
      const c = getCellBounds(b.col, b.row);
      s.shockwaves.push({
        x: c.cx,
        y: c.cy,
        radius: 8,
        maxRadius: 48,
        alpha: 0.95,
        color: '#fde047',
      });
    }

    s.blocks = s.blocks.filter((b) => b.row !== maxRow);
    s.score += cleared.length * RICOCHET_CONFIG.POINTS_PER_SHATTER;
    s.inDanger = s.blocks.some((b) => b.row === RICOCHET_CONFIG.GRID_ROWS - 1);
    s.shakeTimer = 0.2;
    s.shakeMag = 5;

    setPurgeUsed(true);
    setScore(s.score);
    setInDanger(s.inDanger);
    ricochetAudio.rowClear();
    triggerHaptic('success');
  }, [purgeUsed]);

  const handleToggleMute = useCallback(() => {
    const next = !isMuted;
    setIsMuted(next);
    ricochetAudio.setMuted(next);
    try {
      localStorage.setItem(RICOCHET_CONFIG.STORAGE_KEY_MUTED, String(next));
    } catch {
      // ignore
    }
  }, [isMuted]);

  const handleCopyShare = useCallback(async () => {
    const s = simRef.current;
    const text = buildDailyRicochetShareText({
      dateStr: s.dailyDate,
      wave: s.wave,
      totalWaves: RICOCHET_CONFIG.DAILY_TOTAL_WAVES,
      score: s.score,
      maxBalls: s.ballCount,
      won: wonDaily,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      if (shareBoxRef.current) {
        shareBoxRef.current.select();
      }
    }
  }, [wonDaily]);

  // Coordinate helper: client pointer -> logical 420x528 arena coordinates
  const toArenaCoords = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 210, y: 264 };
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / Math.max(1, rect.width)) * RICOCHET_CONFIG.ARENA_W;
    const y = ((clientY - rect.top) / Math.max(1, rect.height)) * RICOCHET_CONFIG.ARENA_H;
    return { x, y };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    if (s.phase !== 'playing' || s.isFiring) return;
    ricochetAudio.init();
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toArenaCoords(e.clientX, e.clientY);
    const slingshot = pt.y > RICOCHET_CONFIG.FLOOR_Y - 12;
    const norm = normalizeAimDirection(s.launchX, RICOCHET_CONFIG.FLOOR_Y, pt.x, pt.y, slingshot);
    s.isAiming = true;
    s.aimDirX = norm.dx;
    s.aimDirY = norm.dy;
    s.aimValid = norm.valid;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const s = simRef.current;
    if (!s.isAiming || s.phase !== 'playing' || s.isFiring) return;
    const pt = toArenaCoords(e.clientX, e.clientY);
    const slingshot = pt.y > RICOCHET_CONFIG.FLOOR_Y - 12;
    const norm = normalizeAimDirection(s.launchX, RICOCHET_CONFIG.FLOOR_Y, pt.x, pt.y, slingshot);
    s.aimDirX = norm.dx;
    s.aimDirY = norm.dy;
    s.aimValid = norm.valid;
  };

  const handlePointerUp = () => {
    const s = simRef.current;
    if (!s.isAiming) return;
    const canShoot = s.aimValid && s.phase === 'playing' && !s.isFiring;
    const dx = s.aimDirX;
    const dy = s.aimDirY;
    s.isAiming = false;
    s.aimValid = false;
    if (canShoot) {
      fireVolley(dx, dy);
    }
  };

  // Keyboard bindings (Left/Right/A/D aim, Space/Enter fire, P/Esc pause, R recall, M mute, 1/2/3 speed)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const s = simRef.current;

      if (e.key === 'm' || e.key === 'M') {
        handleToggleMute();
        return;
      }

      if (s.phase === 'gameover') {
        if (e.code === 'Space' || e.code === 'KeyR') {
          e.preventDefault();
          startFreshRun(s.mode);
        }
        return;
      }

      if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        e.preventDefault();
        if (s.phase === 'playing') {
          s.phase = 'paused';
          setPhase('paused');
        } else if (s.phase === 'paused') {
          s.phase = 'playing';
          setPhase('playing');
        }
        return;
      }

      if (s.phase !== 'playing') return;

      if (s.isFiring) {
        if (e.code === 'KeyR') {
          e.preventDefault();
          handleRecallBalls();
        } else if (e.key === '1' || e.key === '2' || e.key === '3') {
          const m = Number(e.key) as 1 | 2 | 3;
          s.speedMult = m;
          setSpeedMult(m);
        }
        return;
      }

      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        e.preventDefault();
        s.kbAngleDeg = Math.max(-168, s.kbAngleDeg - 4);
        const rad = (s.kbAngleDeg * Math.PI) / 180;
        s.aimDirX = Math.cos(rad);
        s.aimDirY = Math.sin(rad);
        s.aimValid = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        s.kbAngleDeg = Math.min(-12, s.kbAngleDeg + 4);
        const rad = (s.kbAngleDeg * Math.PI) / 180;
        s.aimDirX = Math.cos(rad);
        s.aimDirY = Math.sin(rad);
        s.aimValid = true;
      } else if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        const rad = (s.kbAngleDeg * Math.PI) / 180;
        fireVolley(Math.cos(rad), Math.sin(rad));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [fireVolley, handleRecallBalls, handleToggleMute, startFreshRun]);

  // Main 60fps requestAnimationFrame Physics & Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const frame = (now: number) => {
      const rawDt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;

      const s = simRef.current;
      const canvas = canvasRef.current;

      if (canvas) {
        const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
        const targetW = Math.round(RICOCHET_CONFIG.ARENA_W * dpr);
        const targetH = Math.round(RICOCHET_CONFIG.ARENA_H * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        if (!renderCacheRef.current || renderCacheRef.current.dpr !== dpr) {
          renderCacheRef.current = createRicochetRenderCache(dpr);
        }

        if (s.phase === 'playing') {
          s.timeSec += rawDt;

          // Decay hit flashes, particles, beams, shockwaves, callouts & shake
          for (const b of s.blocks) {
            if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - rawDt * 8);
          }
          for (const p of s.pickups) {
            if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - rawDt * 6);
          }
          for (let i = s.particles.length - 1; i >= 0; i--) {
            const pt = s.particles[i];
            pt.x += pt.vx * rawDt;
            pt.y += pt.vy * rawDt;
            pt.life -= rawDt;
            pt.alpha = Math.max(0, pt.life / pt.maxLife);
            if (pt.life <= 0) s.particles.splice(i, 1);
          }
          for (let i = s.beams.length - 1; i >= 0; i--) {
            s.beams[i].alpha -= rawDt * 4.5;
            if (s.beams[i].alpha <= 0) s.beams.splice(i, 1);
          }
          for (let i = s.shockwaves.length - 1; i >= 0; i--) {
            const sw = s.shockwaves[i];
            sw.radius += rawDt * 180;
            sw.alpha -= rawDt * 3.2;
            if (sw.alpha <= 0 || sw.radius >= sw.maxRadius) s.shockwaves.splice(i, 1);
          }
          for (let i = s.callouts.length - 1; i >= 0; i--) {
            const co = s.callouts[i];
            co.y += co.vy * rawDt;
            co.alpha -= rawDt * 1.4;
            if (co.alpha <= 0) s.callouts.splice(i, 1);
          }
          if (s.shakeTimer > 0) {
            s.shakeTimer = Math.max(0, s.shakeTimer - rawDt);
          }

          if (s.isFiring) {
            const simDt = rawDt * s.speedMult;
            s.firingElapsed += rawDt;
            if (s.firingElapsed > 1.2 || s.firstLandingX !== null) {
              setCanRecall(true);
            }

            // Spawn queued volley orbs cleanly at scaled interval
            if (s.ballsToSpawn > 0) {
              s.spawnCooldown -= simDt;
              while (s.ballsToSpawn > 0 && s.spawnCooldown <= 0) {
                s.balls.push({
                  x: s.launchX,
                  y: RICOCHET_CONFIG.FLOOR_Y - 2,
                  vx: s.shotDirX * RICOCHET_CONFIG.BALL_SPEED,
                  vy: s.shotDirY * RICOCHET_CONFIG.BALL_SPEED,
                  returned: false,
                  horizontalBounces: 0,
                  triggeredPickups: new Set(),
                });
                s.ballsToSpawn -= 1;
                s.spawnCooldown += RICOCHET_CONFIG.FIRE_INTERVAL_SEC;
              }
            }

            const worldCtx: StepWorldContext = {
              balls: s.balls,
              blocks: s.blocks,
              pickups: s.pickups,
              particles: s.particles,
              beams: s.beams,
              shockwaves: s.shockwaves,
              callouts: s.callouts,
              firstLandingX: s.firstLandingX,
              turnHits: s.turnHits,
            };
            const turnEvents = stepRicochetPhysics(worldCtx, simDt);
            s.blocks = worldCtx.blocks;
            s.pickups = worldCtx.pickups;
            s.firstLandingX = worldCtx.firstLandingX;
            s.turnHits = worldCtx.turnHits;

            if (turnEvents.hits > 0 || turnEvents.shatters > 0) {
              s.score +=
                turnEvents.hits * RICOCHET_CONFIG.POINTS_PER_HIT +
                turnEvents.shatters * RICOCHET_CONFIG.POINTS_PER_SHATTER;
              setScore(s.score);
              ricochetAudio.hit(s.turnHits);
            }
            if (turnEvents.shatters > 0) ricochetAudio.shatter();
            if (turnEvents.lasersFired > 0) ricochetAudio.laser();
            if (turnEvents.bombsDetonated > 0) {
              ricochetAudio.bomb();
              s.shakeTimer = 0.22;
              s.shakeMag = 6;
            }
            if (turnEvents.ballsCollected > 0) {
              s.pendingExtraBalls += turnEvents.ballsCollected;
              ricochetAudio.orbPickup();
            }
            if (turnEvents.diamondsCollected > 0) {
              const room = Math.max(0, RICOCHET_CONFIG.MAX_RUN_DIAMONDS - s.runDiamonds);
              const gain = Math.min(room, turnEvents.diamondsCollected);
              if (gain > 0) {
                s.runDiamonds += gain;
                setRunDiamonds(s.runDiamonds);
                addWalletDiamonds(gain);
              }
              ricochetAudio.diamond();
              triggerHaptic('success');
            }

            // Finish turn once all queued orbs have spawned & landed
            const anyInAir = s.balls.some((b) => !b.returned);
            if (s.ballsToSpawn === 0 && !anyInAir) {
              completeTurnAndAdvanceWave();
            }
          }
        }

        const ctx = canvas.getContext('2d');
        if (ctx && renderCacheRef.current) {
          ctx.save();
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

          const aimPts =
            !s.isFiring && (s.aimValid || s.isAiming)
              ? computeAimPreview(
                  s.launchX,
                  RICOCHET_CONFIG.FLOOR_Y,
                  s.aimDirX,
                  s.aimDirY,
                  s.blocks,
                  s.laserSight ? RICOCHET_CONFIG.MAX_REFLECTION_BOUNCES : 1,
                  s.laserSight ? 760 : 340
                )
              : null;

          const shakeX = s.shakeTimer > 0 ? (Math.random() - 0.5) * s.shakeMag * 2 : 0;
          const shakeY = s.shakeTimer > 0 ? (Math.random() - 0.5) * s.shakeMag * 2 : 0;

          renderRicochetScene({
            ctx,
            cache: renderCacheRef.current,
            blocks: s.blocks,
            pickups: s.pickups,
            balls: s.balls,
            particles: s.particles,
            beams: s.beams,
            shockwaves: s.shockwaves,
            callouts: s.callouts,
            aimPoints: aimPts,
            laserSightActive: s.laserSight,
            launchX: s.launchX,
            landingMarkerX: s.firstLandingX,
            readyBallCount: s.ballCount,
            inDanger: s.inDanger,
            isFiring: s.isFiring,
            timeSec: s.timeSec,
            shakeX,
            shakeY,
          });

          ctx.restore();
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [completeTurnAndAdvanceWave]);

  const dailyShareText = buildDailyRicochetShareText({
    dateStr: dailyDate,
    wave,
    totalWaves: RICOCHET_CONFIG.DAILY_TOTAL_WAVES,
    score,
    maxBalls: readyBalls,
    won: wonDaily,
  });

  return (
    <section
      className={`nr-root ${fontClassName} w-full flex flex-col bg-[#060918] text-white select-none`}
    >
      <GameHeader
        title="Neon Ricochet"
        category="Arcade"
        icon={<Sparkles className="w-4 h-4 text-cyan-400" />}
      />

      {/* Full Remaining Viewport Play Stage (zero overflow, portrait 9:16 first centered on desktop) */}
      <main
        id="game-stage"
        className="relative w-full h-[calc(100dvh-3rem)] sm:h-[calc(100dvh-3.5rem)] overflow-hidden touch-none bg-gradient-to-b from-[#060918] via-[#0a1130] to-[#050816] flex flex-col items-center justify-center"
      >
        {/* Ambient Desktop Synthwave Glow */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="absolute -top-24 left-1/4 w-96 h-96 rounded-full bg-cyan-500/10 blur-3xl" />
          <div className="absolute -bottom-24 right-1/4 w-96 h-96 rounded-full bg-fuchsia-500/10 blur-3xl" />
        </div>

        <div className="relative z-10 w-full max-w-[460px] h-full flex flex-col justify-between py-2 sm:py-3 px-2.5 sm:px-3 gap-1.5 sm:gap-2">
          <ChallengerBanner gameSlug="neon-ricochet" currentScore={score} />

          {/* 1. Compact Glass HUD Bar */}
          <div className="nr-panel rounded-2xl px-2.5 py-2 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const s = simRef.current;
                  if (s.phase === 'playing') {
                    s.phase = 'paused';
                    setPhase('paused');
                  } else if (s.phase === 'paused') {
                    s.phase = 'playing';
                    setPhase('playing');
                  }
                }}
                  className="w-9 h-9 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-cyan-400/30 flex items-center justify-center text-cyan-300 transition active:scale-90 cursor-pointer"
                  aria-label="Pause"
                >
                  <Pause className="w-4 h-4 fill-current" />
                </button>

                <button
                  type="button"
                  onClick={handleToggleMute}
                  className="w-9 h-9 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 flex items-center justify-center text-slate-300 transition active:scale-90 cursor-pointer"
                  aria-label={isMuted ? 'Unmute sound' : 'Mute sound'}
                >
                  {isMuted ? (
                    <VolumeX className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-cyan-300" />
                  )}
                </button>

                {/* Endless vs Daily Mode Switcher */}
                <div className="flex items-center bg-slate-950/80 rounded-xl p-0.5 border border-slate-700/70">
                  <button
                    type="button"
                    onClick={() => mode !== 'endless' && startFreshRun('endless')}
                    className={`min-h-[34px] px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                      mode === 'endless'
                        ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/50'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <InfinityIcon className="w-3.5 h-3.5" />
                    <span>Endless</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => mode !== 'daily' && startFreshRun('daily')}
                    className={`min-h-[34px] px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-bold flex items-center gap-1 transition cursor-pointer ${
                      mode === 'daily'
                        ? 'bg-amber-500/25 text-amber-200 border border-amber-400/50'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Daily</span>
                  </button>
                </div>
            </div>

            {/* Center Wave & Score */}
            <div className="flex items-center gap-3 sm:gap-4">
              <div className="text-center">
                <div className="nr-font-body text-[9px] uppercase tracking-wider text-slate-400">
                  {mode === 'daily' ? `Wave / ${RICOCHET_CONFIG.DAILY_TOTAL_WAVES}` : 'Wave'}
                </div>
                <div className="nr-font-display text-lg sm:text-xl leading-none text-amber-300 tabular-nums">
                  {wave}
                </div>
              </div>

              <div className="text-right">
                <div className="nr-font-body text-[9px] uppercase tracking-wider text-slate-400 flex items-center justify-end gap-1">
                  <Trophy className="w-2.5 h-2.5 text-amber-400" />
                  <span>{bestScore.toLocaleString()}</span>
                </div>
                <div className="nr-font-display nr-score-glow text-xl sm:text-2xl leading-none tabular-nums">
                  {score.toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          {/* 2. Arena Playfield Canvas */}
          <div className="relative flex-1 min-h-0 flex items-center justify-center w-full">
            <div
              className={`relative h-full max-w-full aspect-[420/528] rounded-2xl overflow-hidden border transition-shadow ${
                inDanger
                  ? 'border-rose-500/80 nr-danger-frame'
                  : 'border-cyan-500/35 shadow-[0_0_32px_rgba(6,182,212,0.16)]'
              }`}
            >
              <canvas
                ref={canvasRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className="w-full h-full block touch-none cursor-crosshair"
              />

              {/* Subtle Top Danger Pill */}
              {inDanger && phase === 'playing' && (
                <div className="absolute top-2 left-1/2 -translate-x-1/2 pointer-events-none px-3 py-1 rounded-full bg-rose-600/90 border border-rose-300/60 text-[10px] font-black tracking-wider uppercase text-white shadow-lg animate-pulse">
                  Danger Row — Clear Bottom Blocks!
                </div>
              )}

              {/* First-Turn Non-Blocking Aim Guide Hint */}
              {showAimHint && !isFiring && phase === 'playing' && (
                <div className="absolute bottom-14 left-1/2 -translate-x-1/2 pointer-events-none w-max max-w-[90%] px-3.5 py-1.5 rounded-full bg-slate-950/85 border border-cyan-400/40 text-cyan-200 text-[11px] font-semibold shadow-lg backdrop-blur-sm text-center">
                  Drag &amp; release to aim, or A/D + Space to fire!
                </div>
              )}

              {/* Pause Modal */}
              {phase === 'paused' && (
                <div className="absolute inset-0 z-20 bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4">
                  <div className="nr-panel w-full max-w-[290px] rounded-3xl p-5 flex flex-col items-center gap-3 text-center">
                    <div className="nr-font-display text-2xl tracking-wide text-white">PAUSED</div>
                    <div className="text-xs text-slate-300">
                      Wave {wave} • Score {score.toLocaleString()} • {readyBalls} Orbs
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        simRef.current.phase = 'playing';
                        setPhase('playing');
                      }}
                      className="w-full h-11 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-black text-sm flex items-center justify-center gap-2 border border-cyan-300/40 cursor-pointer active:scale-95 transition"
                    >
                      <Play className="w-4 h-4 fill-white" />
                      <span>RESUME</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => startFreshRun(mode)}
                      className="w-full h-10 rounded-2xl bg-slate-900 hover:bg-slate-800 text-slate-200 font-bold text-xs flex items-center justify-center gap-2 border border-slate-700 cursor-pointer active:scale-95 transition"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>RESTART RUN</span>
                    </button>
                  </div>
                </div>
              )}

              {/* Game Over / Daily Victory Modal */}
              {phase === 'gameover' && (
                <div className="absolute inset-0 z-20 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-3 overflow-y-auto">
                  <div className="nr-panel w-full max-w-[330px] rounded-3xl p-4 sm:p-5 flex flex-col items-center gap-2.5 text-center my-auto">
                    <div className="text-[11px] font-black tracking-widest uppercase text-cyan-300">
                      {wonDaily ? '🏆 DAILY CHALLENGE CLEARED!' : mode === 'daily' ? 'DAILY RUN COMPLETE' : 'GAME OVER'}
                    </div>

                    <div className="flex items-center gap-2 justify-center">
                      <span className="nr-font-display nr-score-glow text-4xl leading-none tabular-nums">
                        {score.toLocaleString()}
                      </span>
                      {isNewBest && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase">
                          NEW BEST!
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 w-full text-center">
                      <div className="rounded-xl bg-slate-950/75 border border-slate-800 p-2">
                        <div className="text-[10px] text-slate-400">Wave</div>
                        <div className="font-black text-amber-300 text-sm">{wave}</div>
                      </div>
                      <div className="rounded-xl bg-slate-950/75 border border-slate-800 p-2">
                        <div className="text-[10px] text-slate-400">Orbs</div>
                        <div className="font-black text-emerald-300 text-sm">x{readyBalls}</div>
                      </div>
                      <div className="rounded-xl bg-slate-950/75 border border-slate-800 p-2">
                        <div className="text-[10px] text-slate-400">Earned</div>
                        <div className="font-black text-cyan-300 text-sm">+{runDiamonds} 💎</div>
                      </div>
                    </div>

                    {mode === 'daily' && (
                      <div className="w-full rounded-2xl bg-slate-950/80 border border-cyan-500/25 p-2.5 flex flex-col gap-1.5">
                        <textarea
                          ref={shareBoxRef}
                          readOnly
                          rows={3}
                          value={dailyShareText}
                          className="w-full bg-transparent text-[11px] text-slate-200 resize-none focus:outline-none text-center font-mono leading-snug"
                          aria-label="Daily share result"
                        />
                        <button
                          type="button"
                          onClick={handleCopyShare}
                          className="w-full h-8 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/40 text-amber-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          {copiedShare ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                          <span>{copiedShare ? 'Copied Daily Card!' : 'Copy Daily Card'}</span>
                        </button>
                      </div>
                    )}

                    <div className="flex flex-col gap-2 w-full pt-0.5">
                      <button
                        type="button"
                        onClick={() => startFreshRun(mode)}
                        className="w-full h-11 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-black text-sm flex items-center justify-center gap-2 border border-cyan-300/40 shadow-lg cursor-pointer active:scale-95 transition"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>PLAY AGAIN</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => startFreshRun(mode === 'endless' ? 'daily' : 'endless')}
                        className="w-full h-9 rounded-xl bg-slate-900 hover:bg-slate-800 text-cyan-200 font-bold text-xs border border-slate-700 cursor-pointer active:scale-95 transition"
                      >
                        {mode === 'endless' ? 'Try Seeded Daily Challenge' : 'Switch to Endless Mode'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 3. Tactical Bottom Action Dock */}
          <div className="nr-panel rounded-2xl px-2.5 py-2 flex items-center justify-between gap-2 shrink-0">
            {isFiring ? (
              <>
                <button
                  type="button"
                  onClick={handleCycleSpeed}
                  className="flex-1 h-10 rounded-xl bg-indigo-500/25 hover:bg-indigo-500/35 border border-indigo-400/50 text-indigo-100 font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 transition"
                >
                  <FastForward className="w-4 h-4 text-amber-300" />
                  <span>SPEED {speedMult}x</span>
                </button>

                <button
                  type="button"
                  onClick={handleRecallBalls}
                  disabled={!canRecall}
                  className={`flex-1 h-10 rounded-xl font-black text-xs flex items-center justify-center gap-1.5 border transition ${
                    canRecall
                      ? 'bg-cyan-500/25 hover:bg-cyan-500/35 border-cyan-400/60 text-cyan-100 cursor-pointer active:scale-95'
                      : 'bg-slate-900/60 border-slate-800 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <ArrowDownToLine className="w-4 h-4" />
                  <span>RECALL ORBS</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={handleBuyLaserSight}
                  disabled={laserSight || walletDiamonds < RICOCHET_CONFIG.LASER_SIGHT_COST}
                  className={`h-10 px-2.5 sm:px-3 rounded-xl font-bold text-[11px] flex items-center gap-1.5 border transition ${
                    laserSight
                      ? 'bg-amber-500/25 border-amber-400 text-amber-200'
                      : walletDiamonds >= RICOCHET_CONFIG.LASER_SIGHT_COST
                      ? 'bg-slate-900/90 hover:bg-slate-800 border-cyan-500/40 text-cyan-200 cursor-pointer active:scale-95'
                      : 'bg-slate-950/60 border-slate-800 text-slate-500 opacity-65 cursor-not-allowed'
                  }`}
                  title="Multi-bounce trajectory laser for this shot"
                >
                  <Crosshair className="w-3.5 h-3.5 text-amber-300" />
                  <span>{laserSight ? 'Sight On' : 'Aim Laser'}</span>
                  {!laserSight && (
                    <span className="text-[10px] text-cyan-300 flex items-center gap-0.5">
                      {RICOCHET_CONFIG.LASER_SIGHT_COST}
                      <Gem className="w-2.5 h-2.5" />
                    </span>
                  )}
                </button>

                <div className="flex flex-col items-center justify-center px-1 text-center min-w-0">
                  <div className="flex items-center gap-1 text-[11px] font-black text-emerald-300">
                    <Zap className="w-3.5 h-3.5 text-cyan-300" />
                    <span>x{readyBalls} Orbs</span>
                  </div>
                  <div className="text-[9px] text-slate-400 truncate">
                    {mode === 'daily'
                      ? `Daily Streak: ${dailyStreak}`
                      : `Best Wave: ${Math.max(wave, bestWave)}`}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleRowPurge}
                  disabled={purgeUsed || walletDiamonds < RICOCHET_CONFIG.ROW_PURGE_COST}
                  className={`h-10 px-2.5 sm:px-3 rounded-xl font-bold text-[11px] flex items-center gap-1.5 border transition ${
                    !purgeUsed && walletDiamonds >= RICOCHET_CONFIG.ROW_PURGE_COST
                      ? 'bg-rose-500/20 hover:bg-rose-500/30 border-rose-400/50 text-rose-200 cursor-pointer active:scale-95'
                      : 'bg-slate-950/60 border-slate-800 text-slate-500 opacity-65 cursor-not-allowed'
                  }`}
                  title="Vaporize the lowest row of blocks (once per run)"
                >
                  <Flame className="w-3.5 h-3.5 text-rose-400" />
                  <span>{purgeUsed ? 'Used' : 'Purge Row'}</span>
                  {!purgeUsed && (
                    <span className="text-[10px] text-cyan-300 flex items-center gap-0.5">
                      {RICOCHET_CONFIG.ROW_PURGE_COST}
                      <Gem className="w-2.5 h-2.5" />
                    </span>
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      </main>
    </section>
  );
}
