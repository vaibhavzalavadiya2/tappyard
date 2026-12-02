import type { Metadata } from 'next';
import Link from 'next/link';
import ContentArticleShell from '@/components/tappyard/ContentArticleShell';
import { SITE_URL } from '@/data/homeFaqs';
import { CheckCircle2, Sparkles } from 'lucide-react';

const PAGE_URL = `${SITE_URL}/guides/jam-out-tips`;
const TITLE = 'Jam Out Tips - Slide Puzzle & Block Escape Guide';
const DESC =
  'Master Jam Out online! Learn slide puzzle solver scanning, reverse-exit strategy, combo timing & 9x12 Daily Puzzle tips to avoid bumps cleanly.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: PAGE_URL },
  openGraph: {
    title: `${TITLE} | TAPPYARD`,
    description: DESC,
    url: PAGE_URL,
    type: 'article',
    images: ['/og/jam-out-og.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESC,
    images: ['/og/jam-out-og.png'],
  },
};

export default function JamOutTipsGuidePage() {
  return (
    <ContentArticleShell
      pageUrl={PAGE_URL}
      breadcrumbCategory={{ name: 'Puzzle', href: '/category/puzzle' }}
      breadcrumbCurrent="Jam Out Strategy Guide"
      headline="Jam Out Tips: Slide Puzzle Scanning, Combo Chains & Zero-Bump Daily Runs"
      badgeText="Jam Out Strategy Guide"
      badgeIcon={<Sparkles className="w-3.5 h-3.5" />}
      introText="Learn how the solvable-by-construction board logic behind Jam Out works—so you spot unobstructed arrow blocks in milliseconds, chain 1.3-second COMBO streaks, protect your three hearts in Quick Play, and post clean zero-bump 9x12 Daily Puzzle solves."
      articleDescription={DESC}
      articleImagePath="/og/jam-out-og.png"
      datePublished="2026-12-02"
      dateModified="2026-12-02"
      primaryGameIds={['jam-out']}
      guideHeaderTitle="Jam Out"
      guideHeaderHref="/games/jam-out"
      guideHeaderLabel="Slide Puzzle Tips"
      accentColor="amber"
      bgClassName="bg-[#0b101d]"
      accentBorderClass="border-amber-400/35"
      accentTextClass="text-amber-300"
    >
      <section className="space-y-4">
        <h2 className="typo-section-heading text-xl sm:text-2xl text-white">
          1. Understand the Slide Puzzle Solver Principle Behind Every Board
        </h2>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          In Jam Out, you never trap yourself by removing blocks in the wrong order. Every Daily Puzzle (9 columns by 12 rows) and Quick Play stage is generated in reverse removal order: each block added to the chamber guarantees a completely empty exit lane ahead of every block placed before it. Because removing any free sticker piece strictly reduces grid occupancy, any unobstructed block you clear always keeps every remaining path open or unlocks new routes.
        </p>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          However, longer central blocks placed late in generation purposefully cross earlier lanes, dropping the starting fraction of open pieces to around a third of the board. That creates the real puzzle tension: spotting which blocks already face an empty exit edge without incurring +3s Daily penalties or losing Quick Play hearts on a bump.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="typo-section-heading text-xl sm:text-2xl text-white">
          2. Perimeter-First Scanning &amp; Unlock Chaining
        </h2>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          Top slide puzzle online speedrunners avoid random middle clicking. Instead, follow a reliable clockwise sightline sweep around the outer two rows and columns of the grid:
        </p>
        <ul className="space-y-2.5 text-sm text-slate-300">
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-1" />
            <span>
              <strong className="text-white">Check Border-Facing Heads First:</strong> Any sticker block whose arrow cell sits within one or two empty squares of an open wall requires almost zero visual verification—tap it right away to kick-start your combo bar.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-1" />
            <span>
              <strong className="text-white">Watch the White Unlock Flash:</strong> Whenever you launch a block off the board, Jam Out immediately pulses every newly freed neighbor with a brief white flash and five sparkles. Ride those visual cues straight into your next tap instead of restarting your scan from scratch.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-1" />
            <span>
              <strong className="text-white">Respect the 1.3s Combo Timer Bar:</strong> You have a generous 1.3 seconds between exits to increment your combo from x2 toward COOL! (3), SUPER! (5), WILD! (8), and INSANE! (12). Pausing half a second to verify a tight lane is always faster than taking a +3s bump penalty and resetting your multiplier.
            </span>
          </li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="typo-section-heading text-xl sm:text-2xl text-white">
          3. Saving Hints &amp; Dominating Quick Play High Scores
        </h2>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          Quick Play awards 10 points multiplied up to x5 for chained exits plus a 100 + level x 20 stage bonus whenever you clear every sticker block. That makes preserving high combos worth dramatically more than clearing pieces one by one—and because your Hint resets your active combo without costing a heart in Quick Play, trigger Hints right after natural board pauses rather than mid-chain.
        </p>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          When you want a different spatial challenge after finishing today&apos;s Jam Out seed, check out our related brain and sorting games linked below—including elastic wall physics in BENDROOM, monotonic corner merging in 2048 Neon Fusion, and reflex lane sorting in Conveyor Sort Rush.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <Link
            href="/games/bendroom"
            className="rounded-xl border border-slate-700/80 bg-slate-900/60 px-3.5 py-2.5 text-xs font-bold text-cyan-300 hover:border-cyan-400 transition"
          >
            Play BENDROOM →
          </Link>
          <Link
            href="/games/2048-puzzle"
            className="rounded-xl border border-slate-700/80 bg-slate-900/60 px-3.5 py-2.5 text-xs font-bold text-amber-300 hover:border-amber-400 transition"
          >
            Play 2048 Neon Fusion →
          </Link>
          <Link
            href="/games/belt-sort"
            className="rounded-xl border border-slate-700/80 bg-slate-900/60 px-3.5 py-2.5 text-xs font-bold text-sky-300 hover:border-sky-400 transition"
          >
            Play Conveyor Sort Rush →
          </Link>
        </div>
      </section>
    </ContentArticleShell>
  );
}
