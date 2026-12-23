'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { GAMES_CATALOGUE } from '@/data/games';
import { getGameUiMeta } from '@/data/gameMeta';
import { getGameDailyStatus } from '@/lib/dailyStatus';
import { DATA_CHANGED_EVENT, PROFILE_SYNCED_EVENT } from '@/lib/syncEvents';
import { trackGameClick } from '@/lib/analytics';
import GameThumbnail from './GameThumbnail';
import { ArrowRight, CalendarCheck2, Clock } from 'lucide-react';

function getLocalMidnightRemaining(): string {
  const now = new Date();
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    0
  );
  const diffMs = Math.max(0, nextMidnight.getTime() - now.getTime());
  const totalMins = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  return `${hours}h ${String(mins).padStart(2, '0')}m`;
}

function getLocalDaySeedIndex(modulo: number): number {
  const now = new Date();
  const epochDays = Math.floor(
    new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 86400000
  );
  return modulo > 0 ? epochDays % modulo : 0;
}

const DAILY_SSR_SNAPSHOT = '0|false|0|0|';

function subscribeDailyStore(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => cb();
  window.addEventListener(PROFILE_SYNCED_EVENT, handler);
  window.addEventListener(DATA_CHANGED_EVENT, handler);
  window.addEventListener('storage', handler);
  window.addEventListener('focus', handler);
  return () => {
    window.removeEventListener(PROFILE_SYNCED_EVENT, handler);
    window.removeEventListener(DATA_CHANGED_EVENT, handler);
    window.removeEventListener('storage', handler);
    window.removeEventListener('focus', handler);
  };
}

export default function DailyChallengeCard() {
  const dailyGames = useMemo(
    () => GAMES_CATALOGUE.filter((g) => Boolean(getGameUiMeta(g.id)?.hasDailyMode)),
    []
  );

  const [minuteTick, setMinuteTick] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setMinuteTick((n) => n + 1);
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  const snapshot = useSyncExternalStore(
    subscribeDailyStore,
    () => {
      if (typeof window === 'undefined' || dailyGames.length === 0) return DAILY_SSR_SNAPSHOT;
      const idx = getLocalDaySeedIndex(dailyGames.length);
      const g = dailyGames[idx] || dailyGames[0];
      const st = g ? getGameDailyStatus(g.id) : { playedToday: false, dailyBest: 0, streak: 0 };
      const reset = getLocalMidnightRemaining();
      return `${idx}|${st.playedToday}|${st.dailyBest}|${st.streak}|${reset}`;
    },
    () => {
      const vfIdx = dailyGames.findIndex((g) => g.id === 'void-feast');
      const fallbackIdx = vfIdx >= 0 ? vfIdx : 0;
      return `${fallbackIdx}|false|0|0|`;
    }
  );

  // Use minuteTick so snapshot re-reads when minute timer fires cleanly
  void minuteTick;

  if (dailyGames.length === 0) return null;

  const [idxStr, playedStr, bestStr, , resetIn] = snapshot.split('|');
  const selectedIndex = Number(idxStr) || 0;
  const dailyGame = dailyGames[selectedIndex] || dailyGames[0];
  const playedToday = playedStr === 'true';
  const dailyBest = Number(bestStr) || 0;

  if (!dailyGame) return null;

  return (
    <Link
      href={dailyGame.route}
      onClick={() => trackGameClick(dailyGame.id, 'daily_challenge', 'homepage_daily')}
      className="group/daily flex h-full flex-col rounded-xl bg-[#141B2B] border border-[#A855F7]/50 hover:border-[#EC4899]/75 overflow-hidden transition-[transform,border-color,box-shadow] duration-200 lg:hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(168,85,247,0.16)] active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7]"
    >
      {/* Matching 16:10 Full-Bleed Artwork Window (same visual rhythm as Featured GameCards) */}
      <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-[#0B0F19]">
        <GameThumbnail id={dailyGame.thumbnail} title={dailyGame.title} />

        {/* Subtle Dark Edge Vignette for Crisp Badge Contrast */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#141B2B] via-transparent to-[#0B0F19]/45"
        />

        {/* Top-left Daily Challenge Badge */}
        <span className="typo-button absolute top-2 left-2 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#0B0F19]/90 text-[#F59E0B] border border-[#F59E0B]/50 backdrop-blur-xs shadow-sm">
          <CalendarCheck2 className="w-3 h-3 shrink-0" />
          <span>Daily</span>
          <span className="hidden md:inline lg:hidden xl:inline">Challenge</span>
        </span>

        {/* Top-right Factual Midnight Reset Timer */}
        {resetIn && (
          <span
            className="hidden sm:inline-flex absolute top-2 right-2 z-10 items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#0B0F19]/90 text-[#F1F5F9] border border-white/15 backdrop-blur-xs tabular-nums"
            title="Resets daily at local midnight"
          >
            <Clock className="w-2.5 h-2.5 text-[#F59E0B]" />
            <span>{resetIn}</span>
          </span>
        )}
      </div>

      {/* Balanced Card Footer Matching GameCard Proportion + Crisp Play CTA */}
      <div className="flex flex-1 items-center justify-between gap-2 p-2.5 sm:px-3 sm:py-2.5 bg-gradient-to-r from-[#141B2B] to-[#1B1730]">
        <div className="min-w-0 flex-1">
          <h3 className="typo-game-title text-[14px] sm:text-[15px] font-bold text-[#F1F5F9] group-hover/daily:text-pink-300 transition-colors truncate leading-snug">
            {dailyGame.title}
          </h3>
          <p className="typo-label text-[11px] font-medium text-[#A1AEC2] mt-0.5 truncate">
            {playedToday && dailyBest > 0
              ? `Today Best: ${dailyBest.toLocaleString()}`
              : playedToday
                ? 'Completed today'
                : 'Beat your best today'}
          </p>
        </div>

        <span className="typo-button shrink-0 inline-flex items-center gap-1 h-7 sm:h-8 px-2.5 sm:px-3 rounded-full bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white text-[11px] font-bold shadow-md shadow-purple-500/25 group-hover/daily:brightness-110 transition-all">
          <span>{playedToday ? 'Replay' : 'Play'}</span>
          <ArrowRight className="w-3 h-3" />
        </span>
      </div>
    </Link>
  );
}
