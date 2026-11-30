import type { Metadata } from 'next';
import Link from 'next/link';
import ContentArticleShell from '@/components/tappyard/ContentArticleShell';
import { SITE_URL } from '@/data/homeFaqs';
import { CheckCircle2, Zap } from 'lucide-react';

const PAGE_URL = `${SITE_URL}/guides/brick-breaker-tips`;
const TITLE = 'Brick Breaker & Ballz Tips - Ricochet Strategy';
const DESC =
  'Master Neon Ricochet brick breaker and Ballz strategy with angle banking, 45-degree bumper tricks, 3x3 bomb combos, and 20-wave Daily Challenge tips.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: PAGE_URL },
  openGraph: {
    title: `${TITLE} | TAPPYARD`,
    description: DESC,
    url: PAGE_URL,
    type: 'article',
    images: ['/og/neon-ricochet-og.png'],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESC,
    images: ['/og/neon-ricochet-og.png'],
  },
};

export default function BrickBreakerTipsGuidePage() {
  return (
    <ContentArticleShell
      pageUrl={PAGE_URL}
      breadcrumbCategory={{ name: 'Arcade', href: '/category/arcade' }}
      breadcrumbCurrent="Brick Breaker & Ballz Tips"
      headline="Brick Breaker & Ballz Tips: Angle Banking, Triangles & Daily Runs"
      badgeText="Neon Ricochet Strategy Guide"
      badgeIcon={<Zap className="w-3.5 h-3.5" />}
      introText="Learn the exact geometry and wave tactics behind high-scoring Neon Ricochet runs—from low-angle wall bank shots and 45-degree triangle funnels to +1 Orb snowballing, 3x3 bomb chains, and smart Diamond power-up spending."
      articleDescription={DESC}
      articleImagePath="/og/neon-ricochet-og.png"
      datePublished="2026-11-29"
      dateModified="2026-11-29"
      primaryGameIds={['neon-ricochet']}
      guideHeaderTitle="Neon Ricochet"
      guideHeaderHref="/games/neon-ricochet"
      guideHeaderLabel="Brick Breaker Tips"
      accentColor="cyan"
      bgClassName="bg-[#060918]"
      accentBorderClass="border-cyan-400/35"
      accentTextClass="text-cyan-300"
    >
      <section className="space-y-4">
        <h2 className="typo-section-heading text-xl sm:text-2xl text-white">
          1. Hunt Shallow Ceiling Gaps Instead of Direct Center Shots
        </h2>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          The single biggest separator between Wave 12 runs and Wave 50 marathons in any Ballz-style brick breaker is angle discipline. Firing straight upward into row 4 usually yields two or three bounces before orbs tumble back down to the floor. Instead, scan row 1 through row 3 for any single open column along the left or right boundary and aim low—just above the 12-degree floor threshold.
        </p>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          When a full volley of 25 orbs slips through a one-tile side corridor and reaches the ceiling above descending bricks, every orb becomes trapped between the top border and the upper brick faces. A single shallow shot routinely deals four to eight times more total HP damage than a steep center volley while clearing multiple back-row blocks before they ever become dangerous.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="typo-section-heading text-xl sm:text-2xl text-white">
          2. Exploit 45-Degree Triangle Bumpers &amp; +1 Orb Economy
        </h2>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          Neon Ricochet places diagonal 45-degree right-triangle blocks across waves alongside standard numbered squares. Treat those diagonal faces as precision mirrors rather than obstacles:
        </p>
        <ul className="space-y-2.5 text-sm text-slate-300">
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0 mt-1" />
            <span>
              <strong className="text-white">Always Grab +1 Orb Pickups Early:</strong> In Waves 1 to 10, every extra orb adds permanent multiplicative firepower across the rest of your match. A +1 pickup worth 1 extra ball on Wave 3 delivers 30+ bonus impacts by Wave 35.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0 mt-1" />
            <span>
              <strong className="text-white">Redirect Volley Streams With Triangles:</strong> Shooting steeply into an upward-angled diagonal edge kicks orbs horizontally across an entire row—ideal for shaving a row-6 threat when direct sightlines are blocked.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-cyan-400 shrink-0 mt-1" />
            <span>
              <strong className="text-white">Reposition Your Next Cannon Origin Deliberately:</strong> Since the first orb that returns sets your launcher X position for the next wave, you do not have to accept an awkward corner cannon forever—bank across a side wall or aim steeply at the opposite flank to migrate the cannon back toward the strongest opening.
            </span>
          </li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="typo-section-heading text-xl sm:text-2xl text-white">
          3. Chain 3x3 Bombs, H/V Lasers &amp; Diamond Power-Ups
        </h2>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          Bomb blocks deal splash damage across all eight surrounding cells in a 3-by-3 neighborhood once cracked, and Horizontal or Vertical Laser nodes slice through every brick along their axis each time an orb touches them. Notice that you can route orbs repeatedly over an active laser pickup inside the same volley to pulse multiple full-row beams in a single turn.
        </p>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          Whenever you clear five waves, Neon Ricochet awards +2 TAPPYARD Diamonds directly into your shared wallet, plus bonus Cyan Diamonds sitting right inside the grid. Spend 3 Diamonds on Laser Sight only on make-or-break bank shots where one bounce decides a double ceiling trap, and keep at least 5 Diamonds buffered for an emergency Purge Row clear whenever a stubborn high-HP brick reaches the danger line on row 7. For more context on how Neon Ricochet compares to classic mobile titles, check our{' '}
          <Link href="/games-like/brick-breaker" className="text-cyan-300 underline hover:text-cyan-200">
            Games Like Brick Breaker overview
          </Link>
          .
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="typo-section-heading text-xl sm:text-2xl text-white">
          4. Winning the 20-Wave Seeded Daily Challenge
        </h2>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          Unlike Endless survival, the Daily Challenge fixes every wave layout from Wave 1 to Wave 20 on a shared deterministic calendar seed. Because total wave count is capped at 20, aggressive risk-taking pays off: toggle 2x or 3x speed to iterate quickly, memorize tricky early triangle pockets, collect every exposed diamond and bomb along the route, and claim your victory scorecard once Wave 20 breaks clean.
        </p>
      </section>

      <section className="p-5 rounded-2xl bg-cyan-950/35 border border-cyan-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <p className="text-xs sm:text-sm text-slate-200">
          Put these bank-angle techniques to work right now in Endless survival or today&apos;s 20-wave Daily Challenge.
        </p>
        <Link
          href="/games/neon-ricochet"
          className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-500 to-pink-500 hover:brightness-110 text-white font-bold text-xs shrink-0 transition-all text-center"
        >
          Play Neon Ricochet
        </Link>
      </section>
    </ContentArticleShell>
  );
}
