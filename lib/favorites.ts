'use client';

import { notifyLocalDataChanged, notifyProfileSynced } from '@/lib/syncEvents';

const FAVORITES_KEY = 'tappyard_favorite_games';

export function getFavoriteGameIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

export function isFavoriteGame(gameId: string): boolean {
  return getFavoriteGameIds().includes(gameId);
}

export function toggleFavoriteGameId(gameId: string): { ids: string[]; added: boolean } {
  if (typeof window === 'undefined') return { ids: [], added: false };
  try {
    const current = getFavoriteGameIds();
    const exists = current.includes(gameId);
    const next = exists
      ? current.filter((id) => id !== gameId)
      : [gameId, ...current];
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
    notifyLocalDataChanged('profile');
    notifyProfileSynced();
    return { ids: next, added: !exists };
  } catch {
    return { ids: [], added: false };
  }
}
