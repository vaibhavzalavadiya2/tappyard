'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import '@/components/games/JellyBounce/jelly.css';
import GameHeader from '@/components/tappyard/GameHeader';
import type { GameState } from '@/components/games/JellyBounce/GameContainer';
import { JellyCube3D } from '@/components/games/JellyBounce/JellyCube3D';
import { GAME_CONFIG } from '@/lib/games/jelly-bounce/config';
import { Gem } from 'lucide-react';

const GameContainer = dynamic(() => import('@/components/games/JellyBounce/GameContainer'), {
  ssr: false,
  loading: () => (
    <div className="flex-1 w-full h-full flex items-center justify-center bg-[#06131c] p-4">
      <div className="jelly-stage-card rounded-[28px] px-7 py-6 flex flex-col items-center gap-3 text-center">
        <JellyCube3D
          skin={GAME_CONFIG.JELLY_SKINS[0]}
          size="md"
          mood="happy"
          showPedestal
        />
        <div className="typo-game-title text-cyan-200 text-sm sm:text-base font-black tracking-wide">
          Booting 3D Track...
        </div>
      </div>
    </div>
  ),
});

export default function JellyBounceClient() {
  const [gameState, setGameState] = useState<GameState>('menu');

  return (
    <section
      data-game-state={gameState}
      className="w-full flex flex-col bg-[#081720] select-none"
    >
      {/* Sleek Top Bar with Back to TAPPYARD & H1 Game Title */}
      <GameHeader
        gameId="jelly-bounce"
        title="Jump Jelly Jump!"
        category="Arcade"
        icon={<Gem className="w-4 h-4 text-cyan-400" />}
      />

      {/* Game Viewport: calc(100dvh - top bar height) */}
      <main
        id="game-stage"
        className="relative w-full h-[calc(100dvh-3rem)] sm:h-[calc(100dvh-3.5rem)] overflow-hidden bg-[#081720] touch-none"
      >
        <GameContainer onGameStateChange={setGameState} />
      </main>
    </section>
  );
}
