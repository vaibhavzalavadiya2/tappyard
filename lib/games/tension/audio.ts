// TENSION — Procedural Elastic & Marimba Web Audio Synthesizer (First-Gesture Safe)

import { loadTensionStorage, saveTensionStorage } from './physics';
import type { BallVariant } from './types';

const COMBO_NOTES_HZ = [523.25, 587.33, 659.25, 783.99, 987.77]; // C5, D5, E5, G5, B5

class TensionAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private unlocked = false;
  private lastStretchStep = -1;

  constructor() {
    if (typeof window !== 'undefined') {
      this.muted = loadTensionStorage().muted;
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
    const cur = loadTensionStorage();
    saveTensionStorage({ ...cur, muted: mute });
  }

  private getReadyCtx(): AudioContext | null {
    if (this.muted || !this.unlocked || !this.ctx) return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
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
    osc.frequency.setValueAtTime(Math.max(28, freq), t0);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(28, endFreq), t0 + durationSec);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(volume, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + durationSec);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + durationSec + 0.02);
  }

  public playCatch(variant: BallVariant): void {
    this.lastStretchStep = -1;
    const base =
      variant === 'heavy' ? 140 : variant === 'light' ? 280 : variant === 'bouncy' ? 230 : 200;
    this.playTone(base * 1.15, base * 0.72, 0.11, 'sine', 0.14);
    this.playTone(base * 1.6, base * 2.1, 0.08, 'triangle', 0.06, 0.02);
  }

  public updateStretchTension(tensionRatio: number): void {
    // Subtle tactile notches at 25%, 50%, 75%, 95% stretch (never repetitive spam)
    const step =
      tensionRatio >= 0.95
        ? 4
        : tensionRatio >= 0.75
          ? 3
          : tensionRatio >= 0.5
            ? 2
            : tensionRatio >= 0.25
              ? 1
              : 0;
    if (step > 0 && step !== this.lastStretchStep) {
      this.lastStretchStep = step;
      const pitch = 240 + step * 75;
      this.playTone(pitch, pitch * 1.08, 0.035, 'triangle', 0.035);
    } else if (step === 0) {
      this.lastStretchStep = 0;
    }
  }

  public playSnapLaunch(tensionRatio: number): void {
    this.lastStretchStep = -1;
    const f0 = 190 + tensionRatio * 180;
    // Rubber-band twang + upward release whoosh
    this.playTone(f0, f0 * 1.9, 0.14, 'triangle', 0.13);
    this.playTone(f0 * 0.6, f0 * 0.45, 0.16, 'sine', 0.08);
  }

  public playWallBounce(speed: number): void {
    const vol = Math.min(0.11, 0.035 + (speed / 900) * 0.07);
    this.playTone(340, 210, 0.065, 'triangle', vol);
  }

  public playTargetHit(combo: number, perfect: boolean, bankShot: boolean): void {
    const idx = Math.max(0, Math.min(COMBO_NOTES_HZ.length - 1, combo - 1));
    const root = COMBO_NOTES_HZ[idx];
    this.playTone(root, root * 1.01, 0.18, 'sine', 0.14);
    this.playTone(root * 1.5, root * 1.5, 0.16, 'triangle', 0.07, 0.035);
    if (perfect) {
      this.playTone(root * 2.0, root * 2.02, 0.24, 'sine', 0.1, 0.065);
    }
    if (bankShot) {
      this.playTone(root * 1.25, root * 1.25, 0.14, 'triangle', 0.08, 0.09);
    }
  }

  public playRecovery(): void {
    this.playTone(523.25, 523.25, 0.08, 'sine', 0.09, 0);
    this.playTone(783.99, 783.99, 0.14, 'sine', 0.1, 0.065);
  }

  public playBallLost(): void {
    this.playTone(210, 92, 0.24, 'triangle', 0.13);
    this.playTone(150, 74, 0.22, 'sine', 0.09, 0.03);
  }

  public playNewBest(): void {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, i) => {
      this.playTone(f, f * 1.01, 0.22, 'triangle', 0.1, i * 0.07);
    });
  }

  public playButtonClick(): void {
    this.playTone(440, 560, 0.045, 'sine', 0.05);
  }
}

export const tensionAudio = new TensionAudioEngine();
