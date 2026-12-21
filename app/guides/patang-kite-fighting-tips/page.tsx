import type { Metadata } from 'next';
import Link from 'next/link';
import ContentArticleShell from '@/components/tappyard/ContentArticleShell';
import { SITE_URL } from '@/data/homeFaqs';
import { Wind } from 'lucide-react';

const PAGE_URL = `${SITE_URL}/guides/patang-kite-fighting-tips`;
const TITLE = 'Patang Kite Fighting Tips - Kheench & Pech Guide';
const DESC =
  'Master Patang online! Learn kheench timing, dheel string preservation, wind drift steering, and Festival pech strategy to win rooftop duels cleanly.';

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
      headline="Patang Kite Fighting Tips: How to Read the Wind, Time Kheench Pulls & Build a Streak"
      badgeText="Kite Fighting Strategy Guide"
      badgeIcon={<Wind className="w-3.5 h-3.5" />}
      introText="Start with a controlled turn in Free Flight. Then use short pulls and well-timed slack to keep a single string flying through a succession of Festival rivals."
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
        <h2 className="typo-section-heading text-xl sm:text-2xl text-white">Learn the turn in Free Flight</h2>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          Choose any paper design on the rooftop. All four fly the same way, so pick the one you can spot most easily against the clouds. Start Free Flight and let the patang drift for a moment. Watch how the wind indicator changes direction and how the curve in your line follows it. Then drag a short distance to the right of the kite. The pointed end turns first. The body follows, carrying a little momentum when you lift your finger.
        </p>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          Try the same turn again while giving Dheel. The reel pays out line and the paper turns more readily. Leave the steering alone for a moment to see the kite spin. Wait until the nose points towards an empty patch of sky and tap Kheench. The line tightens and sends the patang in that direction. Repeat the exercise until you can choose where the kite goes on the first pull. On a keyboard, try holding E, releasing it, then tapping Space. Use the arrow keys to guide the next turn.
        </p>
        <h2 className="typo-section-heading text-xl sm:text-2xl text-white">Set up your first pech</h2>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          Open the pause menu, return to the rooftop and pick Play Festival. Find the rival kite and trace its blue line down to the buildings. Your cream line comes from below the screen. The easiest opening is usually to steer right, a little above your opponent, until the lines intersect. A bright spark marks the crossing. This is the moment to make your first short pull. You can keep steering while you work the line.
        </p>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          Follow the small bar beneath the rival name. Each successful pull takes a bite out of it. Let go between taps so your kite can turn back across the rival if they move away. If the spark disappears, reposition for the next crossing. Keeping Kheench held as you chase spends line quickly, and the strain can cost you the match even with plenty of space between the kites.
        </p>
        <h2 className="typo-section-heading text-xl sm:text-2xl text-white">Protect your string and keep flying</h2>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          When a pull warning flashes red during contact, hold Dheel through the attack. Slack protects your line and a successful slip wears down the other string. Look again at the spark before going back on the offensive. If the lines have separated, take the chance to climb above the other kite and set up a fresh crossing from a better angle.
        </p>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          After a cut you have a few seconds before the next rival enters. Follow the falling kite with your own to recover some string strength. Aim just below it to allow for the time it takes your patang to change direction. A catch can restore up to twenty two percentage points. Every cut counts towards your streak even if you miss the catch. As the opponents get quicker, a little extra string can buy you another crossing and a new personal best.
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
