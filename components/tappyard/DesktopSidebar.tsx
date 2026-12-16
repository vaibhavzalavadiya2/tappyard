'use client';

import { useEffect, useState } from 'react';
import {
  getFilterDisplayLabel,
  hasDrivingCategoryInCatalogue,
  type CatalogFilter,
} from '@/data/catalogFilters';
import {
  Home,
  Zap,
  Target,
  Brain,
  Sparkles,
  Car,
  CalendarCheck2,
  Heart,
  ChevronsLeft,
  ChevronsRight,
  type LucideIcon,
} from 'lucide-react';

const SIDEBAR_STORAGE_KEY = 'tappyard_sidebar_collapsed';

interface DesktopSidebarProps {
  selectedFilter: CatalogFilter;
  onSelectFilter: (filter: CatalogFilter) => void;
  gameCounts: Record<string, number>;
}

const BASE_NAV_ITEMS: { filter: CatalogFilter; Icon: LucideIcon }[] = [
  { filter: 'All', Icon: Home },
  { filter: 'Arcade', Icon: Zap },
  { filter: 'Casual', Icon: Target },
  { filter: 'Puzzle', Icon: Brain },
  { filter: 'Relaxing', Icon: Sparkles },
  { filter: 'Driving', Icon: Car },
];

const PERSONAL_NAV_ITEMS: { filter: CatalogFilter; Icon: LucideIcon }[] = [
  { filter: 'Daily', Icon: CalendarCheck2 },
  { filter: 'Favorites', Icon: Heart },
];

export default function DesktopSidebar({
  selectedFilter,
  onSelectFilter,
  gameCounts,
}: DesktopSidebarProps) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const raf = requestAnimationFrame(() => {
      try {
        const saved = localStorage.getItem(SIDEBAR_STORAGE_KEY);
        if (saved === '1' || saved === 'true') {
          setCollapsed(true);
        }
      } catch {
        // ignore localStorage restrictions
      }
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const showDriving = hasDrivingCategoryInCatalogue();
  const discoveryItems = BASE_NAV_ITEMS.filter(
    (item) => item.filter !== 'Driving' || showDriving
  );

  const renderItem = ({ filter, Icon }: { filter: CatalogFilter; Icon: LucideIcon }) => {
    const isActive = selectedFilter === filter;
    const label = getFilterDisplayLabel(filter, 'sidebar');
    const count = gameCounts[filter];

    return (
      <button
        key={filter}
        type="button"
        onClick={() => {
          onSelectFilter(filter);
          if (filter !== 'All') {
            document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          } else {
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }}
        aria-current={isActive ? 'page' : undefined}
        title={label}
        className={`group relative w-full flex items-center ${
          collapsed ? 'justify-center px-0 h-11' : 'justify-between px-3 h-10'
        } rounded-xl text-[13px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7] ${
          isActive
            ? 'bg-gradient-to-r from-[#A855F7]/25 via-[#EC4899]/15 to-transparent text-[#F1F5F9] font-semibold border border-[#A855F7]/50 shadow-sm'
            : 'text-[#A1AEC2] hover:text-[#F1F5F9] hover:bg-[#141B2B] border border-transparent font-medium'
        }`}
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <Icon
            className={`w-[18px] h-[18px] shrink-0 ${
              isActive
                ? 'text-[#EC4899]'
                : 'text-[#A1AEC2] group-hover:text-[#F1F5F9]'
            }`}
          />
          {!collapsed && <span className="truncate">{label}</span>}
        </span>
        {!collapsed && typeof count === 'number' && (
          <span
            className={`text-[10.5px] font-semibold px-1.5 py-0.5 rounded-md tabular-nums ${
              isActive
                ? 'bg-[#A855F7]/30 text-white'
                : 'text-[#A1AEC2]/70'
            }`}
          >
            {count}
          </span>
        )}
      </button>
    );
  };

  return (
    <aside
      aria-label="Desktop game navigation"
      className={`hidden lg:flex flex-col shrink-0 sticky top-[66px] h-[calc(100vh-66px)] bg-[#0B0F19] border-r border-[#263044] transition-[width] duration-200 select-none ${
        collapsed ? 'w-[68px]' : 'w-[212px]'
      }`}
    >
      <div className="flex-1 overflow-y-auto no-scrollbar px-2.5 py-4 flex flex-col gap-1">
        {discoveryItems.map(renderItem)}

        <div className="my-2.5 h-[1px] bg-[#263044]" role="separator" />

        {PERSONAL_NAV_ITEMS.map(renderItem)}
      </div>

      {/* Bottom Collapse Toggle */}
      <div className="p-2.5 border-t border-[#263044]">
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-expanded={!collapsed}
          aria-label={collapsed ? 'Expand sidebar navigation' : 'Collapse sidebar navigation'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={`flex items-center ${
            collapsed ? 'justify-center w-10 h-10 mx-auto' : 'justify-between w-full px-3 h-9'
          } rounded-xl bg-[#101624] hover:bg-[#141B2B] border border-[#263044] text-xs font-medium text-[#A1AEC2] hover:text-[#F1F5F9] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A855F7]`}
        >
          {!collapsed && <span>Collapse</span>}
          {collapsed ? (
            <ChevronsRight className="w-4 h-4 shrink-0" />
          ) : (
            <ChevronsLeft className="w-4 h-4 shrink-0" />
          )}
        </button>
      </div>
    </aside>
  );
}
