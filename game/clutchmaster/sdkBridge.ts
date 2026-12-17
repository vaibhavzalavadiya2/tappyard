import {
  BEST_SCORE_STORAGE_KEY,
  DEFAULT_PROGRESS,
  DEFAULT_SETTINGS,
  PROGRESS_STORAGE_KEY,
  SETTINGS_STORAGE_KEY,
} from './config';
import type { GameSettings, PersistentProgress } from './types';

export interface PlatformAdapter {
  init(): void;
  gameplayStart(): void;
  gameplayStop(): void;
  requestCommercialBreak(): Promise<void>;
  requestRewardedBreak(): Promise<boolean>;
  loadBest(): number;
  saveBest(score: number): number;
  loadProgress(): PersistentProgress;
  saveProgress(progress: PersistentProgress): void;
  loadSettings(): GameSettings;
  saveSettings(settings: GameSettings): void;
}

interface ExternalWindow extends Window {
  PokiSDK?: {
    init?: () => Promise<void>;
    gameLoadingFinished?: () => void;
    gameplayStart?: () => void;
    gameplayStop?: () => void;
    commercialBreak?: () => Promise<void>;
    rewardedBreak?: () => Promise<boolean>;
  };
  CrazyGames?: {
    SDK?: {
      init?: () => Promise<void>;
      game?: {
        sdkGameLoadingStop?: () => void;
        gameplayStart?: () => void;
        gameplayStop?: () => void;
      };
      ad?: {
        requestAd?: (kind: 'midgame' | 'rewarded') => Promise<void>;
      };
    };
  };
}

/**
 * Decoupled platform integration layer supporting TAPPYARD LocalStorage + future standalone
 * HTML5 exports (itch.io, CrazyGames, Poki) without importing Next.js modules inside core game logic.
 */
export function createPlatformAdapter(hooks?: {
  onBestScore?: (best: number) => void;
  onRunFinished?: () => void;
}): PlatformAdapter {
  const safeGet = (key: string): string | null => {
    try {
      return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  };

  const safeSet = (key: string, val: string): void => {
    try {
      if (typeof window !== 'undefined') window.localStorage.setItem(key, val);
    } catch {
      // Degrade gracefully when cookies/storage are disabled
    }
  };

  const getWin = (): ExternalWindow | null =>
    typeof window !== 'undefined' ? (window as unknown as ExternalWindow) : null;

  return {
    init() {
      const w = getWin();
      try {
        w?.PokiSDK?.gameLoadingFinished?.();
        w?.CrazyGames?.SDK?.game?.sdkGameLoadingStop?.();
      } catch {
        // ignore external SDK gaps
      }
    },

    gameplayStart() {
      const w = getWin();
      try {
        w?.PokiSDK?.gameplayStart?.();
        w?.CrazyGames?.SDK?.game?.gameplayStart?.();
      } catch {
        // ignore
      }
    },

    gameplayStop() {
      const w = getWin();
      try {
        w?.PokiSDK?.gameplayStop?.();
        w?.CrazyGames?.SDK?.game?.gameplayStop?.();
      } catch {
        // ignore
      }
    },

    async requestCommercialBreak() {
      const w = getWin();
      try {
        if (w?.PokiSDK?.commercialBreak) await w.PokiSDK.commercialBreak();
      } catch {
        // never interrupt player flow on ad error
      }
    },

    async requestRewardedBreak() {
      const w = getWin();
      try {
        if (w?.PokiSDK?.rewardedBreak) return await w.PokiSDK.rewardedBreak();
      } catch {
        // ignore
      }
      return false;
    },

    loadBest() {
      const raw = safeGet(BEST_SCORE_STORAGE_KEY);
      const n = raw ? parseInt(raw, 10) : 0;
      return Number.isFinite(n) && n > 0 ? n : 0;
    },

    saveBest(score: number) {
      const clean = Math.max(0, Math.floor(score));
      const next = Math.max(this.loadBest(), clean);
      safeSet(BEST_SCORE_STORAGE_KEY, String(next));
      hooks?.onBestScore?.(next);
      hooks?.onRunFinished?.();
      return next;
    },

    loadProgress(): PersistentProgress {
      const raw = safeGet(PROGRESS_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_PROGRESS };
      try {
        const parsed = JSON.parse(raw) as Partial<PersistentProgress>;
        return {
          completedChallengeIds: Array.isArray(parsed.completedChallengeIds)
            ? parsed.completedChallengeIds
            : [],
          bestScoresByChallenge:
            parsed.bestScoresByChallenge && typeof parsed.bestScoresByChallenge === 'object'
              ? parsed.bestScoresByChallenge
              : {},
          bestRollbackByChallenge:
            parsed.bestRollbackByChallenge && typeof parsed.bestRollbackByChallenge === 'object'
              ? parsed.bestRollbackByChallenge
              : {},
          highestAcademyLesson: Math.max(1, Number(parsed.highestAcademyLesson) || 1),
          totalCompletedRuns: Math.max(0, Number(parsed.totalCompletedRuns) || 0),
          tutorialSkippedOrDone: Boolean(parsed.tutorialSkippedOrDone),
          selectedVehicleId:
            typeof parsed.selectedVehicleId === 'string' && parsed.selectedVehicleId
              ? parsed.selectedVehicleId
              : 'corsa-hatch',
          rank: parsed.rank || 'Learner',
        };
      } catch {
        return { ...DEFAULT_PROGRESS };
      }
    },

    saveProgress(progress: PersistentProgress) {
      safeSet(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
    },

    loadSettings(): GameSettings {
      const raw = safeGet(SETTINGS_STORAGE_KEY);
      if (!raw) {
        let graphicsQuality = DEFAULT_SETTINGS.graphicsQuality;
        if (typeof window !== 'undefined') {
          const coarse = window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth < 900;
          const cores = navigator.hardwareConcurrency || 4;
          const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
          if ((mem !== undefined && mem <= 2) || cores <= 2) {
            graphicsQuality = 'low';
          } else if (coarse || cores <= 4 || (mem !== undefined && mem <= 4)) {
            graphicsQuality = 'medium';
          }
        }
        return { ...DEFAULT_SETTINGS, graphicsQuality, audio: { ...DEFAULT_SETTINGS.audio } };
      }
      try {
        const parsed = JSON.parse(raw) as Partial<GameSettings>;
        return {
          ...DEFAULT_SETTINGS,
          ...parsed,
          audio: {
            ...DEFAULT_SETTINGS.audio,
            ...(parsed.audio || {}),
          },
        };
      } catch {
        return { ...DEFAULT_SETTINGS, audio: { ...DEFAULT_SETTINGS.audio } };
      }
    },

    saveSettings(settings: GameSettings) {
      safeSet(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    },
  };
}
