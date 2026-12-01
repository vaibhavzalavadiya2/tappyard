'use client';

import type { GameCategory } from '@/data/games';
import {
  LayoutGrid,
  Zap,
  Brain,
  Sparkles,
  Flame,
  CalendarCheck2,
  type LucideIcon,
} from 'lucide-react';

export type CatalogFilter = GameCategory | 'All' | 'Daily';

interface CategoryPillsProps {
  filters: CatalogFilter[];
  selectedFilter: CatalogFilter;
  onSelect: (filter: CatalogFilter) => void;
  gameCounts: Record<string, number>;
}

export default function CategoryPills({
  filters,
  selectedFilter,
  onSelect,
  gameCounts,
}: CategoryPillsProps) {
  const getFilterMeta = (
    filter: CatalogFilter
  ): { label: string; Icon: LucideIcon; activeBg: string; accentText: string } => {
    switch (filter) {
      case 'All':
        return {
          label: 'All Games',
          Icon: LayoutGrid,
          activeBg: 'from-pink-500 via-purple-600 to-indigo-600',
          accentText: 'text-pink-400',
        };
      case 'Daily':
        return {
          label: 'Daily Challenges',
          Icon: CalendarCheck2,
          activeBg: 'from-cyan-500 to-blue-600',
          accentText: 'text-cyan-400',
        };
      case 'Arcade':
        return {
          label: 'Arcade Action',
          Icon: Zap,
          activeBg: 'from-cyan-500 to-blue-600',
          accentText: 'text-cyan-400',
        };
      case 'Puzzle':
        return {
          label: 'Brain & 2048',
          Icon: Brain,
          activeBg: 'from-amber-500 to-orange-600',
          accentText: 'text-amber-400',
        };
      case 'Relaxing':
        return {
          label: 'Zen & Relax',
          Icon: Sparkles,
          activeBg: 'from-teal-500 to-emerald-600',
          accentText: 'text-teal-400',
        };
      case 'Casual':
        return {
          label: 'Quick Reflex',
          Icon: Flame,
          activeBg: 'from-purple-500 to-fuchsia-600',
          accentText: 'text-purple-400',
        };
    }
  };

  return (
    <div className="relative">
      <div className="flex items-center gap-2 overflow-x-auto pb-1.5 pr-6 no-scrollbar scroll-smooth">
        {filters.map((filter) => {
          const isSelected = selectedFilter === filter;
          const count = gameCounts[filter] ?? 0;
          const { label, Icon, activeBg, accentText } = getFilterMeta(filter);

          return (
            <button
              key={filter}
              type="button"
              onClick={() => onSelect(filter)}
              aria-pressed={isSelected}
              className={`typo-nav group flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs whitespace-nowrap transition-all shrink-0 cursor-pointer border active:scale-95 ${
                isSelected
                  ? `bg-gradient-to-r ${activeBg} text-white font-semibold border-white/25 shadow-md shadow-pink-500/20`
                  : 'bg-slate-900/80 text-slate-300 border-slate-800 hover:bg-slate-800 hover:text-white hover:border-slate-700'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-white' : accentText}`} />
              <span>{label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold ${
                  isSelected
                    ? 'bg-black/25 text-white'
                    : 'bg-slate-800/90 text-slate-400 group-hover:text-slate-200'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>
      {/* Subtle right edge fade indicator on narrow mobile screens */}
      <div
        className="pointer-events-none absolute top-0 right-0 bottom-1.5 w-8 bg-gradient-to-l from-[#090d16] to-transparent lg:hidden"
        aria-hidden="true"
      />
    </div>
  );
}
