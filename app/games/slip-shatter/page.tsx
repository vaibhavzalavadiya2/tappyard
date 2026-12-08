import type { Metadata } from 'next';
import SlipShatterClient from '@/components/games/SlipShatter/SlipShatterClient';
import GameContentBelowFold from '@/components/tappyard/GameContentBelowFold';
import { GAME_CONTENT_DATA } from '@/data/gameContent';
import { SITE_URL } from '@/data/homeFaqs';

const GAME_URL = `${SITE_URL}/games/slip-shatter`;
const PAGE_TITLE = 'Slip Shatter - 3D Chain Reaction Arcade Game';
const PAGE_DESC =
  'Play Slip Shatter free in your browser! Thread tight gaps between glowing red-orange spheres, shatter 3D glass hazards & ignite chain reactions.';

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
        url: '/og/slip-shatter-og.png',
        width: 1200,
        height: 630,
        alt: 'Slip Shatter Free 3D Chain Reaction Arcade Game on TAPPYARD',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: PAGE_TITLE,
    description: PAGE_DESC,
    images: ['/og/slip-shatter-og.png'],
  },
};

export default function SlipShatterPage() {
  return (
    <div className="flex flex-col min-h-[100dvh] bg-[#070b14]">
      <SlipShatterClient />
      <GameContentBelowFold data={GAME_CONTENT_DATA['slip-shatter']} />
    </div>
  );
}
