class GyroglideAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;
  private lastSpinTickAt = 0;
  private lastSatWarnAt = 0;
  private lastReverseAt = 0;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  unlock(): void {
    if (!this.enabled || typeof window === 'undefined') return;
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

  private getReadyContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  private tone(
    freq: number,
    endFreq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
    delaySec = 0,
  ): void {
    const ctx = this.getReadyContext();
    if (!ctx) return;

    const now = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.015);
  }

  playSpinPulse(intensity: number, rpmRatio: number): void {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastSpinTickAt < 68) return;
    this.lastSpinTickAt = nowMs;

    const clamped = Math.max(0.15, Math.min(1, intensity));
    const freq = 140 + rpmRatio * 240;
    this.tone(freq, freq * 1.08, 0.045, 'triangle', 0.04 * clamped);
  }

  playReverse(): void {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastReverseAt < 220) return;
    this.lastReverseAt = nowMs;
    this.tone(420, 190, 0.11, 'sawtooth', 0.055);
  }

  playSaturationWarn(): void {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastSatWarnAt < 680) return;
    this.lastSatWarnAt = nowMs;
    this.tone(660, 520, 0.07, 'square', 0.045);
    this.tone(660, 520, 0.07, 'square', 0.045, 0.09);
  }

  playGateApproach(): void {
    this.tone(520, 620, 0.05, 'sine', 0.03);
  }

  playCleanPass(): void {
    this.tone(523.25, 659.25, 0.11, 'triangle', 0.085);
  }

  playPerfectPass(combo: number): void {
    const lift = Math.min(8, Math.max(0, combo - 1)) * 24;
    this.tone(587.33 + lift, 880 + lift, 0.13, 'triangle', 0.095);
    this.tone(880 + lift, 1174.66 + lift, 0.16, 'sine', 0.075, 0.045);
  }

  playMilestone(): void {
    this.tone(523.25, 523.25, 0.08, 'triangle', 0.08, 0);
    this.tone(659.25, 659.25, 0.08, 'triangle', 0.08, 0.07);
    this.tone(783.99, 1046.5, 0.18, 'triangle', 0.09, 0.14);
  }

  playNearMiss(): void {
    this.tone(330, 220, 0.1, 'sawtooth', 0.07);
  }

  playCollision(): void {
    this.tone(175, 58, 0.22, 'sawtooth', 0.13);
    this.tone(110, 48, 0.24, 'square', 0.08, 0.02);
  }

  playHullLoss(): void {
    this.tone(240, 110, 0.26, 'sawtooth', 0.12);
    this.tone(180, 82, 0.3, 'square', 0.09, 0.12);
  }

  playLevelComplete(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this.tone(f, f * 1.02, idx === 3 ? 0.28 : 0.11, 'triangle', 0.09, idx * 0.09);
    });
  }

  playClick(): void {
    this.unlock();
    this.tone(620, 740, 0.045, 'triangle', 0.055);
  }
}

export const gyroAudio = new GyroglideAudioEngine();
