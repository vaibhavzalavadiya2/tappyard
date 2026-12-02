// Jam Out — Procedural Web Audio Synthesizer (First-Gesture Safe)

import { safeStorageGet, safeStorageSet } from '@/game/beltsort/logic';
import { JAM_OUT_CONFIG } from './config';

// C major pentatonic intervals across two octaves for crisp ascending combo pitch
const PENTATONIC_HZ = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

class JamOutAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private unlocked = false;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const raw = safeStorageGet(JAM_OUT_CONFIG.STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as { soundEnabled?: boolean };
          this.muted = parsed.soundEnabled === false;
        }
      } catch {
        // default unmuted
      }
    }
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
        } catch {
          this.ctx = null;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public getMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    try {
      const raw = safeStorageGet(JAM_OUT_CONFIG.STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      safeStorageSet(
        JAM_OUT_CONFIG.STORAGE_KEY,
        JSON.stringify({ ...parsed, soundEnabled: !mute })
      );
    } catch {
      // ignore storage failure
    }
  }

  private getReadyCtx(): AudioContext | null {
    if (this.muted || !this.unlocked || !this.ctx) return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private ensureNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    try {
      const len = Math.floor(ctx.sampleRate * 0.25);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
      return buf;
    } catch {
      return null;
    }
  }

  private playNoiseBurst(
    filterType: BiquadFilterType,
    filterHz: number,
    q: number,
    durationSec: number,
    volume: number,
    delaySec = 0
  ): void {
    const ctx = this.getReadyCtx();
    if (!ctx) return;
    const buf = this.ensureNoiseBuffer(ctx);
    if (!buf) return;

    const t0 = ctx.currentTime + delaySec;
    const src = ctx.createBufferSource();
    src.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterHz, t0);
    filter.Q.setValueAtTime(q, t0);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(t0);
    src.stop(t0 + durationSec + 0.015);
  }

  private playTone(
    freq: number,
    endFreq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec = 0
  ): void {
    const ctx = this.getReadyCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t0 + durationSec);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + durationSec + 0.02);
  }

  public playSlideClear(combo: number): void {
    const idx = Math.max(0, Math.min(PENTATONIC_HZ.length - 1, combo - 1));
    const base = PENTATONIC_HZ[idx];
    // Tactile cardboard sticker snap + rising pentatonic whoosh (+ Fever shimmer >= x5)
    this.playNoiseBurst('bandpass', Math.min(4200, 1800 + combo * 140), 2.2, 0.032, 0.09);
    this.playTone(base * 0.78, base * 1.42, 0.14, 'triangle', 0.13);
    this.playTone(base * 1.5, base * 2.1, 0.11, 'sine', 0.07, 0.03);
    if (combo >= 5) {
      this.playTone(base * 2.0, base * 2.5, 0.12, 'sine', 0.045, 0.055);
    }
  }

  public playUnlockTick(): void {
    this.playTone(880, 1180, 0.055, 'sine', 0.045);
  }

  public playDiamondChime(): void {
    this.playTone(1046.5, 1046.5, 0.09, 'sine', 0.08, 0);
    this.playTone(1318.5, 1318.5, 0.11, 'sine', 0.08, 0.055);
    this.playTone(1567.98, 1567.98, 0.18, 'triangle', 0.09, 0.11);
  }

  public playMilestoneArpeggio(): void {
    // 3-note comic combo fanfare (Combo 3 / 5 / 8 / 12)
    this.playTone(523.25, 523.25, 0.1, 'triangle', 0.11, 0);
    this.playTone(659.25, 659.25, 0.11, 'triangle', 0.11, 0.06);
    this.playTone(783.99, 783.99, 0.18, 'triangle', 0.12, 0.12);
  }

  public playProgressArpeggio(): void {
    // 4-note milestone arpeggio (25% / 50% / 75%)
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, i) => {
      this.playTone(n, n, 0.11, 'sine', 0.09, i * 0.055);
    });
  }

  public playBump(): void {
    // Physical cardboard knock + low sawtooth buzz + falling sweep
    this.playNoiseBurst('lowpass', 360, 1.4, 0.075, 0.16);
    this.playTone(155, 62, 0.22, 'sawtooth', 0.14, 0);
    this.playTone(210, 95, 0.17, 'square', 0.07, 0.02);
  }

  public playClearFanfare(): void {
    // Crisp ascending celebration arpeggio
    const chord = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    chord.forEach((f, idx) => {
      this.playTone(f, f * 1.01, 0.22, 'triangle', 0.11, idx * 0.065);
    });
  }

  public playButtonClick(): void {
    this.playTone(420, 540, 0.045, 'square', 0.05);
  }
}

export const jamOutAudio = new JamOutAudioEngine();
