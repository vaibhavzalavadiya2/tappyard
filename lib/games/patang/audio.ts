// Patang Audio Engine: plays owner-recorded MP3 files when present in /games/patang/sfx/,
// and synthesizes lush Gujarat rooftop festival foley & breeze ambience via Web Audio API.

import { loadPatangStorage, savePatangStorage } from './logic';
import type { PatangAvailableAssets } from './types';

export type PatangSfxKey = 'dhol' | 'snap' | 'cheer-kai-po-che' | 'wind';

const SFX_URLS: Record<PatangSfxKey, string> = {
  dhol: '/games/patang/sfx/dhol.mp3',
  snap: '/games/patang/sfx/snap.mp3',
  'cheer-kai-po-che': '/games/patang/sfx/cheer-kai-po-che.mp3',
  wind: '/games/patang/sfx/wind.mp3',
};

const CHEER_NOTES_HZ = [523.25, 659.25, 783.99, 1046.5];

class PatangAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private unlocked = false;
  private availableSfx = new Set<string>();
  private buffers = new Map<PatangSfxKey, AudioBuffer>();
  private loading = new Set<PatangSfxKey>();
  private windNode: AudioBufferSourceNode | null = null;
  private windGain: GainNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windLevel = -1;
  private synthNoiseBuf: AudioBuffer | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      this.muted = Boolean(loadPatangStorage().muted);
    }
  }

  public configureAssets(assets?: PatangAvailableAssets): void {
    if (!assets) return;
    this.availableSfx = new Set(assets.sfx);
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
    this.preloadAvailableBuffers();
  }

  private preloadAvailableBuffers(): void {
    const ctx = this.ctx;
    if (!ctx) return;
    for (const key of Object.keys(SFX_URLS) as PatangSfxKey[]) {
      const file = `${key}.mp3`;
      if (!this.availableSfx.has(file) || this.buffers.has(key) || this.loading.has(key)) continue;
      this.loading.add(key);
      fetch(SFX_URLS[key])
        .then((res) => (res.ok ? res.arrayBuffer() : null))
        .then((buf) => (buf ? ctx.decodeAudioData(buf) : null))
        .then((decoded) => {
          if (decoded) this.buffers.set(key, decoded);
        })
        .catch(() => {})
        .finally(() => {
          this.loading.delete(key);
        });
    }
  }

  public getMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.windGain && this.ctx) {
      this.windGain.gain.setTargetAtTime(mute ? 0 : 0.09, this.ctx.currentTime, 0.06);
    }
    const cur = loadPatangStorage();
    savePatangStorage({ ...cur, muted: mute });
  }

  private getReadyCtx(): AudioContext | null {
    if (this.muted || !this.unlocked || !this.ctx) return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getSynthNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.synthNoiseBuf && this.synthNoiseBuf.sampleRate === ctx.sampleRate) {
      return this.synthNoiseBuf;
    }
    const len = Math.floor(ctx.sampleRate * 2.5);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.11;
    }
    // Cross-fade seam smoothly for click-free loop
    const fade = Math.min(800, Math.floor(len * 0.05));
    for (let i = 0; i < fade; i++) {
      const k = i / fade;
      data[i] = data[i] * k + data[len - fade + i] * (1 - k);
    }
    this.synthNoiseBuf = buf;
    return buf;
  }

  private playDecoded(key: PatangSfxKey, volume = 0.65): boolean {
    const ctx = this.getReadyCtx();
    const buffer = this.buffers.get(key);
    if (!ctx || !buffer) return false;
    try {
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = buffer;
      gain.gain.value = volume;
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      return true;
    } catch {
      return false;
    }
  }

  public startWindLoop(): void {
    if (!this.unlocked || !this.ctx || this.windNode) return;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    const ctx = this.ctx;
    try {
      const decodedWind = this.buffers.get('wind');
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      gain.gain.value = this.muted ? 0 : 0.085;
      src.loop = true;

      if (decodedWind) {
        src.buffer = decodedWind;
        src.connect(gain);
      } else {
        src.buffer = this.getSynthNoiseBuffer(ctx);
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 390;
        this.windFilter = filter;
        filter.Q.value = 0.8;
        src.connect(filter);
        filter.connect(gain);
      }

      gain.connect(ctx.destination);
      src.start();
      this.windNode = src;
      this.windGain = gain;
    } catch {
      // ignore
    }
  }

  public updateWind(wind: number, tension: number): void {
    if (!this.ctx || !this.windGain || this.muted) return;
    const level = Math.round(Math.min(1, Math.abs(wind) / 45 + tension * 0.2) * 20);
    if (level === this.windLevel) return;
    this.windLevel = level;
    const now = this.ctx.currentTime;
    this.windGain.gain.setTargetAtTime(0.034 + level * 0.004, now, 0.16);
    this.windFilter?.frequency.setTargetAtTime(240 + level * 24, now, 0.14);
  }

  public stopWindLoop(): void {
    try {
      this.windNode?.stop();
    } catch {}
    this.windNode = null;
    this.windGain = null;
    this.windFilter = null;
    this.windLevel = -1;
  }

  private synthTone(
    freq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    delay = 0,
  ): void {
    const ctx = this.getReadyCtx();
    if (!ctx) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(24, freq), t0);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), t0 + dur);
    }
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  /** Subtle crisp metallic friction zing when kite strings cross. */
  public playDuelCross(): void {
    this.synthTone(420, 680, 0.075, 'triangle', 0.045);
    this.synthTone(980, 1240, 0.055, 'sine', 0.03, 0.015);
  }

  /** Soft wooden Charkhi / Firki spool ratchet click during sustained Dheel or fast pull. */
  public playSpoolClick(reelingOut = false): void {
    const f = reelingOut ? 620 : 840;
    this.synthTone(f, f * 0.85, 0.022, 'triangle', 0.022);
  }

  /** Audible glass-on-glass Manjha sawing zip pulse during continuous Pecha duel. */
  public playSawSpark(hot = false): void {
    const startF = hot ? 1480 : 1120;
    this.synthTone(startF, startF * 1.18, 0.035, 'sawtooth', 0.016);
  }

  /** Soft rhythmic tick as needle enters the sweet-spot zone. */
  public playZoneTick(perfectCore = false): void {
    this.synthTone(perfectCore ? 1180 : 880, perfectCore ? 1320 : 940, 0.032, 'sine', 0.035);
  }

  /** Thermal gust catch upward breeze chime (+12% string restore). */
  public playGustCatch(): void {
    this.synthTone(523.25, 587.33, 0.09, 'sine', 0.1, 0);
    this.synthTone(659.25, 783.99, 0.12, 'triangle', 0.1, 0.06);
    this.synthTone(1046.5, 1046.5, 0.16, 'sine', 0.09, 0.12);
  }

  /** KHEENCH hit: dhol thump + harmonic rise with combo & critical golden pull layer. */
  public playKheenchHit(
    kind: 'normal' | 'perfect' | 'multi' | 'counter' | 'finisher' = 'normal',
    combo = 1,
  ): void {
    if (this.playDecoded('dhol', 0.72)) return;
    const pitchBoost = Math.min(1.4, 1 + Math.max(0, combo - 1) * 0.08);
    this.synthTone(98, 42, 0.21, 'sine', 0.28);
    this.synthTone(200 * pitchBoost, 96, 0.12, 'triangle', 0.13);
    if (kind !== 'normal') {
      this.synthTone(440 * pitchBoost, 660 * pitchBoost, 0.14, 'triangle', 0.11, 0.02);
      this.synthTone(880 * pitchBoost, 1046.5, 0.12, 'sine', 0.08, 0.05);
    }
  }

  /** Open-sky whip slash whoosh when triggering KHEENCH before crossing. */
  public playSwoop(): void {
    this.synthTone(310, 680, 0.11, 'triangle', 0.085);
    this.synthTone(165, 290, 0.09, 'sine', 0.075, 0.02);
  }

  /** High taut wire warning ping when rival winds up a RIVAL PULL. */
  public playRivalWarn(): void {
    this.synthTone(640, 880, 0.08, 'sawtooth', 0.05);
    this.synthTone(740, 980, 0.08, 'triangle', 0.05, 0.09);
  }

  /** Clean wind-slip chime when dodging a rival lunge via DHEEL. */
  public playDheelDodge(): void {
    this.synthTone(392, 587.33, 0.1, 'sine', 0.1);
    this.synthTone(587.33, 783.99, 0.14, 'triangle', 0.09, 0.055);
  }

  /** Joyful festival chime when catching a falling cut kite (LUTIYO!). */
  public playKiteCatch(): void {
    this.synthTone(587.33, 659.25, 0.09, 'triangle', 0.11, 0);
    this.synthTone(783.99, 1046.5, 0.13, 'triangle', 0.11, 0.06);
    this.synthTone(1174.66, 1318.51, 0.15, 'sine', 0.09, 0.12);
  }

  /** KHEENCH miss: low sawtooth slip buzz. */
  public playMiss(): void {
    this.synthTone(148, 84, 0.22, 'sawtooth', 0.11);
  }

  /** Rival cut: string snap + twang + 4-note KAI PO CHE! cheer (or MP3s if supplied). */
  public playRivalCut(): void {
    if (!this.playDecoded('snap', 0.65)) {
      this.synthTone(780, 140, 0.14, 'sawtooth', 0.14);
      this.synthTone(360, 520, 0.12, 'triangle', 0.1, 0.03);
    }
    if (!this.playDecoded('cheer-kai-po-che', 0.75)) {
      CHEER_NOTES_HZ.forEach((hz, idx) => {
        this.synthTone(hz, hz * 1.02, 0.16, 'triangle', 0.12, 0.09 + idx * 0.075);
      });
    }
  }

  /** Player kite cut: dry falling snap. */
  public playPlayerCut(): void {
    if (this.playDecoded('snap', 0.65)) return;
    this.synthTone(620, 95, 0.22, 'sawtooth', 0.15);
    this.synthTone(240, 75, 0.26, 'sine', 0.16, 0.04);
  }
}

export const patangAudio = new PatangAudioEngine();
