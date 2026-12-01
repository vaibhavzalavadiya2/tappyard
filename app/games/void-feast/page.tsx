import fs from 'fs';
import path from 'path';
import type { Metadata } from 'next';
import localFont from 'next/font/local';
import VoidFeastClient from '@/components/games/VoidFeast/VoidFeastClient';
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

const GAME_URL = `${SITE_URL}/games/void-feast`;
const PAGE_TITLE = 'Void Feast - Black Hole Game & Hole Simulator';
const PAGE_DESC =
  'Play Void Feast, a free black hole game online! Steer a growing sinkhole simulator, feed on city towers, chain matching colors & dodge spiked bombs.';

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
        url: '/og/void-feast-og.png',
        width: 1200,
        height: 630,
        alt: 'Void Feast Free Online City Eater on TAPPYARD',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: PAGE_TITLE,
    description: PAGE_DESC,
    images: ['/og/void-feast-og.png'],
  },
};

export default function VoidFeastPage() {
  const bgPath = path.join(process.cwd(), 'public', 'games', 'void-feast', 'bg.webp');
  const hasCustomBg = fs.existsSync(bgPath);

  return (
    <div className="min-h-screen flex flex-col bg-[#0b1233] text-white overflow-x-hidden">
      <VoidFeastClient
        hasCustomBg={hasCustomBg}
        fontClassName={`${lilitaOne.variable} ${fredoka.variable}`}
      />
      <GameContentBelowFold data={GAME_CONTENT_DATA['void-feast']} />
    </div>
  );
}
