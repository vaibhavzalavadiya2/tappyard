import type { StarType } from './types';

export const FEVER_DURATION = 8;
export const MAGNET_RANGE = 42;

export class RidePowers {
  energy = 0;
  feverLeft = 0;
  fevers = 0;
  magnetLeft = 0;
  diamonds = 0;
  bonusSeconds = 0;

  hit(perfect: boolean): void {
    if (this.feverLeft > 0) return;
    this.energy += perfect ? 40 : 20;
    if (this.energy >= 100) {
      this.energy = 0;
      this.feverLeft = FEVER_DURATION;
      this.fevers++;
    }
  }

  collect(type: StarType): string | undefined {
    switch (type) {
      case 'clock':
        this.bonusSeconds += 3;
        return '+3 SEC';
      case 'magnet':
        this.magnetLeft = 6;
        return 'MAGNET';
      case 'blast': return 'MEGA BLAST';
      case 'diamond':
        this.diamonds++;
        return '+1 DIAMOND';
    }
  }

  step(dt: number): boolean {
    const beat = Math.ceil(this.feverLeft * 4);
    this.feverLeft = Math.max(0, this.feverLeft - dt);
    this.magnetLeft = Math.max(0, this.magnetLeft - dt);
    return beat !== Math.ceil(this.feverLeft * 4);
  }
}
