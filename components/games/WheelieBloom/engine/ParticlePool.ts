export type ParticleKind = 'spark' | 'ember' | 'star4' | 'dot' | 'streak';

export interface Particle {
  active: boolean;
  kind: ParticleKind;
  wx: number;
  alt: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  color: string;
  gravity: number;
  drag: number;
  rotation: number;
  spin: number;
}

/**
 * Fixed-capacity zero-allocation particle pool keeping 60 FPS rock-solid on budget phones.
 */
export class ParticlePool {
  public readonly items: Particle[] = [];
  private cursor = 0;
  private cap: number;

  constructor(maxCapacity = 780) {
    this.cap = maxCapacity;
    for (let i = 0; i < 780; i++) {
      this.items.push({
        active: false,
        kind: 'spark',
        wx: 0,
        alt: 0,
        vx: 0,
        vy: 0,
        age: 0,
        life: 1,
        size: 3,
        color: '#FFD34E',
        gravity: 0,
        drag: 0,
        rotation: 0,
        spin: 0,
      });
    }
  }

  public setBudget(cap: number): void {
    this.cap = Math.min(this.items.length, Math.max(80, cap));
  }

  public clear(): void {
    for (const p of this.items) p.active = false;
    this.cursor = 0;
  }

  public spawn(opts: {
    kind: ParticleKind;
    wx: number;
    alt: number;
    vx: number;
    vy: number;
    life: number;
    size: number;
    color: string;
    gravity?: number;
    drag?: number;
    rotation?: number;
    spin?: number;
  }): void {
    const p = this.items[this.cursor];
    this.cursor = (this.cursor + 1) % this.cap;
    p.active = true;
    p.kind = opts.kind;
    p.wx = opts.wx;
    p.alt = opts.alt;
    p.vx = opts.vx;
    p.vy = opts.vy;
    p.age = 0;
    p.life = opts.life;
    p.size = opts.size;
    p.color = opts.color;
    p.gravity = opts.gravity ?? 0;
    p.drag = opts.drag ?? 0;
    p.rotation = opts.rotation ?? 0;
    p.spin = opts.spin ?? 0;
  }

  public step(dt: number): void {
    for (let i = 0; i < this.cap; i++) {
      const p = this.items[i];
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        continue;
      }
      if (p.drag > 0) {
        const damp = Math.exp(-p.drag * dt);
        p.vx *= damp;
        p.vy *= damp;
      }
      p.vy -= p.gravity * dt;
      p.wx += p.vx * dt;
      p.alt += p.vy * dt;
      p.rotation += p.spin * dt;
      if (p.alt < 0) {
        p.alt = 0;
        p.vy = Math.abs(p.vy) * 0.25;
        p.vx *= 0.6;
      }
    }
  }
}
