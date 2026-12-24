'use client';

import { useState, useMemo, type ReactNode } from 'react';
import Navbar from '@/components/tappyard/Navbar';
import DesktopSidebar from '@/components/tappyard/DesktopSidebar';
import FeaturedGames from '@/components/tappyard/FeaturedGames';
import RecentlyPlayed from '@/components/tappyard/RecentlyPlayed';
import CategoryPills, { type CatalogFilter } from '@/components/tappyard/CategoryPills';
import GameCard from '@/components/tappyard/GameCard';
import GameSearch from '@/components/tappyard/GameSearch';
import MobileBottomNav from '@/components/tappyard/MobileBottomNav';
import EmptyState from '@/components/tappyard/EmptyState';
import {
  GAMES_CATALOGUE,
  GAME_CATEGORIES,
  type GameCategory,
} from '@/data/games';
import {
  gameMatchesFilter,
  getFilterDisplayLabel,
  hasDrivingCategoryInCatalogue,
} from '@/data/catalogFilters';
import { getGameUiMeta } from '@/data/gameMeta';
import { useHomeDiscovery } from '@/lib/homeDiscoveryStore';
import { trackCategorySelect } from '@/lib/analytics';
import { Crown } from 'lucide-react';

const CATALOG_PRIORITY_ORDER = [
  'clutch-master',
  'wheelie-bloom',
  'slip-shatter',
  'jelly-bounce',
  'void-feast',
  'tension',
  'belt-sort',
  'project-mender',
  'patang',
  'wildhatch',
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

interface HomeClientProps {
  seoContent?: ReactNode;
  footer?: ReactNode;
}

export default function HomeClient({ seoContent, footer }: HomeClientProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<CatalogFilter>('All');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);

  const { favoriteIds, recentIds } = useHomeDiscovery();

  const orderedCatalogue = useMemo(() => {
    return [...GAMES_CATALOGUE].sort((a, b) => {
      const ia = CATALOG_PRIORITY_ORDER.indexOf(a.id);
      const ib = CATALOG_PRIORITY_ORDER.indexOf(b.id);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }, []);

  // Combined personal list for My Games / Favorites view (Favorites first, then recent play history)
  const myGamesIds = useMemo(() => {
    return Array.from(new Set([...favoriteIds, ...recentIds]));
  }, [favoriteIds, recentIds]);

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orderedCatalogue.filter((g) => {
      const matchesFilter =
        selectedFilter === 'Favorites'
          ? myGamesIds.includes(g.id)
          : gameMatchesFilter(g, selectedFilter, favoriteIds);

      if (!matchesFilter) return false;
      if (!q) return true;

      return (
        g.title.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q) ||
        g.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [orderedCatalogue, searchQuery, selectedFilter, favoriteIds, myGamesIds]);

  // Dynamic game counts derived from GAMES_CATALOGUE (zero hardcoded numbers)
  const gameCounts = useMemo(() => {
    const counts: Record<string, number> = {
      All: GAMES_CATALOGUE.length,
      Daily: GAMES_CATALOGUE.filter((g) => Boolean(getGameUiMeta(g.id)?.hasDailyMode)).length,
      Driving: GAMES_CATALOGUE.filter((g) => gameMatchesFilter(g, 'Driving')).length,
      Favorites: myGamesIds.length,
    };
    GAME_CATEGORIES.forEach((cat) => {
      counts[cat] = GAMES_CATALOGUE.filter((g) => gameMatchesFilter(g, cat)).length;
    });
    return counts;
  }, [myGamesIds.length]);

  const filterList: CatalogFilter[] = useMemo(() => {
    const base: CatalogFilter[] = ['All', 'Arcade', 'Casual', 'Puzzle', 'Relaxing'];
    if (hasDrivingCategoryInCatalogue(GAMES_CATALOGUE)) {
      base.push('Driving');
    }
    base.push('Daily', 'Favorites');
    return base;
  }, []);

  const navSelectedCategory: GameCategory | 'All' =
    selectedFilter === 'Arcade' ||
    selectedFilter === 'Puzzle' ||
    selectedFilter === 'Relaxing' ||
    selectedFilter === 'Casual'
      ? selectedFilter
      : 'All';

  const handleSelectFilter = (filter: CatalogFilter, placement: string) => {
    if (filter !== selectedFilter) {
      trackCategorySelect(filter, placement);
    }
    setSelectedFilter(filter);
  };

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedFilter('All');
  };

  return (
    <div
      id="top"
      className="min-h-screen flex flex-col bg-[#0B0F19] text-[#F1F5F9] pb-[calc(4.25rem+env(safe-area-inset-bottom,0px))] lg:pb-0 overflow-x-clip"
    >
      {/* Unified Sticky SiteHeader (Desktop, Tablet & Mobile) */}
      <Navbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedCategory={navSelectedCategory}
        onCategorySelect={(cat) => setSelectedFilter(cat)}
        mobileMenuOpen={mobileDrawerOpen}
        onToggleMobileMenu={() => setMobileDrawerOpen((v) => !v)}
        accountModalOpen={accountModalOpen}
        onAccountModalOpenChange={setAccountModalOpen}
      />

      {/* Unified App Shell: Collapsible Sidebar (Desktop >=1024px) + Fluid Discovery Canvas */}
      <div className="flex-1 flex w-full max-w-[1920px] mx-auto">
        <DesktopSidebar
          selectedFilter={selectedFilter}
          onSelectFilter={(f) => handleSelectFilter(f, 'sidebar')}
          gameCounts={gameCounts}
        />

        <main className="flex-1 min-w-0 px-3 md:px-5 lg:px-6 pb-8">
          {/* Mobile Search Bar (own compact row cleanly below mobile header per spec) */}
          <div className="md:hidden pt-2.5 pb-0.5">
            <GameSearch
              inputId="tappyard-mobile-search"
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              variant="mobile"
            />
          </div>

          {/* Section 1 & 2 (Desktop & Tablet): Featured Games + Daily Challenge */}
          {!searchQuery && selectedFilter === 'All' && <FeaturedGames />}

          {/* Section 3 (All Viewports): Continue Playing for returning users only */}
          {!searchQuery && selectedFilter === 'All' && (
            <RecentlyPlayed onSeeAll={() => setSelectedFilter('Favorites')} />
          )}

          {/* Section 4, 5 & 6: Free Online Browser Games (H1) -> Single Category Filter Row -> Responsive Game Grid */}
          <section
            id="catalogue"
            aria-label="Free Online Browser Games catalog"
            className="flex flex-col gap-3 pt-3 md:pt-5 scroll-mt-20"
          >
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-2 min-w-0">
                <Crown className="w-5 h-5 text-[#EC4899] shrink-0" />
                <h1 className="typo-h1 text-[19px] md:text-[21px] lg:text-[24px] font-bold text-[#F1F5F9] tracking-tight leading-snug">
                  Free Online Browser Games
                </h1>
              </div>
              <p className="typo-body text-xs sm:text-[13px] text-[#A1AEC2] leading-snug">
                Instant arcade, puzzle, and casual games — no downloads, just play.
              </p>
            </div>

            {/* Single Unified Category Filter Row */}
            <CategoryPills
              filters={filterList}
              selectedFilter={selectedFilter}
              onSelect={(f) => handleSelectFilter(f, 'pills')}
              gameCounts={gameCounts}
            />

            {/* Active Filter / Search Status */}
            {(searchQuery || selectedFilter !== 'All') && (
              <div className="typo-meta flex items-center justify-between gap-3 text-xs text-[#A1AEC2] bg-[#101624] px-3.5 py-2 rounded-xl border border-[#263044]">
                <span className="truncate">
                  Showing <strong className="text-[#EC4899] font-semibold">{filteredGames.length}</strong>{' '}
                  {filteredGames.length === 1 ? 'game' : 'games'}
                  {searchQuery && (
                    <span>
                      {' '}matching &ldquo;<span className="text-[#F1F5F9] font-medium">{searchQuery}</span>&rdquo;
                    </span>
                  )}
                  {selectedFilter !== 'All' && (
                    <span>
                      {' '}in{' '}
                      <span className="text-[#A855F7] font-medium">
                        {getFilterDisplayLabel(selectedFilter)}
                      </span>
                    </span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="typo-button text-[#EC4899] hover:text-pink-300 shrink-0 cursor-pointer text-xs font-semibold"
                >
                  Show All
                </button>
              </div>
            )}

            {/* Responsive Game Grid:
                Mobile (<768px): 2 cols (10px-12px gap)
                Tablet (768-1023px): 3 cols (vertical thumbnail cards)
                Desktop (1024px+): 4 -> 5 -> 6 cols */}
            {filteredGames.length > 0 ? (
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-2.5 sm:gap-3.5 lg:gap-4">
                {filteredGames.map((game, idx) => (
                  <div key={game.id} className="h-full">
                    <GameCard game={game} priority={idx < 6} />
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                variant={selectedFilter === 'Favorites' && !searchQuery ? 'favorites' : 'search'}
                searchQuery={searchQuery}
                onReset={resetFilters}
              />
            )}
          </section>

          {/* Section 7: Preserved Server-Rendered SEO Content */}
          {seoContent}
        </main>
      </div>

      {/* Footer */}
      {footer}

      {/* Mobile & Tablet (<1024px) 4-item Bottom Navigation Bar */}
      <MobileBottomNav
        selectedFilter={selectedFilter}
        profileOpen={accountModalOpen}
        onSelectDiscover={() => handleSelectFilter('All', 'mobile_nav')}
        onSelectDaily={() => handleSelectFilter('Daily', 'mobile_nav')}
        onSelectMyGames={() => handleSelectFilter('Favorites', 'mobile_nav')}
        onOpenProfile={() => setAccountModalOpen(true)}
      />
    </div>
  );
}
