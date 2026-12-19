import type { QualityTier, WheelieBloomSave } from './types';
import { loadCareer } from './career';
import { readBoard } from './competition';

const STORAGE_KEY = 'tappyard-wheelie-bloom-v1';

export const DEFAULT_WHEELIE_SAVE: WheelieBloomSave = {
  board: readBoard(),
  career: loadCareer(),
  bestScore: 0,
  bestChain: 0,
  totalGames: 0,
  tutorialDone: false,
  muted: false,
  reducedMotion: false,
  screenShake: true,
  quality: 'auto',
};

export function loadWheelieSave(): WheelieBloomSave {
  if (typeof window === 'undefined') return { ...DEFAULT_WHEELIE_SAVE };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      return { ...DEFAULT_WHEELIE_SAVE, reducedMotion: reduced };
    }
    const parsed = JSON.parse(raw) as Partial<WheelieBloomSave>;
    return {
      career: loadCareer(parsed.career),
      board: readBoard(parsed.board),
      bestScore: typeof parsed.bestScore === 'number' && Number.isFinite(parsed.bestScore) ? Math.max(0, Math.floor(parsed.bestScore)) : 0,
      bestChain: typeof parsed.bestChain === 'number' && Number.isFinite(parsed.bestChain) ? Math.max(0, Math.floor(parsed.bestChain)) : 0,
      totalGames: typeof parsed.totalGames === 'number' && Number.isFinite(parsed.totalGames) ? Math.max(0, Math.floor(parsed.totalGames)) : 0,
      tutorialDone: Boolean(parsed.tutorialDone),
      muted: Boolean(parsed.muted),
      reducedMotion: Boolean(parsed.reducedMotion),
      screenShake: parsed.screenShake !== false,
      quality:
        parsed.quality === 'low' || parsed.quality === 'medium' || parsed.quality === 'high'
          ? parsed.quality
          : 'auto',
    };
  } catch {
    return { ...DEFAULT_WHEELIE_SAVE };
  }
}

export function persistWheelieSave(save: WheelieBloomSave): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Graceful degradation when storage is blocked or full
  }
}

export function resolveAutoQuality(pref: QualityTier | 'auto'): QualityTier {
  if (pref !== 'auto') return pref;
  if (typeof window === 'undefined') return 'high';
  const coarse = window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 768;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  if ((mem !== undefined && mem <= 2) || cores <= 2) return 'low';
  if (coarse || cores <= 4 || (mem !== undefined && mem <= 4)) return 'medium';
  return 'high';
}
