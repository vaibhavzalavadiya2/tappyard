'use client';

import { useEffect, useCallback } from 'react';
import { GAME_CONFIG } from '@/lib/games/jelly-bounce/config';
import { JellyCube3D, Diamond3D } from './JellyCube3D';
import {
  RotateCcw,
  Palette,
  Volume2,
  VolumeX,
  Trophy,
  Sparkles,
  Swords,
} from 'lucide-react';
import { shareScoreChallenge } from '@/lib/challenge';

interface GameOverOverlayProps {
  distance: number;
  bestDistance: number;
  diamondsCollected: number;
  totalDiamonds: number;
  streak: number;
  closeCalls?: number;
  deathReason?: string;
  isNewRecord: boolean;
  isMuted: boolean;
  selectedSkin?: string;
  onRetry: () => void;
  onOpenShop: () => void;
  onToggleMute: () => void;
}

export default function GameOverOverlay({
  distance,
  bestDistance,
  diamondsCollected,
  totalDiamonds,
  streak,
  closeCalls = 0,
  deathReason = 'Fell into Chasm',
  isNewRecord,
  isMuted,
  selectedSkin,
  onRetry,
  onOpenShop,
  onToggleMute,
}: GameOverOverlayProps) {
  const activeSkin =
    GAME_CONFIG.JELLY_SKINS.find((s) => s.id === selectedSkin) ||
    GAME_CONFIG.JELLY_SKINS[0];

  const handleShare = useCallback(() => {
    shareScoreChallenge({
      gameTitle: 'Jump Jelly Jump!',
      gameSlug: 'jelly-bounce',
      score: distance,
      metric: 'm',
    });
  }, [distance]);

  // Keyboard controls for game-over: Space or R to restart, S to share, Esc for skins
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'KeyR') {
        e.preventDefault();
        onRetry();
      } else if (e.code === 'KeyS') {
        e.preventDefault();
        handleShare();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onOpenShop();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onRetry, handleShare, onOpenShop]);

  return (
    <div className="absolute inset-0 flex items-center justify-center z-20 p-3 sm:p-4 overflow-y-auto select-none animate-fade-in">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/65 backdrop-blur-sm pointer-events-none" />

      {/* Extruded 3D Run Summary Card */}
      <div className="jelly-stage-card relative my-auto rounded-[28px] p-4 sm:p-6 flex flex-col items-center gap-3 w-full max-w-sm animate-slide-up text-white">
        {/* Top Result Stage Row: 3D Mascot Bay + Score */}
        <div className="flex items-center gap-3.5 w-full">
          <div className="jelly-recessed-box w-20 h-20 sm:w-22 sm:h-22 shrink-0 rounded-2xl flex items-center justify-center p-1">
            <JellyCube3D
              skin={activeSkin}
              size="md"
              mood="dizzy"
              showPedestal
            />
          </div>

          <div className="flex flex-col items-start min-w-0 flex-1">
            <span className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/45 text-[10px] font-black tracking-wider text-rose-300 uppercase">
              {deathReason}
            </span>

            <div className="jelly-num-3d text-3xl sm:text-4xl font-black text-white tracking-tight leading-none mt-1.5 tabular-nums">
              {distance}
              <span className="text-base text-cyan-300 font-black ml-1">m</span>
            </div>

            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              <span className="flex items-center gap-1 text-[11px] text-amber-300 font-black tabular-nums">
                <Trophy className="w-3.5 h-3.5 text-amber-400" />
                Best {bestDistance}m
              </span>
              {isNewRecord && (
                <span className="px-2 py-0.5 rounded-full bg-gradient-to-b from-amber-300 to-amber-500 border border-white/60 border-b-2 border-b-amber-700 text-amber-950 text-[9px] font-black uppercase tracking-wider flex items-center gap-0.5 shadow-md">
                  <Sparkles className="w-2.5 h-2.5" />
                  NEW!
                </span>
              )}
            </div>
          </div>
        </div>

        {/* 3D Recessed Telemetry Pods */}
        <div className="grid grid-cols-3 gap-2 w-full">
          <div className="jelly-recessed-box rounded-2xl p-2 sm:p-2.5 text-center border-cyan-400/30">
            <div className="text-[10px] text-cyan-200/75 font-bold uppercase tracking-wider">
              Earned
            </div>
            <div className="text-cyan-300 font-black text-xs sm:text-sm flex items-center justify-center gap-1 mt-1 tabular-nums">
              <Diamond3D className="w-3.5 h-3.5" />
              +{diamondsCollected}
            </div>
          </div>

          <div className="jelly-recessed-box rounded-2xl p-2 sm:p-2.5 text-center border-amber-400/30">
            <div className="text-[10px] text-amber-200/75 font-bold uppercase tracking-wider">
              Streak
            </div>
            <div className="text-amber-300 font-black text-xs sm:text-sm mt-1 tabular-nums">
              x{Math.max(1, streak)}
            </div>
          </div>

          <div className="jelly-recessed-box rounded-2xl p-2 sm:p-2.5 text-center border-pink-400/30">
            <div className="text-[10px] text-pink-200/75 font-bold uppercase tracking-wider">
              Skims
            </div>
            <div className="text-pink-300 font-black text-xs sm:text-sm mt-1 tabular-nums">
              {closeCalls}
            </div>
          </div>
        </div>

        {/* Total Vault Strip */}
        <div className="jelly-recessed-box flex items-center justify-between w-full px-3.5 py-2 rounded-xl text-[11px]">
          <span className="text-slate-300 font-semibold">Vault Balance</span>
          <span className="text-cyan-200 font-black flex items-center gap-1.5 tabular-nums">
            <Diamond3D className="w-3.5 h-3.5" />
            {totalDiamonds} total
          </span>
        </div>

        {/* Extruded 3D Action Deck */}
        <div className="flex flex-col gap-2.5 w-full pt-0.5">
          <button
            type="button"
            onClick={onRetry}
            className="jelly-btn-3d jelly-btn-3d-cyan w-full h-12 rounded-2xl text-white font-black text-sm tracking-wide flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>RESTART</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="jelly-btn-3d jelly-btn-3d-pink w-full h-11 rounded-2xl text-white font-black text-xs tracking-wide flex items-center justify-center gap-2 cursor-pointer"
          >
            <Swords className="w-4 h-4 text-pink-100" />
            <span>CHALLENGE A FRIEND</span>
          </button>

          <div className="flex items-center gap-2 w-full">
            <button
              type="button"
              onClick={onOpenShop}
              className="jelly-btn-3d jelly-btn-3d-slate flex-1 h-11 min-h-[44px] rounded-2xl text-cyan-100 font-black text-xs flex items-center justify-center gap-2 cursor-pointer"
            >
              <Palette className="w-3.5 h-3.5 text-cyan-300" />
              <span>JELLY SKINS</span>
            </button>

            <button
              type="button"
              onClick={onToggleMute}
              className="jelly-btn-3d jelly-btn-3d-slate w-11 h-11 min-w-[44px] min-h-[44px] rounded-2xl text-slate-200 flex items-center justify-center cursor-pointer"
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              title={isMuted ? 'Sound Off' : 'Sound On'}
            >
              {isMuted ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4 text-cyan-300" />
              )}
            </button>
          </div>

          {/* Desktop Keyboard Hints */}
          <div className="hidden sm:flex items-center justify-center gap-2 text-[10px] text-slate-400 pt-0.5">
            <span>
              Press{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200 font-bold">
                Space
              </kbd>{' '}
              or{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200 font-bold">
                R
              </kbd>{' '}
              to restart
            </span>
            <span>•</span>
            <span>
              <kbd className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-200 font-bold">
                S
              </kbd>{' '}
              to challenge
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
