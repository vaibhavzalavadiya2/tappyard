import type { Metadata } from 'next';
import localFont from 'next/font/local';
import TensionLoader from '@/components/games/Tension/TensionLoader';
import GameHeader from '@/components/tappyard/GameHeader';
import GameContentBelowFold from '@/components/tappyard/GameContentBelowFold';
import { GAME_CONTENT_DATA } from '@/data/gameContent';
import { SITE_URL } from '@/data/homeFaqs';

const fredoka = localFont({
  src: '../../../public/fonts/Fredoka-Variable.woff2',
  weight: '400 700',
  display: 'swap',
  variable: '--font-fredoka',
  fallback: ['system-ui', 'sans-serif'],
});

const spaceGrotesk = localFont({
  src: '../../../public/fonts/SpaceGrotesk-Variable.woff2',
  weight: '400 700',
  display: 'swap',
  variable: '--font-nunito',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
});

const GAME_URL = `${SITE_URL}/games/tension`;
const PAGE_TITLE = 'TENSION - Free Physics Games & Ball Bounce Game';
const PAGE_DESC =
  'Play TENSION, a free ball bounce game & slingshot physics game online! Stretch the elastic ribbon, aim arcs & hit moving rings in 60s arcade rounds.';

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
        url: '/og/tension-og.png',
        width: 1200,
        height: 630,
        alt: 'TENSION Free Online Physics Precision Arcade Game on TAPPYARD',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: PAGE_TITLE,
    description: PAGE_DESC,
    images: ['/og/tension-og.png'],
  },
};

export default function TensionPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#14182b] text-[#f8fafc] overflow-x-hidden">
      <GameHeader title="TENSION" category="Arcade" gameId="tension" />
      <TensionLoader fontClassName={`${fredoka.variable} ${spaceGrotesk.variable}`} />
      <GameContentBelowFold data={GAME_CONTENT_DATA['tension']} />
    </div>
  );
}
