'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import Navbar from '@/components/tappyard/Navbar';
import HotGamesRow from '@/components/tappyard/HotGamesRow';
import HeroFeatured from '@/components/tappyard/HeroFeatured';
import CategoryPills, { type CatalogFilter } from '@/components/tappyard/CategoryPills';
import GameCard from '@/components/tappyard/GameCard';
import RecentlyPlayed from '@/components/tappyard/RecentlyPlayed';
import MobileBottomNav, { type MobileNavTab } from '@/components/tappyard/MobileBottomNav';
import Footer from '@/components/tappyard/Footer';
import {
  GAMES_CATALOGUE,
  GAME_CATEGORIES,
  getGamesByCategory,
  type GameCategory,
  type GameItem,
} from '@/data/games';
import { getGameUiMeta } from '@/data/gameMeta';
import { getRecentGameIds } from '@/lib/highScores';
import { PROFILE_SYNCED_EVENT } from '@/lib/syncEvents';
import { HOME_FAQS } from '@/data/homeFaqs';
import {
  Gamepad2,
  SearchX,
  Zap,
  Smartphone,
  Sparkles,
  HelpCircle,
  Flame,
  ArrowRight,
  Clock,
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
];

export default function HomeClient() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<CatalogFilter>('All');
  const [activeMobileTab, setActiveMobileTab] = useState<MobileNavTab>('home');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [lastRecentGame, setLastRecentGame] = useState<GameItem | null>(null);

  useEffect(() => {
    const syncDiscovery = () => {
      const recent = getRecentGameIds();
      if (recent.length > 0) {
        setLastRecentGame(GAMES_CATALOGUE.find((g) => g.id === recent[0]) || null);
      } else {
        setLastRecentGame(null);
      }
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

  // Filtered games
  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orderedCatalogue.filter((g) => {
      const matchesFilter =
        selectedFilter === 'All'
          ? true
          : selectedFilter === 'Daily'
            ? Boolean(getGameUiMeta(g.id)?.hasDailyMode)
            : g.category === selectedFilter || Boolean(g.secondaryCategories?.includes(selectedFilter));

      if (!matchesFilter) return false;
      if (!q) return true;

      return (
        g.title.toLowerCase().includes(q) ||
        g.description.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q) ||
        g.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [orderedCatalogue, searchQuery, selectedFilter]);

  // Game counts for discovery filter pills
  const gameCounts = useMemo(() => {
    const counts: Record<string, number> = {
      All: GAMES_CATALOGUE.length,
      Daily: GAMES_CATALOGUE.filter((g) => Boolean(getGameUiMeta(g.id)?.hasDailyMode)).length,
    };
    GAME_CATEGORIES.forEach((cat) => {
      counts[cat] = GAMES_CATALOGUE.filter(
        (g) => g.category === cat || Boolean(g.secondaryCategories?.includes(cat))
      ).length;
    });
    return counts;
  }, []);

  const navSelectedCategory: GameCategory | 'All' =
    selectedFilter === 'Daily' ? 'All' : selectedFilter;

  const filterList: CatalogFilter[] = [
    'All',
    'Daily',
    ...GAME_CATEGORIES,
  ];

  return (
    <div id="top" className="min-h-screen flex flex-col bg-[#090d16] text-slate-100 pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] md:pb-0 overflow-x-hidden">
      {/* Navigation */}
      <Navbar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        selectedCategory={navSelectedCategory}
        onCategorySelect={(cat) => setSelectedFilter(cat)}
        mobileMenuOpen={mobileDrawerOpen}
        onToggleMobileMenu={() => setMobileDrawerOpen(!mobileDrawerOpen)}
      />

      <main className="flex-1">

        {/* Quick-Launch Stories Dock */}
        {!searchQuery && <HotGamesRow />}

        {/* Featured Bento Spotlight (only when browsing All without search) */}
        {!searchQuery && selectedFilter === 'All' && <HeroFeatured />}

        {/* Games Catalogue Section */}
        <section id="catalogue" className="flex flex-col gap-3.5 sm:gap-4 scroll-mt-20 container xl:px-5 px-3 sm:px-4 pt-3.5 sm:pt-5">
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="typo-label inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] uppercase tracking-wider bg-pink-500/15 text-pink-400 border border-pink-500/30">
                    <Flame className="w-3 h-3 text-pink-400" />
                    Curated Arcade
                  </span>
                  {lastRecentGame && (
                    <Link
                      href={lastRecentGame.route}
                      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 transition-colors"
                    >
                      <Clock className="w-3 h-3" />
                      <span>Resume {lastRecentGame.title}</span>
                      <ArrowRight className="w-3 h-3" />
                    </Link>
                  )}
                </div>
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 mt-1">
                  <h1 className="typo-section-heading text-xl sm:text-2xl text-white flex items-center gap-2">
                    <Gamepad2 className="w-5 h-5 sm:w-6 sm:h-6 text-pink-500 shrink-0" />
                    <span>Free Online Browser Games</span>
                  </h1>
                  <p className="typo-body text-xs sm:text-sm text-slate-400">
                    Instant arcade, daily challenge, and puzzle games built to run cleanly with zero downloads.
                  </p>
                </div>
              </div>
            </div>

            {/* Discovery & Category Filter Pills (Full width row prevents title squeeze on 1280px laptops) */}
            <CategoryPills
              filters={filterList}
              selectedFilter={selectedFilter}
              onSelect={setSelectedFilter}
              gameCounts={gameCounts}
            />
          </div>

          {/* Active Search / Filter Status */}
          {(searchQuery || selectedFilter !== 'All') && (
            <div className="typo-meta flex items-center justify-between text-xs text-slate-400 bg-slate-900/90 px-4 py-2.5 rounded-xl border border-slate-800 shadow-sm">
              <span className="truncate">
                Showing <strong className="text-pink-400 font-semibold">{filteredGames.length}</strong> {filteredGames.length === 1 ? 'game' : 'games'}
                {searchQuery && (
                  <span> matching &ldquo;<span className="text-white font-medium">{searchQuery}</span>&rdquo;</span>
                )}
                {selectedFilter !== 'All' && (
                  <span> in <span className="text-purple-400 font-medium">{selectedFilter}</span></span>
                )}
              </span>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedFilter('All');
                }}
                className="typo-button text-pink-400 hover:text-pink-300 ml-3 shrink-0 cursor-pointer text-xs"
              >
                Reset Filters
              </button>
            </div>
          )}

          {/* Symmetrical Discovery Grid: 2x4 on mobile, 3-col on tablet, balanced 4x2 on desktop */}
          {filteredGames.length > 0 ? (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-5">
              {filteredGames.map((game, idx) => (
                <div
                  key={game.id}
                  className="animate-fadeInUp h-full"
                  style={{ animationDelay: `${idx * 45}ms` }}
                >
                  <GameCard game={game} />
                </div>
              ))}
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-14 px-4 text-center rounded-3xl bg-slate-900/50 border border-slate-800">
              <div className="w-14 h-14 rounded-full bg-slate-800/80 flex items-center justify-center mb-3 text-slate-400">
                <SearchX className="w-7 h-7" />
              </div>
              <h3 className="typo-section-heading text-base text-white mb-1">
                No games found
              </h3>
              <p className="typo-body text-xs text-slate-400 max-w-xs mb-4">
                No games match &ldquo;{searchQuery}&rdquo;. Try another keyword or clear filters.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedFilter('All');
                }}
                className="typo-button px-5 py-2.5 rounded-xl text-xs text-white bg-pink-500 hover:bg-pink-400 transition-colors cursor-pointer shadow-md shadow-pink-500/20"
              >
                Show All Games
              </button>
            </div>
          )}
        </section>

        {/* Continue Playing Strip */}
        {!searchQuery && <RecentlyPlayed />}

        {/* SEO Information & FAQ Section for Search Engines & Users */}
        <section id="faq" className="typo-body mt-8 mb-8 pt-8 border-t border-slate-800/80 text-slate-400 text-xs sm:text-sm scroll-mt-20">
          <div className="container xl:px-5 px-4">
            <div className="flex flex-col gap-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
                <div className="p-4 lg:p-5 rounded-xl bg-slate-900/40 border border-slate-800/70 hover:border-slate-700/80 transition-colors flex flex-col gap-2.5 shadow-sm">
                  <div className="w-9 h-9 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
                    <Zap className="w-5 h-5 text-amber-400" />
                  </div>
                  <h3 className="typo-section-heading text-sm sm:text-base text-white">
                    Instant Play (No Download)
                  </h3>
                  <p className="leading-relaxed">
                    Zero waiting time and zero app store downloads. All TAPPYARD games run immediately in your browser via HTML5, Canvas, and WebGL with 0 kB external asset overhead.
                  </p>
                </div>

                <div className="p-4 lg:p-5 rounded-xl bg-slate-900/40 border border-slate-800/70 hover:border-slate-700/80 transition-colors flex flex-col gap-2.5 shadow-sm">
                  <div className="w-9 h-9 rounded-lg bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center">
                    <Smartphone className="w-5 h-5 text-cyan-400" />
                  </div>
                  <h3 className="typo-section-heading text-sm sm:text-base text-white">
                    Mobile & Desktop Ready
                  </h3>
                  <p className="leading-relaxed">
                    Silky 60fps gameplay with responsive touch swipe controls on iPhone, iPad, and Android, as well as mouse and keyboard controls on desktop PC and Mac.
                  </p>
                </div>

                <div className="p-4 lg:p-5 rounded-xl bg-slate-900/40 border border-slate-800/70 hover:border-slate-700/80 transition-colors flex flex-col gap-2.5 shadow-sm">
                  <div className="w-9 h-9 rounded-lg bg-pink-500/10 border border-pink-500/20 flex items-center justify-center">
                    <Sparkles className="w-5 h-5 text-pink-400" />
                  </div>
                  <h3 className="typo-section-heading text-sm sm:text-base text-white">
                    100% Free & Unblocked
                  </h3>
                  <p className="leading-relaxed">
                    Play completely free browser games online with no subscriptions, accounts, or paywalls. Accessible over secure HTTPS for quick casual gaming breaks anywhere.
                  </p>
                </div>
              </div>
              <div className="p-4 sm:p-6 rounded-xl bg-slate-900/30 border border-slate-800/70 flex flex-col gap-6">
                <div className="flex flex-col gap-3">
                  <h2 className="typo-h1 text-xl sm:text-2xl lg:text-3xl text-white font-bold tracking-tight">
                    Play Instant HTML5 Games on Desktop &amp; Mobile
                  </h2>
                  <p className="typo-body text-xs sm:text-sm text-slate-300 leading-relaxed">
                    Welcome to TAPPYARD, the destination for free browser games you can enjoy instantly on any device.
                    If you are looking for fun games to play online without downloading software or installing apps, our
                    library runs natively in your browser using HTML5 Canvas and WebGL technology. Jump into fast-paced
                    arcade runners, 1-tap reflex games, number merges, shape sorting, and spatial puzzles across mobile
                    browsers on iOS and Android as well as desktop computers. Experience instant play with zero waiting
                    time, zero storage footprint, and complete freedom to play anytime. Explore all {GAMES_CATALOGUE.length} original browser games across our {GAME_CATEGORIES.length} genres below:
                  </p>
                </div>

                {/* In-page Genre Sections driven directly from catalogue data */}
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
                        borderClass: string;
                        badgeClass: string;
                        btnClass: string;
                      }
                    > = {
                      Arcade: {
                        id: 'arcade-runners',
                        heading: 'Arcade, Brick Breaker & City Eater Games',
                        description:
                          'Swallow tiny cities in Void Feast, fire ricochet orb streams in Neon Ricochet, or leap 3D neon canyon runways with daily challenges.',
                        titleClass: 'text-cyan-300',
                        borderClass: 'hover:border-cyan-500/40',
                        badgeClass: 'text-cyan-400 bg-cyan-950/60 border-cyan-500/30',
                        btnClass: 'bg-cyan-500/20 hover:bg-cyan-500/30 border-cyan-400/40',
                      },
                      Puzzle: {
                        id: 'puzzle-games',
                        heading: 'Brain & Math Puzzles',
                        description:
                          'Slide matching number and dessert tiles across 4x4 matrices, listen to harmonic merge chimes, and plan ahead to reach 2048.',
                        titleClass: 'text-amber-300',
                        borderClass: 'hover:border-amber-500/40',
                        badgeClass: 'text-amber-400 bg-amber-950/60 border-amber-500/30',
                        btnClass: 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/40',
                      },
                      Relaxing: {
                        id: 'relaxing-games',
                        heading: 'Relaxing Stress Relief Games',
                        description:
                          'Enjoy soothing 10x10 geometric polyomino block puzzles with zero timers, acoustic chimes, and satisfying full line clears.',
                        titleClass: 'text-teal-300',
                        borderClass: 'hover:border-teal-500/40',
                        badgeClass: 'text-teal-400 bg-teal-950/60 border-teal-500/30',
                        btnClass: 'bg-teal-500/20 hover:bg-teal-500/30 border-teal-400/40',
                      },
                      Casual: {
                        id: 'reflex-games',
                        heading: '1-Tap Reflex & Sorting Games',
                        description:
                          'Test your timing in rapid conveyor belt shape sorting or neon tunnel flight! Chain Perfect Zone combos or dodge laser gates.',
                        titleClass: 'text-purple-300',
                        borderClass: 'hover:border-purple-500/40',
                        badgeClass: 'text-purple-400 bg-purple-950/60 border-purple-500/30',
                        btnClass: 'bg-purple-500/20 hover:bg-purple-500/30 border-purple-400/40',
                      },
                    };
                    const m = meta[category];
                    return (
                      <article
                        key={category}
                        id={m.id}
                        className={`scroll-mt-24 flex flex-col gap-2 p-4 rounded-xl bg-slate-950/50 border border-slate-800/60 ${m.borderClass} transition-colors`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Link href={`/category/${category.toLowerCase()}`}>
                            <h2 className={`typo-section-heading text-sm sm:text-base ${m.titleClass} hover:underline`}>
                              {m.heading}
                            </h2>
                          </Link>
                          <Link
                            href={`/category/${category.toLowerCase()}`}
                            className={`typo-label text-[10px] px-2 py-0.5 rounded-full border ${m.badgeClass}`}
                          >
                            {category}
                          </Link>
                        </div>
                        <p className="typo-body text-slate-300 text-xs leading-relaxed">
                          {m.description}
                        </p>
                        <div className="pt-2 mt-auto flex flex-wrap items-center gap-2">
                          {gamesInGenre.map((game) => (
                            <Link
                              key={game.id}
                              href={game.route}
                              className={`typo-button text-xs text-white border px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 transition-colors ${m.btnClass}`}
                            >
                              <span>{game.title}</span>
                              <ArrowRight className="w-3.5 h-3.5" />
                            </Link>
                          ))}
                        </div>
                      </article>
                    );
                  })}
                </div>

                {/* Game Guides & Similar Games Section */}
                <div className="pt-4 border-t border-slate-800/80 flex flex-col gap-3">
                  <h3 className="typo-section-heading text-sm sm:text-base text-white">
                    Game Strategy Guides &amp; Similar Games
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                    <Link
                      href="/guides/2048-strategy"
                      className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/80 hover:border-amber-500/40 text-slate-300 hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-amber-300 block mb-0.5">2048 Strategy Guide</span>
                      <span className="text-[11px] text-slate-400">Tips, tricks, and the corner strategy to win 2048 →</span>
                    </Link>
                    <Link
                      href="/guides/conveyor-sort-tips"
                      className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/80 hover:border-sky-500/40 text-slate-300 hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-sky-300 block mb-0.5">Conveyor Sort Tips</span>
                      <span className="text-[11px] text-slate-400">Perfect Zone combos, waves &amp; Daily Run mastery →</span>
                    </Link>
                    <Link
                      href="/guides/cupcake-2048-strategy"
                      className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/80 hover:border-pink-500/40 text-slate-300 hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-pink-300 block mb-0.5">Cupcake 2048 Strategy</span>
                      <span className="text-[11px] text-slate-400">Reach the Diamond Crown Cupcake faster →</span>
                    </Link>
                    <Link
                      href="/guides/brick-breaker-tips"
                      className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/80 hover:border-cyan-500/40 text-slate-300 hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-cyan-300 block mb-0.5">Brick Breaker &amp; Ballz Tips</span>
                      <span className="text-[11px] text-slate-400">Master shallow bank angles &amp; bombs →</span>
                    </Link>
                    <Link
                      href="/guides/jam-out-tips"
                      className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/80 hover:border-amber-400/40 text-slate-300 hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-amber-300 block mb-0.5">Jam Out Slide Tips</span>
                      <span className="text-[11px] text-slate-400">Perimeter scanning &amp; zero-bump 9x12 Daily clears →</span>
                    </Link>
                    <Link
                      href="/guides/patang-kite-fighting-tips"
                      className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/80 hover:border-orange-400/40 text-slate-300 hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-orange-300 block mb-0.5">Patang Kite Fighting Tips</span>
                      <span className="text-[11px] text-slate-400">Green-zone KHEENCH timing &amp; Kai Po Che duels →</span>
                    </Link>
                    <Link
                      href="/guides/uttarayan-kite-festival-guide"
                      className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/80 hover:border-amber-400/40 text-slate-300 hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-amber-300 block mb-0.5">Uttarayan Festival Guide</span>
                      <span className="text-[11px] text-slate-400">Gujarat rooftop kite culture, strings &amp; traditions →</span>
                    </Link>
                    <Link
                      href="/games-like/3d-runner-games"
                      className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/80 hover:border-cyan-400/40 text-slate-300 hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-cyan-300 block mb-0.5">3D Runner Games Online</span>
                      <span className="text-[11px] text-slate-400">Games like Run 3, Slope &amp; Subway Surfers →</span>
                    </Link>
                    <Link
                      href="/games-like/2048"
                      className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/80 hover:border-amber-500/40 text-slate-300 hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-amber-300 block mb-0.5">Games Like 2048</span>
                      <span className="text-[11px] text-slate-400">Free Neon &amp; Cupcake 2048 puzzle editions →</span>
                    </Link>
                    <Link
                      href="/games-like/conveyor-sort"
                      className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/80 hover:border-sky-500/40 text-slate-300 hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-sky-300 block mb-0.5">Games Like Conveyor Sort</span>
                      <span className="text-[11px] text-slate-400">Fast shape sorting arcade with combos &amp; daily runs →</span>
                    </Link>
                    <Link
                      href="/games-like/brick-breaker"
                      className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/80 hover:border-cyan-500/40 text-slate-300 hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-cyan-300 block mb-0.5">Games Like Brick Breaker</span>
                      <span className="text-[11px] text-slate-400">Free Ballz-style shooter with lasers &amp; daily seeds →</span>
                    </Link>
                    <Link
                      href="/games-like/hole-io"
                      className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/80 hover:border-sky-400/40 text-slate-300 hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-sky-300 block mb-0.5">Games Like Hole.io</span>
                      <span className="text-[11px] text-slate-400">Devour tiny cities &amp; chain colors in Void Feast →</span>
                    </Link>
                    <Link
                      href="/games-like/slope"
                      className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/80 hover:border-cyan-500/40 text-slate-300 hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-cyan-300 block mb-0.5">Games Like Slope</span>
                      <span className="text-[11px] text-slate-400">Fast 3D browser runners with zero downloads →</span>
                    </Link>
                    <Link
                      href="/games-like/tetris"
                      className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/80 hover:border-teal-500/40 text-slate-300 hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-teal-300 block mb-0.5">Games Like Tetris</span>
                      <span className="text-[11px] text-slate-400">Shape placement &amp; line-clearing brain teasers →</span>
                    </Link>
                    <Link
                      href="/games-like/block-blast"
                      className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/80 hover:border-teal-500/40 text-slate-300 hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-teal-300 block mb-0.5">Games Like Block Blast</span>
                      <span className="text-[11px] text-slate-400">Free 10x10 block puzzle browser alternative →</span>
                    </Link>
                    <Link
                      href="/games-like/flappy-bird"
                      className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/80 hover:border-purple-500/40 text-slate-300 hover:text-white transition-colors"
                    >
                      <span className="font-semibold text-purple-300 block mb-0.5">Games Like Flappy Bird</span>
                      <span className="text-[11px] text-slate-400">Free 1-tap neon reflex flight game with shields →</span>
                    </Link>
                  </div>
                </div>
              </div>
              <div className="p-4 sm:p-6 rounded-xl bg-slate-900/30 border border-slate-800/70 flex flex-col gap-4">
                <h2 className="typo-section-heading text-base sm:text-lg text-white flex items-center gap-2">
                  <HelpCircle className="w-5 h-5 text-pink-400" />
                  <span>Frequently Asked Questions</span>
                </h2>
                <div className="space-y-3">
                  {HOME_FAQS.map((faq, idx) => (
                    <div key={idx} className="p-4 rounded-xl bg-slate-950/50 border border-slate-800/50">
                      <h3 className="typo-section-heading text-white text-xs sm:text-sm">
                        {faq.question}
                      </h3>
                      <p className="mt-1.5 text-slate-400 text-xs leading-relaxed">
                        {faq.answer}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

      </main>

      {/* Footer */}
      <Footer />

      {/* Mobile Bottom Navigation Bar */}
      <MobileBottomNav
        activeTab={activeMobileTab}
        selectedFilter={selectedFilter}
        onSelectTab={(tab) => {
          setActiveMobileTab(tab);
          if (tab === 'daily') {
            setSelectedFilter('Daily');
          } else {
            setSelectedFilter('All');
          }
        }}
        onOpenMenu={() => setMobileDrawerOpen(true)}
      />
    </div>
  );
}
