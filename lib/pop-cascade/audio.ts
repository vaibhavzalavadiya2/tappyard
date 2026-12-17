// Procedural Web Audio synth for Pop Cascade (Section 10): zero external audio files.
// C pentatonic scale from C4 (261.63 Hz), master gain 0.5, 16ms polyphony budget guard.

const PENT_SEMITONES = [0, 2, 4, 7, 9] as const;
const C4_HZ = 261.63;

function pentatonicHz(index: number): number {
  const safe = Math.max(0, Math.floor(index));
  const octave = Math.floor(safe / PENT_SEMITONES.length);
  const semi = PENT_SEMITONES[safe % PENT_SEMITONES.length];
  return C4_HZ * Math.pow(2, octave + semi / 12);
}

class PopCascadeAudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private soundEnabled = true;
  private unlocked = false;
  private noiseBuf: AudioBuffer | null = null;
  private bucketTimeMs = 0;
  private bucketCount = 0;

  public setSoundEnabled(enabled: boolean): void {
    this.soundEnabled = enabled;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(enabled ? 0.5 : 0, this.ctx.currentTime, 0.02);
    }
  }

  public getSoundEnabled(): boolean {
    return this.soundEnabled;
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    this.unlocked = true;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        try {
          this.ctx = new AC();
          this.master = this.ctx.createGain();
          this.master.gain.value = this.soundEnabled ? 0.5 : 0;
          this.master.connect(this.ctx.destination);
        } catch {
          this.ctx = null;
          this.master = null;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private getReady(): { ctx: AudioContext; out: GainNode } | null {
    if (!this.soundEnabled || !this.unlocked || !this.ctx || !this.master) return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.bucketTimeMs > 16) {
      this.bucketTimeMs = nowMs;
      this.bucketCount = 0;
    }
    if (this.bucketCount >= 4) return null;
    this.bucketCount++;
    return { ctx: this.ctx, out: this.master };
  }

  private tone(
    freq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0,
  ): void {
    const ready = this.getReady();
    if (!ready) return;
    const { ctx, out } = ready;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(24, freq), t0);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), t0 + dur);
    }
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(out);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuf && this.noiseBuf.sampleRate === ctx.sampleRate) return this.noiseBuf;
    const len = Math.floor(ctx.sampleRate * 0.4);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuf = buf;
    return buf;
  }

  public playHit(hits: number): void {
    const idx = Math.min(14, Math.max(0, hits - 1));
    this.tone(pentatonicHz(idx), pentatonicHz(idx) * 1.01, 0.1, 'triangle', 0.16);
  }

  public playBoom(n: number): void {
    // Only odd-numbered chain explosions sound to keep fast cascades crisp
    if (n % 2 === 0) return;
    const idx = Math.min(20, n + 5);
    this.tone(pentatonicHz(idx), pentatonicHz(idx), 0.075, 'square', 0.07);
  }

  public playBumper(): void {
    this.tone(240, 520, 0.09, 'triangle', 0.15);
    this.tone(520, 280, 0.08, 'sine', 0.12, 0.04);
  }

  public playPop(): void {
    const ready = this.getReady();
    if (!ready) return;
    const { ctx, out } = ready;
    try {
      const src = ctx.createBufferSource();
      src.buffer = this.getNoiseBuffer(ctx);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, ctx.currentTime);
      filter.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.34);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.28, ctx.currentTime);
      ng.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.35);
      src.connect(filter);
      filter.connect(ng);
      ng.connect(out);
      src.start();
      src.stop(ctx.currentTime + 0.36);
    } catch {}
    this.tone(160, 40, 0.24, 'sawtooth', 0.18);
    this.tone(261.63, 783.99, 0.18, 'triangle', 0.14, 0.02);
  }

  public playFreeBall(): void {
    this.tone(pentatonicHz(5), pentatonicHz(5), 0.08, 'square', 0.09, 0);
    this.tone(pentatonicHz(8), pentatonicHz(8), 0.12, 'square', 0.09, 0.065);
  }

  public playTallyTick(index: number): void {
    this.tone(pentatonicHz(5 + index * 2), pentatonicHz(5 + index * 2), 0.07, 'square', 0.085);
  }

  public playTallyTotal(): void {
    this.tone(pentatonicHz(5), pentatonicHz(5), 0.14, 'triangle', 0.14, 0);
    this.tone(pentatonicHz(7), pentatonicHz(7), 0.14, 'triangle', 0.14, 0.055);
    this.tone(pentatonicHz(10), pentatonicHz(10), 0.24, 'triangle', 0.16, 0.11);
  }

  public playLand(slotIdx: number): void {
    const base = slotIdx === 3 ? 6 : Math.max(0, 4 - Math.abs(slotIdx - 3));
    [0, 2, 4, 5].forEach((offset, i) => {
      this.tone(
        pentatonicHz(base + offset),
        pentatonicHz(base + offset),
        0.13,
        'triangle',
        0.11,
        i * 0.048,
      );
    });
  }

  public playClear(): void {
    [5, 6, 7, 9, 10].forEach((idx, i) => {
      this.tone(pentatonicHz(idx), pentatonicHz(idx), 0.18, 'triangle', 0.14, i * 0.065);
    });
  }

  public playDead(): void {
    this.tone(310, 82, 0.36, 'sawtooth', 0.14);
  }
}

export const popAudio = new PopCascadeAudioEngine();
