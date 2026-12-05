import type { Metadata } from 'next';
import Link from 'next/link';
import ContentArticleShell from '@/components/tappyard/ContentArticleShell';
import { SITE_URL } from '@/data/homeFaqs';
import { Calendar, Sparkles } from 'lucide-react';

const PAGE_URL = `${SITE_URL}/guides/uttarayan-kite-festival-guide`;
const TITLE = 'Uttarayan Kite Festival 2027 Guide & Traditions';
const DESC =
  'Celebrate Uttarayan on Fri 15 Jan 2027 and Vasi Uttarayan on Sat 16 Jan 2027! Discover Gujarat rooftop culture, Kai Po Che cries, tukkals & undhiyu.';

export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: PAGE_URL },
  openGraph: {
    title: `${TITLE} | TAPPYARD`,
    description: DESC,
    url: PAGE_URL,
    type: 'article',
    images: [{ url: '/og/patang-og.png', width: 1200, height: 630, alt: 'Uttarayan Kite Festival 2027 Guide' }],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESC,
    images: ['/og/patang-og.png'],
  },
};

export default function UttarayanFestivalGuidePage() {
  return (
    <ContentArticleShell
      pageUrl={PAGE_URL}
      breadcrumbCategory={{ name: 'Arcade', href: '/category/arcade' }}
      breadcrumbCurrent="Uttarayan Kite Festival Guide"
      headline="Uttarayan Kite Festival 2027 Guide: Makar Sankranti Rooftops, Vasi Uttarayan & Gujarat Traditions"
      badgeText="Uttarayan Festival Guide · Jan 2027"
      badgeIcon={<Calendar className="w-3.5 h-3.5" />}
      introText="Explore the astronomy, sunlit rooftop atmosphere, food traditions, and kite-fighting folklore behind Gujarat's beloved Uttarayan festival—celebrated on Friday, 15 January 2027, followed by Vasi Uttarayan on Saturday, 16 January 2027—and see how those real terrace duels inspired Patang on TAPPYARD."
      articleDescription={DESC}
      articleImagePath="/og/patang-og.png"
      datePublished="2026-12-05"
      dateModified="2026-12-05"
      primaryGameIds={['patang']}
      guideHeaderTitle="Patang"
      guideHeaderHref="/games/patang"
      guideHeaderLabel="Uttarayan 2027 Guide"
      accentColor="amber"
      bgClassName="bg-[#1b1410]"
      accentBorderClass="border-amber-400/35"
      accentTextClass="text-amber-300"
    >
      <section className="space-y-4">
        <h2 className="typo-section-heading text-xl sm:text-2xl text-white">
          1. When Is Uttarayan &amp; Makar Sankranti in 2027?
        </h2>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          Makar Sankranti marks the astronomical transition when the Sun moves northward into the zodiac of Makara (Capricorn), signaling winter&apos;s gentle retreat toward longer sunlit days and the winter harvest. In the 2027 calendar, the solar transit occurs on the night of 14 January, placing the full daytime celebration of <strong>Uttarayan / Makar Sankranti on Friday, 15 January 2027</strong>, followed immediately by <strong>Vasi Uttarayan on Saturday, 16 January 2027</strong>.
        </p>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          Across Gujarat—especially through old-city pol neighborhoods in Ahmedabad, Surat, Vadodara, and Rajkot—those two consecutive festival days turn practically every brick terrace into an open-air celebration from dawn well into the night. Meanwhile, Ahmedabad&apos;s International Kite Festival, held annually since 1989, welcomes kite flyers and traditional Indian patang artisans from around the world.
        </p>
      </section>

      <section className="space-y-4">
        <h2 className="typo-section-heading text-xl sm:text-2xl text-white">
          2. Pol Rooftops, Manja, Firki Spools &amp; Shouting Kai Po Che!
        </h2>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          Morning skies fill with diamond-shaped paper and bamboo patangs controlled from wooden firki (charkhi) spools wound with glass-coated cotton manja string. Neighbors lean across parapets to tease rival flyers, share lukewarm tea, and track wind shifts across chimneys and water tanks. The moment two strings tangle in a pech duel, flyers trade sharp kheench pulls and loose dheel slack until one line snaps cleanly—setting off a chorus of &ldquo;Kai Po Che!&rdquo; (&ldquo;I have cut!&rdquo;) across adjacent roofs.
        </p>
        <ul className="space-y-2.5 text-sm text-slate-300">
          <li className="flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-1" />
            <span>
              <strong className="text-white">Undhiyu, Jalebi &amp; Chikki:</strong> Rooftop tables stay busy with winter-harvest spiced vegetable undhiyu, crisp fafda paired with hot jalebi, and sesame-jaggery til chikki eaten under the afternoon sun.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0 mt-1" />
            <span>
              <strong className="text-white">Nighttime Tukkals:</strong> After sunset, paper box lanterns known as tukkals drift along glowing kite strings, extending the festival skyline into twilight.
            </span>
          </li>
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="typo-section-heading text-xl sm:text-2xl text-white">
          3. Keeping Rooftop Spirit Alive Online With Patang
        </h2>
        <p className="typo-body text-sm text-slate-300 leading-relaxed">
          [PLACEHOLDER FOR OWNER — share your personal memories of celebrating Uttarayan on the terrace, favorite snacks or kite shops in your city, and why you wanted players everywhere to feel that sunlight online.] Whether you are waiting for Friday, 15 January 2027 to wind a real firki or practicing your pech reflexes ahead of Vasi Uttarayan on Saturday, 16 January 2027, jump into Patang on TAPPYARD or hone your timing with our strategy tips guide.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <Link
            href="/games/patang"
            className="rounded-xl border border-orange-400/40 bg-slate-900/70 px-4 py-3 text-xs font-bold text-orange-300 hover:border-orange-300 transition"
          >
            Play Patang Now →
          </Link>
          <Link
            href="/guides/patang-kite-fighting-tips"
            className="rounded-xl border border-slate-700/80 bg-slate-900/60 px-4 py-3 text-xs font-bold text-amber-300 hover:border-amber-400 transition"
          >
            Read Patang Strategy Tips →
          </Link>
        </div>
      </section>
    </ContentArticleShell>
  );
}
