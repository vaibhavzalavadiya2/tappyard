import { SLIP_SHATTER_CONFIG } from './config';
import { SlipShatterAudio } from './audio';
import { SlipShatterCanvasFallback } from './rendererCanvas';
import type { GameRenderer, TouchIndicatorState } from './rendererTypes';
import { SlipShatterWebGLRenderer } from './rendererWebGL';
import { createPlatformBridge, type PlatformBridge } from './sdkBridge';
import { SlipShatterSimulation } from './simulation';
import type { GameSettings, HudSnapshot } from './types';

export interface SlipShatterRuntimeOptions {
  canvas: HTMLCanvasElement;
  overlayCanvas: HTMLCanvasElement;
  container: HTMLElement;
  onHudUpdate: (hud: HudSnapshot) => void;
  onSettingsUpdate?: (settings: GameSettings) => void;
  onBestScoreSynced?: (best: number) => void;
  onRunFinished?: () => void;
}

export class SlipShatterRuntime {
  private sim: SlipShatterSimulation;
  private renderer: GameRenderer;
  private audio = new SlipShatterAudio();
  private bridge: PlatformBridge;
  private settings: GameSettings;

  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private onHudUpdate: (hud: HudSnapshot) => void;
  private onSettingsUpdate?: (settings: GameSettings) => void;

  private ac = new AbortController();
  private resizeObserver: ResizeObserver | null = null;
  private rafId = 0;
  private lastNow = 0;
  private elapsedWall = 0;
  private hudEmitTimer = 0;
  private dpr = 1;
  private perfScale = 1.0;
  private perfSamples: number[] = [];

  // Unified input state (keyboard + mouse cursor steering + relative touch drag)
  private keys = new Set<string>();
  private inputMode: 'keys' | 'mouse' | 'touch' = 'keys';
  private mouseClientX = 0;
  private mouseClientY = 0;
  private activePointerId: number | null = null;
  private lastTouchClientX = 0;
  private lastTouchClientY = 0;
  private touchTargetX = 0;
  private touchTargetY = 0;
  private touchHint: TouchIndicatorState = {
    visible: false,
    worldTargetX: 0,
    worldTargetY: 0,
    anchorX: 0,
    anchorY: 0,
  };

  constructor(opts: SlipShatterRuntimeOptions) {
    this.container = opts.container;
    this.canvas = opts.canvas;
    this.onHudUpdate = opts.onHudUpdate;
    this.onSettingsUpdate = opts.onSettingsUpdate;

    this.bridge = createPlatformBridge({
      onBestScore: opts.onBestScoreSynced,
      onRunFinished: opts.onRunFinished,
    });

    this.settings = this.bridge.loadSettings();
    this.audio.setEnabled(this.settings.sound);
    this.onSettingsUpdate?.({ ...this.settings });

    // Respect OS reduced-motion preference automatically if no explicit choice saved yet
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced && !this.settings.reducedMotion) {
      this.settings.reducedMotion = true;
    }

    const rect = this.container.getBoundingClientRect();
    const initialPortrait = rect.height > rect.width * 1.05;
    this.sim = new SlipShatterSimulation(
      initialPortrait ? SLIP_SHATTER_CONFIG.portraitBounds : SLIP_SHATTER_CONFIG.desktopBounds
    );
    this.sim.bestScore = this.bridge.loadBest();
    this.sim.lifetimeSnaps = this.bridge.loadStats().totalSnaps;
    this.sim.reducedMotion = this.settings.reducedMotion;

    try {
      this.renderer = new SlipShatterWebGLRenderer(opts.canvas, opts.overlayCanvas);
    } catch {
      this.renderer = new SlipShatterCanvasFallback(opts.canvas, opts.overlayCanvas);
    }

    this.handleResize();
    this.bindEvents();
    this.emitHud(true);
    this.bridge.signalLoadingFinished();

    this.lastNow = performance.now();
    this.loop(this.lastNow);
  }

  private bindEvents(): void {
    const signal = this.ac.signal;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.sim.mode === 'playing') {
          this.pause();
          e.preventDefault();
        } else if (this.sim.mode === 'paused') {
          this.resume();
          e.preventDefault();
        }
        return;
      }

      if ((e.code === 'Enter' || e.code === 'Space') && this.sim.mode === 'gameover') {
        e.preventDefault();
        this.startNewRun();
        return;
      }

      if (
        e.code === 'KeyW' ||
        e.code === 'KeyA' ||
        e.code === 'KeyS' ||
        e.code === 'KeyD' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        this.keys.add(e.code);
        this.inputMode = 'keys';
        this.audio.unlock();
        if (this.sim.mode === 'playing') e.preventDefault();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };

    const handlePointerDown = (e: PointerEvent) => {
      if (this.sim.mode !== 'playing') return;
      this.audio.unlock();
      if (e.pointerType === 'mouse') {
        this.inputMode = 'mouse';
        this.mouseClientX = e.clientX;
        this.mouseClientY = e.clientY;
        return;
      }
      // Mobile / tablet touch or pen: zero-lag 1:1 relative trackpad target anchored at orb's live position
      this.activePointerId = e.pointerId;
      this.inputMode = 'touch';
      this.lastTouchClientX = e.clientX;
      this.lastTouchClientY = e.clientY;
      this.touchTargetX = this.sim.playerX;
      this.touchTargetY = this.sim.playerY;
      const rect = this.canvas.getBoundingClientRect();
      this.touchHint.anchorX = e.clientX - rect.left;
      this.touchHint.anchorY = e.clientY - rect.top;
      this.touchHint.worldTargetX = this.touchTargetX;
      this.touchHint.worldTargetY = this.touchTargetY;
      this.touchHint.visible = this.settings.joystickHint;
      try {
        this.canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore
      }
    };

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') {
        if (Math.hypot(e.clientX - this.mouseClientX, e.clientY - this.mouseClientY) > 2) {
          this.mouseClientX = e.clientX;
          this.mouseClientY = e.clientY;
          if (this.keys.size === 0) this.inputMode = 'mouse';
        }
        return;
      }
      if (e.pointerId !== this.activePointerId || this.sim.mode !== 'playing') return;
      const rect = this.canvas.getBoundingClientRect();
      const dPxX = e.clientX - this.lastTouchClientX;
      const dPxY = e.clientY - this.lastTouchClientY;
      const nx = e.clientX - rect.left;
      const ny = e.clientY - rect.top;
      const ox = this.lastTouchClientX - rect.left;
      const oy = this.lastTouchClientY - rect.top;
      this.lastTouchClientX = e.clientX;
      this.lastTouchClientY = e.clientY;
      this.touchHint.anchorX = nx;
      this.touchHint.anchorY = ny;

      const stepPx = Math.hypot(dPxX, dPxY);
      if (stepPx < 0.2) return;

      const w0 = this.renderer.screenToWorld(ox, oy);
      const w1 = this.renderer.screenToWorld(nx, ny);
      const dwx = w1.x - w0.x;
      const dwy = w1.y - w0.y;

      // Dynamic precision + flick curve: crisp fine aim at low speed, full-arena sweeps on quick flicks
      const gain = stepPx < 3 ? 2.1 : Math.min(3.15, 2.1 + (stepPx - 3) * 0.14);
      const limX = Math.max(1, this.sim.bounds.halfW - SLIP_SHATTER_CONFIG.playerVisRadius);
      const limY = Math.max(1, this.sim.bounds.halfH - SLIP_SHATTER_CONFIG.playerVisRadius);
      this.touchTargetX = Math.max(-limX, Math.min(limX, this.touchTargetX + dwx * gain));
      this.touchTargetY = Math.max(-limY, Math.min(limY, this.touchTargetY + dwy * gain));
      this.touchHint.worldTargetX = this.touchTargetX;
      this.touchHint.worldTargetY = this.touchTargetY;
    };

    const clearTouch = (e: PointerEvent) => {
      if (e.pointerId === this.activePointerId) {
        this.activePointerId = null;
        this.inputMode = 'keys';
        this.touchHint.visible = false;
      }
    };

    const preventCanvasTouchScroll = (e: TouchEvent) => {
      if (this.sim.mode === 'playing' && e.cancelable) {
        e.preventDefault();
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        this.keys.clear();
        this.activePointerId = null;
        this.touchHint.visible = false;
        if (this.sim.mode === 'playing') this.pause();
        this.audio.suspend();
      }
    };

    const handleBlur = () => {
      this.keys.clear();
      this.activePointerId = null;
      this.touchHint.visible = false;
      if (this.sim.mode === 'playing') this.pause();
      this.audio.suspend();
    };

    window.addEventListener('keydown', handleKeyDown, { signal });
    window.addEventListener('keyup', handleKeyUp, { signal });
    window.addEventListener('blur', handleBlur, { signal });
    window.addEventListener('pointermove', handlePointerMove, { signal });
    window.addEventListener('pointerup', clearTouch, { signal });
    window.addEventListener('pointercancel', clearTouch, { signal });
    document.addEventListener('visibilitychange', handleVisibility, { signal });

    this.canvas.addEventListener('pointerdown', handlePointerDown, { signal });
    this.canvas.addEventListener('touchmove', preventCanvasTouchScroll, { signal, passive: false });
    this.canvas.addEventListener('webglcontextlost', (e) => e.preventDefault(), { signal });

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    } else {
      window.addEventListener('resize', () => this.handleResize(), { signal });
    }
  }

  private handleResize(): void {
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(240, rect.width);
    const h = Math.max(240, rect.height);
    const portrait = h > w * 1.05;
    this.sim.setBounds(
      portrait ? SLIP_SHATTER_CONFIG.portraitBounds : SLIP_SHATTER_CONFIG.desktopBounds
    );
    const baseDpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
    this.dpr = Math.max(1, baseDpr * this.perfScale);
    this.renderer.resize(w, h, this.dpr);
  }

  private sampleControls(): { moveX: number; moveY: number } {
    let kx = 0;
    let ky = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ky -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ky += 1;
    if (kx !== 0 || ky !== 0) {
      const m = Math.hypot(kx, ky);
      return { moveX: kx / m, moveY: ky / m };
    }

    if (this.inputMode === 'touch' && this.activePointerId !== null) {
      const dx = this.touchTargetX - this.sim.playerX;
      const dy = this.touchTargetY - this.sim.playerY;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.08) return { moveX: 0, moveY: 0 };
      const scale = Math.min(1, dist / 0.72);
      return { moveX: (dx / dist) * scale, moveY: (dy / dist) * scale };
    }

    if (this.inputMode === 'mouse') {
      const rect = this.canvas.getBoundingClientRect();
      const cx = this.mouseClientX - rect.left;
      const cy = this.mouseClientY - rect.top;
      if (cx >= 0 && cx <= rect.width && cy >= 0 && cy <= rect.height) {
        const target = this.renderer.screenToWorld(cx, cy);
        const dx = target.x - this.sim.playerX;
        const dy = target.y - this.sim.playerY;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.16) return { moveX: 0, moveY: 0 };
        const scale = Math.min(1, dist / 1.35);
        return { moveX: (dx / dist) * scale, moveY: (dy / dist) * scale };
      }
    }

    return { moveX: 0, moveY: 0 };
  }

  private loop = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0, (now - this.lastNow) / 1000));
    this.lastNow = now;
    this.elapsedWall += dt;

    // Adaptive pixel ratio downscale if sustained frame times dip below ~52 FPS
    if (dt > 0.001 && this.sim.mode === 'playing') {
      this.perfSamples.push(dt);
      if (this.perfSamples.length >= 90) {
        const avg = this.perfSamples.reduce((a, b) => a + b, 0) / this.perfSamples.length;
        this.perfSamples.length = 0;
        if (avg > 0.02 && this.perfScale > 0.8) {
          this.perfScale = 0.8;
          this.handleResize();
        }
      }
    }

    const input = this.sampleControls();
    const prevMode = this.sim.mode;
    const events = this.sim.advance(dt, input);

    for (const ev of events) {
      if (ev.type === 'snap_normal') this.audio.playSnap('normal', ev.combo);
      else if (ev.type === 'snap_close') this.audio.playSnap('close', ev.combo);
      else if (ev.type === 'snap_perfect') this.audio.playSnap('perfect', ev.combo);
      else if (ev.type === 'snap_double') this.audio.playSnap('perfect', ev.combo, true);
      else if (ev.type === 'chain_hit') this.audio.playChain(ev.chainDepth ?? 2);
      else if (ev.type === 'player_hit') this.audio.playImpact();
    }

    if (prevMode === 'playing' && this.sim.mode === 'gameover') {
      this.sim.bestScore = this.bridge.saveBest(this.sim.score);
      this.bridge.saveStats({
        peakCombo: this.sim.peakCombo,
        maxChain: this.sim.maxChain,
        totalSnaps: this.sim.totalSnaps,
      });
      this.bridge.signalGameplayStop();
      this.emitHud(true);
    } else {
      this.hudEmitTimer += dt;
      if (events.length > 0 || this.hudEmitTimer >= 0.066) {
        this.emitHud(false);
      }
    }

    if (this.settings.shake === 'off') {
      this.sim.shakeMag = 0;
    } else if (this.settings.shake === 'reduced') {
      this.sim.shakeMag *= 0.45;
    }

    if (this.settings.joystickHint && this.activePointerId !== null) {
      this.touchHint.visible = true;
      this.touchHint.worldTargetX = this.touchTargetX;
      this.touchHint.worldTargetY = this.touchTargetY;
    } else {
      this.touchHint.visible = false;
    }

    this.renderer.render(this.sim, this.elapsedWall, this.touchHint);
    this.rafId = requestAnimationFrame(this.loop);
  };

  private emitHud(force: boolean): void {
    if (force) this.hudEmitTimer = 0;
    else this.hudEmitTimer = 0;
    this.onHudUpdate(this.sim.snapshot());
  }

  startNewRun(): void {
    this.audio.unlock();
    this.keys.clear();
    this.activePointerId = null;
    this.touchHint.visible = false;
    // Prevent leftover click-on-button mouse position from pulling the orb on frame 1 of Play Again
    if (this.inputMode === 'mouse') this.inputMode = 'keys';
    this.perfSamples.length = 0;
    this.lastNow = performance.now();
    this.sim.startNewRun();
    this.bridge.signalGameplayStart();
    this.emitHud(true);
  }

  pause(): void {
    if (this.sim.mode === 'playing') {
      this.sim.mode = 'paused';
      this.bridge.signalGameplayStop();
      this.emitHud(true);
    }
  }

  resume(): void {
    if (this.sim.mode === 'paused') {
      this.audio.unlock();
      this.sim.mode = 'playing';
      this.bridge.signalGameplayStart();
      this.emitHud(true);
    }
  }

  updateSettings(patch: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...patch };
    this.audio.setEnabled(this.settings.sound);
    this.sim.reducedMotion = this.settings.reducedMotion;
    this.bridge.saveSettings(this.settings);
    this.onSettingsUpdate?.({ ...this.settings });
  }

  getSettings(): GameSettings {
    return { ...this.settings };
  }

  getDebugState() {
    return {
      mode: this.sim.mode,
      score: this.sim.score,
      combo: this.sim.combo,
      playerX: this.sim.playerX,
      playerY: this.sim.playerY,
      isWebGL: this.renderer.isWebGL,
      hazards: this.sim.hazards.length,
    };
  }

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.ac.abort();
    this.resizeObserver?.disconnect();
    this.renderer.dispose();
    this.audio.dispose();
  }
}
