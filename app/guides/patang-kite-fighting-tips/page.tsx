import type { Metadata } from 'next';
import Link from 'next/link';
import ContentArticleShell from '@/components/tappyard/ContentArticleShell';
import { SITE_URL } from '@/data/homeFaqs';
import { CheckCircle2, Wind } from 'lucide-react';

const PAGE_URL = `${SITE_URL}/guides/patang-kite-fighting-tips`;
const TITLE = 'Patang Kite Fighting Tips - Kheench & Pech Guide';
const DESC =
  'Master Patang online! Learn kheench timing, dheel string preservation, wind drift steering, and multi-kite pech strategy to win rooftop duels cleanly.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: PAGE_URL },
  openGraph: {
    title: `${TITLE} | TAPPYARD`,
    description: DESC,
    url: PAGE_URL,
    type: 'article',
    images: [{ url: '/og/patang-og.png', width: 1200, height: 630, alt: 'Patang Kite Fighting Tips Guide' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESC,
    images: ['/og/patang-og.png'],
  },
};

export default function PatangTipsGuidePage() {
  return (
    <ContentArticleShell
      pageUrl={PAGE_URL}
      breadcrumbCategory={{ name: 'Arcade', href: '/category/arcade' }}
      breadcrumbCurrent="Patang Kite Fighting Tips"
      headline="Patang Kite Fighting Tips: How to Read the Wind, Time Kheench Pulls & Win 3-Star Duels"
      badgeText="Kite Fighting Strategy Guide"
      badgeIcon={<Wind className="w-3.5 h-3.5" />}
      introText="Learn the rooftop timing mechanics behind Patang—how kite spring lag and crosswinds shift your angle, why rushing a pull drains your own string, and how to conquer tough rivals like Dadi and Pinku's three-kite squad with plenty of manja left."
      articleDescription={DESC}
      articleImagePath="/og/patang-og.png"
      datePublished="2026-12-05"
      dateModified="2026-12-05"
      primaryGameIds={['patang']}
      guideHeaderTitle="Patang"
      guideHeaderHref="/games/patang"
      guideHeaderLabel="Kite Fighting Tips"
      accentColor="amber"
      bgClassName="bg-[#1b1410]"
      accentBorderClass="border-orange-400/35"
      accentTextClass="text-orange-300"
    >
      <section className="space-y-4">
        <h2 className="typo-section-heading text-xl sm:text-2xl text-white">
          1. Understand Pech Geometry Before Crossing Strings
        </h2>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          In a traditional Indian kite duel, cutting a rival patang begins well before strings lock together. Every kite in Patang trails a continuous line from its terrace anchor up to the diamond spar. Because the crossing engine tests true segment intersection between your anchor line and each opponent line, flying cleanly above or slightly past the upper half of a rival string creates a wider crossing target than skimming near the rooftop rail.
        </p>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          When you steer toward an opponent on the sky canvas, remember that your kite responds with realistic spring lag and wind drift. Leading your drag slightly ahead of a moving kite keeps your line anchored across theirs long enough to trigger two clean timing cycles without getting bumped off by sudden gusts.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="typo-section-heading text-xl sm:text-2xl text-white">
          2. Kheench Discipline vs. Costly Dheel Penalties
        </h2>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          Once red sparks appear at the crossing point, patience separates quick one-star scrambles from crisp three-star cuts. Missing the green sweet spot triggers Dheel (-12 player string and resets your combo to zero), whereas waiting half a beat lets you land a full -34 Kheench strike cleanly:
        </p>
        <ul className="space-y-2.5 text-sm text-slate-300">
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-orange-400 shrink-0 mt-1" />
            <span>
              <strong className="text-white">Respect the 0.38s Cooldown:</strong> After a successful Kheench pull, watch where the green zone jumps next (it shifts anywhere along the middle 20% to 80% track) instead of mashing Space or the button twice.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-orange-400 shrink-0 mt-1" />
            <span>
              <strong className="text-white">Build Passive Edge With Combos:</strong> Every landed pull raises your passive string sawing rate by +15%, wearing down sturdy high-strength rivals like Dadi&apos;s purple patang faster during brief crossing windows.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-orange-400 shrink-0 mt-1" />
            <span>
              <strong className="text-white">Aim for 70%+ String Remaining:</strong> Cutting Kaka or Dadi in two or three accurate pulls leaves plenty of manja intact to secure the three-star rating for that rooftop duel.
            </span>
          </li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="typo-section-heading text-xl sm:text-2xl text-white">
          3. Beating Multi-Kite Squads Like Pinku and Gang
        </h2>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          Three-versus-one rooftop rounds punish flying straight down the center lane, where two or three enemy lines cross your anchor simultaneously and stack rapid passive damage against your string. Instead, steer near the far-left edge or high upper-left pocket first to isolate the nearest yellow patang cleanly in a one-on-one duel before sweeping east toward the green and sky-blue kites.
        </p>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          [PLACEHOLDER FOR OWNER — add your personal rooftop tricks, favourite Gujarat wind-reading cues, or video walkthrough notes here.] Ready to dive into the cultural roots behind every festival duel? Read our companion festival guide below or jump straight back onto the terrace.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <Link
            href="/games/patang"
            className="rounded-xl border border-orange-400/40 bg-slate-900/70 px-4 py-3 text-xs font-bold text-orange-300 hover:border-orange-300 transition"
          >
            Play Patang Kite Fighting Game →
          </Link>
          <Link
            href="/guides/uttarayan-kite-festival-guide"
            className="rounded-xl border border-slate-700/80 bg-slate-900/60 px-4 py-3 text-xs font-bold text-amber-300 hover:border-amber-400 transition"
          >
            Read Uttarayan 2027 Festival Guide →
          </Link>
        </div>
      </section>
    </ContentArticleShell>
  );
}
