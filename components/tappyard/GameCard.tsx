'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { GameItem } from '@/data/games';
import { getGameUiMeta } from '@/data/gameMeta';
import { getGameBestScore, type GameStatId } from '@/lib/highScores';
import { getGameDailyStatus, type DailyChallengeStatus } from '@/lib/dailyStatus';
import { PATANG_CONFIG } from '@/lib/games/patang/config';
import { isUttarayanSpecialActive } from '@/lib/games/patang/logic';
import { PROFILE_SYNCED_EVENT } from '@/lib/syncEvents';
import GameThumbnail from './GameThumbnail';
import { Play, Trophy, ArrowRight } from 'lucide-react';

interface GameCardProps {
  game: GameItem;
  onPlay?: (game: GameItem) => void;
}

export default function GameCard({ game, onPlay }: GameCardProps) {
  const [bestScore, setBestScore] = useState(0);
  const [dailyStatus, setDailyStatus] = useState<DailyChallengeStatus>({
    hasDaily: false,
    playedToday: false,
    dailyBest: 0,
    streak: 0,
  });
  const [showSeasonalBanner, setShowSeasonalBanner] = useState(false);

  const meta = getGameUiMeta(game.id);

  useEffect(() => {
    const refreshClientState = () => {
      setBestScore(getGameBestScore(game.id as GameStatId));
      setDailyStatus(getGameDailyStatus(game.id));
      setShowSeasonalBanner(game.id === 'patang' && isUttarayanSpecialActive());
    };

    refreshClientState();
    window.addEventListener(PROFILE_SYNCED_EVENT, refreshClientState);
    return () => {
      window.removeEventListener(PROFILE_SYNCED_EVENT, refreshClientState);
    };
  }, [game.id]);

  // Subtle top accent border tint matching each game
  const getHoverBorder = (color?: string) => {
    switch (color) {
      case '#00f0ff':
        return 'hover:border-cyan-400/70 hover:shadow-[0_12px_30px_rgba(34,211,238,0.16)]';
      case '#f59e0b':
        return 'hover:border-amber-400/70 hover:shadow-[0_12px_30px_rgba(245,158,11,0.16)]';
      case '#14b8a6':
        return 'hover:border-teal-400/70 hover:shadow-[0_12px_30px_rgba(20,184,166,0.16)]';
      case '#a855f7':
        return 'hover:border-purple-400/70 hover:shadow-[0_12px_30px_rgba(168,85,247,0.16)]';
      case '#ec4899':
        return 'hover:border-pink-400/70 hover:shadow-[0_12px_30px_rgba(236,72,153,0.16)]';
      case '#2f6bff':
        return 'hover:border-blue-400/70 hover:shadow-[0_12px_30px_rgba(47,107,255,0.18)]';
      case '#22d3ee':
        return 'hover:border-sky-400/70 hover:shadow-[0_12px_30px_rgba(56,189,248,0.16)]';
      case '#38bdf8':
        return 'hover:border-indigo-400/70 hover:shadow-[0_12px_30px_rgba(99,102,241,0.18)]';
      case '#30DDF4':
        return 'hover:border-cyan-400/75 hover:shadow-[0_12px_30px_rgba(48,221,244,0.2)]';
      case '#32C7F4':
        return 'hover:border-cyan-400/75 hover:shadow-[0_12px_30px_rgba(50,199,244,0.22)]';
      case '#efbb66':
        return 'hover:border-amber-300/75 hover:shadow-[0_12px_30px_rgba(239,187,102,0.24)]';
      case '#ffd23f':
        return 'hover:border-amber-300/80 hover:shadow-[0_12px_30px_rgba(255,210,63,0.22)]';
      case '#e4572e':
        return 'hover:border-orange-400/80 hover:shadow-[0_12px_30px_rgba(228,87,46,0.22)]';
      default:
        return 'hover:border-pink-500/70 hover:shadow-[0_12px_30px_rgba(236,72,153,0.16)]';
    }
  };

  const isNew = game.badge === 'NEW';
  const showDailyBadge = !isNew && Boolean(meta?.hasDailyMode);
  const formattedBest =
    bestScore > 0
      ? `${bestScore.toLocaleString()}${meta?.scoreUnit === 'm' ? 'm' : meta?.scoreUnit === 'stars' ? ' ★' : ''}`
      : null;

  return (
    <Link
      href={game.route}
      onClick={() => onPlay?.(game)}
      className={`group/card relative flex h-full flex-col rounded-xl bg-slate-900/75 border border-slate-800/90 overflow-hidden transition-all duration-200 sm:hover:-translate-y-1 active:scale-[0.98] cursor-pointer ${getHoverBorder(
        game.accentColor
      )}`}
    >
      {/* Crisp Thumbnail Artwork Container */}
      <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-slate-950">
        <GameThumbnail id={game.thumbnail} title={game.title} />

        {/* High-Signal Status Badge Only (NEW or DAILY) */}
        {isNew && (
          <span className="typo-button absolute top-2.5 left-2.5 z-10 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-gradient-to-r from-pink-500 to-fuchsia-600 text-white border border-pink-300/40 shadow-lg shadow-pink-500/30">
            NEW
          </span>
        )}
        {showSeasonalBanner && (
          <span
            data-testid="pt-seasonal-banner"
            className="typo-button absolute top-2.5 right-2.5 z-10 px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wide bg-[#f2a900] text-[#3b2a20] border border-[#3b2a20] shadow-md"
          >
            {PATANG_CONFIG.UTTARAYAN_BANNER.label}
          </span>
        )}
        {showDailyBadge && (
          <span className="typo-button absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-950/85 text-cyan-300 border border-cyan-400/35 backdrop-blur-md">
            <span
              className={`w-1.5 h-1.5 rounded-full ${dailyStatus.playedToday ? 'bg-emerald-400' : 'bg-cyan-400 animate-pulse'
                }`}
            />
            {dailyStatus.playedToday ? 'Daily ✓' : 'Daily'}
          </span>
        )}

        {/* Subtle Desktop Hover Scrim & Quick Play Pill */}
        <div className="hidden sm:flex items-end justify-between absolute inset-x-0 bottom-0 p-2.5 pt-8 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent opacity-0 group-hover/card:opacity-100 transition-opacity duration-200 pointer-events-none z-10">
          <span className="text-[11px] font-medium text-slate-200 bg-black/55 px-2 py-0.5 rounded-md border border-white/10 backdrop-blur-sm">
            {meta?.controlsShort || game.category}
          </span>
          <span className="w-8 h-8 rounded-full bg-gradient-to-r from-pink-500 to-purple-600 flex items-center justify-center shadow-lg shadow-pink-500/35">
            <Play className="w-3.5 h-3.5 fill-white text-white ml-0.5" />
          </span>
        </div>
      </div>

      {/* Clean Below-Artwork Info */}
      <div className="p-2.5 sm:p-3 flex flex-1 flex-col justify-between gap-1.5 bg-slate-900/60">
        <div>
          <h3 className="typo-game-title text-[13px] sm:text-[15px] font-bold text-white group-hover/card:text-pink-300 transition-colors truncate">
            {game.title}
          </h3>

          <p className="mt-0.5 text-[11px] sm:text-xs text-slate-400 truncate">
            {meta?.tagline || game.category}
          </p>
        </div>

        <div className="flex items-center justify-between gap-2 pt-1.5 mt-auto border-t border-white/5 text-[10px] sm:text-[11px]">
          <span className="font-semibold text-purple-300/90 truncate">{game.category}</span>

          {formattedBest ? (
            <span className="inline-flex items-center gap-1 font-bold text-amber-300 bg-amber-500/10 border border-amber-400/25 px-1.5 py-0.5 rounded-md shrink-0 leading-tight">
              <Trophy className="w-2.5 h-2.5 text-amber-400 shrink-0" />
              {formattedBest}
            </span>
          ) : (
            <span className="inline-flex items-center gap-0.5 font-semibold text-slate-400 group-hover/card:text-pink-300 transition-colors border border-transparent py-0.5 rounded-md shrink-0 leading-tight">
              Play
              <ArrowRight className="w-2.5 h-2.5" />
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
