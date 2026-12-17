'use client';

import { Play } from 'lucide-react';

interface PauseOverlayProps {
  onResume: () => void;
  onQuit: () => void;
}

export default function PauseOverlay({ onResume, onQuit }: PauseOverlayProps) {
  return (
    <div
      data-testid="pc-pause"
      className="absolute inset-0 z-30 flex items-center justify-center bg-[#120a24]/84 backdrop-blur-xs p-5"
    >
      <div className="flex w-full max-w-[290px] flex-col gap-3 rounded-2xl border-[3px] border-[#0d0620] bg-[#24103f] p-5 text-center shadow-[0_6px_0_#0d0620]">
        <h2 className="pc-display text-3xl text-[#fff6ff]">PAUSED</h2>

        <button
          type="button"
          data-testid="pc-resume"
          onClick={onResume}
          className="pc-btn pc-display flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#ff5fc8] text-lg text-[#0d0620] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38e8ff]"
        >
          <Play className="h-5 w-5 fill-current" />
          Resume
        </button>

        <button
          type="button"
          data-testid="pc-quit"
          onClick={onQuit}
          className="pc-btn pc-display flex min-h-[46px] w-full items-center justify-center rounded-2xl bg-[#33185a] text-base text-[#fff6ff] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#38e8ff]"
        >
          Quit run
        </button>
      </div>
    </div>
  );
}
