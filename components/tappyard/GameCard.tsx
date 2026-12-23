'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import type { GameItem } from '@/data/games';
import { getGameUiMeta } from '@/data/gameMeta';
import { useGameCardDiscovery } from '@/lib/homeDiscoveryStore';
import { trackFavoriteToggle, trackGameCardView, trackGameClick } from '@/lib/analytics';
import { UTTARAYAN_BANNER } from '@/lib/patangSeasonal';
import GameThumbnail from './GameThumbnail';
import { Heart, Play, Trophy } from 'lucide-react';

interface GameCardProps {
  game: GameItem;
  onPlay?: (game: GameItem) => void;
  priority?: boolean;
  placement?: string;
}

export default function GameCard({
  game,
  onPlay,
  priority = false,
  placement = 'catalog',
}: GameCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const { bestScore, playedToday, favorited, showSeasonalBanner, toggleFavorite } =
    useGameCardDiscovery(game.id);

  useEffect(() => {
    const el = cardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          trackGameCardView(game.id, placement);
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [game.id, placement]);

  const meta = getGameUiMeta(game.id);
  const isNew = game.badge === 'NEW';
  const showDailyBadge = !isNew && Boolean(meta?.hasDailyMode);
  const formattedBest =
    bestScore > 0
      ? `${bestScore.toLocaleString()}${
          meta?.scoreUnit === 'm' ? 'm' : meta?.scoreUnit === 'stars' ? ' ★' : ''
        }`
      : null;

  return (
    <article
      ref={cardRef}
      className="group/card relative flex h-full flex-col rounded-xl bg-[#141B2B] border border-[#263044] hover:border-[#A855F7]/65 overflow-hidden transition-[transform,border-color,box-shadow] duration-200 lg:hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(168,85,247,0.14)] active:scale-[0.985]"
    >
      {/* Top-right sibling favorite action (never nested inside <a>) */}
      <button
        type="button"
        onClick={() => {
          const added = toggleFavorite();
          trackFavoriteToggle(game.id, added, placement);
        }}
        aria-pressed={favorited}
        aria-label={favorited ? `Remove ${game.title} from Favorites` : `Add ${game.title} to Favorites`}
        title={favorited ? 'Saved to Favorites' : 'Add to Favorites'}
        className={`absolute top-2 right-2 z-20 w-7 h-7 lg:w-8 lg:h-8 min-w-[28px] min-h-[28px] rounded-full flex items-center justify-center border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] ${
          favorited
            ? 'bg-[#EC4899]/90 border-pink-300/60 text-white shadow-md'
            : 'bg-[#0B0F19]/70 hover:bg-[#0B0F19]/90 border-white/15 text-[#F1F5F9]/80 hover:text-[#EC4899]'
        }`}
      >
        <Heart className={`w-3.5 h-3.5 ${favorited ? 'fill-current' : ''}`} />
      </button>

      {/* Primary semantic clickable game link covering the card */}
      <Link
        href={game.route}
        onClick={() => {
          trackGameClick(game.id, placement, `homepage_${placement}`);
          onPlay?.(game);
        }}
        className="flex flex-1 flex-col focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#A855F7]"
      >
        {/* Crisp 16:10 Artwork Container */}
        <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden bg-[#0B0F19]">
          <GameThumbnail id={game.thumbnail} title={game.title} priority={priority} />

          {isNew && (
            <span className="typo-button absolute top-2 left-2 z-10 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-gradient-to-r from-[#EC4899] to-[#A855F7] text-white border border-pink-300/35 shadow-sm">
              NEW
            </span>
          )}
          {showDailyBadge && (
            <span className="typo-button absolute top-2 left-2 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#0B0F19]/90 text-[#22D3EE] border border-[#22D3EE]/45">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  playedToday ? 'bg-[#2DD4BF]' : 'bg-[#22D3EE]'
                }`}
              />
              {playedToday ? 'DAILY ✓' : 'DAILY'}
            </span>
          )}
          {showSeasonalBanner && (
            <span
              data-testid="pt-seasonal-banner"
              className="typo-button absolute bottom-2 left-2 z-10 px-2 py-0.5 rounded-full text-[9.5px] font-bold tracking-wide bg-[#f2a900] text-[#3b2a20] border border-[#3b2a20]"
            >
              {UTTARAYAN_BANNER.label}
            </span>
          )}
        </div>

        {/* Clean Minimal Info Bar matching Reference Proportions */}
        <div className="px-2.5 py-2.5 sm:px-3 sm:py-3 flex flex-1 items-center justify-between gap-2 bg-[#141B2B]">
          <div className="min-w-0 flex-1">
            <h3 className="typo-game-title text-[13px] sm:text-[14.5px] font-semibold text-[#F1F5F9] group-hover/card:text-pink-300 transition-colors leading-snug line-clamp-1">
              {game.title}
            </h3>
            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] sm:text-[12px] text-[#A1AEC2] leading-tight">
              <span className="truncate">{game.category}</span>
              {formattedBest && (
                <span className="inline-flex items-center gap-0.5 text-[10.5px] font-semibold text-[#F59E0B] shrink-0">
                  <span>·</span>
                  <Trophy className="w-2.5 h-2.5 shrink-0" />
                  <span>{formattedBest}</span>
                </span>
              )}
            </div>
          </div>

          <span
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-full bg-gradient-to-tr from-[#A855F7] to-[#EC4899] group-hover/card:scale-105 transition-transform flex items-center justify-center text-white shrink-0 shadow-sm shadow-purple-500/25"
            aria-hidden="true"
          >
            <Play className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-current ml-0.5" />
          </span>
        </div>
      </Link>
    </article>
  );
}
