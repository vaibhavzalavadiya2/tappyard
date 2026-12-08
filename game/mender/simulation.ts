import { crossing, ruins, type Crossing, type Solid, type V3 } from './level';
import { Chapter, type Milestone, type StoryEvent, type ToolTarget } from './chapter';
import {
  movingOpenAnchor,
  OPEN_BEACONS,
  OPEN_LORE_STONES,
  OPEN_SPARKS,
  openObjects,
  type OpenBeaconSpec,
  type OpenLoreSpec,
  type OpenSparkSpec,
} from './openworld';
import { movingStormAnchor } from './storm';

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
  elapsed = 0;
  openSparks = new Set<string>();
  openBeacons = new Set<string>();
  openLore = new Set<string>();
  lastOpenSparkFound: OpenSparkSpec | null = null;
  lastOpenBeaconLit: OpenBeaconSpec | null = null;
  lastOpenLoreRead: OpenLoreSpec | null = null;
  private readonly repairedSolids: Solid[];
  private swingPoint: V3;
  private swingIndex = -1;
  private coyote = 0;
  private buffer = 0;
  constructor(
    readonly level: Crossing = crossing,
    checkpoint = 0,
    milestone?: Milestone,
  ) {
    const chId = level.chapterId ?? 1;
    const initMilestone: Milestone =
      milestone ??
      (chId === 7
        ? 'exploring'
        : chId === 6
        ? 'overloaded'
        : chId === 5
        ? 'shrouded'
        : chId === 4
        ? 'stormy'
        : chId === 3
        ? 'stopped'
        : chId === 2
        ? 'dormant'
        : 'broken');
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
  hydrateOpenWorld(sparks: string[], beacons: string[], lore: string[], bridgeTied: boolean) {
    this.openSparks = new Set(sparks);
    this.openBeacons = new Set(beacons);
    this.openLore = new Set(lore);
    this.chapter.openBridgeTied = bridgeTied;
    if (this.level.chapterId === 7 && this.openBeacons.size >= OPEN_BEACONS.length) {
      this.chapter.milestone = 'aeral_united';
    }
    this.chapter.reset(this.p);
  }
  respawn() {
    const feet = this.level.checkpoints[this.checkpoint].feet;
    this.p = [feet[0], feet[1] + EXTENT[1], feet[2]];
    this.v = [0, 0, 0];
    this.heading = 0;
    this.grounded = true;
    this.coyote = this.buffer = this.rope = this.tension = 0;
    this.swingIndex = -1;
    this.chapter.reset(this.p);
  }
  get windStrength(): number {
    if (this.level.chapterId !== 4 || this.chapter.milestone === 'calm_restored') return 0;
    return Math.sin(this.elapsed * 1.35);
  }
  get solids() {
    return this.chapter.tied ? this.repairedSolids : this.level.solids;
  }
  get attached() {
    return !!this.rope || !!this.chapter.tool;
  }
  private canCrossFinalGap(): boolean {
    const chId = this.level.chapterId ?? 1;
    const m = this.chapter.milestone;
    if (chId === 7) return true;
    if (chId === 6) return m === 'trial_aligned' || m === 'world_rewoven';
    if (chId === 5) return m === 'archive_unsealed' || m === 'door_opened';
    if (chId === 4) return m === 'travelers_freed' || m === 'calm_restored';
    if (chId === 3) return m === 'routed' || m === 'water_restored';
    if (chId === 2) return m === 'carrying' || m === 'revived';
    return this.chapter.rescued;
  }
  get targetKind(): ToolTarget | 'swing' {
    if (this.chapter.tool) return this.chapter.tool;
    if (this.level.chapterId === 7) {
      if (
        !this.rope &&
        !this.chapter.tied &&
        Math.abs(this.p[0]) < 2.1 &&
        this.p[2] < -20.5 &&
        this.p[2] > -24.5
      ) {
        return 'bridge';
      }
      return 'swing';
    }
    if (this.level.chapterId === 6) {
      if (this.rope || this.p[2] > -7.2) return 'swing';
      if (this.chapter.unloaded && !this.chapter.tied && this.checkpoint >= 1 && this.p[2] > -24) {
        return 'bridge';
      }
      return 'swing';
    }
    if (this.level.chapterId === 5) {
      if (this.rope || this.p[2] > -7.2) return 'swing';
      if (!this.chapter.firstLinked && this.checkpoint >= 1 && this.p[2] > -24) return 'bell_west';
      if (this.chapter.firstLinked && !this.chapter.tied && this.checkpoint >= 1 && this.p[2] > -24) {
        return 'bridge';
      }
      return 'swing';
    }
    if (this.level.chapterId === 4) {
      if (this.rope || this.p[2] > -7.2) return 'swing';
      if (!this.chapter.tied && this.checkpoint >= 1 && this.p[2] > -24) return 'stabilizer';
      return 'swing';
    }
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
  private anchorAt(index: number, base: V3): V3 {
    const chId = this.level.chapterId;
    if (chId === 7) {
      return movingOpenAnchor(base, index, this.elapsed, this.openBeacons.has('west'));
    }
    if (chId === 4) {
      return movingStormAnchor(base, index, this.elapsed, this.chapter.milestone === 'calm_restored');
    }
    if (chId === 6 && index === 0) {
      return movingStormAnchor(base, 0, this.elapsed, this.chapter.milestone === 'world_rewoven');
    }
    return base;
  }
  private findIndexedAnchor(): { index: number; point: V3 } | null {
    const anchors = this.level.anchors;
    const chId = this.level.chapterId ?? 1;
    if (chId < 2 || !anchors?.length) return null;
    const h = this.hand;
    if (chId === 7) {
      const fx = -Math.sin(this.heading),
        fz = -Math.cos(this.heading);
      let bestIdx = 0;
      let bestPoint: V3 = this.anchorAt(0, anchors[0]);
      let bestScore = Infinity;
      let fallbackIdx = 0;
      let fallbackPoint: V3 = bestPoint;
      let fallbackDist = Infinity;
      for (let idx = 0; idx < anchors.length; idx++) {
        const pt: V3 = this.anchorAt(idx, anchors[idx]);
        const dx = pt[0] - h[0],
          dy = pt[1] - h[1],
          dz = pt[2] - h[2];
        const dist = Math.hypot(dx, dy, dz);
        if (dist < fallbackDist) {
          fallbackDist = dist;
          fallbackIdx = idx;
          fallbackPoint = pt;
        }
        const horiz = Math.max(0.01, Math.hypot(dx, dz));
        const align = (dx / horiz) * fx + (dz / horiz) * fz;
        if (align < -0.25 && dist > 3.2) continue;
        const score = dist - align * 3.4;
        if (score < bestScore) {
          bestScore = score;
          bestIdx = idx;
          bestPoint = pt;
        }
      }
      return bestScore < Infinity
        ? { index: bestIdx, point: bestPoint }
        : { index: fallbackIdx, point: fallbackPoint };
    }
    const canFinal = this.canCrossFinalGap();
    const splitZ = chId >= 3 ? -30 : -28;
    let bestIdx = anchors.length - 1;
    let bestPoint: V3 = this.anchorAt(bestIdx, anchors[bestIdx]);
    let bestDist = Infinity;
    for (let idx = 0; idx < anchors.length; idx++) {
      const base = anchors[idx];
      if ((base[2] <= splitZ && !canFinal) || base[2] > this.p[2] + 1.55) continue;
      const pt: V3 = this.anchorAt(idx, base);
      const d = Math.hypot(h[0] - pt[0], h[1] - pt[1], h[2] - pt[2]);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = idx;
        bestPoint = pt;
      }
    }
    return { index: bestIdx, point: bestPoint };
  }
  get targetPoint(): V3 {
    if (this.rope) {
      if (
        (this.level.chapterId === 4 ||
          (this.level.chapterId === 6 && this.swingIndex === 0) ||
          (this.level.chapterId === 7 && this.swingIndex === openObjects.movingAnchorIndex)) &&
        this.swingIndex >= 0 &&
        this.level.anchors?.[this.swingIndex]
      ) {
        return this.anchorAt(this.swingIndex, this.level.anchors[this.swingIndex]);
      }
      return this.swingPoint;
    }
    if (this.targetKind === 'bridge' || this.targetKind === 'stabilizer') {
      return this.chapter.bridge.ring;
    }
    if (this.targetKind === 'latch') return this.chapter.latchRing;
    if (this.targetKind === 'counterweight' || this.targetKind === 'bell_west') {
      return this.chapter.counterweight.ring;
    }
    if (this.targetKind === 'rotator') return this.chapter.rotator.ring;
    const found = this.findIndexedAnchor();
    if (found) return found.point;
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
    const chId = this.level.chapterId ?? 1;
    const finalThreshold = chId === 2 ? -28 : -30;
    if (
      chId >= 2 &&
      chId < 7 &&
      this.targetKind === 'swing' &&
      this.targetPoint[2] < finalThreshold &&
      !this.canCrossFinalGap()
    ) {
      return false;
    }
    const range =
      this.targetKind === 'bridge' ||
      this.targetKind === 'rotator' ||
      this.targetKind === 'stabilizer'
        ? 11.5
        : this.targetKind === 'counterweight' || this.targetKind === 'bell_west'
        ? 10.5
        : this.targetKind === 'latch'
        ? 6
        : chId === 7
        ? 9.2
        : 8.5;
    return this.distance() <= range && this.clearLine();
  }
  get atOpenBeacon(): OpenBeaconSpec | null {
    if (this.level.chapterId !== 7 || !this.grounded) return null;
    for (const b of OPEN_BEACONS) {
      if (
        !this.openBeacons.has(b.id) &&
        Math.hypot(this.p[0] - b.pos[0], this.p[2] - b.pos[2]) < 3.4 &&
        Math.abs(this.p[1] - b.pos[1]) < 2.2
      ) {
        return b;
      }
    }
    return null;
  }
  get atOpenLore(): OpenLoreSpec | null {
    if (this.level.chapterId !== 7 || !this.grounded) return null;
    for (const lore of OPEN_LORE_STONES) {
      if (
        !this.openLore.has(lore.id) &&
        Math.hypot(this.p[0] - lore.pos[0], this.p[2] - lore.pos[2]) < 3.1 &&
        Math.abs(this.p[1] - lore.pos[1]) < 2.2
      ) {
        return lore;
      }
    }
    return null;
  }
  get atMemoryStone() {
    const ch = this.level.chapterId ?? 1;
    if (ch < 2 || !this.level.memoryStone || this.chapter.memoryRead) {
      return false;
    }
    return (
      this.grounded &&
      Math.hypot(this.p[0] - this.level.memoryStone[0], this.p[2] - this.level.memoryStone[2]) < 3.1
    );
  }
  get atArchiveSeal() {
    if (
      this.level.chapterId !== 5 ||
      !this.level.archiveSeal ||
      this.chapter.milestone !== 'vault_bridged'
    ) {
      return false;
    }
    return (
      this.grounded &&
      Math.hypot(this.p[0] - this.level.archiveSeal[0], this.p[2] - this.level.archiveSeal[2]) < 3.25
    );
  }
  get atOverloadClamp() {
    if (
      this.level.chapterId !== 6 ||
      !this.level.overloadClamp ||
      this.chapter.milestone !== 'overloaded'
    ) {
      return false;
    }
    return (
      this.grounded &&
      Math.hypot(this.p[0] - this.level.overloadClamp[0], this.p[2] - this.level.overloadClamp[2]) < 3.35
    );
  }
  get atFlexRelay() {
    if (
      this.level.chapterId !== 6 ||
      !this.level.flexRelay ||
      this.chapter.milestone !== 'rewoven_bridge'
    ) {
      return false;
    }
    return (
      this.grounded &&
      Math.hypot(this.p[0] - this.level.flexRelay[0], this.p[2] - this.level.flexRelay[2]) < 3.25
    );
  }
  get atTravelerShelter() {
    if (
      this.level.chapterId !== 4 ||
      !this.level.travelerShelter ||
      this.chapter.milestone !== 'stabilized'
    ) {
      return false;
    }
    return (
      this.grounded &&
      Math.hypot(
        this.p[0] - this.level.travelerShelter[0],
        this.p[2] - this.level.travelerShelter[2],
      ) < 3.25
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
    const ch = this.level.chapterId ?? 1;
    if (ch === 7) return false;
    const sh = ch === 1 ? ruins.shrine : this.level.shrine;
    const ready =
      ch === 6
        ? this.chapter.milestone === 'trial_aligned'
        : ch === 5
        ? this.chapter.milestone === 'archive_unsealed'
        : ch === 4
        ? this.chapter.milestone === 'travelers_freed'
        : ch === 3
        ? this.chapter.milestone === 'routed'
        : ch === 2
        ? this.chapter.milestone === 'carrying'
        : this.chapter.milestone === 'rescued';
    return (
      Boolean(sh) &&
      ready &&
      this.checkpoint === 3 &&
      this.grounded &&
      Math.hypot(this.p[0] - sh![0], this.p[2] - sh![2]) < (ch === 1 ? 3.45 : 3.55)
    );
  }
  toggle(): Signal {
    if (this.attached) {
      this.chapter.tool = null;
      this.rope = this.tension = 0;
      this.swingIndex = -1;
      return 'release';
    }
    if (!this.canAttach()) return 'blocked';
    const kind = this.targetKind;
    if (kind !== 'swing') {
      this.chapter.tool = kind;
      return 'attach';
    }
    const found = this.findIndexedAnchor();
    if (found) {
      this.swingIndex = found.index;
      this.swingPoint = found.point;
    } else {
      this.swingIndex = -1;
      this.swingPoint = this.targetPoint;
    }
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
    this.elapsed += STEP;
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
    if (this.level.chapterId === 4 && !this.grounded && !this.rope) {
      this.v[0] += this.windStrength * 0.85 * STEP;
    }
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
    if (this.level.chapterId === 7) {
      if (this.grounded && floor >= 0) {
        const landedIdx = this.level.checkpoints.findIndex((cp) => cp.platform === floor);
        if (landedIdx >= 0 && landedIdx !== this.checkpoint) {
          this.checkpoint = landedIdx;
          events.push('checkpoint');
        }
      }
      for (const sp of OPEN_SPARKS) {
        if (
          !this.openSparks.has(sp.id) &&
          Math.hypot(this.p[0] - sp.pos[0], this.p[2] - sp.pos[2]) < 1.35 &&
          Math.abs(this.p[1] - sp.pos[1]) < 1.75
        ) {
          this.openSparks.add(sp.id);
          this.lastOpenSparkFound = sp;
          events.push('spark_found');
        }
      }
    } else {
      const next = this.level.checkpoints[this.checkpoint + 1];
      const accessible =
        this.checkpoint === 0 ||
        (this.checkpoint === 1 ? this.chapter.tied : this.canCrossFinalGap());
      if (this.grounded && next && accessible && next.platform === floor) {
        this.checkpoint++;
        events.push('checkpoint');
      }
    }
    if (this.p[1] < -7) {
      this.respawn();
      events.push('return');
    }
    this.chapter.follow(STEP, this.p, this.heading);
    if (input.interact) {
      const openBeacon = this.atOpenBeacon;
      const openLore = this.atOpenLore;
      if (openBeacon) {
        this.openBeacons.add(openBeacon.id);
        this.lastOpenBeaconLit = openBeacon;
        if (this.openBeacons.size >= OPEN_BEACONS.length) {
          this.chapter.milestone = 'aeral_united';
          events.push('aeral_united');
        } else {
          events.push('beacon_lit');
        }
      } else if (openLore) {
        this.openLore.add(openLore.id);
        this.lastOpenLoreRead = openLore;
        events.push('lore_read');
      } else if (this.atOverloadClamp) {
        this.chapter.milestone = 'unloaded';
        events.push('unloaded');
      } else if (this.atFlexRelay) {
        this.chapter.milestone = 'trial_aligned';
        events.push('trial_aligned');
      } else if (this.atArchiveSeal) {
        this.chapter.milestone = 'archive_unsealed';
        events.push('archive_unsealed');
      } else if (this.atTravelerShelter) {
        this.chapter.milestone = 'travelers_freed';
        events.push('travelers_freed');
      } else if (this.atPowerConduit) {
        this.chapter.milestone = 'routed';
        events.push('routed');
      } else if (this.atSeedPedestal) {
        this.chapter.milestone = 'carrying';
        events.push('seed');
      } else if (this.atMemoryStone) {
        this.chapter.memoryRead = true;
        events.push('memory');
      } else if (this.atShrine) {
        const ch = this.level.chapterId ?? 1;
        const doneEvent: StoryEvent =
          ch === 6
            ? 'world_rewoven'
            : ch === 5
            ? 'door_opened'
            : ch === 4
            ? 'calm_restored'
            : ch === 3
            ? 'water_restored'
            : ch === 2
            ? 'revived'
            : 'restored';
        this.chapter.milestone = doneEvent;
        this.rope = this.tension = 0;
        events.push(doneEvent);
      }
    }
    return events;
  }
}
