'use client';

import { useEffect, useCallback } from 'react';
import { GAME_CONFIG } from '@/game/config';
import { RotateCcw, Palette, Volume2, VolumeX, Trophy, Gem, Sparkles, Share2, Swords } from 'lucide-react';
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
  const activeTopHex = '#' + activeSkin.topColor.toString(16).padStart(6, '0');
  const activeFaceHex = '#' + activeSkin.color.toString(16).padStart(6, '0');
  const activeSideHex = '#' + activeSkin.sideColor.toString(16).padStart(6, '0');
  const activeEyeHex = '#' + activeSkin.eyeColor.toString(16).padStart(6, '0');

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
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm pointer-events-none" />

      {/* Compact Unclipped Game Over Modal Card */}
      <div
        className="relative my-auto bg-gradient-to-b from-[#0f2c3a] to-[#0a1b24] rounded-3xl shadow-2xl p-5 sm:p-6 flex flex-col items-center gap-3
        w-full max-w-sm border border-cyan-500/30 animate-slide-up text-white"
      >
        {/* Top Row: Avatar Badge + Status */}
        <div className="flex items-center gap-3 w-full">
          <div className="w-14 h-14 sm:w-16 sm:h-16 shrink-0 rounded-2xl bg-gradient-to-br from-[#163f52] to-[#0a1e28] border border-cyan-400/70 p-1.5 shadow-lg flex items-center justify-center">
            <svg viewBox="0 0 80 80" className="w-full h-full drop-shadow-md">
              <rect x="18" y="24" width="44" height="42" rx="8" fill={activeFaceHex} />
              <path d="M 22 24 L 30 16 L 62 16 L 58 24 Z" fill={activeTopHex} />
              <path d="M 58 24 L 62 16 L 68 28 L 62 60 Z" fill={activeSideHex} />
              <line x1="28" y1="42" x2="38" y2="47" stroke={activeEyeHex} strokeWidth="3" strokeLinecap="round" />
              <line x1="52" y1="47" x2="42" y2="42" stroke={activeEyeHex} strokeWidth="3" strokeLinecap="round" />
              <path d="M 34 56 Q 40 51 46 56" stroke={activeEyeHex} strokeWidth="2.5" fill="none" strokeLinecap="round" />
            </svg>
          </div>
          <div className="flex flex-col items-start min-w-0">
            <span className="text-[11px] font-black tracking-widest text-rose-400 uppercase">
              {deathReason}
            </span>
            <div className="text-3xl sm:text-4xl font-black text-white tracking-tight leading-none mt-0.5">
              {distance}
              <span className="text-base text-cyan-300 font-bold ml-1">m</span>
            </div>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              <span className="flex items-center gap-1 text-[11px] text-amber-300 font-bold">
                <Trophy className="w-3 h-3 text-amber-400" />
                Best {bestDistance}m
              </span>
              {isNewRecord && (
                <span className="px-2 py-0.5 rounded-full bg-gradient-to-r from-amber-400 to-yellow-400 text-amber-950 text-[9px] font-black uppercase tracking-wider flex items-center gap-0.5">
                  <Sparkles className="w-2.5 h-2.5" />
                  NEW!
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Run Telemetry Strip */}
        <div className="grid grid-cols-3 gap-2 w-full">
          <div className="bg-[#0a1e27] rounded-2xl p-2 border border-cyan-500/20 text-center">
            <div className="text-[10px] text-slate-400 font-medium">Earned</div>
            <div className="text-cyan-300 font-black text-xs sm:text-sm flex items-center justify-center gap-1 mt-0.5">
              <Gem className="w-3 h-3 text-cyan-400" />
              +{diamondsCollected}
            </div>
          </div>
          <div className="bg-[#0a1e27] rounded-2xl p-2 border border-amber-500/20 text-center">
            <div className="text-[10px] text-slate-400 font-medium">Max Streak</div>
            <div className="text-amber-300 font-black text-xs sm:text-sm mt-0.5">
              x{Math.max(1, streak)}
            </div>
          </div>
          <div className="bg-[#0a1e27] rounded-2xl p-2 border border-pink-500/20 text-center">
            <div className="text-[10px] text-slate-400 font-medium">Close Calls</div>
            <div className="text-pink-300 font-black text-xs sm:text-sm mt-0.5">
              {closeCalls}
            </div>
          </div>
        </div>

        {/* Wallet Total bar */}
        <div className="flex items-center justify-between w-full bg-[#081720]/80 px-3.5 py-1.5 rounded-xl border border-cyan-500/15 text-[11px]">
          <span className="text-slate-400">Wallet Balance</span>
          <span className="text-cyan-300 font-black flex items-center gap-1">
            <Gem className="w-3 h-3 text-cyan-400" />
            {totalDiamonds} total
          </span>
        </div>

        {/* Buttons Row */}
        <div className="flex flex-col gap-2 w-full">
          {/* RESTART Button */}
          <button
            onClick={onRetry}
            className="w-full h-11 rounded-2xl text-white font-black text-sm shadow-xl shadow-cyan-500/20
              bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500
              transition-all hover:scale-102 active:scale-95 cursor-pointer flex items-center justify-center gap-2 border border-cyan-300/40"
          >
            <RotateCcw className="w-4 h-4" />
            <span>RESTART</span>
          </button>

          {/* CHALLENGE A FRIEND Button */}
          <button
            onClick={handleShare}
            className="w-full h-10 rounded-2xl text-white font-bold text-xs shadow-lg shadow-pink-500/15
              bg-gradient-to-r from-pink-500 via-purple-600 to-indigo-600 hover:from-pink-400 hover:to-purple-500
              transition-all hover:scale-102 active:scale-95 cursor-pointer flex items-center justify-center gap-2 border border-pink-400/40"
          >
            <Swords className="w-4 h-4 text-pink-200" />
            <span>CHALLENGE A FRIEND</span>
          </button>

          {/* SKINS / SHOP Button */}
          <button
            onClick={onOpenShop}
            className="w-full h-10 rounded-2xl text-cyan-200 font-bold text-xs
              bg-[#123646] hover:bg-[#184457] transition-all active:scale-95 cursor-pointer
              flex items-center justify-center gap-2 border border-cyan-500/30"
          >
            <Palette className="w-3.5 h-3.5 text-cyan-300" />
            <span>JELLY SKINS</span>
          </button>

          {/* Desktop Keyboard Hints */}
          <div className="hidden sm:flex items-center justify-center gap-2 text-[10px] text-slate-400/80 pt-0.5">
            <span>Press <kbd className="px-1 py-0.2 rounded bg-slate-800 border border-slate-700 text-slate-300">Space</kbd> or <kbd className="px-1 py-0.2 rounded bg-slate-800 border border-slate-700 text-slate-300">R</kbd> to restart</span>
            <span>•</span>
            <span><kbd className="px-1 py-0.2 rounded bg-slate-800 border border-slate-700 text-slate-300">S</kbd> to challenge</span>
          </div>
        </div>

        {/* Sound Toggle */}
        <button
          onClick={onToggleMute}
          className="text-xs text-slate-400 hover:text-white transition-colors cursor-pointer flex items-center gap-1.5"
        >
          {isMuted ? (
            <>
              <VolumeX className="w-3.5 h-3.5" />
              <span>Sound Off</span>
            </>
          ) : (
            <>
              <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
              <span>Sound On</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
