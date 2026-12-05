'use client';

import { useState, useEffect, useRef } from 'react';
import { Trophy, Zap, Pause, Flame } from 'lucide-react';
import { Diamond3D } from './JellyCube3D';

interface GameHUDProps {
  distance: number;
  bestDistance: number;
  diamonds: number;
  totalDiamonds: number;
  streak: number;
  isBoosting: boolean;
  isFever: boolean;
  feverProgress: number;
  speedMultiplier: number;
  theme: string;
  onPause: () => void;
}

export default function GameHUD({
  distance,
  bestDistance,
  totalDiamonds,
  streak,
  isBoosting,
  isFever,
  feverProgress,
  speedMultiplier,
  theme,
  onPause,
}: GameHUDProps) {
  const [diamondBounce, setDiamondBounce] = useState(false);
  const [milestoneToast, setMilestoneToast] = useState<string | null>(null);
  const lastMilestoneRef = useRef(0);
  const showTutorial = distance < 55;

  // Diamond pickup bounce effect
  useEffect(() => {
    if (totalDiamonds <= 0) return;
    let timer = 0;
    const raf = requestAnimationFrame(() => {
      setDiamondBounce(true);
      timer = window.setTimeout(() => setDiamondBounce(false), 300);
    });
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
    };
  }, [totalDiamonds]);

  // Milestone toast celebration
  useEffect(() => {
    const milestones = [100, 250, 500, 750, 1000, 1500, 2000];
    for (const m of milestones) {
      if (distance >= m && lastMilestoneRef.current < m) {
        lastMilestoneRef.current = m;
        let timer = 0;
        const raf = requestAnimationFrame(() => {
          setMilestoneToast(`★ ${m}m REACHED! ★`);
          timer = window.setTimeout(() => setMilestoneToast(null), 2500);
        });
        return () => {
          cancelAnimationFrame(raf);
          window.clearTimeout(timer);
        };
      }
    }
  }, [distance]);

  return (
    <div className="absolute inset-x-0 top-0 z-10 pointer-events-none pt-2.5 sm:pt-5 px-3 sm:px-6 safe-top select-none">
      {/* Top Cockpit Telemetry Row */}
      <div className="flex items-start justify-between max-w-4xl mx-auto gap-2">
        {/* Top-Left: 3D Extruded Diamond Vault Capsule */}
        <div
          className={`jelly-hud-pod flex items-center gap-1.5 sm:gap-2 rounded-2xl px-3 sm:px-3.5 py-2 transition-transform duration-200 ${
            diamondBounce
              ? 'scale-115 border-cyan-200 shadow-[0_0_20px_rgba(34,211,238,0.55)]'
              : 'scale-100'
          }`}
        >
          <Diamond3D className="w-4 h-4 sm:w-5 sm:h-5" />
          <span className="text-white font-black text-xs sm:text-sm tabular-nums tracking-wide">
            {totalDiamonds}
          </span>
        </div>

        {/* Top-Center: 3D Extruded Distance Reactor & Liquid Fever Tube */}
        <div className="flex flex-col items-center">
          <div className="flex items-baseline gap-1">
            <span className="jelly-num-3d text-3xl sm:text-5xl font-black text-white tracking-tight leading-none tabular-nums">
              {distance}
            </span>
            <span className="text-xs sm:text-sm font-black text-cyan-300 uppercase drop-shadow">
              m
            </span>
          </div>

          {/* 3D Glossy Cylindrical Fever Reactor Gauge */}
          <div className="relative w-28 sm:w-36 h-2.5 sm:h-3 rounded-full bg-[#041118]/90 border border-cyan-400/35 shadow-[inset_0_2px_6px_rgba(0,0,0,0.85),0_4px_12px_rgba(0,0,0,0.4)] overflow-hidden mt-1.5">
            {/* Segmented tick marks */}
            <div className="absolute inset-0 flex justify-evenly pointer-events-none z-10">
              <span className="w-px h-full bg-slate-950/60" />
              <span className="w-px h-full bg-slate-950/60" />
              <span className="w-px h-full bg-slate-950/60" />
            </div>

            <div
              className={`h-full rounded-full transition-all duration-200 ${
                isFever
                  ? 'bg-gradient-to-r from-amber-300 via-orange-400 to-pink-500 shadow-[0_0_12px_rgba(251,191,36,0.8)]'
                  : 'bg-gradient-to-r from-cyan-400 via-sky-400 to-emerald-400 shadow-[0_0_10px_rgba(34,211,238,0.65)]'
              }`}
              style={{ width: `${Math.round(feverProgress * 100)}%` }}
            />

            {/* Top specular glass shine streak */}
            <div className="absolute inset-x-1 top-0.5 h-[2px] rounded-full bg-white/40 pointer-events-none z-20" />
          </div>

          {/* Current Zone & Live Velocity Tag */}
          <div className="mt-1.5 px-2.5 py-0.5 rounded-full bg-[#061822]/85 border border-cyan-500/25 shadow-md flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-200">
            <span>{theme}</span>
            <span className="text-slate-500">•</span>
            <span className="text-cyan-300 tabular-nums">
              {speedMultiplier.toFixed(1)}x
            </span>
          </div>

          {/* Active Fever or Booster Ribbon */}
          {(isFever || isBoosting) && (
            <div
              className={`mt-1.5 px-3.5 py-1 rounded-full text-white font-black text-xs shadow-xl animate-bounce-in border border-white/60 border-b-[3px] flex items-center gap-1.5 ${
                isFever
                  ? 'bg-gradient-to-r from-amber-500 via-orange-500 to-pink-500 border-b-rose-700 shadow-amber-500/45'
                  : 'bg-gradient-to-r from-cyan-400 via-blue-500 to-pink-500 border-b-indigo-800 shadow-cyan-500/35'
              }`}
            >
              {isFever ? (
                <Flame className="w-3.5 h-3.5 fill-white" />
              ) : (
                <Zap className="w-3.5 h-3.5 fill-white" />
              )}
              <span>
                {isFever
                  ? `FEVER MAGNET x${streak} (2x 💎)`
                  : `BOOST ${streak > 1 ? `x${streak}` : ''}!`}
              </span>
            </div>
          )}
        </div>

        {/* Top-Right: Best Record Pod + Tactile 3D Pause Keycap */}
        <div className="flex items-center gap-2">
          {bestDistance > 0 && (
            <div className="jelly-hud-pod hidden sm:flex items-center gap-1.5 rounded-2xl px-3 py-2 text-xs text-amber-300 font-black border-amber-400/35 tabular-nums">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              <span>{bestDistance}m</span>
            </div>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPause();
            }}
            className="jelly-btn-3d jelly-btn-3d-slate pointer-events-auto w-11 h-11 min-w-[44px] min-h-[44px] rounded-2xl flex items-center justify-center cursor-pointer"
            aria-label="Pause"
          >
            <Pause className="w-4 h-4 fill-white text-white" />
          </button>
        </div>
      </div>

      {/* Celebratory 3D Milestone Toast Banner */}
      {milestoneToast && (
        <div className="flex justify-center mt-2 pointer-events-none animate-bounce-in">
          <div className="px-4 py-1.5 rounded-full bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 border border-white/75 border-b-[4px] border-b-amber-700 shadow-[0_10px_24px_rgba(245,158,11,0.45)] text-slate-950 font-black text-[11px] tracking-wider uppercase">
            {milestoneToast}
          </div>
        </div>
      )}

      {/* Floating Beginner Steering + Jump Keycap Pill */}
      {showTutorial && distance < 55 && (
        <div className="flex justify-center mt-5 sm:mt-8">
          <div className="jelly-hud-pod px-4 py-2 rounded-full text-cyan-100 text-[11px] sm:text-xs font-bold shadow-lg flex items-center gap-2">
            <span className="sm:hidden">Slide to steer • Tap to Jump</span>
            <span className="hidden sm:inline">
              Drag or A/D to steer • Space / Tap to Jump • S to Slam
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
