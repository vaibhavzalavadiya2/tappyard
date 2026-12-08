import type { GapTier } from './types';

const PENTATONIC_HZ = [587.33, 698.46, 783.99, 880.0, 1046.5, 1174.66, 1396.91, 1567.98];

/** Zero-asset Web Audio API synthesizer tailored for crisp snaps, bass punches, and glass chains. */
export class SlipShatterAudio {
  private ctx: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private enabled = true;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled && this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => {});
    } else if (enabled && this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  unlock(): void {
    if (!this.enabled || typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.noiseBuf = this.buildNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  suspend(): void {
    if (this.ctx && this.ctx.state === 'running') {
      void this.ctx.suspend().catch(() => {});
    }
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.noiseBuf = null;
    }
  }

  private buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * 0.25);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp((-i / len) * 5.0);
    }
    return buf;
  }

  playSnap(tier: GapTier, combo: number, doubleSnap = false): void {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const freq = PENTATONIC_HZ[Math.min(PENTATONIC_HZ.length - 1, Math.max(0, combo - 1))];

    // 1. Sub-bass impact punch
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    const startHz = tier === 'perfect' || doubleSnap ? 132 : 108;
    sub.frequency.setValueAtTime(startHz, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    subGain.gain.setValueAtTime(tier === 'perfect' ? 0.34 : 0.24, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    sub.connect(subGain).connect(this.ctx.destination);
    sub.start(now);
    sub.stop(now + 0.19);

    // 2. Crisp pentatonic crystalline harmonic snap
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = tier === 'perfect' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (tier === 'perfect' || doubleSnap) {
      osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + 0.11);
    }
    gain.gain.setValueAtTime(tier === 'perfect' ? 0.22 : 0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (tier === 'perfect' ? 0.24 : 0.17));
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);

    // 3. Crystalline high-pass glass noise crack
    if (this.noiseBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(tier === 'perfect' ? 4200 : 3000, now);
      filter.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(tier === 'perfect' ? 0.24 : 0.15, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      src.connect(filter).connect(ng).connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.17);
    }
  }

  playChain(chainDepth: number): void {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const note = PENTATONIC_HZ[Math.min(PENTATONIC_HZ.length - 1, chainDepth + 1)] * 1.18;

    const chime = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(note, now);
    chime.frequency.exponentialRampToValueAtTime(note * 1.25, now + 0.08);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    chime.connect(gain).connect(this.ctx.destination);
    chime.start(now);
    chime.stop(now + 0.23);

    if (this.noiseBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(3400, now);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.14, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      src.connect(filter).connect(ng).connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 0.13);
    }
  }

  playImpact(): void {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.34);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(620, now);
    lp.frequency.exponentialRampToValueAtTime(110, now + 0.34);
    gain.gain.setValueAtTime(0.32, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(lp).connect(gain).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.37);
  }
}
