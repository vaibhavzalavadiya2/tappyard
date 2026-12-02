import type { Metadata } from 'next';
import localFont from 'next/font/local';
import JamOutLoader from '@/components/games/JamOut/JamOutLoader';
import GameHeader from '@/components/tappyard/GameHeader';
import GameContentBelowFold from '@/components/tappyard/GameContentBelowFold';
import { GAME_CONTENT_DATA } from '@/data/gameContent';
import { SITE_URL } from '@/data/homeFaqs';

const archivoBlack = localFont({
  src: '../../../public/fonts/ArchivoBlack-Regular.woff2',
  weight: '400',
  display: 'swap',
  variable: '--font-archivo-black',
  fallback: ['system-ui', 'Arial Black', 'sans-serif'],
});

const spaceGrotesk = localFont({
  src: '../../../public/fonts/SpaceGrotesk-Variable.woff2',
  weight: '400 700',
  display: 'swap',
  variable: '--font-space-grotesk',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
});

const GAME_URL = `${SITE_URL}/games/jam-out`;
const PAGE_TITLE = 'Jam Out - Free Slide Puzzle Game & Block Slide';
const PAGE_DESC =
  'Play Jam Out, a free slide puzzle game online! Tap arrow pieces to slide free blocks, chain combos, dodge bumps & beat the 9x12 Daily Challenge.';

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
        url: '/og/jam-out-og.png',
        width: 1200,
        height: 630,
        alt: 'Jam Out Free Online Slide Puzzle Game on TAPPYARD',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: PAGE_TITLE,
    description: PAGE_DESC,
    images: ['/og/jam-out-og.png'],
  },
};

export default function JamOutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#dfe7ff] text-[#111111] overflow-x-hidden">
      <GameHeader title="Jam Out" category="Puzzle" gameId="jam-out" />
      <JamOutLoader fontClassName={`${archivoBlack.variable} ${spaceGrotesk.variable}`} />
      <GameContentBelowFold data={GAME_CONTENT_DATA['jam-out']} />
    </div>
  );
}
