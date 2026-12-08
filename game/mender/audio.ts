class MenderAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  unlock(): void {
    if (this.muted || typeof window === 'undefined') return;
    if (!this.ctx) {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      try {
        this.ctx = new Ctx();
      } catch {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  private playTone(
    freq: number,
    endFreq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delay = 0,
  ): void {
    if (this.muted || typeof window === 'undefined') return;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;

    const start = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(55, freq), start);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(55, endFreq), start + durationSec);
    }
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(start);
    osc.stop(start + durationSec + 0.02);
  }

  jump(): void {
    this.playTone(230, 390, 0.11, 'sine', 0.05);
  }

  land(): void {
    this.playTone(135, 80, 0.075, 'triangle', 0.045);
  }

  attach(): void {
    this.playTone(587.33, 880, 0.13, 'triangle', 0.065);
    this.playTone(880, 1174.66, 0.12, 'sine', 0.04, 0.04);
  }

  release(): void {
    this.playTone(520, 340, 0.1, 'sine', 0.045);
  }

  tie(): void {
    this.playTone(440, 440, 0.11, 'triangle', 0.07);
    this.playTone(659.25, 659.25, 0.18, 'sine', 0.06, 0.08);
  }

  rescued(): void {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      this.playTone(f, f * 1.02, 0.18, 'triangle', 0.065, i * 0.07);
    });
  }

  seedTake(): void {
    [587.33, 739.99, 987.77].forEach((f, i) => {
      this.playTone(f, f * 1.01, 0.16, 'sine', 0.06, i * 0.065);
    });
  }

  memory(): void {
    this.playTone(392, 523.25, 0.25, 'sine', 0.055);
    this.playTone(523.25, 659.25, 0.28, 'triangle', 0.045, 0.12);
  }

  weighted(): void {
    this.playTone(175, 110, 0.16, 'triangle', 0.075);
    this.playTone(330, 440, 0.14, 'sine', 0.055, 0.09);
  }

  routed(): void {
    [392, 523.25, 659.25, 783.99].forEach((f, i) => {
      this.playTone(f, f * 1.03, 0.18, 'sine', 0.06, i * 0.065);
    });
  }

  travelersFreed(): void {
    [523.25, 659.25, 783.99, 987.77].forEach((f, i) => {
      this.playTone(f, f * 1.02, 0.19, 'triangle', 0.065, i * 0.075);
    });
  }

  linkCut(): void {
    this.playTone(620, 220, 0.15, 'sawtooth', 0.055);
    this.playTone(440, 660, 0.2, 'sine', 0.06, 0.07);
  }

  spark(): void {
    this.playTone(783.99, 1046.5, 0.14, 'sine', 0.065);
    this.playTone(1046.5, 1567.98, 0.18, 'triangle', 0.05, 0.05);
  }

  restored(): void {
    [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => {
      this.playTone(f, f * 1.01, 0.36, 'triangle', 0.07, i * 0.09);
    });
  }
}

export const menderAudio = new MenderAudioEngine();
