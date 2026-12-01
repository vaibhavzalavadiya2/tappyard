import type { Metadata } from 'next';
import BendroomClient from '@/components/games/Bendroom/BendroomClient';
import GameContentBelowFold from '@/components/tappyard/GameContentBelowFold';
import { GAME_CONTENT_DATA } from '@/data/gameContent';
import { SITE_URL } from '@/data/homeFaqs';

const GAME_URL = `${SITE_URL}/games/bendroom`;
const PAGE_TITLE = 'BENDROOM - Ball Bounce & Physics Puzzle Games';
const PAGE_DESC =
  'Play BENDROOM free physics games online! Stretch elastic walls in this marble puzzle and ball bounce game to launch waves, grab crystals & exit.';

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
        url: '/og/bendroom-og.png',
        width: 1200,
        height: 630,
        alt: 'BENDROOM Free Online Elastic Physics Puzzle on TAPPYARD',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: PAGE_TITLE,
    description: PAGE_DESC,
    images: ['/og/bendroom-og.png'],
  },
};

export default function BendroomPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#070b24] text-white overflow-x-hidden">
      <BendroomClient />
      <GameContentBelowFold data={GAME_CONTENT_DATA['bendroom']} />
    </div>
  );
}
