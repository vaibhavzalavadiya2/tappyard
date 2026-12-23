'use client';

import Link from 'next/link';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { GAMES_CATALOGUE, type GameItem } from '@/data/games';
import { getGameUiMeta, supportsProgressResume } from '@/data/gameMeta';
import {
  formatLastPlayedLabel,
  getGameBestScore,
  getRecentGameIds,
  getRecentGameTimestamps,
  type GameStatId,
} from '@/lib/highScores';
import { DATA_CHANGED_EVENT, PROFILE_SYNCED_EVENT } from '@/lib/syncEvents';
import { trackGameClick } from '@/lib/analytics';
import GameThumbnail from './GameThumbnail';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Gamepad2,
  Play,
  Trophy,
} from 'lucide-react';

interface RecentlyPlayedProps {
  onSeeAll?: () => void;
}

interface RecentPayload {
  ids: string[];
  scores: Record<string, number>;
  ts: Record<string, number>;
}

const EMPTY_SNAPSHOT = '{"ids":[],"scores":{},"ts":{}}';

function readRecentSnapshot(): string {
  if (typeof window === 'undefined') return EMPTY_SNAPSHOT;
  try {
    const ids = getRecentGameIds();
    if (ids.length === 0) return EMPTY_SNAPSHOT;
    const scores: Record<string, number> = {};
    ids.forEach((id) => {
      scores[id] = getGameBestScore(id as GameStatId);
    });
    const ts = getRecentGameTimestamps();
    return JSON.stringify({ ids, scores, ts });
  } catch {
    return EMPTY_SNAPSHOT;
  }
}

function subscribeRecent(cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = () => cb();
  window.addEventListener(PROFILE_SYNCED_EVENT, handler);
  window.addEventListener(DATA_CHANGED_EVENT, handler);
  window.addEventListener('storage', handler);
  window.addEventListener('focus', handler);
  window.addEventListener('pageshow', handler);
  return () => {
    window.removeEventListener(PROFILE_SYNCED_EVENT, handler);
    window.removeEventListener(DATA_CHANGED_EVENT, handler);
    window.removeEventListener('storage', handler);
    window.removeEventListener('focus', handler);
    window.removeEventListener('pageshow', handler);
  };
}

export default function RecentlyPlayed({ onSeeAll }: RecentlyPlayedProps) {
  // Synchronous hydration commit via useSyncExternalStore (no frame delay / rAF bounce)
  const snapshotStr = useSyncExternalStore(
    subscribeRecent,
    readRecentSnapshot,
    () => EMPTY_SNAPSHOT
  );

  const payload: RecentPayload = useMemo(() => {
    try {
      return JSON.parse(snapshotStr) as RecentPayload;
    } catch {
      return { ids: [], scores: {}, ts: {} };
    }
  }, [snapshotStr]);

  const recentGames = useMemo(() => {
    return payload.ids
      .map((id) => GAMES_CATALOGUE.find((g) => g.id === id))
      .filter((g): g is GameItem => Boolean(g));
  }, [payload.ids]);

  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);

  const updateScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(maxScroll - el.scrollLeft > 4);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (!el || recentGames.length === 0) return;

    const onResize = () => updateScrollState();
    window.addEventListener('resize', onResize, { passive: true });

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => updateScrollState());
      observer.observe(el);
    }

    return () => {
      window.removeEventListener('resize', onResize);
      observer?.disconnect();
    };
  }, [recentGames.length, updateScrollState]);

  const slideBy = (direction: 'left' | 'right') => {
    const el = trackRef.current;
    if (!el) return;
    const distance = Math.max(260, Math.round(el.clientWidth * 0.72));
    el.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  if (recentGames.length === 0) return null;

  const hasOverflow = canScrollLeft || canScrollRight;
  const isSingle = recentGames.length === 1;

  return (
    <section aria-label="Continue playing" className="pt-3 md:pt-5">
      <div className="flex items-center justify-between gap-2 mb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <Gamepad2 className="w-4 h-4 sm:w-5 sm:h-5 text-[#EC4899] shrink-0" />
          <h2 className="typo-section-heading text-[16px] sm:text-[18px] lg:text-[20px] font-bold text-[#F1F5F9] truncate">
            Continue Playing
          </h2>
          <span className="hidden sm:inline text-xs text-[#A1AEC2]">
            Pick up where you left off
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasOverflow && (
            <div className="hidden sm:flex items-center gap-1" aria-label="Slider controls">
              <button
                type="button"
                onClick={() => slideBy('left')}
                disabled={!canScrollLeft}
                aria-label="Scroll Continue Playing left"
                className="w-7 h-7 rounded-full flex items-center justify-center bg-[#141B2B] border border-[#263044] text-[#F1F5F9] hover:border-[#A855F7]/70 hover:bg-[#192236] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => slideBy('right')}
                disabled={!canScrollRight}
                aria-label="Scroll Continue Playing right"
                className="w-7 h-7 rounded-full flex items-center justify-center bg-[#141B2B] border border-[#263044] text-[#F1F5F9] hover:border-[#A855F7]/70 hover:bg-[#192236] disabled:opacity-35 disabled:pointer-events-none transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {onSeeAll && (
            <button
              type="button"
              onClick={onSeeAll}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#A855F7] hover:text-[#EC4899] transition-colors shrink-0 cursor-pointer"
            >
              <span>See All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Horizontal Slider Track */}
      <div className="relative">
        <div
          ref={trackRef}
          onScroll={updateScrollState}
          role="region"
          aria-label="Recently played games slider"
          className="flex items-stretch gap-2.5 sm:gap-3 overflow-x-auto no-scrollbar scroll-smooth snap-x snap-mandatory py-0.5 pr-4"
        >
          {recentGames.map((game) => {
            const meta = getGameUiMeta(game.id);
            const score = payload.scores[game.id] || 0;
            const formattedBest =
              score > 0
                ? `${score.toLocaleString()}${
                    meta?.scoreUnit === 'm' ? 'm' : meta?.scoreUnit === 'stars' ? ' ★' : ''
                  }`
                : null;
            const lastPlayed = formatLastPlayedLabel(payload.ts[game.id]);
            const actionLabel = supportsProgressResume(game.id) ? 'Resume' : 'Play Again';

            return (
              <Link
                key={game.id}
                href={game.route}
                onClick={() => trackGameClick(game.id, 'continue_playing', 'homepage_continue')}
                className={`${
                  isSingle
                    ? 'w-full sm:w-[300px]'
                    : 'w-[264px] sm:w-[278px] lg:w-[292px] shrink-0 snap-start'
                } flex group items-center gap-3 rounded-xl bg-[#141B2B] hover:bg-[#192236] border border-[#263044] hover:border-[#A855F7]/60 p-2.5 transition-colors active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7]`}
              >
                <div className="relative w-20 h-[50px] rounded-lg overflow-hidden bg-[#0B0F19] shrink-0 border border-[#263044]">
                  <GameThumbnail id={game.thumbnail} title={game.title} />
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="typo-game-title text-[13.5px] sm:text-sm font-bold text-[#F1F5F9] group-hover:text-pink-300 transition-colors truncate">
                    {game.title}
                  </h3>
                  <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#A1AEC2] truncate">
                    <span>{game.category}</span>
                    {formattedBest ? (
                      <span className="inline-flex items-center gap-0.5 text-[#F59E0B] font-semibold">
                        <span>·</span>
                        <Trophy className="w-2.5 h-2.5" />
                        <span>{formattedBest}</span>
                      </span>
                    ) : lastPlayed ? (
                      <span className="truncate">· {lastPlayed}</span>
                    ) : null}
                  </div>
                  <span className="mt-1 inline-block text-[10.5px] font-semibold text-[#22D3EE]">
                    {actionLabel}
                  </span>
                </div>

                <span
                  className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#A855F7] to-[#EC4899] flex items-center justify-center text-white shrink-0 shadow-sm shadow-purple-500/25"
                  aria-hidden="true"
                >
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                </span>
              </Link>
            );
          })}
        </div>

        {canScrollRight && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-12 bg-gradient-to-l from-[#0B0F19] via-[#0B0F19]/80 to-transparent"
          />
        )}
      </div>
    </section>
  );
}
