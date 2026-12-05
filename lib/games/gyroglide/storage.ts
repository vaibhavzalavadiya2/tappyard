import { DEFAULT_GYRO_SETTINGS, GYRO_STORAGE_KEY } from './config';
import type {
  DailyCompletionRecord,
  GyroLevelRecord,
  GyroStorageV1,
} from './types';

export function createDefaultGyroStorage(): GyroStorageV1 {
  return {
    version: 1,
    highestUnlockedLevel: 1,
    levels: {},
    daily: {
      streak: 0,
      lastCompletedDate: null,
      bestScore: 0,
      completedDates: {},
    },
    endless: {
      bestScore: 0,
      bestGates: 0,
      bestTime: 0,
    },
    tutorialSeen: false,
    settings: { ...DEFAULT_GYRO_SETTINGS },
  };
}

export function getLocalDateString(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeNextDailyStreak(
  lastCompletedDate: string | null,
  currentStreak: number,
  todayDate: string,
): number {
  if (lastCompletedDate === todayDate) {
    return Math.max(1, currentStreak);
  }
  if (!lastCompletedDate) return 1;

  const prev = new Date(`${lastCompletedDate}T00:00:00`);
  const today = new Date(`${todayDate}T00:00:00`);
  const diffDays = Math.round((today.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays === 1) {
    return Math.max(1, currentStreak) + 1;
  }
  return 1;
}

export function loadGyroStorage(): GyroStorageV1 {
  const fallback = createDefaultGyroStorage();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = localStorage.getItem(GYRO_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<GyroStorageV1>;
    if (!parsed || typeof parsed !== 'object') return fallback;
    return {
      version: 1,
      highestUnlockedLevel: Math.max(1, Number(parsed.highestUnlockedLevel) || 1),
      levels: parsed.levels && typeof parsed.levels === 'object' ? parsed.levels : {},
      daily: {
        streak: Number(parsed.daily?.streak) || 0,
        lastCompletedDate:
          typeof parsed.daily?.lastCompletedDate === 'string'
            ? parsed.daily.lastCompletedDate
            : null,
        bestScore: Number(parsed.daily?.bestScore) || 0,
        completedDates:
          parsed.daily?.completedDates && typeof parsed.daily.completedDates === 'object'
            ? parsed.daily.completedDates
            : {},
      },
      endless: {
        bestScore: Number(parsed.endless?.bestScore) || 0,
        bestGates: Number(parsed.endless?.bestGates) || 0,
        bestTime: Number(parsed.endless?.bestTime) || 0,
      },
      tutorialSeen: Boolean(parsed.tutorialSeen),
      settings: {
        soundEnabled: parsed.settings?.soundEnabled ?? DEFAULT_GYRO_SETTINGS.soundEnabled,
        hapticsEnabled: parsed.settings?.hapticsEnabled ?? DEFAULT_GYRO_SETTINGS.hapticsEnabled,
        sensitivity: Math.max(
          0.6,
          Math.min(1.6, Number(parsed.settings?.sensitivity) || DEFAULT_GYRO_SETTINGS.sensitivity),
        ),
        stabilizationAssist:
          parsed.settings?.stabilizationAssist ?? DEFAULT_GYRO_SETTINGS.stabilizationAssist,
        showSteerButtons:
          parsed.settings?.showSteerButtons ?? DEFAULT_GYRO_SETTINGS.showSteerButtons,
        reducedMotion:
          parsed.settings?.reducedMotion === 'on' ||
          parsed.settings?.reducedMotion === 'off' ||
          parsed.settings?.reducedMotion === 'system'
            ? parsed.settings.reducedMotion
            : DEFAULT_GYRO_SETTINGS.reducedMotion,
      },
    };
  } catch {
    return fallback;
  }
}

export function saveGyroStorage(data: GyroStorageV1): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(GYRO_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

/**
 * Record campaign level completion without ever downgrading stars, best score, or fastest time.
 */
export function recordCampaignClear(
  storage: GyroStorageV1,
  levelId: number,
  maxLevels: number,
  result: {
    stars: 0 | 1 | 2 | 3;
    elapsed: number;
    score: number;
    accuracyPct: number;
    perfectCount: number;
  },
): { next: GyroStorageV1; isNewBest: boolean; isNewTimeBest: boolean } {
  const existing: GyroLevelRecord = storage.levels[levelId] ?? {
    stars: 0,
    bestTime: null,
    bestScore: 0,
    bestAccuracy: 0,
    perfectCount: 0,
    cleared: false,
  };

  const isNewBest = result.score > existing.bestScore;
  const isNewTimeBest = existing.bestTime === null || result.elapsed < existing.bestTime;

  const updatedRecord: GyroLevelRecord = {
    stars: Math.max(existing.stars, result.stars) as 0 | 1 | 2 | 3,
    bestTime: isNewTimeBest ? Number(result.elapsed.toFixed(2)) : existing.bestTime,
    bestScore: Math.max(existing.bestScore, result.score),
    bestAccuracy: Math.max(existing.bestAccuracy, result.accuracyPct),
    perfectCount: Math.max(existing.perfectCount, result.perfectCount),
    cleared: true,
  };

  const nextUnlocked = Math.min(
    maxLevels,
    Math.max(storage.highestUnlockedLevel, levelId + 1),
  );

  const next: GyroStorageV1 = {
    ...storage,
    highestUnlockedLevel: nextUnlocked,
    levels: {
      ...storage.levels,
      [levelId]: updatedRecord,
    },
  };

  return { next, isNewBest, isNewTimeBest };
}

/**
 * Record Daily Challenge completion and maintain streak without overwriting higher same-day score.
 */
export function recordDailyCompletion(
  storage: GyroStorageV1,
  dateStr: string,
  entry: DailyCompletionRecord,
): { next: GyroStorageV1; isNewBest: boolean } {
  const prevEntry = storage.daily.completedDates[dateStr];
  const mergedEntry: DailyCompletionRecord = prevEntry
    ? {
        score: Math.max(prevEntry.score, entry.score),
        time: Math.min(prevEntry.time, entry.time),
        perfectPasses: Math.max(prevEntry.perfectPasses, entry.perfectPasses),
        stars: Math.max(prevEntry.stars, entry.stars) as 0 | 1 | 2 | 3,
        accuracyPct: Math.max(prevEntry.accuracyPct, entry.accuracyPct),
      }
    : entry;

  const isNewBest = entry.score > storage.daily.bestScore;
  const nextStreak = computeNextDailyStreak(
    storage.daily.lastCompletedDate,
    storage.daily.streak,
    dateStr,
  );

  const next: GyroStorageV1 = {
    ...storage,
    daily: {
      streak: nextStreak,
      lastCompletedDate: dateStr,
      bestScore: Math.max(storage.daily.bestScore, entry.score),
      completedDates: {
        ...storage.daily.completedDates,
        [dateStr]: mergedEntry,
      },
    },
  };

  return { next, isNewBest };
}

export function recordEndlessRun(
  storage: GyroStorageV1,
  result: { score: number; gatesPassed: number; elapsed: number },
): { next: GyroStorageV1; isNewBest: boolean } {
  const isNewBest = result.score > storage.endless.bestScore;
  const next: GyroStorageV1 = {
    ...storage,
    endless: {
      bestScore: Math.max(storage.endless.bestScore, result.score),
      bestGates: Math.max(storage.endless.bestGates, result.gatesPassed),
      bestTime: Math.max(storage.endless.bestTime, Number(result.elapsed.toFixed(2))),
    },
  };
  return { next, isNewBest };
}
