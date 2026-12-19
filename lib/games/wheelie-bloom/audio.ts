/**
 * Procedural Web Audio synthesizer for WHEELIE BLOOM.
 * Features voice limiting, continuous engine + charge harmonic bed, crisp tire impact,
 * rising firework whistle, crackling starbursts, pentatonic chain chimes, and perfect bell.
 */
const PENTATONIC_HZ = [
  587.33, // D5
  659.25, // E5
  739.99, // F#5
  880.0, // A5
  987.77, // B5
  1174.66, // D6
  1318.51, // E6
  1479.98, // F#6
  1760.0, // A6
  1975.53, // B6
];

export class WheelieAudioSystem {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private chargeOsc: OscillatorNode | null = null;
  private chargeGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private activeVoices = 0;
  private readonly maxVoices = 18;
  private disposed = false;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.03);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (this.disposed || typeof window === 'undefined') return;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : 0.72;
        this.masterGain.connect(this.ctx.destination);
        this.createNoiseBuffer();
        this.initContinuousBeds();
      } catch {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 1.2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  private initContinuousBeds(): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Warm thumping motorcycle engine drone
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 54;

    this.engineSubOsc = this.ctx.createOscillator();
    this.engineSubOsc.type = 'triangle';
    this.engineSubOsc.frequency.value = 27;

    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 185;
    this.engineFilter.Q.value = 2.4;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineOsc.connect(this.engineFilter);
    this.engineSubOsc.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.engineOsc.start(now);
    this.engineSubOsc.start(now);

    // Subtle rising golden charge harmonic
    this.chargeOsc = this.ctx.createOscillator();
    this.chargeOsc.type = 'sine';
    this.chargeOsc.frequency.value = 220;
    this.chargeGain = this.ctx.createGain();
    this.chargeGain.gain.value = 0;
    this.chargeOsc.connect(this.chargeGain);
    this.chargeGain.connect(this.masterGain);
    this.chargeOsc.start(now);
  }

  public updateContinuous(params: {
    active: boolean;
    holding: boolean;
    charge: number;
    speedRatio: number;
  }): void {
    if (!this.ctx || !this.engineOsc || !this.engineSubOsc || !this.engineFilter || !this.engineGain || !this.chargeOsc || !this.chargeGain) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!params.active || this.muted || this.ctx.state !== 'running') {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.chargeGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }

    const baseFreq = 50 + params.speedRatio * 20 + (params.holding ? params.charge * 68 : 0);
    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(
      175 + params.charge * 260 + params.speedRatio * 70,
      now,
      0.06,
    );
    this.engineGain.gain.setTargetAtTime(params.holding ? 0.085 : 0.045, now, 0.06);

    const cFreq = 260 + params.charge * 460;
    this.chargeOsc.frequency.setTargetAtTime(cFreq, now, 0.04);
    this.chargeGain.gain.setTargetAtTime(params.holding ? 0.024 + params.charge * 0.036 : 0, now, 0.04);
  }

  private canSpawnVoice(): boolean {
    if (!this.ctx || !this.masterGain || this.muted || this.ctx.state !== 'running') return false;
    return this.activeVoices < this.maxVoices;
  }

  private trackVoice(durationSec: number): void {
    this.activeVoices++;
    window.setTimeout(() => {
      this.activeVoices = Math.max(0, this.activeVoices - 1);
    }, Math.ceil(durationSec * 1000) + 20);
  }

  public playMaxChargePulse(): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(739.99, now);
    osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.09);
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
    this.trackVoice(0.18);
  }

  public playTargetLockCue(projectedCount = 1, isPerfect = false): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const pitch = isPerfect
      ? 1479.98
      : PENTATONIC_HZ[Math.min(PENTATONIC_HZ.length - 1, Math.max(2, projectedCount + 1))];
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isPerfect ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(pitch, now);
    if (isPerfect) osc.frequency.exponentialRampToValueAtTime(pitch * 1.25, now + 0.05);
    g.gain.setValueAtTime(isPerfect ? 0.08 : 0.045, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
    this.trackVoice(0.11);
  }

  public playFeverIgnite(): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Euphoric rising major-9th chord swell!
    const chord = [587.33, 739.99, 880.0, 1174.66, 1318.51];
    chord.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + i * 0.045;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = i % 2 === 0 ? 'triangle' : 'sawtooth';
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2400, t);
      o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.09, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
      o.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      o.start(t);
      o.stop(t + 0.58);
    });
    this.trackVoice(0.7);
  }

  public playChainClimax(chainCount: number): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = chainCount >= 8 ? [880, 1174.66, 1479.98, 1760] : [739.99, 987.77, 1174.66];
    notes.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + i * 0.055;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.085, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.36);
      o.connect(g);
      g.connect(this.masterGain);
      o.start(t);
      o.stop(t + 0.38);
    });
    this.trackVoice(0.5);
  }

  public playJackpotBurst(): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const seq = [587.33, 880, 1174.66, 1479.98, 1760, 2349.32];
    seq.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + i * 0.04;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      o.connect(g);
      g.connect(this.masterGain);
      o.start(t);
      o.stop(t + 0.42);
    });
    this.trackVoice(0.65);
  }

  public playLandingAndLaunch(charge: number): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // 1. Deep punchy tire slam bass thud
    const thud = this.ctx.createOscillator();
    const thudG = this.ctx.createGain();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(135 + charge * 40, now);
    thud.frequency.exponentialRampToValueAtTime(42, now + 0.14);
    thudG.gain.setValueAtTime(0.28 + charge * 0.12, now);
    thudG.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);
    thud.connect(thudG);
    thudG.connect(this.masterGain);
    thud.start(now);
    thud.stop(now + 0.18);
    this.trackVoice(0.2);

    // 2. Crisp rising firework launch whistle
    const whistle = this.ctx.createOscillator();
    const wGain = this.ctx.createGain();
    whistle.type = 'triangle';
    const dur = 0.24 + charge * 0.14;
    whistle.frequency.setValueAtTime(340, now);
    whistle.frequency.exponentialRampToValueAtTime(1150 + charge * 480, now + dur);
    wGain.gain.setValueAtTime(0.06, now);
    wGain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    whistle.connect(wGain);
    wGain.connect(this.masterGain);
    whistle.start(now);
    whistle.stop(now + dur + 0.02);
    this.trackVoice(dur + 0.04);
  }

  public playFireworkBurst(intensity: number, big: boolean): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;

    // Soft warm boom sub
    const boom = this.ctx.createOscillator();
    const bGain = this.ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(big ? 115 : 145, now);
    boom.frequency.exponentialRampToValueAtTime(36, now + (big ? 0.34 : 0.2));
    bGain.gain.setValueAtTime((big ? 0.24 : 0.13) * Math.min(1.2, intensity), now);
    bGain.gain.exponentialRampToValueAtTime(0.0001, now + (big ? 0.38 : 0.24));
    boom.connect(bGain);
    bGain.connect(this.masterGain);
    boom.start(now);
    boom.stop(now + (big ? 0.4 : 0.26));
    this.trackVoice(0.4);

    // Crackling filtered noise shower
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(big ? 1600 : 2100, now);
      filter.Q.value = 1.2;
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime((big ? 0.16 : 0.09) * Math.min(1.2, intensity), now);
      nGain.gain.exponentialRampToValueAtTime(0.0001, now + (big ? 0.42 : 0.22));
      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.masterGain);
      noise.start(now);
      noise.stop(now + (big ? 0.44 : 0.24));
      this.trackVoice(0.45);
    }
  }

  /** Plays ascending pentatonic musical notes as stars chain together. */
  public playChainStarNote(order: number): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const freq = PENTATONIC_HZ[Math.min(PENTATONIC_HZ.length - 1, Math.max(0, order))];

    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);

    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);

    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.36);
    osc2.stop(now + 0.36);
    this.trackVoice(0.38);
  }

  public playFeverBeat(beat: number): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const bass = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    bass.type = 'triangle';
    bass.frequency.value = PENTATONIC_HZ[[0, 2, 3, 5, 4, 3, 2, 3][beat % 8]] / 4;
    gain.gain.setValueAtTime(0.095, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.21);
    bass.connect(gain).connect(this.masterGain);
    bass.start(now);
    bass.stop(now + 0.22);
    this.trackVoice(0.23);
  }

  public playPerfectBell(): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const freqs = [1174.66, 1760, 2349.32];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.075 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      o.connect(g);
      g.connect(this.masterGain);
      o.start(now);
      o.stop(now + 0.47);
    });
    this.trackVoice(0.5);
  }

  public playBestCelebration(): void {
    if (!this.canSpawnVoice() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
    notes.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const start = now + i * 0.085;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, start);
      g.gain.setValueAtTime(0.11, start);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.48);
      o.connect(g);
      g.connect(this.masterGain);
      o.start(start);
      o.stop(start + 0.5);
    });
    this.trackVoice(0.9);
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.chargeOsc?.stop();
      this.ctx?.close();
    } catch {
      // ignore audio shutdown issues
    }
    this.ctx = null;
  }
}
