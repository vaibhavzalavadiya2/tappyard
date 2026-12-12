import { clamp } from './config';
import type { AudioSettings } from './types';
import type { SimSoundEvent } from './simulation';

export class ClutchMasterAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private envGain: GainNode | null = null;
  private uiGain: GainNode | null = null;

  private oscSub: OscillatorNode | null = null;
  private oscMain: OscillatorNode | null = null;
  private oscHarm: OscillatorNode | null = null;
  private oscOver: OscillatorNode | null = null;
  private engineShaper: WaveShaperNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineDriveGain: GainNode | null = null;

  private tireFilter: BiquadFilterNode | null = null;
  private tireGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;
  private slipFilter: BiquadFilterNode | null = null;
  private slipGain: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private settings: AudioSettings;
  private unlocked = false;
  private suspendedByVisibility = false;

  constructor(initialSettings: AudioSettings) {
    this.settings = { ...initialSettings };
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.setupGraph();
    }
    if (this.ctx.state === 'suspended' && !this.suspendedByVisibility) {
      this.ctx.resume().catch(() => {});
    }
    this.unlocked = true;
    this.applySettings(this.settings);
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = clamp((b0 + b1 + b2 + white * 0.14) * 0.65, -1, 1);
    }
    return buffer;
  }

  private setupGraph(): void {
    const ctx = this.ctx;
    if (!ctx) return;

    this.masterGain = ctx.createGain();
    this.engineGain = ctx.createGain();
    this.envGain = ctx.createGain();
    this.uiGain = ctx.createGain();

    this.masterGain.connect(ctx.destination);
    this.engineGain.connect(this.masterGain);
    this.envGain.connect(this.masterGain);
    this.uiGain.connect(this.masterGain);

    // 4-cylinder firing-order engine synthesizer with asymmetric exhaust saturation & load-reactive formant filter
    this.engineShaper = ctx.createWaveShaper();
    const curve = new Float32Array(256);
    for (let i = 0; i < 256; i++) {
      const x = (i / 127.5) - 1;
      curve[i] = Math.tanh(x * 2.1 + 0.14 * x * x);
    }
    this.engineShaper.curve = curve;
    this.engineShaper.oversample = '2x';

    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 340;
    this.engineFilter.Q.value = 1.9;

    this.engineDriveGain = ctx.createGain();
    this.engineDriveGain.gain.value = 0;
    this.engineShaper.connect(this.engineFilter);
    this.engineFilter.connect(this.engineDriveGain);
    this.engineDriveGain.connect(this.engineGain);

    const oscs: { type: OscillatorType; gain: number; assign: (o: OscillatorNode) => void }[] = [
      { type: 'triangle', gain: 0.40, assign: (o) => (this.oscSub = o) },
      { type: 'sawtooth', gain: 0.28, assign: (o) => (this.oscMain = o) },
      { type: 'triangle', gain: 0.18, assign: (o) => (this.oscHarm = o) },
      { type: 'sawtooth', gain: 0.08, assign: (o) => (this.oscOver = o) },
    ];
    for (const def of oscs) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = def.type;
      osc.frequency.value = 40;
      g.gain.value = def.gain;
      osc.connect(g);
      g.connect(this.engineShaper);
      osc.start();
      def.assign(osc);
    }

    // Continuous noise sources: Tire hum, Wind rush, and Clutch bite friction
    this.noiseBuffer = this.createNoiseBuffer(ctx);

    const mkNoiseLoop = (filterType: BiquadFilterType, freq: number, q: number) => {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const g = ctx.createGain();
      g.gain.value = 0;
      src.connect(filter);
      filter.connect(g);
      src.start();
      return { filter, g };
    };

    const tire = mkNoiseLoop('bandpass', 180, 1.2);
    this.tireFilter = tire.filter;
    this.tireGain = tire.g;
    this.tireGain.connect(this.envGain);

    const wind = mkNoiseLoop('bandpass', 620, 0.7);
    this.windFilter = wind.filter;
    this.windGain = wind.g;
    this.windGain.connect(this.envGain);

    const slip = mkNoiseLoop('bandpass', 420, 3.0);
    this.slipFilter = slip.filter;
    this.slipGain = slip.g;
    this.slipGain.connect(this.engineGain);
  }

  public applySettings(next: AudioSettings): void {
    this.settings = { ...next };
    if (!this.ctx || !this.masterGain || !this.engineGain || !this.envGain || !this.uiGain) return;
    const now = this.ctx.currentTime;
    const master = this.settings.muted || this.suspendedByVisibility ? 0 : clamp(this.settings.masterVolume, 0, 1);
    this.masterGain.gain.setTargetAtTime(master, now, 0.04);
    this.engineGain.gain.setTargetAtTime(clamp(this.settings.engineVolume, 0, 1), now, 0.04);
    this.envGain.gain.setTargetAtTime(clamp(this.settings.environmentVolume, 0, 1), now, 0.04);
    this.uiGain.gain.setTargetAtTime(clamp(this.settings.uiVolume, 0, 1), now, 0.04);
  }

  public setVisibilityPaused(paused: boolean): void {
    this.suspendedByVisibility = paused;
    this.applySettings(this.settings);
    if (!this.ctx) return;
    if (paused && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    } else if (!paused && this.unlocked && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public updateContinuous(opts: {
    active: boolean;
    running: boolean;
    cranking: boolean;
    rpm: number;
    redlineRpm: number;
    loadFactor: number;
    throttle: number;
    redlineActive: boolean;
    speedKmh: number;
    slipRpm: number;
    clutchInBiteZone: boolean;
    brake: number;
  }): void {
    if (!this.ctx || !this.unlocked || this.settings.muted || this.suspendedByVisibility) return;
    const now = this.ctx.currentTime;

    if (!opts.active || (!opts.running && !opts.cranking)) {
      this.engineDriveGain?.gain.setTargetAtTime(0, now, 0.06);
      this.slipGain?.gain.setTargetAtTime(0, now, 0.06);
    } else {
      const rpm = Math.max(180, opts.rpm);
      const firingHz = (rpm / 60) * 2; // 4-cylinder 4-stroke firing frequency
      this.oscSub?.frequency.setTargetAtTime(Math.max(20, firingHz * 0.5), now, 0.02);
      this.oscMain?.frequency.setTargetAtTime(Math.max(26, firingHz), now, 0.02);
      this.oscHarm?.frequency.setTargetAtTime(firingHz * 1.5, now, 0.02);
      this.oscOver?.frequency.setTargetAtTime(firingHz * 2.02, now, 0.02);

      const rpmNorm = clamp(rpm / opts.redlineRpm, 0, 1.1);
      const cutoff = 210 + rpmNorm * 1650 + opts.throttle * 1100 + opts.loadFactor * 480;
      this.engineFilter?.frequency.setTargetAtTime(clamp(cutoff, 190, 3600), now, 0.025);

      // Subtle low-RPM camshaft idle burble pulse (smooths cleanly above 1400 RPM)
      const idleBurble = rpm < 1450 ? 1 + Math.sin(now * 36) * 0.08 * (1 - clamp((rpm - 750) / 700, 0, 1)) : 1;
      let engVol = (opts.cranking ? 0.15 : 0.12 + rpmNorm * 0.16 + opts.throttle * 0.11) * idleBurble;
      if (opts.redlineActive) {
        // Rapid rev-limiter spark/fuel cut pulse (~18 Hz)
        const pulse = Math.sin(now * 115) > 0 ? 1.0 : 0.25;
        engVol *= pulse;
      }
      this.engineDriveGain?.gain.setTargetAtTime(clamp(engVol, 0, 0.40), now, 0.02);

      const biteIntensity = opts.clutchInBiteZone
        ? clamp(0.035 + (opts.slipRpm / 2200) * 0.10, 0, 0.13)
        : 0;
      this.slipFilter?.frequency.setTargetAtTime(340 + opts.slipRpm * 0.18, now, 0.04);
      this.slipGain?.gain.setTargetAtTime(biteIntensity, now, 0.04);
    }

    // Road tire hum & aerodynamic wind speed reaction
    const absKmh = Math.abs(opts.speedKmh);
    const tireTarget = opts.active && absKmh > 1.5 ? clamp((absKmh / 110) * 0.14, 0, 0.16) : 0;
    this.tireFilter?.frequency.setTargetAtTime(140 + absKmh * 3.8, now, 0.05);
    this.tireGain?.gain.setTargetAtTime(tireTarget, now, 0.05);

    const windTarget = opts.active && absKmh > 25 ? clamp(((absKmh - 25) / 110) * 0.11, 0, 0.12) : 0;
    this.windFilter?.frequency.setTargetAtTime(380 + absKmh * 6.5, now, 0.06);
    this.windGain?.gain.setTargetAtTime(windTarget, now, 0.06);
  }

  public playEvent(event: SimSoundEvent): void {
    if (!this.ctx || !this.unlocked || this.settings.muted || this.suspendedByVisibility) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    switch (event.type) {
      case 'ignition': {
        // Rhythmic starter crank -> ignition catch
        [0, 0.14, 0.28].forEach((offset) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(145, now + offset);
          o.frequency.exponentialRampToValueAtTime(195, now + offset + 0.09);
          g.gain.setValueAtTime(0.001, now + offset);
          g.gain.linearRampToValueAtTime(0.08, now + offset + 0.025);
          g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.11);
          o.connect(g);
          g.connect(this.engineGain!);
          o.start(now + offset);
          o.stop(now + offset + 0.12);
        });
        break;
      }

      case 'shift-ok': {
        // Mechanical H-gate detent click + crisp low gearbox notch thump + sporty exhaust lift chirp
        [0, 0.052].forEach((offset, idx) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = idx === 0 ? 'triangle' : 'sine';
          o.frequency.setValueAtTime(idx === 0 ? 290 : 175, now + offset);
          o.frequency.exponentialRampToValueAtTime(idx === 0 ? 110 : 72, now + offset + 0.055);
          g.gain.setValueAtTime(idx === 0 ? 0.10 : 0.14, now + offset);
          g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
          o.connect(g);
          g.connect(this.uiGain!);
          o.start(now + offset);
          o.stop(now + offset + 0.065);
        });
        if (event.streak && event.streak >= 2) {
          const chime = ctx.createOscillator();
          const cg = ctx.createGain();
          const baseHz = 523.25 * Math.pow(1.12246, Math.min(event.streak, 5) - 1);
          chime.type = 'sine';
          chime.frequency.setValueAtTime(baseHz, now + 0.04);
          cg.gain.setValueAtTime(0.065, now + 0.04);
          cg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
          chime.connect(cg);
          cg.connect(this.uiGain!);
          chime.start(now + 0.04);
          chime.stop(now + 0.24);
        }
        break;
      }

      case 'shift-crunch': {
        // Synchro grind alert
        const o = ctx.createOscillator();
        const oMod = ctx.createOscillator();
        const modGain = ctx.createGain();
        const g = ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(185, now);
        oMod.frequency.setValueAtTime(58, now);
        modGain.gain.setValueAtTime(95, now);
        oMod.connect(modGain);
        modGain.connect(o.frequency);
        g.gain.setValueAtTime(0.14, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        o.connect(g);
        g.connect(this.uiGain!);
        o.start(now);
        oMod.start(now);
        o.stop(now + 0.24);
        oMod.stop(now + 0.24);
        break;
      }

      case 'handbrake': {
        // Crisp 3-tooth ratchet click
        [0, 0.032, 0.064].forEach((offset, idx) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'square';
          o.frequency.setValueAtTime(620 + idx * 140, now + offset);
          g.gain.setValueAtTime(0.05, now + offset);
          g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.022);
          o.connect(g);
          g.connect(this.uiGain!);
          o.start(now + offset);
          o.stop(now + offset + 0.025);
        });
        break;
      }

      case 'stall': {
        // Stall sputter & relay click
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(115, now);
        o.frequency.exponentialRampToValueAtTime(34, now + 0.26);
        g.gain.setValueAtTime(0.16, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        o.connect(g);
        g.connect(this.uiGain!);
        o.start(now);
        o.stop(now + 0.30);
        break;
      }

      case 'checkpoint': {
        const pitchScale = Math.pow(1.12246, Math.max(0, Math.min((event.streak ?? 1) - 1, 4)));
        [523.25 * pitchScale, 659.25 * pitchScale].forEach((freq, idx) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'sine';
          o.frequency.setValueAtTime(freq, now + idx * 0.065);
          g.gain.setValueAtTime(0.10, now + idx * 0.065);
          g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.24);
          o.connect(g);
          g.connect(this.uiGain!);
          o.start(now + idx * 0.065);
          o.stop(now + idx * 0.065 + 0.26);
        });
        break;
      }

      case 'complete': {
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = 'triangle';
          o.frequency.setValueAtTime(freq, now + idx * 0.085);
          g.gain.setValueAtTime(0.11, now + idx * 0.085);
          g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.085 + 0.38);
          o.connect(g);
          g.connect(this.uiGain!);
          o.start(now + idx * 0.085);
          o.stop(now + idx * 0.085 + 0.42);
        });
        break;
      }
    }
  }

  public dispose(): void {
    if (!this.ctx) return;
    try {
      this.oscSub?.stop();
      this.oscMain?.stop();
      this.oscHarm?.stop();
      this.oscOver?.stop();
    } catch {
      // already stopped
    }
    this.ctx.close().catch(() => {});
    this.ctx = null;
    this.unlocked = false;
  }
}
