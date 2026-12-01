'use client';

import Link from 'next/link';
import type { GameCategory } from '@/data/games';
import { Home, Gamepad2, Puzzle, Menu, Gem } from 'lucide-react';

interface MobileBottomNavProps {
  selectedCategory: GameCategory | 'All';
  onCategorySelect: (cat: GameCategory | 'All') => void;
  onOpenMenu?: () => void;
}

export default function MobileBottomNav({
  selectedCategory,
  onCategorySelect,
  onOpenMenu,
}: MobileBottomNavProps) {
  const scrollToCatalogue = (toTop = false) => {
    const target = document.getElementById(toTop ? 'top' : 'catalogue');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#090d16]/95 backdrop-blur-2xl border-t border-slate-800/90 safe-bottom before:absolute before:top-0 before:inset-x-0 before:h-[1px] before:bg-gradient-to-r before:from-transparent before:via-pink-500/40 before:to-transparent shadow-[0_-4px_24px_rgba(0,0,0,0.6)]"
    >
      <div className="flex items-center justify-around px-1 sm:px-2 h-16">
        {/* Tab 1: Home */}
        <button
          type="button"
          onClick={() => {
            onCategorySelect('All');
            scrollToCatalogue(true);
          }}
          className={`typo-nav relative flex flex-col items-center justify-center flex-1 min-h-[48px] py-1 transition-all active:scale-90 cursor-pointer ${
            selectedCategory === 'All'
              ? 'text-pink-400 font-semibold'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {selectedCategory === 'All' && (
            <span className="absolute top-0 w-7 h-0.5 rounded-full bg-pink-400" aria-hidden="true" />
          )}
          <div className="h-6 flex items-center justify-center">
            <Home
              className={`w-5 h-5 transition-all duration-200 ${
                selectedCategory === 'All'
                  ? 'scale-105 stroke-[2.2] text-pink-400'
                  : 'stroke-[1.8]'
              }`}
            />
          </div>
          <span className="text-[10px] tracking-tight mt-1 leading-none">Home</span>
        </button>

        {/* Tab 2: Arcade */}
        <button
          type="button"
          onClick={() => {
            onCategorySelect('Arcade');
            scrollToCatalogue(false);
          }}
          className={`typo-nav relative flex flex-col items-center justify-center flex-1 min-h-[48px] py-1 transition-all active:scale-90 cursor-pointer ${
            selectedCategory === 'Arcade'
              ? 'text-pink-400 font-semibold'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {selectedCategory === 'Arcade' && (
            <span className="absolute top-0 w-7 h-0.5 rounded-full bg-pink-400" aria-hidden="true" />
          )}
          <div className="h-6 flex items-center justify-center">
            <Gamepad2
              className={`w-5 h-5 transition-all duration-200 ${
                selectedCategory === 'Arcade'
                  ? 'scale-105 stroke-[2.2] text-pink-400'
                  : 'stroke-[1.8]'
              }`}
            />
          </div>
          <span className="text-[10px] tracking-tight mt-1 leading-none">Arcade</span>
        </button>

        {/* Center: Quick Launch Flagship Jump Jelly Jump Button */}
        <Link
          href="/games/jelly-bounce"
          className="relative flex flex-col items-center justify-center flex-1 min-h-[48px] py-1 text-cyan-300 hover:text-white transition-all cursor-pointer group active:scale-90"
          aria-label="Play Jump Jelly Jump!"
        >
          <div className="h-6 flex items-center justify-center">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-cyan-400 via-blue-500 to-indigo-600 flex items-center justify-center shadow-md shadow-cyan-500/40 border border-cyan-300/40 ring-2 ring-cyan-400/20 group-active:scale-95 transition-transform">
              <Gem className="w-4 h-4 text-white" />
            </div>
          </div>
          <span className="typo-button text-[10px] tracking-tight text-cyan-400 mt-1 leading-none font-semibold">
            Jelly 3D
          </span>
        </Link>

        {/* Tab 3: Puzzle */}
        <button
          type="button"
          onClick={() => {
            onCategorySelect('Puzzle');
            scrollToCatalogue(false);
          }}
          className={`typo-nav relative flex flex-col items-center justify-center flex-1 min-h-[48px] py-1 transition-all active:scale-90 cursor-pointer ${
            selectedCategory === 'Puzzle'
              ? 'text-pink-400 font-semibold'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          {selectedCategory === 'Puzzle' && (
            <span className="absolute top-0 w-7 h-0.5 rounded-full bg-pink-400" aria-hidden="true" />
          )}
          <div className="h-6 flex items-center justify-center">
            <Puzzle
              className={`w-5 h-5 transition-all duration-200 ${
                selectedCategory === 'Puzzle'
                  ? 'scale-105 stroke-[2.2] text-pink-400'
                  : 'stroke-[1.8]'
              }`}
            />
          </div>
          <span className="text-[10px] tracking-tight mt-1 leading-none">Puzzle</span>
        </button>

        {/* Tab 4: Menu */}
        <button
          type="button"
          onClick={onOpenMenu}
          className="typo-nav relative flex flex-col items-center justify-center flex-1 min-h-[48px] py-1 text-slate-400 hover:text-white transition-all active:scale-90 cursor-pointer"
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
