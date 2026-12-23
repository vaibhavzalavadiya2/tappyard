import {
  trackGamePause,
  trackGameResume,
} from '@/lib/analytics';
import {
  FIREWORK_PALETTES,
  WHEELIE_CONFIG,
  clamp,
  getComboMultiplier,
  getCruiseSpeed,
  lerp,
} from '@/lib/games/wheelie-bloom/config';
import { createSeededRng, type Rng } from '@/lib/games/wheelie-bloom/rng';
import { missHint, propagateStarChain, triggerInitialBurstOnStars } from '@/lib/games/wheelie-bloom/chain';
import { MAGNET_RANGE, RidePowers } from '@/lib/games/wheelie-bloom/powerups';
import { dailySeed, readRival, recordRide, type RideMode } from '@/lib/games/wheelie-bloom/competition';
import { bikes, routes, completeRide, utcDay, type GarageTab } from '@/lib/games/wheelie-bloom/career';
import { courseX, spawnCourseGroup, spawnTutorialStep } from '@/lib/games/wheelie-bloom/formations';
import {
  createInitialMotorcycle,
  getFrontContactWorldX,
  predictBurst,
  releaseWheelieHold,
  startWheelieHold,
  starHeight,
  stepMotorcycle,
  stepScarf,
} from '@/lib/games/wheelie-bloom/physics';
import { WheelieAudioSystem } from '@/lib/games/wheelie-bloom/audio';
import {
  loadWheelieSave,
  persistWheelieSave,
  resolveAutoQuality,
} from '@/lib/games/wheelie-bloom/storage';
import type {
  ActiveBurst,
  BurstPrediction,
  ChainBeam,
  ChainRecord,
  DynamicLight,
  FireworkPattern,
  FireworkRocket,
  FloatingCallout,
  GamePhase,
  ImpactEvent,
  MotorcycleState,
  QualityTier,
  ScoreOrb,
  ShockwaveRing,
  StarEntity,
  WheelieBloomHudSnapshot,
  WheelieBloomSave,
} from '@/lib/games/wheelie-bloom/types';
import { computeCamera, worldToScreenX, worldToScreenY, type CameraMetrics } from './Camera';
import { getGlowAtlas } from './GlowAtlas';
import { InputManager } from './InputManager';
import { ParticlePool } from './ParticlePool';
import { BackgroundRenderer } from '../rendering/BackgroundRenderer';
import {
  getBikeAnchors,
  renderLandingStarburst,
  renderMotorcycleBackAndFrame,
} from '../rendering/MotorcycleRenderer';
import { getRiderCollarPosition, renderRider } from '../rendering/RiderRenderer';
import { renderStarsAndPrediction } from '../rendering/StarRenderer';
import { renderBursts, renderParticles, renderRockets } from '../rendering/FireworkRenderer';
import { renderCallouts, renderFever, renderTutorialCue } from '../rendering/HUDRenderer';

export interface GameEngineCallbacks {
  onHudUpdate: (snapshot: WheelieBloomHudSnapshot) => void;
  onRunStart: () => void;
  onRunEnd: (result: {
    score: number;
    bestChain: number;
    perfectHits: number;
    accuracy: number;
    isNewBest: boolean;
  }) => void;
}

const PATTERN_CYCLE: FireworkPattern[] = [
  'chrysanthemum',
  'coral',
  'turquoise',
  'double-ring',
  'palm',
  'spiral',
  'golden-rain',
];

export class WheelieBloomEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly cb: GameEngineCallbacks;
  private readonly background = new BackgroundRenderer();
  private readonly particles = new ParticlePool(WHEELIE_CONFIG.PARTICLES.high);
  private readonly audio: WheelieAudioSystem;
  private readonly glows = getGlowAtlas();
  private input: InputManager | null = null;
  private resizeObserver: ResizeObserver | null = null;

  private save: WheelieBloomSave;
  private quality: QualityTier;
  private fontFamily = '"Barlow Condensed", Impact, system-ui, sans-serif';

  private phase: GamePhase = 'title';
  private bike: MotorcycleState = createInitialMotorcycle(0);
  private stars: StarEntity[] = [];
  private rockets: FireworkRocket[] = [];
  private bursts: ActiveBurst[] = [];
  private callouts: FloatingCallout[] = [];
  private shockwaves: ShockwaveRing[] = [];
  private lights: DynamicLight[] = [];
  private chainBeams: ChainBeam[] = [];
  private scoreOrbs: ScoreOrb[] = [];
  private chains = new Map<number, ChainRecord>();

  private rng: Rng = createSeededRng(Date.now() & 0x7fffffff);
  private nextStarId = 1;
  private nextFormationId = 1;
  private nextRocketId = 1;
  private powers = new RidePowers();
  private day = utcDay();
  private rival = readRival(window.location?.search ?? '');
  private mode: RideMode = this.rival?.day === this.day ? 'daily' : 'arcade';
  private seed = 0;
  private earnedXp = 0;
  private groupIndex = 0;
  private get duration(): number {
    return WHEELIE_CONFIG.SESSION_DURATION_SEC + this.powers.bonusSeconds;
  }

  private timeSec = 0;
  private elapsedSec = 0;
  private finaleTimer = 0;
  private finaleShotTimer = 0;
  private titleFireworkTimer = 1.6;
  private accumulator = 0;
  private lastTs = 0;
  private rafId: number | null = null;
  private disposed = false;

  private cssW = 800;
  private cssH = 600;
  private cam: CameraMetrics;

  // Run telemetry
  private score = 0;
  private isNewBest = false;
  private comboCount = 0;
  private bestChain = 0;
  private perfectHits = 0;
  private launches = 0;
  private hits = 0;
  private bestPatternThisRun: FireworkPattern = 'chrysanthemum';
  private tutorialStep: 0 | 1 | 2 | 3 = 0;
  private prevTargetLockCount = 0;

  // Camera shake, hit-stop, zoom punch & flow state
  private slowMotion = 0;
  private hitStopTimer = 0;
  private zoomPunch = 0;
  private zoomVel = 0;
  private lastHitTimeSec = -10;
  private rhythmStreak = 0;
  private scorePulse = 0;
  private feverBonusTimeGranted = 0;
  private shakeTimer = 0;
  private shakeMag = 0;

  // Adaptive quality monitor
  private emaFrameMs = 16.6;
  private perfSampleFrames = 0;

  // Snapshot deduplication to prevent unnecessary React re-renders
  private lastHudHash = '';

  constructor(canvas: HTMLCanvasElement, host: HTMLElement, callbacks: GameEngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('2D canvas context unavailable');
    }
    this.ctx = context;
    this.cb = callbacks;

    this.save = loadWheelieSave();
    this.quality = resolveAutoQuality(this.save.quality);
    this.particles.setBudget(WHEELIE_CONFIG.PARTICLES[this.quality]);
    this.audio = new WheelieAudioSystem(this.save.muted);

    const rect = host.getBoundingClientRect();
    this.cssW = Math.max(280, rect.width || window.innerWidth);
    this.cssH = Math.max(260, rect.height || window.innerHeight);
    this.cam = computeCamera(this.cssW, this.cssH, window.devicePixelRatio || 1, 0, this.getDprCap());
    this.syncCanvasSize();

    this.input = new InputManager(host, {
      onHoldStart: () => this.handleHoldStart(),
      onHoldEnd: () => this.handleHoldEnd(),
      onPauseToggle: () => this.togglePause(),
      onBlurPause: () => {
        if (this.phase === 'playing' || this.phase === 'tutorial') {
          this.phase = 'paused';
          this.audio.updateContinuous({ active: false, holding: false, charge: 0, speedRatio: 0 });
          this.emitHud(true);
        }
      },
    });

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver((entries) => {
        const box = entries[0]?.contentRect;
        if (!box) return;
        this.cssW = Math.max(280, box.width);
        this.cssH = Math.max(260, box.height);
        this.cam = computeCamera(this.cssW, this.cssH, window.devicePixelRatio || 1, this.bike.worldX, this.getDprCap());
        this.syncCanvasSize();
      });
      this.resizeObserver.observe(host);
    }

    this.resolveDisplayFont();
    this.seedTitleAmbient();
    this.emitHud(true);

    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private getDprCap(): number {
    return this.quality === 'high' ? 2 : this.quality === 'medium' ? 1.5 : 1.0;
  }

  private syncCanvasSize(): void {
    const targetW = Math.round(this.cssW * this.cam.dpr);
    const targetH = Math.round(this.cssH * this.cam.dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
  }

  private resolveDisplayFont(): void {
    if (typeof document === 'undefined') return;
    const apply = () => {
      const style = getComputedStyle(this.canvas);
      const v = style.getPropertyValue('--font-wb-display').trim();
      if (v) {
        this.fontFamily = `${v}, "Barlow Condensed", Impact, system-ui, sans-serif`;
      }
    };
    apply();
    document.fonts?.ready.then(apply).catch(() => {});
  }

  private seedTitleAmbient(): void {
    this.phase = 'title';
    this.stars = [];
    this.rockets = [];
    this.bursts = [];
    this.callouts = [];
    this.shockwaves = [];
    this.lights = [];
    this.chainBeams = [];
    this.scoreOrbs = [];
    this.chains.clear();
    this.particles.clear();
    this.hitStopTimer = 0;
    this.zoomPunch = 0;
    this.zoomVel = 0;
    this.lastHitTimeSec = -10;
    this.rhythmStreak = 0;
    this.scorePulse = 0;
    this.feverBonusTimeGranted = 0;
    this.bike = createInitialMotorcycle(0);
    // Display welcoming diamond cluster neatly to the RIGHT of the title across all aspect ratios!
    const offsetWx = this.cam.isPortrait ? 245 : this.cam.isCompactLandscape ? 520 : 395;
    const demo = spawnTutorialStep(2, this.bike.worldX + offsetWx, this.nextStarId++, this.nextFormationId++);
    for (const s of demo.stars) {
      s.alt = s.baseAlt = s.baseAlt - 22;
    }
    this.nextStarId = demo.nextStarId;
    this.stars.push(...demo.stars);
  }

  private preparePracticeShot(step: 0 | 2): void {
    this.tutorialStep = step;
    const shot = spawnTutorialStep(step, this.bike.worldX + 170, this.nextStarId, this.nextFormationId++);
    this.nextStarId = shot.nextStarId;
    this.stars = shot.stars;
  }

  public startRun(skipTutorialIfDone = true): 'tutorial' | 'playing' {
    this.audio.unlock();
    const stage = this.canvas.parentElement;
    if (stage && stage.getBoundingClientRect().top < 0) {
      stage.scrollIntoView({ block: 'end', behavior: 'instant' });
    }
    this.day = utcDay();
    this.seed = this.mode === 'daily' ? dailySeed(this.day) :
      this.rival?.seed ?? ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0);
    this.rng = createSeededRng(this.seed);
    this.stars = [];
    this.rockets = [];
    this.bursts = [];
    this.callouts = [];
    this.shockwaves = [];
    this.lights = [];
    this.chainBeams = [];
    this.scoreOrbs = [];
    this.chains.clear();
    this.particles.clear();
    this.bike = createInitialMotorcycle(0);

    this.score = 0;
    this.powers = new RidePowers();
    this.earnedXp = 0;
    this.groupIndex = 0;
    this.timeSec = 0;
    this.isNewBest = false;
    this.comboCount = 0;
    this.bestChain = 0;
    this.perfectHits = 0;
    this.launches = 0;
    this.hits = 0;
    this.elapsedSec = 0;
    this.finaleTimer = 0;
    this.finaleShotTimer = 0;
    this.slowMotion = 0;
    this.hitStopTimer = 0;
    this.zoomPunch = 0;
    this.zoomVel = 0;
    this.lastHitTimeSec = -10;
    this.rhythmStreak = 0;
    this.scorePulse = 0;
    this.feverBonusTimeGranted = 0;
    this.bestPatternThisRun = 'chrysanthemum';
    this.prevTargetLockCount = 0;
    this.shakeTimer = 0;
    this.shakeMag = 0;
    this.nextStarId = 1;
    this.nextFormationId = 1;
    this.nextRocketId = 1;

    const doTutorial = !this.save.tutorialDone || !skipTutorialIfDone;
    if (doTutorial) {
      this.phase = 'tutorial';
      this.preparePracticeShot(0);
    } else {
      this.phase = 'playing';
      this.tutorialStep = 3;
      this.ensureUpcomingFormations();
      this.cb.onRunStart();
    }

    this.emitHud(true);
    return this.phase === 'tutorial' ? 'tutorial' : 'playing';
  }

  public togglePause(): void {
    if (this.phase === 'playing' || this.phase === 'tutorial') {
      this.input?.releaseAll();
      this.phase = 'paused';
      this.audio.updateContinuous({ active: false, holding: false, charge: 0, speedRatio: 0 });
      if (this.tutorialStep >= 3) trackGamePause('wheelie-bloom');
      this.emitHud(true);
    } else if (this.phase === 'paused') {
      this.phase = this.tutorialStep < 3 ? 'tutorial' : 'playing';
      this.lastTs = performance.now();
      if (this.tutorialStep >= 3) trackGameResume('wheelie-bloom');
      this.emitHud(true);
    }
  }

  public returnToTitle(): void {
    this.input?.releaseAll();
    this.day = utcDay();
    this.tutorialStep = 0;
    this.earnedXp = 0;
    this.powers = new RidePowers();
    this.seedTitleAmbient();
    this.emitHud(true);
  }

  public chooseMode(mode: RideMode): void {
    if (this.phase !== 'title') return;
    this.day = utcDay();
    this.mode = mode;
    this.rival = undefined;
    this.emitHud(true);
  }

  public equip(slot: GarageTab, index: number): void {
    const item = (slot === 'bike' ? bikes : routes)[index];
    if (!item || item.xp > this.save.career.xp) return;
    this.save.career = { ...this.save.career, [slot]: index };
    persistWheelieSave(this.save);
    this.emitHud(true);
  }

  public toggleMute(): void {
    this.audio.unlock();
    const next = !this.save.muted;
    this.save.muted = next;
    this.audio.setMuted(next);
    persistWheelieSave(this.save);
    this.emitHud(true);
  }

  public toggleReducedMotion(): void {
    this.save.reducedMotion = !this.save.reducedMotion;
    persistWheelieSave(this.save);
    this.emitHud(true);
  }

  public toggleScreenShake(): void {
    this.save.screenShake = !this.save.screenShake;
    persistWheelieSave(this.save);
    this.emitHud(true);
  }

  public cycleQuality(): void {
    const order: Array<QualityTier | 'auto'> = ['auto', 'high', 'medium', 'low'];
    const idx = order.indexOf(this.save.quality);
    const next = order[(idx + 1) % order.length];
    this.save.quality = next;
    this.quality = resolveAutoQuality(next);
    this.particles.setBudget(WHEELIE_CONFIG.PARTICLES[this.quality]);
    this.cam = computeCamera(this.cssW, this.cssH, window.devicePixelRatio || 1, this.bike.worldX, this.getDprCap());
    this.syncCanvasSize();
    persistWheelieSave(this.save);
    this.emitHud(true);
  }

  public showInstructionsReplay(): void {
    this.startRun(false);
  }

  private handleHoldStart(): void {
    this.audio.unlock();
    // Never let impact freeze-frame swallow player input
    this.hitStopTimer = 0;
    if (this.phase === 'tutorial' && (this.bike.returning || this.chains.size > 0)) return;
    if (this.phase === 'title') {
      // First hold seamlessly starts the game AND immediately lifts the front tire!
      const startedPhase = this.startRun(true);
      startWheelieHold(this.bike);
      if (startedPhase === 'tutorial' && this.tutorialStep === 0) {
        this.tutorialStep = 1;
        this.emitHud(true);
      }
      return;
    }
    if (this.phase === 'playing' || this.phase === 'tutorial') {
      startWheelieHold(this.bike);
      if (this.phase === 'tutorial' && this.tutorialStep === 0) {
        this.tutorialStep = 1;
        this.emitHud(true);
      }
    }
  }

  private handleHoldEnd(): void {
    if (this.phase === 'playing' || this.phase === 'tutorial') {
      releaseWheelieHold(this.bike);
    }
  }

  private triggerShake(mag: number, duration: number): void {
    if (!this.save.screenShake || this.save.reducedMotion) return;
    if (mag > this.shakeMag || this.shakeTimer <= 0) {
      this.shakeMag = mag;
      this.shakeTimer = duration;
    }
  }

  private triggerZoomPunch(strength: number): void {
    if (this.save.reducedMotion) return;
    this.zoomPunch = Math.max(this.zoomPunch, Math.min(0.068, strength));
    this.zoomVel = Math.max(this.zoomVel, strength * 4);
  }

  private triggerHitStop(durationSec: number): void {
    if (this.save.reducedMotion) return;
    this.hitStopTimer = Math.max(this.hitStopTimer, durationSec);
  }

  private vibrate(pattern: number | number[]): void {
    if (this.save.reducedMotion || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
      return;
    }
    const navWithActivation = navigator as Navigator & { userActivation?: { hasBeenActive: boolean } };
    if (navWithActivation.userActivation && !navWithActivation.userActivation.hasBeenActive) return;
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore blocked vibration calls
    }
  }

  private spawnImpactParticles(impactX: number, charge: number): void {
    if (!this.save.reducedMotion) {
      for (let i = 0; i < 5; i++) {
        this.particles.spawn({
          kind: 'dot', wx: impactX - i * 5, alt: 3, vx: -45 - i * 15, vy: 12 + i * 7,
          life: 0.25 + i * 0.035, size: 5 + i, color: 'rgba(186,204,242,0.3)', gravity: 6, drag: 1,
        });
      }
    }
    const count = this.quality === 'low' ? 8 : this.quality === 'medium' ? 14 : 20;
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI * (0.08 + Math.random() * 0.84);
      const spd = 65 + Math.random() * (110 + charge * 90);
      this.particles.spawn({
        kind: i % 3 === 0 ? 'streak' : 'spark',
        wx: impactX + (Math.random() - 0.5) * 14,
        alt: 2,
        vx: Math.cos(ang) * spd * 1.15,
        vy: Math.abs(Math.sin(ang) * spd) + 30,
        life: 0.25 + Math.random() * 0.28,
        size: 3.5 + Math.random() * 4.5,
        color: i % 2 === 0 ? WHEELIE_CONFIG.COLORS.gold : WHEELIE_CONFIG.COLORS.cream,
        gravity: 340,
        drag: 2.2,
      });
    }
    this.shockwaves.push({
      wx: impactX,
      alt: 2,
      age: 0,
      duration: WHEELIE_CONFIG.TIMINGS.impactRingSec,
      maxRadius: 48 + charge * 30,
      color: WHEELIE_CONFIG.COLORS.gold,
      flatRoad: true,
    });
    this.lights.push({
      wx: impactX,
      alt: 18,
      color: WHEELIE_CONFIG.COLORS.gold,
      intensity: 0.75 + charge * 0.35,
      age: 0,
      duration: 0.35,
    });
  }

  private launchRocket(impact: ImpactEvent, decorative = false): void {
    const id = this.nextRocketId++;
    const pattern = PATTERN_CYCLE[(id - 1) % PATTERN_CYCLE.length];
    const pal = FIREWORK_PALETTES[pattern];
    this.rockets.push({
      id,
      wx: impact.impactX,
      fever: this.powers.feverLeft > 0,
      magnet: this.powers.magnetLeft > 0,
      alt: 6,
      targetAlt: impact.burstAlt,
      elapsed: 0,
      duration: impact.flightDuration,
      charge: impact.charge,
      pattern: decorative ? this.bestPatternThisRun : this.powers.feverLeft > 0 ? 'rainbow' : pattern,
      primaryColor: pal.primary,
      secondaryColor: pal.secondary,
      decorative,
      trail: [{ wx: impact.impactX, alt: 4, age: 0 }],
      anticipating: false,
    });

    if (!decorative) {
      this.launches++;
      this.chains.set(id, {
        id,
        multiplier: 1,
        bonus: 0,
        highWheelie: impact.charge >= 0.96,
        rhythmSnap: false,
        count: 0,
        hitCount: 0,
        points: 0,
        perfectHit: false,
        bestPattern: pattern,
        primaryColor: pal.primary,
        secondaryColor: pal.secondary,
        lastWx: impact.impactX,
        lastAlt: impact.burstAlt,
        settled: false,
        settleTimer: 0.45,
      });
      this.emitHud(false);
    }

    this.spawnImpactParticles(impact.impactX, impact.charge);
    this.triggerShake(2.8 + impact.charge * 3.8, 0.14);
    this.vibrate(14);
    this.audio.playLandingAndLaunch(impact.charge);
  }

  private spawnBurstVisuals(
    wx: number,
    alt: number,
    pattern: FireworkPattern,
    maxRadius: number,
    intensity: number,
    isPerfect: boolean,
  ): void {
    const pal = FIREWORK_PALETTES[pattern];
    this.bursts.push({
      wx,
      alt,
      age: 0,
      duration: lerp(WHEELIE_CONFIG.TIMINGS.burstMinSec, WHEELIE_CONFIG.TIMINGS.burstMaxSec, clamp(intensity * 0.65, 0, 1)),
      maxRadius,
      pattern,
      primaryColor: pal.primary,
      secondaryColor: pal.secondary,
      accentColor: pal.accent,
      rotation: Math.random() * Math.PI * 2,
      rayCount: pal.rayCount,
      intensity,
      isPerfect,
    });

    this.shockwaves.push({
      wx,
      alt,
      age: 0,
      duration: 0.34,
      maxRadius: maxRadius * 1.18,
      color: isPerfect ? WHEELIE_CONFIG.COLORS.cream : pal.primary,
      flatRoad: false,
    });

    this.lights.push({
      wx,
      alt,
      color: pal.primary,
      intensity: 0.75 + intensity * 0.45,
      age: 0,
      duration: 0.65,
    });

    // Pooled radial spark streaks + falling golden embers
    const sparkCount = this.quality === 'low' ? 12 : this.quality === 'medium' ? 22 : 34;
    for (let i = 0; i < sparkCount; i++) {
      const a = (i / sparkCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.18;
      const spd = (80 + Math.random() * 145) * (0.7 + intensity * 0.35);
      const isRainbow = pattern === 'rainbow';
      const color = isRainbow
        ? WHEELIE_CONFIG.COLORS.rainbow[i % WHEELIE_CONFIG.COLORS.rainbow.length]
        : i % 3 === 0
          ? WHEELIE_CONFIG.COLORS.cream
          : i % 2 === 0
            ? pal.primary
            : pal.secondary;

      this.particles.spawn({
        kind: i % 7 === 0 ? 'star4' : i % 2 === 0 ? 'streak' : 'ember',
        wx,
        alt,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd + 18,
        life:
          i % 2 === 0
            ? 0.45 + Math.random() * 0.4
            : WHEELIE_CONFIG.TIMINGS.emberFadeMinSec +
              Math.random() * (WHEELIE_CONFIG.TIMINGS.emberFadeMaxSec - WHEELIE_CONFIG.TIMINGS.emberFadeMinSec),
        size: i % 7 === 0 ? 6 + Math.random() * 4 : i % 2 === 0 ? 11 + Math.random() * 8 : 2.2 + Math.random() * 1.6,
        color,
        gravity: i % 2 === 0 ? 140 : 95,
        drag: 1.9,
        rotation: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 4,
      });
    }
  }

  private detonateRocket(r: FireworkRocket): void {
    const burstRadius =
      WHEELIE_CONFIG.FIREWORK.baseBurstRadius + r.charge * WHEELIE_CONFIG.FIREWORK.maxChargeRadiusBonus + (r.magnet ? MAGNET_RANGE : 0);
    if (r.decorative) {
      this.spawnBurstVisuals(r.wx, r.alt, r.pattern, burstRadius * 1.15, 1.0, false);
      return;
    }

    const { directHits, isPerfect, closestStar } = triggerInitialBurstOnStars(
      r.id,
      r.wx,
      r.alt,
      burstRadius,
      this.stars,
    );

    const record = this.chains.get(r.id);
    if (record) {
      record.perfectHit = isPerfect;
      record.hitCount = directHits.length;
      record.settleTimer = directHits.length > 0 ? 0.85 : 0.08;
    }

    if (!record) return;
    if (!directHits.length) {
      const lost = this.comboCount >= 2;
      this.comboCount = 0;
      this.rhythmStreak = 0;
      this.shockwaves.push({
        wx: r.wx, alt: r.alt, age: 0, duration: 0.28, maxRadius: 24,
        color: '#a9b7d6', flatRoad: false,
      });
      this.callouts = this.callouts.filter(c => !c.miss);
      this.callouts.push({
        miss: true, wx: r.wx, alt: r.alt + 16, text: missHint(r.wx, r.alt, closestStar),
        subText: lost ? 'Streak ended' : undefined,
        color: '#ffab96', age: 0, duration: 0.78, scale: 21,
      });
      this.audio.playFireworkBurst(0.18, false);
      this.emitHud(false);
      return;
    }

    // A shot earns one multiplier at impact, independent of how long its cascade takes.
    const scoring = WHEELIE_CONFIG.SCORING;
    const isRhythmSnap =
      this.phase === 'playing' &&
      this.lastHitTimeSec > -5 &&
      this.timeSec - this.lastHitTimeSec <= scoring.rhythmWindowSec;
    this.lastHitTimeSec = this.timeSec;
    if (isRhythmSnap) {
      this.rhythmStreak++;
    } else if (this.phase === 'playing') {
      this.rhythmStreak = 0;
    }

    this.hits++;
    this.comboCount++;
    record.rhythmSnap = isRhythmSnap;
    record.multiplier = getComboMultiplier(this.comboCount) * (r.fever ? 2 : 1);

    let feverJustIgnited = false;
    if (this.phase === 'playing') {
      const wasFever = this.powers.feverLeft > 0;
      if (!wasFever) {
        const extraEnergy =
          (isRhythmSnap ? scoring.feverBonusEnergyOnRhythm : 0) +
          (directHits.length >= 2 ? scoring.feverBonusEnergyOnMulti : 0);
        if (extraEnergy > 0) {
          this.powers.energy = Math.min(99, this.powers.energy + extraEnergy);
        }
      }
      this.powers.hit(isPerfect);
      feverJustIgnited = !wasFever && this.powers.feverLeft > 0;
    }

    record.bonus = Math.round(record.multiplier * (
      (isPerfect ? scoring.perfectBonus : 0) +
      (record.highWheelie ? scoring.highWheelieBonus : 0) +
      (isRhythmSnap ? scoring.rhythmSnapBonus : 0)
    ));
    record.points += record.bonus;
    this.score += record.bonus;
    if (record.bonus > 0) this.scorePulse++;

    this.spawnBurstVisuals(r.wx, r.alt, r.pattern, burstRadius * (r.fever ? 1.55 : isPerfect ? 1.22 : 1), 1.1, isPerfect);
    this.audio.playFireworkBurst(1, directHits.length >= 2 || isPerfect);
    this.triggerShake(isPerfect ? 6.5 : 4.2, 0.16);
    if (isPerfect || directHits.length >= 2) {
      this.triggerHitStop(isPerfect ? 0.044 : 0.03);
      this.triggerZoomPunch(isPerfect ? 0.044 : 0.028);
    }
    if (isPerfect) {
      this.perfectHits++;
      if (!this.save.reducedMotion) this.bike.salute = 0.55;
      this.audio.playPerfectBell();
      this.vibrate(24);
    } else {
      this.vibrate(directHits.length >= 2 ? 18 : 10);
    }

    if (feverJustIgnited) {
      const bonusTime = this.feverBonusTimeGranted < 2 ? 1 : 0;
      if (bonusTime > 0) {
        this.powers.bonusSeconds += bonusTime;
        this.feverBonusTimeGranted += bonusTime;
      }
      const ignitionPts = scoring.feverIgnitionScoreBonus;
      this.score += ignitionPts;
      this.scorePulse++;
      this.triggerHitStop(0.055);
      this.triggerZoomPunch(0.062);
      this.triggerShake(8.5, 0.28);
      this.audio.playFeverIgnite();
      this.vibrate([22, 16, 42]);
      this.spawnBurstVisuals(r.wx, r.alt, 'rainbow', burstRadius * 1.65, 1.45, true);
      this.shockwaves.push({
        wx: r.wx,
        alt: r.alt,
        age: 0,
        duration: 0.55,
        maxRadius: 210,
        color: '#54ffaf',
        flatRoad: false,
      });
      this.lights.push({
        wx: r.wx,
        alt: r.alt,
        color: '#54ffaf',
        intensity: 1.35,
        age: 0,
        duration: 0.85,
      });
      this.callouts.push({
        wx: r.wx,
        alt: Math.min(315, r.alt + 84),
        text: 'FEVER! 2×',
        subText: bonusTime > 0 ? `+${bonusTime}s  ·  +${ignitionPts} PTS` : `+${ignitionPts} PTS`,
        color: '#54ffaf',
        age: 0,
        duration: 1.25,
        scale: 38,
      });
    }
  }

  private detonateStar(s: StarEntity): void {
    s.state = 'exploded';
    const record = this.chains.get(s.chainId);
    const bonusRad = record?.perfectHit ? WHEELIE_CONFIG.FIREWORK.perfectChainBonus : 0;

    // Trigger neighbors sequentially and link them with electric energy arcs!
    const triggered = propagateStarChain(s, bonusRad, this.stars);
    if (triggered.length > 0 && !this.save.reducedMotion) {
      const beamColor =
        s.type === 'blast'
          ? '#ff7062'
          : s.type === 'rainbow'
            ? '#ffd34e'
            : s.type === 'blue'
              ? '#4ebfff'
              : '#54ffaf';
      for (const t of triggered) {
        this.chainBeams.push({
          wx1: s.wx,
          alt1: s.alt,
          wx2: t.wx,
          alt2: t.alt,
          color: beamColor,
          age: 0,
          duration: 0.28,
          seed: s.id * 17 + t.id * 31,
        });
      }
    }

    const pickup = this.phase !== 'tutorial' ? this.powers.collect(s.type) : undefined;
    if (pickup) {
      this.callouts.push({ text: pickup, wx: s.wx, alt: Math.max(95, s.alt - 64),
        age: 0, duration: 1.1, scale: 22, color: '#fff0c5' });
    }
    if (s.type === 'blast' || s.type === 'rainbow' || s.type === 'diamond') {
      this.audio.playJackpotBurst();
      this.triggerHitStop(s.type === 'blast' ? 0.048 : 0.032);
      this.triggerZoomPunch(s.type === 'blast' ? 0.052 : 0.034);
      this.vibrate(s.type === 'blast' ? [20, 14, 30] : 20);
    }

    // Spawn flying comet orb toward the top-left score counter
    if (!this.save.reducedMotion && this.phase !== 'title' && this.scoreOrbs.length < 36) {
      const startX = worldToScreenX(this.cam, s.wx, this.bike.worldX);
      const startY = worldToScreenY(this.cam, s.alt);
      if (Number.isFinite(startX) && Number.isFinite(startY)) {
        const endX = 62;
        const endY = 30;
        const orbColor =
          s.type === 'rainbow' || s.type === 'diamond'
            ? '#63eaff'
            : s.type === 'blast'
              ? '#ff604e'
              : s.type === 'blue'
                ? '#4ebfff'
                : s.type === 'white'
                  ? '#ffffff'
                  : '#ffd34e';
        this.scoreOrbs.push({
          startX,
          startY,
          ctrlX: (startX + endX) * 0.42 + (Math.random() - 0.5) * 90,
          ctrlY: Math.min(startY, endY) - 40 - Math.random() * 60,
          endX,
          endY,
          color: orbColor,
          age: 0,
          duration: 0.46 + Math.min(0.2, Math.hypot(startX - endX, startY - endY) / 2200),
          size: s.type === 'gold' ? 4.2 : 5.8,
        });
      }
    }
    const pattern: FireworkPattern =
      s.type === 'blast' ? 'coral' :
      s.type === 'rainbow'
        ? 'rainbow'
        : s.type === 'blue'
          ? 'turquoise'
          : s.type === 'white'
            ? 'double-ring'
            : s.chainOrder % 3 === 1
              ? 'coral'
              : s.chainOrder % 3 === 2
                ? 'turquoise'
                : 'chrysanthemum';

    this.spawnBurstVisuals(
      s.wx,
      s.alt,
      pattern,
      s.type === 'blast' ? 180 : s.type === 'rainbow' ? 78 : s.type === 'blue' ? 70 : s.type === 'white' ? 66 : 58,
      0.85 + Math.min(0.6, s.chainOrder * 0.12),
      false,
    );

    this.audio.playChainStarNote(s.chainOrder);
    this.audio.playFireworkBurst(0.65, s.chainOrder >= 2);
    this.triggerShake(Math.min(7.5, 2.5 + s.chainOrder * 0.65), 0.12);

    if (record) {
      record.count++;
      record.lastWx = s.wx;
      record.lastAlt = s.alt;
      record.settleTimer = 0.42;
      if (s.type === 'rainbow') record.bestPattern = 'rainbow';
      else if (record.count >= 5) record.bestPattern = pattern;

      const pts = Math.round(s.value * record.multiplier);
      record.points += pts;
      this.score += pts;

      if (record.count > this.bestChain) {
        this.bestChain = record.count;
        this.bestPatternThisRun = pattern;
      }
      if (record.count === 5 || record.count === 8) {
        this.audio.playChainClimax(record.count);
        this.triggerZoomPunch(record.count >= 8 ? 0.056 : 0.036);
        this.triggerHitStop(record.count >= 8 ? 0.048 : 0.03);
        this.vibrate(record.count >= 8 ? [24, 16, 36] : [18]);
      }
      if (record.count === 8 && !this.save.reducedMotion) this.slowMotion = 0.23;
      // One growing label per launch, rather than a stack of overlapping numbers.
      this.callouts = this.callouts.filter(c => c.launchId !== record.id);
      const label = record.perfectHit ? 'PERFECT!' : record.highWheelie ? 'HIGH RIDE!' :
        record.count >= 8 ? 'SKYLINE!' : record.count >= 5 ? 'BLOOM!' :
        record.rhythmSnap ? 'RHYTHM!' : '';
      const stars = record.count + (record.count === 1 ? ' STAR' : ' STARS');
      const bonusTag = record.rhythmSnap && (record.perfectHit || record.highWheelie || record.count >= 5) ? ' · RHYTHM' : '';
      this.callouts.push({
        launchId: record.id, wx: s.wx, alt: Math.min(330, s.alt + 52),
        text: label || stars,
        subText: (label ? stars + bonusTag + '  ·  ' : '') + '+' + record.points,
        color: record.perfectHit ? WHEELIE_CONFIG.COLORS.gold : record.count >= 5 ? '#54ffaf' : WHEELIE_CONFIG.COLORS.turquoiseLight,
        age: 0, duration: 0.95, scale: label ? 32 : 24,
      });
    }
    this.emitHud(false);
  }

  private settleChain(record: ChainRecord): void {
    record.settled = true;
    if (record.count > 0) {
      if (this.phase === 'tutorial') {
        if (this.tutorialStep <= 1) {
          this.preparePracticeShot(2);
        } else if (this.tutorialStep === 2) {
          this.save.tutorialDone = true;
          persistWheelieSave(this.save);
          // Use the exact same clean state and analytics boundary as Ride Again.
          this.startRun(true);
          return;
        }
      }
    } else {
      if (this.phase === 'tutorial') {
        this.preparePracticeShot(this.tutorialStep === 2 ? 2 : 0);
      }
    }

    this.emitHud(true);
  }

  private ensureUpcomingFormations(): void {
    const horizon = this.bike.worldX + Math.max(540, this.cam.lookaheadUnits + 340);
    while (this.groupIndex * 2 + 0.75 < this.duration && courseX(this.groupIndex * 2 + 0.75) < horizon) {
      const group = spawnCourseGroup(this.groupIndex++, this.nextStarId, this.rng);
      this.nextStarId = group.nextStarId;
      this.stars.push(...group.stars);
    }
  }

  private finishSession(): void {
    this.phase = 'gameover';
    const before = this.save.career;
    this.save.career = completeRide(before, this.getHudSnapshot(), this.day);
    this.earnedXp = this.save.career.xp - before.xp;
    this.save.board = recordRide(this.save.board, this.mode, {
      score: this.score, day: this.day, bestChain: this.bestChain,
      accuracy: this.getHudSnapshot().accuracy,
    });
    this.save.totalGames++;
    if (this.bestChain > this.save.bestChain) {
      this.save.bestChain = this.bestChain;
    }
    if (this.score > this.save.bestScore) {
      this.save.bestScore = this.score;
      this.isNewBest = true;
      this.audio.playBestCelebration();
    }
    persistWheelieSave(this.save);
    this.cb.onRunEnd({
      score: this.score,
      bestChain: this.bestChain,
      perfectHits: this.perfectHits,
      accuracy: this.launches > 0 ? Math.round((this.hits / this.launches) * 100) : 0,
      isNewBest: this.isNewBest,
    });
    this.emitHud(true);
  }

  private stepFixed(dt: number): void {
    this.timeSec += dt;

    if (this.phase === 'paused') return;

    // 1. Determine cruising target speed
    let targetSpeed = WHEELIE_CONFIG.BIKE.baseCruiseSpeed * 0.72;
    if (this.phase === 'playing') {
      this.elapsedSec += dt;
      if (this.powers.step(dt)) this.audio.playFeverBeat(Math.round(this.powers.feverLeft * 4));
      targetSpeed = getCruiseSpeed(this.elapsedSec);
      if (this.elapsedSec >= this.duration) {
        this.elapsedSec = this.duration;
        this.phase = 'finale';
        this.finaleTimer = WHEELIE_CONFIG.TIMINGS.finaleDurationSec;
        this.finaleShotTimer = 0.25;
        // Honour releases made before the buzzer, without firing an uncommitted hold.
        this.bike.holding = false;
        if (this.bike.queuedInput === 'held') this.bike.queuedInput = 'none';
        this.input?.releaseAll();
        this.emitHud(true);
      }
    } else if (this.phase === 'tutorial') {
      targetSpeed = 104;
    } else if (this.phase === 'finale') {
      this.finaleTimer -= dt;
      targetSpeed = Math.max(0, lerp(110, 0, 1 - this.finaleTimer / WHEELIE_CONFIG.TIMINGS.finaleDurationSec));
      this.finaleShotTimer -= dt;
      if (this.finaleShotTimer <= 0 && this.finaleTimer > 0.65) {
        this.finaleShotTimer = 0.42;
        const fx = this.bike.worldX + 90 + (Math.random() - 0.5) * 180;
        const fa = 165 + Math.random() * 145;
        this.spawnBurstVisuals(fx, fa, this.bestPatternThisRun, 68 + Math.random() * 24, 1.0, false);
        this.audio.playFireworkBurst(0.55, false);
      }
      if (this.finaleTimer <= 0 && this.rockets.length === 0) {
        this.finishSession();
      }
    } else if (this.phase === 'gameover') {
      targetSpeed = 0;
    }

    // 2. Step motorcycle wheelie physics & suspension
    const allowLaunch = this.phase === 'playing' || this.phase === 'tutorial' || this.phase === 'finale';
    const { impact, maxChargeJustReached } = stepMotorcycle(this.bike, dt, targetSpeed, {
      allowLaunch,
      reducedMotion: this.save.reducedMotion,
    });
    if (maxChargeJustReached) {
      this.audio.playMaxChargePulse();
    }
    if (impact) {
      this.launchRocket(impact, false);
    }

    // Front wheel ambient sparks while actively charging a wheelie
    if (this.bike.holding && this.bike.charge > 0.16 && Math.random() < (0.28 + this.bike.charge * 0.45) * (dt * 60)) {
      const fwx = this.bike.worldX + Math.cos(this.bike.angle) * WHEELIE_CONFIG.BIKE.wheelbase;
      const falt =
        WHEELIE_CONFIG.BIKE.rearWheelRadius + Math.sin(this.bike.angle) * WHEELIE_CONFIG.BIKE.wheelbase;
      const ang = Math.random() * Math.PI * 2;
      this.particles.spawn({
        kind: 'dot',
        wx: fwx + Math.cos(ang) * 26,
        alt: falt + Math.sin(ang) * 26,
        vx: -this.bike.speed * 0.4 + Math.cos(ang) * 16,
        vy: Math.sin(ang) * 18 + 16,
        life: 0.22 + Math.random() * 0.18,
        size: 1.8 + this.bike.charge * 1.4,
        color: this.bike.chargeStage === 4 ? WHEELIE_CONFIG.COLORS.cream : WHEELIE_CONFIG.COLORS.gold,
      });
    }

    // 3. Step Verlet cloth scarf pinned to rider collar
    const anchors = getBikeAnchors(this.bike);
    const collar = getRiderCollarPosition(this.bike, anchors);
    stepScarf(
      this.bike.scarf,
      collar.x,
      collar.y,
      this.bike.speed,
      this.bike.angVel,
      this.timeSec,
      dt,
      this.save.reducedMotion,
    );

    // 4. Title screen gentle ambient decorative shells
    if (this.phase === 'title') {
      this.titleFireworkTimer -= dt;
      if (this.titleFireworkTimer <= 0) {
        this.titleFireworkTimer = 2.1 + Math.random() * 1.8;
        const fx = this.bike.worldX + 200 + Math.random() * 200;
        const fa = 165 + Math.random() * 125;
        const p = PATTERN_CYCLE[Math.floor(Math.random() * 3)];
        this.spawnBurstVisuals(fx, fa, p, 62 + Math.random() * 20, 0.72, false);
      }
      // Keep welcoming diamond cluster parked gently ahead of rider on title!
      for (const s of this.stars) {
        s.wx += this.bike.speed * dt;
      }
    }

    // Park a practice target while reading the prompt. A miss replaces the entire
    // formation in settleChain, so repeated attempts cannot accumulate ghost stars.
    if (this.phase === 'tutorial' && !this.bike.holding && !this.bike.returning && !this.chains.size) {
      for (const star of this.stars) star.wx += this.bike.speed * dt;
    }
    for (let i = this.stars.length - 1; i >= 0; i--) {
      const s = this.stars[i];
      if (s.state === 'alive') {
        s.alt = this.save.reducedMotion ? s.baseAlt : starHeight(s, this.timeSec);
        s.rotation = this.save.reducedMotion ? 0 : Math.sin(this.timeSec * 1.4 + s.bobPhase) * 0.08;
        if (s.wx < this.bike.worldX - 180) {
          s.state = 'expired';
        }
      } else if (s.state === 'queued') {
        s.queueTimer -= dt;
        if (s.queueTimer <= 0) {
          this.detonateStar(s);
        }
      }
    }
    this.stars = this.stars.filter((s) => s.state !== 'exploded' && s.state !== 'expired');

    if (this.phase === 'playing') {
      this.ensureUpcomingFormations();
    }

    // 6. Step rockets upward vertically from exact road contact X
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.elapsed += dt;
      const u = clamp(r.elapsed / Math.max(0.05, r.duration), 0, 1);
      // Fast snap off asphalt decelerating smoothly right into anticipation pop
      const easeOut = 1 - Math.pow(1 - u, 2.35);
      r.alt = lerp(6, r.targetAlt, easeOut);
      r.anticipating = u > 0.86;
      r.trail.push({ wx: r.wx, alt: r.alt, age: 0 });
      if (r.trail.length > 26) r.trail.shift();

      if (u >= 1) {
        this.detonateRocket(r);
        this.rockets.splice(i, 1);
      }
    }

    // 7. Settle active chains cleanly once queued stars finish exploding
    for (const [id, rec] of this.chains.entries()) {
      if (rec.settled) continue;
      const hasPendingRocket = this.rockets.some((rk) => rk.id === id);
      const hasQueuedStar = this.stars.some((st) => st.state === 'queued' && st.chainId === id);
      if (!hasPendingRocket && !hasQueuedStar) {
        rec.settleTimer -= dt;
        if (rec.settleTimer <= 0) {
          this.settleChain(rec);
          this.chains.delete(id);
        }
      }
    }

    // 8. Step visuals (bursts, shockwaves, callouts, lights, particles, shake)
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      this.bursts[i].age += dt;
      if (this.bursts[i].age >= this.bursts[i].duration) this.bursts.splice(i, 1);
    }
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      this.shockwaves[i].age += dt;
      if (this.shockwaves[i].age >= this.shockwaves[i].duration) this.shockwaves.splice(i, 1);
    }
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      this.callouts[i].age += dt;
      if (this.callouts[i].age >= this.callouts[i].duration) this.callouts.splice(i, 1);
    }
    for (let i = this.lights.length - 1; i >= 0; i--) {
      this.lights[i].age += dt;
      if (this.lights[i].age >= this.lights[i].duration) this.lights.splice(i, 1);
    }
    for (let i = this.chainBeams.length - 1; i >= 0; i--) {
      this.chainBeams[i].age += dt;
      if (this.chainBeams[i].age >= this.chainBeams[i].duration) this.chainBeams.splice(i, 1);
    }
    for (let i = this.scoreOrbs.length - 1; i >= 0; i--) {
      this.scoreOrbs[i].age += dt;
      if (this.scoreOrbs[i].age >= this.scoreOrbs[i].duration) {
        this.scoreOrbs.splice(i, 1);
        this.scorePulse++;
      }
    }

    this.particles.step(dt);

    if (this.zoomPunch > 0.0001 || Math.abs(this.zoomVel) > 0.0001) {
      const spring = -this.zoomPunch * 180;
      const damp = -this.zoomVel * 20;
      this.zoomVel += (spring + damp) * dt;
      this.zoomPunch += this.zoomVel * dt;
      if (this.zoomPunch < 0) {
        this.zoomPunch = 0;
        this.zoomVel = 0;
      }
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer <= 0) this.shakeMag = 0;
    }

    // 9. Update continuous engine + charge harmonic synthesizer
    this.audio.updateContinuous({
      active: this.phase === 'playing' || this.phase === 'tutorial' || this.phase === 'finale',
      holding: this.bike.holding,
      charge: this.bike.charge,
      speedRatio: clamp((this.bike.speed - 90) / 90, 0, 1),
    });

    if (this.phase === 'playing') {
      this.emitHud(false);
    }
  }

  private renderFrame(): void {
    const ctx = this.ctx;
    this.cam = computeCamera(this.cssW, this.cssH, window.devicePixelRatio || 1, this.bike.worldX, this.getDprCap());
    const cam = this.cam;

    ctx.save();
    ctx.setTransform(cam.dpr, 0, 0, cam.dpr, 0, 0);

    // Subtle damped screen shake
    if (this.shakeTimer > 0 && this.save.screenShake && !this.save.reducedMotion) {
      const f = this.shakeTimer * 8;
      ctx.translate(
        Math.sin(this.timeSec * 67) * this.shakeMag * Math.min(1, f),
        Math.cos(this.timeSec * 53) * this.shakeMag * 0.7 * Math.min(1, f),
      );
    }

    // Subtle impact zoom-punch centered smoothly inside sky band (strictly zooms in, zero border flash!)
    if (this.zoomPunch > 0.0005 && !this.save.reducedMotion) {
      const cx = cam.width * 0.5;
      const cy = cam.roadY * 0.5;
      ctx.translate(cx, cy);
      ctx.scale(1 + this.zoomPunch, 1 + this.zoomPunch);
      ctx.translate(-cx, -cy);
    }

    // 1. Background midnight sky + sunset coral band + domed parallax city + dashed asphalt road
    this.background.render(ctx, cam, this.bike.worldX, this.timeSec, this.lights, this.save.reducedMotion, this.save.career.route);
    if (this.powers.feverLeft > 0 && this.phase === 'playing') {
      renderFever(ctx, cam, this.timeSec, this.save.reducedMotion);
    }

    // 2. Prediction indicator + stars (dry-run BFS chain preview highlights target clusters!)
    const showPrediction =
      (this.phase === 'playing' || this.phase === 'tutorial') && (this.bike.holding || this.bike.returning);
    let prediction: BurstPrediction | null = null;
    if (showPrediction) {
      prediction = predictBurst(this.bike, this.stars, this.save.reducedMotion ? undefined : this.timeSec,
        this.powers.magnetLeft > 0 ? MAGNET_RANGE : 0);
      if (prediction.projectedChainCount > this.prevTargetLockCount && this.bike.holding) {
        this.audio.playTargetLockCue(prediction.projectedChainCount, prediction.projectedPerfect);
        this.vibrate(prediction.projectedPerfect ? 12 : 6);
      }
      this.prevTargetLockCount = prediction.projectedChainCount;
    } else {
      this.prevTargetLockCount = 0;
    }

    renderStarsAndPrediction(
      ctx,
      cam,
      this.bike.worldX,
      this.stars,
      prediction,
      showPrediction,
      this.timeSec,
      this.glows,
      this.save.reducedMotion,
    );

    // 3. Firework vertical rockets + electric chain lightning arcs + tapered starbursts + pooled sparks
    renderRockets(ctx, cam, this.bike.worldX, this.rockets, this.glows);
    if (this.chainBeams.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const b of this.chainBeams) {
        const u = clamp(b.age / b.duration, 0, 1);
        const alpha = 1 - u * u;
        const x1 = worldToScreenX(cam, b.wx1, this.bike.worldX);
        const y1 = worldToScreenY(cam, b.alt1);
        const x2 = worldToScreenX(cam, b.wx2, this.bike.worldX);
        const y2 = worldToScreenY(cam, b.alt2);
        const mx = (x1 + x2) * 0.5;
        const my = (y1 + y2) * 0.5;
        const len = Math.max(1, Math.hypot(x2 - x1, y2 - y1));
        const nx = -(y2 - y1) / len;
        const ny = (x2 - x1) / len;
        const jitter = Math.sin(b.seed + u * 22) * 9 * cam.scale * (1 - u);

        // Outer neon aura stroke
        ctx.globalAlpha = alpha * 0.55;
        ctx.strokeStyle = b.color;
        ctx.lineWidth = Math.max(2.5, (8.5 - u * 4.5) * cam.scale);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(mx + nx * jitter, my + ny * jitter);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        // Crisp bright white lightning core
        ctx.globalAlpha = alpha * 0.95;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(1.2, (3.2 - u * 1.8) * cam.scale);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(mx + nx * jitter, my + ny * jitter);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.restore();
    }
    renderBursts(ctx, cam, this.bike.worldX, this.bursts, this.shockwaves, this.glows);
    renderParticles(ctx, cam, this.bike.worldX, this.particles);

    // 4. Grounded soft contact shadow under motorcycle tires
    const rr = WHEELIE_CONFIG.BIKE.rearWheelRadius;
    const frontX = worldToScreenX(
      cam,
      this.bike.worldX + Math.cos(this.bike.angle) * WHEELIE_CONFIG.BIKE.wheelbase,
      this.bike.worldX,
    );
    ctx.fillStyle = 'rgba(2, 5, 14, 0.55)';
    ctx.beginPath();
    ctx.ellipse(cam.bikeScreenX, cam.roadY + 2 * cam.scale, 28 * cam.scale, 4 * cam.scale, 0, 0, Math.PI * 2);
    ctx.fill();
    if (this.bike.angle < 0.45) {
      ctx.globalAlpha = Math.max(0.15, 1 - this.bike.angle / 0.45);
      ctx.beginPath();
      ctx.ellipse(frontX, cam.roadY + 2 * cam.scale, 24 * cam.scale, 3.6 * cam.scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Active dynamic rim tint color from nearest bright firework explosion
    let rimTint: string | null = null;
    if (this.lights.length > 0 && !this.save.reducedMotion) {
      const latest = this.lights[this.lights.length - 1];
      if (latest.age < 0.28) rimTint = latest.color;
    }

    // 5. Articulated retro motorcycle + rider pivoting accurately around rear wheel axle,
    // seated firmly slightly into the dark asphalt line!
    const anchors = getBikeAnchors(this.bike);
    const axleScreenY = worldToScreenY(cam, rr - 3 - this.bike.rearCompression * 3);
    ctx.save();
    ctx.translate(cam.bikeScreenX, axleScreenY);
    ctx.scale(cam.scale, cam.scale);
    ctx.rotate(-this.bike.angle); // negative angle rotates nose UP in Canvas Y-down space
    const paint = bikes[this.save.career.bike].colors;
    renderMotorcycleBackAndFrame(ctx, this.bike, anchors, this.glows, rimTint, paint);
    renderRider(ctx, this.bike, anchors, rimTint, paint);
    ctx.restore();

    // 6. Bold golden tire landing starburst splash on exact front contact point (RELEASE panel!)
    if (this.bike.landingFlash > 0) {
      const contactScreenX = worldToScreenX(cam, getFrontContactWorldX(this.bike), this.bike.worldX);
      renderLandingStarburst(ctx, contactScreenX, cam.roadY, cam.scale, this.bike.landingFlash / 0.28, this.glows);
    }

    // 7. Flying score comet orbs homing into top-left score readout
    if (this.scoreOrbs.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const orb of this.scoreOrbs) {
        const t = clamp(orb.age / orb.duration, 0, 1);
        const inv = 1 - t;
        const x = inv * inv * orb.startX + 2 * inv * t * orb.ctrlX + t * t * orb.endX;
        const y = inv * inv * orb.startY + 2 * inv * t * orb.ctrlY + t * t * orb.endY;
        const pt = Math.max(0, t - 0.08);
        const pinv = 1 - pt;
        const px = pinv * pinv * orb.startX + 2 * pinv * pt * orb.ctrlX + pt * pt * orb.endX;
        const py = pinv * pinv * orb.startY + 2 * pinv * pt * orb.ctrlY + pt * pt * orb.endY;
        ctx.globalAlpha = t > 0.85 ? (1 - t) / 0.15 : 0.9;
        ctx.strokeStyle = orb.color;
        ctx.lineWidth = orb.size * 0.9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, orb.size * 0.55, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 8. Arcade floating callouts (`5×`, `PERFECT!`, `CHAIN!`) & diegetic tutorial cue
    renderCallouts(ctx, cam, this.bike.worldX, this.callouts, this.fontFamily);
    if (this.phase === 'tutorial' && !this.bike.returning && !this.chains.size) {
      renderTutorialCue(ctx, cam, this.tutorialStep, this.bike.holding, !!prediction?.projectedChainCount, this.fontFamily);
    }

    ctx.restore();
  }

  private loop = (ts: number): void => {
    if (this.disposed) return;
    const rawDtMs = Math.max(0, ts - this.lastTs);
    this.lastTs = ts;
    const rawDt = Math.min(WHEELIE_CONFIG.MAX_FRAME_DT, rawDtMs / 1000);

    // Lightweight adaptive quality step-down on sustained low FPS phones
    if (rawDtMs > 0 && rawDtMs < 120) {
      this.emaFrameMs = this.emaFrameMs * 0.94 + rawDtMs * 0.06;
      this.perfSampleFrames++;
      if (this.save.quality === 'auto' && this.perfSampleFrames > 150) {
        if (this.emaFrameMs > 28 && this.quality === 'high') {
          this.quality = 'medium';
          this.particles.setBudget(WHEELIE_CONFIG.PARTICLES.medium);
          this.perfSampleFrames = 0;
        } else if (this.emaFrameMs > 34 && this.quality === 'medium') {
          this.quality = 'low';
          this.particles.setBudget(WHEELIE_CONFIG.PARTICLES.low);
          this.perfSampleFrames = 0;
        }
      }
    }

    if (!document.hidden && this.phase !== 'paused') {
      // Crisp hit-stop impact freeze frame (input immediately clears it so controls stay instantaneous!)
      if (this.hitStopTimer > 0 && !this.bike.holding && !this.save.reducedMotion) {
        this.hitStopTimer = Math.max(0, this.hitStopTimer - rawDt);
        this.renderFrame();
        this.rafId = requestAnimationFrame(this.loop);
        return;
      }
      // Brief slow-motion accent after a major chain. Input immediately restores full speed.
      const slow = this.slowMotion > 0 && !this.bike.holding && !this.save.reducedMotion;
      this.slowMotion = Math.max(0, this.slowMotion - rawDt);
      this.accumulator += slow ? rawDt * 0.5 : rawDt;
      const fixed = WHEELIE_CONFIG.FIXED_DT;
      let steps = 0;
      while (this.accumulator >= fixed && steps < 8) {
        this.stepFixed(fixed);
        this.accumulator -= fixed;
        steps++;
      }
      if (steps >= 8) this.accumulator = 0;
    }

    this.renderFrame();
    this.rafId = requestAnimationFrame(this.loop);
  };

  public getHudSnapshot(): WheelieBloomHudSnapshot {
    const timeLeft = Math.max(0, Math.ceil(this.duration - this.elapsedSec));
    const accuracy = this.launches > 0 ? Math.round((this.hits / this.launches) * 100) : 0;
    return {
      phase: this.phase,
      seed: this.seed,
      mode: this.mode,
      rival: this.rival,
      board: this.save.board,
      day: this.day,
      earnedXp: this.earnedXp,
      career: this.save.career,
      fever: this.powers.energy,
      feverLeft: Math.ceil(this.powers.feverLeft),
      fevers: this.powers.fevers,
      magnetLeft: Math.ceil(this.powers.magnetLeft),
      bonusSeconds: this.powers.bonusSeconds,
      scorePulse: this.scorePulse,
      rhythmStreak: this.rhythmStreak,
      diamonds: this.powers.diamonds,
      finale: this.elapsedSec >= 50,
      score: this.score,
      bestScore: this.save.bestScore,
      isNewBest: this.isNewBest,
      timeLeft,
      comboCount: this.comboCount,
      multiplier: getComboMultiplier(this.comboCount),
      bestChain: this.bestChain,
      perfectHits: this.perfectHits,
      accuracy,
      launches: this.launches,
      hits: this.hits,
      totalGames: this.save.totalGames,
      muted: this.save.muted,
      reducedMotion: this.save.reducedMotion,
      screenShake: this.save.screenShake,
      quality: this.quality,
      tutorialStep: this.tutorialStep,
    };
  }

  private emitHud(force: boolean): void {
    const snap = this.getHudSnapshot();
    const hash = `${snap.fever}|${snap.feverLeft}|${snap.magnetLeft}|${snap.diamonds}|${snap.finale}|${snap.phase}|${snap.score}|${snap.scorePulse}|${snap.rhythmStreak}|${snap.timeLeft}|${snap.comboCount}|${snap.muted}|${snap.reducedMotion}|${snap.screenShake}|${snap.quality}|${snap.tutorialStep}|${snap.launches}|${snap.hits}|${snap.perfectHits}`;
    if (!force && hash === this.lastHudHash) return;
    this.lastHudHash = hash;
    this.cb.onHudUpdate(snap);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.input?.dispose();
    this.resizeObserver?.disconnect();
    this.audio.dispose();
  }
}
