import type { Metadata } from 'next';
import ClutchMasterClient from '@/components/games/ClutchMaster/ClutchMasterClient';
import GameContentBelowFold from '@/components/tappyard/GameContentBelowFold';
import { GAME_CONTENT_DATA } from '@/data/gameContent';
import { SITE_URL } from '@/data/homeFaqs';

const GAME_URL = `${SITE_URL}/games/clutch-master`;
const PAGE_TITLE = 'Clutch Master - Manual Car Driving Simulator';
const PAGE_DESC =
  'Master clutch bite control, manual gear shifting & hill starts in Clutch Master, a free 3D browser car driving simulator on mobile and desktop.';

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
        url: '/og/clutch-master-og.png',
        width: 1200,
        height: 630,
        alt: 'Clutch Master 3D Manual Car Driving Simulator on TAPPYARD',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: PAGE_TITLE,
    description: PAGE_DESC,
    images: ['/og/clutch-master-og.png'],
  },
};

export default function ClutchMasterPage() {
  return (
    <div className="flex flex-col min-h-[100dvh] bg-[#070b14]">
      <ClutchMasterClient />
      <GameContentBelowFold data={GAME_CONTENT_DATA['clutch-master']} />
    </div>
  );
}
