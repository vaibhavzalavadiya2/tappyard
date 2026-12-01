'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import GameHeader from '@/components/tappyard/GameHeader';
import type { GameState } from '@/components/GameContainer';
import { Gem } from 'lucide-react';

const GameContainer = dynamic(() => import('@/components/GameContainer'), {
  ssr: false,
  loading: () => (
    <div className="flex-1 w-full h-full flex items-center justify-center bg-[#081720]">
      <div className="flex flex-col items-center gap-3 animate-pulse p-4">
        <div className="w-16 h-16 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center shadow-lg">
          <Gem className="w-8 h-8 text-cyan-300" />
        </div>
        <div className="typo-game-title text-cyan-400 text-base sm:text-lg tracking-wide">
          Loading Jump Jelly Jump...
        </div>
      </div>
    </div>
  ),
});

export default function JellyBounceClient() {
  const [gameState, setGameState] = useState<GameState>('menu');

  return (
    <section className="w-full flex flex-col bg-[#081720] select-none">
      {/* Sleek Top Bar with Back to TAPPYARD & H1 Game Title */}
      <GameHeader
        title="Jump Jelly Jump!"
        category="Arcade"
        icon={<Gem className="w-4 h-4 text-cyan-400" />}
      />

      {/* Game Viewport: calc(100dvh - top bar height) */}
      <main id="game-stage" className="relative w-full h-[calc(100dvh-3rem)] sm:h-[calc(100dvh-3.5rem)] overflow-hidden bg-[#081720] touch-none">
        <GameContainer onGameStateChange={setGameState} />
      </main>
    </section>
  );
}
