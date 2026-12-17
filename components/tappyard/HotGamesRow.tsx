'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { GAMES_CATALOGUE } from '@/data/games';
import { getGameUiMeta } from '@/data/gameMeta';
import GameThumbnail from './GameThumbnail';
import { Flame, Shuffle } from 'lucide-react';

// Put newest & highest-hook arcade launches first so mobile visitors see them without scrolling
const PRIORITY_ORDER = [
  'clutch-master',
  'slip-shatter',
  'jelly-bounce',
  'void-feast',
  'tension',
  'belt-sort',
  'project-mender',
  'patang',
  'jam-out',
  'gyroglide',
  'neon-ricochet',
  'bendroom',
  'color-zen',
  '2048-puzzle',
  'quick-tap',
  'cupcake-2048',
  'pop-cascade',
];

const SHORT_LABELS: Record<string, string> = {
  'clutch-master': 'Clutch Sim',
  'slip-shatter': 'Slip Shatter',
  'project-mender': 'Mender',
  gyroglide: 'Gyroglide',
  patang: 'Patang',
  tension: 'Tension',
  'jam-out': 'Jam Out',
  bendroom: 'Bendroom',
  'void-feast': 'Void Feast',
  'neon-ricochet': 'Ricochet',
  'belt-sort': 'Sort Rush',
  'jelly-bounce': 'Jelly 3D',
  'cupcake-2048': 'Cupcake',
  'color-zen': 'Block Zen',
  '2048-puzzle': '2048',
  'quick-tap': 'Cyber',
  'pop-cascade': 'Pop Cascade',
};

export default function HotGamesRow() {
  const router = useRouter();

  const orderedGames = PRIORITY_ORDER.map((id) =>
    GAMES_CATALOGUE.find((g) => g.id === id)
  ).filter((g): g is NonNullable<typeof g> => Boolean(g));

  const handleRandomLaunch = () => {
    const idx = Math.floor(Math.random() * orderedGames.length);
    const chosen = orderedGames[idx];
    if (chosen) {
      router.push(chosen.route);
    }
  };

  return (
    <section
      aria-label="Quick launch games"
      className="w-full pt-2 pb-1.5 sm:pt-3 sm:pb-2 bg-gradient-to-b from-slate-900/50 to-transparent border-b border-white/[0.04]"
    >
      <div className="container xl:px-5 px-3 sm:px-4">
        <div className="flex items-center gap-2.5 sm:gap-3.5 overflow-x-auto no-scrollbar py-2 px-1.5 flex-1">
          {orderedGames.map((game) => {
            const meta = getGameUiMeta(game.id);
            const isNew = game.badge === 'NEW';
            return (
              <Link
                key={game.id}
                href={game.route}
                title={`${game.title} — ${meta?.tagline || game.category}`}
                className="group flex flex-col items-center gap-1 shrink-0 cursor-pointer"
              >
                <div
                  className={`relative p-0.5 rounded-full bg-slate-900 transition-transform duration-200 group-hover:scale-105 group-active:scale-95 ${isNew
                    ? 'ring-2 ring-pink-500 shadow-[0_0_12px_rgba(236,72,153,0.35)]'
                    : 'ring-1 ring-slate-700/80 group-hover:ring-cyan-400/70'
                    }`}
                >
                  <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full overflow-hidden bg-slate-950">
                    <GameThumbnail id={game.thumbnail} title={game.title} />
                  </div>
                  {isNew && (
                    <span className="absolute -top-1 -right-1 px-1.5 py-[1px] rounded-full bg-pink-500 text-[8px] font-black text-white uppercase tracking-tight border border-[#090d16]">
                      NEW
                    </span>
                  )}
                  {!isNew && meta?.hasDailyMode && (
                    <span
                      className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-cyan-400 border-2 border-[#090d16]"
                      aria-hidden="true"
                    />
                  )}
                </div>
                <span className="text-[10px] sm:text-[11px] font-medium text-slate-400 group-hover:text-white transition-colors truncate max-w-[60px] text-center">
                  {SHORT_LABELS[game.id] || game.title.split(' ')[0]}
                </span>
              </Link>
            );
          })}

          {/* Surprise Me SPA Action */}
          <button
            type="button"
            onClick={handleRandomLaunch}
            className="group flex flex-col items-center gap-1 shrink-0 cursor-pointer pl-1"
            title="Launch a random TAPPYARD game"
            aria-label="Play a random game"
          >
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-slate-900 border border-dashed border-purple-500/60 group-hover:border-pink-400 group-hover:bg-purple-950/40 flex items-center justify-center transition-all group-hover:scale-105 active:scale-95">
              <Shuffle className="w-4 h-4 text-purple-300 group-hover:text-pink-300 transition-colors" />
            </div>
            <span className="text-[10px] sm:text-[11px] font-semibold text-purple-300/90 group-hover:text-pink-300 transition-colors">
              Random
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
