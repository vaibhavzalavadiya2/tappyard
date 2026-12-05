'use client';

// Factual Daily Challenge local state reader for Daily Run games.
// Always read inside useEffect after hydration (SSR-safe for Next.js Cache Components).

export interface DailyChallengeStatus {
  hasDaily: boolean;
  playedToday: boolean;
  dailyBest: number;
  streak: number;
}

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getGameDailyStatus(gameId: string): DailyChallengeStatus {
  if (typeof window === 'undefined') {
    return { hasDaily: false, playedToday: false, dailyBest: 0, streak: 0 };
  }

  const today = getTodayDateString();

  try {
    if (gameId === 'void-feast') {
      const best =
        parseInt(localStorage.getItem(`tappyard-voidfeast-daily-best-${today}`) || '0', 10) || 0;
      const played =
        localStorage.getItem(`tappyard-voidfeast-daily-played-${today}`) === '1' || best > 0;
      const streak =
        parseInt(localStorage.getItem('tappyard-voidfeast-daily-streak') || '0', 10) || 0;
      return { hasDaily: true, playedToday: played, dailyBest: best, streak };
    }

    if (gameId === 'belt-sort') {
      const best =
        parseInt(localStorage.getItem(`tappyard-beltsort-daily-best-${today}`) || '0', 10) || 0;
      const played =
        localStorage.getItem(`tappyard-beltsort-daily-played-${today}`) === '1' || best > 0;
      const streak =
        parseInt(localStorage.getItem('tappyard-beltsort-daily-streak') || '0', 10) || 0;
      return { hasDaily: true, playedToday: played, dailyBest: best, streak };
    }

    if (gameId === 'neon-ricochet') {
      const best =
        parseInt(localStorage.getItem(`tappyard-ricochet-daily:${today}`) || '0', 10) || 0;
      const streak =
        parseInt(localStorage.getItem('tappyard-ricochet-daily-streak') || '0', 10) || 0;
      return { hasDaily: true, playedToday: best > 0, dailyBest: best, streak };
    }

    if (gameId === 'bendroom') {
      const raw = localStorage.getItem('tappyard-bendroom-progress-v1');
      if (!raw) {
        return { hasDaily: true, playedToday: false, dailyBest: 0, streak: 0 };
      }
      const parsed = JSON.parse(raw) as {
        dailyCompletedDates?: Record<string, { moves?: number; stars?: number }>;
        dailyStreak?: number;
      };
      const todayRec = parsed?.dailyCompletedDates?.[today];
      return {
        hasDaily: true,
        playedToday: Boolean(todayRec),
        dailyBest: todayRec?.stars ?? 0,
        streak: parsed?.dailyStreak ?? 0,
      };
    }

    if (gameId === 'jam-out') {
      const raw = localStorage.getItem('jo.v1');
      if (!raw) {
        return { hasDaily: true, playedToday: false, dailyBest: 0, streak: 0 };
      }
      const parsed = JSON.parse(raw) as {
        dailyDate?: string | null;
        dailyBest?: number | null;
        dailyClearedToday?: boolean;
        streak?: number;
      };
      const playedToday = parsed?.dailyDate === today && Boolean(parsed?.dailyClearedToday);
      return {
        hasDaily: true,
        playedToday,
        dailyBest: playedToday && typeof parsed?.dailyBest === 'number' ? Math.round(parsed.dailyBest) : 0,
        streak: parsed?.streak ?? 0,
      };
    }

    if (gameId === 'gyroglide') {
      const raw = localStorage.getItem('gg.v1');
      if (!raw) {
        return { hasDaily: true, playedToday: false, dailyBest: 0, streak: 0 };
      }
      const parsed = JSON.parse(raw) as {
        daily?: {
          streak?: number;
          completedDates?: Record<string, { score?: number }>;
        };
      };
      const todayRec = parsed?.daily?.completedDates?.[today];
      return {
        hasDaily: true,
        playedToday: Boolean(todayRec),
        dailyBest: typeof todayRec?.score === 'number' ? Math.round(todayRec.score) : 0,
        streak: parsed?.daily?.streak ?? 0,
      };
    }
  } catch {
    return { hasDaily: false, playedToday: false, dailyBest: 0, streak: 0 };
  }

  return { hasDaily: false, playedToday: false, dailyBest: 0, streak: 0 };
}
