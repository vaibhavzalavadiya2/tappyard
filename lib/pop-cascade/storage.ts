import type { PopCascadeSaveV1 } from './types';

const STORAGE_KEY = 'popcascade.v1';

export const DEFAULT_SAVE: PopCascadeSaveV1 = {
  bestRound: 0,
  bestDrop: 0,
  runs: 0,
  wins: 0,
  sound: true,
};

export function loadPopCascadeSave(): PopCascadeSaveV1 {
  if (typeof window === 'undefined') return { ...DEFAULT_SAVE };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw) as Partial<PopCascadeSaveV1>;
    return {
      bestRound:
        typeof parsed.bestRound === 'number' && parsed.bestRound >= 0
          ? Math.floor(parsed.bestRound)
          : 0,
      bestDrop:
        typeof parsed.bestDrop === 'number' && parsed.bestDrop >= 0
          ? Math.floor(parsed.bestDrop)
          : 0,
      runs: typeof parsed.runs === 'number' && parsed.runs >= 0 ? Math.floor(parsed.runs) : 0,
      wins: typeof parsed.wins === 'number' && parsed.wins >= 0 ? Math.floor(parsed.wins) : 0,
      sound: typeof parsed.sound === 'boolean' ? parsed.sound : true,
    };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function savePopCascadeSave(next: PopCascadeSaveV1): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        bestRound: Math.max(0, Math.floor(next.bestRound)),
        bestDrop: Math.max(0, Math.floor(next.bestDrop)),
        runs: Math.max(0, Math.floor(next.runs)),
        wins: Math.max(0, Math.floor(next.wins)),
        sound: Boolean(next.sound),
      }),
    );
  } catch {
    // Gracefully ignore unavailable/quota-exceeded storage
  }
}
