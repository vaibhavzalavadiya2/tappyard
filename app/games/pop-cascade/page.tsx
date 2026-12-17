import type { Metadata } from 'next';
import localFont from 'next/font/local';
import PopCascadeLoader from '@/components/pop-cascade/PopCascadeLoader';
import GameContentBelowFold from '@/components/tappyard/GameContentBelowFold';
import GameHeader from '@/components/tappyard/GameHeader';
import { GAME_CONTENT_DATA } from '@/data/gameContent';
import { SITE_URL } from '@/data/homeFaqs';
import { QUOTA, RELICS, RMAX, ROUNDS } from '@/lib/pop-cascade/constants';
import { fmt } from '@/lib/pop-cascade/format';

const lilitaOne = localFont({
  src: '../../../public/fonts/LilitaOne-Regular.woff2',
  weight: '400',
  display: 'swap',
  variable: '--font-pc-display',
  fallback: ['Impact', 'system-ui', 'sans-serif'],
});

const pcBodyFont = localFont({
  src: '../../../public/fonts/Fredoka-Variable.woff2',
  weight: '400 700',
  display: 'swap',
  variable: '--font-pc-body',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
});

const GAME_URL = `${SITE_URL}/games/pop-cascade`;
const PAGE_TITLE = 'Pop Cascade - Pachinko Roguelike & Chain Game';
const PAGE_DESC =
  'Play Pop Cascade free online! Drop glowing gumballs through colorful pegs, tap mid-flight to detonate chain pops & stack relics across 8 rounds.';

export const metadata: Metadata = {
  title: PAGE_TITLE,
  description: PAGE_DESC,
  alternates: {
    canonical: GAME_URL,
  },
  openGraph: {
    title: `${PAGE_TITLE} | TAPPYARD`,
    description: PAGE_DESC,
    url: GAME_URL,
    type: 'website',
    images: [
      {
        url: '/og/pop-cascade-og.png',
        width: 1200,
        height: 630,
        alt: 'Pop Cascade Free Pachinko Roguelike Browser Game on TAPPYARD',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: PAGE_TITLE,
    description: PAGE_DESC,
    images: ['/og/pop-cascade-og.png'],
  },
};

export default function PopCascadePage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#120a24] text-[#fff6ff] overflow-x-hidden">
      <GameHeader title="Pop Cascade" category="Arcade" gameId="pop-cascade" />
      <PopCascadeLoader fontClassName={`${lilitaOne.variable} ${pcBodyFont.variable}`} />

      {/* Authoritative Relics & Round Quotas Reference (Server-Rendered) */}
      <section
        aria-labelledby="pc-relics-heading"
        className="w-full bg-[#090616] border-t border-slate-800/80 py-8 sm:py-10"
      >
        <div className="container xl:px-5 px-4 max-w-5xl mx-auto flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <h2
              id="pc-relics-heading"
              className="typo-section-heading text-xl sm:text-2xl text-white"
            >
              Pop Cascade Relics &amp; Build Reference
            </h2>
            <p className="typo-body text-xs sm:text-sm text-slate-300 max-w-3xl">
              Clear any round quota to choose 1 of 3 stackable Relics (up to Level {RMAX}). Spare balls convert into gold for draft rerolls across all {ROUNDS} rounds ({QUOTA.slice(1).map((q) => fmt(q)).join(' -> ')}).
            </p>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/50">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/70 text-slate-200">
                  <th className="px-4 py-3 font-semibold">Relic</th>
                  <th className="px-4 py-3 font-semibold">Level 1 Effect</th>
                  <th className="px-4 py-3 font-semibold hidden sm:table-cell">Max Level ({RMAX})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-slate-300">
                {RELICS.map((relic) => (
                  <tr key={relic.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-4 py-2.5 font-semibold text-white whitespace-nowrap">
                      <span
                        className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold text-[#0d0620] mr-2 align-middle"
                        style={{ backgroundColor: relic.c }}
                        aria-hidden="true"
                      >
                        {relic.g}
                      </span>
                      {relic.n}
                    </td>
                    <td className="px-4 py-2.5">{relic.d(1)}</td>
                    <td className="px-4 py-2.5 hidden sm:table-cell text-slate-400">
                      {relic.d(RMAX)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <GameContentBelowFold data={GAME_CONTENT_DATA['pop-cascade']} />
    </div>
  );
}
