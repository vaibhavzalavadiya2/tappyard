'use client';

import {
  getFilterDisplayLabel,
  type CatalogFilter,
} from '@/data/catalogFilters';
import {
  LayoutGrid,
  Zap,
  Brain,
  Sparkles,
  Flame,
  CalendarCheck2,
  Car,
  Heart,
  type LucideIcon,
} from 'lucide-react';

export type { CatalogFilter };

interface CategoryPillsProps {
  filters: CatalogFilter[];
  selectedFilter: CatalogFilter;
  onSelect: (filter: CatalogFilter) => void;
  gameCounts: Record<string, number>;
}

const FILTER_ICONS: Record<CatalogFilter, { Icon: LucideIcon; accentText: string }> = {
  All: { Icon: LayoutGrid, accentText: 'text-[#A855F7]' },
  Arcade: { Icon: Zap, accentText: 'text-[#22D3EE]' },
  Casual: { Icon: Flame, accentText: 'text-[#A855F7]' },
  Puzzle: { Icon: Brain, accentText: 'text-[#F59E0B]' },
  Relaxing: { Icon: Sparkles, accentText: 'text-[#2DD4BF]' },
  Driving: { Icon: Car, accentText: 'text-[#F59E0B]' },
  Daily: { Icon: CalendarCheck2, accentText: 'text-[#22D3EE]' },
  Favorites: { Icon: Heart, accentText: 'text-[#EC4899]' },
};

export default function CategoryPills({
  filters,
  selectedFilter,
  onSelect,
  gameCounts,
}: CategoryPillsProps) {
  return (
    <div className="relative">
      <div
        className="flex items-center gap-2 overflow-x-auto pb-1 pr-6 xl:pr-0 no-scrollbar scroll-smooth"
        role="group"
        aria-label="Filter games by category"
      >
        {filters.map((filter) => {
          const isSelected = selectedFilter === filter;
          const count = gameCounts[filter] ?? 0;
          const label = getFilterDisplayLabel(filter, 'pill');
          const { Icon, accentText } = FILTER_ICONS[filter];

          return (
            <button
              key={filter}
              type="button"
              onClick={() => onSelect(filter)}
              aria-pressed={isSelected}
              className={`typo-nav group flex items-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 h-9 rounded-full text-xs whitespace-nowrap transition-colors shrink-0 cursor-pointer border active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7] ${
                isSelected
                  ? 'bg-gradient-to-r from-[#A855F7] to-[#EC4899] text-white font-semibold border-pink-300/35 shadow-md shadow-purple-500/20'
                  : 'bg-[#101624] text-[#F1F5F9]/90 border-[#263044] hover:bg-[#141B2B] hover:border-[#A855F7]/50'
              }`}
            >
              <Icon className={`w-3.5 h-3.5 shrink-0 ${isSelected ? 'text-white' : accentText}`} />
              <span>{label}</span>
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold tabular-nums ${
                  isSelected
                    ? 'bg-black/25 text-white'
                    : 'bg-[#141B2B] text-[#A1AEC2] group-hover:text-[#F1F5F9]'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Subtle right edge fade indicator on narrow screens */}
      <div
        className="pointer-events-none absolute top-0 right-0 bottom-1 w-7 bg-gradient-to-l from-[#0B0F19] to-transparent xl:hidden"
        aria-hidden="true"
      />
    </div>
  );
}
