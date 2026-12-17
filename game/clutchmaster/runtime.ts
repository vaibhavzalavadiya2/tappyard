import { approach, clamp, MAX_FRAME_DT } from './config';
import { ClutchMasterAudio } from './audio';
import { ClutchMasterRenderer } from './renderer';
import { createPlatformAdapter, type PlatformAdapter } from './sdkBridge';
import { ClutchMasterSimulation } from './simulation';
import type {
  CameraMode,
  GameSettings,
  Gear,
  HudSnapshot,
  PersistentProgress,
} from './types';

export interface ClutchMasterRuntimeOptions {
  canvas: HTMLCanvasElement;
  onHudUpdate: (hud: HudSnapshot) => void;
  onSettingsUpdate: (settings: GameSettings) => void;
  onProgressUpdate: (progress: PersistentProgress) => void;
  onRunRecorded?: (bestScore: number) => void;
}

export class ClutchMasterRuntime {
  public readonly sim: ClutchMasterSimulation;
  public readonly audio: ClutchMasterAudio;
  public readonly renderer: ClutchMasterRenderer;
  public readonly platform: PlatformAdapter;

  private readonly onHudUpdate: (hud: HudSnapshot) => void;
  private readonly onSettingsUpdate: (settings: GameSettings) => void;
  private readonly onProgressUpdate: (progress: PersistentProgress) => void;

  private rafId: number | null = null;
  private lastTs = 0;
  private hudThrottle = 0;
  private menuRenderAccum = 0;
  private staticFrameRendered = false;
  private lastRenderScreen = '';
  private resizeObserver: ResizeObserver | null = null;
  private disposed = false;

  // Digital key hold states
  private keys = new Set<string>();
  private keyThrottle = 0;
  private keyBrake = 0;
  private keyClutch = 0;
  private keySteer = 0;

  // Analog slider / touch pedals (independent channels so multi-touch never collides)
  private analogThrottle = 0;
  private analogBrake = 0;
  private analogClutch: number | null = null;
  private analogSteer = 0;
  private manualClutchDragging = false;
  private assistedShiftTimer = 0;
  private assistedPendingGear: Gear | null = null;
  private shiftThrottleCutTimer = 0;

  constructor(opts: ClutchMasterRuntimeOptions) {
    this.onHudUpdate = opts.onHudUpdate;
    this.onSettingsUpdate = opts.onSettingsUpdate;
    this.onProgressUpdate = opts.onProgressUpdate;

    this.platform = createPlatformAdapter({
      onBestScore: opts.onRunRecorded,
    });
    const settings = this.platform.loadSettings();
    const progress = this.platform.loadProgress();

    this.sim = new ClutchMasterSimulation(settings, progress);
    this.audio = new ClutchMasterAudio(settings.audio);
    this.renderer = new ClutchMasterRenderer(opts.canvas, settings.graphicsQuality, settings.reducedMotion);

    this.renderer.updateVehicleSpecAppearance(this.sim.spec);
    this.renderer.buildChallengeTrack(this.sim.challenge, this.sim.road);
    this.renderer.snapCamera(this.sim.vehicle, this.sim.settings.cameraMode);

    this.bindEvents(opts.canvas);
    this.platform.init();

    this.onSettingsUpdate({ ...this.sim.settings });
    this.onProgressUpdate({ ...this.sim.progress });
    this.onHudUpdate(this.sim.getHudSnapshot());

    this.lastTs = performance.now();
    this.loop(this.lastTs);
  }

  private bindEvents(canvas: HTMLCanvasElement): void {
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibility);

    if (typeof ResizeObserver !== 'undefined' && canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => {
        this.staticFrameRendered = false;
        this.renderer.resize();
      });
      this.resizeObserver.observe(canvas.parentElement);
    } else {
      window.addEventListener('resize', this.handleResize);
    }
  }

  private handleResize = (): void => {
    this.staticFrameRendered = false;
    this.renderer.resize();
  };

  private handleWindowBlur = (): void => {
    this.clearVolatileInputs();
    if (this.sim.screen === 'playing') {
      this.sim.togglePause();
      this.platform.gameplayStop();
      this.emitHudNow();
    }
    this.audio.setVisibilityPaused(true);
  };

  private handleVisibility = (): void => {
    if (document.hidden) {
      this.clearVolatileInputs();
      if (this.sim.screen === 'playing') {
        this.sim.togglePause();
        this.platform.gameplayStop();
        this.emitHudNow();
      }
      this.audio.setVisibilityPaused(true);
    } else {
      this.lastTs = performance.now();
      this.audio.setVisibilityPaused(false);
    }
  };

  private clearVolatileInputs(): void {
    this.keys.clear();
    this.keyThrottle = 0;
    this.keyBrake = 0;
    this.keySteer = 0;
    this.analogThrottle = 0;
    this.analogBrake = 0;
    this.analogSteer = 0;
    this.shiftThrottleCutTimer = 0;
    this.sim.setInputs({ throttle: 0, brake: 0, steer: 0 });
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.disposed) return;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.audio.unlock();

    const code = e.code;
    const drivingCodes = [
      'KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyC', 'KeyE', 'KeyN', 'KeyR', 'KeyV',
      'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
      'Space', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Escape',
    ];
    if (drivingCodes.includes(code)) {
      e.preventDefault();
    }

    if (e.repeat) {
      this.keys.add(code);
      return;
    }

    this.keys.add(code);

    if (code === 'Escape') {
      if (this.sim.screen === 'playing' || this.sim.screen === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (this.sim.screen !== 'playing') return;

    if (code === 'KeyE') {
      this.triggerIgnition();
    } else if (code === 'Space') {
      this.toggleParkingBrake();
    } else if (code === 'KeyV') {
      this.cycleCamera();
    } else if (code === 'Digit1') {
      this.requestGear(1);
    } else if (code === 'Digit2') {
      this.requestGear(2);
    } else if (code === 'Digit3') {
      this.requestGear(3);
    } else if (code === 'Digit4') {
      this.requestGear(4);
    } else if (code === 'Digit5') {
      this.requestGear(5);
    } else if (code === 'KeyN') {
      this.requestGear('N');
    } else if (code === 'KeyR') {
      this.requestGear('R');
    } else if (code === 'KeyC') {
      // Pressing keyboard clutch releases sticky slider override seamlessly
      this.analogClutch = null;
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private loop = (ts: number): void => {
    if (this.disposed) return;
    const rawDt = (ts - this.lastTs) / 1000;
    this.lastTs = ts;
    const dt = clamp(Number.isFinite(rawDt) ? rawDt : 0.016, 0, MAX_FRAME_DT);

    if (!document.hidden) {
      const screen = this.sim.screen;
      if (screen !== this.lastRenderScreen) {
        this.lastRenderScreen = screen;
        this.staticFrameRendered = false;
        this.menuRenderAccum = 0.05;
      }

      if (screen === 'playing') {
        this.updateRampedInputs(dt);
        this.sim.stepFrame(dt);

        // Process discrete sound & haptic events triggered by simulation
        while (this.sim.pendingSoundEvents.length > 0) {
          const ev = this.sim.pendingSoundEvents.shift()!;
          this.audio.playEvent(ev);
        }

        // Sync completion progression immediately when run ends
        if (this.sim.screen === 'results') {
          this.platform.gameplayStop();
          this.platform.saveProgress(this.sim.progress);
          this.onProgressUpdate({ ...this.sim.progress });
          const finalScore = this.sim.getHudSnapshot().results?.breakdown.finalScore || 0;
          if (finalScore > 0) {
            this.platform.saveBest(finalScore);
          }
          this.emitHudNow();
        }
      }

      // Continuous procedural engine / wind / tire synthesis
      this.audio.updateContinuous({
        active: this.sim.screen === 'playing' || this.sim.screen === 'menu',
        running: this.sim.engine.running,
        cranking: this.sim.engine.cranking,
        rpm: this.sim.engine.rpm,
        redlineRpm: this.sim.spec.redlineRpm,
        loadFactor: this.sim.engine.loadFactor,
        throttle: this.sim.inputs.throttle,
        redlineActive: this.sim.engine.redlineActive,
        speedKmh: this.sim.vehicle.speedKmh,
        slipRpm: this.sim.clutch.slipRpm,
        clutchInBiteZone: this.sim.clutch.inBiteZone,
        brake: this.sim.inputs.brake,
      });

      const isPlaying = this.sim.screen === 'playing';
      let shouldRender = isPlaying;
      let renderDt = dt;

      if (this.sim.screen === 'menu') {
        if (this.sim.settings.reducedMotion) {
          shouldRender = !this.staticFrameRendered;
          renderDt = 0;
        } else {
          this.menuRenderAccum += dt;
          if (this.menuRenderAccum >= 0.05 || !this.staticFrameRendered) {
            renderDt = this.menuRenderAccum;
            this.menuRenderAccum = 0;
            shouldRender = true;
          }
        }
      } else if (!isPlaying) {
        shouldRender = !this.staticFrameRendered;
        renderDt = 0;
      }

      if (shouldRender) {
        this.staticFrameRendered = true;
        this.renderer.render({
          vehicle: this.sim.vehicle,
          cameraMode: this.sim.settings.cameraMode,
          isMenu: this.sim.screen === 'menu',
          speedKmh: this.sim.vehicle.speedKmh,
          clutchVibration: this.sim.clutch.vibration,
          engineStalled: this.sim.engine.stalled,
          engineRunning: this.sim.engine.running,
          exhaustFlash: this.sim.exhaustFlashPending,
          dt: renderDt,
        });
        this.sim.exhaustFlashPending = false;
      }

      if (this.sim.screen === 'playing') {
        this.hudThrottle += dt;
        if (this.hudThrottle >= 1 / 30) {
          this.hudThrottle = 0;
          this.onHudUpdate(this.sim.getHudSnapshot());
        }
      }
    }

    this.rafId = requestAnimationFrame(this.loop);
  };

  private updateRampedInputs(dt: number): void {
    const pSens = this.sim.settings.pedalSensitivity;
    const sSens = this.sim.settings.steerSensitivity;

    const wantGas = this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0;
    const wantBrake = this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0;
    const wantLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? -1 : 0;
    const wantRight = this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0;
    const wantSteer = wantLeft + wantRight;

    this.keyThrottle = approach(this.keyThrottle, wantGas, (wantGas > 0 ? 4.2 : 5.5) * pSens * dt);
    this.keyBrake = approach(this.keyBrake, wantBrake, (wantBrake > 0 ? 5.6 : 6.8) * pSens * dt);
    this.keySteer = approach(this.keySteer, wantSteer, 3.6 * sSens * dt);

    // Keyboard clutch ramps smoothly and lingers progressively through the Bite Zone [0.72..0.30]
    const wantClutch = this.keys.has('KeyC') ? 1 : 0;
    const isAssisted = this.sim.settings.assistLevel === 'assisted';
    const targetGas = Math.max(this.keyThrottle, this.analogThrottle);
    const targetBrake = Math.max(this.keyBrake, this.analogBrake);
    const speedKmh = Math.abs(this.sim.vehicle.speedKmh);

    if (this.shiftThrottleCutTimer > 0) {
      this.shiftThrottleCutTimer = Math.max(0, this.shiftThrottleCutTimer - dt);
    }

    // Assisted zero-frustration smart start: pressing GAS/W while off, parked in Neutral, or with P-Brake up
    // smoothly auto-cranks, releases P-brake (when off Brake), and engages 1st gear automatically!
    if (isAssisted && targetGas > 0.28) {
      if (!this.sim.engine.running && !this.sim.engine.cranking) {
        this.triggerIgnition();
      } else if (this.sim.engine.running) {
        if (this.sim.inputs.parkingBrake && targetBrake < 0.05) {
          this.sim.setInputs({ parkingBrake: false });
        }
        if (
          this.sim.tx.gear === 'N' &&
          !this.sim.tx.shifting &&
          this.assistedShiftTimer <= 0 &&
          speedKmh < 8
        ) {
          this.requestGear(1);
        }
      }
    }

    // Hold clutch smoothly down while cranking in gear in Assisted Mode
    if (isAssisted && this.sim.engine.cranking && this.sim.tx.gear !== 'N') {
      this.keyClutch = Math.max(this.keyClutch, 0.92);
    }

    // Handle automated clutch dip & synchromesh shift dispatch in Assisted Mode
    if (this.assistedShiftTimer > 0) {
      this.assistedShiftTimer = Math.max(0, this.assistedShiftTimer - dt);
      this.keyClutch = approach(this.keyClutch, 1, 14.0 * dt);
      if (this.assistedPendingGear !== null && this.keyClutch >= 0.65) {
        const g = this.assistedPendingGear;
        this.assistedPendingGear = null;
        this.sim.setInputs({ requestedGear: g });
      }
    } else if (wantClutch > 0) {
      this.keyClutch = approach(this.keyClutch, 1, 4.2 * pSens * dt);
    } else if (
      isAssisted &&
      !this.manualClutchDragging &&
      this.sim.tx.gear !== 'N' &&
      speedKmh < 2.2 &&
      targetGas < 0.04 &&
      (targetBrake > 0.05 || (this.sim.challenge.mode !== 'hill-start' && !this.sim.inputs.parkingBrake))
    ) {
      // Assisted anti-stall standstill hold: preserve existing clutch depression before smoothly holding
      if (this.analogClutch !== null) {
        this.keyClutch = Math.max(this.keyClutch, this.analogClutch);
        this.analogClutch = null;
      }
      this.keyClutch = approach(this.keyClutch, 0.92, 6.5 * dt);
    } else if (this.analogClutch === null || (isAssisted && !this.manualClutchDragging)) {
      if (isAssisted && this.analogClutch !== null && !this.manualClutchDragging) {
        // In Assisted mode, if clutch started held for launch, glide crisply through bite on throttle
        if (this.sim.tx.gear !== 'N' && targetGas > 0.05 && !this.sim.inputs.parkingBrake) {
          const inBite = this.analogClutch <= 0.72 && this.analogClutch >= 0.28;
          const rate = inBite && speedKmh < 12 ? 0.85 + targetGas * 0.45 : 3.2;
          this.analogClutch = approach(this.analogClutch, 0, rate * dt);
          if (this.analogClutch <= 0.01) this.analogClutch = null;
        }
      } else if (this.analogClutch === null) {
        const inBiteTravel = this.keyClutch <= 0.74 && this.keyClutch >= 0.28;
        const releaseRate = inBiteTravel
          ? isAssisted && speedKmh < 12
            ? 0.82 + targetGas * 0.48
            : 1.45
          : 3.6;
        this.keyClutch = approach(this.keyClutch, 0, releaseRate * dt);
      }
    }

    const effectiveClutch =
      this.analogClutch !== null ? clamp(Math.max(this.analogClutch, this.keyClutch), 0, 1) : this.keyClutch;

    // Smooth electronic throttle lift during Assisted gear shifts prevents rev-limiter bounce!
    const rawThrottle = targetGas;
    const isAutoLiftingForShift = isAssisted && (this.shiftThrottleCutTimer > 0 || this.sim.tx.shifting);
    const effectiveThrottle = isAutoLiftingForShift ? Math.min(rawThrottle, 0.06) : rawThrottle;

    this.sim.setInputs({
      throttle: effectiveThrottle,
      brake: targetBrake,
      clutch: effectiveClutch,
      steer: Math.abs(this.analogSteer) > 0.04 ? this.analogSteer : this.keySteer,
    });
  }

  public emitHudNow(): void {
    this.hudThrottle = 0;
    this.onHudUpdate(this.sim.getHudSnapshot());
  }

  // ---- Imperative Controls / UI Actions ----

  public startChallenge(challengeId: string): void {
    this.audio.unlock();
    this.clearVolatileInputs();
    this.sim.startChallenge(challengeId);
    // Preserve clutch depression cleanly so starting in 1st gear never stalls at standstill
    this.analogClutch = this.sim.settings.assistLevel === 'assisted' || this.sim.tx.gear === 'N' ? null : this.sim.clutch.pedal;
    this.keyClutch = this.sim.tx.gear === 'N' ? 0 : this.sim.clutch.pedal;
    this.assistedShiftTimer = 0;
    this.assistedPendingGear = null;
    this.renderer.updateVehicleSpecAppearance(this.sim.spec);
    this.renderer.buildChallengeTrack(this.sim.challenge, this.sim.road);
    this.renderer.snapCamera(this.sim.vehicle, this.sim.settings.cameraMode);
    this.platform.gameplayStart();
    this.emitHudNow();
  }

  public restartChallenge(): void {
    this.audio.unlock();
    this.clearVolatileInputs();
    this.sim.restartChallenge();
    this.analogClutch = this.sim.settings.assistLevel === 'assisted' || this.sim.tx.gear === 'N' ? null : this.sim.clutch.pedal;
    this.keyClutch = this.sim.tx.gear === 'N' ? 0 : this.sim.clutch.pedal;
    this.renderer.snapCamera(this.sim.vehicle, this.sim.settings.cameraMode);
    this.platform.gameplayStart();
    this.emitHudNow();
  }

  public returnToMenu(): void {
    this.clearVolatileInputs();
    this.platform.gameplayStop();
    this.sim.setupMenuPreview();
    this.renderer.updateVehicleSpecAppearance(this.sim.spec);
    this.renderer.buildChallengeTrack(this.sim.challenge, this.sim.road);
    this.renderer.snapCamera(this.sim.vehicle, this.sim.settings.cameraMode);
    this.emitHudNow();
  }

  public finishFreeDrive(): void {
    if (this.sim.screen !== 'playing' && this.sim.screen !== 'paused') return;
    this.sim.finishCurrentRun(true);
    this.platform.gameplayStop();
    this.platform.saveProgress(this.sim.progress);
    this.onProgressUpdate({ ...this.sim.progress });
    const score = this.sim.getHudSnapshot().results?.breakdown.finalScore || 0;
    if (score > 0) this.platform.saveBest(score);
    this.emitHudNow();
  }

  public continueFreeDrive(): void {
    this.audio.unlock();
    this.clearVolatileInputs();
    this.sim.continueInFreeDrive();
    this.renderer.buildChallengeTrack(this.sim.challenge, this.sim.road);
    this.renderer.snapCamera(this.sim.vehicle, this.sim.settings.cameraMode);
    this.platform.gameplayStart();
    this.emitHudNow();
  }

  public togglePause(): void {
    this.sim.togglePause();
    this.clearVolatileInputs();
    if (this.sim.screen === 'paused') {
      this.platform.gameplayStop();
      this.audio.setVisibilityPaused(true);
    } else {
      this.platform.gameplayStart();
      this.audio.setVisibilityPaused(false);
    }
    this.emitHudNow();
  }

  public skipTutorial(): void {
    this.sim.skipTutorial();
    this.platform.saveProgress(this.sim.progress);
    this.onProgressUpdate({ ...this.sim.progress });
    this.emitHudNow();
  }

  public setAnalogThrottle(val: number): void {
    this.audio.unlock();
    this.analogThrottle = clamp(val, 0, 1);
  }

  public setAnalogBrake(val: number): void {
    this.audio.unlock();
    this.analogBrake = clamp(val, 0, 1);
  }

  public setAnalogClutch(val: number | null, holding?: boolean): void {
    this.audio.unlock();
    if (holding !== undefined) {
      this.manualClutchDragging = holding;
    }
    this.analogClutch = val === null ? null : clamp(val, 0, 1);
    if (val !== null) {
      this.keyClutch = 0;
      this.assistedShiftTimer = 0;
      this.assistedPendingGear = null;
    }
  }

  public setAnalogSteer(val: number): void {
    this.audio.unlock();
    this.analogSteer = clamp(val, -1, 1);
  }

  public requestGear(gear: Gear): void {
    this.audio.unlock();
    const effectiveClutch = this.analogClutch !== null ? Math.max(this.analogClutch, this.keyClutch) : this.keyClutch;
    if (
      this.sim.settings.assistLevel === 'assisted' &&
      gear !== 'N' &&
      effectiveClutch < 0.62 &&
      !this.manualClutchDragging &&
      !this.keys.has('KeyC')
    ) {
      // Smooth beginner clutch assist + brief throttle lift: dip clutch, shift cleanly, feather smoothly out
      this.analogClutch = null;
      this.assistedShiftTimer = 0.12;
      this.shiftThrottleCutTimer = 0.21;
      this.assistedPendingGear = gear;
      return;
    }
    this.sim.setInputs({ requestedGear: gear });
  }

  public toggleParkingBrake(): void {
    this.audio.unlock();
    this.sim.setInputs({ parkingBrake: !this.sim.inputs.parkingBrake });
    this.emitHudNow();
  }

  public triggerIgnition(): void {
    this.audio.unlock();
    if (this.sim.settings.assistLevel === 'assisted' && !this.sim.engine.running) {
      this.analogClutch = null;
      this.keyClutch = 1;
      this.sim.setInputs({ clutch: 1, ignitionPulse: true });
    } else {
      this.sim.setInputs({ ignitionPulse: true });
    }
    this.emitHudNow();
  }

  public stepSequentialShift(dir: 1 | -1): void {
    const order: Gear[] = ['R', 'N', 1, 2, 3, 4, 5];
    const current = this.sim.tx.targetGear;
    const idx = order.indexOf(current);
    const nextIdx = clamp((idx < 0 ? 1 : idx) + dir, 0, order.length - 1);
    const nextGear = order[nextIdx];
    if (nextGear !== current) {
      this.requestGear(nextGear);
    }
  }

  public cycleCamera(): CameraMode {
    this.audio.unlock();
    const next = this.sim.cycleCamera();
    this.platform.saveSettings(this.sim.settings);
    this.onSettingsUpdate({ ...this.sim.settings });
    this.emitHudNow();
    return next;
  }

  public selectVehicle(vehicleId: string): void {
    this.sim.progress.selectedVehicleId = vehicleId;
    this.platform.saveProgress(this.sim.progress);
    this.onProgressUpdate({ ...this.sim.progress });
    if (this.sim.screen === 'menu') {
      this.sim.setupMenuPreview();
      this.renderer.updateVehicleSpecAppearance(this.sim.spec);
      this.staticFrameRendered = false;
      this.emitHudNow();
    }
  }

  public updateSettings(patch: Partial<GameSettings>): void {
    this.sim.settings = {
      ...this.sim.settings,
      ...patch,
      audio: {
        ...this.sim.settings.audio,
        ...(patch.audio || {}),
      },
    };
    this.audio.applySettings(this.sim.settings.audio);
    this.renderer.applyQuality(this.sim.settings.graphicsQuality, this.sim.settings.reducedMotion);
    this.staticFrameRendered = false;
    this.platform.saveSettings(this.sim.settings);
    this.onSettingsUpdate({ ...this.sim.settings });
    this.emitHudNow();
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    } else {
      window.removeEventListener('resize', this.handleResize);
    }
    this.platform.gameplayStop();
    this.audio.dispose();
    this.renderer.dispose();
  }
}
