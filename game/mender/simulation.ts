import { crossing, ruins, type Crossing, type Solid, type V3 } from './level';
import { Chapter, type Milestone, type StoryEvent, type ToolTarget } from './chapter';

export const STEP = 1 / 120;
const EXTENT: V3 = [0.3, 0.55, 0.3];
const AXES = [0, 1, 2] as const;
export const clamp = (value: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, value));
export interface FrameInput {
  x: number;
  z: number;
  jump: boolean;
  thread: boolean;
  pull?: boolean;
  tie?: boolean;
  interact?: boolean;
}
export const neutral = (): FrameInput => ({ x: 0, z: 0, jump: false, thread: false });
export type Signal = StoryEvent | 'attach' | 'release' | 'blocked' | 'land' | 'jump' | 'checkpoint' | 'return';

// Slab intersection along a finite segment, also used by the camera boom.
export function firstHit(from: V3, to: V3, box: Solid, padding = 0): number {
  let near = 0,
    far = 1;
  for (const i of AXES) {
    const lo = box.center[i] - box.size[i] / 2 - padding;
    const hi = box.center[i] + box.size[i] / 2 + padding;
    const delta = to[i] - from[i];
    if (Math.abs(delta) < 1e-8) {
      if (from[i] < lo || from[i] > hi) return Infinity;
      continue;
    }
    const a = (lo - from[i]) / delta,
      b = (hi - from[i]) / delta;
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
    if (near > far) return Infinity;
  }
  return near;
}

export class Playground {
  p: V3 = [0, 0, 0];
  v: V3 = [0, 0, 0];
  grounded = true;
  heading = 0;
  rope = 0;
  tension = 0;
  checkpoint: number;
  readonly chapter: Chapter;
  private readonly repairedSolids: Solid[];
  private swingPoint: V3;
  private coyote = 0;
  private buffer = 0;
  constructor(
    readonly level: Crossing = crossing,
    checkpoint = 0,
    milestone?: Milestone,
  ) {
    const chId = level.chapterId ?? 1;
    const initMilestone: Milestone =
      milestone ?? (chId === 3 ? 'stopped' : chId === 2 ? 'dormant' : 'broken');
    const deck = level.deck ?? ruins.deck;
    this.chapter = new Chapter(
      initMilestone,
      chId,
      level.hinge ?? ruins.hinge,
      level.span ?? ruins.span,
    );
    this.repairedSolids = [...level.solids, deck];
    this.swingPoint = level.anchor;
    this.checkpoint = level.checkpoints[checkpoint] ? checkpoint : 0;
    this.respawn();
  }
  respawn() {
    const feet = this.level.checkpoints[this.checkpoint].feet;
    this.p = [feet[0], feet[1] + EXTENT[1], feet[2]];
    this.v = [0, 0, 0];
    this.heading = 0;
    this.grounded = true;
    this.coyote = this.buffer = this.rope = this.tension = 0;
    this.chapter.reset(this.p);
  }
  get solids() {
    return this.chapter.tied ? this.repairedSolids : this.level.solids;
  }
  get attached() {
    return !!this.rope || !!this.chapter.tool;
  }
  get targetKind(): ToolTarget | 'swing' {
    if (this.chapter.tool) return this.chapter.tool;
    if (this.level.chapterId === 3) {
      if (this.rope || this.p[2] > -7.2) return 'swing';
      if (!this.chapter.weighted && this.checkpoint >= 1 && this.p[2] > -24) return 'counterweight';
      if (this.chapter.weighted && !this.chapter.tied && this.checkpoint >= 1 && this.p[2] > -24) {
        return 'rotator';
      }
      return 'swing';
    }
    if (this.level.chapterId === 2) {
      if (this.rope || this.p[2] > -7.5) return 'swing';
      if (!this.chapter.tied && this.checkpoint >= 1 && this.p[2] > -21) return 'bridge';
      return 'swing';
    }
    if (this.rope || !this.checkpoint || this.p[2] > -7) return 'swing';
    if (!this.chapter.tied) return 'bridge';
    if (!this.chapter.rescued) return 'latch';
    return 'swing';
  }
  get targetPoint(): V3 {
    if (this.rope) return this.swingPoint;
    if (this.targetKind === 'bridge') return this.chapter.bridge.ring;
    if (this.targetKind === 'latch') return this.chapter.latchRing;
    if (this.targetKind === 'counterweight') return this.chapter.counterweight.ring;
    if (this.targetKind === 'rotator') return this.chapter.rotator.ring;
    if ((this.level.chapterId === 2 || this.level.chapterId === 3) && this.level.anchors?.length) {
      const h = this.hand;
      const isCh3 = this.level.chapterId === 3;
      const canFinal = isCh3
        ? this.chapter.milestone === 'routed' || this.chapter.milestone === 'water_restored'
        : this.chapter.milestone === 'carrying' || this.chapter.milestone === 'revived';
      const splitZ = isCh3 ? -30 : -28;
      const candidates = this.level.anchors.filter(
        (a) => (a[2] > splitZ || canFinal) && a[2] <= this.p[2] + 1.55,
      );
      let best = this.level.anchors[this.level.anchors.length - 1];
      let bestDist = Infinity;
      for (const a of candidates) {
        const d = Math.hypot(h[0] - a[0], h[1] - a[1], h[2] - a[2]);
        if (d < bestDist) {
          bestDist = d;
          best = a;
        }
      }
      return best;
    }
    return this.chapter.rescued && this.p[2] < -20 ? ruins.finalAnchor : this.level.anchor;
  }
  get hand(): V3 {
    const c = Math.cos(this.heading),
      s = Math.sin(this.heading);
    return [this.p[0] + 0.33 * c - 0.2 * s, this.p[1] + 0.22, this.p[2] - 0.33 * s - 0.2 * c];
  }
  clearLine() {
    return !this.solids.some((s) => firstHit(this.hand, this.targetPoint, s) <= 1);
  }
  distance() {
    const h = this.hand,
      a = this.targetPoint;
    return Math.hypot(h[0] - a[0], h[1] - a[1], h[2] - a[2]);
  }
  canAttach() {
    if (this.targetKind === 'latch' && this.checkpoint < 2) return false;
    if (
      this.level.chapterId === 2 &&
      this.targetKind === 'swing' &&
      this.targetPoint[2] < -28 &&
      this.chapter.milestone !== 'carrying' &&
      this.chapter.milestone !== 'revived'
    ) {
      return false;
    }
    if (
      this.level.chapterId === 3 &&
      this.targetKind === 'swing' &&
      this.targetPoint[2] < -30 &&
      this.chapter.milestone !== 'routed' &&
      this.chapter.milestone !== 'water_restored'
    ) {
      return false;
    }
    const range =
      this.targetKind === 'bridge' || this.targetKind === 'rotator'
        ? 11.5
        : this.targetKind === 'counterweight'
        ? 10.5
        : this.targetKind === 'latch'
        ? 6
        : 8.2;
    return this.distance() <= range && this.clearLine();
  }
  get atMemoryStone() {
    if (
      (this.level.chapterId !== 2 && this.level.chapterId !== 3) ||
      !this.level.memoryStone ||
      this.chapter.memoryRead
    ) {
      return false;
    }
    return (
      this.grounded &&
      Math.hypot(this.p[0] - this.level.memoryStone[0], this.p[2] - this.level.memoryStone[2]) < 3.1
    );
  }
  get atPowerConduit() {
    if (
      this.level.chapterId !== 3 ||
      !this.level.powerConduit ||
      this.chapter.milestone !== 'rotated'
    ) {
      return false;
    }
    return (
      this.grounded &&
      Math.hypot(this.p[0] - this.level.powerConduit[0], this.p[2] - this.level.powerConduit[2]) < 3.2
    );
  }
  get atSeedPedestal() {
    if (
      this.level.chapterId !== 2 ||
      !this.level.seedPedestal ||
      this.chapter.milestone !== 'bridged'
    ) {
      return false;
    }
    return (
      this.grounded &&
      Math.hypot(
        this.p[0] - this.level.seedPedestal[0],
        this.p[2] - this.level.seedPedestal[2],
      ) < 3.2
    );
  }
  get atShrine() {
    if (this.level.chapterId === 3) {
      const sh = this.level.shrine;
      return (
        Boolean(sh) &&
        this.chapter.milestone === 'routed' &&
        this.checkpoint === 3 &&
        this.grounded &&
        Math.hypot(this.p[0] - sh![0], this.p[2] - sh![2]) < 3.55
      );
    }
    if (this.level.chapterId === 2) {
      const sh = this.level.shrine;
      return (
        Boolean(sh) &&
        this.chapter.milestone === 'carrying' &&
        this.checkpoint === 3 &&
        this.grounded &&
        Math.hypot(this.p[0] - sh![0], this.p[2] - sh![2]) < 3.55
      );
    }
    return (
      this.chapter.milestone === 'rescued' &&
      this.checkpoint === 3 &&
      this.grounded &&
      Math.hypot(this.p[0] - ruins.shrine[0], this.p[2] - ruins.shrine[2]) < 3.45
    );
  }
  toggle(): Signal {
    if (this.attached) {
      this.chapter.tool = null;
      this.rope = this.tension = 0;
      return 'release';
    }
    if (!this.canAttach()) return 'blocked';
    const kind = this.targetKind;
    if (kind !== 'swing') {
      this.chapter.tool = kind;
      return 'attach';
    }
    this.swingPoint = this.targetPoint;
    this.rope = clamp(this.distance() * 0.76, 1.3, 5.6);
    return 'attach';
  }
  private moveAxis(i: 0 | 1 | 2): number {
    const start = this.p[i],
      delta = this.v[i] * STEP;
    if (!delta) return -1;
    let dest = start + delta,
      hit = -1;
    this.solids.forEach((s, index) => {
      if (
        AXES.some(
          (j) => j !== i && Math.abs(this.p[j] - s.center[j]) >= s.size[j] / 2 + EXTENT[j] - 1e-6,
        )
      )
        return;
      const edge = s.center[i] - Math.sign(delta) * (s.size[i] / 2 + EXTENT[i]);
      if ((start - edge) * Math.sign(delta) <= 1e-6 && (dest - edge) * Math.sign(delta) >= 0) {
        dest = edge;
        hit = index;
      }
    });
    this.p[i] = dest;
    if (hit >= 0) this.v[i] = 0;
    return hit;
  }
  step(input: FrameInput): Signal[] {
    const events: Signal[] = [];
    if (input.thread) events.push(this.toggle());
    if (this.chapter.tool && !this.canAttach()) events.push(this.toggle());
    const story = this.chapter.step(STEP, !!input.pull, !!input.tie);
    if (story) events.push(story);
    if (this.rope && !this.clearLine()) {
      this.toggle();
      events.push('blocked');
    }
    this.coyote = this.grounded ? 0.105 : Math.max(0, this.coyote - STEP);
    this.buffer = input.jump ? 0.13 : Math.max(0, this.buffer - STEP);
    if (this.buffer && this.coyote) {
      this.v[1] = 7.4;
      this.grounded = false;
      this.buffer = this.coyote = 0;
      events.push('jump');
    }
    const norm = Math.max(1, Math.hypot(input.x, input.z));
    const dx = input.x / norm,
      dz = input.z / norm;
    if (norm && Math.abs(dx) + Math.abs(dz) > 0.1) this.heading = Math.atan2(-dx, -dz);
    if (this.grounded) {
      for (const i of [0, 2] as const) {
        const target = (i === 0 ? dx : dz) * 5.4;
        this.v[i] += clamp(target - this.v[i], -38 * STEP, 38 * STEP);
      }
    } else {
      // Keep ballistic momentum on release. Free-air steering cannot accelerate past run speed.
      for (const i of [0, 2] as const) {
        const axis = i === 0 ? dx : dz;
        if (!this.rope && this.v[i] * Math.sign(axis) < 5.4) this.v[i] += axis * 7 * STEP;
      }
    }
    this.v[1] -= 18.5 * STEP;
    if (this.rope) {
      const h = this.hand,
        a = this.targetPoint,
        d = Math.max(this.distance(), 0.001);
      const n: V3 = [(a[0] - h[0]) / d, (a[1] - h[1]) / d, (a[2] - h[2]) / d];
      const stretch = Math.max(0, d - this.rope);
      const inward = this.v[0] * n[0] + this.v[1] * n[1] + this.v[2] * n[2];
      this.tension = stretch ? clamp(115 * stretch - 7 * inward, 0, 125) : 0;
      const radialInput = dx * n[0] + dz * n[2];
      for (const i of AXES) {
        const drive = (i === 0 ? dx : i === 2 ? dz : 0) - radialInput * n[i];
        this.v[i] += (this.tension * n[i] + drive * 12) * STEP;
      }
      // Unilateral end stop limits outward speed before the maximum extension.
      const allowed = Math.max(0, (this.rope + 1.35 - d) / STEP);
      if (-inward > allowed) for (const i of AXES) this.v[i] += n[i] * (-inward - allowed);
    }
    const speed = Math.hypot(...this.v);
    if (speed > 18) for (const i of AXES) this.v[i] *= 18 / speed;
    this.moveAxis(0);
    this.moveAxis(2);
    const falling = this.v[1] < 0,
      wasGrounded = this.grounded;
    const floor = this.moveAxis(1);
    this.grounded = falling && floor >= 0;
    if (this.grounded && !wasGrounded) events.push('land');
    const next = this.level.checkpoints[this.checkpoint + 1];
    const accessible =
      this.level.chapterId === 3
        ? this.checkpoint === 0 ||
          (this.checkpoint === 1
            ? this.chapter.tied
            : this.chapter.milestone === 'routed' || this.chapter.milestone === 'water_restored')
        : this.level.chapterId === 2
        ? this.checkpoint === 0 ||
          (this.checkpoint === 1
            ? this.chapter.tied
            : this.chapter.milestone === 'carrying' || this.chapter.milestone === 'revived')
        : this.checkpoint === 0 || (this.checkpoint === 1 ? this.chapter.tied : this.chapter.rescued);
    if (this.grounded && next && accessible && next.platform === floor) {
      this.checkpoint++;
      events.push('checkpoint');
    }
    if (this.p[1] < -7) {
      this.respawn();
      events.push('return');
    }
    this.chapter.follow(STEP, this.p, this.heading);
    if (input.interact) {
      if (this.atPowerConduit) {
        this.chapter.milestone = 'routed';
        events.push('routed');
      } else if (this.atSeedPedestal) {
        this.chapter.milestone = 'carrying';
        events.push('seed');
      } else if (this.atMemoryStone) {
        this.chapter.memoryRead = true;
        events.push('memory');
      } else if (this.atShrine) {
        this.chapter.milestone =
          this.level.chapterId === 3
            ? 'water_restored'
            : this.level.chapterId === 2
            ? 'revived'
            : 'restored';
        this.rope = this.tension = 0;
        events.push(
          this.level.chapterId === 3
            ? 'water_restored'
            : this.level.chapterId === 2
            ? 'revived'
            : 'restored',
        );
      }
    }
    return events;
  }
}
