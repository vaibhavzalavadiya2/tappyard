import fs from 'node:fs';
import path from 'node:path';
import type { Metadata } from 'next';
import localFont from 'next/font/local';
import PatangLoader from '@/components/games/Patang/PatangLoader';
import GameContentBelowFold from '@/components/tappyard/GameContentBelowFold';
import GameHeader from '@/components/tappyard/GameHeader';
import { GAME_CONTENT_DATA } from '@/data/gameContent';
import { SITE_URL } from '@/data/homeFaqs';
import type { PatangAvailableAssets } from '@/lib/games/patang/types';

const yatraOne = localFont({
  src: '../../../public/fonts/YatraOne-Regular.woff2',
  weight: '400',
  display: 'swap',
  variable: '--font-yatra-one',
  fallback: ['Georgia', 'serif'],
});

const mukta = localFont({
  src: [
    { path: '../../../public/fonts/Mukta-400.woff2', weight: '400', style: 'normal' },
    { path: '../../../public/fonts/Mukta-600.woff2', weight: '600', style: 'normal' },
    { path: '../../../public/fonts/Mukta-700.woff2', weight: '700', style: 'normal' },
  ],
  display: 'swap',
  variable: '--font-mukta',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
});

const GAME_URL = `${SITE_URL}/games/patang`;
const PAGE_TITLE = 'Patang - Free Kite Fighting Game Online India';
const PAGE_DESC =
  'Play Patang, a free kite fighting game online over Gujarat rooftops! Cross manja strings, time KHEENCH pulls on green, and cut rival kites today.';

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
        url: '/og/patang-og.png',
        width: 1200,
        height: 630,
        alt: 'Patang Free Online Indian Kite Fighting Game on TAPPYARD',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: PAGE_TITLE,
    description: PAGE_DESC,
    images: ['/og/patang-og.png'],
  },
};

function scanPatangAssets(): PatangAvailableAssets {
  const sprites: string[] = [];
  const sfx: string[] = [];
  try {
    const assetDir = path.join(process.cwd(), 'public', 'games', 'patang');
    if (fs.existsSync(assetDir)) {
      for (const name of fs.readdirSync(assetDir)) {
        if (name.endsWith('.webp')) sprites.push(name);
      }
      const sfxDir = path.join(assetDir, 'sfx');
      if (fs.existsSync(sfxDir)) {
        for (const name of fs.readdirSync(sfxDir)) {
          if (name.endsWith('.mp3')) sfx.push(name);
        }
      }
    }
  } catch {
    // Procedural fallbacks remain active when custom asset folder is absent
  }
  return { sprites, sfx };
}

export default function PatangPage() {
  const availableAssets = scanPatangAssets();

  return (
    <div className="min-h-screen flex flex-col bg-[#fff1d6] text-[#3b2a20] overflow-x-hidden">
      <GameHeader title="Patang" category="Arcade" gameId="patang" />
      <PatangLoader
        fontClassName={`${yatraOne.variable} ${mukta.variable}`}
        availableAssets={availableAssets}
      />
      <GameContentBelowFold data={GAME_CONTENT_DATA['patang']} />
    </div>
  );
}
