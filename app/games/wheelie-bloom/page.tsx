import type { Metadata } from 'next';
import localFont from 'next/font/local';
import WheelieBloomClient from '@/components/games/WheelieBloom/WheelieBloomClient';
import GameContentBelowFold from '@/components/tappyard/GameContentBelowFold';
import GameHeader from '@/components/tappyard/GameHeader';
import { GAME_CONTENT_DATA } from '@/data/gameContent';
import { SITE_URL } from '@/data/homeFaqs';

const barlowExtraBold = localFont({
  src: '../../../public/fonts/BarlowCondensed-ExtraBold.woff2',
  weight: '800',
  display: 'swap',
  variable: '--font-wb-display',
  fallback: ['Impact', 'system-ui', 'sans-serif'],
});

const GAME_URL = `${SITE_URL}/games/wheelie-bloom`;
const PAGE_TITLE = 'Wheelie Bloom – Free Online Motorcycle Stunt Game';
const PAGE_DESC =
  'Jump rooftop gaps, land flips and beat your time in Wheelie Bloom Rooftop Rush. Switch to Classic for 60-second firework challenges. Play free online.';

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
        url: '/og/wheelie-bloom-og.png',
        width: 1200,
        height: 630,
        alt: 'Wheelie Bloom Free Online Motorcycle Firework Arcade Game on TAPPYARD',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: PAGE_TITLE,
    description: PAGE_DESC,
    images: ['/og/wheelie-bloom-og.png'],
  },
};

export default function WheelieBloomPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#050f2b] text-[#fff0c5] overflow-x-hidden">
      <GameHeader title="Wheelie Bloom" category="Arcade" gameId="wheelie-bloom" disableFullscreenShortcut />
      <WheelieBloomClient fontClassName={barlowExtraBold.variable} />
      <GameContentBelowFold data={GAME_CONTENT_DATA['wheelie-bloom']} />
    </div>
  );
}
