import { groveObjects } from './grove';
import { ruins, type V3 } from './level';

export type ChapterId = 1 | 2;
export type Chapter1Milestone = 'broken' | 'tied' | 'rescued' | 'restored';
export type Chapter2Milestone = 'dormant' | 'bridged' | 'carrying' | 'revived';
export type Milestone = Chapter1Milestone | Chapter2Milestone;
export type ToolTarget = 'bridge' | 'latch';
export type StoryEvent =
  | 'tied'
  | 'misaligned'
  | 'rescued'
  | 'restored'
  | 'bridged'
  | 'seed'
  | 'memory'
  | 'revived';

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

export class Chapter {
  bridge: Bridge;
  tool: ToolTarget | null = null;
  latch = 0;
  private latchSpeed = 0;
  pip: V3 = [...ruins.cage];
  seedPos: V3 = [...groveObjects.seedPedestal];
  memoryRead = false;

  constructor(
    public milestone: Milestone = 'broken',
    readonly chapterId: ChapterId = 1,
    hinge: V3 = ruins.hinge,
    span: number = ruins.span,
  ) {
    this.bridge = new Bridge(hinge, span);
    this.reset();
  }

  get tied() {
    return this.milestone !== 'broken' && this.milestone !== 'dormant';
  }
  get rescued() {
    return (
      this.chapterId === 2 ||
      this.milestone === 'rescued' ||
      this.milestone === 'restored'
    );
  }
  get carryingSeed() {
    return this.chapterId === 2 && this.milestone === 'carrying';
  }
  get restoredAny() {
    return this.milestone === 'restored' || this.milestone === 'revived';
  }

  reset(player?: V3) {
    this.tool = null;
    this.bridge.reset(this.tied);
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
