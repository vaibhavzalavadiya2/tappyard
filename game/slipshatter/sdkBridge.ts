import {
  BEST_SCORE_STORAGE_KEY,
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  STATS_STORAGE_KEY,
} from './config';
import type { GameSettings } from './types';

export interface PersistentStats {
  peakCombo: number;
  maxChain: number;
  totalSnaps: number;
}

export interface PlatformBridge {
  loadBest(): number;
  saveBest(score: number): number;
  loadStats(): PersistentStats;
  saveStats(stats: PersistentStats): void;
  loadSettings(): GameSettings;
  saveSettings(settings: GameSettings): void;
  signalLoadingFinished(): void;
  signalGameplayStart(): void;
  signalGameplayStop(): void;
}

interface ExternalWindow extends Window {
  PokiSDK?: {
    gameLoadingFinished?: () => void;
    gameplayStart?: () => void;
    gameplayStop?: () => void;
  };
  CrazyGames?: {
    SDK?: {
      game?: {
        sdkGameLoadingStop?: () => void;
        gameplayStart?: () => void;
        gameplayStop?: () => void;
      };
    };
  };
}

/**
 * Isolated platform & persistence adapter. Supports TAPPYARD local storage, external cloud hooks,
 * and zero-dependency Poki / CrazyGames / itch.io builds.
 */
export function createPlatformBridge(hooks?: {
  onBestScore?: (best: number) => void;
  onRunFinished?: () => void;
}): PlatformBridge {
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
      // Ignore storage quota/privacy-mode blocks gracefully
    }
  };

  return {
    loadBest() {
      const raw = safeGet(BEST_SCORE_STORAGE_KEY);
      const parsed = raw ? parseInt(raw, 10) : 0;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
    },

    saveBest(score: number) {
      const clean = Math.max(0, Math.floor(score));
      const prev = this.loadBest();
      const next = Math.max(prev, clean);
      if (next > prev) {
        safeSet(BEST_SCORE_STORAGE_KEY, String(next));
      }
      hooks?.onBestScore?.(next);
      return next;
    },

    loadStats(): PersistentStats {
      const raw = safeGet(STATS_STORAGE_KEY);
      if (!raw) return { peakCombo: 1, maxChain: 0, totalSnaps: 0 };
      try {
        const parsed = JSON.parse(raw) as Partial<PersistentStats>;
        return {
          peakCombo: Math.max(1, Number(parsed.peakCombo) || 1),
          maxChain: Math.max(0, Number(parsed.maxChain) || 0),
          totalSnaps: Math.max(0, Number(parsed.totalSnaps) || 0),
        };
      } catch {
        return { peakCombo: 1, maxChain: 0, totalSnaps: 0 };
      }
    },

    saveStats(stats: PersistentStats) {
      const prev = this.loadStats();
      safeSet(
        STATS_STORAGE_KEY,
        JSON.stringify({
          peakCombo: Math.max(prev.peakCombo, stats.peakCombo),
          maxChain: Math.max(prev.maxChain, stats.maxChain),
          totalSnaps: prev.totalSnaps + stats.totalSnaps,
        })
      );
      hooks?.onRunFinished?.();
    },

    loadSettings(): GameSettings {
      const raw = safeGet(SETTINGS_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      try {
        const parsed = JSON.parse(raw) as Partial<GameSettings>;
        const shake =
          parsed.shake === 'off' || parsed.shake === 'reduced' || parsed.shake === 'full'
            ? parsed.shake
            : DEFAULT_SETTINGS.shake;
        return {
          sound: typeof parsed.sound === 'boolean' ? parsed.sound : DEFAULT_SETTINGS.sound,
          shake,
          reducedMotion:
            typeof parsed.reducedMotion === 'boolean'
              ? parsed.reducedMotion
              : DEFAULT_SETTINGS.reducedMotion,
          joystickHint:
            typeof parsed.joystickHint === 'boolean'
              ? parsed.joystickHint
              : DEFAULT_SETTINGS.joystickHint,
        };
      } catch {
        return { ...DEFAULT_SETTINGS };
      }
    },

    saveSettings(settings: GameSettings) {
      safeSet(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    },

    signalLoadingFinished() {
      if (typeof window === 'undefined') return;
      const w = window as ExternalWindow;
      try {
        w.PokiSDK?.gameLoadingFinished?.();
        w.CrazyGames?.SDK?.game?.sdkGameLoadingStop?.();
      } catch {
        // Ignore absent SDKs cleanly
      }
    },

    signalGameplayStart() {
      if (typeof window === 'undefined') return;
      const w = window as ExternalWindow;
      try {
        w.PokiSDK?.gameplayStart?.();
        w.CrazyGames?.SDK?.game?.gameplayStart?.();
      } catch {
        // Ignore
      }
    },

    signalGameplayStop() {
      if (typeof window === 'undefined') return;
      const w = window as ExternalWindow;
      try {
        w.PokiSDK?.gameplayStop?.();
        w.CrazyGames?.SDK?.game?.gameplayStop?.();
      } catch {
        // Ignore
      }
    },
  };
}
