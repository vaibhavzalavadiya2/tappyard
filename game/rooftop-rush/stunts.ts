import { STEP, type Bike } from './bike';

export const BOOST_SECONDS = 1.2;
export const LINK_SECONDS = 6;
export const BLOOM_SECONDS = 6;
export const BLOOM_TARGET = 3;
export const MAX_COMBO = 5;

// Time comes from the fixed simulation. Rendering, pause and background
// tabs cannot consume the boost or extend a combo.
export class Stunts {
  score = 0;
  combo = 0;
  bestCombo = 0;
  petals = 0;
  blooms = 0;
  tanks = 1;
  boostUntil = 0;
  bloomUntil = 0;
  linkUntil = 0;
  lastPoints = 0;
  lastMove = '';
  lastAt = -10;
  private wheeliePaid = false;
  private stoppiePaid = false;

  canBoost(b: Bike) {
    return !b.crash && !b.finished && b.rear.contact && b.air===0 &&
      b.time >= this.boostUntil && (this.tanks >= 1 || b.time < this.bloomUntil);
  }

  ignite(b: Bike) {
    if (!this.canBoost(b)) return false;
    if (b.time >= this.bloomUntil) this.tanks--;
    this.boostUntil = b.time + BOOST_SECONDS;
    return true;
  }

  private breakChain() {
    this.combo = this.petals = this.linkUntil = 0;
  }

  private award(b: Bike, move: string, points: number, refill: number) {
    this.tanks = Math.min(2, this.tanks + refill);
    this.combo = Math.min(MAX_COMBO, this.combo + 1);
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.linkUntil = b.time + LINK_SECONDS;
    if (b.time >= this.bloomUntil) this.petals++;
    if (this.petals >= BLOOM_TARGET) {
      this.bloomUntil = b.time + BLOOM_SECONDS;
      this.blooms++;
      this.petals = 0;
    }
    this.lastMove = move;
    this.lastAt = b.time;
    this.lastPoints = points * this.combo * (b.time < this.bloomUntil ? 2 : 1);
    this.score += this.lastPoints;
  }

  afterStep(b: Bike, jumps: number, flips: number, perfect: number) {
    if (b.air>0 || b.crash || b.finished) this.boostUntil = 0;
    if (b.crash || b.time >= this.linkUntil) this.breakChain();
    if (b.crash) {
      this.bloomUntil = 0;
      return;
    }
    if (b.jumps > jumps) {
      this.wheeliePaid = this.stoppiePaid = false;
      const turns = b.flips - flips;
      const clean = b.perfect > perfect;
      if (clean || turns) {
        this.award(b, b.result, 400 * turns + (clean ? 150 : 0), turns ? 1 : 0.5);
      } else {
        this.breakChain();
      }
    }
    // Pay a balance trick once per stretch, even if the tire skips.
    if (!this.wheeliePaid && b.wheelie >= 0.6 - STEP/2) {
      this.wheeliePaid = true;
      this.award(b,'Wheelie',100,0.25);
    }
    if (!this.stoppiePaid && b.stoppie >= 0.2 - STEP/2) {
      this.stoppiePaid = true;
      this.award(b,'Stoppie',120,0.25);
    }
  }

  checkpoint() {
    const {score,bestCombo,blooms,tanks} = this;
    return {score,bestCombo,blooms,tanks};
  }

  restore(bank: ReturnType<Stunts['checkpoint']>) {
    Object.assign(this, new Stunts(), bank);
    // The free standing start at a flag isn't a new stretch.
    this.wheeliePaid = this.stoppiePaid = true;
  }
}
