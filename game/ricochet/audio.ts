// Procedural Web Audio Synthesizer for Neon Ricochet (0 kB external sound assets)

class RicochetAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastHitTime = 0;

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return null;
      this.ctx = new Ctx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  init() {
    this.ensureCtx();
  }

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  get isMuted() {
    return this.muted;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.12,
    endFreq?: number
  ) {
    if (this.muted) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(Math.max(0.0001, volume), now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  launch() {
    this.tone(240, 0.08, 'triangle', 0.11, 520);
  }

  hit(turnHitCount: number) {
    // Throttle extreme simultaneous multi-ball hits so audio stays crisp & pleasant
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastHitTime < 22) return;
    this.lastHitTime = nowMs;

    // Bright C-major pentatonic scale climbing over hits
    const scale = [392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    const idx = Math.min(scale.length - 1, Math.floor(turnHitCount / 2));
    this.tone(scale[idx], 0.065, 'sine', 0.075);
  }

  shatter() {
    this.tone(587.33, 0.1, 'triangle', 0.11, 293.66);
    setTimeout(() => this.tone(880, 0.09, 'sine', 0.07), 20);
  }

  laser() {
    this.tone(920, 0.14, 'sawtooth', 0.075, 220);
    setTimeout(() => this.tone(1320, 0.1, 'sine', 0.06), 30);
  }

  bomb() {
    this.tone(130, 0.28, 'sawtooth', 0.18, 36);
    setTimeout(() => this.tone(220, 0.22, 'triangle', 0.12, 55), 35);
  }

  orbPickup() {
    this.tone(659.25, 0.09, 'sine', 0.11, 987.77);
  }

  diamond() {
    this.tone(1174.66, 0.12, 'sine', 0.13);
    setTimeout(() => this.tone(1760, 0.14, 'triangle', 0.09), 50);
  }

  rowClear() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      setTimeout(() => this.tone(f, 0.16, 'triangle', 0.11), idx * 45);
    });
  }

  danger() {
    this.tone(220, 0.16, 'triangle', 0.12, 165);
  }

  victory() {
    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, idx) => {
      setTimeout(() => this.tone(f, 0.24, 'triangle', 0.13), idx * 70);
    });
  }

  gameOver() {
    this.tone(330, 0.35, 'sawtooth', 0.12, 85);
    setTimeout(() => this.tone(220, 0.4, 'triangle', 0.1, 65), 110);
  }

  button() {
    this.tone(720, 0.05, 'sine', 0.07);
  }
}

export const ricochetAudio = new RicochetAudio();
