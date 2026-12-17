'use client';

import { RELICS } from '@/lib/pop-cascade/constants';
import { lv } from '@/lib/pop-cascade/sim';
import type { RelicId, RunState } from '@/lib/pop-cascade/types';
import { RefreshCw } from 'lucide-react';

interface DraftOverlayProps {
  run: RunState;
  gold: number;
  round: number;
  offer: RelicId[];
  onPick: (id: RelicId) => void;
  onReroll: () => void;
}

export default function DraftOverlay({
  run,
  gold,
  round,
  offer,
  onPick,
  onReroll,
}: DraftOverlayProps) {
  return (
    <div
      data-testid="pc-draft"
      className="absolute inset-0 z-20 flex flex-col justify-between bg-[#120a24]/88 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div className="my-auto flex flex-col gap-3">
        {/* Header */}
        <div className="rounded-2xl border-[3px] border-[#0d0620] bg-[#24103f] p-3.5 text-center shadow-[0_6px_0_#0d0620]">
          <div className="inline-block rounded-full border-2 border-[#0d0620] bg-[#4cf0a0] px-3 py-0.5 text-[11px] font-bold uppercase text-[#0d0620]">
            Pick an upgrade
          </div>
          <h2 className="pc-display mt-1 text-2xl sm:text-3xl text-[#fff6ff]">
            Round {round} cleared
          </h2>
          <p className="mt-1 flex items-center justify-center gap-1.5 text-xs font-medium text-[#b9a2e0]">
            <span className="inline-block h-3 w-3 rounded-full border border-[#0d0620] bg-[#ffd23f]" />
            <strong className="text-[#ffd23f]">{gold} gold</strong>
            <span>· spare balls become gold</span>
          </p>
        </div>

        {/* 3 Relic Cards */}
        <div className="flex flex-col gap-2.5">
          {offer.map((id) => {
            const spec = RELICS.find((r) => r.id === id);
            if (!spec) return null;
            const curLv = lv(run, id);
            const nextLv = curLv + 1;
            return (
              <button
                key={id}
                type="button"
                data-testid={`pc-relic-${id}`}
                onClick={() => onPick(id)}
                className="pc-btn flex min-h-[68px] w-full items-center gap-3 rounded-2xl bg-[#33185a] p-3 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38e8ff]"
              >
                <span
                  className="pc-display flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[3px] border-[#0d0620] text-lg text-[#0d0620]"
                  style={{ background: spec.c }}
                  aria-hidden="true"
                >
                  {spec.g}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="pc-display text-lg text-[#fff6ff] truncate">{spec.n}</span>
                    <span
                      className={`shrink-0 rounded-full border border-[#0d0620] px-2 py-0.5 text-[10px] font-bold uppercase ${
                        curLv === 0
                          ? 'bg-[#38e8ff] text-[#0d0620]'
                          : 'bg-[#ffd23f] text-[#0d0620]'
                      }`}
                    >
                      {curLv === 0 ? 'NEW' : `LV ${curLv} → ${nextLv}`}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs font-medium leading-snug text-[#b9a2e0]">
                    {spec.d(nextLv)}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Reroll Button */}
        <button
          type="button"
          data-testid="pc-reroll"
          disabled={gold < 1}
          onClick={onReroll}
          className={`pc-btn flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl text-sm font-bold cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38e8ff] ${
            gold >= 1
              ? 'bg-[#38e8ff] text-[#0d0620]'
              : 'bg-[#24103f] text-[#b9a2e0]/50 cursor-not-allowed'
          }`}
        >
          <RefreshCw className="h-4 w-4" />
          Reroll · 1 gold
        </button>
      </div>
    </div>
  );
}
