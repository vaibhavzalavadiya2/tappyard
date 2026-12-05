'use client';

import { GAME_CONFIG } from '@/lib/games/jelly-bounce/config';
import { JellyCube3D } from './JellyCube3D';
import { Play, RotateCcw, Volume2, VolumeX } from 'lucide-react';

interface PauseOverlayProps {
  distance: number;
  selectedSkin?: string;
  onResume: () => void;
  onRestart: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
}

export default function PauseOverlay({
  distance,
  selectedSkin,
  onResume,
  onRestart,
  isMuted,
  onToggleMute,
}: PauseOverlayProps) {
  const activeSkin =
    GAME_CONFIG.JELLY_SKINS.find((s) => s.id === selectedSkin) ||
    GAME_CONFIG.JELLY_SKINS[0];

  return (
    <div className="absolute inset-0 flex items-center justify-center z-20 p-4 select-none animate-fade-in">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/65 backdrop-blur-sm"
        onClick={onResume}
      />

      {/* Extruded 3D Pause Chassis Card */}
      <div className="jelly-stage-card relative rounded-[28px] p-5 sm:p-7 flex flex-col items-center gap-3.5 w-full max-w-xs animate-slide-up text-white">
        {/* Top Accent Pill */}
        <div className="px-3 py-1 rounded-full bg-[#061822]/90 border border-cyan-400/35 text-[11px] font-black tracking-[0.22em] text-cyan-200 uppercase shadow-inner">
          Run Paused
        </div>

        {/* Chilling 3D Jelly Mascot */}
        <JellyCube3D skin={activeSkin} size="md" mood="chill" showPedestal />

        {/* Recessed 3D Distance Readout Chamber */}
        <div className="jelly-recessed-box w-full rounded-2xl py-3 px-4 text-center">
          <div className="text-[10px] text-cyan-300/85 font-extrabold uppercase tracking-widest">
            Distance Reached
          </div>
          <div className="jelly-num-3d text-4xl font-black text-white mt-0.5 tabular-nums leading-none">
            {distance}
            <span className="text-sm text-cyan-300 ml-1">m</span>
          </div>
          <p className="text-[10px] text-slate-300/85 mt-2 leading-tight">
            Drag / A-D steer • Tap / Space jump • S / Down slam
          </p>
        </div>

        {/* Tactile 3D Buttons */}
        <div className="flex flex-col gap-2.5 w-full pt-0.5">
          <button
            type="button"
            onClick={onResume}
            className="jelly-btn-3d jelly-btn-3d-emerald w-full h-12 rounded-2xl text-white font-black text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-white" />
            <span>RESUME</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="jelly-btn-3d jelly-btn-3d-slate w-full h-11 rounded-2xl text-cyan-100 font-extrabold text-xs tracking-wide flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-cyan-300" />
            <span>RESTART RUN</span>
          </button>

          <a
            href="#game-details"
            onClick={onResume}
            className="text-[11px] text-cyan-300 hover:text-white transition-colors text-center underline pt-0.5"
          >
            How to play and tips ↓
          </a>
        </div>

        {/* Sound Toggle Pill */}
        <button
          type="button"
          onClick={onToggleMute}
          className="jelly-btn-3d jelly-btn-3d-slate px-3.5 py-1.5 min-h-[36px] rounded-full text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer"
        >
          {isMuted ? (
            <>
              <VolumeX className="w-3.5 h-3.5 text-rose-400" />
              <span>Sound Off</span>
            </>
          ) : (
            <>
              <Volume2 className="w-3.5 h-3.5 text-cyan-300" />
              <span>Sound On</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
