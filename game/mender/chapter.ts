import { groveObjects } from './grove';
import { ruins, type V3 } from './level';
import { seaObjects } from './sea';
import { worksObjects } from './works';

export type ChapterId = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type Chapter1Milestone = 'broken' | 'tied' | 'rescued' | 'restored';
export type Chapter2Milestone = 'dormant' | 'bridged' | 'carrying' | 'revived';
export type Chapter3Milestone =
  | 'stopped'
  | 'weighted'
  | 'rotated'
  | 'routed'
  | 'water_restored';
export type Chapter4Milestone = 'stormy' | 'stabilized' | 'travelers_freed' | 'calm_restored';
export type Chapter5Milestone =
  | 'shrouded'
  | 'first_linked'
  | 'vault_bridged'
  | 'archive_unsealed'
  | 'door_opened';
export type Chapter6Milestone =
  | 'overloaded'
  | 'unloaded'
  | 'rewoven_bridge'
  | 'trial_aligned'
  | 'world_rewoven';
export type OpenWorldMilestone = 'exploring' | 'aeral_united';
export type Milestone =
  | Chapter1Milestone
  | Chapter2Milestone
  | Chapter3Milestone
  | Chapter4Milestone
  | Chapter5Milestone
  | Chapter6Milestone
  | OpenWorldMilestone;
export type ToolTarget =
  | 'bridge'
  | 'latch'
  | 'counterweight'
  | 'rotator'
  | 'stabilizer'
  | 'bell_west';
export type StoryEvent =
  | 'tied'
  | 'misaligned'
  | 'rescued'
  | 'restored'
  | 'bridged'
  | 'seed'
  | 'memory'
  | 'revived'
  | 'weighted'
  | 'rotated'
  | 'routed'
  | 'water_restored'
  | 'stabilized'
  | 'travelers_freed'
  | 'calm_restored'
  | 'first_linked'
  | 'vault_bridged'
  | 'archive_unsealed'
  | 'door_opened'
  | 'unloaded'
  | 'rewoven_bridge'
  | 'trial_aligned'
  | 'world_rewoven'
  | 'spark_found'
  | 'beacon_lit'
  | 'lore_read'
  | 'aeral_united';

const raisedAngle = 0.97;

/** One rotational degree of freedom. The counterweight or root tension raises the span when untied. */
export class Bridge {
  angle = raisedAngle;
  speed = 0;
  seated = false;
  constructor(
    readonly hinge: V3 = ruins.hinge,
    readonly span: number = ruins.span,
  ) {}
  reset(tied: boolean) {
    this.angle = tied ? 0 : raisedAngle;
    this.speed = 0;
    this.seated = tied;
  }
  get ring(): V3 {
    const [x, y, z] = this.hinge;
    return [x, y + 0.42 + this.span * Math.sin(this.angle), z + this.span * Math.cos(this.angle)];
  }
  step(dt: number, attached: boolean, pulling: boolean, tied: boolean) {
    if (tied) return;
    if (!attached) this.seated = false;
    const target = attached && (pulling || this.seated) ? 0 : raisedAngle;
    this.speed += (15 * (target - this.angle) - 6.1 * this.speed) * dt;
    this.angle = Math.max(0, Math.min(raisedAngle, this.angle + this.speed * dt));
    if (attached && pulling && this.angle < 0.045) this.seated = true;
  }
}

/** Chapter 3 Counterweight Winch: pull vertically from raised (0) to locked base (1). */
export class Counterweight {
  drop = 0; // 0 = raised (y=2.45), 1 = lowered & seated on lock-plate (y=0.58)
  speed = 0;
  seated = false;

  constructor(
    readonly ringX: number = worksObjects.counterweightRingX,
    readonly baseZ: number = worksObjects.counterweightBase[2],
  ) {}

  reset(locked: boolean) {
    this.drop = locked ? 1 : 0;
    this.speed = 0;
    this.seated = locked;
  }

  get y(): number {
    return 2.45 - this.drop * 1.87;
  }

  get ring(): V3 {
    return [this.ringX, this.y, this.baseZ];
  }

  step(dt: number, attached: boolean, pulling: boolean, locked: boolean) {
    if (locked) return;
    if (!attached) this.seated = false;
    const target = attached && (pulling || this.seated) ? 1 : 0;
    this.speed += (16 * (target - this.drop) - 6.4 * this.speed) * dt;
    this.drop = Math.max(0, Math.min(1, this.drop + this.speed * dt));
    if (attached && pulling && this.drop >= 0.955) this.seated = true;
  }
}

/** Chapter 3 Rotating Gear-Bridge Turntable: winds 90deg sideways (PI/2) to north-south lock (0). */
export class GearRotator {
  angle = Math.PI / 2;
  speed = 0;
  seated = false;

  reset(locked: boolean) {
    this.angle = locked ? 0 : Math.PI / 2;
    this.speed = 0;
    this.seated = locked;
  }

  get ring(): V3 {
    const [px, , pz] = worksObjects.rotatorPivot;
    const r = 3.7;
    return [px + Math.sin(this.angle) * r, 0.56, pz + Math.cos(this.angle) * r];
  }

  step(dt: number, attached: boolean, pulling: boolean, locked: boolean) {
    if (locked) return;
    if (!attached) this.seated = false;
    const target = attached && (pulling || this.seated) ? 0 : Math.PI / 2;
    this.speed += (14 * (target - this.angle) - 5.9 * this.speed) * dt;
    this.angle = Math.max(0, Math.min(Math.PI / 2, this.angle + this.speed * dt));
    if (attached && pulling && this.angle < 0.055) this.seated = true;
  }
}

export class Chapter {
  bridge: Bridge;
  counterweight: Counterweight;
  rotator: GearRotator;
  tool: ToolTarget | null = null;
  latch = 0;
  private latchSpeed = 0;
  pip: V3 = [...ruins.cage];
  seedPos: V3 = [...groveObjects.seedPedestal];
  memoryRead = false;
  openBridgeTied = false;

  constructor(
    public milestone: Milestone = 'broken',
    readonly chapterId: ChapterId = 1,
    hinge: V3 = ruins.hinge,
    span: number = ruins.span,
  ) {
    this.bridge = new Bridge(hinge, span);
    this.counterweight = new Counterweight(
      chapterId === 5 ? seaObjects.bellRingX : worksObjects.counterweightRingX,
      chapterId === 5 ? seaObjects.bellPlinth[2] : worksObjects.counterweightBase[2],
    );
    this.rotator = new GearRotator();
    this.reset();
  }

  get firstLinked(): boolean {
    if (this.chapterId !== 5) return false;
    return (
      this.milestone === 'first_linked' ||
      this.milestone === 'vault_bridged' ||
      this.milestone === 'archive_unsealed' ||
      this.milestone === 'door_opened'
    );
  }

  get unloaded(): boolean {
    if (this.chapterId !== 6) return true;
    return (
      this.milestone === 'unloaded' ||
      this.milestone === 'rewoven_bridge' ||
      this.milestone === 'trial_aligned' ||
      this.milestone === 'world_rewoven'
    );
  }

  get weighted(): boolean {
    if (this.chapterId === 5) return this.firstLinked;
    if (this.chapterId !== 3) return true;
    return (
      this.milestone === 'weighted' ||
      this.milestone === 'rotated' ||
      this.milestone === 'routed' ||
      this.milestone === 'water_restored'
    );
  }

  get tied() {
    if (this.chapterId === 7) {
      return this.openBridgeTied;
    }
    if (this.chapterId === 6) {
      return (
        this.milestone === 'rewoven_bridge' ||
        this.milestone === 'trial_aligned' ||
        this.milestone === 'world_rewoven'
      );
    }
    if (this.chapterId === 5) {
      return (
        this.milestone === 'vault_bridged' ||
        this.milestone === 'archive_unsealed' ||
        this.milestone === 'door_opened'
      );
    }
    if (this.chapterId === 4) {
      return (
        this.milestone === 'stabilized' ||
        this.milestone === 'travelers_freed' ||
        this.milestone === 'calm_restored'
      );
    }
    if (this.chapterId === 3) {
      return (
        this.milestone === 'rotated' ||
        this.milestone === 'routed' ||
        this.milestone === 'water_restored'
      );
    }
    return this.milestone !== 'broken' && this.milestone !== 'dormant';
  }
  get rescued() {
    return (
      this.chapterId >= 2 ||
      this.milestone === 'rescued' ||
      this.milestone === 'restored'
    );
  }
  get carryingSeed() {
    return this.chapterId === 2 && this.milestone === 'carrying';
  }
  get restoredAny() {
    return (
      this.milestone === 'restored' ||
      this.milestone === 'revived' ||
      this.milestone === 'water_restored' ||
      this.milestone === 'calm_restored' ||
      this.milestone === 'door_opened' ||
      this.milestone === 'world_rewoven' ||
      this.milestone === 'aeral_united'
    );
  }

  reset(player?: V3) {
    this.tool = null;
    this.bridge.reset(this.tied);
    this.counterweight.reset(this.weighted);
    this.rotator.reset(this.tied);
    this.latch = this.rescued ? 1 : 0;
    this.latchSpeed = 0;
    this.pip =
      this.rescued && player
        ? [player[0] + 0.78, player[1] + 0.65, player[2] + 0.35]
        : [ruins.cage[0], ruins.cage[1] + 0.86, ruins.cage[2]];
    if (this.chapterId === 2) {
      if (this.milestone === 'revived') {
        this.seedPos = [
          groveObjects.shrine[0],
          groveObjects.shrine[1] + 1.55,
          groveObjects.shrine[2],
        ];
      } else if (this.milestone === 'carrying' && player) {
        this.seedPos = [player[0] - 0.78, player[1] + 0.65, player[2] + 0.35];
      } else {
        this.seedPos = [
          groveObjects.seedPedestal[0],
          groveObjects.seedPedestal[1] + 1.25,
          groveObjects.seedPedestal[2],
        ];
      }
    }
  }

  get latchRing(): V3 {
    return [ruins.cage[0] + 0.82, ruins.cage[1] + 1.25 + this.latch * 0.95, ruins.cage[2] + 0.72];
  }

  follow(dt: number, player: V3, heading: number) {
    const blend = 1 - Math.exp(-3.7 * dt);
    if (this.rescued) {
      const target: V3 = [
        player[0] + 0.85 * Math.cos(heading) + 0.45 * Math.sin(heading),
        player[1] + 0.58,
        player[2] - 0.85 * Math.sin(heading) + 0.45 * Math.cos(heading),
      ];
      for (const axis of [0, 1, 2] as const) {
        this.pip[axis] += (target[axis] - this.pip[axis]) * blend;
      }
    }
    if (this.chapterId === 2 && this.milestone === 'carrying') {
      const seedTarget: V3 = [
        player[0] - 0.82 * Math.cos(heading) + 0.42 * Math.sin(heading),
        player[1] + 0.62,
        player[2] + 0.82 * Math.sin(heading) + 0.42 * Math.cos(heading),
      ];
      for (const axis of [0, 1, 2] as const) {
        this.seedPos[axis] += (seedTarget[axis] - this.seedPos[axis]) * blend;
      }
    } else if (this.chapterId === 2 && this.milestone === 'revived') {
      const shrineTarget: V3 = [
        groveObjects.shrine[0],
        groveObjects.shrine[1] + 1.65,
        groveObjects.shrine[2],
      ];
      for (const axis of [0, 1, 2] as const) {
        this.seedPos[axis] += (shrineTarget[axis] - this.seedPos[axis]) * blend;
      }
    }
  }

  step(dt: number, pull: boolean, tie: boolean): StoryEvent | undefined {
    if (this.chapterId === 7) {
      this.bridge.step(dt, this.tool === 'bridge', pull, this.openBridgeTied);
      if (tie && this.tool === 'bridge') {
        if (!this.bridge.seated) return 'misaligned';
        this.openBridgeTied = true;
        this.reset();
        return 'bridged';
      }
      return undefined;
    }
    if (this.chapterId === 6) {
      this.bridge.step(dt, this.tool === 'bridge', pull, this.tied);
      if (tie && this.tool === 'bridge') {
        if (!this.bridge.seated) return 'misaligned';
        this.milestone = 'rewoven_bridge';
        this.reset();
        return 'rewoven_bridge';
      }
      return undefined;
    }

    if (this.chapterId === 5) {
      this.counterweight.step(dt, this.tool === 'bell_west', pull, this.firstLinked);
      this.bridge.step(dt, this.tool === 'bridge', pull, this.tied);

      if (tie && this.tool === 'bell_west') {
        if (!this.counterweight.seated) return 'misaligned';
        this.milestone = 'first_linked';
        this.reset();
        return 'first_linked';
      }
      if (tie && this.tool === 'bridge') {
        if (!this.bridge.seated) return 'misaligned';
        this.milestone = 'vault_bridged';
        this.reset();
        return 'vault_bridged';
      }
      return undefined;
    }

    if (this.chapterId === 4) {
      this.bridge.step(dt, this.tool === 'stabilizer', pull, this.tied);
      if (tie && this.tool === 'stabilizer') {
        if (!this.bridge.seated) return 'misaligned';
        this.milestone = 'stabilized';
        this.reset();
        return 'stabilized';
      }
      return undefined;
    }

    if (this.chapterId === 3) {
      this.counterweight.step(dt, this.tool === 'counterweight', pull, this.weighted);
      this.rotator.step(dt, this.tool === 'rotator', pull, this.tied);

      if (tie && this.tool === 'counterweight') {
        if (!this.counterweight.seated) return 'misaligned';
        this.milestone = 'weighted';
        this.reset();
        return 'weighted';
      }
      if (tie && this.tool === 'rotator') {
        if (!this.rotator.seated) return 'misaligned';
        this.milestone = 'rotated';
        this.reset();
        return 'rotated';
      }
      return undefined;
    }

    this.bridge.step(dt, this.tool === 'bridge', pull, this.tied);
    if (tie && this.tool === 'bridge') {
      if (!this.bridge.seated) return 'misaligned';
      this.milestone = this.chapterId === 2 ? 'bridged' : 'tied';
      this.reset();
      return this.chapterId === 2 ? 'bridged' : 'tied';
    }
    if (this.chapterId === 1 && this.tied && !this.rescued) {
      const target = this.tool === 'latch' && pull ? 1 : 0;
      this.latchSpeed += (28 * (target - this.latch) - 8.2 * this.latchSpeed) * dt;
      this.latch = Math.max(0, Math.min(1, this.latch + this.latchSpeed * dt));
      if (this.latch >= 0.965) {
        this.milestone = 'rescued';
        this.reset();
        return 'rescued';
      }
    }
  }
}
