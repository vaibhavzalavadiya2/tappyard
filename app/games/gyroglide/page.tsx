import type { Metadata } from 'next';
import localFont from 'next/font/local';
import GyroglideLoader from '@/components/games/Gyroglide/GyroglideLoader';
import GameHeader from '@/components/tappyard/GameHeader';
import GameContentBelowFold from '@/components/tappyard/GameContentBelowFold';
import { GAME_CONTENT_DATA } from '@/data/gameContent';
import { SITE_URL } from '@/data/homeFaqs';

const archivoBlack = localFont({
  src: '../../../public/fonts/ArchivoBlack-Regular.woff2',
  weight: '400',
  display: 'swap',
  variable: '--font-archivo-black',
  fallback: ['system-ui', 'sans-serif'],
});

const spaceGrotesk = localFont({
  src: '../../../public/fonts/SpaceGrotesk-Variable.woff2',
  weight: '400 700',
  display: 'swap',
  variable: '--font-space-grotesk',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
});

const GAME_URL = `${SITE_URL}/games/gyroglide`;
const PAGE_TITLE = 'GYROGLIDE - Free Space Tunnel Rotation Arcade';
const PAGE_DESC =
  'Play GYROGLIDE free online! Spin the internal reaction-wheel rotor to turn your spacecraft, align through cyan space gates & beat 50 arcade levels.';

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
        url: '/og/gyroglide-og.png',
        width: 1200,
        height: 630,
        alt: 'GYROGLIDE Free Space Tunnel Reaction-Wheel Arcade Game on TAPPYARD',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: PAGE_TITLE,
    description: PAGE_DESC,
    images: ['/og/gyroglide-og.png'],
  },
};

export default function GyroglidePage() {
  return (
    <main className="flex flex-col min-h-[100dvh] bg-[#070b14]">
      <GameHeader title="GYROGLIDE" category="Arcade" gameId="gyroglide" />
      <GyroglideLoader
        fontClassName={`${archivoBlack.variable} ${spaceGrotesk.variable}`}
      />
      <GameContentBelowFold data={GAME_CONTENT_DATA['gyroglide']} />
    </main>
  );
}
