import type { Metadata } from 'next';
import Playground from '@/components/games/Mender/Playground';
import GameHeader from '@/components/tappyard/GameHeader';
import GameContentBelowFold from '@/components/tappyard/GameContentBelowFold';
import { GAME_CONTENT_DATA } from '@/data/gameContent';
import { SITE_URL } from '@/data/homeFaqs';

const GAME_URL = `${SITE_URL}/games/project-mender`;
const PAGE_TITLE = 'Project Mender - Free 3D Rope Swing Adventure';
const PAGE_DESC =
  'Play Project Mender: The Last Thread free online! Swing across 3D floating islands with a golden elastic thread, mend bridges & revive the grove.';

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
        url: '/og/project-mender-og.png',
        width: 1200,
        height: 630,
        alt: 'Project Mender Free 3D Rope Swing Adventure on TAPPYARD',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: PAGE_TITLE,
    description: PAGE_DESC,
    images: ['/og/project-mender-og.png'],
  },
};

export default function MenderPage() {
  return (
    <div className="flex flex-col min-h-[100dvh] bg-[#070b14]">
      <GameHeader title="Project Mender" category="Arcade" gameId="project-mender" />
      <Playground />
      <GameContentBelowFold data={GAME_CONTENT_DATA['project-mender']} />
    </div>
  );
}
