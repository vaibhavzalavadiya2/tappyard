'use client';

import { useState, useEffect, useCallback, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { GAME_CONFIG } from '@/lib/games/jelly-bounce/config';
import type { GameProgress } from '@/lib/games/jelly-bounce/progress';
import { audioManager } from '@/lib/games/jelly-bounce/audio';
import { JellyCube3D, Diamond3D } from './JellyCube3D';
import {
  Trophy,
  Play,
  Palette,
  Volume2,
  VolumeX,
  X,
  Check,
  Lock,
} from 'lucide-react';

interface MainMenuProps {
  bestScore: number;
  isMuted: boolean;
  onPlay: () => void;
  onToggleMute: () => void;
  progress: GameProgress | null;
  onSelectSkin: (skinId: string) => void;
  onUnlockSkin?: (skinId: string) => void;
  initialShowSkins?: boolean;
  onCloseSkins?: () => void;
}

const emptySubscribe = () => () => {};

export default function MainMenu({
  bestScore,
  isMuted,
  onPlay,
  onToggleMute,
  progress,
  onSelectSkin,
  onUnlockSkin,
  initialShowSkins = false,
  onCloseSkins,
}: MainMenuProps) {
  const [showSkins, setShowSkins] = useState(initialShowSkins);
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const handleCloseModal = useCallback(() => {
    setShowSkins(false);
    onCloseSkins?.();
    requestAnimationFrame(() => {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    });
  }, [onCloseSkins]);

  // Allow pressing Space or Enter on the start menu to launch, or Escape to close shop
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.repeat) return;
      if (showSkins) {
        if (e.key === 'Escape') {
          e.preventDefault();
          handleCloseModal();
        }
        return;
      }
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLAnchorElement
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        e.stopPropagation();
        onPlay();
      } else if (
        e.code === 'Enter' &&
        !(e.target instanceof HTMLButtonElement)
      ) {
        e.preventDefault();
        e.stopPropagation();
        onPlay();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [showSkins, onPlay, handleCloseModal]);

  const activeSkin =
    GAME_CONFIG.JELLY_SKINS.find((s) => s.id === progress?.selectedSkin) ||
    GAME_CONFIG.JELLY_SKINS[0];
  const unlockedCount = progress?.unlockedSkins.length ?? 1;
  const totalSkins = GAME_CONFIG.JELLY_SKINS.length;

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center z-10 pointer-events-auto p-3 sm:p-5 select-none overflow-hidden">
      {/* Depth Vignette Allowing Live 3D Track Canvas Behind to Breathe */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(6, 28, 40, 0.25) 0%, rgba(4, 15, 22, 0.72) 68%, rgba(2, 9, 15, 0.9) 100%)',
        }}
      />

      {/* Centered 3D Start Lounge */}
      <div className="relative flex flex-col items-center gap-2.5 sm:gap-3.5 w-full max-w-[390px] max-h-[calc(100dvh-56px)] justify-center my-auto">
        {/* Top Floating 3D Status Pods */}
        <div className="flex items-center justify-center gap-2.5 w-full">
          <div className="jelly-hud-pod flex items-center gap-2 rounded-2xl px-3.5 py-1.5 sm:py-2">
            <Diamond3D className="w-4 h-4 sm:w-5 sm:h-5" />
            <div className="flex items-baseline gap-1.5">
              <span className="text-white font-black text-xs sm:text-sm tabular-nums tracking-wide">
                {progress?.totalDiamonds ?? 0}
              </span>
              <span className="text-[9px] sm:text-[10px] text-cyan-300/85 font-extrabold uppercase tracking-wider">
                Diamonds
              </span>
            </div>
          </div>

          {bestScore > 0 && (
            <div className="jelly-hud-pod flex items-center gap-1.5 rounded-2xl px-3.5 py-1.5 sm:py-2 border-amber-400/40">
              <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.6)]" />
              <span className="text-amber-300 font-black text-xs sm:text-sm tabular-nums">
                {bestScore}m
              </span>
            </div>
          )}
        </div>

        {/* Main 3D Beveled Showcase Stage Card */}
        <div className="jelly-stage-card relative w-full rounded-[28px] p-4 sm:p-5 flex flex-col items-center gap-2.5 sm:gap-3 text-white">
          {/* Top Glossy Specular Edge Pill */}
          <div
            className="w-16 h-1 rounded-full bg-gradient-to-r from-cyan-400 via-white/90 to-pink-400 opacity-85 -mt-1"
            aria-hidden="true"
          />

          {/* Title Stack (Visual Showcase — H1 lives cleanly in GameHeader) */}
          <div className="text-center select-none w-full">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#061822]/90 border border-cyan-400/35 shadow-inner mb-1">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_#22d3ee]" />
              <span className="text-[9px] sm:text-[10px] font-black tracking-[0.2em] text-cyan-300 uppercase">
                3D Endless Runner
              </span>
            </div>

            <div
              className="relative inline-block text-3xl sm:text-4xl font-black tracking-tight uppercase leading-[1.02] select-none"
              aria-hidden="true"
            >
              {/* Solid 3D Extruded Depth Layer Strictly Behind */}
              <div
                className="absolute inset-0 translate-y-[4px] pointer-events-none jelly-title-3d text-[#072a3b]"
                aria-hidden="true"
              >
                JUMP JELLY JUMP!
              </div>
              {/* Crisp Sunlit Foreground Faces */}
              <div className="relative z-10 drop-shadow-[0_2px_0_rgba(8,51,68,0.85)]">
                <span className="bg-gradient-to-b from-white via-cyan-100 to-cyan-300 bg-clip-text text-transparent">
                  JUMP JELLY
                </span>{' '}
                <span className="bg-gradient-to-b from-white via-pink-200 to-rose-400 bg-clip-text text-transparent">
                  JUMP!
                </span>
              </div>
            </div>
          </div>

          {/* Interactive 3D Mascot Podium Bay */}
          <button
            type="button"
            onClick={() => setShowSkins(true)}
            aria-label={`Customize jelly skin (${activeSkin.name})`}
            className="jelly-recessed-box group relative w-full rounded-2xl py-2.5 sm:py-3 px-3 flex flex-col items-center justify-center overflow-hidden cursor-pointer transition-colors hover:border-cyan-400/45"
          >
            {/* Horizon Neon Spotlight Behind Cube */}
            <div
              className="absolute inset-x-6 bottom-2 h-12 rounded-full blur-xl opacity-45 pointer-events-none"
              style={{
                background:
                  'radial-gradient(ellipse at center, rgba(34,211,238,0.55) 0%, rgba(236,72,153,0.2) 60%, transparent 100%)',
              }}
            />

            <JellyCube3D
              skin={activeSkin}
              size="lg"
              mood="happy"
              showPedestal
              interactive
            />

            <div className="mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-950/75 border border-cyan-400/30 text-[10px] font-bold text-cyan-200 group-hover:border-cyan-300/60 transition-colors">
              <span>{activeSkin.name}</span>
              <span className="text-slate-500">•</span>
              <span className="text-cyan-400">Tap to customize</span>
            </div>
          </button>

          {/* Compact 3D Keycap Controls Strip */}
          <div className="grid grid-cols-3 gap-1.5 w-full text-center">
            <div className="jelly-recessed-box rounded-xl py-1.5 px-1.5 flex flex-col items-center">
              <span className="text-[9px] sm:text-[10px] font-black text-cyan-300 uppercase tracking-wide">
                A / D • Drag
              </span>
              <span className="text-[9px] text-slate-300 font-medium">Steer</span>
            </div>
            <div className="jelly-recessed-box rounded-xl py-1.5 px-1.5 flex flex-col items-center">
              <span className="text-[9px] sm:text-[10px] font-black text-emerald-300 uppercase tracking-wide">
                Space • Tap
              </span>
              <span className="text-[9px] text-slate-300 font-medium">Jump</span>
            </div>
            <div className="jelly-recessed-box rounded-xl py-1.5 px-1.5 flex flex-col items-center">
              <span className="text-[9px] sm:text-[10px] font-black text-pink-300 uppercase tracking-wide">
                S • ↓ Swipe
              </span>
              <span className="text-[9px] text-slate-300 font-medium">Slam</span>
            </div>
          </div>

          {/* Primary Extruded 3D PLAY Button */}
          <button
            type="button"
            onClick={onPlay}
            className="jelly-btn-3d jelly-btn-3d-cyan w-full h-12 sm:h-14 rounded-2xl text-white text-base sm:text-lg font-black tracking-wide uppercase flex items-center justify-center gap-2.5 cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300"
          >
            <Play className="w-5 h-5 fill-white drop-shadow" />
            <span className="drop-shadow-sm">PLAY NOW</span>
          </button>

          {/* Bottom Tactile Action Row */}
          <div className="flex items-center gap-2.5 w-full pt-0.5">
            <button
              type="button"
              onClick={() => setShowSkins(true)}
              className="jelly-btn-3d jelly-btn-3d-slate flex-1 h-11 min-h-[44px] px-4 rounded-2xl text-cyan-100 text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
            >
              <Palette className="w-4 h-4 text-cyan-300 shrink-0" />
              <span>Jelly Skins</span>
              <span className="px-1.5 py-0.5 rounded-md bg-cyan-500/20 border border-cyan-400/35 text-[10px] text-cyan-200 tabular-nums">
                {unlockedCount}/{totalSkins}
              </span>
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
        </div>

        <div className="hidden sm:block text-[10px] text-slate-300/80">
          Press{' '}
          <kbd className="px-1.5 py-0.5 rounded-md bg-slate-900/90 border border-cyan-500/35 text-cyan-200 font-bold shadow-inner">
            Space
          </kbd>{' '}
          to launch run
        </div>
      </div>

      {/* 3D Character Skins Vault Modal */}
      {showSkins &&
        progress &&
        mounted &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/75 backdrop-blur-md pointer-events-auto overflow-y-auto animate-fade-in">
            <div className="jelly-stage-card relative my-auto rounded-[28px] p-4 sm:p-6 w-full max-w-md animate-slide-up flex flex-col gap-3.5 max-h-[92dvh] overflow-y-auto text-white">
              {/* Modal Header */}
              <div className="flex items-center justify-between pb-2.5 border-b border-cyan-400/20">
                <div>
                  <h3 className="font-black text-white text-base sm:text-lg tracking-tight">
                    3D Jelly Vault
                  </h3>
                  <p className="text-[11px] text-cyan-300/75 font-medium">
                    Equip or unlock glossy cube skins
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="jelly-hud-pod px-2.5 py-1 rounded-full flex items-center gap-1.5">
                    <Diamond3D className="w-3.5 h-3.5" />
                    <span className="text-cyan-200 text-xs font-black tabular-nums">
                      {progress.totalDiamonds}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="jelly-btn-3d jelly-btn-3d-slate w-9 h-9 min-w-[40px] min-h-[40px] rounded-xl text-slate-200 flex items-center justify-center cursor-pointer"
                    aria-label="Close"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Featured 3D Turntable Banner */}
              <div className="jelly-recessed-box rounded-2xl px-4 py-3 flex items-center gap-4">
                <JellyCube3D
                  skin={activeSkin}
                  size="md"
                  mood="happy"
                  showPedestal
                />
                <div className="min-w-0 flex-1">
                  <div className="text-[10px] font-black uppercase tracking-widest text-cyan-400">
                    Equipped Runner
                  </div>
                  <div className="text-lg font-black text-white truncate">
                    {activeSkin.name}
                  </div>
                  <div className="text-[11px] text-slate-300/80">
                    {unlockedCount} of {totalSkins} skins unlocked
                  </div>
                </div>
              </div>

              {/* 3D Pedestal Skins Grid */}
              <div className="grid grid-cols-2 min-[370px]:grid-cols-3 gap-2.5 sm:gap-3">
                {GAME_CONFIG.JELLY_SKINS.map((skin) => {
                  const isUnlocked = progress.unlockedSkins.includes(skin.id);
                  const isSelected = progress.selectedSkin === skin.id;
                  const canAfford = progress.totalDiamonds >= skin.unlockCost;

                  return (
                    <button
                      type="button"
                      key={skin.id}
                      onClick={() => {
                        if (isUnlocked) {
                          audioManager.buttonClick();
                          onSelectSkin(skin.id);
                        } else if (canAfford && onUnlockSkin) {
                          audioManager.boost();
                          onUnlockSkin(skin.id);
                        }
                      }}
                      className={`relative flex flex-col items-center justify-between gap-1.5 p-2.5 sm:p-3 rounded-2xl border-b-4 transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-gradient-to-b from-cyan-900/75 to-[#082636] border border-cyan-300/70 border-b-cyan-600 shadow-[0_0_20px_rgba(34,211,238,0.35)] ring-2 ring-cyan-400/50'
                          : isUnlocked
                          ? 'bg-gradient-to-b from-[#153c4f] to-[#0a212e] hover:from-[#1b4a61] border border-cyan-500/25 border-b-[#041118] active:translate-y-0.5'
                          : canAfford
                          ? 'bg-gradient-to-b from-amber-950/50 to-[#112430] hover:from-amber-900/60 border border-amber-400/45 border-b-amber-800 active:translate-y-0.5'
                          : 'bg-[#07141c]/80 opacity-65 border border-slate-800 border-b-slate-950'
                      }`}
                    >
                      <div className="py-0.5">
                        <JellyCube3D skin={skin} size="sm" mood="happy" />
                      </div>

                      <span className="text-[11px] font-extrabold text-slate-100 text-center leading-tight">
                        {skin.name}
                      </span>

                      {isSelected ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-cyan-400/20 border border-cyan-300/45 text-[9px] font-black text-cyan-200 uppercase">
                          <Check className="w-2.5 h-2.5" />
                          Active
                        </span>
                      ) : isUnlocked ? (
                        <span className="px-2 py-0.5 rounded-full bg-slate-900/70 text-[9px] font-bold text-slate-300 uppercase">
                          Select
                        </span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black tabular-nums ${
                            canAfford
                              ? 'bg-amber-400/20 border border-amber-400/50 text-amber-200'
                              : 'bg-slate-950/80 border border-slate-700/70 text-slate-400'
                          }`}
                        >
                          {!canAfford && <Lock className="w-2.5 h-2.5" />}
                          <Diamond3D className="w-3 h-3" />
                          <span>{skin.unlockCost}</span>
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Modal Done Button */}
              <button
                type="button"
                onClick={handleCloseModal}
                className="jelly-btn-3d jelly-btn-3d-cyan w-full h-11 rounded-2xl text-white font-black text-xs uppercase tracking-wider cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
