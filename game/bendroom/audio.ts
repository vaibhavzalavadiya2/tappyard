// BENDROOM — Procedural Web Audio Synthesizer (0 kB external audio files)
// Unlocks cleanly on first user gesture; persists mute preference via safeStorage.

import { safeStorageGet, safeStorageSet } from '../beltsort/logic';
import { BENDROOM_CONFIG } from './config';
import type { ObstacleKind } from './types';

const CRYSTAL_CHIME_HZ = [587.33, 739.99, 880.0, 1174.66]; // D5 -> F#5 -> A5 -> D6 bright triad

class BendroomAudioEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;
  private lastStretchTick = 0;

  constructor() {
    this.muted = safeStorageGet(BENDROOM_CONFIG.STORAGE_KEYS.MUTED) === 'true';
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
        } catch {
          return null;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlockAudio(): void {
    this.ensureContext();
  }

  public getMuted(): boolean {
    return this.muted;
  }

  public setMuted(next: boolean): void {
    this.muted = next;
    safeStorageSet(BENDROOM_CONFIG.STORAGE_KEYS.MUTED, String(next));
  }

  public playStretchFeedback(pullRatio: number): void {
    if (this.muted) return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastStretchTick < 75) return;
    this.lastStretchTick = nowMs;

    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(160 + pullRatio * 220, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.03, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    } catch {
      // ignore audio context errors
    }
  }

  public playWallRelease(stretchRatio: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;

      // Elastic spring twang + rising pulse whoosh
      const springOsc = ctx.createOscillator();
      const springGain = ctx.createGain();
      springOsc.type = 'triangle';
      const baseHz = 180 + stretchRatio * 140;
      springOsc.frequency.setValueAtTime(baseHz * 1.4, now);
      springOsc.frequency.exponentialRampToValueAtTime(baseHz * 0.72, now + 0.14);
      springOsc.frequency.exponentialRampToValueAtTime(baseHz * 1.15, now + 0.22);

      springGain.gain.setValueAtTime(0.001, now);
      springGain.gain.exponentialRampToValueAtTime(0.11, now + 0.015);
      springGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      springOsc.connect(springGain);
      springGain.connect(ctx.destination);
      springOsc.start(now);
      springOsc.stop(now + 0.25);

      const waveOsc = ctx.createOscillator();
      const waveGain = ctx.createGain();
      waveOsc.type = 'sine';
      waveOsc.frequency.setValueAtTime(240, now);
      waveOsc.frequency.exponentialRampToValueAtTime(520 + stretchRatio * 240, now + 0.18);
      waveGain.gain.setValueAtTime(0.001, now);
      waveGain.gain.exponentialRampToValueAtTime(0.075, now + 0.03);
      waveGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      waveOsc.connect(waveGain);
      waveGain.connect(ctx.destination);
      waveOsc.start(now);
      waveOsc.stop(now + 0.21);
    } catch {
      // ignore
    }
  }

  public playImpact(kind: ObstacleKind | 'wall'): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      if (kind === 'spike') {
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(72, now + 0.16);
        gain.gain.setValueAtTime(0.11, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);
      } else if (kind === 'spring_bumper') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(760, now + 0.12);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      } else {
        osc.type = kind === 'bumper' ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(kind === 'wall' ? 220 : 280, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.07);
        gain.gain.setValueAtTime(0.07, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      }

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } catch {
      // ignore
    }
  }

  public playCrystal(countCollected: number): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const idx = Math.max(0, Math.min(CRYSTAL_CHIME_HZ.length - 1, countCollected - 1));
      const freq = CRYSTAL_CHIME_HZ[idx];
      const now = ctx.currentTime;

      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.25, now + 0.11);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.12, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.25);
    } catch {
      // ignore
    }
  }

  public playPortalUnlock(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      [440, 554.37, 659.25, 880].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + i * 0.055;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.exponentialRampToValueAtTime(0.085, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.26);
      });
    } catch {
      // ignore
    }
  }

  public playLevelComplete(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const t = now + i * 0.075;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.exponentialRampToValueAtTime(0.11, t + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.35);
      });
    } catch {
      // ignore
    }
  }

  public playClick(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(320, now + 0.045);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.055);
    } catch {
      // ignore
    }
  }
}

export const bendroomAudio = new BendroomAudioEngine();
