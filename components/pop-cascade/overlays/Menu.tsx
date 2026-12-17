'use client';

import { fmt } from '@/lib/pop-cascade/format';
import type { PopCascadeSaveV1 } from '@/lib/pop-cascade/types';
import { Play } from 'lucide-react';

interface MenuOverlayProps {
  save: PopCascadeSaveV1;
  onPlay: () => void;
}

const STEPS = [
  'Drag to aim, release to drop.',
  'Every peg it touches lights up. Lit pegs charge the pop.',
  'Tap to POP: lit pegs explode in a chain and the ball flies up again.',
  'Beat the quota, pick an upgrade, survive 8 rounds.',
];

export default function MenuOverlay({ save, onPlay }: MenuOverlayProps) {
  return (
    <div
      data-testid="pc-menu"
      className="absolute inset-0 z-20 flex flex-col justify-between bg-[#120a24]/78 backdrop-blur-[2px] p-4 overflow-y-auto"
    >
      <div className="my-auto flex flex-col gap-3">
        {/* Title & Tagline */}
        <div className="rounded-2xl border-[3px] border-[#0d0620] bg-[#24103f]/95 p-4 text-center shadow-[0_6px_0_#0d0620]">
          <h2 className="pc-display text-4xl sm:text-5xl leading-[0.95] text-[#fff6ff] drop-shadow-[0_3px_0_#0d0620]">
            POP <span className="text-[#ff5fc8]">CASCADE</span>
          </h2>
          <p className="mt-2 text-xs sm:text-sm font-medium leading-snug text-[#b9a2e0]">
            Drop the gumball. Light up pegs. Tap at the right moment and the whole board blows in a chain.
          </p>
        </div>

        {/* 4 Numbered How-to Steps */}
        <div className="rounded-2xl border-[3px] border-[#0d0620] bg-[#24103f]/95 p-3.5 shadow-[0_6px_0_#0d0620]">
          <ol className="space-y-2 text-xs sm:text-[13px] text-[#fff6ff]">
            {STEPS.map((txt, idx) => (
              <li key={idx} className="flex items-start gap-2.5">
                <span className="pc-display flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-[#0d0620] bg-[#38e8ff] text-xs text-[#0d0620]">
                  {idx + 1}
                </span>
                <span className="leading-snug">{txt}</span>
              </li>
            ))}
          </ol>
        </div>

        {/* Player Local Stats (ONLY if the player has played) */}
        {save.runs > 0 && (
          <div
            data-testid="pc-stats"
            className="grid grid-cols-4 gap-1.5 rounded-2xl border-[3px] border-[#0d0620] bg-[#33185a]/95 p-2.5 text-center shadow-[0_5px_0_#0d0620]"
          >
            <div>
              <div className="text-[10px] font-bold uppercase text-[#b9a2e0]">Best Rnd</div>
              <div className="pc-display text-lg text-[#ffd23f]">{save.bestRound}/8</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-[#b9a2e0]">Best Drop</div>
              <div className="pc-display text-lg text-[#38e8ff]">{fmt(save.bestDrop)}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-[#b9a2e0]">Runs</div>
              <div className="pc-display text-lg text-[#fff6ff]">{save.runs}</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-[#b9a2e0]">Wins</div>
              <div className="pc-display text-lg text-[#4cf0a0]">{save.wins}</div>
            </div>
          </div>
        )}

        {/* Primary Play CTA + Key Hint */}
        <button
          type="button"
          data-testid="pc-play"
          onClick={onPlay}
          className="pc-btn pc-display flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#ff5fc8] py-3 text-2xl text-[#0d0620] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38e8ff]"
        >
          <Play className="h-6 w-6 fill-current" />
          PLAY
        </button>

        <p className="hidden sm:block text-center text-[11px] font-medium text-[#b9a2e0]">
          Keys: ← → / A D Aim · Space / Click Drop &amp; Pop · Esc / P Pause
        </p>
      </div>
    </div>
  );
}
