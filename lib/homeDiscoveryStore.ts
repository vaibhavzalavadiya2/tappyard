'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { GAMES_CATALOGUE } from '@/data/games';
import { getGameDailyStatus } from '@/lib/dailyStatus';
import { getFavoriteGameIds, toggleFavoriteGameId } from '@/lib/favorites';
import { getGameBestScore, getRecentGameIds, type GameStatId } from '@/lib/highScores';
import { isUttarayanSpecialActive } from '@/lib/patangSeasonal';
import { DATA_CHANGED_EVENT, PROFILE_SYNCED_EVENT } from '@/lib/syncEvents';

export interface HomeDiscoverySnapshot {
  favoriteIds: string[];
  favoriteSet: ReadonlySet<string>;
  recentIds: string[];
  bestScores: Record<string, number>;
  dailyPlayed: Record<string, boolean>;
  patangSeasonalActive: boolean;
}

const EMPTY_SET: ReadonlySet<string> = new Set();

export const EMPTY_DISCOVERY_SNAPSHOT: HomeDiscoverySnapshot = {
  favoriteIds: [],
  favoriteSet: EMPTY_SET,
  recentIds: [],
  bestScores: {},
  dailyPlayed: {},
  patangSeasonalActive: false,
};

let cachedSnapshot: HomeDiscoverySnapshot | null = null;
const storeListeners = new Set<() => void>();
let windowBound = false;

function buildSnapshot(): HomeDiscoverySnapshot {
  if (typeof window === 'undefined') return EMPTY_DISCOVERY_SNAPSHOT;

  const favoriteIds = getFavoriteGameIds();
  const recentIds = getRecentGameIds();
  const bestScores: Record<string, number> = {};
  const dailyPlayed: Record<string, boolean> = {};

  for (const game of GAMES_CATALOGUE) {
    bestScores[game.id] = getGameBestScore(game.id as GameStatId);
    const st = getGameDailyStatus(game.id);
    if (st.playedToday) {
      dailyPlayed[game.id] = true;
    }
  }

  return {
    favoriteIds,
    favoriteSet: new Set(favoriteIds),
    recentIds,
    bestScores,
    dailyPlayed,
    patangSeasonalActive: isUttarayanSpecialActive(),
  };
}

function getClientSnapshot(): HomeDiscoverySnapshot {
  if (typeof window === 'undefined') return EMPTY_DISCOVERY_SNAPSHOT;
  if (!cachedSnapshot) {
    cachedSnapshot = buildSnapshot();
  }
  return cachedSnapshot;
}

function getServerSnapshot(): HomeDiscoverySnapshot {
  return EMPTY_DISCOVERY_SNAPSHOT;
}

export function invalidateHomeDiscoverySnapshot(): void {
  if (typeof window === 'undefined') return;
  cachedSnapshot = buildSnapshot();
  storeListeners.forEach((cb) => {
    try {
      cb();
    } catch {
      // ignore subscriber errors
    }
  });
}

function ensureWindowListeners(): void {
  if (typeof window === 'undefined' || windowBound) return;
  windowBound = true;
  const refresh = () => invalidateHomeDiscoverySnapshot();
  window.addEventListener(PROFILE_SYNCED_EVENT, refresh);
  window.addEventListener(DATA_CHANGED_EVENT, refresh);
  window.addEventListener('storage', refresh);
  window.addEventListener('focus', refresh);
}

function subscribe(listener: () => void): () => void {
  ensureWindowListeners();
  storeListeners.add(listener);
  return () => {
    storeListeners.delete(listener);
  };
}

export function useHomeDiscovery(): HomeDiscoverySnapshot {
  return useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
}

export function useGameCardDiscovery(gameId: string) {
  const snap = useHomeDiscovery();
  const toggleFavorite = useCallback(() => {
    const res = toggleFavoriteGameId(gameId);
    invalidateHomeDiscoverySnapshot();
    return res.added;
  }, [gameId]);

  return {
    bestScore: snap.bestScores[gameId] ?? 0,
    playedToday: Boolean(snap.dailyPlayed[gameId]),
    favorited: snap.favoriteSet.has(gameId),
    showSeasonalBanner: gameId === 'patang' && snap.patangSeasonalActive,
    toggleFavorite,
  };
}
