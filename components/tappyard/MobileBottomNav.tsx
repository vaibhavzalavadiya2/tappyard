'use client';

import type { CatalogFilter } from '@/data/catalogFilters';
import { CalendarCheck2, Gamepad2, Home, User } from 'lucide-react';

export type MobileNavTab = 'discover' | 'daily' | 'my-games' | 'profile';

interface MobileBottomNavProps {
  selectedFilter: CatalogFilter;
  profileOpen: boolean;
  onSelectDiscover: () => void;
  onSelectDaily: () => void;
  onSelectMyGames: () => void;
  onOpenProfile: () => void;
}

export default function MobileBottomNav({
  selectedFilter,
  profileOpen,
  onSelectDiscover,
  onSelectDaily,
  onSelectMyGames,
  onOpenProfile,
}: MobileBottomNavProps) {
  const activeTab: MobileNavTab = profileOpen
    ? 'profile'
    : selectedFilter === 'Daily'
      ? 'daily'
      : selectedFilter === 'Favorites'
        ? 'my-games'
        : 'discover';

  const items: {
    id: MobileNavTab;
    label: string;
    Icon: typeof Home;
    onClick: () => void;
  }[] = [
    {
      id: 'discover',
      label: 'Discover',
      Icon: Home,
      onClick: () => {
        onSelectDiscover();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      },
    },
    {
      id: 'daily',
      label: 'Daily',
      Icon: CalendarCheck2,
      onClick: () => {
        onSelectDaily();
        document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      },
    },
    {
      id: 'my-games',
      label: 'My Games',
      Icon: Gamepad2,
      onClick: () => {
        onSelectMyGames();
        document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      },
    },
    {
      id: 'profile',
      label: 'Profile',
      Icon: User,
      onClick: onOpenProfile,
    },
  ];

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0B0F19]/95 backdrop-blur-xl border-t border-[#263044] pb-[env(safe-area-inset-bottom,0px)] shadow-[0_-4px_20px_rgba(0,0,0,0.45)]"
    >
      <div className="max-w-md mx-auto flex items-center justify-around px-2 h-[60px]">
        {items.map(({ id, label, Icon, onClick }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={onClick}
              aria-current={isActive ? 'page' : undefined}
              className={`typo-nav relative flex flex-col items-center justify-center flex-1 min-w-[48px] h-12 rounded-xl transition-colors cursor-pointer active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7] ${
                isActive
                  ? 'bg-gradient-to-b from-[#A855F7]/20 to-[#EC4899]/10 border border-[#A855F7]/40 text-[#F1F5F9] font-semibold'
                  : 'text-[#A1AEC2] hover:text-[#F1F5F9] border border-transparent'
              }`}
            >
              <Icon
                className={`w-5 h-5 ${
                  isActive ? 'text-[#EC4899] stroke-[2.2]' : 'stroke-[1.8]'
                }`}
              />
              <span className="text-[11px] leading-none mt-1 tracking-tight">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
