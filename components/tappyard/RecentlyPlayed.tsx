'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { GAMES_CATALOGUE, type GameItem } from '@/data/games';
import { getGameUiMeta } from '@/data/gameMeta';
import { getGameBestScore, getRecentGameIds, type GameStatId } from '@/lib/highScores';
import { PROFILE_SYNCED_EVENT } from '@/lib/syncEvents';
import GameThumbnail from './GameThumbnail';
import { Clock, ArrowRight, Trophy } from 'lucide-react';

export default function RecentlyPlayed() {
  const [recentGames, setRecentGames] = useState<GameItem[]>([]);
  const [bestMap, setBestMap] = useState<Record<string, number>>({});

  useEffect(() => {
    const syncRecent = () => {
      const ids = getRecentGameIds();
      if (ids.length > 0) {
        const found = ids
          .map((id) => GAMES_CATALOGUE.find((g) => g.id === id))
          .filter((g): g is GameItem => Boolean(g));
        setRecentGames(found);

        const scores: Record<string, number> = {};
        found.forEach((game) => {
          scores[game.id] = getGameBestScore(game.id as GameStatId);
        });
        setBestMap(scores);
      } else {
        setRecentGames([]);
        setBestMap({});
      }
    };

    syncRecent();
    window.addEventListener(PROFILE_SYNCED_EVENT, syncRecent);
    return () => window.removeEventListener(PROFILE_SYNCED_EVENT, syncRecent);
  }, []);

  if (recentGames.length === 0) return null;

  return (
    <section aria-label="Continue playing" className="pt-4 sm:pt-5">
      <div className="container xl:px-5 px-3 sm:px-4 flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-pink-500/15 border border-pink-500/30 flex items-center justify-center">
              <Clock className="w-3.5 h-3.5 text-pink-400" />
            </div>
            <h2 className="typo-section-heading text-sm sm:text-base text-white font-bold">
              Continue Playing
            </h2>
            <span className="text-[11px] text-slate-400 hidden sm:inline">
              • Jump straight back into your recent runs
            </span>
          </div>
        </div>

        <div className="flex gap-2.5 sm:gap-3 overflow-x-auto pb-1 no-scrollbar snap-x snap-mandatory">
          {recentGames.map((game) => {
            const meta = getGameUiMeta(game.id);
            const score = bestMap[game.id] || 0;
            const formattedBest =
              score > 0
                ? `${score.toLocaleString()}${meta?.scoreUnit === 'm' ? 'm' : meta?.scoreUnit === 'stars' ? ' ★' : ''}`
                : null;

            return (
              <Link
                key={game.id}
                href={game.route}
                className="group relative flex-none w-[212px] sm:w-[232px] rounded-2xl bg-slate-900/85 hover:bg-slate-900 border border-slate-800 hover:border-pink-500/50 p-2 flex items-center gap-2.5 transition-all snap-start active:scale-[0.98]"
              >
                <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-slate-950 shrink-0 border border-white/10">
                  <GameThumbnail id={game.thumbnail} title={game.title} />
                </div>

                <div className="flex-1 min-w-0">
                  <h3 className="text-xs font-bold text-white group-hover:text-pink-300 transition-colors line-clamp-1">
                    {game.title}
                  </h3>
                  <div className="flex items-center justify-between gap-1.5 mt-0.5">
                    {formattedBest ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300">
                        <Trophy className="w-2.5 h-2.5" />
                        {formattedBest}
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-400 truncate">
                        {meta?.tagline || game.category}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-pink-400 shrink-0">
                      Resume
                      <ArrowRight className="w-2.5 h-2.5 group-hover:translate-x-0.5 transition-transform" />
                    </span>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
