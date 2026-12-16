'use client';

import { useMemo } from 'react';
import { GAMES_CATALOGUE, type GameItem } from '@/data/games';
import GameCard from './GameCard';
import DailyChallengeCard from './DailyChallengeCard';
import { Crown } from 'lucide-react';

// Max 3 distinct featured originals (separate from Daily Challenge rotation)
const FEATURED_ORIGINAL_IDS = ['clutch-master', 'slip-shatter', 'jelly-bounce'];

export default function FeaturedGames() {
  const featuredThree = useMemo(() => {
    const picked = FEATURED_ORIGINAL_IDS.map((id) =>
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
      aria-label="Featured Originals and Daily Challenge"
      className="hidden md:block pt-4"
    >
      <div className="flex flex-wrap items-center gap-2.5 mb-3">
        <Crown className="w-5 h-5 text-[#EC4899] shrink-0" />
        <h2 className="typo-section-heading text-[20px] lg:text-[22px] font-bold text-[#F1F5F9]">
          TAPPYARD Originals
        </h2>
        <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[#101624] border border-[#263044] text-[#A1AEC2]">
          Handpicked games from TAPPYARD
        </span>
      </div>

      {/* Tablet: 2 Featured Cards + wider Daily Challenge | Desktop: 3 Featured Cards + Daily Challenge */}
      <div className="grid grid-cols-12 gap-3.5 lg:gap-4 items-stretch">
        <div className="col-span-7 lg:col-span-8 xl:col-span-9 grid grid-cols-2 lg:grid-cols-3 gap-3.5 lg:gap-4">
          {featuredThree.map((game, idx) => (
            <div key={game.id} className={idx === 2 ? 'hidden lg:block h-full' : 'h-full'}>
              <GameCard game={game} />
            </div>
          ))}
        </div>

        <div className="col-span-5 lg:col-span-4 xl:col-span-3">
          <DailyChallengeCard />
        </div>
      </div>
    </section>
  );
}
