import Phaser from 'phaser';
import { GAME_CONFIG, type JellySkin, type EnvironmentTheme } from '../config';
import { audioManager } from '../audio';
import { eventBridge } from '../events';
import { loadProgress, updateAfterRun } from '../progress';
import { triggerHaptic } from '@/lib/haptics';

interface Obstacle {
  x: number;
  baseX: number;
  z: number;
  width: number;
  height: number; // barrier = ~30 (jumpable), block/mover = ~92 (dodgeable)
  kind: 'barrier' | 'block' | 'mover';
  moveAmp: number;
  moveSpeed: number;
  phase: number;
  cleared: boolean;
  closeCallAwarded: boolean;
}

interface DiamondItem {
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

interface TrackSegment {
  zStart: number;
  zEnd: number;
  width: number;
  isGap: boolean;
  hasBooster: boolean;
  boosterX: number;
  boosterHalfW: number;
  boosterHit: boolean;
  hasBonusPad: boolean;
  bonusPadX: number;
  bonusPadHit: boolean;
  diamonds: DiamondItem[];
  obstacles: Obstacle[];
}

interface Pillar {
  x: number;
  z: number;
  width: number;
  height: number;
}

interface SpeedParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  alpha: number;
  color: number;
  size: number;
}

interface FloatingTextItem {
  x: number;
  y: number;
  z: number;
  text: string;
  color: string;
  alpha: number;
  scale: number;
  vy: number;
}

interface Shockwave {
  x: number;
  z: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: number;
}

interface ProjectedPoint {
  x: number;
  y: number;
  scale: number;
  relZ: number;
}

const NEAR_CLIP_REL_Z = 58;
const PILLAR_CLIP_REL_Z = 95;
const FEVER_THRESHOLD = 4;
const TEXT_POOL_SIZE = 16;

export class GameScene extends Phaser.Scene {
  // Game state flags
  private isPlaying = false;
  private isPaused = false;
  private isDead = false;
  private runTimeSec = 0;

  // Jelly 3D position & physics
  private jellyX = 0;
  private jellyY = 0;
  private jellyZ = 0;
  private prevJellyZ = 0;
  private jellyTargetX = 0;
  private jellyVY = 0;
  private forwardSpeed: number = GAME_CONFIG.BASE_SPEED;

  // Air, boost, slam & combo state
  private isAirborne = false;
  private isSlamming = false;
  private isManualAir = false;
  private canLand = false;
  private isBoosting = false;
  private boostTimer = 0;
  private boostStreak = 0;
  private bestRunStreak = 0;
  private feverTimer = 0;
  private totalBoosts = 0;
  private closeCalls = 0;
  private squashFactor = 1;
  private stretchFactor = 1;
  private deathReason = 'Fell into Chasm';

  // Coyote time & jump buffer
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private lastEdgeScrapeTime = 0;
  private lastGroundPadLeftZ = -9999;

  // Input state & cached keyboard bindings (never recreated in update)
  private isDragging = false;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private pointerDownTime = 0;
  private pointerMaxMove = 0;
  private dragStartX = 0;
  private dragStartJellyX = 0;

  private keyLeft?: Phaser.Input.Keyboard.Key;
  private keyRight?: Phaser.Input.Keyboard.Key;
  private keyUp?: Phaser.Input.Keyboard.Key;
  private keyDown?: Phaser.Input.Keyboard.Key;
  private keyA?: Phaser.Input.Keyboard.Key;
  private keyD?: Phaser.Input.Keyboard.Key;
  private keyW?: Phaser.Input.Keyboard.Key;
  private keyS?: Phaser.Input.Keyboard.Key;
  private keySpace?: Phaser.Input.Keyboard.Key;
  private keyEsc?: Phaser.Input.Keyboard.Key;

  // Level generation
  private segments: TrackSegment[] = [];
  private furthestZ = 0;
  private lastBoosterX = 0;
  private patternIndex = 0;
  private pillars: Pillar[] = [];

  // Score & progression
  private diamondsCollected = 0;
  private totalDiamonds = 0;
  private distanceMeters = 0;
  private nextMilestone = 100;

  // Theme & visuals
  private currentThemeIndex = 0;
  private currentTheme: EnvironmentTheme = GAME_CONFIG.THEMES[0];
  private currentSkyTop: number = GAME_CONFIG.THEMES[0].skyTop;
  private currentSkyBottom: number = GAME_CONFIG.THEMES[0].skyBottom;
  private currentTrackColor: number = GAME_CONFIG.THEMES[0].trackColor;
  private currentTrackEdge: number = GAME_CONFIG.THEMES[0].trackEdgeColor;
  private currentPillarColor: number = GAME_CONFIG.THEMES[0].pillarColor;

  private bgGraphics!: Phaser.GameObjects.Graphics;
  private worldGraphics!: Phaser.GameObjects.Graphics;
  private uiGraphics!: Phaser.GameObjects.Graphics;
  private textPool: Phaser.GameObjects.Text[] = [];

  private particles: SpeedParticle[] = [];
  private floatingTexts: FloatingTextItem[] = [];
  private shockwaves: Shockwave[] = [];
  private diamondRotation = 0;
  private screenFlashAlpha = 0;

  // Chase camera
  private camX = 0;
  private camY = GAME_CONFIG.CAMERA_HEIGHT;
  private camZ = -GAME_CONFIG.CAMERA_DISTANCE;
  private camFOV = GAME_CONFIG.FOV;

  // Active Skin
  private selectedSkin: JellySkin = GAME_CONFIG.JELLY_SKINS[0];
  private rainbowHue = 0;

  // Event cleanup handlers
  private unsubUICommand?: () => void;
  private winPointerUpHandler?: () => void;
  private visibilityHandler?: () => void;

  constructor() {
    super({ key: 'GameScene' });
  }

  create() {
    this.loadSkin();

    this.bgGraphics = this.add.graphics().setDepth(-10);
    this.worldGraphics = this.add.graphics().setDepth(5);
    this.uiGraphics = this.add.graphics().setDepth(20);

    // Pre-allocate pooled Phaser Text objects for crisp world-space popups
    this.textPool = [];
    for (let i = 0; i < TEXT_POOL_SIZE; i++) {
      const txt = this.add
        .text(0, 0, '', {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#00f0ff',
          stroke: '#041018',
          strokeThickness: 4,
        })
        .setOrigin(0.5)
        .setDepth(25)
        .setVisible(false);
      this.textPool.push(txt);
    }

    // Cache keyboard keys once with enableCapture=false so UI modals & Space menu launch never get blocked
    if (this.input.keyboard) {
      this.keyLeft = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT, false);
      this.keyRight = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT, false);
      this.keyUp = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.UP, false);
      this.keyDown = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN, false);
      this.keyA = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.A, false);
      this.keyD = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.D, false);
      this.keyW = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.W, false);
      this.keyS = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.S, false);
      this.keySpace = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE, false);
      this.keyEsc = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.ESC, false);

      this.keyEsc.on('down', () => this.onPause());
      this.keySpace.on('down', () => this.requestJump());
      this.keyUp.on('down', () => this.requestJump());
      this.keyW.on('down', () => this.requestJump());
      this.keyDown.on('down', () => this.requestSlam());
      this.keyS.on('down', () => this.requestSlam());
    }

    this.resetWorld();

    // Pointer & touch gesture controls (steer by drag, jump by quick tap, slam by down flick)
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => this.onPointerDown(pointer));
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => this.onPointerMove(pointer));
    this.input.on('pointerup', (pointer: Phaser.Input.Pointer) => this.onPointerUp(pointer));
    this.input.on('gameout', () => {
      this.isDragging = false;
    });

    this.winPointerUpHandler = () => {
      this.isDragging = false;
    };
    window.addEventListener('pointerup', this.winPointerUpHandler);
    window.addEventListener('pointercancel', this.winPointerUpHandler);

    this.unsubUICommand = eventBridge.onUICommand((cmd) => {
      switch (cmd.type) {
        case 'startGame':
          this.startGame();
          break;
        case 'restartGame':
          this.restartGame();
          break;
        case 'pauseGame':
          this.onPause();
          break;
        case 'resumeGame':
          this.onResume();
          break;
        case 'selectSkin':
          this.loadSkin(cmd.skinId);
          break;
        case 'toggleMute':
          audioManager.toggleMute();
          break;
      }
    });

    this.visibilityHandler = () => {
      if (document.hidden && this.isPlaying && !this.isPaused) {
        this.onPause();
      }
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanupListeners());
    this.events.once(Phaser.Scenes.Events.DESTROY, () => this.cleanupListeners());

    eventBridge.emitGameEvent({ type: 'ready' });
  }

  private cleanupListeners() {
    this.unsubUICommand?.();
    if (this.winPointerUpHandler) {
      window.removeEventListener('pointerup', this.winPointerUpHandler);
      window.removeEventListener('pointercancel', this.winPointerUpHandler);
    }
    if (this.visibilityHandler) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
    }
  }

  private loadSkin(skinId?: string) {
    const progress = loadProgress();
    const id = skinId || progress.selectedSkin;
    this.selectedSkin =
      GAME_CONFIG.JELLY_SKINS.find((s) => s.id === id) || GAME_CONFIG.JELLY_SKINS[0];
    this.totalDiamonds = progress.totalDiamonds;
  }

  private resetWorld() {
    this.segments = [];
    this.pillars = [];
    this.particles = [];
    this.floatingTexts = [];
    this.shockwaves = [];
    this.hideAllPooledText();

    this.jellyX = 0;
    this.jellyY = 0;
    this.jellyZ = 0;
    this.prevJellyZ = 0;
    this.jellyTargetX = 0;
    this.jellyVY = 0;
    this.forwardSpeed = GAME_CONFIG.BASE_SPEED;
    this.runTimeSec = 0;

    this.isAirborne = false;
    this.isSlamming = false;
    this.isManualAir = false;
    this.canLand = false;
    this.isBoosting = false;
    this.boostTimer = 0;
    this.boostStreak = 0;
    this.bestRunStreak = 0;
    this.feverTimer = 0;
    this.totalBoosts = 0;
    this.closeCalls = 0;
    this.squashFactor = 1;
    this.stretchFactor = 1;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.lastGroundPadLeftZ = -9999;
    this.lastBoosterX = 0;
    this.patternIndex = 0;
    this.deathReason = 'Fell into Chasm';

    this.diamondsCollected = 0;
    this.distanceMeters = 0;
    this.nextMilestone = 100;
    this.currentThemeIndex = 0;
    this.currentTheme = GAME_CONFIG.THEMES[0];
    this.screenFlashAlpha = 0;
    this.applyTheme(0, true);

    const trackW = GAME_CONFIG.TRACK_WIDTH_DEFAULT;

    // 1. Clean ~100m Warmup Runway: slalom + lead-in diamonds into centered booster, no obstacles before first jump
    const warmupDiamonds: DiamondItem[] = [];
    for (let z = 180; z <= 420; z += 60) {
      warmupDiamonds.push({ x: Math.sin((z - 180) * 0.015) * 65, y: 26, z, collected: false });
    }
    for (let z = 540; z <= 780; z += 60) {
      warmupDiamonds.push({ x: 0, y: 26, z, collected: false });
    }

    this.segments.push({
      zStart: -140,
      zEnd: 1000,
      width: trackW,
      isGap: false,
      hasBooster: true,
      boosterX: 0,
      boosterHalfW: GAME_CONFIG.BOOSTER_HALF_WIDTH_EARLY,
      boosterHit: false,
      hasBonusPad: false,
      bonusPadX: 0,
      bonusPadHit: false,
      diamonds: warmupDiamonds,
      obstacles: [],
    });

    this.furthestZ = 1000;
    this.spawnPillarsInRange(0, 2400);
    this.generateTrackAhead(this.jellyZ + GAME_CONFIG.VISIBLE_DISTANCE);
  }

  private spawnPillarsInRange(zFrom: number, zTo: number) {
    for (let pz = Math.ceil(zFrom / 200) * 200; pz < zTo; pz += 200) {
      this.pillars.push({
        x: -395 - (pz % 80),
        z: pz,
        width: 72,
        height: 250 + (pz % 110),
      });
      this.pillars.push({
        x: 395 + (pz % 80),
        z: pz,
        width: 72,
        height: 250 + (pz % 110),
      });
    }
  }

  private generateTrackAhead(targetZ: number) {
    while (this.furthestZ < targetZ) {
      const approxMeters = Math.floor(this.furthestZ / 10);

      // 1. Chasm gap between platforms
      const minGap = approxMeters < 250 ? 220 : GAME_CONFIG.GAP_LENGTH_MIN;
      const maxGap = approxMeters < 350 ? 290 : GAME_CONFIG.GAP_LENGTH_MAX;
      const gapLength = Phaser.Math.Between(minGap, maxGap);

      // Aerial sky diamond arc suspended over ~60% of chasms for mid-air reward
      const gapDiamonds: DiamondItem[] = [];
      if (Math.random() < 0.72) {
        const arcX = this.lastBoosterX;
        for (let i = 0; i < 3; i++) {
          const frac = (i + 1) / 4;
          const arcZ = this.furthestZ + gapLength * frac;
          const arcY = 85 + Math.sin(frac * Math.PI) * 58;
          gapDiamonds.push({ x: arcX, y: arcY, z: arcZ, collected: false });
        }
      }

      this.segments.push({
        zStart: this.furthestZ,
        zEnd: this.furthestZ + gapLength,
        width: GAME_CONFIG.TRACK_WIDTH_DEFAULT,
        isGap: true,
        hasBooster: false,
        boosterX: 0,
        boosterHalfW: 0,
        boosterHit: false,
        hasBonusPad: false,
        bonusPadX: 0,
        bonusPadHit: false,
        diamonds: gapDiamonds,
        obstacles: [],
      });
      this.furthestZ += gapLength;

      // 2. Solid Platform with structured pattern (prevents hands-off autopilot!)
      const segLen = Phaser.Math.Between(
        approxMeters < 350 ? 820 : GAME_CONFIG.SEGMENT_LENGTH_MIN,
        approxMeters < 350 ? 1120 : GAME_CONFIG.SEGMENT_LENGTH_MAX
      );
      const trackWidth =
        approxMeters >= 320 && this.patternIndex % 4 === 3
          ? Phaser.Math.Between(230, 265)
          : GAME_CONFIG.TRACK_WIDTH_DEFAULT;

      const boosterHalfW =
        approxMeters < 500
          ? GAME_CONFIG.BOOSTER_HALF_WIDTH_EARLY
          : GAME_CONFIG.BOOSTER_HALF_WIDTH_LATE;

      // Force alternating off-center boosters so player actively steers to hit pads
      const sideSign = this.patternIndex % 2 === 0 ? 1 : -1;
      const maxPadOffset = Math.max(40, trackWidth * 0.5 - boosterHalfW - 22);
      const boosterX =
        approxMeters < 180
          ? sideSign * Phaser.Math.Between(52, Math.round(maxPadOffset))
          : sideSign * Phaser.Math.Between(Math.round(maxPadOffset * 0.5), Math.round(maxPadOffset));
      this.lastBoosterX = boosterX;

      // Golden Hyper Pad appears occasionally on risky opposite side (400m+)
      const hasBonusPad = approxMeters >= 400 && this.patternIndex % 3 === 1 && trackWidth >= 280;
      const bonusPadX = -Math.sign(boosterX || 1) * Math.round(trackWidth * 0.5 - 52);

      // Build fair, readable hazard obstacles on platform
      const obstacles: Obstacle[] = [];
      const diamonds: DiamondItem[] = [];
      const safeStart = this.furthestZ + 220;
      const safeEnd = this.furthestZ + segLen - 220;

      if (safeEnd > safeStart + 120) {
        const pattern = this.patternIndex % 5;

        if (pattern === 0) {
          // Center Tall Block forcing Left/Right dodge + slalom diamonds around it
          const blockZ = Math.round((safeStart + safeEnd) * 0.5);
          obstacles.push({
            x: 0,
            baseX: 0,
            z: blockZ,
            width: 78,
            height: 92,
            kind: 'block',
            moveAmp: 0,
            moveSpeed: 0,
            phase: 0,
            cleared: false,
            closeCallAwarded: false,
          });
          const guideSide = Math.sign(boosterX || 1) * 78;
          for (let d = -2; d <= 2; d++) {
            diamonds.push({
              x: guideSide * (1 - Math.abs(d) * 0.12),
              y: 26,
              z: blockZ + d * 68,
              collected: false,
            });
          }
        } else if (pattern === 1) {
          // Partial-width Neon Hurdle (steer around the open lane OR jump over for bonus arch!)
          const barrierZ = Math.round((safeStart + safeEnd) * 0.48);
          const barrierW = Math.round(trackWidth * 0.48);
          const barrierX = -sideSign * Math.round(trackWidth * 0.16);
          obstacles.push({
            x: barrierX,
            baseX: barrierX,
            z: barrierZ,
            width: barrierW,
            height: 30,
            kind: 'barrier',
            moveAmp: 0,
            moveSpeed: 0,
            phase: 0,
            cleared: false,
            closeCallAwarded: false,
          });
          for (let d = -2; d <= 2; d++) {
            diamonds.push({
              x: barrierX,
              y: 92 - Math.abs(d) * 16,
              z: barrierZ + d * 36,
              collected: false,
            });
          }
        } else if (pattern === 2 && safeEnd - safeStart > 360) {
          // Twin Slalom Gates (offset block 1 -> opposite block 2)
          const z1 = safeStart + 90;
          const z2 = safeEnd - 90;
          const x1 = -sideSign * 55;
          const x2 = sideSign * 55;
          obstacles.push(
            {
              x: x1,
              baseX: x1,
              z: z1,
              width: 76,
              height: 92,
              kind: 'block',
              moveAmp: 0,
              moveSpeed: 0,
              phase: 0,
              cleared: false,
              closeCallAwarded: false,
            },
            {
              x: x2,
              baseX: x2,
              z: z2,
              width: 76,
              height: 92,
              kind: 'block',
              moveAmp: 0,
              moveSpeed: 0,
              phase: 0,
              cleared: false,
              closeCallAwarded: false,
            }
          );
          diamonds.push(
            { x: -x1, y: 26, z: z1, collected: false },
            { x: 0, y: 26, z: (z1 + z2) * 0.5, collected: false },
            { x: -x2, y: 26, z: z2, collected: false }
          );
        } else if (pattern === 3 && approxMeters >= 450) {
          // Moving Neon Sweeper Gate!
          const moveZ = Math.round((safeStart + safeEnd) * 0.5);
          const amp = Math.max(45, trackWidth * 0.5 - 52);
          obstacles.push({
            x: 0,
            baseX: 0,
            z: moveZ,
            width: 68,
            height: 92,
            kind: 'mover',
            moveAmp: amp,
            moveSpeed: 2.3 + Math.min(approxMeters / 1200, 1.4),
            phase: this.patternIndex * 1.1,
            cleared: false,
            closeCallAwarded: false,
          });
          for (let d = 0; d < 3; d++) {
            diamonds.push({
              x: boosterX * 0.7,
              y: 26,
              z: moveZ + (d + 1) * 70,
              collected: false,
            });
          }
        } else {
          // Classic S-curve diamond ribbon + side hurdle on half the track
          const halfZ = Math.round((safeStart + safeEnd) * 0.5);
          obstacles.push({
            x: -sideSign * 50,
            baseX: -sideSign * 50,
            z: halfZ,
            width: 110,
            height: 30,
            kind: 'barrier',
            moveAmp: 0,
            moveSpeed: 0,
            phase: 0,
            cleared: false,
            closeCallAwarded: false,
          });
          for (let d = 0; d < 5; d++) {
            diamonds.push({
              x: boosterX * (d / 4),
              y: 26,
              z: safeStart + d * 75,
              collected: false,
            });
          }
        }
      }

      this.segments.push({
        zStart: this.furthestZ,
        zEnd: this.furthestZ + segLen,
        width: trackWidth,
        isGap: false,
        hasBooster: true,
        boosterX,
        boosterHalfW,
        boosterHit: false,
        hasBonusPad,
        bonusPadX,
        bonusPadHit: false,
        diamonds,
        obstacles,
      });

      this.spawnPillarsInRange(this.furthestZ, this.furthestZ + segLen);
      this.furthestZ += segLen;
      this.patternIndex++;
    }

    const minZ = this.jellyZ - 500;
    this.segments = this.segments.filter((s) => s.zEnd > minZ);
    this.pillars = this.pillars.filter((p) => p.z > minZ);
  }

  private onPointerDown(pointer: Phaser.Input.Pointer) {
    // Never hijack clicks while Menu, Pause, or Game Over modal is up
    if (!this.isPlaying || this.isDead || this.isPaused) return;

    this.isDragging = true;
    this.pointerDownX = pointer.x;
    this.pointerDownY = pointer.y;
    this.pointerDownTime = performance.now();
    this.pointerMaxMove = 0;
    this.dragStartX = pointer.x;
    this.dragStartJellyX = this.jellyTargetX;
  }

  private onPointerMove(pointer: Phaser.Input.Pointer) {
    if (!this.isDragging || !this.isPlaying || this.isDead || this.isPaused) return;

    const moveDist = Math.hypot(pointer.x - this.pointerDownX, pointer.y - this.pointerDownY);
    if (moveDist > this.pointerMaxMove) this.pointerMaxMove = moveDist;

    // Quick downward swipe triggers Slam while airborne
    const dy = pointer.y - this.pointerDownY;
    const dtMs = performance.now() - this.pointerDownTime;
    if (this.isAirborne && !this.isSlamming && dy > 42 && dtMs < 260 && Math.abs(pointer.x - this.pointerDownX) < 40) {
      this.requestSlam();
      return;
    }

    const sensitivity =
      this.scale.width < 520
        ? GAME_CONFIG.DRAG_SENSITIVITY * 1.2
        : GAME_CONFIG.DRAG_SENSITIVITY;
    const deltaX = (pointer.x - this.dragStartX) * sensitivity;
    let target = this.dragStartJellyX + deltaX;

    const currentSeg = this.segments.find((s) => this.jellyZ >= s.zStart && this.jellyZ <= s.zEnd && !s.isGap);
    const halfW = (currentSeg ? currentSeg.width : GAME_CONFIG.TRACK_WIDTH_DEFAULT) * 0.5;
    if (Math.abs(target) > halfW - GAME_CONFIG.EDGE_RESISTANCE_ZONE) {
      const over = Math.abs(target) - (halfW - GAME_CONFIG.EDGE_RESISTANCE_ZONE);
      target = Math.sign(target) * (halfW - GAME_CONFIG.EDGE_RESISTANCE_ZONE + over * 0.45);
    }

    this.jellyTargetX = Phaser.Math.Clamp(
      target,
      -GAME_CONFIG.MAX_LATERAL_OFFSET,
      GAME_CONFIG.MAX_LATERAL_OFFSET
    );
  }

  private onPointerUp(pointer: Phaser.Input.Pointer) {
    if (!this.isDragging) return;
    this.isDragging = false;
    if (!this.isPlaying || this.isDead || this.isPaused) return;

    const elapsed = performance.now() - this.pointerDownTime;
    const totalMove = Math.max(
      this.pointerMaxMove,
      Math.hypot(pointer.x - this.pointerDownX, pointer.y - this.pointerDownY)
    );

    // Quick tap jumps cleanly without disturbing steering!
    if (elapsed < 240 && totalMove < 14) {
      this.requestJump();
    }
  }

  private requestJump() {
    if (!this.isPlaying || this.isDead || this.isPaused) return;
    this.jumpBufferTimer = GAME_CONFIG.JUMP_BUFFER_SEC;
  }

  private requestSlam() {
    if (!this.isPlaying || this.isDead || this.isPaused) return;
    if (!this.isAirborne || this.isSlamming || this.jellyY <= 12) return;

    this.isSlamming = true;
    this.jellyVY = Math.min(this.jellyVY, GAME_CONFIG.SLAM_VELOCITY);
    this.squashFactor = 0.58;
    this.stretchFactor = 1.6;
    audioManager.slam();
  }

  private performManualJump() {
    const isClutch = this.coyoteTimer > 0;
    this.isAirborne = true;
    this.isManualAir = true;
    this.isSlamming = false;
    this.canLand = true;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.jellyVY = GAME_CONFIG.MANUAL_JUMP_VELOCITY;
    this.squashFactor = 0.68;
    this.stretchFactor = 1.42;

    audioManager.jump();
    triggerHaptic('light');

    for (let i = 0; i < 8; i++) {
      this.particles.push({
        x: this.jellyX + Phaser.Math.Between(-16, 16),
        y: 3,
        z: this.jellyZ,
        vx: Phaser.Math.Between(-40, 40),
        vy: Phaser.Math.Between(12, 35),
        vz: -90,
        alpha: 0.75,
        color: this.selectedSkin.color,
        size: 3.5,
      });
    }

    if (isClutch) {
      this.grantBonusDiamonds(2, 'CLUTCH SAVE! +2 💎', '#34d399');
    }
  }

  startGame() {
    if (this.isPlaying) return;
    if (this.isDead || this.distanceMeters > 0 || this.segments.length === 0 || this.jellyY < -100) {
      this.resetWorld();
      this.loadSkin();
    }
    this.isPlaying = true;
    this.isDead = false;
    this.isPaused = false;
    audioManager.init();
    eventBridge.emitGameEvent({ type: 'gameStart' });
  }

  restartGame() {
    this.resetWorld();
    this.loadSkin();
    this.isPlaying = false;
    this.isDead = false;
    this.isPaused = false;
    eventBridge.emitGameEvent({ type: 'ready' });
  }

  private onPause() {
    if (!this.isPlaying || this.isDead) return;
    this.isPaused = true;
    eventBridge.emitGameEvent({ type: 'pause' });
  }

  private onResume() {
    if (!this.isPaused) return;
    this.isPaused = false;
    eventBridge.emitGameEvent({ type: 'resume' });
  }

  private incrementCombo(label?: string, color = '#00f0ff') {
    const prevFever = this.boostStreak >= FEVER_THRESHOLD;
    this.boostStreak++;
    if (this.boostStreak > this.bestRunStreak) {
      this.bestRunStreak = this.boostStreak;
    }
    this.feverTimer = 4.2;

    if (!prevFever && this.boostStreak >= FEVER_THRESHOLD) {
      audioManager.fever();
      this.screenFlashAlpha = 0.25;
      this.pushFloatingText(this.jellyX, 85, this.jellyZ + 90, '🔥 FEVER MAGNET x2!', '#ffd700', 1.45);
    } else if (label) {
      this.pushFloatingText(this.jellyX, 65, this.jellyZ + 75, label, color, 1.25);
    }
  }

  private grantBonusDiamonds(amount: number, label: string, color: string) {
    this.diamondsCollected += amount;
    this.totalDiamonds += amount;
    this.pushFloatingText(this.jellyX, 72, this.jellyZ + 70, label, color, 1.25);
    eventBridge.emitGameEvent({
      type: 'diamond',
      totalDiamonds: this.totalDiamonds,
    });
  }

  private pushFloatingText(x: number, y: number, z: number, text: string, color: string, scale = 1.15) {
    this.floatingTexts.push({ x, y, z, text, color, alpha: 1, scale, vy: 42 });
  }

  private hideAllPooledText() {
    for (const t of this.textPool) t.setVisible(false);
  }

  private triggerBooster(segment: TrackSegment, padX: number, isGoldenBonus: boolean) {
    if (isGoldenBonus) {
      segment.bonusPadHit = true;
    } else {
      segment.boosterHit = true;
    }

    const distToCenter = Math.abs(this.jellyX - padX);
    const isPerfect = isGoldenBonus || distToCenter <= GAME_CONFIG.PERFECT_BOOST_RADIUS;
    const wasSlam = this.isSlamming;

    this.isBoosting = true;
    this.isAirborne = true;
    this.isManualAir = false;
    this.isSlamming = false;
    this.canLand = true;
    this.boostTimer = 0.92;
    this.totalBoosts++;

    // Determine target landing past any gap following this segment
    const nextSegIndex = this.segments.findIndex((s) => s.zStart >= segment.zEnd);
    let targetLandingZ = this.jellyZ + 680;
    if (nextSegIndex !== -1 && this.segments[nextSegIndex].isGap) {
      const gapSeg = this.segments[nextSegIndex];
      targetLandingZ = gapSeg.zEnd + (isGoldenBonus ? 210 : 170);
    }

    const flightDist = Math.max(660, targetLandingZ - this.jellyZ);
    const flightTime = isGoldenBonus ? 1.05 : 0.96;
    this.forwardSpeed = flightDist / flightTime;
    this.jellyVY = GAME_CONFIG.GRAVITY * flightTime * 0.5;

    this.squashFactor = 0.52;
    this.stretchFactor = 1.6;

    const bonusDiamonds = isGoldenBonus ? 3 : isPerfect ? 2 : wasSlam ? 1 : 0;
    const label = isGoldenBonus
      ? `HYPER PAD! +3 💎`
      : isPerfect
      ? `PERFECT! +2 💎`
      : wasSlam
      ? `SLAM BOOST! +1 💎`
      : `BOOST x${this.boostStreak + 1}!`;
    const color = isGoldenBonus || isPerfect ? '#fde047' : '#00f0ff';

    this.incrementCombo(label, color);
    if (bonusDiamonds > 0) {
      this.diamondsCollected += bonusDiamonds;
      this.totalDiamonds += bonusDiamonds;
      eventBridge.emitGameEvent({ type: 'diamond', totalDiamonds: this.totalDiamonds });
    }

    audioManager.boost(this.boostStreak, isPerfect || isGoldenBonus);
    triggerHaptic(isPerfect ? 'success' : 'medium');
    this.cameras.main.shake(isPerfect ? 180 : 140, isPerfect ? 0.008 : 0.006);

    this.shockwaves.push({
      x: this.jellyX,
      z: this.jellyZ,
      radius: 14,
      maxRadius: isPerfect ? 95 : 70,
      alpha: 0.95,
      color: isGoldenBonus ? 0xfacc15 : this.currentTheme.boosterColor,
    });
    this.spawnSpeedBurstParticles(isGoldenBonus ? 0xfacc15 : this.currentTheme.boosterColor);

    eventBridge.emitGameEvent({ type: 'boost', streak: this.boostStreak });
  }

  private spawnSpeedBurstParticles(tint: number) {
    for (let i = 0; i < 32; i++) {
      this.particles.push({
        x: this.jellyX + Phaser.Math.Between(-45, 45),
        y: this.jellyY + Phaser.Math.Between(5, 45),
        z: this.jellyZ + Phaser.Math.Between(-20, 70),
        vx: Phaser.Math.Between(-65, 65),
        vy: Phaser.Math.Between(-20, 45),
        vz: Phaser.Math.Between(-220, -480),
        alpha: 1,
        color: tint,
        size: Phaser.Math.Between(3, 7),
      });
    }
  }

  private spawnDiamondCollectBurst(x: number, y: number, z: number, amount: number) {
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2;
      const speed = Phaser.Math.Between(40, 85);
      this.particles.push({
        x,
        y,
        z,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed + 25,
        vz: Phaser.Math.Between(-50, 50),
        alpha: 1,
        color: amount > 1 ? 0xfacc15 : 0x00f0ff,
        size: Phaser.Math.Between(3, 6),
      });
    }
    this.pushFloatingText(x, y + 26, z, `+${amount} 💎`, amount > 1 ? '#fde047' : '#00f0ff', amount > 1 ? 1.2 : 1.05);
  }

  private onCrash(reason: string, isHazard = false) {
    if (this.isDead) return;
    this.isDead = true;
    this.isPlaying = false;
    this.isDragging = false;
    this.deathReason = reason;

    if (isHazard) {
      audioManager.crash();
      this.cameras.main.shake(220, 0.012);
      this.screenFlashAlpha = 0.35;
      for (let i = 0; i < 24; i++) {
        this.particles.push({
          x: this.jellyX,
          y: this.jellyY + 18,
          z: this.jellyZ,
          vx: Phaser.Math.Between(-160, 160),
          vy: Phaser.Math.Between(20, 140),
          vz: Phaser.Math.Between(-120, 120),
          alpha: 1,
          color: this.selectedSkin.color,
          size: Phaser.Math.Between(4, 8),
        });
      }
    } else {
      audioManager.fall();
    }
    triggerHaptic('warning');

    const result = updateAfterRun(
      this.distanceMeters,
      this.diamondsCollected,
      this.totalBoosts,
      Math.max(this.bestRunStreak, this.boostStreak)
    );

    if (result.isNewRecord) {
      audioManager.newRecord();
    }

    eventBridge.emitGameEvent({
      type: 'gameOver',
      distance: this.distanceMeters,
      bestDistance: result.progress.bestDistance,
      diamondsCollected: this.diamondsCollected,
      totalDiamonds: result.progress.totalDiamonds,
      bestStreak: Math.max(this.bestRunStreak, this.boostStreak),
      closeCalls: this.closeCalls,
      deathReason: this.deathReason,
      isNewRecord: result.isNewRecord,
      newUnlocks: result.newUnlocks,
    });
  }

  private applyTheme(index: number, immediate = false) {
    const theme = GAME_CONFIG.THEMES[index % GAME_CONFIG.THEMES.length];
    this.currentThemeIndex = index;
    this.currentTheme = theme;
    this.currentSkyTop = theme.skyTop;
    this.currentSkyBottom = theme.skyBottom;
    this.currentTrackColor = theme.trackColor;
    this.currentTrackEdge = theme.trackEdgeColor;
    this.currentPillarColor = theme.pillarColor;

    if (!immediate) {
      audioManager.themeShift();
      this.screenFlashAlpha = 0.38;
      this.pushFloatingText(0, 82, this.jellyZ + 130, `ZONE: ${theme.name.toUpperCase()}`, '#ffea00', 1.45);
    }
  }

  private checkMilestones() {
    if (this.distanceMeters >= this.nextMilestone) {
      const milestoneReached = this.nextMilestone;
      audioManager.milestone();
      this.cameras.main.shake(120, 0.005);
      this.screenFlashAlpha = 0.3;
      this.pushFloatingText(0, 92, this.jellyZ + 110, `★ ${milestoneReached}m MILESTONE! ★`, '#ffd700', 1.6);

      eventBridge.emitGameEvent({
        type: 'milestone',
        distance: milestoneReached,
        label: `${milestoneReached}m REACHED!`,
      });

      if (this.nextMilestone === 100) this.nextMilestone = 250;
      else if (this.nextMilestone === 250) this.nextMilestone = 500;
      else this.nextMilestone += 250;
    }
  }

  private checkThemeProgression() {
    for (let i = GAME_CONFIG.THEMES.length - 1; i >= 0; i--) {
      if (this.distanceMeters >= GAME_CONFIG.THEMES[i].distanceMin) {
        if (this.currentThemeIndex !== i) {
          this.applyTheme(i);
        }
        break;
      }
    }
  }

  private project(
    x: number,
    y: number,
    z: number,
    screenW: number,
    screenH: number
  ): ProjectedPoint | null {
    const relZ = z - this.camZ;
    if (relZ <= 12) return null;

    const scale = this.camFOV / relZ;
    const horizonY = screenH * GAME_CONFIG.HORIZON_Y_RATIO;
    return {
      x: screenW * 0.5 + (x - this.camX) * scale,
      y: horizonY + (this.camY - y) * scale,
      scale,
      relZ,
    };
  }

  private fillQuad(
    p1: { x: number; y: number },
    p2: { x: number; y: number },
    p3: { x: number; y: number },
    p4: { x: number; y: number },
    color: number,
    alpha: number
  ) {
    this.worldGraphics.fillStyle(color, alpha);
    this.worldGraphics.beginPath();
    this.worldGraphics.moveTo(p1.x, p1.y);
    this.worldGraphics.lineTo(p2.x, p2.y);
    this.worldGraphics.lineTo(p3.x, p3.y);
    this.worldGraphics.lineTo(p4.x, p4.y);
    this.worldGraphics.closePath();
    this.worldGraphics.fillPath();
  }

  private fillPoly(points: { x: number; y: number }[], color: number, alpha: number) {
    if (points.length < 3) return;
    this.worldGraphics.fillStyle(color, alpha);
    this.worldGraphics.beginPath();
    this.worldGraphics.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      this.worldGraphics.lineTo(points[i].x, points[i].y);
    }
    this.worldGraphics.closePath();
    this.worldGraphics.fillPath();
  }

  update(_time: number, delta: number) {
    const dt = Math.min(delta / 1000, 0.08);
    const screenW = this.scale.width;
    const screenH = this.scale.height;

    if (this.selectedSkin.id === 'rainbow-cube') {
      this.rainbowHue = (this.rainbowHue + dt * 95) % 360;
    }
    this.diamondRotation += dt * 3.8;
    if (this.screenFlashAlpha > 0) {
      this.screenFlashAlpha = Math.max(0, this.screenFlashAlpha - dt * 2.2);
    }

    if (this.isPlaying && !this.isPaused && !this.isDead) {
      this.runTimeSec += dt;

      // Keyboard lateral steering using cached keys
      const leftDown = Boolean(this.keyLeft?.isDown || this.keyA?.isDown);
      const rightDown = Boolean(this.keyRight?.isDown || this.keyD?.isDown);
      if (leftDown !== rightDown) {
        const dir = rightDown ? 1 : -1;
        this.jellyTargetX = Phaser.Math.Clamp(
          this.jellyTargetX + dir * GAME_CONFIG.KEYBOARD_STEER_SPEED * dt,
          -GAME_CONFIG.MAX_LATERAL_OFFSET,
          GAME_CONFIG.MAX_LATERAL_OFFSET
        );
      }

      // Smooth lateral steering & forward speed ramp
      this.jellyX += (this.jellyTargetX - this.jellyX) * 18 * dt;

      const isFever = this.boostStreak >= FEVER_THRESHOLD;
      const feverSpeedBonus = isFever ? 45 : 0;
      const targetSpeed = Math.min(
        GAME_CONFIG.MAX_SPEED,
        GAME_CONFIG.BASE_SPEED + this.distanceMeters * 0.42 + feverSpeedBonus
      );
      if (!this.isBoosting) {
        this.forwardSpeed += (targetSpeed - this.forwardSpeed) * 3.8 * dt;
      }

      this.prevJellyZ = this.jellyZ;
      this.jellyZ += this.forwardSpeed * dt;
      this.distanceMeters = Math.floor(this.jellyZ / 10);

      // Update moving obstacles smoothly
      for (const seg of this.segments) {
        for (const obs of seg.obstacles) {
          if (obs.kind === 'mover') {
            obs.x = obs.baseX + Math.sin(this.runTimeSec * obs.moveSpeed + obs.phase) * obs.moveAmp;
          }
        }
      }

      // Fever combo timer decay when grounded and idle too long between events
      if (this.boostStreak > 0 && !this.isAirborne) {
        this.feverTimer -= dt;
        if (this.feverTimer <= 0) {
          this.boostStreak = Math.max(0, this.boostStreak - 1);
          this.feverTimer = 1.8;
        }
      }

      if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;
      if (this.coyoteTimer > 0) this.coyoteTimer -= dt;

      this.checkMilestones();
      this.checkThemeProgression();

      // Boost & Gravity Physics
      if (this.isBoosting) {
        this.boostTimer -= dt;
        if (this.boostTimer <= 0) this.isBoosting = false;
      }

      if (this.isAirborne) {
        this.jellyVY -= GAME_CONFIG.GRAVITY * dt;
        this.jellyY += this.jellyVY * dt;

        // Check coyote-time jump even if just slipped off ledge edge
        if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0 && !this.canLand) {
          this.performManualJump();
        }

        // Check landing onto track
        if (this.canLand && this.jellyY <= 0 && this.jellyY >= -34 && this.jellyVY <= 0) {
          const landingSeg = this.segments.find((s) => this.jellyZ >= s.zStart && this.jellyZ <= s.zEnd);
          if (landingSeg && !landingSeg.isGap) {
            const halfW = landingSeg.width * 0.5 + 20;
            if (Math.abs(this.jellyX) <= halfW) {
              const heavy = this.isSlamming;
              this.jellyY = 0;
              this.jellyVY = 0;
              this.isAirborne = false;
              this.isSlamming = false;
              this.isManualAir = false;
              this.canLand = false;
              this.squashFactor = heavy ? 1.65 : 1.42;
              this.stretchFactor = heavy ? 0.52 : 0.68;
              this.coyoteTimer = 0;

              audioManager.land(heavy);
              this.cameras.main.shake(heavy ? 140 : 85, heavy ? 0.0065 : 0.003);

              this.shockwaves.push({
                x: this.jellyX,
                z: this.jellyZ,
                radius: 12,
                maxRadius: heavy ? 90 : 62,
                alpha: 0.9,
                color: heavy ? 0xfacc15 : this.currentTheme.trackEdgeColor,
              });

              for (let i = 0; i < (heavy ? 18 : 10); i++) {
                this.particles.push({
                  x: this.jellyX + Phaser.Math.Between(-20, 20),
                  y: 2,
                  z: this.jellyZ + Phaser.Math.Between(-14, 14),
                  vx: (i % 2 === 0 ? 1 : -1) * Phaser.Math.Between(45, 110),
                  vy: Phaser.Math.Between(10, 36),
                  vz: Phaser.Math.Between(-30, 30),
                  alpha: 0.85,
                  color: heavy ? 0xfacc15 : 0xffffff,
                  size: heavy ? 5 : 4,
                });
              }

              // Execute buffered jump immediately on touchdown!
              if (this.jumpBufferTimer > 0) {
                this.performManualJump();
              }
            }
          }
        }
      } else {
        // Grounded check
        if (this.jumpBufferTimer > 0) {
          this.performManualJump();
        } else {
          const currentSeg = this.segments.find((s) => this.jellyZ >= s.zStart && this.jellyZ <= s.zEnd);
          if (!currentSeg || currentSeg.isGap) {
            // Track ended! Grant Coyote Time so pressing Jump right at lip can clutch-save!
            if (this.jellyZ - this.lastGroundPadLeftZ > 24) {
              this.lastGroundPadLeftZ = this.jellyZ;
            }
            this.isAirborne = true;
            this.canLand = false;
            this.coyoteTimer = GAME_CONFIG.COYOTE_TIME_SEC;
            this.jellyVY = -260;
            this.deathReason = 'Fell into Chasm';
          } else {
            this.coyoteTimer = 0;
            const halfW = currentSeg.width * 0.5;
            if (Math.abs(this.jellyX) > halfW - 15) {
              const now = Date.now();
              if (now - this.lastEdgeScrapeTime > 280) {
                audioManager.edgeScrape();
                this.lastEdgeScrapeTime = now;
              }
              this.particles.push({
                x: this.jellyX,
                y: 2,
                z: this.jellyZ,
                vx: (this.jellyX > 0 ? -1 : 1) * Phaser.Math.Between(25, 55),
                vy: Phaser.Math.Between(10, 30),
                vz: -80,
                alpha: 0.9,
                color: 0xffe600,
                size: 3,
              });
            }

            if (Math.abs(this.jellyX) > halfW + GAME_CONFIG.EDGE_FALL_THRESHOLD) {
              this.isAirborne = true;
              this.canLand = false;
              this.coyoteTimer = GAME_CONFIG.COYOTE_TIME_SEC;
              this.jellyVY = -260;
              this.deathReason = 'Slid Off Track Edge';
            }
          }
        }
      }

      if (this.jellyY < -260) {
        this.onCrash(this.deathReason, false);
        return;
      }

      // Swept Z Collision checks (Booster Pads, Obstacles, Diamonds)
      const zSweepMin = this.prevJellyZ - 16;
      const zSweepMax = this.jellyZ + 22;

      for (const seg of this.segments) {
        if (seg.isGap) continue;

        // 1. Booster Pad & Optional Golden Bonus Pad
        const padZMin = seg.zEnd - 170;
        const padZMax = seg.zEnd - 25;
        if (zSweepMax >= padZMin && zSweepMin <= padZMax && this.jellyY <= 34) {
          if (seg.hasBooster && !seg.boosterHit && Math.abs(this.jellyX - seg.boosterX) <= seg.boosterHalfW) {
            this.triggerBooster(seg, seg.boosterX, false);
            break;
          }
          if (seg.hasBonusPad && !seg.bonusPadHit && Math.abs(this.jellyX - seg.bonusPadX) <= 38) {
            this.triggerBooster(seg, seg.bonusPadX, true);
            break;
          }
        }

        // 2. Obstacles collision + Hurdle Clear + Near-Miss Close Call detection
        const jellyHalf = GAME_CONFIG.JELLY_SIZE * 0.42;
        for (const obs of seg.obstacles) {
          const obsHalfW = obs.width * 0.5;
          const obsHalfZ = 20;

          if (zSweepMax >= obs.z - obsHalfZ && zSweepMin <= obs.z + obsHalfZ) {
            const dx = Math.abs(this.jellyX - obs.x);
            const overlapsX = dx < obsHalfW + jellyHalf;
            const overlapsY = this.jellyY < obs.height - 4;

            if (overlapsX && overlapsY) {
              this.onCrash(
                obs.kind === 'barrier' ? 'Clipped Neon Barrier' : 'Smashed Hazard Block',
                true
              );
              return;
            }

            // Skimmed close to obstacle edge horizontally without hitting -> CLOSE CALL!
            if (
              !obs.closeCallAwarded &&
              !overlapsX &&
              dx < obsHalfW + jellyHalf + GAME_CONFIG.NEAR_MISS_MARGIN &&
              overlapsY
            ) {
              obs.closeCallAwarded = true;
              this.closeCalls++;
              audioManager.nearMiss();
              this.incrementCombo('CLOSE CALL! +2 💎', '#f472b6');
              this.grantBonusDiamonds(2, 'CLOSE CALL! +2 💎', '#f472b6');
              this.cameras.main.shake(90, 0.004);
            }
          }

          // Reward jumping cleanly overhead across a Neon Hurdle Barrier!
          if (!obs.cleared && obs.kind === 'barrier' && this.prevJellyZ <= obs.z && this.jellyZ > obs.z) {
            obs.cleared = true;
            if (this.jellyY >= obs.height - 6 && Math.abs(this.jellyX - obs.x) < obsHalfW + 18) {
              audioManager.nearMiss();
              this.incrementCombo('CLEAN HURDLE! +1 💎', '#67e8f9');
              this.diamondsCollected += 1;
              this.totalDiamonds += 1;
              eventBridge.emitGameEvent({ type: 'diamond', totalDiamonds: this.totalDiamonds });
            }
          }
        }
      }

      // 3. Diamonds + Fever Magnetic Pull!
      const magnetActive = isFever;
      for (const seg of this.segments) {
        for (const dia of seg.diamonds) {
          if (dia.collected) continue;

          const dz = dia.z - this.jellyZ;
          const dx = dia.x - this.jellyX;
          const dy = dia.y - (this.jellyY + 18);
          const dist3D = Math.sqrt(dx * dx + dy * dy + dz * dz);

          // Magnetize nearby diamonds straight toward cube during Fever Mode!
          if (magnetActive && dist3D < GAME_CONFIG.MAGNET_RADIUS && dz > -40) {
            const pull = Math.min(1, dt * 12);
            dia.x -= dx * pull;
            dia.y -= dy * pull;
            dia.z -= dz * pull;
          }

          if (Math.abs(this.jellyZ - dia.z) < 44 && Math.abs(this.jellyX - dia.x) < 46 && Math.abs((this.jellyY + 18) - dia.y) < 52) {
            dia.collected = true;
            const value = isFever ? 2 : 1;
            this.diamondsCollected += value;
            this.totalDiamonds += value;
            audioManager.diamond();
            this.spawnDiamondCollectBurst(dia.x, dia.y, dia.z, value);
            eventBridge.emitGameEvent({ type: 'diamond', totalDiamonds: this.totalDiamonds });
          }
        }
      }

      // Trail particles (more intense in Fever Mode)
      if (!this.isAirborne && Math.random() < (isFever ? 0.85 : 0.45)) {
        this.particles.push({
          x: this.jellyX + Phaser.Math.Between(-12, 12),
          y: 2,
          z: this.jellyZ - 18,
          vx: Phaser.Math.Between(-18, 18),
          vy: Phaser.Math.Between(5, 16),
          vz: -140,
          alpha: isFever ? 0.85 : 0.6,
          color: isFever ? 0xfacc15 : this.selectedSkin.color,
          size: isFever ? 4 : 3,
        });
      }

      // Smooth spring settle of jelly squash & stretch
      this.squashFactor += (1 - this.squashFactor) * 9 * dt;
      this.stretchFactor += (1 - this.stretchFactor) * 9 * dt;

      // Dynamic camera follow
      const baseFOV =
        screenW < 520
          ? Math.max(220, Math.min(GAME_CONFIG.FOV, screenW * 0.68))
          : GAME_CONFIG.FOV;
      const targetFOV = this.isBoosting || isFever ? baseFOV * 1.14 : baseFOV;
      this.camFOV += (targetFOV - this.camFOV) * 6 * dt;
      this.camZ = this.jellyZ - GAME_CONFIG.CAMERA_DISTANCE;
      this.camX += (this.jellyX * 0.45 - this.camX) * 12 * dt;
      const targetCamY = Math.max(0, this.jellyY * 0.55) + GAME_CONFIG.CAMERA_HEIGHT;
      this.camY += (targetCamY - this.camY) * 9 * dt;

      this.generateTrackAhead(this.jellyZ + GAME_CONFIG.VISIBLE_DISTANCE);

      eventBridge.emitGameEvent({
        type: 'score',
        distance: this.distanceMeters,
        diamonds: this.diamondsCollected,
        streak: this.boostStreak,
        theme: this.currentTheme.name,
        isBoosting: this.isBoosting,
        isFever,
        feverProgress: Math.min(1, this.boostStreak / FEVER_THRESHOLD),
        speedMultiplier: Number((this.forwardSpeed / GAME_CONFIG.BASE_SPEED).toFixed(1)),
      });
    }

    this.renderScene(screenW, screenH, dt);
  }

  private renderScene(screenW: number, screenH: number, dt: number) {
    this.bgGraphics.clear();
    this.worldGraphics.clear();
    this.uiGraphics.clear();

    const horizonY = screenH * GAME_CONFIG.HORIZON_Y_RATIO;

    // 1. Background sky gradient & horizon haze
    const steps = 14;
    for (let i = 0; i < steps; i++) {
      const t = i / steps;
      const r = Math.round(Phaser.Math.Linear((this.currentSkyTop >> 16) & 0xff, (this.currentSkyBottom >> 16) & 0xff, t));
      const g = Math.round(Phaser.Math.Linear((this.currentSkyTop >> 8) & 0xff, (this.currentSkyBottom >> 8) & 0xff, t));
      const b = Math.round(Phaser.Math.Linear(this.currentSkyTop & 0xff, this.currentSkyBottom & 0xff, t));
      this.bgGraphics.fillStyle((r << 16) | (g << 8) | b, 1);
      this.bgGraphics.fillRect(0, (horizonY / steps) * i, screenW, horizonY / steps + 2);
    }
    this.bgGraphics.fillStyle(this.currentTheme.fogColor, 0.45);
    this.bgGraphics.fillRect(0, horizonY - 45, screenW, 90);
    this.bgGraphics.fillStyle(this.currentTheme.fogColor, 1);
    this.bgGraphics.fillRect(0, horizonY, screenW, screenH - horizonY);

    // 2. Flanking background pillars (clipped safely away from camera lens)
    for (const p of this.pillars) {
      const relZ = p.z - this.camZ;
      if (relZ < PILLAR_CLIP_REL_Z || relZ > GAME_CONFIG.VISIBLE_DISTANCE) continue;

      const pBottom = this.project(p.x, -p.height, p.z, screenW, screenH);
      const pTop = this.project(p.x, 85, p.z, screenW, screenH);
      if (!pBottom || !pTop) continue;

      const halfW = p.width * 0.5 * pBottom.scale;
      const alpha = Phaser.Math.Clamp(1.05 - relZ / GAME_CONFIG.VISIBLE_DISTANCE, 0.1, 0.78);

      this.worldGraphics.fillStyle(this.currentPillarColor, alpha);
      this.worldGraphics.fillRect(pBottom.x - halfW, pTop.y, halfW * 2, pBottom.y - pTop.y);
      this.worldGraphics.lineStyle(1.5, this.currentTrackEdge, alpha * 0.4);
      this.worldGraphics.strokeRect(pBottom.x - halfW, pTop.y, halfW * 2, pBottom.y - pTop.y);
    }

    // 3. Render track segments furthest to nearest (with near-plane clip preventing giant yellow overflow bars)
    const visibleSegments = this.segments
      .filter((s) => s.zEnd > this.camZ + NEAR_CLIP_REL_Z && s.zStart < this.camZ + GAME_CONFIG.VISIBLE_DISTANCE)
      .sort((a, b) => b.zStart - a.zStart);

    const nearClipZ = this.camZ + NEAR_CLIP_REL_Z;

    for (const seg of visibleSegments) {
      if (!seg.isGap) {
        const halfW = seg.width * 0.5;
        const subStep = 80;
        const startZ = Math.max(seg.zStart, nearClipZ);

        for (let z = startZ; z < seg.zEnd; z += subStep) {
          const nextZ = Math.min(z + subStep, seg.zEnd);
          const p1L = this.project(-halfW, 0, z, screenW, screenH);
          const p1R = this.project(halfW, 0, z, screenW, screenH);
          const p2L = this.project(-halfW, 0, nextZ, screenW, screenH);
          const p2R = this.project(halfW, 0, nextZ, screenW, screenH);
          if (!p1L || !p1R || !p2L || !p2R) continue;
          if (p1L.y > screenH + 30 && p2L.y > screenH + 30) continue;

          const depthAlpha = Phaser.Math.Clamp(1.2 - p1L.relZ / GAME_CONFIG.VISIBLE_DISTANCE, 0.15, 1);

          this.fillQuad(p1L, p1R, p2R, p2L, this.currentTrackColor, depthAlpha);

          // Subtle transverse speed rib every ~160z for unmistakable sense of velocity
          if (Math.floor(z / 160) !== Math.floor(nextZ / 160)) {
            const ribZ = Math.floor(nextZ / 160) * 160;
            if (ribZ >= startZ && ribZ <= seg.zEnd) {
              const rL = this.project(-halfW + 6, 0.5, ribZ, screenW, screenH);
              const rR = this.project(halfW - 6, 0.5, ribZ, screenW, screenH);
              if (rL && rR) {
                this.worldGraphics.lineStyle(1.5, this.currentTrackEdge, depthAlpha * 0.22);
                this.worldGraphics.strokeLineShape(new Phaser.Geom.Line(rL.x, rL.y, rR.x, rR.y));
              }
            }
          }

          // Extruded 3D track thickness edges
          const p1LD = this.project(-halfW, -20, z, screenW, screenH);
          const p2LD = this.project(-halfW, -20, nextZ, screenW, screenH);
          const p1RD = this.project(halfW, -20, z, screenW, screenH);
          const p2RD = this.project(halfW, -20, nextZ, screenW, screenH);
          if (p1LD && p2LD) this.fillQuad(p1L, p2L, p2LD, p1LD, 0x09131a, depthAlpha * 0.85);
          if (p1RD && p2RD) this.fillQuad(p1R, p2R, p2RD, p1RD, 0x09131a, depthAlpha * 0.85);

          const edgeColor = this.boostStreak >= FEVER_THRESHOLD ? 0xfacc15 : this.currentTrackEdge;
          this.worldGraphics.lineStyle(2.5, edgeColor, depthAlpha * 0.95);
          this.worldGraphics.strokeLineShape(new Phaser.Geom.Line(p1L.x, p1L.y, p2L.x, p2L.y));
          this.worldGraphics.strokeLineShape(new Phaser.Geom.Line(p1R.x, p1R.y, p2R.x, p2R.y));
        }

        // Booster Pad & Golden Hyper Pad
        if (seg.hasBooster) {
          this.drawBoosterPad(seg.zEnd - 120, seg.boosterX, seg.boosterHalfW, this.currentTheme.boosterColor, screenW, screenH);
        }
        if (seg.hasBonusPad) {
          this.drawBoosterPad(seg.zEnd - 120, seg.bonusPadX, 36, 0xfacc15, screenW, screenH);
        }

        // Track Obstacles (sorted far to near)
        const sortedObs = [...seg.obstacles].sort((a, b) => b.z - a.z);
        for (const obs of sortedObs) {
          if (obs.z - this.camZ < NEAR_CLIP_REL_Z) continue;
          this.drawObstacle(obs, screenW, screenH);
        }
      }

      // Diamonds (ground and aerial arcs!)
      for (const dia of seg.diamonds) {
        if (dia.collected || dia.z - this.camZ < NEAR_CLIP_REL_Z) continue;
        this.drawDiamond(dia, screenW, screenH);
      }
    }

    // 4. Landing Target Reticle when airborne (huge 3D depth perception aid!)
    if (this.isAirborne && this.jellyY > 6) {
      const targetProj = this.project(this.jellyX, 1, this.jellyZ, screenW, screenH);
      if (targetProj) {
        const segUnder = this.segments.find((s) => this.jellyZ >= s.zStart && this.jellyZ <= s.zEnd);
        const safe = Boolean(segUnder && !segUnder.isGap && Math.abs(this.jellyX) <= segUnder.width * 0.5 + 15);
        const ringColor = safe ? 0x34d399 : 0xf43f5e;
        const rSize = 26 * targetProj.scale;
        this.worldGraphics.lineStyle(2.5, ringColor, 0.9);
        this.worldGraphics.strokeEllipse(targetProj.x, targetProj.y, rSize * 2, rSize * 0.95);
        this.worldGraphics.fillStyle(ringColor, 0.25);
        this.worldGraphics.fillEllipse(targetProj.x, targetProj.y, rSize * 1.4, rSize * 0.65);
      }
    }

    // 5. Shockwaves & Speed Particles
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += dt * 155;
      sw.alpha -= dt * 2.8;
      if (sw.alpha <= 0 || sw.radius >= sw.maxRadius) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const pCenter = this.project(sw.x, 2, sw.z, screenW, screenH);
      if (pCenter) {
        const rx = sw.radius * pCenter.scale;
        this.worldGraphics.lineStyle(2.5, sw.color, sw.alpha);
        this.worldGraphics.strokeEllipse(pCenter.x, pCenter.y, rx * 2, rx * 0.9);
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.alpha -= dt * 2.0;
      if (p.alpha <= 0 || p.z < nearClipZ) {
        this.particles.splice(i, 1);
        continue;
      }
      const pProj = this.project(p.x, p.y, p.z, screenW, screenH);
      if (pProj) {
        this.worldGraphics.fillStyle(p.color, p.alpha);
        this.worldGraphics.fillCircle(pProj.x, pProj.y, Math.max(1.5, p.size * pProj.scale));
      }
    }

    // 6. Jelly Character Cube
    this.renderJellyCube(screenW, screenH);

    // 7. Hyperspace Speed Lines during Boost / Fever / High Speed
    if (this.isBoosting || this.boostStreak >= FEVER_THRESHOLD || this.forwardSpeed > 690) {
      this.renderSpeedLines(screenW, screenH);
    }

    // 8. World Floating Text Popups (actual rendered Phaser text from pool!)
    this.hideAllPooledText();
    let poolIdx = 0;
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.alpha -= dt * 1.05;
      if (ft.alpha <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      if (poolIdx < this.textPool.length) {
        const fProj = this.project(ft.x, ft.y, ft.z, screenW, screenH);
        if (fProj) {
          const txt = this.textPool[poolIdx++];
          txt.setText(ft.text);
          txt.setColor(ft.color);
          txt.setPosition(fProj.x, fProj.y);
          txt.setAlpha(Phaser.Math.Clamp(ft.alpha, 0, 1));
          const fontPx = Phaser.Math.Clamp(Math.round(16 * fProj.scale * ft.scale), 13, 30);
          txt.setFontSize(fontPx);
          txt.setVisible(true);
        }
      }
    }

    if (this.screenFlashAlpha > 0) {
      this.uiGraphics.fillStyle(0xffffff, this.screenFlashAlpha);
      this.uiGraphics.fillRect(0, 0, screenW, screenH);
    }
  }

  private drawBoosterPad(
    boosterZ: number,
    boosterX: number,
    bHalfW: number,
    padColor: number,
    screenW: number,
    screenH: number
  ) {
    if (boosterZ - this.camZ < NEAR_CLIP_REL_Z) return;
    const bP1 = this.project(boosterX - bHalfW, 2, boosterZ, screenW, screenH);
    const bP2 = this.project(boosterX + bHalfW, 2, boosterZ, screenW, screenH);
    const bP3 = this.project(boosterX + bHalfW, 2, boosterZ + 80, screenW, screenH);
    const bP4 = this.project(boosterX - bHalfW, 2, boosterZ + 80, screenW, screenH);
    if (!bP1 || !bP2 || !bP3 || !bP4) return;

    const alpha = Phaser.Math.Clamp(1.25 - bP1.relZ / GAME_CONFIG.VISIBLE_DISTANCE, 0.2, 1);
    this.fillQuad(bP1, bP2, bP3, bP4, 0x051018, alpha * 0.72);
    this.worldGraphics.lineStyle(2.2, padColor, alpha);
    this.worldGraphics.strokeLineShape(new Phaser.Geom.Line(bP1.x, bP1.y, bP2.x, bP2.y));
    this.worldGraphics.strokeLineShape(new Phaser.Geom.Line(bP2.x, bP2.y, bP3.x, bP3.y));
    this.worldGraphics.strokeLineShape(new Phaser.Geom.Line(bP3.x, bP3.y, bP4.x, bP4.y));
    this.worldGraphics.strokeLineShape(new Phaser.Geom.Line(bP4.x, bP4.y, bP1.x, bP1.y));

    const span = bHalfW * 0.72;
    for (let c = 0; c < 3; c++) {
      const cz = boosterZ + 14 + c * 24;
      const cTip = this.project(boosterX, 3, cz + 18, screenW, screenH);
      const cL = this.project(boosterX - span, 3, cz, screenW, screenH);
      const cR = this.project(boosterX + span, 3, cz, screenW, screenH);
      if (cTip && cL && cR) {
        this.worldGraphics.lineStyle(3.8 * cTip.scale, padColor, alpha);
        this.worldGraphics.strokeLineShape(new Phaser.Geom.Line(cL.x, cL.y, cTip.x, cTip.y));
        this.worldGraphics.strokeLineShape(new Phaser.Geom.Line(cR.x, cR.y, cTip.x, cTip.y));
      }
    }
  }

  private drawObstacle(obs: Obstacle, screenW: number, screenH: number) {
    const hw = obs.width * 0.5;
    const hz = 16;
    const fBL = this.project(obs.x - hw, 0, obs.z - hz, screenW, screenH);
    const fBR = this.project(obs.x + hw, 0, obs.z - hz, screenW, screenH);
    const fTL = this.project(obs.x - hw, obs.height, obs.z - hz, screenW, screenH);
    const fTR = this.project(obs.x + hw, obs.height, obs.z - hz, screenW, screenH);
    const bTL = this.project(obs.x - hw, obs.height, obs.z + hz, screenW, screenH);
    const bTR = this.project(obs.x + hw, obs.height, obs.z + hz, screenW, screenH);
    if (!fBL || !fBR || !fTL || !fTR || !bTL || !bTR) return;

    const alpha = Phaser.Math.Clamp(1.2 - fBL.relZ / GAME_CONFIG.VISIBLE_DISTANCE, 0.25, 1);

    if (obs.kind === 'barrier') {
      // Glowing jumpable Neon Laser Hurdle with stanchions & white laser tube
      this.fillQuad(fBL, fBR, fTR, fTL, 0xff2e7e, alpha * 0.48);
      this.fillQuad(fTL, fTR, bTR, bTL, 0xff7eb3, alpha * 0.85);
      this.worldGraphics.lineStyle(2.5, 0xffa6cb, alpha);
      this.worldGraphics.strokeLineShape(new Phaser.Geom.Line(fTL.x, fTL.y, fTR.x, fTR.y));
      this.worldGraphics.lineStyle(2, 0xff2e7e, alpha);
      this.worldGraphics.strokeLineShape(new Phaser.Geom.Line(fBL.x, fBL.y, fTL.x, fTL.y));
      this.worldGraphics.strokeLineShape(new Phaser.Geom.Line(fBR.x, fBR.y, fTR.x, fTR.y));
    } else {
      // Tall glowing crimson/orange Hazard Monolith (Block or Mover)
      const rimColor = obs.kind === 'mover' ? 0xfbbf24 : 0xff3b6b;
      const bodyColor = obs.kind === 'mover' ? 0x451a03 : 0x2a0818;
      const topColor = obs.kind === 'mover' ? 0xf59e0b : 0xf43f5e;

      this.fillQuad(fTL, fTR, bTR, bTL, topColor, alpha * 0.9);
      this.fillQuad(fBL, fBR, fTR, fTL, bodyColor, alpha * 0.95);

      this.worldGraphics.lineStyle(2.5, rimColor, alpha);
      this.worldGraphics.strokeLineShape(new Phaser.Geom.Line(fBL.x, fBL.y, fTL.x, fTL.y));
      this.worldGraphics.strokeLineShape(new Phaser.Geom.Line(fBR.x, fBR.y, fTR.x, fTR.y));
      this.worldGraphics.strokeLineShape(new Phaser.Geom.Line(fTL.x, fTL.y, fTR.x, fTR.y));
      this.worldGraphics.strokeLineShape(new Phaser.Geom.Line(fBL.x, fBL.y, fBR.x, fBR.y));

      // Diagonal warning chevron X on front face for unmistakable hazard readability
      this.worldGraphics.lineStyle(2, rimColor, alpha * 0.65);
      this.worldGraphics.strokeLineShape(new Phaser.Geom.Line(fBL.x, fBL.y, fTR.x, fTR.y));
      this.worldGraphics.strokeLineShape(new Phaser.Geom.Line(fBR.x, fBR.y, fTL.x, fTL.y));
    }
  }

  private drawDiamond(dia: DiamondItem, screenW: number, screenH: number) {
    const dProj = this.project(dia.x, dia.y, dia.z, screenW, screenH);
    if (!dProj || dProj.relZ > GAME_CONFIG.VISIBLE_DISTANCE) return;

    const dSize = GAME_CONFIG.DIAMOND_SIZE * dProj.scale;
    const alpha = Phaser.Math.Clamp(1.2 - dProj.relZ / GAME_CONFIG.VISIBLE_DISTANCE, 0.2, 1);
    const dx1 = Math.cos(this.diamondRotation) * dSize;
    const dy1 = Math.sin(this.diamondRotation) * dSize * 0.3;

    const mainTint = this.boostStreak >= FEVER_THRESHOLD ? 0xfacc15 : 0x00f0ff;
    this.fillPoly(
      [
        { x: dProj.x, y: dProj.y - dSize * 1.25 },
        { x: dProj.x + dx1, y: dProj.y + dy1 },
        { x: dProj.x, y: dProj.y + dSize * 1.25 },
        { x: dProj.x - dx1, y: dProj.y - dy1 },
      ],
      mainTint,
      alpha * 0.95
    );
    this.fillPoly(
      [
        { x: dProj.x, y: dProj.y - dSize * 1.25 },
        { x: dProj.x + dx1 * 0.5, y: dProj.y + dy1 * 0.5 },
        { x: dProj.x, y: dProj.y },
      ],
      0xffffff,
      alpha * 0.78
    );
  }

  private renderSpeedLines(screenW: number, screenH: number) {
    const centerX = screenW * 0.5;
    const centerY = screenH * GAME_CONFIG.HORIZON_Y_RATIO;
    const lineColor = this.boostStreak >= FEVER_THRESHOLD ? 0xfacc15 : this.currentTheme.boosterColor;
    this.uiGraphics.lineStyle(2, lineColor, 0.42);

    const numLines = 22;
    for (let i = 0; i < numLines; i++) {
      const angle = (i / numLines) * Math.PI * 2 + this.jellyZ * 0.005;
      const startDist = 80 + (i % 5) * 30;
      const endDist = startDist + 185 + (i % 3) * 60;
      this.uiGraphics.strokeLineShape(
        new Phaser.Geom.Line(
          centerX + Math.cos(angle) * startDist,
          centerY + Math.sin(angle) * startDist * 0.6,
          centerX + Math.cos(angle) * endDist,
          centerY + Math.sin(angle) * endDist * 0.6
        )
      );
    }
  }

  private renderJellyCube(screenW: number, screenH: number) {
    const s = GAME_CONFIG.JELLY_SIZE;
    const halfS = s * 0.5;
    const curW = halfS * this.squashFactor;
    const curH = s * this.stretchFactor;

    if (this.jellyY >= -40) {
      const shadowProj = this.project(this.jellyX, 1, this.jellyZ, screenW, screenH);
      if (shadowProj) {
        const shadowScale = Math.max(0.25, 1 - Math.max(0, this.jellyY) / 260);
        this.worldGraphics.fillStyle(0x000000, 0.42 * shadowScale);
        this.worldGraphics.fillEllipse(
          shadowProj.x,
          shadowProj.y,
          curW * 2.2 * shadowProj.scale * shadowScale,
          curW * 1.15 * shadowProj.scale * shadowScale
        );
      }
    }

    const bankTilt = Phaser.Math.Clamp((this.jellyTargetX - this.jellyX) * 0.06, -5, 5);
    const pFBL = this.project(this.jellyX - curW, this.jellyY - bankTilt * 0.4, this.jellyZ - halfS, screenW, screenH);
    const pFBR = this.project(this.jellyX + curW, this.jellyY + bankTilt * 0.4, this.jellyZ - halfS, screenW, screenH);
    const pFTL = this.project(this.jellyX - curW, this.jellyY + curH - bankTilt * 0.4, this.jellyZ - halfS, screenW, screenH);
    const pFTR = this.project(this.jellyX + curW, this.jellyY + curH + bankTilt * 0.4, this.jellyZ - halfS, screenW, screenH);
    const pBTL = this.project(this.jellyX - curW, this.jellyY + curH - bankTilt * 0.4, this.jellyZ + halfS, screenW, screenH);
    const pBTR = this.project(this.jellyX + curW, this.jellyY + curH + bankTilt * 0.4, this.jellyZ + halfS, screenW, screenH);
    if (!pFBL || !pFBR || !pFTL || !pFTR || !pBTL || !pBTR) return;

    let mainColor: number = this.selectedSkin.color;
    let topColor: number = this.selectedSkin.topColor;
    let sideColor: number = this.selectedSkin.sideColor;
    if (this.selectedSkin.id === 'rainbow-cube') {
      const c = Phaser.Display.Color.HSLToColor(this.rainbowHue / 360, 0.85, 0.6);
      mainColor = c.color;
      topColor = 0xffffff;
      sideColor = c.color;
    }

    if (this.boostStreak >= FEVER_THRESHOLD && !this.isDead) {
      const auraCenterX = (pFTL.x + pFBR.x) * 0.5;
      const auraCenterY = (pFTL.y + pFBR.y) * 0.5;
      this.worldGraphics.lineStyle(3, 0xfacc15, 0.65);
      this.worldGraphics.strokeCircle(auraCenterX, auraCenterY, (pFBR.x - pFBL.x) * 0.72);
    }

    this.fillQuad(pFTL, pFTR, pBTR, pBTL, topColor, 0.95);
    this.fillQuad(pFBL, pFBR, pFTR, pFTL, mainColor, 1);

    if (this.camX < this.jellyX) {
      const pBBL = this.project(this.jellyX - curW, this.jellyY, this.jellyZ + halfS, screenW, screenH);
      if (pBBL) this.fillQuad(pFBL, pBBL, pBTL, pFTL, sideColor, 0.95);
    } else {
      const pBBR = this.project(this.jellyX + curW, this.jellyY, this.jellyZ + halfS, screenW, screenH);
      if (pBBR) this.fillQuad(pFBR, pBBR, pBTR, pFTR, sideColor, 0.95);
    }

    const faceCenterX = (pFTL.x + pFBR.x) * 0.5;
    const faceCenterY = (pFTL.y + pFBR.y) * 0.5;
    const eyeScale = (pFBR.x - pFBL.x) * 0.2;

    if (!this.isDead) {
      const steerDelta = Phaser.Math.Clamp((this.jellyTargetX - this.jellyX) * 0.08, -eyeScale * 0.4, eyeScale * 0.4);
      this.worldGraphics.fillStyle(0xffffff, 1);
      this.worldGraphics.fillCircle(faceCenterX, faceCenterY - eyeScale * 0.25, eyeScale);
      const pupilScale = this.isAirborne ? 0.7 : 0.55;
      this.worldGraphics.fillStyle(this.selectedSkin.eyeColor, 1);
      this.worldGraphics.fillCircle(faceCenterX + steerDelta, faceCenterY - eyeScale * 0.25, eyeScale * pupilScale);
      this.worldGraphics.fillStyle(0xffffff, 0.95);
      this.worldGraphics.fillCircle(faceCenterX + steerDelta - eyeScale * 0.2, faceCenterY - eyeScale * 0.45, eyeScale * 0.22);
    } else {
      this.worldGraphics.lineStyle(3, this.selectedSkin.eyeColor, 1);
      this.worldGraphics.strokeLineShape(new Phaser.Geom.Line(faceCenterX - eyeScale, faceCenterY, faceCenterX - eyeScale * 0.2, faceCenterY + eyeScale * 0.5));
      this.worldGraphics.strokeLineShape(new Phaser.Geom.Line(faceCenterX + eyeScale, faceCenterY, faceCenterX + eyeScale * 0.2, faceCenterY + eyeScale * 0.5));
      this.worldGraphics.fillStyle(0x00f0ff, 0.85);
      this.worldGraphics.fillCircle(faceCenterX + eyeScale * 0.6, faceCenterY + eyeScale * 0.8, eyeScale * 0.25);
    }
  }
}
