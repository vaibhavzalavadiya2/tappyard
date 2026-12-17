'use client';

import { useCallback, useEffect, useRef } from 'react';
import { popAudio } from '@/lib/pop-cascade/audio';
import { BH, BW, PC_PALETTE } from '@/lib/pop-cascade/constants';
import { fmt } from '@/lib/pop-cascade/format';
import { canPop, drop, lv, mulberry, newRun, pick, pop, step } from '@/lib/pop-cascade/sim';
import type { RunPhase, RunState, SimEvent } from '@/lib/pop-cascade/types';
import {
  type CanvasFontSet,
  createInitialUiState,
  DEFAULT_CANVAS_FONTS,
  pegColor,
  renderPopCascade,
  resolveCanvasFonts,
  type UiRenderState,
} from './renderer';

export type ActiveOverlay = 'menu' | 'draft' | 'end' | 'pause' | null;

export interface LayoutTransform {
  sc: number;
  ox: number;
  oy: number;
  dpr: number;
}

interface UseGameLoopParams {
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  activeOverlay: ActiveOverlay;
  reducedMotion: boolean;
  onPhaseOverlay: (nextOverlay: ActiveOverlay, run: RunState) => void;
  onRunEnded: (run: RunState) => void;
  onPhaseChange?: (phase: RunPhase) => void;
}

function safeVibrate(pattern: number | number[], reducedMotion: boolean): void {
  if (reducedMotion || typeof navigator === 'undefined' || !navigator.vibrate) return;
  const ua = (navigator as Navigator & { userActivation?: { hasBeenActive: boolean } }).userActivation;
  if (ua && !ua.hasBeenActive) return;
  try {
    navigator.vibrate(pattern);
  } catch {}
}

export function useGameLoop({
  canvasRef,
  activeOverlay,
  reducedMotion,
  onPhaseOverlay,
  onRunEnded,
  onPhaseChange,
}: UseGameLoopParams) {
  const runRef = useRef<RunState>(newRun(202612));
  const demoRunRef = useRef<RunState>(newRun(1337));
  const uiRef = useRef<UiRenderState>(createInitialUiState(reducedMotion));
  const demoUiRef = useRef<UiRenderState>({ ...createInitialUiState(true), isDemo: true });
  const fontsRef = useRef<CanvasFontSet>(DEFAULT_CANVAS_FONTS);

  const transformRef = useRef<LayoutTransform>({ sc: 1, ox: 0, oy: 0, dpr: 1 });
  const keysRef = useRef<Set<string>>(new Set());
  const overlayRef = useRef<ActiveOverlay>(activeOverlay);

  const hitStopRef = useRef<number>(0);
  const tallyTickFlagsRef = useRef<[boolean, boolean, boolean]>([false, false, false]);
  const prevStateRef = useRef<RunPhase>('aim');
  const transitionDelayRef = useRef<number>(0);
  const pendingTransitionRef = useRef<'draft' | 'end' | null>(null);
  const demoPopDoneRef = useRef<boolean>(false);
  const demoSeedRef = useRef<number>(2000);
  const onPhaseOverlayRef = useRef(onPhaseOverlay);
  const onRunEndedRef = useRef(onRunEnded);
  const onPhaseChangeRef = useRef(onPhaseChange);

  useEffect(() => {
    onPhaseOverlayRef.current = onPhaseOverlay;
    onRunEndedRef.current = onRunEnded;
    onPhaseChangeRef.current = onPhaseChange;
  }, [onPhaseChange, onPhaseOverlay, onRunEnded]);

  useEffect(() => {
    const applyFonts = () => {
      fontsRef.current = resolveCanvasFonts(canvasRef.current);
    };
    applyFonts();
    document.fonts?.ready.then(applyFonts).catch(() => {});
  }, [canvasRef]);

  useEffect(() => {
    overlayRef.current = activeOverlay;
  }, [activeOverlay]);

  useEffect(() => {
    uiRef.current.reducedMotion = reducedMotion;
  }, [reducedMotion]);

  const spawnParticles = useCallback(
    (ui: UiRenderState, x: number, y: number, count: number, color: string, speed = 150) => {
      for (let i = 0; i < count; i++) {
        if (ui.particles.length >= 420) break;
        const ang = Math.random() * Math.PI * 2;
        const sp = 35 + Math.random() * speed;
        ui.particles.push({
          x,
          y,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp - 25,
          life: 0.4 + Math.random() * 0.4,
          maxLife: 0.8,
          r: 2 + Math.random() * 2.5,
          color,
        });
      }
    },
    [],
  );

  const spawnConfetti = useCallback((ui: UiRenderState, count: number) => {
    const colors = [PC_PALETTE.pink, PC_PALETTE.cyan, PC_PALETTE.yellow, PC_PALETTE.lime];
    for (let i = 0; i < count; i++) {
      if (ui.particles.length >= 420) break;
      ui.particles.push({
        x: 24 + Math.random() * (BW - 48),
        y: 110 + Math.random() * 140,
        vx: (Math.random() - 0.5) * 180,
        vy: -120 - Math.random() * 140,
        life: 0.9 + Math.random() * 0.7,
        maxLife: 1.6,
        r: 2.5 + Math.random() * 2.5,
        color: colors[i % colors.length],
      });
    }
  }, []);

  const drainEvents = useCallback(
    (run: RunState, ui: UiRenderState, isDemo: boolean) => {
      while (run.ev.length > 0) {
        const ev = run.ev.shift() as SimEvent;
        switch (ev.k) {
          case 'round': {
            ui.displayTotal = 0;
            ui.chainDisplay = 0;
            ui.chainFade = 0;
            if (!isDemo) {
              ui.banner = {
                title: `ROUND ${ev.round}/${8}`,
                sub: `Quota ${fmt(ev.quota)}`,
                color: PC_PALETTE.cyan,
                life: 1.6,
                maxLife: 1.6,
              };
            }
            break;
          }
          case 'drop': {
            ui.chainDisplay = 0;
            ui.chainFade = 0;
            break;
          }
          case 'hit': {
            if (!isDemo) popAudio.playHit(ev.hits);
            spawnParticles(ui, ev.x, ev.y, ev.first ? 4 : 2, pegColor(ev.type), 110);
            if (ev.first && !isDemo) {
              if (ev.type === 'orange') {
                const pts = 10 + 15 * lv(run, 'orange');
                ui.texts.push({
                  text: `+${pts}`,
                  x: ev.x,
                  y: ev.y - 10,
                  vy: -42,
                  life: 0.7,
                  maxLife: 0.7,
                  color: PC_PALETTE.orange,
                  size: 14,
                });
              } else if (ev.type === 'purple') {
                const mAdd = 1 + lv(run, 'purple');
                ui.multPulse = 1;
                ui.texts.push({
                  text: `×+${mAdd}`,
                  x: ev.x,
                  y: ev.y - 10,
                  vy: -45,
                  life: 0.75,
                  maxLife: 0.75,
                  color: PC_PALETTE.purple,
                  size: 15,
                });
              }
            }
            break;
          }
          case 'bumper': {
            if (!isDemo) popAudio.playBumper();
            spawnParticles(ui, ev.x, ev.y, 10, PC_PALETTE.pink, 170);
            ui.shake = Math.max(ui.shake, 0.18);
            break;
          }
          case 'free': {
            if (!isDemo) popAudio.playFreeBall();
            spawnParticles(ui, ev.x, ev.y, 12, PC_PALETTE.lime, 140);
            ui.texts.push({
              text: '+1 BALL',
              x: ev.x,
              y: ev.y - 14,
              vy: -48,
              life: 0.9,
              maxLife: 0.9,
              color: PC_PALETTE.lime,
              size: 15,
            });
            break;
          }
          case 'split': {
            spawnParticles(ui, ev.x, ev.y, 12, PC_PALETTE.blue, 140);
            ui.texts.push({
              text: 'TWIN!',
              x: ev.x,
              y: ev.y - 14,
              vy: -44,
              life: 0.85,
              maxLife: 0.85,
              color: PC_PALETTE.blue,
              size: 15,
            });
            break;
          }
          case 'pop': {
            if (!isDemo) {
              hitStopRef.current = 0.07;
              popAudio.playPop();
              safeVibrate([30, 20, 50], ui.reducedMotion);
            }
            ui.shake = 0.55;
            ui.flash = 0.95;
            ui.flashColor = PC_PALETTE.cyan;
            ui.rings.push({
              x: ev.x,
              y: ev.y,
              r0: 10,
              r1: ev.R,
              life: 0.34,
              maxLife: 0.34,
              color: PC_PALETTE.cyan,
              lineWidth: 3.5,
            });
            spawnParticles(ui, ev.x, ev.y, 26, PC_PALETTE.cyan, 210);
            ui.texts.push({
              text: 'POP!',
              x: ev.x,
              y: ev.y - 20,
              vy: -56,
              life: 0.75,
              maxLife: 0.75,
              color: PC_PALETTE.cyan,
              size: 24,
            });
            break;
          }
          case 'boom': {
            if (!isDemo) popAudio.playBoom(ev.n);
            ui.chainDisplay = ev.n;
            ui.chainFade = 1.2;
            ui.multPulse = Math.max(ui.multPulse, 0.7);
            ui.shake = Math.min(0.65, Math.max(ui.shake, 0.1 + ev.n * 0.012));
            ui.rings.push({
              x: ev.x,
              y: ev.y,
              r0: 4,
              r1: 34,
              life: 0.3,
              maxLife: 0.3,
              color: '#ffffff',
              lineWidth: 2.2,
            });
            spawnParticles(ui, ev.x, ev.y, 7, pegColor(ev.type), 150);
            break;
          }
          case 'land': {
            if (!isDemo) popAudio.playLand(ev.idx);
            const isJack = ev.idx === 3;
            spawnParticles(
              ui,
              ev.x,
              BH - 26,
              isJack ? 40 : 12,
              isJack ? PC_PALETTE.yellow : PC_PALETTE.pink,
              isJack ? 220 : 130,
            );
            if (isJack) {
              ui.shake = Math.max(ui.shake, 0.5);
              if (!isDemo) safeVibrate([20, 20, 60], ui.reducedMotion);
            }
            ui.texts.push({
              text: `×${ev.m}`,
              x: ev.x,
              y: BH - 46,
              vy: -44,
              life: 0.9,
              maxLife: 0.9,
              color: isJack ? PC_PALETTE.yellow : PC_PALETTE.ink,
              size: isJack ? 22 : 16,
            });
            break;
          }
          case 'tally': {
            ui.tallyChordFired = false;
            if (!isDemo) {
              tallyTickFlagsRef.current = [true, false, false];
              popAudio.playTallyTick(0);
            }
            break;
          }
          case 'clear': {
            if (!isDemo) {
              popAudio.playClear();
              ui.banner = {
                title: 'QUOTA CLEARED!',
                sub: ev.left > 0 ? `+${ev.left} gold from spare balls` : undefined,
                color: PC_PALETTE.lime,
                life: 1.35,
                maxLife: 1.35,
              };
            }
            spawnConfetti(ui, 70);
            break;
          }
          case 'dead': {
            if (!isDemo) popAudio.playDead();
            break;
          }
          case 'won': {
            if (!isDemo) popAudio.playClear();
            spawnConfetti(ui, 70);
            break;
          }
        }
      }
    },
    [spawnConfetti, spawnParticles],
  );

  const updateFx = useCallback((ui: UiRenderState, targetTotal: number, dt: number) => {
    ui.displayTotal += (targetTotal - ui.displayTotal) * Math.min(1, dt * 8.5);
    if (ui.multPulse > 0) ui.multPulse = Math.max(0, ui.multPulse - dt * 4.5);
    if (ui.chainFade > 0) ui.chainFade = Math.max(0, ui.chainFade - dt);
    if (ui.shake > 0) ui.shake = Math.max(0, ui.shake - dt * 1.8);
    if (ui.flash > 0) ui.flash = Math.max(0, ui.flash - dt * 3.2);
    if (ui.banner) {
      ui.banner.life -= dt;
      if (ui.banner.life <= 0) ui.banner = null;
    }

    for (let i = ui.particles.length - 1; i >= 0; i--) {
      const pt = ui.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        ui.particles.splice(i, 1);
        continue;
      }
      pt.vy += 260 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    for (let i = ui.rings.length - 1; i >= 0; i--) {
      const r = ui.rings[i];
      r.life -= dt;
      if (r.life <= 0) ui.rings.splice(i, 1);
    }
    for (let i = ui.texts.length - 1; i >= 0; i--) {
      const t = ui.texts[i];
      t.life -= dt;
      if (t.life <= 0) {
        ui.texts.splice(i, 1);
        continue;
      }
      t.y += t.vy * dt;
    }
  }, []);

  const startNewRun = useCallback(() => {
    const seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0 || 202612;
    runRef.current = newRun(seed);
    uiRef.current = createInitialUiState(uiRef.current.reducedMotion);
    prevStateRef.current = 'aim';
    pendingTransitionRef.current = null;
    transitionDelayRef.current = 0;
    hitStopRef.current = 0;
    onPhaseChangeRef.current?.('aim');
    drainEvents(runRef.current, uiRef.current, false);
  }, [drainEvents]);

  // ResizeObserver with scale = min(W/360, H/640), vertical offset split 30% top / 70% bottom
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const pw = Math.max(1, Math.round(rect.width * dpr));
      const ph = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
      const sc = Math.min(rect.width / BW, rect.height / BH);
      const ox = (rect.width - BW * sc) * 0.5;
      const oy = (rect.height - BH * sc) * 0.3;
      transformRef.current = { sc, ox, oy, dpr };
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    window.addEventListener('resize', resize);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [canvasRef]);

  // Single 60fps requestAnimationFrame loop
  useEffect(() => {
    let raf = 0;
    let lastTs = 0;

    const frame = (ts: number) => {
      raf = window.requestAnimationFrame(frame);
      const rawDt = lastTs ? Math.min(0.033, (ts - lastTs) / 1000) : 1 / 60;
      lastTs = ts;

      const overlay = overlayRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (!ctx) return;

      const { sc, ox, oy, dpr } = transformRef.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = PC_PALETTE.bgBot;
      ctx.fillRect(0, 0, canvas!.width / dpr, canvas!.height / dpr);
      ctx.setTransform(sc * dpr, 0, 0, sc * dpr, ox * dpr, oy * dpr);

      if (overlay === 'menu') {
        // Live self-playing muted demo board behind menu overlay
        const demo = demoRunRef.current;
        const dUi = demoUiRef.current;
        if (demo.state === 'aim') {
          const r = mulberry((demo.t * 1000) | 0)();
          drop(demo, 48 + r * 264);
          demoPopDoneRef.current = false;
        } else if (demo.state === 'fly') {
          const b = demo.bl.find((ball) => ball.alive);
          if (
            !demoPopDoneRef.current &&
            b &&
            b.y > 280 &&
            b.vy > 0 &&
            (demo.drop?.lit ?? 0) >= 7 &&
            canPop(demo)
          ) {
            pop(demo);
            demoPopDoneRef.current = true;
          }
        } else if (demo.state === 'clear' && demo.offer.length > 0) {
          pick(demo, demo.offer[0]);
        } else if (demo.state === 'dead' || demo.state === 'won') {
          demoSeedRef.current += 97;
          demoRunRef.current = newRun(demoSeedRef.current);
          demoUiRef.current = { ...createInitialUiState(true), isDemo: true };
        }
        step(demo, rawDt);
        drainEvents(demo, dUi, true);
        const demoTarget =
          demo.state === 'tally' && demo.tally && demo.tallyT >= 1.07
            ? demo.total + demo.tally.score
            : demo.total;
        updateFx(dUi, demoTarget, rawDt);
        renderPopCascade(ctx, demo, dUi, demo.t, fontsRef.current);
        return;
      }

      const run = runRef.current;
      const ui = uiRef.current;

      if (overlay !== 'pause') {
        // Keyboard aim movement (240 px/s)
        if (run.state === 'aim' && overlay === null) {
          const keys = keysRef.current;
          let moveDir = 0;
          if (keys.has('ArrowLeft') || keys.has('KeyA')) moveDir -= 1;
          if (keys.has('ArrowRight') || keys.has('KeyD')) moveDir += 1;
          if (moveDir !== 0) {
            run.aimX = Math.max(24, Math.min(336, run.aimX + moveDir * 240 * rawDt));
          }
        }

        if (hitStopRef.current > 0) {
          hitStopRef.current = Math.max(0, hitStopRef.current - rawDt);
        } else {
          step(run, rawDt);
        }

        drainEvents(run, ui, false);

        // Tally timing beats (0.35s, 0.70s, 1.07s big chord)
        if (run.state === 'tally' && run.tally) {
          const t = run.tallyT;
          if (t >= 0.35 && !tallyTickFlagsRef.current[1]) {
            tallyTickFlagsRef.current[1] = true;
            popAudio.playTallyTick(1);
          }
          if (t >= 0.7 && !tallyTickFlagsRef.current[2]) {
            tallyTickFlagsRef.current[2] = true;
            popAudio.playTallyTick(2);
          }
          if (t >= 1.07 && !ui.tallyChordFired) {
            ui.tallyChordFired = true;
            popAudio.playTallyTotal();
            ui.flash = 0.8;
            ui.flashColor = PC_PALETTE.yellow;
            const ratio = run.quota > 0 ? Math.min(1, run.tally.score / run.quota) : 0.3;
            ui.shake = Math.max(ui.shake, 0.16 + ratio * 0.42);
            spawnConfetti(ui, Math.max(16, Math.round(ratio * 42)));
            safeVibrate(25, ui.reducedMotion);
          }
        }

        // State transitions to overlays with celebratory / beat delay (only when actively playing)
        if (overlay === null) {
          const prevPhase = prevStateRef.current;
          if (run.state !== prevPhase) {
            prevStateRef.current = run.state;
            onPhaseChangeRef.current?.(run.state);
            if (run.state === 'clear') {
              pendingTransitionRef.current = 'draft';
              transitionDelayRef.current = 1.3;
            } else if (run.state === 'dead') {
              onRunEndedRef.current(run);
              pendingTransitionRef.current = 'end';
              transitionDelayRef.current = 1.0;
            } else if (run.state === 'won') {
              onRunEndedRef.current(run);
              pendingTransitionRef.current = 'end';
              transitionDelayRef.current = 1.1;
            }
          }

          if (pendingTransitionRef.current) {
            transitionDelayRef.current = Math.max(0, transitionDelayRef.current - rawDt);
            if (transitionDelayRef.current === 0) {
              const target = pendingTransitionRef.current;
              pendingTransitionRef.current = null;
              onPhaseOverlayRef.current(target, run);
            }
          }
        } else if (run.state !== prevStateRef.current) {
          prevStateRef.current = run.state;
          onPhaseChangeRef.current?.(run.state);
        }

        const targetTotal =
          run.state === 'tally' && run.tally && run.tallyT >= 1.07
            ? run.total + run.tally.score
            : run.total;
        updateFx(ui, targetTotal, rawDt);
      }

      renderPopCascade(ctx, run, ui, run.t, fontsRef.current);
    };

    raf = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(raf);
  }, [canvasRef, drainEvents, spawnConfetti, updateFx]);

  return {
    runRef,
    uiRef,
    transformRef,
    keysRef,
    startNewRun,
    drainEvents,
    spawnConfetti,
  };
}
