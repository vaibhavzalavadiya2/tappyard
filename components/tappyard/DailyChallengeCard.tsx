'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { GAMES_CATALOGUE } from '@/data/games';
import { getGameUiMeta } from '@/data/gameMeta';
import { getGameDailyStatus } from '@/lib/dailyStatus';
import { PROFILE_SYNCED_EVENT } from '@/lib/syncEvents';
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

export default function DailyChallengeCard() {
  const dailyGames = useMemo(
    () => GAMES_CATALOGUE.filter((g) => Boolean(getGameUiMeta(g.id)?.hasDailyMode)),
    []
  );

  // Pick a real deterministic daily-challenge game (starting with Void Feast fallback on SSR)
  const [selectedIndex, setSelectedIndex] = useState(() => {
    const vfIdx = dailyGames.findIndex((g) => g.id === 'void-feast');
    return vfIdx >= 0 ? vfIdx : 0;
  });
  const [resetIn, setResetIn] = useState<string | null>(null);
  const [status, setStatus] = useState({ playedToday: false, dailyBest: 0, streak: 0 });

  const dailyGame = dailyGames[selectedIndex] || dailyGames[0];

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      const idx = getLocalDaySeedIndex(dailyGames.length);
      setSelectedIndex(idx);
      setResetIn(getLocalMidnightRemaining());
    });

    const timer = setInterval(() => {
      setResetIn(getLocalMidnightRemaining());
    }, 60000);

    return () => {
      cancelAnimationFrame(raf);
      clearInterval(timer);
    };
  }, [dailyGames.length]);

  useEffect(() => {
    if (!dailyGame) return;
    const syncDaily = () => {
      const s = getGameDailyStatus(dailyGame.id);
      setStatus({ playedToday: s.playedToday, dailyBest: s.dailyBest, streak: s.streak });
    };
    const raf = requestAnimationFrame(syncDaily);
    window.addEventListener(PROFILE_SYNCED_EVENT, syncDaily);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener(PROFILE_SYNCED_EVENT, syncDaily);
    };
  }, [dailyGame]);

  if (!dailyGame) return null;

  return (
    <div className="h-full flex flex-col justify-between rounded-xl bg-gradient-to-br from-[#141B2B] via-[#171B30] to-[#1D162E] border border-[#A855F7]/45 p-3.5 sm:p-4 shadow-md">
      {/* Header row with factual local midnight reset timer */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <CalendarCheck2 className="w-4 h-4 text-[#A855F7] shrink-0" />
          <span className="typo-section-heading text-xs sm:text-[13px] font-bold text-[#F1F5F9] whitespace-nowrap">
            Daily Challenge
          </span>
        </div>
        {resetIn && (
          <span
            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#0B0F19]/80 text-[#F59E0B] border border-[#F59E0B]/30 shrink-0 tabular-nums"
            title="Resets daily at local midnight"
          >
            <Clock className="w-2.5 h-2.5" />
            <span>Resets in {resetIn}</span>
          </span>
        )}
      </div>

      {/* Selected Real Daily Game */}
      <div className="my-2.5 flex items-center gap-3 min-w-0">
        <div className="w-16 h-12 rounded-lg overflow-hidden shrink-0 border border-[#263044] bg-[#0B0F19]">
          <GameThumbnail id={dailyGame.thumbnail} title={dailyGame.title} />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="typo-game-title text-sm sm:text-[15px] font-bold text-[#F1F5F9] truncate">
            {dailyGame.title}
          </h3>
          <p className="text-[11px] sm:text-xs text-[#A1AEC2] line-clamp-2 leading-snug mt-0.5">
            {status.playedToday && status.dailyBest > 0
              ? `Today Best: ${status.dailyBest.toLocaleString()}`
              : status.playedToday
                ? 'Daily run completed today!'
                : 'Beat your best score today!'}
          </p>
        </div>
      </div>

      {/* Primary Action */}
      <Link
        href={dailyGame.route}
        className="typo-button w-full h-9 sm:h-10 rounded-xl bg-gradient-to-r from-[#A855F7] to-[#EC4899] hover:opacity-95 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-md shadow-purple-500/20 active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899]"
      >
        <span>{status.playedToday ? 'Play Daily Again' : 'Play Daily'}</span>
        <ArrowRight className="w-3.5 h-3.5" />
      </Link>
    </div>
  );
}
