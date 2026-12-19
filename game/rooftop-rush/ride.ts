import { createBike, stepBike, type Controls } from './bike';
import type { Course } from './courses';
import { Stunts } from './stunts';

export const LOCK_DISTANCE = 2;

// A checkpoint stores earned results, never a live wheel or a held input.
// Re-enter the same road from rest, with the fork ahead still selectable.
export class Ride {
  bike = createBike();
  readonly stunts = new Stunts();
  private bank = this.stunts.checkpoint();
  mask = 0;
  retries = 0;
  saved = {x:0, time:0, jumps:0, perfect:0, flips:0, bestWheelie:0};

  constructor(readonly course: Course) {}

  get route() {
    return this.course.routes[this.mask];
  }

  get upcoming() {
    const {forks}=this.course;
    return forks.findIndex((fork,i) =>
      (i===0 || this.bike.x>=forks[i-1].end) && this.bike.x<fork.start-LOCK_DISTANCE);
  }

  choose(high: boolean) {
    const index = this.upcoming;
    const b = this.bike;
    if (index < 0 || b.crash || b.finished) return;
    const bit = 1 << index;
    this.mask = high ? (this.mask | bit) : (this.mask & ~bit);
  }

  step(input: Controls) {
    const b = this.bike;
    if (b.crash || b.finished) return;
    const {jumps,flips,perfect} = b;
    const before = b.x;
    if (input.brake) this.stunts.boostUntil = 0;
    stepBike(b, this.route, input, b.time < this.stunts.boostUntil);
    this.stunts.afterStep(b,jumps,flips,perfect);
    if (b.crash || b.finished) return;
    for (const x of this.course.checkpoints) {
      if (before < x && b.x >= x) {
        const {time,jumps,perfect,flips,bestWheelie} = b;
        this.saved = {x,time,jumps,perfect,flips,bestWheelie};
        this.bank = this.stunts.checkpoint();
      }
    }
  }

  retry() {
    if (!this.saved.x) return;
    this.bike = { ...createBike(this.saved.x), ...this.saved };
    this.stunts.restore(this.bank);
    this.retries++;
  }
}
