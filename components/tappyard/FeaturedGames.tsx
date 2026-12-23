'use client';

import { useMemo } from 'react';
import { GAMES_CATALOGUE, type GameItem } from '@/data/games';
import GameCard from './GameCard';
import DailyChallengeCard from './DailyChallengeCard';
import { Sparkles } from 'lucide-react';

// Top 3 distinct spotlight games alongside Today's Daily Challenge
const SPOTLIGHT_GAME_IDS = ['clutch-master', 'wheelie-bloom', 'slip-shatter'];

export default function FeaturedGames() {
  const featuredThree = useMemo(() => {
    const picked = SPOTLIGHT_GAME_IDS.map((id) =>
      GAMES_CATALOGUE.find((g) => g.id === id)
    ).filter((g): g is GameItem => Boolean(g));
    if (picked.length < 3) {
      for (const g of GAMES_CATALOGUE) {
        if (g.featured && !picked.some((p) => p.id === g.id)) {
          picked.push(g);
          if (picked.length === 3) break;
        }
      }
    }
    return picked.slice(0, 3);
  }, []);

  if (featuredThree.length === 0) return null;

  return (
    <section
      id="featured-showcase"
      aria-label="Featured Games and Daily Challenge"
      className="hidden md:block pt-4"
    >
      <div className="flex flex-wrap items-center gap-2.5 mb-3">
        <Sparkles className="w-5 h-5 text-[#EC4899] shrink-0" />
        <h2 className="typo-section-heading text-[20px] lg:text-[22px] font-bold text-[#F1F5F9]">
          Featured Games
        </h2>
        <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#101624] border border-[#263044] text-[#A1AEC2]">
          Top picks · Instant play
        </span>
      </div>

      {/* Tablet (md): exact 3 equal cols (2 Featured + Daily) | Desktop (lg+): exact 4 equal cols (3 Featured + Daily) */}
      <div className="grid grid-cols-12 gap-3.5 lg:gap-4 items-stretch">
        <div className="col-span-8 lg:col-span-9 grid grid-cols-2 lg:grid-cols-3 gap-3.5 lg:gap-4">
          {featuredThree.map((game, idx) => (
            <div key={game.id} className={idx === 2 ? 'hidden lg:block h-full' : 'h-full'}>
              <GameCard game={game} placement="featured" />
            </div>
          ))}
        </div>

        <div className="col-span-4 lg:col-span-3 h-full">
          <DailyChallengeCard />
        </div>
      </div>
    </section>
  );
}
