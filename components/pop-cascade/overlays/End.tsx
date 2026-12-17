'use client';

import { ROUNDS } from '@/lib/pop-cascade/constants';
import { fmt } from '@/lib/pop-cascade/format';
import type { RelicId, RunState } from '@/lib/pop-cascade/types';
import { RotateCcw } from 'lucide-react';

interface EndOverlayProps {
  run: RunState;
  isNewBest: boolean;
  onPlayAgain: () => void;
  onMenu: () => void;
}

export default function EndOverlay({ run, isNewBest, onPlayAgain, onMenu }: EndOverlayProps) {
  const won = run.state === 'won';
  const roundsCleared = won ? ROUNDS : Math.max(0, run.round - 1);
  const upgradesCount = (Object.keys(run.relics) as RelicId[]).reduce(
    (sum, k) => sum + (run.relics[k] || 0),
    0,
  );

  return (
    <div
      data-testid="pc-end"
      data-outcome={won ? 'won' : 'dead'}
      className="absolute inset-0 z-20 flex flex-col justify-between bg-[#120a24]/88 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div className="my-auto flex flex-col gap-3">
        <div className="rounded-2xl border-[3px] border-[#0d0620] bg-[#24103f] p-4 text-center shadow-[0_6px_0_#0d0620]">
          <div className="flex items-center justify-center gap-2">
            <span
              className={`rounded-full border-2 border-[#0d0620] px-3 py-0.5 text-[11px] font-bold uppercase ${
                won ? 'bg-[#ffd23f] text-[#0d0620]' : 'bg-[#ff5a5a] text-[#fff6ff]'
              }`}
            >
              {won ? 'Jackpot cracked!' : 'Out of balls'}
            </span>
            {isNewBest && (
              <span className="rounded-full border-2 border-[#0d0620] bg-[#4cf0a0] px-2.5 py-0.5 text-[11px] font-bold uppercase text-[#0d0620]">
                New best
              </span>
            )}
          </div>

          <div className="pc-display mt-2 text-5xl text-[#fff6ff] drop-shadow-[0_3px_0_#0d0620]">
            {roundsCleared} / {ROUNDS}
          </div>
          <p className="mt-0.5 text-xs font-bold uppercase tracking-wider text-[#b9a2e0]">
            Rounds cleared
          </p>
        </div>

        {/* Stat Tiles */}
        <div className="grid grid-cols-2 gap-2 rounded-2xl border-[3px] border-[#0d0620] bg-[#24103f] p-3 text-center shadow-[0_6px_0_#0d0620]">
          <div className="rounded-xl bg-[#33185a] p-2">
            <div className="text-[10px] font-bold uppercase text-[#b9a2e0]">Best drop</div>
            <div className="pc-display text-lg text-[#38e8ff]">{fmt(run.stats.bestDrop)}</div>
          </div>
          <div className="rounded-xl bg-[#33185a] p-2">
            <div className="text-[10px] font-bold uppercase text-[#b9a2e0]">Drops</div>
            <div className="pc-display text-lg text-[#fff6ff]">{run.stats.drops}</div>
          </div>
          <div className="rounded-xl bg-[#33185a] p-2">
            <div className="text-[10px] font-bold uppercase text-[#b9a2e0]">Pops</div>
            <div className="pc-display text-lg text-[#ff5fc8]">{run.stats.pops}</div>
          </div>
          <div className="rounded-xl bg-[#33185a] p-2">
            <div className="text-[10px] font-bold uppercase text-[#b9a2e0]">Longest chain</div>
            <div className="pc-display text-lg text-[#ffd23f]">{run.stats.maxChain}</div>
          </div>
          <div className="rounded-xl bg-[#33185a] p-2">
            <div className="text-[10px] font-bold uppercase text-[#b9a2e0]">Upgrades</div>
            <div className="pc-display text-lg text-[#4cf0a0]">{upgradesCount}</div>
          </div>
          <div className="rounded-xl bg-[#33185a] p-2">
            <div className="text-[10px] font-bold uppercase text-[#b9a2e0]">
              {won ? 'Final round' : 'Died on round'}
            </div>
            <div className="pc-display text-lg text-[#fff6ff]">{run.round}</div>
          </div>
        </div>

        <button
          type="button"
          data-testid="pc-again"
          onClick={onPlayAgain}
          className="pc-btn pc-display flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#ff5fc8] text-xl text-[#0d0620] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38e8ff]"
        >
          <RotateCcw className="h-5 w-5" />
          Play again
        </button>

        <button
          type="button"
          data-testid="pc-menu-btn"
          onClick={onMenu}
          className="pc-btn pc-display flex min-h-[46px] w-full items-center justify-center rounded-2xl bg-[#33185a] text-base text-[#fff6ff] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38e8ff]"
        >
          Menu
        </button>
      </div>
    </div>
  );
}
