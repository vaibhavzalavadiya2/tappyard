import { ARCHETYPE_SPECS, SLIP_SHATTER_CONFIG } from './config';
import { detectGapCrossings, findCandidateGaps } from './gap';
import { SeededRng } from './rng';
import type {
  ArenaBounds,
  CandidateGap,
  ChainShard,
  ControlInput,
  GameEvent,
  GameMode,
  GlassFragment,
  HazardSphere,
  HudSnapshot,
  PopLabel,
  ShockRing,
  TrailPoint,
} from './types';
import { createFairHazard, pickArchetypeForWave, speedScaleForTime, targetHazardCount } from './waves';

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export class SlipShatterSimulation {
  bounds: ArenaBounds;
  mode: GameMode = 'start';

  playerX = 0;
  playerY = 0;
  playerVx = 0;
  playerVy = 0;
  private prevPlayerX = 0;
  private prevPlayerY = 0;

  score = 0;
  bestScore = 0;
  combo = 1;
  comboTimer = 0;
  comboMaxTimer: number = SLIP_SHATTER_CONFIG.comboBaseTimer;
  peakCombo = 1;
  maxChain = 0;
  totalSnaps = 0;
  lifetimeSnaps = 0;
  runCount = 0;
  totalChains = 0;
  elapsed = 0;
  isNewBest = false;

  shakeMag = 0;
  hitstopTimer = 0;
  flashAlpha = 0;
  reducedMotion = false;

  hazards: HazardSphere[] = [];
  candidateGaps: CandidateGap[] = [];
  shards: ChainShard[] = [];
  fragments: GlassFragment[] = [];
  rings: ShockRing[] = [];
  pops: PopLabel[] = [];
  trail: TrailPoint[] = [];

  private nextHazardId = 1;
  private sideSignByPair = new Map<string, number>();
  private lastSnapTimestamp = -10;
  private activeChainCounter = 0;
  private spawnCooldown = 0;
  private accumulator = 0;
  private rng: SeededRng;
  private trailTimer = 0;

  constructor(bounds: ArenaBounds = SLIP_SHATTER_CONFIG.desktopBounds, seed = 0x511b54a7) {
    this.bounds = { ...bounds };
    this.rng = new SeededRng(seed);
    this.initPools();
    this.resetAttract();
  }

  private initPools(): void {
    this.shards = Array.from({ length: SLIP_SHATTER_CONFIG.maxShards }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: SLIP_SHATTER_CONFIG.chainShardRadius,
      life: 0,
      maxLife: 1,
      depth: 1,
      sourceId: 0,
      yaw: 0,
      pitch: 0,
      roll: 0,
      vSpin: 0,
    }));
    this.fragments = Array.from({ length: SLIP_SHATTER_CONFIG.maxFragments }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      vrx: 0,
      vry: 0,
      vrz: 0,
      scale: 0.25,
      hot: 1,
      life: 0,
      maxLife: 0.65,
    }));
    this.rings = Array.from({ length: SLIP_SHATTER_CONFIG.maxRings }, () => ({
      active: false,
      x: 0,
      y: 0,
      r0: 0.5,
      r1: 4,
      life: 0,
      maxLife: 0.4,
      tone: 'cyan',
    }));
    this.pops = Array.from({ length: SLIP_SHATTER_CONFIG.maxPops }, () => ({
      active: false,
      x: 0,
      y: 0,
      text: '',
      tone: 'cyan',
      life: 0,
      maxLife: 0.85,
      scale: 1,
    }));
  }

  setBounds(bounds: ArenaBounds): void {
    this.bounds = { ...bounds };
    const limitX = Math.max(1, this.bounds.halfW - SLIP_SHATTER_CONFIG.playerVisRadius);
    const limitY = Math.max(1, this.bounds.halfH - SLIP_SHATTER_CONFIG.playerVisRadius);
    this.playerX = clamp(this.playerX, -limitX, limitX);
    this.playerY = clamp(this.playerY, -limitY, limitY);
  }

  /** Resets cleanly for animated Start Screen background matching Concept 1 spacing. */
  resetAttract(): void {
    this.mode = 'start';
    this.playerX = -2.2;
    this.playerY = 0;
    this.playerVx = 0;
    this.playerVy = 0;
    this.prevPlayerX = this.playerX;
    this.prevPlayerY = this.playerY;
    this.clearEntities();

    const preset: Array<[number, number, number, number]> = this.bounds.portrait
      ? [
          [-3.8, -5.6, 2.5, 1.4],
          [3.6, -4.4, -2.4, 1.9],
          [-2.2, 2.2, 2.8, -2.1],
          [2.8, 3.0, -2.5, -1.6],
          [0.4, 8.2, 1.8, -2.6],
        ]
      : [
          [-8.6, 1.2, 2.5, -1.8],
          [4.2, 4.9, -2.7, 1.6],
          [9.4, 0.2, -2.4, -2.2],
          [6.8, -3.4, -2.6, 1.8],
          [-2.2, -4.6, 2.9, 1.5],
        ];
    for (const [x, y, vx, vy] of preset) {
      const id = this.nextHazardId++;
      this.hazards.push({
        id,
        archetype: 'cruiser',
        state: 'alive',
        x,
        y,
        vx,
        vy,
        radius: ARCHETYPE_SPECS.cruiser.visRadius,
        hitRadius: ARCHETYPE_SPECS.cruiser.hitRadius,
        spawnTimer: 0,
        shatterTimer: 0,
        chainDepthPending: 0,
        chainDirX: 1,
        chainDirY: 0,
        rotAxisX: 0,
        rotAxisY: 1,
        rotAngle: id * 1.1,
        seed: id * 13.37,
        pulse: 0,
      });
    }
    this.candidateGaps = findCandidateGaps(this.hazards);
  }

  private clearEntities(): void {
    this.hazards = [];
    this.candidateGaps = [];
    this.sideSignByPair.clear();
    this.trail = [];
    for (const s of this.shards) s.active = false;
    for (const f of this.fragments) f.active = false;
    for (const r of this.rings) r.active = false;
    for (const p of this.pops) p.active = false;
  }

  startNewRun(seed?: number): void {
    this.runCount += 1;
    if (seed !== undefined) {
      this.rng = new SeededRng(seed);
    } else {
      const freshSeed = (Date.now() ^ ((Math.random() * 0xffffffff) >>> 0) ^ (this.runCount * 0x9e3779b9)) >>> 0;
      this.rng = new SeededRng(freshSeed);
    }
    this.mode = 'playing';
    this.score = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.comboMaxTimer = SLIP_SHATTER_CONFIG.comboBaseTimer;
    this.peakCombo = 1;
    this.maxChain = 0;
    this.totalSnaps = 0;
    this.totalChains = 0;
    this.elapsed = 0;
    this.isNewBest = false;
    this.shakeMag = 0;
    this.hitstopTimer = 0;
    this.flashAlpha = 0;
    this.lastSnapTimestamp = -10;
    this.activeChainCounter = 0;
    this.spawnCooldown = 0.45;
    this.accumulator = 0;

    this.playerX = 0;
    this.playerY = this.bounds.portrait ? 4.4 : 1.2;
    this.playerVx = 0;
    this.playerVy = 0;
    this.prevPlayerX = this.playerX;
    this.prevPlayerY = this.playerY;

    this.clearEntities();

    // Opening formation: first run presents centered welcoming seam ahead;
    // repeat runs (Play Again) rotate & vary opening angles safely above the player so every run feels fresh.
    const pairY = this.bounds.portrait ? -1.4 : -0.8;
    const isRepeat = seed === undefined && (this.runCount > 1 || this.lifetimeSnaps > 0);
    const pairAngle = isRepeat ? this.rng.range(-0.55, 0.55) : 0;
    const centerShiftX = isRepeat ? this.rng.range(-2.4, 2.4) : 0;
    const centerShiftY = isRepeat ? (this.bounds.portrait ? -2.6 + this.rng.range(-1.4, 0.8) : -1.5 + this.rng.range(-0.9, 0.3)) : pairY;
    const halfSep = isRepeat ? this.rng.range(2.3, 2.68) : 2.45;
    const ux = Math.cos(pairAngle);
    const uy = Math.sin(pairAngle);
    const nx = -uy;
    const ny = ux;
    const spd = isRepeat ? this.rng.range(0.85, 1.35) : 0.72;

    const makeStarter = (sign: -1 | 1, rotStart: number, seedVal: number): HazardSphere => {
      const x = clamp(
        centerShiftX + ux * halfSep * sign + nx * 0.22 * sign,
        -this.bounds.halfW + ARCHETYPE_SPECS.cruiser.visRadius + 0.2,
        this.bounds.halfW - ARCHETYPE_SPECS.cruiser.visRadius - 0.2
      );
      let y = clamp(
        centerShiftY + uy * halfSep * sign + ny * 0.22 * sign,
        -this.bounds.halfH + ARCHETYPE_SPECS.cruiser.visRadius + 0.2,
        this.bounds.halfH - ARCHETYPE_SPECS.cruiser.visRadius - 0.2
      );
      if (Math.hypot(x - this.playerX, y - this.playerY) < 2.45) {
        y = clamp(
          this.playerY - 2.65,
          -this.bounds.halfH + ARCHETYPE_SPECS.cruiser.visRadius + 0.2,
          this.bounds.halfH - ARCHETYPE_SPECS.cruiser.visRadius - 0.2
        );
      }
      return {
        id: this.nextHazardId++,
        archetype: 'cruiser',
        state: 'alive',
        x,
        y,
        vx: (-ux * spd + nx * 0.22) * sign,
        vy: (-uy * spd + ny * 0.22) * sign,
        radius: ARCHETYPE_SPECS.cruiser.visRadius,
        hitRadius: ARCHETYPE_SPECS.cruiser.hitRadius,
        spawnTimer: 0,
        shatterTimer: 0,
        chainDepthPending: 0,
        chainDirX: 1,
        chainDirY: 0,
        rotAxisX: 0,
        rotAxisY: sign,
        rotAngle: rotStart,
        seed: seedVal,
        pulse: 0,
      };
    };

    const h1 = makeStarter(-1, 0.3, 11.4 + this.runCount * 3.1);
    const h2 = makeStarter(1, 1.9, 27.9 + this.runCount * 5.7);
    this.hazards.push(h1, h2);

    // Three framing perimeter hazards matching Concept 1 density immediately
    for (let k = 0; k < 3; k++) {
      this.hazards.push(
        createFairHazard(
          this.nextHazardId++,
          'cruiser',
          0,
          this.bounds,
          this.playerX,
          this.playerY,
          this.hazards,
          this.rng,
          true
        )
      );
    }
    this.candidateGaps = findCandidateGaps(this.hazards);
  }

  /** Advances simulation via fixed 120 Hz accumulator; returns gameplay events fired during this call. */
  advance(dt: number, input: ControlInput): GameEvent[] {
    const safeDt = clamp(dt, 0, SLIP_SHATTER_CONFIG.maxFrameDt);
    this.accumulator += safeDt;
    const events: GameEvent[] = [];

    while (this.accumulator >= SLIP_SHATTER_CONFIG.fixedStep) {
      this.accumulator -= SLIP_SHATTER_CONFIG.fixedStep;
      const tickEvents = this.stepFixed(SLIP_SHATTER_CONFIG.fixedStep, input);
      if (tickEvents.length) events.push(...tickEvents);
      if (this.mode === 'gameover') {
        this.accumulator = 0;
        break;
      }
    }
    return events;
  }

  /** Single fixed 120 Hz physics tick (also callable directly in headless unit tests). */
  stepFixed(dt: number, input: ControlInput): GameEvent[] {
    const events: GameEvent[] = [];

    if (this.mode === 'paused') return events;

    if (this.mode === 'start') {
      this.elapsed += dt;
      this.stepHazards(dt, false);
      this.candidateGaps = findCandidateGaps(this.hazards);
      return events;
    }

    if (this.mode === 'gameover') {
      this.stepVfx(dt);
      this.shakeMag = Math.max(0, this.shakeMag - dt * 2.8);
      return events;
    }

    // Playing state
    this.shakeMag = Math.max(0, this.shakeMag - dt * 3.4);
    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 4.5);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      // Visual rings & pop text continue smoothly during hitstop punch; player input still updates velocity
      this.steerPlayerVelocity(dt, input);
      this.stepVfx(dt * 0.45);
      return events;
    }

    this.elapsed += dt;
    this.updateComboDecay(dt);

    // 1. Steer & integrate player orb smoothly
    this.prevPlayerX = this.playerX;
    this.prevPlayerY = this.playerY;
    this.steerPlayerVelocity(dt, input);
    this.playerX += this.playerVx * dt;
    this.playerY += this.playerVy * dt;

    const pLimX = this.bounds.halfW - SLIP_SHATTER_CONFIG.playerVisRadius;
    const pLimY = this.bounds.halfH - SLIP_SHATTER_CONFIG.playerVisRadius;
    if (this.playerX < -pLimX) {
      this.playerX = -pLimX;
      if (this.playerVx < 0) this.playerVx = -this.playerVx * 0.2;
    } else if (this.playerX > pLimX) {
      this.playerX = pLimX;
      if (this.playerVx > 0) this.playerVx = -this.playerVx * 0.2;
    }
    if (this.playerY < -pLimY) {
      this.playerY = -pLimY;
      if (this.playerVy < 0) this.playerVy = -this.playerVy * 0.2;
    } else if (this.playerY > pLimY) {
      this.playerY = pLimY;
      if (this.playerVy > 0) this.playerVy = -this.playerVy * 0.2;
    }

    // Record silky energy ribbon trail
    this.trailTimer += dt;
    if (this.trailTimer >= 1 / 60 || this.trail.length === 0) {
      this.trailTimer = 0;
      this.trail.unshift({ x: this.playerX, y: this.playerY });
      if (this.trail.length > SLIP_SHATTER_CONFIG.maxTrail) {
        this.trail.pop();
      }
    }

    // 2. Step hazard movement, Seekers, spawning timers, and shard-triggered delayed shatters
    this.stepHazards(dt, true, events);

    // 3. Step live Chain Shards and collect hit hazards
    this.stepChainShards(dt, events);

    // 4. Player collision check against alive spheres (forgiving core radius!)
    for (const h of this.hazards) {
      if (h.state !== 'alive') continue;
      const dist = Math.hypot(this.playerX - h.x, this.playerY - h.y);
      if (dist < SLIP_SHATTER_CONFIG.playerHitRadius + h.hitRadius) {
        this.mode = 'gameover';
        this.shakeMag = Math.max(this.shakeMag, 0.72);
        this.spawnRing(this.playerX, this.playerY, 0.6, 5.2, 'orange');
        this.spawnFragments(this.playerX, this.playerY, 0.4, 16, 1.35);
        events.push({ type: 'player_hit', combo: this.combo });
        return events;
      }
    }

    // 5. Dynamic gap traversal detection (swept line intersection + single-pass ID lock)
    const speed = Math.hypot(this.playerVx, this.playerVy);
    const passes = detectGapCrossings(
      this.hazards,
      this.prevPlayerX,
      this.prevPlayerY,
      this.playerX,
      this.playerY,
      speed,
      this.sideSignByPair
    );

    if (passes.length > 0) {
      const isDoubleSnap =
        passes.length >= 2 ||
        this.elapsed - this.lastSnapTimestamp <= SLIP_SHATTER_CONFIG.doubleSnapWindowSec;
      this.lastSnapTimestamp = this.elapsed;

      for (const pass of passes) {
        const a = this.hazards.find((h) => h.id === pass.idA && h.state === 'alive');
        const b = this.hazards.find((h) => h.id === pass.idB && h.state === 'alive');
        if (!a || !b) continue;

        this.totalSnaps += 1;
        this.lifetimeSnaps += 1;
        this.activeChainCounter = 1;

        const comboStep = pass.tier === 'perfect' ? 2 : 1;
        this.combo = Math.min(30, this.combo + comboStep + (isDoubleSnap ? 1 : 0));
        if (this.combo > this.peakCombo) this.peakCombo = this.combo;
        this.comboMaxTimer = Math.max(
          SLIP_SHATTER_CONFIG.comboMinTimer,
          SLIP_SHATTER_CONFIG.comboBaseTimer - (this.combo - 1) * 0.08
        );
        this.comboTimer = this.comboMaxTimer;

        const basePts =
          pass.tier === 'perfect'
            ? SLIP_SHATTER_CONFIG.scorePerfect
            : pass.tier === 'close'
            ? SLIP_SHATTER_CONFIG.scoreClose
            : SLIP_SHATTER_CONFIG.scoreNormal;
        const pts = basePts * this.combo + (isDoubleSnap ? SLIP_SHATTER_CONFIG.scoreDoubleBonus : 0);
        this.awardPoints(pts, events);

        // Compute outward repulsion vectors + exit angle bias
        const playerNorm = Math.max(0.001, speed);
        const exitDirX = this.playerVx / playerNorm;
        const exitDirY = this.playerVy / playerNorm;

        this.shatterSphere(a, b.x, b.y, pass.tier === 'perfect', exitDirX, exitDirY, 1);
        this.shatterSphere(b, a.x, a.y, pass.tier === 'perfect', exitDirX, exitDirY, 1);

        // Visual + tactile pop matching Concept 3
        this.spawnRing(pass.midX, pass.midY, 0.9, pass.tier === 'perfect' ? 6.2 : 4.8, 'cyan');
        if (isDoubleSnap) {
          this.spawnPop(pass.midX, pass.midY + 0.9, `DOUBLE SNAP! +${pts}`, 'gold', 1.15);
          events.push({ type: 'snap_double', combo: this.combo, points: pts });
        } else if (pass.tier === 'perfect') {
          this.spawnPop(pass.midX, pass.midY + 0.75, 'PERFECT SNAP!', 'lime', 1.15);
          events.push({ type: 'snap_perfect', combo: this.combo, points: pts });
        } else if (pass.tier === 'close') {
          this.spawnPop(pass.midX, pass.midY + 0.65, `CLOSE SNAP +${pts}`, 'cyan', 1.0);
          events.push({ type: 'snap_close', combo: this.combo, points: pts });
        } else {
          this.spawnPop(pass.midX, pass.midY + 0.55, `+${pts}`, 'cyan', 0.9);
          events.push({ type: 'snap_normal', combo: this.combo, points: pts });
        }

        if (!this.reducedMotion) {
          if (pass.tier === 'perfect') {
            this.hitstopTimer = Math.max(this.hitstopTimer, SLIP_SHATTER_CONFIG.hitstopPerfectSec);
            this.shakeMag = Math.max(this.shakeMag, 0.42);
          } else if (pass.tier === 'close') {
            this.hitstopTimer = Math.max(this.hitstopTimer, SLIP_SHATTER_CONFIG.hitstopCloseSec);
            this.shakeMag = Math.max(this.shakeMag, 0.26);
          } else {
            this.shakeMag = Math.max(this.shakeMag, 0.16);
          }
        }
      }
    }

    // 6. Clean up dead hazards & maintain dynamic wave population
    this.hazards = this.hazards.filter((h) => h.state !== 'shattering' || h.shatterTimer > 0);
    this.maintainPopulation(dt);

    // 7. Recompute visible candidate cyan gaps + step VFX pools
    this.candidateGaps = findCandidateGaps(this.hazards);
    this.stepVfx(dt);

    return events;
  }

  private steerPlayerVelocity(dt: number, input: ControlInput): void {
    const mag = Math.hypot(input.moveX, input.moveY);
    const nx = mag > 1 ? input.moveX / mag : input.moveX;
    const ny = mag > 1 ? input.moveY / mag : input.moveY;
    const tvx = nx * SLIP_SHATTER_CONFIG.playerMaxSpeed;
    const tvy = ny * SLIP_SHATTER_CONFIG.playerMaxSpeed;
    const maxDelta = SLIP_SHATTER_CONFIG.playerAccel * dt;

    this.playerVx += clamp(tvx - this.playerVx, -maxDelta, maxDelta);
    this.playerVy += clamp(tvy - this.playerVy, -maxDelta, maxDelta);
  }

  private updateComboDecay(dt: number): void {
    if (this.combo <= 1) {
      this.comboTimer = 0;
      return;
    }
    this.comboTimer -= dt;
    if (this.comboTimer <= 0) {
      this.combo -= 1;
      if (this.combo > 1) {
        this.comboMaxTimer = Math.max(
          SLIP_SHATTER_CONFIG.comboMinTimer,
          SLIP_SHATTER_CONFIG.comboBaseTimer - (this.combo - 1) * 0.08
        );
        this.comboTimer = this.comboMaxTimer * 0.65;
      } else {
        this.comboTimer = 0;
      }
    }
  }

  private awardPoints(points: number, events: GameEvent[]): void {
    this.score += Math.round(points);
    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      if (!this.isNewBest) {
        this.isNewBest = true;
        events.push({ type: 'new_best', combo: this.combo, points: this.bestScore });
      }
    }
  }

  private shatterSphere(
    h: HazardSphere,
    awayFromX: number,
    awayFromY: number,
    isPerfect: boolean,
    biasX: number,
    biasY: number,
    depth: number
  ): void {
    h.state = 'shattering';
    h.shatterTimer = 0;

    // 3D beveled fragments pool
    const fragCount = h.archetype === 'monolith' ? 22 : h.archetype === 'cruiser' ? 16 : 12;
    this.spawnFragments(h.x, h.y, h.radius * 0.6, fragCount, isPerfect ? 1.25 : 1.0);

    // Deterministic radial Chain Shards aimed outward along repulsion vector + player momentum bias
    if (depth <= SLIP_SHATTER_CONFIG.chainMaxDepth) {
      const spec = ARCHETYPE_SPECS[h.archetype];
      const count = isPerfect ? spec.perfectShards : spec.baseShards;
      const dx = h.x - awayFromX;
      const dy = h.y - awayFromY;
      const d = Math.hypot(dx, dy);
      const baseX = d > 1e-4 ? dx / d : biasX;
      const baseY = d > 1e-4 ? dy / d : biasY;
      const aimX = baseX * 0.72 + biasX * 0.28;
      const aimY = baseY * 0.72 + biasY * 0.28;
      const baseAngle = Math.atan2(aimY, aimX);
      const spread = isPerfect ? 1.15 : 0.75;

      for (let k = 0; k < count; k++) {
        const frac = count === 1 ? 0 : k / (count - 1) - 0.5;
        const angle = baseAngle + frac * spread;
        this.spawnChainShard(
          h.x + Math.cos(angle) * (h.radius * 0.45),
          h.y + Math.sin(angle) * (h.radius * 0.45),
          Math.cos(angle) * SLIP_SHATTER_CONFIG.chainShardSpeed,
          Math.sin(angle) * SLIP_SHATTER_CONFIG.chainShardSpeed,
          depth + 1,
          h.id
        );
      }
    }
  }

  private stepHazards(dt: number, allowSeekersAndBounce: boolean, events?: GameEvent[]): void {
    const spdCap = 6.6 * speedScaleForTime(this.elapsed);

    for (const h of this.hazards) {
      if (h.state === 'spawning') {
        h.spawnTimer -= dt;
        if (h.spawnTimer <= 0) {
          h.state = 'alive';
          h.spawnTimer = 0;
        }
        continue;
      }

      if (h.state === 'shattering') {
        h.shatterTimer -= dt;
        if (h.shatterTimer <= 0 && h.chainDepthPending > 0) {
          const depth = h.chainDepthPending;
          h.chainDepthPending = 0;
          this.totalChains += 1;
          this.activeChainCounter += 1;
          if (this.activeChainCounter > this.maxChain) this.maxChain = this.activeChainCounter;

          const pts = SLIP_SHATTER_CONFIG.scoreChainPerHop * this.activeChainCounter * this.combo;
          if (events) {
            this.awardPoints(pts, events);
            events.push({
              type: 'chain_hit',
              combo: this.combo,
              chainDepth: this.activeChainCounter,
              points: pts,
            });
          }

          this.shatterSphere(
            h,
            h.x - h.chainDirX,
            h.y - h.chainDirY,
            false,
            h.chainDirX,
            h.chainDirY,
            depth
          );
          this.spawnRing(h.x, h.y, h.radius * 0.7, h.radius * 2.5, 'orange');
          this.spawnPop(h.x, h.y + 0.55, `CHAIN x${this.activeChainCounter}!`, 'orange', 1.08);
          if (!this.reducedMotion) {
            this.hitstopTimer = Math.max(this.hitstopTimer, SLIP_SHATTER_CONFIG.hitstopChainSec * 0.65);
            this.shakeMag = Math.max(this.shakeMag, 0.34);
          }
        }
        continue;
      }

      // Gentle Seeker turn curve
      if (allowSeekersAndBounce && h.archetype === 'seeker') {
        const curSpd = Math.hypot(h.vx, h.vy);
        if (curSpd > 0.1) {
          const curAng = Math.atan2(h.vy, h.vx);
          const wantAng = Math.atan2(this.playerY - h.y, this.playerX - h.x);
          let diff = wantAng - curAng;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const turn = clamp(diff, -ARCHETYPE_SPECS.seeker.turnRate * dt, ARCHETYPE_SPECS.seeker.turnRate * dt);
          const nextAng = curAng + turn;
          const finalSpd = Math.min(curSpd, spdCap);
          h.vx = Math.cos(nextAng) * finalSpd;
          h.vy = Math.sin(nextAng) * finalSpd;
        }
      }

      h.x += h.vx * dt;
      h.y += h.vy * dt;

      // Roll sphere naturally along movement direction
      const moveLen = Math.hypot(h.vx, h.vy) * dt;
      if (moveLen > 1e-5) {
        h.rotAngle += moveLen / h.radius;
        h.rotAxisX = -h.vy / (Math.hypot(h.vx, h.vy) || 1);
        h.rotAxisY = h.vx / (Math.hypot(h.vx, h.vy) || 1);
      }

      // Rail containment bounce
      const limX = this.bounds.halfW - h.radius;
      const limY = this.bounds.halfH - h.radius;
      if (h.x < -limX) {
        h.x = -limX;
        h.vx = Math.abs(h.vx);
      } else if (h.x > limX) {
        h.x = limX;
        h.vx = -Math.abs(h.vx);
      }
      if (h.y < -limY) {
        h.y = -limY;
        h.vy = Math.abs(h.vy);
      } else if (h.y > limY) {
        h.y = limY;
        h.vy = -Math.abs(h.vy);
      }
    }

    if (!allowSeekersAndBounce) return;

    // Soft sphere-sphere elastic bounce when spheres close right past tight Perfect gap (< hitA + hitB + 0.14)
    const len = this.hazards.length;
    for (let i = 0; i < len; i++) {
      const a = this.hazards[i];
      if (a.state !== 'alive') continue;
      for (let j = i + 1; j < len; j++) {
        const b = this.hazards[j];
        if (b.state !== 'alive') continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const minSep = a.hitRadius + b.hitRadius + 0.12;
        if (dist > 1e-4 && dist < minSep) {
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = (minSep - dist) * 0.5;
          a.x -= nx * overlap;
          a.y -= ny * overlap;
          b.x += nx * overlap;
          b.y += ny * overlap;

          const rvx = b.vx - a.vx;
          const rvy = b.vy - a.vy;
          const sepVel = rvx * nx + rvy * ny;
          if (sepVel < 0) {
            const imp = -sepVel;
            a.vx -= nx * imp;
            a.vy -= ny * imp;
            b.vx += nx * imp;
            b.vy += ny * imp;
          }
        }
      }
    }
  }

  private stepChainShards(dt: number, events: GameEvent[]): void {
    for (const sh of this.shards) {
      if (!sh.active) continue;
      sh.life -= dt;
      if (sh.life <= 0) {
        sh.active = false;
        continue;
      }
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;
      sh.roll += sh.vSpin * dt;

      if (Math.abs(sh.x) >= this.bounds.halfW || Math.abs(sh.y) >= this.bounds.halfH) {
        this.spawnFragments(clamp(sh.x, -this.bounds.halfW, this.bounds.halfW), clamp(sh.y, -this.bounds.halfH, this.bounds.halfH), 0.2, 4, 0.7);
        sh.active = false;
        continue;
      }

      for (const h of this.hazards) {
        if (h.state !== 'alive' || h.id === sh.sourceId) continue;
        if (Math.hypot(sh.x - h.x, sh.y - h.y) <= h.radius + sh.radius) {
          sh.active = false;
          const spLen = Math.hypot(sh.vx, sh.vy) || 1;
          h.state = 'shattering';
          h.shatterTimer = SLIP_SHATTER_CONFIG.chainStaggerSec;
          h.chainDepthPending = sh.depth;
          h.chainDirX = sh.vx / spLen;
          h.chainDirY = sh.vy / spLen;
          this.spawnRing(sh.x, sh.y, 0.3, 1.8, 'orange');
          void events;
          break;
        }
      }
    }
  }

  private maintainPopulation(dt: number): void {
    this.spawnCooldown -= dt;
    const desired = targetHazardCount(this.elapsed);
    const living = this.hazards.length;
    if (living >= desired) return;

    // Immediate breather reinforcement if arena falls below 3 hazards cleanly
    if (this.spawnCooldown <= 0 || living < 3) {
      this.spawnCooldown = living < 3 ? 0.18 : 0.52;
      const arch = pickArchetypeForWave(this.elapsed, this.rng);
      this.hazards.push(
        createFairHazard(
          this.nextHazardId++,
          arch,
          this.elapsed,
          this.bounds,
          this.playerX,
          this.playerY,
          this.hazards,
          this.rng,
          false
        )
      );
    }
  }

  private spawnChainShard(
    x: number,
    y: number,
    vx: number,
    vy: number,
    depth: number,
    sourceId: number
  ): void {
    for (const sh of this.shards) {
      if (sh.active) continue;
      sh.active = true;
      sh.x = x;
      sh.y = y;
      sh.vx = vx;
      sh.vy = vy;
      sh.radius = SLIP_SHATTER_CONFIG.chainShardRadius;
      sh.life = SLIP_SHATTER_CONFIG.chainShardMaxLife;
      sh.maxLife = SLIP_SHATTER_CONFIG.chainShardMaxLife;
      sh.depth = depth;
      sh.sourceId = sourceId;
      sh.yaw = Math.atan2(vy, vx);
      sh.pitch = 0.2;
      sh.roll = 0;
      sh.vSpin = this.rng.range(-12, 12);
      return;
    }
  }

  private spawnFragments(x: number, y: number, spread: number, count: number, boost: number): void {
    let spawned = 0;
    for (const f of this.fragments) {
      if (f.active) continue;
      const ang = this.rng.range(0, Math.PI * 2);
      const speed = this.rng.range(3.5, 11.5) * boost;
      f.active = true;
      f.x = x + Math.cos(ang) * this.rng.range(0, spread);
      f.y = y + Math.sin(ang) * this.rng.range(0, spread);
      f.z = this.rng.range(0.15, 0.85);
      f.vx = Math.cos(ang) * speed;
      f.vy = Math.sin(ang) * speed;
      f.vz = this.rng.range(2.2, 6.4);
      f.rx = this.rng.range(0, 6.28);
      f.ry = this.rng.range(0, 6.28);
      f.rz = this.rng.range(0, 6.28);
      f.vrx = this.rng.range(-11, 11);
      f.vry = this.rng.range(-11, 11);
      f.vrz = this.rng.range(-11, 11);
      f.scale = this.rng.range(0.24, 0.56);
      f.hot = this.rng.range(0.55, 1.0);
      f.maxLife = this.rng.range(0.45, 0.78);
      f.life = f.maxLife;
      spawned += 1;
      if (spawned >= count) return;
    }
  }

  private spawnRing(x: number, y: number, r0: number, r1: number, tone: 'cyan' | 'lime' | 'orange'): void {
    for (const r of this.rings) {
      if (r.active) continue;
      r.active = true;
      r.x = x;
      r.y = y;
      r.r0 = r0;
      r.r1 = r1;
      r.maxLife = tone === 'cyan' ? 0.42 : 0.36;
      r.life = r.maxLife;
      r.tone = tone;
      return;
    }
  }

  private spawnPop(
    x: number,
    y: number,
    text: string,
    tone: 'cyan' | 'lime' | 'orange' | 'gold',
    scale: number
  ): void {
    for (const p of this.pops) {
      if (p.active) continue;
      p.active = true;
      p.x = clamp(x, -this.bounds.halfW + 2.4, this.bounds.halfW - 2.4);
      p.y = clamp(y, -this.bounds.halfH + 1.2, this.bounds.halfH - 1.2);
      p.text = text;
      p.tone = tone;
      p.maxLife = 0.85;
      p.life = 0.85;
      p.scale = scale;
      return;
    }
  }

  private stepVfx(dt: number): void {
    const tumbleScale = this.reducedMotion ? 0.25 : 1.0;

    for (const f of this.fragments) {
      if (!f.active) continue;
      f.life -= dt;
      if (f.life <= 0) {
        f.active = false;
        continue;
      }
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.z = Math.max(0.05, f.z + f.vz * dt);
      f.vz -= 16 * dt;
      if (f.z <= 0.06 && f.vz < 0) {
        f.vz = -f.vz * 0.32;
        f.vx *= 0.72;
        f.vy *= 0.72;
      }
      f.vx *= Math.max(0, 1 - 1.4 * dt);
      f.vy *= Math.max(0, 1 - 1.4 * dt);
      // Contain glass chips cleanly inside arena rails
      f.x = clamp(f.x, -this.bounds.halfW + 0.25, this.bounds.halfW - 0.25);
      f.y = clamp(f.y, -this.bounds.halfH + 0.25, this.bounds.halfH - 0.25);
      f.rx += f.vrx * tumbleScale * dt;
      f.ry += f.vry * tumbleScale * dt;
      f.rz += f.vrz * tumbleScale * dt;
    }

    for (const r of this.rings) {
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) r.active = false;
    }

    for (const p of this.pops) {
      if (!p.active) continue;
      p.life -= dt;
      p.y -= dt * 0.65;
      if (p.life <= 0) p.active = false;
    }
  }

  snapshot(): HudSnapshot {
    let activeHazards = 0;
    for (const h of this.hazards) {
      if (h.state === 'alive') activeHazards += 1;
    }
    return {
      mode: this.mode,
      score: this.score,
      bestScore: this.bestScore,
      combo: this.combo,
      comboTimer: this.comboTimer,
      comboMaxTimer: this.comboMaxTimer,
      peakCombo: this.peakCombo,
      maxChain: this.maxChain,
      totalSnaps: this.totalSnaps,
      lifetimeSnaps: this.lifetimeSnaps,
      totalChains: this.totalChains,
      elapsed: this.elapsed,
      isNewBest: this.isNewBest,
      activeHazards,
    };
  }
}
