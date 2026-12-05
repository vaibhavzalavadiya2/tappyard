'use client';

import type { CatalogFilter } from '@/components/tappyard/CategoryPills';
import { CalendarCheck2, Gamepad2, Home, Menu, Sparkles } from 'lucide-react';

export type MobileNavTab = 'home' | 'featured' | 'games' | 'daily';

interface MobileBottomNavProps {
  activeTab: MobileNavTab;
  selectedFilter: CatalogFilter;
  onSelectTab: (tab: MobileNavTab) => void;
  onOpenMenu?: () => void;
}

export default function MobileBottomNav({
  activeTab,
  selectedFilter,
  onSelectTab,
  onOpenMenu,
}: MobileBottomNavProps) {
  const scrollToSection = (id: string) => {
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const isDailyActive = selectedFilter === 'Daily' || activeTab === 'daily';
  const isGamesActive = !isDailyActive && activeTab === 'games';
  const isFeaturedActive = !isDailyActive && activeTab === 'featured';
  const isHomeActive = !isDailyActive && !isGamesActive && !isFeaturedActive;

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#090d16]/95 backdrop-blur-2xl border-t border-slate-800/90 safe-bottom before:absolute before:top-0 before:inset-x-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-blue-500/45 before:to-transparent shadow-[0_-4px_24px_rgba(0,0,0,0.6)]"
    >
      <div className="flex items-center justify-around px-1.5 h-16">
        {/* Tab 1: Home */}
        <button
          type="button"
          onClick={() => {
            onSelectTab('home');
            scrollToSection('top');
          }}
          aria-current={isHomeActive ? 'page' : undefined}
          className={`typo-nav relative flex flex-col items-center justify-center flex-1 min-w-[44px] min-h-[48px] py-1 transition-colors duration-150 active:scale-95 motion-reduce:transition-none cursor-pointer ${
            isHomeActive ? 'text-pink-400 font-semibold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {isHomeActive && (
            <span className="absolute top-0 w-7 h-0.5 rounded-full bg-pink-400" aria-hidden="true" />
          )}
          <div className="h-6 flex items-center justify-center">
            <Home
              className={`w-5 h-5 transition-transform duration-150 motion-reduce:transition-none ${
                isHomeActive ? 'stroke-[2.2] text-pink-400' : 'stroke-[1.8]'
              }`}
            />
          </div>
          <span className="text-[10px] tracking-tight mt-1 leading-none">Home</span>
        </button>

        {/* Tab 2: Featured */}
        <button
          type="button"
          onClick={() => {
            onSelectTab('featured');
            scrollToSection('featured-showcase');
          }}
          aria-current={isFeaturedActive ? 'page' : undefined}
          className={`typo-nav relative flex flex-col items-center justify-center flex-1 min-w-[44px] min-h-[48px] py-1 transition-colors duration-150 active:scale-95 motion-reduce:transition-none cursor-pointer ${
            isFeaturedActive
              ? 'text-amber-300 font-semibold'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {isFeaturedActive && (
            <span className="absolute top-0 w-7 h-0.5 rounded-full bg-amber-300" aria-hidden="true" />
          )}
          <div className="h-6 flex items-center justify-center">
            <Sparkles
              className={`w-5 h-5 transition-transform duration-150 motion-reduce:transition-none ${
                isFeaturedActive ? 'stroke-[2.2] text-amber-300' : 'stroke-[1.8]'
              }`}
            />
          </div>
          <span className="text-[10px] tracking-tight mt-1 leading-none">Featured</span>
        </button>

        {/* Tab 3 (Center): Games */}
        <button
          type="button"
          onClick={() => {
            onSelectTab('games');
            scrollToSection('catalogue');
          }}
          aria-current={isGamesActive ? 'page' : undefined}
          aria-label="Browse all games and categories"
          className="typo-nav relative flex flex-col items-center justify-center flex-1 min-w-[44px] min-h-[48px] py-1 text-sky-300 hover:text-white transition-transform duration-150 active:scale-95 motion-reduce:transition-none cursor-pointer group"
        >
          <div className="h-6 flex items-center justify-center">
            <div
              className={`w-7 h-7 rounded-lg bg-gradient-to-tr from-cyan-400 via-blue-500 to-indigo-600 flex items-center justify-center shadow-md shadow-cyan-500/40 border border-cyan-300/40 ring-2 ring-cyan-400/20 group-active:scale-95 transition-transform motion-reduce:transition-none ${
                isGamesActive ? 'ring-cyan-300/50 scale-105' : ''
              }`}
            >
              <Gamepad2 className="w-4 h-4 text-white" />
            </div>
          </div>
          <span
            className={`typo-button text-[10px] tracking-tight mt-0.5 leading-none font-semibold ${
              isGamesActive ? 'text-sky-300' : 'text-sky-400'
            }`}
          >
            Games
          </span>
        </button>

        {/* Tab 4: Daily */}
        <button
          type="button"
          onClick={() => {
            onSelectTab('daily');
            scrollToSection('catalogue');
          }}
          aria-current={isDailyActive ? 'page' : undefined}
          className={`typo-nav relative flex flex-col items-center justify-center flex-1 min-w-[44px] min-h-[48px] py-1 transition-colors duration-150 active:scale-95 motion-reduce:transition-none cursor-pointer ${
            isDailyActive ? 'text-cyan-400 font-semibold' : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {isDailyActive && (
            <span className="absolute top-0 w-7 h-0.5 rounded-full bg-cyan-400" aria-hidden="true" />
          )}
          <div className="h-6 flex items-center justify-center">
            <CalendarCheck2
              className={`w-5 h-5 transition-transform duration-150 motion-reduce:transition-none ${
                isDailyActive ? 'stroke-[2.2] text-cyan-400' : 'stroke-[1.8]'
              }`}
            />
          </div>
          <span className="text-[10px] tracking-tight mt-1 leading-none">Daily</span>
        </button>

        {/* Tab 5: Menu */}
        <button
          type="button"
          onClick={onOpenMenu}
          className="typo-nav relative flex flex-col items-center justify-center flex-1 min-w-[44px] min-h-[48px] py-1 text-slate-400 hover:text-white transition-colors duration-150 active:scale-95 motion-reduce:transition-none cursor-pointer"
          aria-label="Open side menu"
        >
          <div className="h-6 flex items-center justify-center">
            <Menu className="w-5 h-5 stroke-[1.8] text-slate-300" />
          </div>
          <span className="text-[10px] tracking-tight mt-1 leading-none text-slate-300">
            Menu
          </span>
        </button>
      </div>
    </nav>
  );
}
