import type { Metadata } from 'next';
import localFont from 'next/font/local';
import NeonRicochetClient from '@/components/games/NeonRicochet/NeonRicochetClient';
import GameContentBelowFold from '@/components/tappyard/GameContentBelowFold';
import { GAME_CONTENT_DATA } from '@/data/gameContent';
import { SITE_URL } from '@/data/homeFaqs';

const lilitaOne = localFont({
  src: '../../../public/fonts/LilitaOne-Regular.woff2',
  weight: '400',
  display: 'swap',
  variable: '--font-lilita-one',
  fallback: ['system-ui', 'Arial Black', 'sans-serif'],
});

const fredoka = localFont({
  src: '../../../public/fonts/Fredoka-Variable.woff2',
  weight: '400 700',
  display: 'swap',
  variable: '--font-fredoka',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
});

const GAME_URL = `${SITE_URL}/games/neon-ricochet`;
const PAGE_TITLE = 'Neon Ricochet - Free Brick Breaker Ballz Game';
const PAGE_DESC =
  'Play Neon Ricochet, a free online brick breaker and Ballz-style arcade shooter. Aim ricochet shots, multiply orbs, clear waves, and beat Daily Runs.';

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
        url: '/og/neon-ricochet-og.png',
        width: 1200,
        height: 630,
        alt: 'Neon Ricochet Free Online Brick Breaker on TAPPYARD',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: PAGE_TITLE,
    description: PAGE_DESC,
    images: ['/og/neon-ricochet-og.png'],
  },
};

export default function NeonRicochetPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#060918] text-white overflow-x-hidden">
      <NeonRicochetClient fontClassName={`${lilitaOne.variable} ${fredoka.variable}`} />
      <GameContentBelowFold data={GAME_CONTENT_DATA['neon-ricochet']} />
    </div>
  );
}
