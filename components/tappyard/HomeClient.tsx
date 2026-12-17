'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import Navbar from '@/components/tappyard/Navbar';
import DesktopSidebar from '@/components/tappyard/DesktopSidebar';
import FeaturedGames from '@/components/tappyard/FeaturedGames';
import RecentlyPlayed from '@/components/tappyard/RecentlyPlayed';
import CategoryPills, { type CatalogFilter } from '@/components/tappyard/CategoryPills';
import GameCard from '@/components/tappyard/GameCard';
import GameSearch from '@/components/tappyard/GameSearch';
import MobileBottomNav from '@/components/tappyard/MobileBottomNav';
import EmptyState from '@/components/tappyard/EmptyState';
import Footer from '@/components/tappyard/Footer';
import {
  GAMES_CATALOGUE,
  GAME_CATEGORIES,
  getGamesByCategory,
  type GameCategory,
} from '@/data/games';
import {
  gameMatchesFilter,
  getFilterDisplayLabel,
  hasDrivingCategoryInCatalogue,
} from '@/data/catalogFilters';
import { getGameUiMeta } from '@/data/gameMeta';
import { getRecentGameIds } from '@/lib/highScores';
import { getFavoriteGameIds } from '@/lib/favorites';
import { PROFILE_SYNCED_EVENT } from '@/lib/syncEvents';
import { HOME_FAQS } from '@/data/homeFaqs';
import {
  Zap,
  Smartphone,
  Sparkles,
  HelpCircle,
  ArrowRight,
  Crown,
} from 'lucide-react';

const CATALOG_PRIORITY_ORDER = [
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

export default function HomeClient() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<CatalogFilter>('All');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<string[]>([]);
  const [recentIds, setRecentIds] = useState<string[]>([]);

  useEffect(() => {
    const syncDiscovery = () => {
      setFavoriteIds(getFavoriteGameIds());
      setRecentIds(getRecentGameIds());
    };

    syncDiscovery();
    window.addEventListener(PROFILE_SYNCED_EVENT, syncDiscovery);
    return () => {
      window.removeEventListener(PROFILE_SYNCED_EVENT, syncDiscovery);
    };
  }, []);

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
          onSelectFilter={setSelectedFilter}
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
              onSelect={setSelectedFilter}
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
                {filteredGames.map((game) => (
                  <div key={game.id} className="h-full">
                    <GameCard game={game} />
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

          {/* Section 7: Preserved SEO Platform Information, Genre Links, Guides & FAQs */}
          <section
            id="faq"
            className="typo-body mt-8 pt-8 border-t border-[#263044] text-[#A1AEC2] text-xs sm:text-sm scroll-mt-20"
          >
            <div className="flex flex-col gap-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
                <div className="p-4 lg:p-5 rounded-xl bg-[#101624] border border-[#263044] flex flex-col gap-2">
                  <div className="w-9 h-9 rounded-lg bg-[#F59E0B]/10 border border-[#F59E0B]/25 flex items-center justify-center">
                    <Zap className="w-5 h-5 text-[#F59E0B]" />
                  </div>
                  <h2 className="typo-section-heading text-sm sm:text-base text-[#F1F5F9]">
                    Instant Play (No Download)
                  </h2>
                  <p className="leading-relaxed">
                    Zero waiting time and zero app store downloads. All TAPPYARD games run immediately in your browser via HTML5, Canvas, and WebGL with 0 kB external asset overhead.
                  </p>
                </div>

                <div className="p-4 lg:p-5 rounded-xl bg-[#101624] border border-[#263044] flex flex-col gap-2">
                  <div className="w-9 h-9 rounded-lg bg-[#22D3EE]/10 border border-[#22D3EE]/25 flex items-center justify-center">
                    <Smartphone className="w-5 h-5 text-[#22D3EE]" />
                  </div>
                  <h2 className="typo-section-heading text-sm sm:text-base text-[#F1F5F9]">
                    Mobile &amp; Desktop Ready
                  </h2>
                  <p className="leading-relaxed">
                    Silky 60fps gameplay with responsive touch swipe controls on iPhone, iPad, and Android, as well as mouse and keyboard controls on desktop PC and Mac.
                  </p>
                </div>

                <div className="p-4 lg:p-5 rounded-xl bg-[#101624] border border-[#263044] flex flex-col gap-2">
                  <div className="w-9 h-9 rounded-lg bg-[#EC4899]/10 border border-[#EC4899]/25 flex items-center justify-center">
                    <Sparkles className="w-5 h-5 text-[#EC4899]" />
                  </div>
                  <h2 className="typo-section-heading text-sm sm:text-base text-[#F1F5F9]">
                    100% Free &amp; Unblocked
                  </h2>
                  <p className="leading-relaxed">
                    Play completely free browser games online with no subscriptions, accounts, or paywalls. Accessible over secure HTTPS for quick casual gaming breaks anywhere.
                  </p>
                </div>
              </div>

              <div className="p-4 sm:p-6 rounded-xl bg-[#101624] border border-[#263044] flex flex-col gap-6">
                <div className="flex flex-col gap-2.5">
                  <h2 className="typo-section-heading text-lg sm:text-xl lg:text-2xl text-[#F1F5F9] font-bold tracking-tight">
                    Play Instant HTML5 Games on Desktop &amp; Mobile
                  </h2>
                  <p className="typo-body text-xs sm:text-sm text-[#A1AEC2] leading-relaxed">
                    Welcome to TAPPYARD, the destination for free browser games you can enjoy instantly on any device.
                    If you are looking for fun games to play online without downloading software or installing apps, our
                    library runs natively in your browser using HTML5 Canvas and WebGL technology. Jump into fast-paced
                    arcade runners, 1-tap reflex games, manual 3D driving, number merges, shape sorting, and spatial puzzles across mobile
                    browsers on iOS and Android as well as desktop computers. Explore all {GAMES_CATALOGUE.length} original browser games across our {GAME_CATEGORIES.length} genres below:
                  </p>
                </div>

                {/* Server-rendered crawlable Genre Sections */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  {GAME_CATEGORIES.map((category) => {
                    const gamesInGenre = getGamesByCategory(category);
                    const meta: Record<
                      GameCategory,
                      {
                        id: string;
                        heading: string;
                        description: string;
                        titleClass: string;
                        badgeClass: string;
                        btnClass: string;
                      }
                    > = {
                      Arcade: {
                        id: 'arcade-runners',
                        heading: 'Arcade, Brick Breaker & City Eater Games',
                        description:
                          'Swallow tiny cities in Void Feast, master clutch launches in Clutch Master, or shatter hazards in Slip Shatter with daily challenges.',
                        titleClass: 'text-[#22D3EE]',
                        badgeClass: 'text-[#22D3EE] bg-[#0B0F19] border-[#22D3EE]/35',
                        btnClass: 'bg-[#141B2B] hover:bg-[#1a243a] border-[#22D3EE]/30',
                      },
                      Puzzle: {
                        id: 'puzzle-games',
                        heading: 'Brain & Math Puzzles',
                        description:
                          'Slide matching number and dessert tiles across 4x4 matrices, listen to harmonic merge chimes, and plan ahead to reach 2048.',
                        titleClass: 'text-[#F59E0B]',
                        badgeClass: 'text-[#F59E0B] bg-[#0B0F19] border-[#F59E0B]/35',
                        btnClass: 'bg-[#141B2B] hover:bg-[#1a243a] border-[#F59E0B]/30',
                      },
                      Relaxing: {
                        id: 'relaxing-games',
                        heading: 'Relaxing Stress Relief Games',
                        description:
                          'Enjoy soothing 10x10 geometric polyomino block puzzles with zero timers, acoustic chimes, and satisfying full line clears.',
                        titleClass: 'text-[#2DD4BF]',
                        badgeClass: 'text-[#2DD4BF] bg-[#0B0F19] border-[#2DD4BF]/35',
                        btnClass: 'bg-[#141B2B] hover:bg-[#1a243a] border-[#2DD4BF]/30',
                      },
                      Casual: {
                        id: 'reflex-games',
                        heading: '1-Tap Reflex & Sorting Games',
                        description:
                          'Test your timing in rapid conveyor belt shape sorting or neon tunnel flight! Chain Perfect Zone combos or dodge laser gates.',
                        titleClass: 'text-[#A855F7]',
                        badgeClass: 'text-[#A855F7] bg-[#0B0F19] border-[#A855F7]/35',
                        btnClass: 'bg-[#141B2B] hover:bg-[#1a243a] border-[#A855F7]/30',
                      },
                    };
                    const m = meta[category];
                    return (
                      <article
                        key={category}
                        id={m.id}
                        className="scroll-mt-24 flex flex-col gap-2 p-4 rounded-xl bg-[#0B0F19]/65 border border-[#263044]"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Link href={`/category/${category.toLowerCase()}`}>
                            <h3 className={`typo-section-heading text-sm sm:text-base ${m.titleClass} hover:underline`}>
                              {m.heading}
                            </h3>
                          </Link>
                          <Link
                            href={`/category/${category.toLowerCase()}`}
                            className={`typo-label text-[10px] px-2 py-0.5 rounded-full border ${m.badgeClass}`}
                          >
                            {category}
                          </Link>
                        </div>
                        <p className="typo-body text-[#A1AEC2] text-xs leading-relaxed">
                          {m.description}
                        </p>
                        <div className="pt-2 mt-auto flex flex-wrap items-center gap-2">
                          {gamesInGenre.map((game) => (
                            <Link
                              key={game.id}
                              href={game.route}
                              className={`typo-button text-xs text-[#F1F5F9] border px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1.5 transition-colors ${m.btnClass}`}
                            >
                              <span>{game.title}</span>
                              <ArrowRight className="w-3 h-3" />
                            </Link>
                          ))}
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Game Strategy Guides & Similar Games */}
                <div className="pt-4 border-t border-[#263044] flex flex-col gap-3">
                  <h3 className="typo-section-heading text-sm sm:text-base text-[#F1F5F9]">
                    Game Strategy Guides &amp; Similar Games
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                    <Link
                      href="/guides/2048-strategy"
                      className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#F59E0B]/50 text-[#A1AEC2] hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-[#F59E0B] block mb-0.5">2048 Strategy Guide</span>
                      <span className="text-[11px] text-[#A1AEC2]">Tips, tricks, and corner strategy to win 2048 →</span>
                    </Link>
                    <Link
                      href="/guides/conveyor-sort-tips"
                      className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#22D3EE]/50 text-[#A1AEC2] hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-[#22D3EE] block mb-0.5">Conveyor Sort Tips</span>
                      <span className="text-[11px] text-[#A1AEC2]">Perfect Zone combos, waves &amp; Daily Run mastery →</span>
                    </Link>
                    <Link
                      href="/guides/cupcake-2048-strategy"
                      className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#EC4899]/50 text-[#A1AEC2] hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-[#EC4899] block mb-0.5">Cupcake 2048 Strategy</span>
                      <span className="text-[11px] text-[#A1AEC2]">Reach the Diamond Crown Cupcake faster →</span>
                    </Link>
                    <Link
                      href="/guides/brick-breaker-tips"
                      className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#22D3EE]/50 text-[#A1AEC2] hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-[#22D3EE] block mb-0.5">Brick Breaker &amp; Ballz Tips</span>
                      <span className="text-[11px] text-[#A1AEC2]">Master shallow bank angles &amp; bombs →</span>
                    </Link>
                    <Link
                      href="/guides/jam-out-tips"
                      className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#F59E0B]/50 text-[#A1AEC2] hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-[#F59E0B] block mb-0.5">Jam Out Slide Tips</span>
                      <span className="text-[11px] text-[#A1AEC2]">Perimeter scanning &amp; zero-bump 9x12 Daily clears →</span>
                    </Link>
                    <Link
                      href="/guides/patang-kite-fighting-tips"
                      className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#F59E0B]/50 text-[#A1AEC2] hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-[#F59E0B] block mb-0.5">Patang Kite Fighting Tips</span>
                      <span className="text-[11px] text-[#A1AEC2]">Green-zone KHEENCH timing &amp; Kai Po Che duels →</span>
                    </Link>
                    <Link
                      href="/guides/uttarayan-kite-festival-guide"
                      className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#F59E0B]/50 text-[#A1AEC2] hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-[#F59E0B] block mb-0.5">Uttarayan Festival Guide</span>
                      <span className="text-[11px] text-[#A1AEC2]">Gujarat rooftop kite culture, strings &amp; traditions →</span>
                    </Link>
                    <Link
                      href="/games-like/3d-runner-games"
                      className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#22D3EE]/50 text-[#A1AEC2] hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-[#22D3EE] block mb-0.5">3D Runner Games Online</span>
                      <span className="text-[11px] text-[#A1AEC2]">Games like Run 3, Slope &amp; Subway Surfers →</span>
                    </Link>
                    <Link
                      href="/games-like/2048"
                      className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#F59E0B]/50 text-[#A1AEC2] hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-[#F59E0B] block mb-0.5">Games Like 2048</span>
                      <span className="text-[11px] text-[#A1AEC2]">Free Neon &amp; Cupcake 2048 puzzle editions →</span>
                    </Link>
                    <Link
                      href="/games-like/conveyor-sort"
                      className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#22D3EE]/50 text-[#A1AEC2] hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-[#22D3EE] block mb-0.5">Games Like Conveyor Sort</span>
                      <span className="text-[11px] text-[#A1AEC2]">Fast shape sorting arcade with combos &amp; daily runs →</span>
                    </Link>
                    <Link
                      href="/games-like/brick-breaker"
                      className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#22D3EE]/50 text-[#A1AEC2] hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-[#22D3EE] block mb-0.5">Games Like Brick Breaker</span>
                      <span className="text-[11px] text-[#A1AEC2]">Free Ballz-style shooter with lasers &amp; daily seeds →</span>
                    </Link>
                    <Link
                      href="/games-like/hole-io"
                      className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#22D3EE]/50 text-[#A1AEC2] hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-[#22D3EE] block mb-0.5">Games Like Hole.io</span>
                      <span className="text-[11px] text-[#A1AEC2]">Devour tiny cities &amp; chain colors in Void Feast →</span>
                    </Link>
                    <Link
                      href="/games-like/slope"
                      className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#22D3EE]/50 text-[#A1AEC2] hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-[#22D3EE] block mb-0.5">Games Like Slope</span>
                      <span className="text-[11px] text-[#A1AEC2]">Fast 3D browser runners with zero downloads →</span>
                    </Link>
                    <Link
                      href="/games-like/tetris"
                      className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#2DD4BF]/50 text-[#A1AEC2] hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-[#2DD4BF] block mb-0.5">Games Like Tetris</span>
                      <span className="text-[11px] text-[#A1AEC2]">Shape placement &amp; line-clearing brain teasers →</span>
                    </Link>
                    <Link
                      href="/games-like/block-blast"
                      className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#2DD4BF]/50 text-[#A1AEC2] hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-[#2DD4BF] block mb-0.5">Games Like Block Blast</span>
                      <span className="text-[11px] text-[#A1AEC2]">Free 10x10 block puzzle browser alternative →</span>
                    </Link>
                    <Link
                      href="/games-like/flappy-bird"
                      className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#A855F7]/50 text-[#A1AEC2] hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-[#A855F7] block mb-0.5">Games Like Flappy Bird</span>
                      <span className="text-[11px] text-[#A1AEC2]">Free 1-tap neon reflex flight game with shields →</span>
                    </Link>
                  </div>
                </div>
              </div>

              <div className="p-4 sm:p-6 rounded-xl bg-[#101624] border border-[#263044] flex flex-col gap-4">
                <h2 className="typo-section-heading text-base sm:text-lg text-[#F1F5F9] flex items-center gap-2">
                  <HelpCircle className="w-5 h-5 text-[#EC4899]" />
                  <span>Frequently Asked Questions</span>
                </h2>
                <div className="space-y-3">
                  {HOME_FAQS.map((faq, idx) => (
                    <div key={idx} className="p-4 rounded-xl bg-[#0B0F19]/65 border border-[#263044]">
                      <h3 className="typo-section-heading text-[#F1F5F9] text-xs sm:text-sm">
                        {faq.question}
                      </h3>
                      <p className="mt-1.5 text-[#A1AEC2] text-xs leading-relaxed">
                        {faq.answer}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        </main>
      </div>

      {/* Footer */}
      <Footer />

      {/* Mobile & Tablet (<1024px) 4-item Bottom Navigation Bar */}
      <MobileBottomNav
        selectedFilter={selectedFilter}
        profileOpen={accountModalOpen}
        onSelectDiscover={() => setSelectedFilter('All')}
        onSelectDaily={() => setSelectedFilter('Daily')}
        onSelectMyGames={() => setSelectedFilter('Favorites')}
        onOpenProfile={() => setAccountModalOpen(true)}
      />
    </div>
  );
}
