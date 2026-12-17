import Link from 'next/link';
import {
  GAMES_CATALOGUE,
  GAME_CATEGORIES,
  getGamesByCategory,
  type GameCategory,
} from '@/data/games';
import { HOME_FAQS } from '@/data/homeFaqs';
import {
  ArrowRight,
  HelpCircle,
  Smartphone,
  Sparkles,
  Zap,
} from 'lucide-react';

export default function HomeSeoSections() {
  const categoryMeta: Record<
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

  return (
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
              const m = categoryMeta[category];
              return (
                <article
                  key={category}
                  id={m.id}
                  className="scroll-mt-24 flex flex-col gap-2 p-4 rounded-xl bg-[#0B0F19]/65 border border-[#263044]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Link prefetch={false} href={`/category/${category.toLowerCase()}`}>
                      <h3 className={`typo-section-heading text-sm sm:text-base ${m.titleClass} hover:underline`}>
                        {m.heading}
                      </h3>
                    </Link>
                    <Link
                      prefetch={false}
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
                prefetch={false}
                href="/guides/2048-strategy"
                className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#F59E0B]/50 text-[#A1AEC2] hover:text-white transition-colors"
              >
                <span className="font-semibold text-[#F59E0B] block mb-0.5">2048 Strategy Guide</span>
                <span className="text-[11px] text-[#A1AEC2]">Tips, tricks, and corner strategy to win 2048 →</span>
              </Link>
              <Link
                prefetch={false}
                href="/guides/conveyor-sort-tips"
                className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#22D3EE]/50 text-[#A1AEC2] hover:text-white transition-colors"
              >
                <span className="font-semibold text-[#22D3EE] block mb-0.5">Conveyor Sort Tips</span>
                <span className="text-[11px] text-[#A1AEC2]">Perfect Zone combos, waves &amp; Daily Run mastery →</span>
              </Link>
              <Link
                prefetch={false}
                href="/guides/cupcake-2048-strategy"
                className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#EC4899]/50 text-[#A1AEC2] hover:text-white transition-colors"
              >
                <span className="font-semibold text-[#EC4899] block mb-0.5">Cupcake 2048 Strategy</span>
                <span className="text-[11px] text-[#A1AEC2]">Reach the Diamond Crown Cupcake faster →</span>
              </Link>
              <Link
                prefetch={false}
                href="/guides/brick-breaker-tips"
                className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#22D3EE]/50 text-[#A1AEC2] hover:text-white transition-colors"
              >
                <span className="font-semibold text-[#22D3EE] block mb-0.5">Brick Breaker &amp; Ballz Tips</span>
                <span className="text-[11px] text-[#A1AEC2]">Master shallow bank angles &amp; bombs →</span>
              </Link>
              <Link
                prefetch={false}
                href="/guides/jam-out-tips"
                className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#F59E0B]/50 text-[#A1AEC2] hover:text-white transition-colors"
              >
                <span className="font-semibold text-[#F59E0B] block mb-0.5">Jam Out Slide Tips</span>
                <span className="text-[11px] text-[#A1AEC2]">Perimeter scanning &amp; zero-bump 9x12 Daily clears →</span>
              </Link>
              <Link
                prefetch={false}
                href="/guides/patang-kite-fighting-tips"
                className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#F59E0B]/50 text-[#A1AEC2] hover:text-white transition-colors"
              >
                <span className="font-semibold text-[#F59E0B] block mb-0.5">Patang Kite Fighting Tips</span>
                <span className="text-[11px] text-[#A1AEC2]">Green-zone KHEENCH timing &amp; Kai Po Che duels →</span>
              </Link>
              <Link
                prefetch={false}
                href="/guides/uttarayan-kite-festival-guide"
                className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#F59E0B]/50 text-[#A1AEC2] hover:text-white transition-colors"
              >
                <span className="font-semibold text-[#F59E0B] block mb-0.5">Uttarayan Festival Guide</span>
                <span className="text-[11px] text-[#A1AEC2]">Gujarat rooftop kite culture, strings &amp; traditions →</span>
              </Link>
              <Link
                prefetch={false}
                href="/games-like/3d-runner-games"
                className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#22D3EE]/50 text-[#A1AEC2] hover:text-white transition-colors"
              >
                <span className="font-semibold text-[#22D3EE] block mb-0.5">3D Runner Games Online</span>
                <span className="text-[11px] text-[#A1AEC2]">Games like Run 3, Slope &amp; Subway Surfers →</span>
              </Link>
              <Link
                prefetch={false}
                href="/games-like/2048"
                className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#F59E0B]/50 text-[#A1AEC2] hover:text-white transition-colors"
              >
                <span className="font-semibold text-[#F59E0B] block mb-0.5">Games Like 2048</span>
                <span className="text-[11px] text-[#A1AEC2]">Free Neon &amp; Cupcake 2048 puzzle editions →</span>
              </Link>
              <Link
                prefetch={false}
                href="/games-like/conveyor-sort"
                className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#22D3EE]/50 text-[#A1AEC2] hover:text-white transition-colors"
              >
                <span className="font-semibold text-[#22D3EE] block mb-0.5">Games Like Conveyor Sort</span>
                <span className="text-[11px] text-[#A1AEC2]">Fast shape sorting arcade with combos &amp; daily runs →</span>
              </Link>
              <Link
                prefetch={false}
                href="/games-like/brick-breaker"
                className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#22D3EE]/50 text-[#A1AEC2] hover:text-white transition-colors"
              >
                <span className="font-semibold text-[#22D3EE] block mb-0.5">Games Like Brick Breaker</span>
                <span className="text-[11px] text-[#A1AEC2]">Free Ballz-style shooter with lasers &amp; daily seeds →</span>
              </Link>
              <Link
                prefetch={false}
                href="/games-like/hole-io"
                className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#22D3EE]/50 text-[#A1AEC2] hover:text-white transition-colors"
              >
                <span className="font-semibold text-[#22D3EE] block mb-0.5">Games Like Hole.io</span>
                <span className="text-[11px] text-[#A1AEC2]">Devour tiny cities &amp; chain colors in Void Feast →</span>
              </Link>
              <Link
                prefetch={false}
                href="/games-like/slope"
                className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#22D3EE]/50 text-[#A1AEC2] hover:text-white transition-colors"
              >
                <span className="font-semibold text-[#22D3EE] block mb-0.5">Games Like Slope</span>
                <span className="text-[11px] text-[#A1AEC2]">Fast 3D browser runners with zero downloads →</span>
              </Link>
              <Link
                prefetch={false}
                href="/games-like/tetris"
                className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#2DD4BF]/50 text-[#A1AEC2] hover:text-white transition-colors"
              >
                <span className="font-semibold text-[#2DD4BF] block mb-0.5">Games Like Tetris</span>
                <span className="text-[11px] text-[#A1AEC2]">Shape placement &amp; line-clearing brain teasers →</span>
              </Link>
              <Link
                prefetch={false}
                href="/games-like/block-blast"
                className="p-3 rounded-xl bg-[#0B0F19]/65 border border-[#263044] hover:border-[#2DD4BF]/50 text-[#A1AEC2] hover:text-white transition-colors"
              >
                <span className="font-semibold text-[#2DD4BF] block mb-0.5">Games Like Block Blast</span>
                <span className="text-[11px] text-[#A1AEC2]">Free 10x10 block puzzle browser alternative →</span>
              </Link>
              <Link
                prefetch={false}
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
  );
}
