// Patang Audio Engine: plays owner-recorded MP3 files when present in /games/patang/sfx/,
// else gracefully uses first-gesture Web Audio synthesized Gujarat rooftop festival foley.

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
      this.windGain.gain.setTargetAtTime(mute ? 0 : 0.14, this.ctx.currentTime, 0.05);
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
    const ctx = this.getReadyCtx();
    const buf = this.buffers.get('wind');
    if (!ctx || !buf || this.windNode) return;
    try {
      const src = ctx.createBufferSource();
      const gain = ctx.createGain();
      src.buffer = buf;
      src.loop = true;
      gain.gain.value = this.muted ? 0 : 0.14;
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start();
      this.windNode = src;
      this.windGain = gain;
    } catch {
      // ignore
    }
  }

  public stopWindLoop(): void {
    try {
      this.windNode?.stop();
    } catch {}
    this.windNode = null;
    this.windGain = null;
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

  /** KHEENCH hit: dhol thump (sine 95Hz + falling sweep) or owner's dhol.mp3. */
  public playKheenchHit(): void {
    if (this.playDecoded('dhol', 0.72)) return;
    this.synthTone(95, 42, 0.2, 'sine', 0.28);
    this.synthTone(190, 90, 0.11, 'triangle', 0.12);
  }

  /** KHEENCH miss: low sawtooth DHEEL! buzz. */
  public playMiss(): void {
    this.synthTone(148, 86, 0.22, 'sawtooth', 0.11);
  }

  /** Rival cut: string snap + twang + 4-note KAI PO CHE! cheer (or MP3s if supplied). */
  public playRivalCut(): void {
    if (!this.playDecoded('snap', 0.65)) {
      this.synthTone(780, 140, 0.14, 'sawtooth', 0.14);
      this.synthTone(360, 520, 0.12, 'triangle', 0.1, 0.03);
    }
    if (!this.playDecoded('cheer-kai-po-che', 0.75)) {
      CHEER_NOTES_HZ.forEach((hz, idx) => {
        this.synthTone(hz, hz * 1.02, 0.15, 'triangle', 0.11, 0.09 + idx * 0.075);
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
