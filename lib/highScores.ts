// Centralized per-game best scores, play counts, and recently played history.
// Keeps existing localStorage keys backward-compatible while triggering cloud sync.

import { loadProgress, saveProgress } from '@/lib/games/jelly-bounce/progress';
import { notifyLocalDataChanged } from '@/lib/syncEvents';

export type GameStatId =
  | 'jelly-bounce'
  | 'belt-sort'
  | 'neon-ricochet'
  | 'void-feast'
  | 'bendroom'
  | 'jam-out'
  | 'tension'
  | 'patang'
  | 'gyroglide'
  | 'project-mender'
  | 'slip-shatter'
  | 'clutch-master'
  | 'pop-cascade'
  | 'wheelie-bloom'
  | '2048-puzzle'
  | 'cupcake-2048'
  | 'color-zen'
  | 'quick-tap';

export interface GameStatMeta {
  id: GameStatId;
  title: string;
  unit: 'm' | 'pts' | 'stars';
  storageKey?: string;
}

export const GAME_STAT_DEFINITIONS: GameStatMeta[] = [
  { id: 'jelly-bounce', title: 'Jump Jelly Jump!', unit: 'm' },
  { id: 'belt-sort', title: 'Conveyor Sort Rush', unit: 'pts', storageKey: 'tappyard-beltsort-best' },
  { id: 'neon-ricochet', title: 'Neon Ricochet', unit: 'pts', storageKey: 'tappyard-ricochet-best' },
  { id: 'void-feast', title: 'Void Feast', unit: 'pts', storageKey: 'tappyard-voidfeast-best' },
  { id: 'bendroom', title: 'BENDROOM', unit: 'stars', storageKey: 'tappyard-bendroom-best' },
  { id: 'jam-out', title: 'Jam Out', unit: 'pts' },
  { id: 'tension', title: 'TENSION', unit: 'pts', storageKey: 'tappyard-tension-best' },
  { id: 'patang', title: 'Patang', unit: 'stars' },
  { id: 'gyroglide', title: 'GYROGLIDE', unit: 'stars' },
  { id: 'project-mender', title: 'Project Mender', unit: 'stars' },
  { id: 'slip-shatter', title: 'Slip Shatter', unit: 'pts', storageKey: 'tappyard-slipshatter-best' },
  { id: 'clutch-master', title: 'Clutch Master', unit: 'pts', storageKey: 'tappyard-clutchmaster-best' },
  { id: 'pop-cascade', title: 'Pop Cascade', unit: 'pts' },
  { id: 'wheelie-bloom', title: 'Wheelie Bloom', unit: 'pts' },
  { id: '2048-puzzle', title: '2048 Neon Fusion', unit: 'pts', storageKey: 'tappyard-2048-best' },
  { id: 'cupcake-2048', title: 'Cupcake 2048', unit: 'pts', storageKey: 'tappyard-cupcake-2048-best' },
  { id: 'color-zen', title: 'Block Grid Zen', unit: 'pts', storageKey: 'tappyard-blockzen-best' },
  { id: 'quick-tap', title: 'Cyber Dash', unit: 'pts', storageKey: 'tappyard-cyberdash-best' },
];

export interface LocalGameStat {
  gameId: GameStatId;
  bestScore: number;
  totalGames: number;
  bestStreak: number;
  extraData: Record<string, unknown>;
}

const RECENT_GAMES_KEY = 'tappyard_recent_games';
const RECENT_TIMESTAMPS_KEY = 'tappyard_recent_timestamps';
const LEGACY_RECENT_KEY = 'playhub_recent_games';

export function getGameBestScore(gameId: GameStatId): number {
  if (typeof window === 'undefined') return 0;

  if (gameId === 'jelly-bounce') {
    return loadProgress().bestDistance || 0;
  }

  if (gameId === 'jam-out') {
    try {
      const raw = localStorage.getItem('jo.v1');
      if (!raw) return 0;
      const parsed = JSON.parse(raw) as { bestQuick?: number };
      return typeof parsed.bestQuick === 'number' && Number.isFinite(parsed.bestQuick)
        ? Math.max(0, Math.floor(parsed.bestQuick))
        : 0;
    } catch {
      return 0;
    }
  }

  if (gameId === 'pop-cascade') {
    try {
      const raw = localStorage.getItem('popcascade.v1');
      if (!raw) return 0;
      const parsed = JSON.parse(raw) as { bestDrop?: number };
      return typeof parsed.bestDrop === 'number' && Number.isFinite(parsed.bestDrop)
        ? Math.max(0, Math.floor(parsed.bestDrop))
        : 0;
    } catch {
      return 0;
    }
  }

  if (gameId === 'patang') {
    try {
      const raw = localStorage.getItem('pt.v1');
      if (!raw) return 0;
      const parsed = JSON.parse(raw) as { best?: Record<string, number> };
      if (!parsed.best || typeof parsed.best !== 'object') return 0;
      let sum = 0;
      for (const v of Object.values(parsed.best)) {
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) sum += Math.floor(v);
      }
      return sum;
    } catch {
      return 0;
    }
  }

  if (gameId === 'gyroglide') {
    try {
      const raw = localStorage.getItem('gg.v1');
      if (!raw) return 0;
      const parsed = JSON.parse(raw) as { levels?: Record<string, { stars?: number }> };
      if (!parsed.levels || typeof parsed.levels !== 'object') return 0;
      let sum = 0;
      for (const rec of Object.values(parsed.levels)) {
        if (rec && typeof rec.stars === 'number' && Number.isFinite(rec.stars) && rec.stars > 0) {
          sum += Math.floor(rec.stars);
        }
      }
      return sum;
    } catch {
      return 0;
    }
  }

  if (gameId === 'project-mender') {
    try {
      let stars = 0;
      const ch1Raw = localStorage.getItem('tappyard:mender:checkpoint:v1');
      if (ch1Raw) {
        const ch1 = JSON.parse(ch1Raw) as { milestone?: string };
        if (ch1?.milestone === 'restored') stars += 3;
        else if (ch1?.milestone === 'rescued') stars += 2;
        else if (ch1?.milestone === 'tied') stars += 1;
      }
      const cmpRaw = localStorage.getItem('tappyard:mender:campaign:v1');
      if (cmpRaw) {
        const cmp = JSON.parse(cmpRaw) as { ch2Milestone?: string };
        if (cmp?.ch2Milestone === 'revived') stars += 3;
        else if (cmp?.ch2Milestone === 'carrying') stars += 2;
        else if (cmp?.ch2Milestone === 'bridged') stars += 1;
      }
      return stars;
    } catch {
      return 0;
    }
  }

  const meta = GAME_STAT_DEFINITIONS.find((g) => g.id === gameId);
  if (!meta?.storageKey) return 0;

  try {
    const raw = localStorage.getItem(meta.storageKey);
    return raw ? parseInt(raw, 10) || 0 : 0;
  } catch {
    return 0;
  }
}

export function setGameBestScore(
  gameId: GameStatId,
  score: number,
  options?: { silentSync?: boolean }
): number {
  if (typeof window === 'undefined') return score;
  const cleanScore = Math.max(0, Math.floor(score));

  if (gameId === 'jelly-bounce') {
    const p = loadProgress();
    if (cleanScore > p.bestDistance) {
      p.bestDistance = cleanScore;
      p.bestScore = cleanScore;
      saveProgress(p, { silentSync: options?.silentSync });
    }
    return p.bestDistance;
  }

  if (gameId === 'jam-out') {
    try {
      const current = getGameBestScore('jam-out');
      const next = Math.max(current, cleanScore);
      const raw = localStorage.getItem('jo.v1');
      const existing = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      if (next > current || options?.silentSync) {
        localStorage.setItem('jo.v1', JSON.stringify({ ...existing, bestQuick: next }));
        if (!options?.silentSync && next > current) {
          notifyLocalDataChanged('score');
        }
      }
      return next;
    } catch {
      return cleanScore;
    }
  }

  if (gameId === 'pop-cascade') {
    try {
      const current = getGameBestScore('pop-cascade');
      const next = Math.max(current, cleanScore);
      const raw = localStorage.getItem('popcascade.v1');
      const existing = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      if (next > current || options?.silentSync) {
        localStorage.setItem('popcascade.v1', JSON.stringify({ ...existing, bestDrop: next }));
        if (!options?.silentSync && next > current) {
          notifyLocalDataChanged('score');
        }
      }
      return next;
    } catch {
      return cleanScore;
    }
  }

  if (gameId === 'patang') {
    const current = getGameBestScore('patang');
    if (!options?.silentSync && cleanScore > current) {
      notifyLocalDataChanged('score');
    }
    return Math.max(current, cleanScore);
  }

  if (gameId === 'gyroglide' || gameId === 'project-mender') {
    const current = getGameBestScore(gameId);
    if (!options?.silentSync && cleanScore > current) {
      notifyLocalDataChanged('score');
    }
    return Math.max(current, cleanScore);
  }

  const meta = GAME_STAT_DEFINITIONS.find((g) => g.id === gameId);
  if (!meta?.storageKey) return cleanScore;

  try {
    const current = getGameBestScore(gameId);
    const next = Math.max(current, cleanScore);
    if (next > current || options?.silentSync) {
      localStorage.setItem(meta.storageKey, String(next));
      if (!options?.silentSync && next > current) {
        notifyLocalDataChanged('score');
      }
    }
    return next;
  } catch {
    return cleanScore;
  }
}

export function getGamePlayCount(gameId: GameStatId): number {
  if (typeof window === 'undefined') return 0;
  if (gameId === 'jelly-bounce') {
    return loadProgress().totalGames || 0;
  }
  try {
    const raw = localStorage.getItem(`tappyard_plays_${gameId}`);
    return raw ? parseInt(raw, 10) || 0 : 0;
  } catch {
    return 0;
  }
}

export function incrementGamePlayCount(gameId: GameStatId): void {
  if (typeof window === 'undefined' || gameId === 'jelly-bounce') return;
  try {
    const current = getGamePlayCount(gameId);
    localStorage.setItem(`tappyard_plays_${gameId}`, String(current + 1));
    notifyLocalDataChanged('score');
  } catch {
    // ignore
  }
}

export function setGamePlayCountFromCloud(gameId: GameStatId, totalGames: number): void {
  if (typeof window === 'undefined') return;
  const clean = Math.max(0, Math.floor(totalGames));
  if (gameId === 'jelly-bounce') {
    const p = loadProgress();
    if (clean > p.totalGames) {
      p.totalGames = clean;
      saveProgress(p, { silentSync: true });
    }
    return;
  }
  try {
    const current = getGamePlayCount(gameId);
    if (clean > current) {
      localStorage.setItem(`tappyard_plays_${gameId}`, String(clean));
    }
  } catch {
    // ignore
  }
}

export function getAllLocalGameStats(): LocalGameStat[] {
  const jelly = loadProgress();
  return GAME_STAT_DEFINITIONS.map((def) => {
    if (def.id === 'jelly-bounce') {
      return {
        gameId: 'jelly-bounce',
        bestScore: jelly.bestDistance || 0,
        totalGames: jelly.totalGames || 0,
        bestStreak: jelly.bestStreak || 0,
        extraData: { totalBoosts: jelly.totalBoosts || 0 },
      };
    }

    return {
      gameId: def.id,
      bestScore: getGameBestScore(def.id),
      totalGames: getGamePlayCount(def.id),
      bestStreak: 0,
      extraData: {},
    };
  });
}

export function getRecentGameIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const stored =
      localStorage.getItem(RECENT_GAMES_KEY) ||
      localStorage.getItem(LEGACY_RECENT_KEY);
    const parsed = stored ? JSON.parse(stored) : [];
    const ids: string[] = Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string')
      : [];

    if (
      !ids.includes('jelly-bounce') &&
      (localStorage.getItem('jelly-bounce-progress') ||
        localStorage.getItem('jelly-jump-progress'))
    ) {
      const jelly = loadProgress();
      if (jelly.totalGames > 0 || jelly.bestDistance > 0 || jelly.totalBoosts > 0) {
        ids.unshift('jelly-bounce');
      }
    }
    return ids.slice(0, 12);
  } catch {
    return [];
  }
}

export function addRecentGameId(gameId: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const current = getRecentGameIds();
    const updated = [gameId, ...current.filter((id) => id !== gameId)].slice(0, 12);
    localStorage.setItem(RECENT_GAMES_KEY, JSON.stringify(updated));

    const tsRaw = localStorage.getItem(RECENT_TIMESTAMPS_KEY);
    const tsMap: Record<string, number> = tsRaw ? JSON.parse(tsRaw) : {};
    tsMap[gameId] = Date.now();
    localStorage.setItem(RECENT_TIMESTAMPS_KEY, JSON.stringify(tsMap));

    notifyLocalDataChanged('recent');
    return updated;
  } catch {
    return [];
  }
}

export function getRecentGameTimestamps(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(RECENT_TIMESTAMPS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function formatLastPlayedLabel(timestampMs?: number): string | null {
  if (!timestampMs || !Number.isFinite(timestampMs) || timestampMs <= 0) return null;
  const diffSec = Math.max(0, Math.floor((Date.now() - timestampMs) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return `${diffDay}d ago`;
  return new Date(timestampMs).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function setRecentGameIdsFromCloud(ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    const clean = ids.filter((id) => typeof id === 'string').slice(0, 12);
    localStorage.setItem(RECENT_GAMES_KEY, JSON.stringify(clean));
  } catch {
    // ignore
  }
}
