'use client';

import { useEffect, useRef, useState } from 'react';
import { BH, BW } from '@/lib/pop-cascade/constants';
import { canPop, drop, newRun, pop, step } from '@/lib/pop-cascade/sim';
import type { RunState } from '@/lib/pop-cascade/types';
import { createInitialUiState, renderPopCascade } from './renderer';

export default function PopCascadeDebug() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runRef = useRef<RunState>(newRun(2026));
  const uiRef = useRef(createInitialUiState(false));
  const [phaseLabel, setPhaseLabel] = useState<string>('aim');

  const redraw = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const run = runRef.current;
    if (!ctx) return;
    uiRef.current.displayTotal = run.total;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    renderPopCascade(ctx, run, uiRef.current, run.t);
    setPhaseLabel(
      `${run.state} · round=${run.round} · balls=${run.balls} · total=${run.total} · lit=${run.drop?.lit ?? 0}`,
    );
  };

  useEffect(() => {
    redraw();
  }, []);

  return (
    <div className="min-h-screen bg-[#120a24] text-[#fff6ff] p-4 flex flex-col items-center gap-3">
      <div className="text-xs font-mono text-[#38e8ff]">{phaseLabel}</div>
      <canvas
        ref={canvasRef}
        width={BW}
        height={BH}
        className="w-[360px] h-[640px] rounded-2xl border border-[#5a35a0]"
      />
      <div className="flex flex-wrap gap-2 text-xs font-bold">
        <button
          type="button"
          onClick={() => {
            drop(runRef.current, 180);
            redraw();
          }}
          className="px-3 py-1.5 rounded-lg bg-[#ff5fc8] text-[#0d0620]"
        >
          Drop Center
        </button>
        <button
          type="button"
          onClick={() => {
            for (let i = 0; i < 15; i++) step(runRef.current, 1 / 60);
            redraw();
          }}
          className="px-3 py-1.5 rounded-lg bg-[#33185a]"
        >
          Step 15f
        </button>
        <button
          type="button"
          onClick={() => {
            if (canPop(runRef.current)) pop(runRef.current);
            redraw();
          }}
          className="px-3 py-1.5 rounded-lg bg-[#38e8ff] text-[#0d0620]"
        >
          Force Pop
        </button>
        <button
          type="button"
          onClick={() => {
            const run = newRun(2026);
            run.state = 'tally';
            run.tally = { chips: 80, mult: 3, slot: 10, score: 2400, lit: 12, chain: 12, pops: 1 };
            run.tallyT = 1.25;
            runRef.current = run;
            redraw();
          }}
          className="px-3 py-1.5 rounded-lg bg-[#ffd23f] text-[#0d0620]"
        >
          Preview Tally
        </button>
        <button
          type="button"
          onClick={() => {
            runRef.current = newRun(2026);
            redraw();
          }}
          className="px-3 py-1.5 rounded-lg bg-[#24103f] border border-[#5a35a0]"
        >
          Reset
        </button>
      </div>
    </div>
  );
}
