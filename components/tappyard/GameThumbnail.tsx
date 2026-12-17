'use client';

import { useId } from 'react';
import { Zap } from 'lucide-react';
import CupcakeIllustration from '@/components/games/Cupcake2048/CupcakeIllustration';

interface GameThumbnailProps {
  id: string;
  title: string;
  className?: string;
  variant?: 'card' | 'avatar';
}

export default function GameThumbnail({
  id,
  title,
  className = 'w-full h-full',
  variant = 'card',
}: GameThumbnailProps) {
  const uid = useId().replace(/:/g, '');
  // Shared vignette overlay for all thumbnails
  const vignetteOverlay = (
    <div className="absolute inset-0 pointer-events-none z-[1] shadow-[inset_0_0_30px_rgba(0,0,0,0.5)]" />
  );

  // Avatar-specific optimized compact views for circular story avatars / small thumbnails
  if (variant === 'avatar') {
    if (id === 'jelly-bounce') {
      return (
        <div className={`relative overflow-hidden flex items-center justify-center bg-gradient-to-b from-[#081720] via-[#0d2836] to-[#081720] ${className}`}>
          <div className="relative w-8 h-8 sm:w-9 sm:h-9 drop-shadow-[0_4px_8px_rgba(0,240,255,0.35)]">
            <svg viewBox="0 0 80 80" className="w-full h-full">
              <polygon points="40,14 66,24 40,34 14,24" fill="#ff7aa8" />
              <polygon points="14,24 40,34 40,64 14,54" fill="#ff4d88" />
              <polygon points="40,34 66,24 66,54 40,64" fill="#cc2960" />
              <ellipse cx="32" cy="44" rx="7" ry="7" fill="white" />
              <ellipse cx="33" cy="44" rx="4" ry="4" fill="#220516" />
              <ellipse cx="31.5" cy="42" rx="1.5" ry="1.5" fill="white" />
            </svg>
          </div>
        </div>
      );
    }

    if (id === '2048-puzzle' || id === '2048') {
      return (
        <div className={`relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#071822] via-[#0b2837] to-[#05131b] ${className}`}>
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#05151f]/95 rounded-lg border border-amber-500/50 shadow-md">
            <div className="w-3.5 h-3.5 rounded-[3px] bg-gradient-to-br from-[#063345] to-cyan-500 text-white font-black text-[6.5px] flex items-center justify-center border border-cyan-300/50">
              1K
            </div>
            <div className="w-3.5 h-3.5 rounded-[3px] bg-gradient-to-br from-amber-500 to-yellow-300 text-amber-950 font-black text-[6.5px] flex items-center justify-center border border-yellow-100 ring-1 ring-amber-400/80">
              2K
            </div>
            <div className="w-3.5 h-3.5 rounded-[3px] bg-gradient-to-br from-indigo-950 to-blue-700 text-blue-100 font-black text-[6.5px] flex items-center justify-center border border-blue-400/50">
              512
            </div>
            <div className="w-3.5 h-3.5 rounded-[3px] bg-gradient-to-br from-purple-950 to-violet-700 text-violet-100 font-black text-[6.5px] flex items-center justify-center border border-violet-400/50">
              256
            </div>
          </div>
        </div>
      );
    }

    if (id === 'color-zen' || id === 'block-zen') {
      return (
        <div className={`relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#041419] via-[#07242c] to-[#030e13] ${className}`}>
          <div className="grid grid-cols-3 gap-0.5 p-1 bg-[#051821]/95 rounded-lg border border-teal-500/50 shadow-md">
            <div className="w-2.5 h-2.5 rounded-[2px] bg-gradient-to-br from-cyan-400 to-blue-500 border border-cyan-300/60" />
            <div className="w-2.5 h-2.5 rounded-[2px] bg-gradient-to-br from-emerald-400 to-teal-500 border border-emerald-300/60" />
            <div className="w-2.5 h-2.5 rounded-[2px] bg-gradient-to-br from-amber-400 to-yellow-500 border border-amber-300/60" />
            <div className="w-2.5 h-2.5 rounded-[2px] bg-gradient-to-br from-purple-400 to-indigo-500 border border-purple-300/60" />
            <div className="w-2.5 h-2.5 rounded-[2px] bg-gradient-to-br from-fuchsia-400 to-pink-500 border border-fuchsia-300/60" />
            <div className="w-2.5 h-2.5 rounded-[2px] bg-[#08222e]/40 border border-teal-500/20" />
          </div>
        </div>
      );
    }

    if (id === 'quick-tap' || id === 'cyber-dash') {
      return (
        <div className={`relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#0c0314] via-[#1c0827] to-[#08020e] ${className}`}>
          <div className="relative flex items-center justify-center gap-1">
            <div className="w-2.5 h-0.5 bg-gradient-to-r from-transparent to-cyan-400 shadow-[0_0_6px_#00f0ff]" />
            <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-cyan-400 to-fuchsia-500 flex items-center justify-center shadow-lg shadow-cyan-500/50 transform -rotate-12 border border-white/40">
              <Zap className="w-3 h-3 text-white" />
            </div>
          </div>
        </div>
      );
    }

    if (id === 'cupcake-2048' || id === 'cupcake') {
      return (
        <div className={`relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#240c2d] via-[#341142] to-[#1a0721] ${className}`}>
          <CupcakeIllustration value={2048} className="w-8 h-8 sm:w-9 sm:h-9 drop-shadow-[0_4px_8px_rgba(236,72,153,0.4)]" />
        </div>
      );
    }

    if (id === 'belt-sort') {
      return (
        <div className={`relative overflow-hidden flex items-center justify-center bg-gradient-to-b from-[#6ec6ff] via-[#5c86f5] to-[#162468] ${className}`}>
          <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
            {/* Mini perspective belt */}
            <polygon points="20,4 44,4 54,42 10,42" fill="#3a3f52" />
            <polygon points="17,4 20,4 10,42 6,42" fill="#a78bfa" />
            <polygon points="44,4 47,4 58,42 54,42" fill="#a78bfa" />
            {/* Gold zone */}
            <polygon points="12,33 52,33 54,42 10,42" fill="#ffd23f" />
            {/* Shapes */}
            <polygon points="32,9 39,17 25,17" fill="#ff3b30" />
            <rect x="24" y="18" width="16" height="10" rx="2.5" fill="#2fbf4a" />
            <ellipse cx="32" cy="34" rx="9" ry="6" fill="#1642bf" />
            <ellipse cx="32" cy="32" rx="9" ry="5.5" fill="#2f6bff" stroke="#92c2ff" strokeWidth="1" />
            {/* 4 bins */}
            <rect x="6" y="44" width="12" height="14" rx="3" fill="#2f6bff" stroke="#92c2ff" strokeWidth="1" />
            <rect x="19" y="44" width="12" height="14" rx="3" fill="#2fbf4a" stroke="#9cf5a8" strokeWidth="1" />
            <rect x="33" y="44" width="12" height="14" rx="3" fill="#ff3b30" stroke="#ffa19c" strokeWidth="1" />
            <rect x="46" y="44" width="12" height="14" rx="3" fill="#8a3ffc" stroke="#d4b5ff" strokeWidth="1" />
            <circle cx="12" cy="52" r="3" fill="#ffffff" />
            <rect x="22.5" y="49.5" width="5" height="5" rx="1" fill="#ffffff" />
            <polygon points="39,49 42,54.5 36,54.5" fill="#ffffff" />
            <path d="M52 49 L55 52 L52 55 L49 52 Z" fill="#ffffff" />
          </svg>
        </div>
      );
    }

    if (id === 'neon-ricochet') {
      return (
        <div className={`relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#060918] via-[#111940] to-[#1a0b33] ${className}`}>
          <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
            <rect x="8" y="9" width="14" height="14" rx="3" fill="#0891b2" stroke="#67e8f9" strokeWidth="1.2" />
            <rect x="25" y="9" width="14" height="14" rx="3" fill="#be185d" stroke="#f9a8d4" strokeWidth="1.2" />
            <polygon points="42,9 56,9 42,23" fill="#7e22ce" stroke="#d8b4fe" strokeWidth="1.2" strokeLinejoin="round" />
            <rect x="16" y="26" width="14" height="14" rx="3" fill="#d97706" stroke="#fde047" strokeWidth="1.2" />
            <polyline points="32,54 11,38 38,24" fill="none" stroke="#67e8f9" strokeWidth="2" strokeDasharray="3 3" strokeLinecap="round" />
            <circle cx="38" cy="24" r="3.8" fill="#ffffff" />
            <circle cx="32" cy="54" r="5" fill="#22d3ee" fillOpacity="0.35" stroke="#67e8f9" strokeWidth="1.5" />
            <circle cx="32" cy="54" r="2.3" fill="#ffffff" />
          </svg>
        </div>
      );
    }

    if (id === 'void-feast') {
      return (
        <div className={`relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#162468] via-[#4f59cc] to-[#0b1233] ${className}`}>
          <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
            <rect width="64" height="64" fill="#7580ee" />
            <rect x="25" y="0" width="14" height="64" fill="#4f59cc" />
            <rect x="0" y="25" width="64" height="14" fill="#4f59cc" />
            <circle cx="32" cy="34" r="17" fill="#0ea5e9" fillOpacity="0.35" />
            <circle cx="32" cy="34" r="13.5" fill="#050816" stroke="#38bdf8" strokeWidth="2" />
            <circle cx="32" cy="34" r="15.5" fill="none" stroke="#67e8f9" strokeWidth="1.5" strokeDasharray="3 2.5" />
            <rect x="10" y="10" width="14" height="12" rx="3" fill="#ff6b9d" stroke="#ffc7dc" strokeWidth="1.2" />
            <rect x="42" y="12" width="13" height="13" rx="3" fill="#8a6bff" stroke="#d7cbff" strokeWidth="1.2" />
            <circle cx="32" cy="34" r="4.5" fill="#ff6b9d" />
            <circle cx="48" cy="48" r="4.5" fill="#3de0c5" />
            <circle cx="15" cy="48" r="4" fill="#1e293b" stroke="#ff6b6b" strokeWidth="1.2" />
          </svg>
        </div>
      );
    }

    if (id === 'bendroom') {
      return (
        <div className={`relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#070B24] via-[#121D52] to-[#1D0F47] ${className}`}>
          <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
            <path
              d="M16 10 L44 10 Q52 10 52 18 L52 22 Q60 32 52 42 L52 46 Q52 54 44 54 L16 54 Q8 54 8 46 L8 18 Q8 10 16 10 Z"
              fill="#0d1744"
              stroke="#30DDF4"
              strokeWidth="3.5"
            />
            <polygon points="22,19 27,24 22,29 17,24" fill="#EC62DE" stroke="#fff" strokeWidth="1" />
            <circle cx="40" cy="41" r="7" fill="none" stroke="#30DDF4" strokeWidth="2.5" />
            <circle cx="40" cy="41" r="2.5" fill="#fff" />
            <circle cx="24" cy="40" r="6" fill="#30DDF4" stroke="#fff" strokeWidth="1.5" />
            <circle cx="56" cy="32" r="4.5" fill="rgba(236,98,222,0.5)" stroke="#fff" strokeWidth="1.2" />
          </svg>
        </div>
      );
    }

    if (id === 'jam-out') {
      return (
        <div className={`relative overflow-hidden flex items-center justify-center bg-[#dfe7ff] ${className}`}>
          <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
            <rect width="64" height="64" fill="#dfe7ff" />
            <rect x="10" y="10" width="44" height="44" rx="8" fill="#ffffff" stroke="#111111" strokeWidth="2.5" />
            <rect x="15" y="16" width="22" height="10" rx="3" fill="#ffd23f" stroke="#111111" strokeWidth="2" />
            <rect x="15" y="32" width="10" height="16" rx="3" fill="#2ec4b6" stroke="#111111" strokeWidth="2" />
            <rect x="30" y="36" width="19" height="11" rx="3" fill="#ff5a5f" stroke="#111111" strokeWidth="2" />
            <rect x="40" y="15" width="10" height="17" rx="3" fill="#7b6cff" stroke="#111111" strokeWidth="2" />
          </svg>
        </div>
      );
    }

    if (id === 'patang') {
      return (
        <div className={`relative overflow-hidden flex items-center justify-center bg-[#72c5f2] ${className}`}>
          <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
            <rect width="64" height="64" fill="#4fb4ee" />
            <circle cx="14" cy="14" r="7" fill="#fff8df" />
            <line x1="8" y1="60" x2="26" y2="24" stroke="#3b2a20" strokeWidth="1.5" />
            <line x1="56" y1="60" x2="44" y2="26" stroke="#3b2a20" strokeWidth="1.5" />
            <polygon points="26,10 38,22 26,35 14,22" fill="#e4572e" stroke="#3b2a20" strokeWidth="2" />
            <polygon points="26,10 38,22 26,22" fill="#fff1d6" />
            <polygon points="46,16 55,26 46,36 37,26" fill="#7b3f8c" stroke="#3b2a20" strokeWidth="2" />
            <polygon points="46,16 55,26 46,26" fill="#fff1d6" />
          </svg>
        </div>
      );
    }

    if (id === 'gyroglide') {
      return (
        <div className={`relative overflow-hidden flex items-center justify-center bg-[#101A39] ${className}`}>
          <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
            <rect width="64" height="64" fill="#111A42" />
            <path d="M16 44 A22 22 0 1 1 48 44" fill="none" stroke="#32C7F4" strokeWidth="5.5" strokeLinecap="round" />
            <circle cx="32" cy="34" r="11" fill="#FFFFFF" stroke="#101525" strokeWidth="2.5" />
            <circle cx="32" cy="34" r="7.5" fill="#242A54" stroke="#101525" strokeWidth="1.8" />
            <path d="M32 34 L29 27 A7.5 7.5 0 0 1 35 27 Z" fill="#FF9F1C" />
            <path d="M32 34 L39 31 A7.5 7.5 0 0 1 39 37 Z" fill="#FFD13F" />
            <path d="M32 34 L29 41 A7.5 7.5 0 0 1 35 41 Z" fill="#FF9F1C" />
            <path d="M32 34 L25 31 A7.5 7.5 0 0 1 25 37 Z" fill="#FFD13F" />
            <circle cx="32" cy="34" r="2.8" fill="#FFD43B" stroke="#101525" strokeWidth="1.5" />
          </svg>
        </div>
      );
    }

    if (id === 'project-mender') {
      return (
        <div className={`relative overflow-hidden flex items-center justify-center bg-[#1b3648] ${className}`}>
          <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
            <defs>
              <linearGradient id={`pmAvSky-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2c4e7c" />
                <stop offset="60%" stopColor="#6c96c2" />
                <stop offset="100%" stopColor="#efc79f" />
              </linearGradient>
            </defs>
            <rect width="64" height="64" fill={`url(#pmAvSky-${uid})`} />
            <circle cx="15" cy="14" r="10" fill="rgba(255,244,199,0.4)" />
            <circle cx="15" cy="14" r="4.5" fill="#fff7dc" />
            <polygon points="2,46 22,46 18,62 6,60" fill="#465264" />
            <polygon points="12,46 22,46 18,62 12,59" fill="#637387" />
            <rect x="2" y="42" width="21" height="6" rx="2.5" fill="#9ab558" />
            <polygon points="40,44 63,44 59,62 45,60" fill="#465264" />
            <polygon points="51,44 63,44 59,62 51,59" fill="#637387" />
            <rect x="39" y="40" width="24" height="6" rx="2.5" fill="#9ab558" />
            <rect x="46" y="14" width="6" height="27" rx="1.5" fill="#d3c4a5" />
            <rect x="31" y="13" width="22" height="5" rx="2" fill="#805c43" />
            <circle cx="34" cy="22" r="5" fill="none" stroke="#ffc447" strokeWidth="2.8" />
            <path d="M34 26 Q30 35 23 40" fill="none" stroke="#fff3b8" strokeWidth="2.2" strokeLinecap="round" />
            <g transform="translate(22,41) rotate(-14)">
              <ellipse cx="-1" cy="-6" rx="1.7" ry="4.5" fill="#ffdfaa" />
              <ellipse cx="2" cy="-5.5" rx="1.7" ry="4.5" fill="#ffdfaa" />
              <circle cx="0" cy="0" r="4.6" fill="#d96b2f" />
              <polygon points="-4,2 4,2 6,9 -6,9" fill="#b4462a" />
            </g>
            <circle cx="33" cy="36" r="2.8" fill="#8ef3ff" />
            <ellipse cx="33" cy="36" rx="5" ry="1.8" fill="none" stroke="#ffe49c" strokeWidth="1.1" />
          </svg>
        </div>
      );
    }

    if (id === 'clutch-master') {
      return (
        <div className={`relative overflow-hidden flex items-center justify-center bg-[#0b0f14] ${className}`}>
          <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
            <defs>
              <linearGradient id={`cmAvSky-${uid}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#2c639e" />
                <stop offset="60%" stopColor="#94c6e8" />
                <stop offset="100%" stopColor="#dcebf6" />
              </linearGradient>
            </defs>
            <rect width="64" height="36" fill={`url(#cmAvSky-${uid})`} />
            <polygon points="0,36 22,16 44,36" fill="#516c85" />
            <polygon points="28,36 48,18 64,34 64,36" fill="#466078" />
            <rect y="34" width="64" height="30" fill="#4f7c39" />
            <polygon points="18,34 46,34 60,64 4,64" fill="#323943" />
            <line x1="32" y1="36" x2="32" y2="62" stroke="#f1f5f9" strokeWidth="2" strokeDasharray="5 4" />
            <rect x="21" y="34" width="22" height="12" rx="4" fill="#c8232c" />
            <polygon points="24,35 40,35 38,29 26,29" fill="#16212c" />
            <circle cx="25" cy="39" r="2.2" fill="#ff5544" />
            <circle cx="39" cy="39" r="2.2" fill="#ff5544" />
            <rect x="23" y="45" width="4" height="4" rx="1" fill="#11161d" />
            <rect x="37" y="45" width="4" height="4" rx="1" fill="#11161d" />
            <circle cx="51" cy="14" r="8" fill="#151c24" stroke="#ffb547" strokeWidth="1.8" />
            <line x1="51" y1="14" x2="55" y2="10" stroke="#ffb547" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
      );
    }

    if (id === 'slip-shatter') {
      return (
        <div className={`relative overflow-hidden flex items-center justify-center bg-[#070b14] ${className}`}>
          <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
            <rect width="64" height="64" fill="#08101f" />
            <rect x="4" y="8" width="56" height="48" rx="8" fill="none" stroke="#22d3ee" strokeWidth="2.2" />
            <circle cx="20" cy="32" r="10" fill="#e63712" />
            <circle cx="44" cy="32" r="10" fill="#ff5e1a" />
            <line x1="30" y1="32" x2="34" y2="32" stroke="#22d3ee" strokeWidth="2.5" />
            <path d="M24 50 Q32 40 32 26" fill="none" stroke="#5bff38" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="32" cy="23" r="4.8" fill="#ffffff" stroke="#5bff38" strokeWidth="2" />
          </svg>
        </div>
      );
    }

    if (id === 'pop-cascade') {
      return (
        <div className={`relative overflow-hidden flex items-center justify-center bg-[#120a24] ${className}`}>
          <svg viewBox="0 0 64 64" className="w-full h-full" aria-hidden="true">
            <rect width="64" height="64" fill="#180b34" />
            <rect x="5" y="5" width="54" height="54" rx="10" fill="#210d44" stroke="#ff5fc8" strokeWidth="2.2" />
            <circle cx="17" cy="18" r="3.4" fill="#59a8ff" />
            <circle cx="32" cy="16" r="3.4" fill="#ff9a3c" />
            <circle cx="47" cy="18" r="3.4" fill="#c06bff" />
            <circle cx="22" cy="32" r="4" fill="#ffffff" stroke="#38e8ff" strokeWidth="1.6" />
            <circle cx="42" cy="32" r="4" fill="#ffffff" stroke="#38e8ff" strokeWidth="1.6" />
            <circle cx="32" cy="31" r="14" fill="none" stroke="#38e8ff" strokeWidth="1.8" opacity="0.8" />
            <path d="M26 46 Q31 38 32 26" fill="none" stroke="#ff5fc8" strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="32" cy="25" r="4.5" fill="#ff9de0" stroke="#0d0620" strokeWidth="1.3" />
            <rect x="24" y="48" width="16" height="8" rx="2.5" fill="#ffd23f" stroke="#0d0620" strokeWidth="1" />
          </svg>
        </div>
      );
    }

    return (
      <div className={`relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-violet-900 to-purple-950 ${className}`}>
        <Zap className="w-5 h-5 text-fuchsia-300" />
      </div>
    );
  }

  // Shared floating particles (CSS-only via pseudo-elements on wrapper)
  const particleLayer = (
    <div className="absolute inset-0 pointer-events-none z-[1] overflow-hidden">
      <div className="absolute w-1 h-1 rounded-full bg-white/20 top-[15%] left-[20%] animate-[float_4s_ease-in-out_infinite]" />
      <div className="absolute w-1.5 h-1.5 rounded-full bg-white/15 top-[60%] left-[75%] animate-[float_5s_ease-in-out_1s_infinite]" />
      <div className="absolute w-1 h-1 rounded-full bg-white/25 top-[35%] left-[50%] animate-[float_6s_ease-in-out_2s_infinite]" />
      <div className="absolute w-0.5 h-0.5 rounded-full bg-white/20 top-[80%] left-[30%] animate-[float_4.5s_ease-in-out_0.5s_infinite]" />
      <div className="absolute w-1 h-1 rounded-full bg-white/15 top-[10%] left-[85%] animate-[float_5.5s_ease-in-out_1.5s_infinite]" />
    </div>
  );

  if (id === 'jelly-bounce') {
    return (
      <div className={`relative overflow-hidden flex items-center justify-center bg-gradient-to-b from-[#04111c] via-[#0a2736] to-[#04121b] ${className}`}>
        {/* Full-bleed neon skyline & grid horizon */}
        <svg
          viewBox="0 0 320 240"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${uid}-jb-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#04101a" />
              <stop offset="52%" stopColor="#0a293a" />
              <stop offset="100%" stopColor="#04131e" />
            </linearGradient>
            <radialGradient id={`${uid}-jb-orb`} cx="58%" cy="32%" r="48%">
              <stop offset="0%" stopColor="#00f0ff" stopOpacity="0.34" />
              <stop offset="45%" stopColor="#ff4d88" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#04131e" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="320" height="240" fill={`url(#${uid}-jb-sky)`} />
          <rect width="320" height="240" fill={`url(#${uid}-jb-orb)`} />
          {/* Ambient neon grid / speed lines */}
          <g stroke="#00f0ff" strokeOpacity="0.12" strokeWidth="1">
            <line x1="0" y1="90" x2="320" y2="90" />
            <line x1="0" y1="126" x2="320" y2="126" />
            <line x1="0" y1="168" x2="320" y2="168" />
            <line x1="160" y1="54" x2="-10" y2="240" />
            <line x1="160" y1="54" x2="330" y2="240" />
          </g>
          {/* Distant stars */}
          <circle cx="42" cy="34" r="1.4" fill="#a5f3fc" opacity="0.6" />
          <circle cx="94" cy="22" r="1.1" fill="#f9a8d4" opacity="0.55" />
          <circle cx="256" cy="28" r="1.5" fill="#67e8f9" opacity="0.7" />
          <circle cx="284" cy="54" r="1" fill="#ffffff" opacity="0.5" />
          <circle cx="28" cy="76" r="1" fill="#ffffff" opacity="0.45" />
        </svg>

        {vignetteOverlay}

        {/* Centered scalable 3D runway chasm + jumping Pink Jelly Cube */}
        <svg
          viewBox="0 0 280 212"
          preserveAspectRatio="xMidYMid meet"
          className="relative z-[2] w-full h-full pointer-events-none transition-transform duration-300 group-hover/card:scale-[1.04]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${uid}-jb-deck`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#17526c" />
              <stop offset="100%" stopColor="#092433" />
            </linearGradient>
            <linearGradient id={`${uid}-jb-deck-far`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1d6280" />
              <stop offset="100%" stopColor="#0d3145" />
            </linearGradient>
            <linearGradient id={`${uid}-jb-arc`} x1="0" y1="1" x2="1" y2="0">
              <stop offset="0%" stopColor="#ff4d88" stopOpacity="0.9" />
              <stop offset="100%" stopColor="#00f0ff" stopOpacity="0.9" />
            </linearGradient>
            <linearGradient id={`${uid}-jb-gem`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#e0ffff" />
              <stop offset="50%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="#0284c7" />
            </linearGradient>
          </defs>

          {/* Far landing deck after chasm */}
          <polygon points="136,52 222,52 238,88 122,88" fill={`url(#${uid}-jb-deck-far)`} stroke="#22d3ee" strokeWidth="1.6" />
          <polygon points="122,88 238,88 238,97 122,97" fill="#061924" stroke="#0891b2" strokeWidth="1.2" />
          {/* Landing zone target glow */}
          <ellipse cx="182" cy="70" rx="22" ry="7" fill="#00f0ff" fillOpacity="0.22" stroke="#67e8f9" strokeWidth="1" strokeDasharray="3 2" />

          {/* Collectible Cyan Diamond floating over landing deck */}
          <g transform="translate(186, 36)">
            <ellipse cx="0" cy="24" rx="10" ry="3.5" fill="#00f0ff" fillOpacity="0.32" />
            <polygon points="0,-16 14,-2 0,14 -14,-2" fill={`url(#${uid}-jb-gem)`} stroke="#ecfeff" strokeWidth="1.3" />
            <polygon points="0,-16 14,-2 0,-1 -14,-2" fill="#ffffff" fillOpacity="0.38" />
            <line x1="0" y1="-16" x2="0" y2="14" stroke="#cffafe" strokeOpacity="0.65" strokeWidth="1" />
            {/* Sparkles */}
            <path d="M-20,-10 L-18,-5 L-13,-3 L-18,-1 L-20,4 L-22,-1 L-27,-3 L-22,-5 Z" fill="#67e8f9" />
            <circle cx="20" cy="-12" r="2" fill="#a5f3fc" />
          </g>

          {/* Chasm void glow between decks */}
          <ellipse cx="152" cy="112" rx="68" ry="8" fill="#00f0ff" fillOpacity="0.08" />

          {/* Near launch runway */}
          <polygon points="64,124 218,124 256,198 24,198" fill={`url(#${uid}-jb-deck)`} stroke="#00f0ff" strokeWidth="2" />
          <polygon points="24,198 256,198 256,207 24,207" fill="#04151f" stroke="#06b6d4" strokeWidth="1.3" />
          {/* Runway perspective side stripes */}
          <line x1="78" y1="126" x2="46" y2="196" stroke="#22d3ee" strokeOpacity="0.45" strokeWidth="2" />
          <line x1="204" y1="126" x2="234" y2="196" stroke="#22d3ee" strokeOpacity="0.45" strokeWidth="2" />
          {/* Danger lip glow along jump edge */}
          <line x1="65" y1="124" x2="217" y2="124" stroke="#f472b6" strokeWidth="2.5" strokeOpacity="0.85" />

          {/* Glowing cyan speed boost chevrons on runway */}
          <path d="M114,178 L140,162 L166,178" fill="none" stroke="#00f0ff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
          <path d="M119,160 L140,147 L161,160" fill="none" stroke="#67e8f9" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" opacity="0.72" />
          <path d="M124,144 L140,134 L156,144" fill="none" stroke="#cffafe" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" opacity="0.55" />

          {/* Parabolic leap arc across the chasm */}
          <path
            d="M92,132 Q126,56 176,70"
            fill="none"
            stroke={`url(#${uid}-jb-arc)`}
            strokeWidth="3.2"
            strokeDasharray="6 5"
            strokeLinecap="round"
          />
          <ellipse cx="102" cy="134" rx="18" ry="5" fill="#030d14" fillOpacity="0.55" />

          {/* Hero 3D Isometric Pink Cyclops Jelly Cube mid-leap */}
          <g transform="translate(114, 86) rotate(-10)">
            {/* Neon jump aura */}
            <circle cx="0" cy="4" r="38" fill="#ff4d88" fillOpacity="0.22" />
            {/* Cube Top Face */}
            <polygon points="0,-30 33,-16 0,-2 -33,-16" fill="#ff8ab5" stroke="#ffd6e5" strokeWidth="1.2" strokeLinejoin="round" />
            {/* Cube Front-Left Face */}
            <polygon points="-33,-16 0,-2 0,32 -33,18" fill="#ff4284" stroke="#ff9dc2" strokeWidth="1" strokeLinejoin="round" />
            {/* Cube Right Shadow Face */}
            <polygon points="0,-2 33,-16 33,18 0,32" fill="#be1853" stroke="#f43f7d" strokeWidth="1" strokeLinejoin="round" />
            {/* Glossy top highlight */}
            <ellipse cx="-3" cy="-16" rx="12" ry="4.5" fill="#ffffff" fillOpacity="0.32" />
            {/* Cyclops Eye looking toward landing pad & diamond */}
            <circle cx="-13" cy="11" r="10.5" fill="#ffffff" stroke="#881337" strokeWidth="1" />
            <circle cx="-10.5" cy="10.5" r="5.5" fill="#1e0412" />
            <circle cx="-13" cy="8.5" r="2.2" fill="#ffffff" />
            {/* Subtle cute cheek glint */}
            <ellipse cx="-24" cy="15" rx="3.2" ry="1.8" fill="#fda4af" fillOpacity="0.7" />
          </g>
        </svg>
      </div>
    );
  }

  if (id === '2048-puzzle' || id === '2048') {
    const gridTiles: Array<{
      r: number;
      c: number;
      val?: number;
      bg?: string;
      border?: string;
      text?: string;
      crown?: boolean;
      merging?: boolean;
    }> = [
      { r: 0, c: 0, val: 32, bg: `url(#${uid}-n-32)`, border: '#f9a8d4', text: '#ffffff' },
      { r: 0, c: 1, val: 256, bg: `url(#${uid}-n-256)`, border: '#c4b5fd', text: '#ffffff' },
      { r: 0, c: 2, val: 1024, bg: `url(#${uid}-n-1024)`, border: '#67e8f9', text: '#ffffff' },
      { r: 0, c: 3, val: 2048, bg: `url(#${uid}-n-2048)`, border: '#fef08a', text: '#422006', crown: true },

      { r: 1, c: 0, val: 512, bg: `url(#${uid}-n-512)`, border: '#93c5fd', text: '#ffffff', merging: true },
      { r: 1, c: 1, val: 512, bg: `url(#${uid}-n-512)`, border: '#93c5fd', text: '#ffffff', merging: true },
      { r: 1, c: 2, val: 128, bg: `url(#${uid}-n-128)`, border: '#7dd3fc', text: '#ffffff' },
      { r: 1, c: 3, val: 16, bg: `url(#${uid}-n-16)`, border: '#fdba74', text: '#ffffff' },

      { r: 2, c: 0, val: 64, bg: `url(#${uid}-n-64)`, border: '#fda4af', text: '#ffffff' },
      { r: 2, c: 1 },
      { r: 2, c: 2, val: 8, bg: `url(#${uid}-n-8)`, border: '#fed7aa', text: '#ffffff' },
      { r: 2, c: 3, val: 4, bg: `url(#${uid}-n-4)`, border: '#5eead4', text: '#f0fdfa' },

      { r: 3, c: 0, val: 16, bg: `url(#${uid}-n-16)`, border: '#fdba74', text: '#ffffff' },
      { r: 3, c: 1 },
      { r: 3, c: 2, val: 4, bg: `url(#${uid}-n-4)`, border: '#5eead4', text: '#f0fdfa' },
      { r: 3, c: 3, val: 2, bg: `url(#${uid}-n-2)`, border: '#bae6fd', text: '#e0f2fe' },
    ];

    return (
      <div className={`relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#04141e] via-[#0a2d40] to-[#04111a] ${className}`}>
        {/* Full-bleed neon circuit background */}
        <svg
          viewBox="0 0 320 240"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${uid}-n-bg`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#041521" />
              <stop offset="50%" stopColor="#0b2f42" />
              <stop offset="100%" stopColor="#05131d" />
            </linearGradient>
            <radialGradient id={`${uid}-n-glow`} cx="50%" cy="48%" r="55%">
              <stop offset="0%" stopColor="#f59e0b" stopOpacity="0.28" />
              <stop offset="55%" stopColor="#06b6d4" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#04111a" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="320" height="240" fill={`url(#${uid}-n-bg)`} />
          <rect width="320" height="240" fill={`url(#${uid}-n-glow)`} />
          <g stroke="#22d3ee" strokeOpacity="0.09" strokeWidth="1">
            <line x1="0" y1="60" x2="320" y2="60" />
            <line x1="0" y1="120" x2="320" y2="120" />
            <line x1="0" y1="180" x2="320" y2="180" />
            <line x1="80" y1="0" x2="80" y2="240" />
            <line x1="160" y1="0" x2="160" y2="240" />
            <line x1="240" y1="0" x2="240" y2="240" />
          </g>
        </svg>

        {vignetteOverlay}

        {/* Full 4x4 Neon Fusion Board */}
        <svg
          viewBox="0 0 280 212"
          preserveAspectRatio="xMidYMid meet"
          className="relative z-[2] w-full h-full pointer-events-none transition-transform duration-300 group-hover/card:scale-[1.04]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${uid}-n-2048`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#fbbf24" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
            <linearGradient id={`${uid}-n-1024`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#22d3ee" />
              <stop offset="100%" stopColor="#0e7490" />
            </linearGradient>
            <linearGradient id={`${uid}-n-512`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#60a5fa" />
              <stop offset="100%" stopColor="#1d4ed8" />
            </linearGradient>
            <linearGradient id={`${uid}-n-256`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#a78bfa" />
              <stop offset="100%" stopColor="#5b21b6" />
            </linearGradient>
            <linearGradient id={`${uid}-n-128`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#0369a1" />
            </linearGradient>
            <linearGradient id={`${uid}-n-64`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fb7185" />
              <stop offset="100%" stopColor="#be123c" />
            </linearGradient>
            <linearGradient id={`${uid}-n-32`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f472b6" />
              <stop offset="100%" stopColor="#9d174d" />
            </linearGradient>
            <linearGradient id={`${uid}-n-16`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#fb923c" />
              <stop offset="100%" stopColor="#c2410c" />
            </linearGradient>
            <linearGradient id={`${uid}-n-8`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#f59e0b" />
              <stop offset="100%" stopColor="#b45309" />
            </linearGradient>
            <linearGradient id={`${uid}-n-4`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#14b8a6" />
              <stop offset="100%" stopColor="#0f766e" />
            </linearGradient>
            <linearGradient id={`${uid}-n-2`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#0c4a6e" />
            </linearGradient>
          </defs>

          {/* Outer board shadow & glow (174x174 balanced away from edge badges) */}
          <rect x="53" y="16" width="174" height="174" rx="16" fill="#020b12" fillOpacity="0.88" stroke="#f59e0b" strokeOpacity="0.5" strokeWidth="1.8" />
          <rect x="56" y="19" width="168" height="168" rx="13" fill="#061926" />

          {/* 4x4 grid cells */}
          {gridTiles.map((tile) => {
            const tx = 62.5 + tile.c * 40;
            const ty = 25.5 + tile.r * 40;
            if (!tile.val) {
              return (
                <rect
                  key={`${tile.r}-${tile.c}`}
                  x={tx}
                  y={ty}
                  width="35"
                  height="35"
                  rx="7.5"
                  fill="#0b2434"
                  stroke="#164e63"
                  strokeOpacity="0.55"
                  strokeWidth="1.1"
                />
              );
            }

            const digits = String(tile.val).length;
            const fontSize = digits >= 4 ? 11.2 : digits === 3 ? 12.8 : 15;

            return (
              <g key={`${tile.r}-${tile.c}`}>
                {tile.crown && (
                  <rect
                    x={tx - 2.2}
                    y={ty - 2.2}
                    width="39.4"
                    height="39.4"
                    rx="9.5"
                    fill="none"
                    stroke="#facc15"
                    strokeOpacity="0.75"
                    strokeWidth="2.2"
                  />
                )}
                {tile.merging && (
                  <rect
                    x={tx - 1.4}
                    y={ty - 1.4}
                    width="37.8"
                    height="37.8"
                    rx="8.5"
                    fill="none"
                    stroke="#38bdf8"
                    strokeOpacity="0.55"
                    strokeWidth="1.6"
                  />
                )}
                <rect
                  x={tx}
                  y={ty}
                  width="35"
                  height="35"
                  rx="7.5"
                  fill={tile.bg}
                  stroke={tile.border}
                  strokeWidth="1.2"
                />
                {/* Gloss top strip */}
                <rect
                  x={tx + 2.5}
                  y={ty + 2.5}
                  width="30"
                  height="7"
                  rx="3.5"
                  fill="#ffffff"
                  fillOpacity={tile.crown ? 0.36 : 0.16}
                />
                <text
                  x={tx + 17.5}
                  y={ty + 18.5}
                  fill={tile.text}
                  fontSize={fontSize}
                  fontWeight="900"
                  fontFamily="system-ui, -apple-system, sans-serif"
                  textAnchor="middle"
                  dominantBaseline="central"
                  letterSpacing="-0.5"
                >
                  {tile.val}
                </text>
              </g>
            );
          })}

          {/* Active merge chevron between the two 512 tiles */}
          <g transform="translate(100, 83)">
            <circle cx="0" cy="0" r="8" fill="#0f172a" stroke="#38bdf8" strokeWidth="1.6" />
            <path d="M2.8,-3.2 L-2.2,0 L2.8,3.2" fill="none" stroke="#fef08a" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
          </g>

          {/* 2048 sparkle accents around top-right crown tile */}
          <path d="M219,20 L221,25 L226,27 L221,29 L219,34 L217,29 L212,27 L217,25 Z" fill="#fef08a" />
          <circle cx="177" cy="22" r="2" fill="#fde047" />
        </svg>
      </div>
    );
  }

  if (id === 'color-zen' || id === 'block-zen') {
    const placedCells: Array<[number, number, string, string]> = [
      // Keep top-left (0,0)-(0,1) clear for card badges; Cyan 2x2 placed clearly at (1,1)-(2,2)
      [1, 1, '#22d3ee', '#a5f3fc'],
      [1, 2, '#22d3ee', '#a5f3fc'],
      [2, 1, '#22d3ee', '#a5f3fc'],
      [2, 2, '#22d3ee', '#a5f3fc'],
      // Amber L-piece (top-mid)
      [0, 4, '#fbbf24', '#fde68a'],
      [0, 5, '#fbbf24', '#fde68a'],
      [1, 4, '#fbbf24', '#fde68a'],
      [2, 4, '#fbbf24', '#fde68a'],
      // Violet corner block (top-right)
      [0, 7, '#a855f7', '#e9d5ff'],
      [1, 7, '#a855f7', '#e9d5ff'],
      [2, 7, '#a855f7', '#e9d5ff'],
      [2, 6, '#a855f7', '#e9d5ff'],
      // Rose 1x1 / 2x1 accent
      [1, 6, '#fb7185', '#fecdd3'],
      [2, 0, '#fb7185', '#fecdd3'],
      // Row 3: FULL COMPLETED ROW clearing with bright mint-cyan burst!
      [3, 0, '#5eead4', '#ffffff'],
      [3, 1, '#5eead4', '#ffffff'],
      [3, 2, '#5eead4', '#ffffff'],
      [3, 3, '#5eead4', '#ffffff'],
      [3, 4, '#5eead4', '#ffffff'],
      [3, 5, '#5eead4', '#ffffff'],
      [3, 6, '#5eead4', '#ffffff'],
      [3, 7, '#5eead4', '#ffffff'],
      // Lower blocks leaving an exact 3-cell emerald L gap at (5,3),(6,3),(6,4)
      [5, 0, '#60a5fa', '#bfdbfe'],
      [5, 1, '#60a5fa', '#bfdbfe'],
      [6, 0, '#60a5fa', '#bfdbfe'],
      [6, 1, '#60a5fa', '#bfdbfe'],
      [5, 6, '#f472b6', '#fbcfe8'],
      [5, 7, '#f472b6', '#fbcfe8'],
      [7, 2, '#fb923c', '#fed7aa'],
      [7, 3, '#fb923c', '#fed7aa'],
      [7, 4, '#fb923c', '#fed7aa'],
    ];

    const cellMap = new Map<string, [string, string]>();
    placedCells.forEach(([r, c, fill, rim]) => {
      cellMap.set(`${r}-${c}`, [fill, rim]);
    });

    const ghostSet = new Set(['5-3', '6-3', '6-4']);

    return (
      <div className={`relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#031419] via-[#072a33] to-[#030f14] ${className}`}>
        <svg
          viewBox="0 0 320 240"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={`${uid}-cz-glow`} cx="50%" cy="42%" r="55%">
              <stop offset="0%" stopColor="#14b8a6" stopOpacity="0.28" />
              <stop offset="65%" stopColor="#0891b2" stopOpacity="0.1" />
              <stop offset="100%" stopColor="#030f14" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="320" height="240" fill="#04151b" />
          <rect width="320" height="240" fill={`url(#${uid}-cz-glow)`} />
          <g stroke="#2dd4bf" strokeOpacity="0.08" strokeWidth="1">
            <line x1="0" y1="80" x2="320" y2="80" />
            <line x1="0" y1="160" x2="320" y2="160" />
            <line x1="106" y1="0" x2="106" y2="240" />
            <line x1="214" y1="0" x2="214" y2="240" />
          </g>
        </svg>

        {vignetteOverlay}

        {/* Full 8x8 Zen Board + Piece Tray */}
        <svg
          viewBox="0 0 280 212"
          preserveAspectRatio="xMidYMid meet"
          className="relative z-[2] w-full h-full pointer-events-none transition-transform duration-300 group-hover/card:scale-[1.04]"
          aria-hidden="true"
        >
          {/* 8x8 Board Container (136x136 at x=72, y=10) */}
          <rect x="72" y="10" width="136" height="136" rx="14" fill="#041820" stroke="#2dd4bf" strokeOpacity="0.5" strokeWidth="1.8" />

          {Array.from({ length: 8 }).map((_, r) =>
            Array.from({ length: 8 }).map((__, c) => {
              const bx = 77.5 + c * 15.75;
              const by = 15.5 + r * 15.75;
              const tile = cellMap.get(`${r}-${c}`);
              const isGhost = ghostSet.has(`${r}-${c}`);
              const isClearing = r === 3;

              if (tile) {
                return (
                  <g key={`${r}-${c}`}>
                    <rect
                      x={bx}
                      y={by}
                      width="13.75"
                      height="13.75"
                      rx="3"
                      fill={tile[0]}
                      stroke={tile[1]}
                      strokeWidth={isClearing ? '1.3' : '0.9'}
                    />
                    <rect
                      x={bx + 1.8}
                      y={by + 1.5}
                      width="10.15"
                      height="3.2"
                      rx="1.5"
                      fill="#ffffff"
                      fillOpacity={isClearing ? 0.55 : 0.25}
                    />
                  </g>
                );
              }

              return (
                <rect
                  key={`${r}-${c}`}
                  x={bx}
                  y={by}
                  width="13.75"
                  height="13.75"
                  rx="3"
                  fill={isGhost ? '#10b981' : '#092631'}
                  fillOpacity={isGhost ? '0.22' : '0.95'}
                  stroke={isGhost ? '#34d399' : '#0f3c4c'}
                  strokeWidth={isGhost ? '1.2' : '0.8'}
                  strokeDasharray={isGhost ? '3 2' : undefined}
                />
              );
            }),
          )}

          {/* Horizontal Line Clear Energy Beam across row 3 */}
          <rect x="68" y="62.5" width="144" height="14" rx="7" fill="#ffffff" fillOpacity="0.22" />
          <path d="M60,64 L64,68 L68,70 L64,72 L60,76 L56,72 L52,70 L56,68 Z" fill="#a7f3d0" />
          <path d="M220,59 L223,63 L227,65 L223,67 L220,71 L217,67 L213,65 L217,63 Z" fill="#fef08a" />

          {/* Piece Selection Tray below board */}
          <rect x="48" y="153" width="184" height="42" rx="12" fill="#051c24" fillOpacity="0.92" stroke="#14b8a6" strokeOpacity="0.4" strokeWidth="1.4" />

          {/* Left Tray Piece: Amber 2x2 square */}
          <g transform="translate(67, 163.5)">
            <rect x="0" y="0" width="9.5" height="9.5" rx="2" fill="#fbbf24" stroke="#fde68a" strokeWidth="0.9" />
            <rect x="11.5" y="0" width="9.5" height="9.5" rx="2" fill="#fbbf24" stroke="#fde68a" strokeWidth="0.9" />
            <rect x="0" y="11.5" width="9.5" height="9.5" rx="2" fill="#fbbf24" stroke="#fde68a" strokeWidth="0.9" />
            <rect x="11.5" y="11.5" width="9.5" height="9.5" rx="2" fill="#fbbf24" stroke="#fde68a" strokeWidth="0.9" />
          </g>

          {/* Center Tray Piece (Active Hero Emerald L-piece ready to place) */}
          <g transform="translate(127, 159)">
            <rect x="-4" y="-3.5" width="32" height="32" rx="7.5" fill="#10b981" fillOpacity="0.22" />
            <rect x="0" y="0" width="11.5" height="11.5" rx="2.5" fill="#10b981" stroke="#a7f3d0" strokeWidth="1.1" />
            <rect x="0" y="13" width="11.5" height="11.5" rx="2.5" fill="#10b981" stroke="#a7f3d0" strokeWidth="1.1" />
            <rect x="13" y="13" width="11.5" height="11.5" rx="2.5" fill="#10b981" stroke="#a7f3d0" strokeWidth="1.1" />
          </g>

          {/* Dashed placement trajectory guide into open L-slot */}
          <path d="M139,155 L139,124" fill="none" stroke="#6ee7b7" strokeWidth="2.1" strokeDasharray="3.5 3" strokeLinecap="round" />
          <path d="M134,129 L139,122 L144,129" fill="none" stroke="#6ee7b7" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />

          {/* Right Tray Piece: Violet 3x1 horizontal bar */}
          <g transform="translate(182, 169)">
            <rect x="0" y="0" width="9.5" height="9.5" rx="2" fill="#a855f7" stroke="#e9d5ff" strokeWidth="0.9" />
            <rect x="11.5" y="0" width="9.5" height="9.5" rx="2" fill="#a855f7" stroke="#e9d5ff" strokeWidth="0.9" />
            <rect x="23" y="0" width="9.5" height="9.5" rx="2" fill="#a855f7" stroke="#e9d5ff" strokeWidth="0.9" />
          </g>
        </svg>
      </div>
    );
  }

  if (id === 'quick-tap' || id === 'cyber-dash') {
    const gates = [
      { x: 34, w: 24, topH: 50, botY: 122, color: '#00f0ff', fill: '#083344' },
      { x: 146, w: 28, topH: 72, botY: 146, color: '#c084fc', fill: '#2e1065' },
      { x: 228, w: 26, topH: 36, botY: 110, color: '#f472b6', fill: '#500724' },
    ];

    return (
      <div className={`relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#050b18] via-[#130829] to-[#050a14] ${className}`}>
        {/* Full-bleed starry neon cyber tunnel backdrop */}
        <svg
          viewBox="0 0 320 240"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${uid}-cd-bg`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#040d1a" />
              <stop offset="50%" stopColor="#14092d" />
              <stop offset="100%" stopColor="#050b16" />
            </linearGradient>
            <radialGradient id={`${uid}-cd-glow`} cx="45%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#a855f7" stopOpacity="0.28" />
              <stop offset="50%" stopColor="#00f0ff" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#050b16" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="320" height="240" fill={`url(#${uid}-cd-bg)`} />
          <rect width="320" height="240" fill={`url(#${uid}-cd-glow)`} />
          {/* Speed streak stars */}
          <line x1="20" y1="42" x2="64" y2="42" stroke="#00f0ff" strokeOpacity="0.25" strokeWidth="1.2" />
          <line x1="210" y1="54" x2="274" y2="54" stroke="#e879f9" strokeOpacity="0.22" strokeWidth="1.2" />
          <line x1="88" y1="184" x2="146" y2="184" stroke="#00f0ff" strokeOpacity="0.2" strokeWidth="1" />
          <circle cx="72" cy="28" r="1.4" fill="#e0f2fe" opacity="0.7" />
          <circle cx="194" cy="22" r="1.2" fill="#f5d0fe" opacity="0.6" />
          <circle cx="290" cy="148" r="1.5" fill="#67e8f9" opacity="0.7" />
          <circle cx="34" cy="198" r="1.3" fill="#ffffff" opacity="0.5" />
        </svg>

        {vignetteOverlay}

        {/* Foreground Cyber Dash Dart Ship + Full-Height Laser Gate Obstacles */}
        <svg
          viewBox="0 0 280 212"
          preserveAspectRatio="xMidYMid meet"
          className="relative z-[2] w-full h-full overflow-visible pointer-events-none transition-transform duration-300 group-hover/card:scale-[1.04]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${uid}-cd-trail`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#00f0ff" stopOpacity="0.05" />
              <stop offset="60%" stopColor="#22d3ee" stopOpacity="0.75" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0.95" />
            </linearGradient>
            <linearGradient id={`${uid}-cd-ship`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#a855f7" />
              <stop offset="45%" stopColor="#00f0ff" />
              <stop offset="100%" stopColor="#e0ffff" />
            </linearGradient>
          </defs>

          {/* Laser Gate Pairs extending past outer viewBox so 1:1 square cards never show detached pillar tops/bottoms */}
          {gates.map((g, idx) => (
            <g key={idx}>
              {/* Top Pillar */}
              <rect
                x={g.x}
                y="-56"
                width={g.w}
                height={g.topH + 56}
                rx="2"
                fill={g.fill}
                fillOpacity="0.78"
                stroke={g.color}
                strokeWidth="1.6"
              />
              {/* Top Laser Endcap */}
              <rect x={g.x - 2} y={g.topH - 5} width={g.w + 4} height="6" rx="2.5" fill={g.color} />
              <rect x={g.x + 2} y={g.topH - 4} width={g.w - 4} height="2.5" rx="1" fill="#ffffff" fillOpacity="0.85" />

              {/* Bottom Pillar */}
              <rect
                x={g.x}
                y={g.botY}
                width={g.w}
                height={268 - g.botY}
                rx="2"
                fill={g.fill}
                fillOpacity="0.78"
                stroke={g.color}
                strokeWidth="1.6"
              />
              {/* Bottom Laser Endcap */}
              <rect x={g.x - 2} y={g.botY} width={g.w + 4} height="6" rx="2.5" fill={g.color} />
              <rect x={g.x + 2} y={g.botY + 1.5} width={g.w - 4} height="2.5" rx="1" fill="#ffffff" fillOpacity="0.85" />
            </g>
          ))}

          {/* Target collectible cyan diamond floating in Gate 3 gap */}
          <g transform="translate(241, 73)">
            <circle cx="0" cy="0" r="14" fill="#00f0ff" fillOpacity="0.18" />
            <polygon points="0,-10 9,0 0,10 -9,0" fill="#22d3ee" stroke="#ecfeff" strokeWidth="1.2" />
            <polygon points="0,-10 9,0 0,0 -9,0" fill="#ffffff" fillOpacity="0.4" />
          </g>

          {/* Sine-wave plasma flight trail threading Gate 1 and aiming into Gate 2 */}
          <path
            d="M-24,108 C12,82 34,82 52,88 C74,96 86,124 106,112"
            fill="none"
            stroke="#00f0ff"
            strokeOpacity="0.3"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d="M-24,108 C12,82 34,82 52,88 C74,96 86,124 106,112"
            fill="none"
            stroke={`url(#${uid}-cd-trail)`}
            strokeWidth="4"
            strokeLinecap="round"
          />

          {/* Tap boost shockwave ring behind ship */}
          <ellipse cx="94" cy="117" rx="8" ry="14" fill="none" stroke="#38bdf8" strokeOpacity="0.55" strokeWidth="1.5" transform="rotate(-14 94 117)" />

          {/* Authentic Cyber Dash Dart Ship */}
          <g transform="translate(114, 108) rotate(-14)">
            {/* Ship outer cyan/magenta glow */}
            <circle cx="0" cy="0" r="24" fill="#00f0ff" fillOpacity="0.24" />
            {/* Sleek Triangle Dart Body matching CyberDashClient canvas */}
            <polygon
              points="24,0 -18,-16 -7,0 -18,16"
              fill={`url(#${uid}-cd-ship)`}
              stroke="#ffffff"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            {/* Glowing cockpit orb */}
            <circle cx="4" cy="0" r="5" fill="#ffffff" />
            {/* Thruster spark */}
            <polygon points="-9,-4 -22,0 -9,4" fill="#f0abfc" />
          </g>

          {/* Dashed upcoming flight projection into Gate 2 & Gate 3 */}
          <path
            d="M140,102 Q168,108 222,78"
            fill="none"
            stroke="#67e8f9"
            strokeOpacity="0.5"
            strokeWidth="1.8"
            strokeDasharray="4 4"
            strokeLinecap="round"
          />
        </svg>
      </div>
    );
  }

  if (id === 'cupcake-2048' || id === 'cupcake') {
    const tiles: Array<{
      value: number;
      bg: string;
      border: string;
      badgeBg: string;
      badgeText: string;
      spotlight?: boolean;
    } | null> = [
      { value: 2, bg: 'from-amber-100 to-orange-100', border: 'border-amber-300/90', badgeBg: '#f59e0b', badgeText: '#ffffff' },
      { value: 4, bg: 'from-pink-100 to-rose-200', border: 'border-pink-300/90', badgeBg: '#ec4899', badgeText: '#ffffff' },
      { value: 16, bg: 'from-emerald-100 to-teal-200', border: 'border-teal-300/90', badgeBg: '#0d9488', badgeText: '#ffffff' },
      { value: 64, bg: 'from-orange-200 to-amber-300', border: 'border-orange-400/90', badgeBg: '#c2410c', badgeText: '#ffffff' },
      {
        value: 2048,
        bg: 'from-yellow-200 via-pink-200 to-cyan-200',
        border: 'border-white ring-2 ring-amber-300/80',
        badgeBg: '#d97706',
        badgeText: '#ffffff',
        spotlight: true,
      },
      { value: 128, bg: 'from-violet-200 to-purple-300', border: 'border-violet-400/90', badgeBg: '#6d28d9', badgeText: '#ffffff' },
      { value: 256, bg: 'from-rose-700 to-red-900', border: 'border-rose-400/90', badgeBg: '#fb7185', badgeText: '#4c0519' },
      { value: 512, bg: 'from-fuchsia-700 to-purple-950', border: 'border-fuchsia-300/90', badgeBg: '#f0abfc', badgeText: '#3b0764' },
      null,
    ];

    return (
      <div className={`relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#2b0d38] via-[#4a1659] to-[#1e0728] ${className}`}>
        {/* Full-bleed bakery awning stripes + warm glow + sugar sprinkles */}
        <svg
          viewBox="0 0 320 240"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${uid}-ck-bg`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#351046" />
              <stop offset="50%" stopColor="#581a66" />
              <stop offset="100%" stopColor="#260a32" />
            </linearGradient>
            <radialGradient id={`${uid}-ck-glow`} cx="50%" cy="47%" r="55%">
              <stop offset="0%" stopColor="#f472b6" stopOpacity="0.45" />
              <stop offset="55%" stopColor="#f59e0b" stopOpacity="0.14" />
              <stop offset="100%" stopColor="#260a32" stopOpacity="0" />
            </radialGradient>
            <pattern id={`${uid}-ck-stripes`} width="36" height="36" patternUnits="userSpaceOnUse" patternTransform="rotate(28)">
              <rect width="18" height="36" fill="#ffffff" fillOpacity="0.035" />
            </pattern>
          </defs>
          <rect width="320" height="240" fill={`url(#${uid}-ck-bg)`} />
          <rect width="320" height="240" fill={`url(#${uid}-ck-stripes)`} />
          <rect width="320" height="240" fill={`url(#${uid}-ck-glow)`} />
          {/* Decorative sugar sprinkles & bakery confetti */}
          <rect x="26" y="42" width="10" height="3.8" rx="1.9" fill="#fde047" transform="rotate(-24 26 42)" opacity="0.75" />
          <rect x="282" y="44" width="10" height="3.8" rx="1.9" fill="#f472b6" transform="rotate(32 282 44)" opacity="0.8" />
          <rect x="34" y="190" width="10" height="3.8" rx="1.9" fill="#67e8f9" transform="rotate(18 34 190)" opacity="0.75" />
          <rect x="276" y="184" width="10" height="3.8" rx="1.9" fill="#a7f3d0" transform="rotate(-35 276 184)" opacity="0.75" />
          <circle cx="42" cy="116" r="3" fill="#fbcfe8" opacity="0.45" />
          <circle cx="282" cy="118" r="3.5" fill="#fde68a" opacity="0.5" />
          <path d="M276,84 L278,89 L283,91 L278,93 L276,98 L274,93 L269,91 L274,89 Z" fill="#fef08a" opacity="0.75" />
        </svg>

        {vignetteOverlay}

        {/* Proportional 3x3 Frosted Bakery Tray sized to leave room for Hero CTA & card badges */}
        <div className="relative z-[2] h-[74%] -translate-y-[3%] aspect-square rounded-[14%] p-[4.5%] bg-[#2d103c]/90 border border-pink-300/45 shadow-[0_12px_30px_rgba(236,72,153,0.45)] grid grid-cols-3 grid-rows-3 gap-[4%] transition-transform duration-300 group-hover/card:scale-[1.04]">
          {tiles.map((tile, idx) =>
            tile ? (
              <div
                key={idx}
                className={`relative rounded-[18%] bg-gradient-to-br ${tile.bg} ${tile.border} border flex items-center justify-center shadow-md overflow-hidden`}
              >
                <CupcakeIllustration
                  value={tile.value}
                  className="w-[80%] h-[80%] -translate-y-[5%] drop-shadow-sm"
                />
                {tile.spotlight && (
                  <div className="absolute inset-0 bg-radial from-white/30 via-transparent to-transparent pointer-events-none" />
                )}
                <svg
                  viewBox="0 0 42 18"
                  className="absolute bottom-[4%] right-[5%] h-[23%] w-auto pointer-events-none"
                  aria-hidden="true"
                >
                  <rect width="42" height="18" rx="9" fill={tile.badgeBg} fillOpacity="0.92" />
                  <text
                    x="21"
                    y="9.5"
                    fill={tile.badgeText}
                    fontSize={tile.value >= 1000 ? '10.5' : '11.5'}
                    fontWeight="900"
                    fontFamily="system-ui, -apple-system, sans-serif"
                    textAnchor="middle"
                    dominantBaseline="central"
                  >
                    {tile.value}
                  </text>
                </svg>
              </div>
            ) : (
              <div
                key={idx}
                className="rounded-[18%] bg-[#1a0724]/80 border border-pink-400/20 shadow-inner flex items-center justify-center"
              >
                <div className="w-[34%] h-[34%] rounded-full bg-pink-300/10" />
              </div>
            ),
          )}
        </div>
      </div>
    );
  }

  if (id === 'belt-sort') {
    const bins = [
      {
        x: 11,
        light: '#62a4ff',
        mid: '#2f6bff',
        dark: '#1642bf',
        rim: '#9ecbff',
        pit: '#091a59',
        shape: 'circle' as const,
      },
      {
        x: 77,
        light: '#64e577',
        mid: '#2fbf4a',
        dark: '#187c2c',
        rim: '#a6f9b3',
        pit: '#093514',
        shape: 'square' as const,
      },
      {
        x: 143,
        light: '#ff7068',
        mid: '#ff3b30',
        dark: '#b31b13',
        rim: '#ffa8a3',
        pit: '#520905',
        shape: 'triangle' as const,
      },
      {
        x: 209,
        light: '#b37aff',
        mid: '#8a3ffc',
        dark: '#5219b8',
        rim: '#dcc2ff',
        pit: '#230754',
        shape: 'diamond' as const,
      },
    ];

    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-b from-[#6ec6ff] via-[#7f92ff] to-[#1a1f5c] ${className}`}
      >
        {/* Full-bleed sky + stylized factory silhouette scene */}
        <svg
          viewBox="0 0 320 240"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6ec6ff" />
              <stop offset="60%" stopColor="#85a2ff" />
              <stop offset="100%" stopColor="#8f7bff" />
            </linearGradient>
            <linearGradient id={`${uid}-floor`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#5d46c7" />
              <stop offset="50%" stopColor="#2c2473" />
              <stop offset="100%" stopColor="#12184a" />
            </linearGradient>
            <linearGradient id={`${uid}-teal`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#2dd4bf" />
              <stop offset="100%" stopColor="#0f766e" />
            </linearGradient>
            <linearGradient id={`${uid}-orange`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#ffbe55" />
              <stop offset="100%" stopColor="#ea580c" />
            </linearGradient>
            <linearGradient id={`${uid}-tank`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#ffe57f" />
              <stop offset="100%" stopColor="#f59e0b" />
            </linearGradient>
          </defs>

          <rect width="320" height="240" fill={`url(#${uid}-sky)`} />

          {/* Soft clouds */}
          <g fill="#ffffff" opacity="0.45">
            <circle cx="52" cy="46" r="18" />
            <circle cx="72" cy="44" r="22" />
            <circle cx="92" cy="48" r="15" />
            <circle cx="242" cy="36" r="16" />
            <circle cx="262" cy="34" r="20" />
            <circle cx="282" cy="38" r="14" />
          </g>

          {/* Left factory machines & pipes */}
          <g opacity="0.82">
            <rect x="8" y="84" width="38" height="90" rx="8" fill="#5e4cc2" opacity="0.5" />
            <rect x="44" y="100" width="34" height="72" rx="6" fill="#6f5be0" opacity="0.45" />
            <rect x="14" y="96" width="26" height="68" rx="10" fill={`url(#${uid}-orange)`} />
            <rect x="10" y="92" width="34" height="9" rx="4" fill="#ffd23f" />
            <path
              d="M27 92 V68 Q27 60 35 60 H66 Q74 60 74 68 V142"
              fill="none"
              stroke={`url(#${uid}-teal)`}
              strokeWidth="10"
              strokeLinecap="round"
            />
            <rect x="4" y="128" width="46" height="28" rx="6" fill="#2c2473" opacity="0.6" />
          </g>

          {/* Right factory tanks & pipes */}
          <g opacity="0.82">
            <rect x="242" y="76" width="46" height="98" rx="8" fill="#5e4cc2" opacity="0.48" />
            <rect x="272" y="64" width="34" height="106" rx="10" fill={`url(#${uid}-tank)`} />
            <ellipse cx="289" cy="64" rx="17" ry="6" fill="#fff099" />
            <path
              d="M289 58 V42 Q289 36 283 36 H258 Q250 36 250 44 V146"
              fill="none"
              stroke={`url(#${uid}-orange)`}
              strokeWidth="9"
              strokeLinecap="round"
            />
            <rect x="236" y="102" width="30" height="58" rx="8" fill={`url(#${uid}-teal)`} />
            <rect x="232" y="98" width="38" height="8" rx="4" fill="#5eead4" />
          </g>

          {/* Factory floor */}
          <rect x="0" y="156" width="320" height="84" fill={`url(#${uid}-floor)`} />
          <ellipse cx="160" cy="176" rx="140" ry="30" fill="#a78bfa" opacity="0.18" />
        </svg>

        {particleLayer}
        {vignetteOverlay}

        {/* Centered Hero Belt + Glossy Items + Gold Zone + 4 3D Bins */}
        <div className="relative z-[2] w-full h-full flex items-center justify-center p-2 sm:p-2.5 transition-transform duration-300 group-hover/card:scale-[1.04]">
          <svg
            viewBox="0 0 280 212"
            preserveAspectRatio="xMidYMid meet"
            className="w-full h-full drop-shadow-[0_10px_18px_rgba(9,14,48,0.5)]"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={`${uid}-belt`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#4f5670" />
                <stop offset="55%" stopColor="#3a3f52" />
                <stop offset="100%" stopColor="#262a3b" />
              </linearGradient>
              <linearGradient id={`${uid}-rail`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#d8c8ff" />
                <stop offset="55%" stopColor="#a78bfa" />
                <stop offset="100%" stopColor="#6c4fd6" />
              </linearGradient>
              <linearGradient id={`${uid}-clamp`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffe580" />
                <stop offset="55%" stopColor="#ffb300" />
                <stop offset="100%" stopColor="#b45309" />
              </linearGradient>
              <linearGradient id={`${uid}-gold`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fff4a8" />
                <stop offset="45%" stopColor="#ffd23f" />
                <stop offset="100%" stopColor="#f59e0b" />
              </linearGradient>
              <linearGradient id={`${uid}-purple`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ba87ff" />
                <stop offset="100%" stopColor="#8a3ffc" />
              </linearGradient>
              <linearGradient id={`${uid}-red`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ff7b73" />
                <stop offset="100%" stopColor="#ff3b30" />
              </linearGradient>
              <linearGradient id={`${uid}-green`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#70eb82" />
                <stop offset="100%" stopColor="#2fbf4a" />
              </linearGradient>
              <linearGradient id={`${uid}-blue`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#6eb0ff" />
                <stop offset="100%" stopColor="#2f6bff" />
              </linearGradient>
              {bins.map((b, i) => (
                <linearGradient
                  key={b.shape}
                  id={`${uid}-bin-${i}`}
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor={b.light} />
                  <stop offset="45%" stopColor={b.mid} />
                  <stop offset="100%" stopColor={b.dark} />
                </linearGradient>
              ))}
            </defs>

            {/* Lavender outer side rails */}
            <polygon points="88,6 97,6 42,127 29,127" fill={`url(#${uid}-rail)`} stroke="#ede4ff" strokeWidth="1" />
            <polygon points="183,6 192,6 251,127 238,127" fill={`url(#${uid}-rail)`} stroke="#ede4ff" strokeWidth="1" />

            {/* Conveyor belt surface */}
            <polygon points="97,6 183,6 238,127 42,127" fill={`url(#${uid}-belt)`} />

            {/* Perspective chevrons on belt */}
            <g
              fill="none"
              stroke="rgba(255,255,255,0.14)"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="124,18 140,24 156,18" />
              <polyline points="116,42 140,50 164,42" />
              <polyline points="107,70 140,80 173,70" />
              <polyline points="96,98 140,110 184,98" />
            </g>

            {/* Amber rail clamps */}
            <rect x="75" y="25" width="14" height="7" rx="2.5" fill={`url(#${uid}-clamp)`} transform="rotate(-24 82 28.5)" />
            <rect x="191" y="25" width="14" height="7" rx="2.5" fill={`url(#${uid}-clamp)`} transform="rotate(24 198 28.5)" />
            <rect x="57" y="61" width="16" height="8" rx="3" fill={`url(#${uid}-clamp)`} transform="rotate(-24 65 65)" />
            <rect x="207" y="61" width="16" height="8" rx="3" fill={`url(#${uid}-clamp)`} transform="rotate(24 215 65)" />
            <rect x="37" y="100" width="18" height="9" rx="3" fill={`url(#${uid}-clamp)`} transform="rotate(-24 46 104.5)" />
            <rect x="225" y="100" width="18" height="9" rx="3" fill={`url(#${uid}-clamp)`} transform="rotate(24 234 104.5)" />

            {/* Gold glowing Perfect Zone band */}
            <polygon points="50,105 230,105 239,127 41,127" fill={`url(#${uid}-gold)`} />
            <line x1="51" y1="106" x2="229" y2="106" stroke="#ffffff" strokeWidth="1.5" strokeOpacity="0.7" />
            {/* 4-point sparkles on Perfect Zone */}
            <path d="M58 111 L60 115 L64 117 L60 119 L58 123 L56 119 L52 117 L56 115 Z" fill="#ffffff" opacity="0.9" />
            <path d="M222 111 L224 115 L228 117 L224 119 L222 123 L220 119 L216 117 L220 115 Z" fill="#ffffff" opacity="0.9" />

            {/* 1. Purple Diamond (top) */}
            <path d="M140 10 L152 19 L140 28 L128 19 Z" fill="#5219b8" />
            <path d="M140 7 L152 16 L140 25 L128 16 Z" fill={`url(#${uid}-purple)`} stroke="#e3ccff" strokeWidth="1.1" />

            {/* 2. Red Triangle */}
            <polygon points="140,32 157,54 123,54" fill="#a81811" stroke="#a81811" strokeWidth="3" strokeLinejoin="round" />
            <polygon points="140,28 157,50 123,50" fill={`url(#${uid}-red)`} stroke="#ffb0ab" strokeWidth="1.2" strokeLinejoin="round" />
            <line x1="138" y1="32" x2="128" y2="46" stroke="rgba(255,255,255,0.45)" strokeWidth="2" strokeLinecap="round" />

            {/* 3. Green Square */}
            <rect x="118" y="61" width="44" height="26" rx="7" fill="#187c2c" />
            <rect x="118" y="56" width="44" height="26" rx="7" fill={`url(#${uid}-green)`} stroke="#a6f9b3" strokeWidth="1.3" />
            <rect x="123" y="59" width="34" height="6" rx="3" fill="rgba(255,255,255,0.4)" />

            {/* 4. Blue Circle (front hero puck straddling Perfect Zone) */}
            <ellipse cx="140" cy="117" rx="28" ry="11" fill="rgba(8,12,40,0.34)" />
            <ellipse cx="140" cy="111" rx="25" ry="14" fill="#1642bf" />
            <rect x="115" y="104" width="50" height="7" fill="#1642bf" />
            <ellipse cx="140" cy="104" rx="25" ry="14" fill={`url(#${uid}-blue)`} stroke="#9ecbff" strokeWidth="1.5" />
            <path d="M123 99 Q132 92 148 93" fill="none" stroke="rgba(255,255,255,0.68)" strokeWidth="2.8" strokeLinecap="round" />

            {/* 4 Glossy 3D Open Bins docked below Perfect Zone */}
            {bins.map((b, idx) => {
              const cx = b.x + 30;
              return (
                <g key={b.shape}>
                  {/* Drop shadow & hard 3D thickness */}
                  <rect x={b.x} y="136" width="60" height="69" rx="12" fill="rgba(6,10,36,0.48)" />
                  <rect x={b.x} y="135" width="60" height="66" rx="11" fill={b.dark} />

                  {/* Main glossy bin front shell */}
                  <rect
                    x={b.x}
                    y="130"
                    width="60"
                    height="65"
                    rx="11"
                    fill={`url(#${uid}-bin-${idx})`}
                    stroke="rgba(255,255,255,0.35)"
                    strokeWidth="1"
                  />

                  {/* Top outer lighter rim */}
                  <rect x={b.x + 3} y="131.5" width="54" height="19" rx="7" fill={b.rim} />

                  {/* Dark sunken open interior pit */}
                  <rect x={b.x + 6} y="134" width="48" height="14" rx="5" fill={b.pit} />
                  <rect x={b.x + 7} y="144" width="46" height="3.5" rx="2" fill="rgba(255,255,255,0.12)" />

                  {/* Front face glossy highlight band */}
                  <rect x={b.x + 4} y="152" width="52" height="11" rx="5" fill="rgba(255,255,255,0.22)" />

                  {/* Crisp white shape emblem */}
                  {b.shape === 'circle' && <circle cx={cx} cy="173" r="11" fill="#ffffff" />}
                  {b.shape === 'square' && (
                    <rect x={cx - 10} y="163" width="20" height="20" rx="4" fill="#ffffff" />
                  )}
                  {b.shape === 'triangle' && (
                    <polygon
                      points={`${cx},162 ${cx + 11.5},183 ${cx - 11.5},183`}
                      fill="#ffffff"
                      stroke="#ffffff"
                      strokeWidth="2.5"
                      strokeLinejoin="round"
                    />
                  )}
                  {b.shape === 'diamond' && (
                    <path
                      d={`M${cx} 161 L${cx + 11.5} 173 L${cx} 185 L${cx - 11.5} 173 Z`}
                      fill="#ffffff"
                      stroke="#ffffff"
                      strokeWidth="2"
                      strokeLinejoin="round"
                    />
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    );
  }

  if (id === 'neon-ricochet') {
    return (
      <div className={`relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#060918] via-[#0c1438] to-[#1a0a32] ${className}`}>
        {particleLayer}
        {vignetteOverlay}

        {/* Edge-to-edge scalable neon ricochet arena */}
        <svg
          viewBox="0 0 320 240"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none transition-transform duration-300 group-hover/card:scale-[1.03]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${uid}-nr-bg`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#060918" />
              <stop offset="55%" stopColor="#0f1742" />
              <stop offset="100%" stopColor="#1e0b36" />
            </linearGradient>
            <radialGradient id={`${uid}-nr-cyan`} cx="50%" cy="45%" r="55%">
              <stop offset="0%" stopColor="#22d3ee" stopOpacity="0.36" />
              <stop offset="100%" stopColor="#22d3ee" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={`${uid}-nr-pink`} cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#ec4899" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#ec4899" stopOpacity="0" />
            </radialGradient>
            <pattern id={`${uid}-nr-grid`} width="28" height="28" patternUnits="userSpaceOnUse">
              <path d="M 28 0 L 0 0 0 28" fill="none" stroke="rgba(56,189,248,0.08)" strokeWidth="1" />
            </pattern>
          </defs>

          <rect width="320" height="240" fill={`url(#${uid}-nr-bg)`} />
          <rect width="320" height="240" fill={`url(#${uid}-nr-grid)`} />
          <circle cx="215" cy="95" r="115" fill={`url(#${uid}-nr-cyan)`} />
          <circle cx="95" cy="185" r="95" fill={`url(#${uid}-nr-pink)`} />

          {/* Arena frame shifted subtly right/down to keep top-left badge region uncluttered */}
          <rect x="44" y="18" width="232" height="206" rx="16" fill="#070c24" stroke="#22d3ee" strokeOpacity="0.65" strokeWidth="2.2" />

          {/* Row 1 glowing beveled blocks + triangle + bomb */}
          <g transform="translate(58, 32)">
            <rect x="0" y="0" width="38" height="34" rx="7" fill="#0891b2" stroke="#67e8f9" strokeWidth="1.6" />
            <text x="19" y="23" textAnchor="middle" fill="#ffffff" fontSize="14" fontWeight="900" fontFamily="system-ui, sans-serif">24</text>

            <rect x="42" y="0" width="38" height="34" rx="7" fill="#be185d" stroke="#f9a8d4" strokeWidth="1.6" />
            <text x="61" y="23" textAnchor="middle" fill="#ffffff" fontSize="14" fontWeight="900" fontFamily="system-ui, sans-serif">36</text>

            <polygon points="84,0 122,0 84,34" fill="#7e22ce" stroke="#d8b4fe" strokeWidth="1.6" strokeLinejoin="round" />
            <text x="97" y="17" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="900" fontFamily="system-ui, sans-serif">18</text>

            <rect x="126" y="0" width="38" height="34" rx="7" fill="#d97706" stroke="#fde047" strokeWidth="1.8" />
            <text x="145" y="23" textAnchor="middle" fill="#ffffff" fontSize="14" fontWeight="900" fontFamily="system-ui, sans-serif">12</text>

            <rect x="168" y="0" width="38" height="34" rx="7" fill="#9333ea" stroke="#e9d5ff" strokeWidth="1.6" />
            <text x="187" y="23" textAnchor="middle" fill="#ffffff" fontSize="14" fontWeight="900" fontFamily="system-ui, sans-serif">42</text>
          </g>

          {/* Row 2 blocks + +1 orb + horizontal laser pulse */}
          <g transform="translate(58, 72)">
            <rect x="42" y="0" width="38" height="34" rx="7" fill="#e11d48" stroke="#fda4af" strokeWidth="1.6" />
            <text x="61" y="23" textAnchor="middle" fill="#ffffff" fontSize="14" fontWeight="900" fontFamily="system-ui, sans-serif">19</text>

            <circle cx="103" cy="17" r="11" fill="rgba(16,185,129,0.22)" stroke="#34d399" strokeWidth="2" />
            <text x="103" y="21" textAnchor="middle" fill="#a7f3d0" fontSize="11" fontWeight="900" fontFamily="system-ui, sans-serif">+1</text>

            <rect x="126" y="0" width="38" height="34" rx="7" fill="#0284c7" stroke="#7dd3fc" strokeWidth="1.6" />
            <text x="145" y="23" textAnchor="middle" fill="#ffffff" fontSize="14" fontWeight="900" fontFamily="system-ui, sans-serif">15</text>

            <polygon points="168,34 206,34 206,0" fill="#0d9488" stroke="#5eead4" strokeWidth="1.6" strokeLinejoin="round" />
            <text x="193" y="27" textAnchor="middle" fill="#ffffff" fontSize="11" fontWeight="900" fontFamily="system-ui, sans-serif">9</text>
          </g>

          {/* Horizontal laser flash */}
          <line x1="48" y1="89" x2="272" y2="89" stroke="#67e8f9" strokeWidth="4" strokeOpacity="0.45" />
          <line x1="48" y1="89" x2="272" y2="89" stroke="#ffffff" strokeWidth="1.4" strokeOpacity="0.9" />

          {/* Dotted bank trajectory */}
          <polyline points="160,204 52,140 162,92" fill="none" stroke="#67e8f9" strokeWidth="2.6" strokeDasharray="5 5" strokeLinecap="round" strokeOpacity="0.9" />
          <circle cx="52" cy="140" r="4" fill="#22d3ee" />

          {/* Stream of bouncing orbs & shatter sparks */}
          <line x1="162" y1="92" x2="228" y2="62" stroke="#f472b6" strokeWidth="3" strokeOpacity="0.38" strokeLinecap="round" />
          <circle cx="178" cy="85" r="5.5" fill="#a5f3fc" />
          <circle cx="198" cy="76" r="6" fill="#e0f2fe" />
          <circle cx="218" cy="67" r="6.5" fill="#ffffff" />
          <circle cx="218" cy="67" r="10.5" fill="#22d3ee" fillOpacity="0.3" />
          <circle cx="233" cy="58" r="2.6" fill="#fde047" />
          <circle cx="240" cy="68" r="2.4" fill="#f472b6" />

          {/* Bottom launch cannon */}
          <line x1="52" y1="208" x2="268" y2="208" stroke="rgba(244,63,94,0.45)" strokeWidth="1.5" strokeDasharray="4 4" />
          <circle cx="160" cy="204" r="10" fill="rgba(34,211,238,0.24)" stroke="#67e8f9" strokeWidth="2" />
          <circle cx="160" cy="204" r="4.8" fill="#ffffff" />
        </svg>
      </div>
    );
  }

  if (id === 'void-feast') {
    return (
      <div className={`relative overflow-hidden flex items-center justify-center bg-[#4f59cc] ${className}`}>
        {particleLayer}
        {vignetteOverlay}

        {/* Edge-to-edge top-down tiny city & glowing sinkhole */}
        <svg
          viewBox="0 0 320 240"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none transition-transform duration-300 group-hover/card:scale-[1.03]"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={`${uid}-vf-hole`} cx="50%" cy="46%" r="55%">
              <stop offset="0%" stopColor="#02040d" />
              <stop offset="76%" stopColor="#070b22" />
              <stop offset="100%" stopColor="#112255" />
            </radialGradient>
            <radialGradient id={`${uid}-vf-aura`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Base Pavement & District Blocks */}
          <rect width="320" height="240" fill="#7580ee" />
          <rect x="8" y="8" width="96" height="92" rx="12" fill="#8a94f5" />
          <rect x="132" y="8" width="180" height="92" rx="12" fill="#7f8ff2" />
          <rect x="8" y="128" width="96" height="104" rx="12" fill="#8a94f5" />
          <rect x="132" y="128" width="180" height="104" rx="12" fill="#8a94f5" />

          {/* Roads + Dashed Lane Lines */}
          <rect x="104" y="0" width="28" height="240" fill="#4f59cc" />
          <rect x="0" y="100" width="320" height="28" fill="#4f59cc" />
          <line x1="118" y1="6" x2="118" y2="234" stroke="rgba(190,200,255,0.55)" strokeWidth="2.5" strokeDasharray="7 7" />
          <line x1="6" y1="114" x2="314" y2="114" stroke="rgba(190,200,255,0.55)" strokeWidth="2.5" strokeDasharray="7 7" />

          {/* Tiny City Buildings (top-left kept low/calm for badge clarity) */}
          <g transform="translate(52, 46)">
            <rect x="0" y="6" width="44" height="40" rx="8" fill="#b83264" />
            <rect x="0" y="0" width="44" height="32" rx="8" fill="#ff6b9d" stroke="#ffc7dc" strokeWidth="1.5" />
            <rect x="7" y="33" width="10" height="7" rx="2" fill="#ffe066" />
            <rect x="27" y="33" width="10" height="7" rx="2" fill="#ffe066" />
          </g>

          <g transform="translate(238, 26)">
            <rect x="0" y="8" width="58" height="58" rx="10" fill="#4d32bf" />
            <rect x="0" y="0" width="58" height="52" rx="10" fill="#8a6bff" stroke="#d7cbff" strokeWidth="1.8" />
            <rect x="10" y="10" width="38" height="32" rx="6" fill="#b49eff" />
            <circle cx="29" cy="26" r="5" fill="#ff3b30" />
          </g>

          {/* Crates & Gems */}
          <rect x="34" y="156" width="32" height="32" rx="6" fill="#c27808" />
          <rect x="34" y="152" width="32" height="32" rx="6" fill="#ffc247" stroke="#ffedb8" strokeWidth="1.5" />

          <rect x="246" y="160" width="44" height="40" rx="8" fill="#0f9482" />
          <rect x="246" y="155" width="44" height="36" rx="8" fill="#3de0c5" stroke="#bffcf2" strokeWidth="1.5" />

          {/* Central Hungry Sinkhole + Cyan Ring */}
          <circle cx="168" cy="128" r="52" fill={`url(#${uid}-vf-aura)`} />
          <circle cx="168" cy="128" r="40" fill="#0ea5e9" />
          <circle cx="168" cy="128" r="37.5" fill={`url(#${uid}-vf-hole)`} />
          <path d="M 140 108 A 32 32 0 0 1 164 95" fill="none" stroke="rgba(255,255,255,0.75)" strokeWidth="3" strokeLinecap="round" />
          <circle cx="168" cy="128" r="42" fill="none" stroke="#67e8f9" strokeWidth="2.2" strokeDasharray="6 5" />

          {/* Gem falling into the Void + Spiked Bomb nearby */}
          <circle cx="168" cy="128" r="10.5" fill="#ff6b9d" stroke="#ffc7dc" strokeWidth="1.5" />
          <circle cx="110" cy="176" r="9.5" fill="#3de0c5" stroke="#bffcf2" strokeWidth="1.5" />
          <circle cx="222" cy="96" r="12" fill="#1e293b" stroke="#ff6b6b" strokeWidth="1.6" />
          <circle cx="222" cy="96" r="5.5" fill="#ff3b30" />
        </svg>
      </div>
    );
  }

  if (id === 'bendroom') {
    return (
      <div className={`relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-[#070B24] via-[#0F1B52] to-[#1D0F47] ${className}`}>
        {particleLayer}
        {vignetteOverlay}

        {/* Edge-to-edge elastic neon room, wave ripple, hazard block & swirling portal */}
        <svg
          viewBox="0 0 320 200"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none transition-transform duration-300 group-hover/card:scale-[1.03]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`${uid}-br-wall`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#30DDF4" />
              <stop offset="50%" stopColor="#398BFF" />
              <stop offset="100%" stopColor="#EC62DE" />
            </linearGradient>
            <radialGradient id={`${uid}-br-glow`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#30DDF4" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#30DDF4" stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect width="320" height="200" fill="#070B24" />
          <circle cx="160" cy="100" r="110" fill={`url(#${uid}-br-glow)`} />

          {/* Subtle chamber grid */}
          <path
            d="M40 0 V200 M80 0 V200 M120 0 V200 M160 0 V200 M200 0 V200 M240 0 V200 M280 0 V200 M0 40 H320 M0 80 H320 M0 120 H320 M0 160 H320"
            stroke="rgba(57,139,255,0.12)"
            strokeWidth="1"
          />

          {/* Elastic glowing chamber with stretched right wall */}
          <path
            d="M72 26 L228 26 Q248 26 248 46 L248 64 Q292 100 248 136 L248 154 Q248 174 228 174 L72 174 Q52 174 52 154 L52 46 Q52 26 72 26 Z"
            fill="rgba(16,28,77,0.85)"
            stroke={`url(#${uid}-br-wall)`}
            strokeWidth="8"
            strokeLinejoin="round"
          />
          <path
            d="M72 26 L228 26 Q248 26 248 46 L248 64 Q292 100 248 136 L248 154 Q248 174 228 174 L72 174 Q52 174 52 154 L52 46 Q52 26 72 26 Z"
            fill="none"
            stroke="rgba(255,255,255,0.75)"
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {/* Amber hazard block */}
          <rect x="134" y="48" width="38" height="38" rx="6" fill="#1F2548" stroke="#FFD45C" strokeWidth="2.2" />
          <line x1="140" y1="80" x2="166" y2="54" stroke="#F59E0B" strokeWidth="4" />

          {/* Crystals */}
          <polygon points="88,68 98,79 88,90 78,79" fill="#EC62DE" stroke="#fff" strokeWidth="1.8" />
          <polygon points="88,124 98,135 88,146 78,135" fill="#30DDF4" stroke="#fff" strokeWidth="1.8" />

          {/* Swirling Exit Portal */}
          <circle cx="196" cy="138" r="18" fill="none" stroke="#30DDF4" strokeWidth="3.5" />
          <circle cx="196" cy="138" r="10" fill="none" stroke="#398BFF" strokeWidth="2.5" />
          <circle cx="196" cy="138" r="4" fill="#E0FFFF" />

          {/* Inward energy ripple + <<< chevrons + touch drag ring */}
          <path d="M230 70 A48 48 0 0 0 230 130" fill="none" stroke="#30DDF4" strokeWidth="3" strokeLinecap="round" />
          <path d="M241 94 L234 100 L241 106 M232 94 L225 100 L232 106" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="272" cy="100" r="13" fill="rgba(48,221,244,0.35)" stroke="#fff" strokeWidth="2" />
          <circle cx="272" cy="100" r="5.5" fill="#EC62DE" />

          {/* Glowing Marble */}
          <circle cx="144" cy="122" r="12.5" fill="#30DDF4" stroke="#fff" strokeWidth="2" />
          <ellipse cx="140" cy="117" rx="3.8" ry="2.2" fill="#fff" opacity="0.88" />
        </svg>
      </div>
    );
  }

  if (id === 'jam-out') {
    return (
      <div className={`relative overflow-hidden flex items-center justify-center bg-[#dfe7ff] ${className}`}>
        {/* Light Neo-Brutalist Sticker Style card artwork (distinct from all dark/neon cards) */}
        <svg
          viewBox="0 0 320 200"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none transition-transform duration-300 group-hover/card:scale-[1.03]"
          aria-hidden="true"
        >
          <rect width="320" height="200" fill="#dfe7ff" />
          <path
            d="M28 0 V200 M56 0 V200 M84 0 V200 M112 0 V200 M140 0 V200 M168 0 V200 M196 0 V200 M224 0 V200 M252 0 V200 M280 0 V200 M308 0 V200 M0 28 H320 M0 56 H320 M0 84 H320 M0 112 H320 M0 140 H320 M0 168 H320 M0 196 H320"
            stroke="rgba(17,17,17,0.08)"
            strokeWidth="1"
          />

          {/* White Board Panel + Hard Offset Ink Shadow (scaled to fit 1:1 Hero square without edge clipping) */}
          <g transform="translate(160, 100) scale(0.84) translate(-160, -100)">
          <rect x="64" y="22" width="198" height="160" rx="14" fill="#111111" />
          <rect x="58" y="16" width="198" height="160" rx="14" fill="#ffffff" stroke="#111111" strokeWidth="3.5" />

          {/* Yellow right-arrow block */}
          <rect x="78" y="34" width="96" height="32" rx="7" fill="#111111" />
          <rect x="74" y="30" width="96" height="32" rx="7" fill="#ffd23f" stroke="#111111" strokeWidth="3" />
          <rect x="80" y="35" width="84" height="4" rx="2" fill="rgba(255,255,255,0.45)" />
          <path d="M148 41 L159 46 L148 51 M138 46 H157" stroke="#111111" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />

          {/* Violet tall down-arrow block */}
          <rect x="206" y="34" width="32" height="92" rx="7" fill="#111111" />
          <rect x="202" y="30" width="32" height="92" rx="7" fill="#7b6cff" stroke="#111111" strokeWidth="3" />
          <rect x="207" y="36" width="4" height="78" rx="2" fill="rgba(255,255,255,0.42)" />
          <path d="M213 102 L218 113 L223 102 M218 92 V111" stroke="#111111" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />

          {/* Teal tall up-arrow block */}
          <rect x="78" y="76" width="32" height="84" rx="7" fill="#111111" />
          <rect x="74" y="72" width="32" height="84" rx="7" fill="#2ec4b6" stroke="#111111" strokeWidth="3" />
          <rect x="79" y="78" width="4" height="70" rx="2" fill="rgba(255,255,255,0.42)" />
          <path d="M85 90 L90 79 L95 90 M90 81 V98" stroke="#111111" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />

          {/* Coral wide left-arrow block */}
          <rect x="118" y="78" width="76" height="32" rx="7" fill="#111111" />
          <rect x="114" y="74" width="76" height="32" rx="7" fill="#ff5a5f" stroke="#111111" strokeWidth="3" />
          <rect x="120" y="79" width="64" height="4" rx="2" fill="rgba(255,255,255,0.42)" />
          <path d="M134 85 L123 90 L134 95 M125 90 H144" stroke="#111111" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />

          {/* Sky wide right-arrow block */}
          <rect x="118" y="130" width="120" height="32" rx="7" fill="#111111" />
          <rect x="114" y="126" width="120" height="32" rx="7" fill="#4dabf7" stroke="#111111" strokeWidth="3" />
          <rect x="120" y="131" width="108" height="4" rx="2" fill="rgba(255,255,255,0.42)" />
          <path d="M214 137 L225 142 L214 147 M204 142 H223" stroke="#111111" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        </svg>
      </div>
    );
  }

  if (id === 'tension') {
    return (
      <div className={`relative overflow-hidden flex items-center justify-center bg-[#14182B] ${className}`}>
        {/* Tactile Physics Toy SVG artwork centered inside 1:1 Hero safe-zone */}
        <svg
          viewBox="0 0 320 200"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none transition-transform duration-300 group-hover/card:scale-[1.03]"
          aria-hidden="true"
        >
          <rect width="320" height="200" fill="#14182B" />
          <rect x="64" y="10" width="192" height="180" rx="18" fill="#20263D" stroke="rgba(248,250,252,0.1)" strokeWidth="2" />

          {/* Target ring */}
          <circle cx="160" cy="48" r="26" fill="rgba(93,226,208,0.14)" />
          <circle cx="160" cy="48" r="20" fill="rgba(20,24,43,0.7)" stroke="#5DE2D0" strokeWidth="4" />
          <circle cx="160" cy="48" r="12" fill="none" stroke="rgba(248,250,252,0.5)" strokeWidth="2" />
          <circle cx="160" cy="48" r="7" fill="#FFD166" />

          {/* Predicted trajectory dots */}
          <circle cx="160" cy="116" r="2.8" fill="rgba(248,250,252,0.75)" />
          <circle cx="160" cy="100" r="2.5" fill="rgba(248,250,252,0.6)" />
          <circle cx="160" cy="84" r="2.2" fill="rgba(248,250,252,0.45)" />

          {/* Stretched elastic ribbon */}
          <path
            d="M84 128 Q160 198 236 128"
            fill="none"
            stroke="rgba(167,139,250,0.28)"
            strokeWidth="14"
            strokeLinecap="round"
          />
          <path
            d="M84 128 Q160 198 236 128"
            fill="none"
            stroke="#A78BFA"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <circle cx="84" cy="128" r="5" fill="#F8FAFC" />
          <circle cx="236" cy="128" r="5" fill="#F8FAFC" />

          {/* Golden ball cradled at apex */}
          <circle cx="160" cy="148" r="12" fill="#FFD166" />
          <circle cx="155" cy="143" r="3" fill="rgba(255,255,255,0.55)" />
        </svg>
      </div>
    );
  }

  if (id === 'patang') {
    return (
      <div className={`relative overflow-hidden flex items-center justify-center bg-[#72c5f2] ${className}`}>
        {/* Warm Gujarat Uttarayan daylight sky, rooftops, crossing red manja strings & two kites */}
        <svg
          viewBox="0 0 320 200"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none transition-transform duration-300 group-hover/card:scale-[1.03]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`ptSky-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3a9fe0" />
              <stop offset="55%" stopColor="#72c5f2" />
              <stop offset="100%" stopColor="#ffecc7" />
            </linearGradient>
          </defs>
          <rect width="320" height="200" fill={`url(#ptSky-${uid})`} />

          {/* Sun glow */}
          <circle cx="64" cy="44" r="38" fill="rgba(255,248,223,0.35)" />
          <circle cx="64" cy="44" r="16" fill="#fff8df" />

          {/* Fluffy paper clouds */}
          <g fill="#fffaf0">
            <circle cx="215" cy="42" r="16" />
            <circle cx="234" cy="37" r="20" />
            <circle cx="254" cy="43" r="14" />
          </g>

          {/* Hazy pol skyline */}
          <path
            d="M0 172 H42 V146 H74 V166 H102 V138 H134 V172 H188 V142 H222 V166 H258 V136 H294 V168 H320 V200 H0 Z"
            fill="rgba(104,134,164,0.45)"
          />

          {/* Left & right rooftops */}
          <rect x="0" y="176" width="128" height="24" fill="#d9825c" />
          <rect x="0" y="172" width="130" height="7" fill="#fff1d6" stroke="#3b2a20" strokeWidth="2.2" />
          <rect x="192" y="176" width="128" height="24" fill="#cf7a56" />
          <rect x="190" y="172" width="130" height="7" fill="#fff1d6" stroke="#3b2a20" strokeWidth="2.2" />

          {/* Crossing strings in active pech */}
          <path d="M56 176 Q116 144 176 72" fill="none" stroke="#e4572e" strokeWidth="3" strokeLinecap="round" />
          <path d="M262 176 Q198 134 114 84" fill="none" stroke="#e4572e" strokeWidth="2.8" strokeLinecap="round" />

          {/* Duel spark glow */}
          <circle cx="144" cy="108" r="16" fill="rgba(255,207,77,0.45)" />
          <circle cx="144" cy="108" r="7" fill="#fffaf0" />
          <path d="M134 108 H154 M144 98 V118" stroke="#fffaf0" strokeWidth="2.5" strokeLinecap="round" />

          {/* Player Patang kite (top center-left, tilted) */}
          <g transform="translate(114, 74) rotate(-14)">
            <polygon points="0,24 -6,34 6,34" fill="#e4572e" stroke="#3b2a20" strokeWidth="1.8" />
            <polygon points="0,-24 20,-1 0,24 -20,-1" fill="#e4572e" stroke="#3b2a20" strokeWidth="2.6" strokeLinejoin="round" />
            <polygon points="0,-24 20,-1 0,-1" fill="#fff1d6" />
            <polygon points="-20,-1 0,-1 0,24" fill="#f8e3ba" />
            <path d="M-20,-1 Q0,-12 20,-1" fill="none" stroke="#3b2a20" strokeWidth="1.6" />
            <polygon points="0,-24 20,-1 0,24 -20,-1" fill="none" stroke="#3b2a20" strokeWidth="2.6" strokeLinejoin="round" />
          </g>

          {/* Rival Patang kite (right) */}
          <g transform="translate(212, 66) rotate(12)">
            <polygon points="0,22 -5,31 5,31" fill="#7b3f8c" stroke="#3b2a20" strokeWidth="1.8" />
            <polygon points="0,-22 18,-1 0,22 -18,-1" fill="#7b3f8c" stroke="#3b2a20" strokeWidth="2.5" strokeLinejoin="round" />
            <polygon points="0,-22 18,-1 0,-1" fill="#fff1d6" />
            <polygon points="-18,-1 0,-1 0,22" fill="#f8e3ba" />
            <path d="M-18,-1 Q0,-10 18,-1" fill="none" stroke="#3b2a20" strokeWidth="1.5" />
            <polygon points="0,-22 18,-1 0,22 -18,-1" fill="none" stroke="#3b2a20" strokeWidth="2.5" strokeLinejoin="round" />
          </g>
        </svg>
      </div>
    );
  }

  if (id === 'gyroglide') {
    return (
      <div className={`relative overflow-hidden flex items-center justify-center bg-[#101A39] ${className}`}>
        <svg
          viewBox="0 0 320 200"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none transition-transform duration-300 group-hover/card:scale-[1.03]"
          aria-hidden="true"
        >
          <defs>
            <radialGradient id={`ggBg-${uid}`} cx="50%" cy="28%" r="75%">
              <stop offset="0%" stopColor="#1D2C6B" />
              <stop offset="50%" stopColor="#111A42" />
              <stop offset="100%" stopColor="#101A39" />
            </radialGradient>
          </defs>
          <rect width="320" height="200" fill={`url(#ggBg-${uid})`} />

          {/* Perspective speed lines */}
          <g stroke="rgba(255,255,255,0.45)" strokeWidth="2" strokeLinecap="round">
            <line x1="160" y1="54" x2="26" y2="14" />
            <line x1="160" y1="54" x2="294" y2="16" />
            <line x1="160" y1="54" x2="18" y2="166" />
            <line x1="160" y1="54" x2="302" y2="162" />
          </g>

          {/* Purple comic asteroids */}
          <polygon points="24,108 58,92 78,128 52,162 18,144" fill="#7D5BD1" stroke="#101525" strokeWidth="3.5" strokeLinejoin="round" />
          <polygon points="262,62 296,52 310,84 282,112 252,92" fill="#9270F2" stroke="#101525" strokeWidth="3.5" strokeLinejoin="round" />

          {/* Far and near segmented cyan tunnel gates */}
          <path d="M132 76 A32 32 0 1 1 188 76" fill="none" stroke="#32C7F4" strokeWidth="8" strokeLinecap="round" opacity="0.55" />
          <path d="M98 134 A72 72 0 1 1 222 134" fill="none" stroke="#101525" strokeWidth="19" strokeLinecap="round" />
          <path d="M98 134 A72 72 0 1 1 222 134" fill="none" stroke="#32C7F4" strokeWidth="13" strokeLinecap="round" />
          <path d="M150 96 L160 88 L170 96" fill="none" stroke="#A9C8FF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

          {/* Hero spacecraft + glowing cyan flame + 4-blade orange rotor */}
          <g transform="translate(160, 124) rotate(-14)">
            <path d="M-14 18 Q0 58 14 18 Z" fill="#32C7F4" />
            <path d="M-7 18 Q0 42 7 18 Z" fill="#FFFFFF" />
            <path d="M-16 -2 L-42 16 L-18 14 Z" fill="#FFFFFF" stroke="#101525" strokeWidth="3.2" strokeLinejoin="round" />
            <path d="M16 -2 L42 16 L18 14 Z" fill="#FFFFFF" stroke="#101525" strokeWidth="3.2" strokeLinejoin="round" />
            <path d="M-14 -12 Q0 -42 14 -12 Z" fill="#FFFFFF" stroke="#101525" strokeWidth="3.2" strokeLinejoin="round" />
            <path d="M0 -34 Q9 -22 11 -13 L0 -15 Z" fill="#348BFF" />
            <circle cx="0" cy="0" r="22" fill="#FFFFFF" stroke="#101525" strokeWidth="3.5" />
            <circle cx="0" cy="0" r="15" fill="#242A54" stroke="#101525" strokeWidth="2.5" />
            {[0, 90, 180, 270].map((a, idx) => (
              <path
                key={a}
                d="M0 0 L-5 -13 A14 14 0 0 1 5 -13 Z"
                transform={`rotate(${a})`}
                fill={idx % 2 === 0 ? '#FF9F1C' : '#FFD13F'}
                stroke="#101525"
                strokeWidth="2"
              />
            ))}
            <circle cx="0" cy="0" r="5" fill="#FFD43B" stroke="#101525" strokeWidth="2" />
          </g>
        </svg>
      </div>
    );
  }

  if (id === 'project-mender') {
    return (
      <div className={`relative overflow-hidden flex items-center justify-center bg-[#1b3648] ${className}`}>
        <svg
          viewBox="0 0 320 200"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none transition-transform duration-300 group-hover/card:scale-[1.03]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`pmSky-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#264772" />
              <stop offset="46%" stopColor="#5d89ba" />
              <stop offset="82%" stopColor="#f0c8a4" />
              <stop offset="100%" stopColor="#9f96b6" />
            </linearGradient>
            <radialGradient id={`pmSun-${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fff9e2" stopOpacity="1" />
              <stop offset="32%" stopColor="#ffe5a3" stopOpacity="0.68" />
              <stop offset="100%" stopColor="#ffe2ab" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={`pmMist-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#dce2ec" stopOpacity="0" />
              <stop offset="55%" stopColor="#e5dce8" stopOpacity="0.55" />
              <stop offset="100%" stopColor="#cbbcd4" stopOpacity="0.88" />
            </linearGradient>
            <linearGradient id={`pmMoss-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#b7cf69" />
              <stop offset="60%" stopColor="#8ba94f" />
              <stop offset="100%" stopColor="#5c7c41" />
            </linearGradient>
            <linearGradient id={`pmCliffL-${uid}`} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#6c7b8e" />
              <stop offset="100%" stopColor="#3b4555" />
            </linearGradient>
            <linearGradient id={`pmStone-${uid}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#e3d6b8" />
              <stop offset="68%" stopColor="#c7b899" />
              <stop offset="100%" stopColor="#92836a" />
            </linearGradient>
            <radialGradient id={`pmPip-${uid}`} cx="35%" cy="35%" r="65%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="55%" stopColor="#8ef3ff" />
              <stop offset="100%" stopColor="#28b8d6" />
            </radialGradient>
            <radialGradient id={`pmGoldGlow-${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fff6c7" stopOpacity="0.85" />
              <stop offset="45%" stopColor="#ffc447" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#ffc447" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Twilight dawn sky */}
          <rect width="320" height="200" fill={`url(#pmSky-${uid})`} />

          {/* Sun corona & warm rays */}
          <circle cx="72" cy="46" r="64" fill={`url(#pmSun-${uid})`} />
          <circle cx="72" cy="46" r="12" fill="#fffbe8" />

          {/* Drifting cloud banks */}
          <g fill="#eff4fa" opacity="0.45">
            <ellipse cx="144" cy="48" rx="34" ry="8" />
            <ellipse cx="164" cy="44" rx="22" ry="7" />
            <ellipse cx="268" cy="34" rx="28" ry="6.5" />
          </g>

          {/* Background sanctuary island with ancient windmill */}
          <g transform="translate(106, 86)" opacity="0.86">
            <polygon points="8,44 64,44 50,74 18,70" fill="#4f6078" />
            <rect x="6" y="40" width="60" height="7" rx="3" fill="#6f8c5c" />
            {/* Tiny amber grove */}
            <circle cx="20" cy="34" r="7" fill="#d99443" />
            <circle cx="26" cy="31" r="6" fill="#f0b657" />
            {/* Windmill silhouette */}
            <polygon points="40,40 48,40 46,24 42,24" fill="#e5cfa4" />
            <polygon points="40,24 48,24 44,17" fill="#9c5e56" />
            <circle cx="44" cy="33" r="1.8" fill="#ffe18c" />
            <g stroke="#d7ae7a" strokeWidth="1.6" strokeLinecap="round">
              <line x1="36" y1="19" x2="52" y2="33" />
              <line x1="52" y1="19" x2="36" y2="33" />
            </g>
          </g>

          {/* Valley sea mist */}
          <rect x="0" y="138" width="320" height="62" fill={`url(#pmMist-${uid})`} />

          {/* Left Hero Island: faceted cliff, waterfalls, ivy, lantern shrine */}
          <g>
            {/* Waterfalls plunging into valley */}
            <rect x="86" y="142" width="5" height="58" rx="2.5" fill="#82cedc" opacity="0.72" />
            <rect x="93" y="146" width="3" height="54" rx="1.5" fill="#c2f4fc" opacity="0.78" />
            {/* Faceted 3D basalt cliff underside */}
            <polygon points="6,136 106,136 92,196 18,192" fill={`url(#pmCliffL-${uid})`} />
            <polygon points="64,136 106,136 92,196 60,188" fill="#77869a" opacity="0.55" />
            <polygon points="22,150 48,150 38,186" fill="#323b4a" />
            {/* Mossy terraced cap + rim highlight */}
            <rect x="2" y="128" width="108" height="14" rx="5" fill={`url(#pmMoss-${uid})`} />
            <path d="M5 130 H107" stroke="#d5e585" strokeWidth="2.2" strokeLinecap="round" opacity="0.75" />
            {/* Hanging vines */}
            <path d="M26 141 Q24 154 27 166 M44 141 Q47 152 45 162 M76 141 Q74 150 76 158" stroke="#477348" strokeWidth="2.6" fill="none" strokeLinecap="round" />
            {/* Glowing Lantern Shrine */}
            <rect x="44" y="114" width="22" height="14" rx="2" fill="#9c8f77" />
            <rect x="48" y="102" width="14" height="13" rx="2" fill="#d8cbb0" />
            <polygon points="44,102 66,102 55,92" fill="#7c6c58" />
            <circle cx="55" cy="108" r="10" fill={`url(#pmGoldGlow-${uid})`} />
            <circle cx="55" cy="108" r="4" fill="#8ef3ff" />
            <circle cx="55" cy="108" r="2" fill="#ffffff" />
          </g>

          {/* Right Sanctuary Island: 3D cliff, amber grove, limestone arch, swing tower */}
          <g>
            {/* Cliff waterfall */}
            <rect x="218" y="142" width="4.5" height="58" rx="2" fill="#82cedc" opacity="0.7" />
            {/* Faceted 3D basalt rock */}
            <polygon points="204,132 316,132 302,198 214,194" fill={`url(#pmCliffL-${uid})`} />
            <polygon points="204,132 252,132 246,195 214,194" fill="#77869a" opacity="0.52" />
            <polygon points="266,144 300,144 286,192" fill="#323b4a" />
            {/* Sunlit moss top & vines */}
            <rect x="200" y="124" width="118" height="14" rx="5" fill={`url(#pmMoss-${uid})`} />
            <path d="M204 126 H314" stroke="#d5e585" strokeWidth="2.2" strokeLinecap="round" opacity="0.78" />
            <path d="M234 137 Q232 150 235 162 M288 137 Q291 148 289 158" stroke="#477348" strokeWidth="2.6" fill="none" strokeLinecap="round" />

            {/* Warm amber tree canopy behind ruin arch */}
            <rect x="281" y="92" width="6" height="33" fill="#6b5136" />
            <circle cx="274" cy="88" r="13" fill="#d9823f" />
            <circle cx="290" cy="88" r="13" fill="#e89d42" />
            <circle cx="282" cy="76" r="15" fill="#f7c459" />
            <circle cx="278" cy="72" r="9" fill="#ffe18c" opacity="0.85" />

            {/* Ancient Ruin Archway with carved rune */}
            <path d="M236 125 V92 A17 17 0 0 1 270 92 V125 H260 V93 A7 7 0 0 0 246 93 V125 Z" fill={`url(#pmStone-${uid})`} />
            <rect x="242" y="75" width="22" height="5" rx="2" fill="#93aa58" />

            {/* Hero 3D Swing Pillar & Timber Beam */}
            <rect x="206" y="34" width="16" height="92" rx="3" fill={`url(#pmStone-${uid})`} />
            {/* Carved stone courses + glowing amethyst/gold rune */}
            <path d="M206 54 H222 M206 74 H222 M206 94 H222" stroke="#8f816a" strokeWidth="1" opacity="0.65" />
            <rect x="210" y="79" width="7" height="13" rx="1.5" fill="#8c597a" />
            <polygon points="213.5,82 216,85.5 213.5,89 211,85.5" fill="#ffd166" />
            {/* Timber crossbeam with brass bands */}
            <rect x="155" y="31" width="70" height="10" rx="3.5" fill="#805c43" />
            <rect x="155" y="31" width="70" height="3.5" rx="1.5" fill="#a27757" />
            <rect x="172" y="30.5" width="4" height="11" rx="1" fill="#d1a65c" />
            <rect x="202" y="30.5" width="4" height="11" rx="1" fill="#d1a65c" />
          </g>

          {/* Hero Focal Zone (centered cleanly in 1:1 & 16:10 crops): Anchor Ring + Elastic Thread + Milo + Pip */}
          <g>
            {/* Glowing Golden Anchor Ring */}
            <circle cx="166" cy="52" r="24" fill={`url(#pmGoldGlow-${uid})`} />
            <circle cx="166" cy="52" r="10.5" fill="none" stroke="#b56f10" strokeWidth="5.5" />
            <circle cx="166" cy="52" r="10.5" fill="none" stroke="#ffd25a" strokeWidth="4.2" />
            <path d="M158 46 A10.5 10.5 0 0 1 174 46" fill="none" stroke="#fff7cf" strokeWidth="1.8" strokeLinecap="round" />

            {/* Hero Curved Golden Elastic Thread + Bloom */}
            <path d="M166 62 Q150 96 128 112" fill="none" stroke="#ffc447" strokeWidth="8.5" strokeLinecap="round" opacity="0.32" />
            <path d="M166 62 Q150 96 128 112" fill="none" stroke="#ffd55c" strokeWidth="4.2" strokeLinecap="round" />
            <path d="M166 62 Q150 96 128 112" fill="none" stroke="#fffbe0" strokeWidth="1.6" strokeLinecap="round" />

            {/* Golden motion sparks along swing arc */}
            <circle cx="148" cy="92" r="2" fill="#fff5b8" opacity="0.9" />
            <circle cx="138" cy="104" r="1.5" fill="#ffe28a" opacity="0.85" />
            <circle cx="114" cy="118" r="1.8" fill="#ffd25a" opacity="0.65" />
            <circle cx="106" cy="112" r="1.3" fill="#fff5b8" opacity="0.55" />

            {/* Milo in dynamic terracotta cloak & ears mid-swing */}
            <g transform="translate(124, 114) rotate(-18)">
              {/* Streaming golden scarf tail */}
              <path d="M-4 3 Q-14 7 -20 3 Q-13 10 -3 8 Z" fill="#f7b538" />
              {/* Tall rabbit-like traveler ears */}
              <ellipse cx="-1" cy="-12" rx="3.2" ry="9.5" fill="#f7d7a3" />
              <ellipse cx="4.5" cy="-11" rx="3.2" ry="9.5" fill="#fff0ce" />
              <ellipse cx="4.5" cy="-11" rx="1.3" ry="6.2" fill="#e6a77e" opacity="0.55" />
              {/* Terracotta cloak & sunlit shoulder bevel */}
              <polygon points="-8,4 8,4 12,18 -11,17" fill="#a83b22" />
              <polygon points="-6,4 8,4 11,18 -4,17" fill="#d45834" />
              <circle cx="0" cy="0" r="8.8" fill="#b44b23" />
              <circle cx="1" cy="-0.5" r="8.2" fill="#df7234" />
              {/* Outstretched arm gripping thread */}
              <line x1="4" y1="3" x2="10" y2="-2" stroke="#ffd79e" strokeWidth="3.2" strokeLinecap="round" />
            </g>

            {/* Pip spirit orb + wing wisps + golden halo ring */}
            <g transform="translate(154, 98)">
              <circle cx="0" cy="0" r="12" fill="#8ef3ff" opacity="0.28" />
              <ellipse cx="-5.5" cy="-2" rx="3.4" ry="1.8" transform="rotate(-24 -5.5 -2)" fill="#c7fbff" opacity="0.85" />
              <ellipse cx="5.5" cy="-2" rx="3.4" ry="1.8" transform="rotate(24 5.5 -2)" fill="#c7fbff" opacity="0.85" />
              <circle cx="0" cy="0" r="5.5" fill={`url(#pmPip-${uid})`} />
              <ellipse cx="0" cy="0" rx="10" ry="3.6" transform="rotate(-14)" fill="none" stroke="#ffe49c" strokeWidth="1.6" />
            </g>
          </g>
        </svg>
      </div>
    );
  }

  if (id === 'clutch-master') {
    return (
      <div className={`relative overflow-hidden flex items-center justify-center bg-[#0b0f14] ${className}`}>
        <svg
          viewBox="0 0 320 200"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none transition-transform duration-300 group-hover/card:scale-[1.03]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`cmSky-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2a5f9d" />
              <stop offset="52%" stopColor="#77b3e0" />
              <stop offset="100%" stopColor="#d9ebf7" />
            </linearGradient>
            <linearGradient id={`cmRoad-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#404854" />
              <stop offset="100%" stopColor="#262c34" />
            </linearGradient>
            <linearGradient id={`cmGrass-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#659247" />
              <stop offset="100%" stopColor="#436c2e" />
            </linearGradient>
            <linearGradient id={`cmBody-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ea353c" />
              <stop offset="55%" stopColor="#c42029" />
              <stop offset="100%" stopColor="#851319" />
            </linearGradient>
          </defs>

          <rect width="320" height="200" fill={`url(#cmSky-${uid})`} />
          <circle cx="58" cy="36" r="24" fill="#fff6d6" opacity="0.55" />
          <circle cx="58" cy="36" r="14" fill="#fffbeb" opacity="0.92" />
          <g fill="#ffffff" opacity="0.86">
            <ellipse cx="145" cy="32" rx="28" ry="9" />
            <ellipse cx="163" cy="28" rx="18" ry="8" />
            <ellipse cx="268" cy="40" rx="24" ry="8" />
          </g>

          <polygon points="-10,118 76,48 164,118" fill="#597691" />
          <polygon points="76,48 118,84 164,118 82,118" fill="#466078" />
          <polygon points="150,118 242,56 330,118" fill="#63809b" />
          <polygon points="242,56 286,90 330,118 240,118" fill="#4d6882" />

          <path d="M0,112 Q85,96 172,114 Q248,100 320,110 L320,200 L0,200 Z" fill={`url(#cmGrass-${uid})`} />

          <path d="M138,112 L182,112 L292,200 L28,200 Z" fill={`url(#cmRoad-${uid})`} />
          <line x1="138" y1="112" x2="32" y2="200" stroke="#e8b339" strokeWidth="3" />
          <line x1="182" y1="112" x2="288" y2="200" stroke="#e8b339" strokeWidth="3" />
          <line x1="143" y1="112" x2="48" y2="200" stroke="#edf2f7" strokeWidth="2.5" />
          <line x1="177" y1="112" x2="272" y2="200" stroke="#edf2f7" strokeWidth="2.5" />
          <line x1="160" y1="114" x2="160" y2="198" stroke="#f1f5f9" strokeWidth="3" strokeDasharray="10 9" />

          <line x1="128" y1="110" x2="8" y2="188" stroke="#cbd5e1" strokeWidth="3" />
          <line x1="192" y1="110" x2="312" y2="188" stroke="#cbd5e1" strokeWidth="3" />

          <g fill="#2e6033">
            <polygon points="48,130 58,98 68,130" />
            <polygon points="24,154 36,114 48,154" />
            <polygon points="258,128 268,98 278,128" />
            <polygon points="282,154 294,116 306,154" />
          </g>

          <g transform="translate(160, 146)">
            <ellipse cx="0" cy="18" rx="44" ry="10" fill="rgba(6,10,16,0.62)" />
            <rect x="-36" y="4" width="12" height="16" rx="3" fill="#14181f" />
            <rect x="24" y="4" width="12" height="16" rx="3" fill="#14181f" />
            <rect x="-34" y="2" width="68" height="12" rx="4" fill="#1d2430" />
            <rect x="-35" y="-14" width="70" height="22" rx="7" fill={`url(#cmBody-${uid})`} />
            <polygon points="-27,-13 27,-13 22,-27 -22,-27" fill="#152230" stroke="#7f1d1d" strokeWidth="1.5" />
            <rect x="-24" y="-29" width="48" height="4" rx="2" fill="#991b1b" />
            <rect x="-40" y="-14" width="7" height="4.5" rx="1.5" fill="#dc2626" />
            <rect x="33" y="-14" width="7" height="4.5" rx="1.5" fill="#dc2626" />
            <circle cx="-25" cy="-4" r="4" fill="#ff5447" stroke="#7f1d1d" strokeWidth="1.2" />
            <circle cx="-15" cy="-4" r="4" fill="#ff5447" stroke="#7f1d1d" strokeWidth="1.2" />
            <circle cx="15" cy="-4" r="4" fill="#ff5447" stroke="#7f1d1d" strokeWidth="1.2" />
            <circle cx="25" cy="-4" r="4" fill="#ff5447" stroke="#7f1d1d" strokeWidth="1.2" />
            <rect x="-9" y="2" width="18" height="5" rx="1" fill="#facc15" />
          </g>

          <g transform="translate(88, 12)">
            <rect x="0" y="0" width="144" height="32" rx="8" fill="rgba(11,15,20,0.88)" stroke="rgba(255,181,71,0.5)" strokeWidth="1.2" />
            <path d="M16,23 A10,10 0 1 1 34,23" fill="none" stroke="#334155" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M16,23 A10,10 0 0 1 31,11" fill="none" stroke="#ffb547" strokeWidth="3.2" strokeLinecap="round" />
            <line x1="25" y1="20" x2="31" y2="12" stroke="#ffb547" strokeWidth="2" strokeLinecap="round" />
            <rect x="46" y="5" width="22" height="22" rx="5" fill="#0b0f14" stroke="#ffb547" strokeWidth="1.2" />
            <text x="57" y="20" textAnchor="middle" fill="#ffb547" fontSize="13" fontWeight="900">2</text>
            <g transform="translate(82, 7)" stroke="#64748b" strokeWidth="2" strokeLinecap="round">
              <line x1="0" y1="2" x2="0" y2="16" />
              <line x1="10" y1="2" x2="10" y2="16" />
              <line x1="20" y1="2" x2="20" y2="16" />
              <line x1="0" y1="9" x2="20" y2="9" />
              <circle cx="0" cy="15" r="3" fill="#ffb547" stroke="none" />
            </g>
            <text x="128" y="21" textAnchor="middle" fill="#f1f5f9" fontSize="12" fontWeight="800">42</text>
          </g>
        </svg>
      </div>
    );
  }

  if (id === 'slip-shatter') {
    return (
      <div className={`relative overflow-hidden flex items-center justify-center bg-[#070b14] ${className}`}>
        <svg
          viewBox="0 0 320 200"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none transition-transform duration-300 group-hover/card:scale-[1.03]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`ssBg-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0d1528" />
              <stop offset="100%" stopColor="#070b14" />
            </linearGradient>
            <radialGradient id={`ssRed-${uid}`} cx="34%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#ffb37a" />
              <stop offset="32%" stopColor="#ff4d1a" />
              <stop offset="80%" stopColor="#a81808" />
              <stop offset="100%" stopColor="#520804" />
            </radialGradient>
          </defs>
          <rect width="320" height="200" fill={`url(#ssBg-${uid})`} />

          {/* Tilted futuristic steel floor grid */}
          <g stroke="rgba(34,211,238,0.13)" strokeWidth="1">
            {[40, 80, 120, 160, 200, 240, 280].map((gx) => (
              <line key={gx} x1={gx} y1="22" x2={gx + (gx - 160) * 0.08} y2="178" />
            ))}
            {[45, 78, 112, 148].map((gy) => (
              <line key={gy} x1="20" y1={gy} x2="300" y2={gy} />
            ))}
          </g>

          {/* Cyan chamfered outer rail */}
          <polygon
            points="28,24 292,24 304,176 16,176"
            fill="none"
            stroke="#22d3ee"
            strokeWidth="3.5"
            strokeLinejoin="round"
            opacity="0.88"
          />

          {/* Cyan shockwave pulse */}
          <ellipse cx="160" cy="102" rx="74" ry="56" fill="none" stroke="#22d3ee" strokeWidth="2.5" opacity="0.55" />

          {/* Shattered twin red-orange cracked spheres & contact shadows */}
          <ellipse cx="118" cy="126" rx="28" ry="14" fill="rgba(0,0,0,0.55)" />
          <ellipse cx="204" cy="126" rx="28" ry="14" fill="rgba(0,0,0,0.55)" />
          <circle cx="112" cy="108" r="28" fill={`url(#ssRed-${uid})`} />
          <circle cx="198" cy="108" r="28" fill={`url(#ssRed-${uid})`} />
          <path d="M98 96 L112 108 L104 128 M112 108 L130 100" stroke="#ffd166" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          <path d="M184 98 L200 112 L192 130 M200 112 L218 102" stroke="#ffd166" strokeWidth="2.4" fill="none" strokeLinecap="round" />

          {/* Illuminated 3D flying shard prisms */}
          <polygon points="82,78 96,86 78,94" fill="#ff7b24" stroke="#ffd166" strokeWidth="1" />
          <polygon points="222,74 238,82 224,90" fill="#ff5d1a" stroke="#ffd166" strokeWidth="1" />
          <polygon points="236,126 250,132 232,140" fill="#ff9e3b" />
          <polygon points="72,126 86,134 74,142" fill="#e03112" stroke="#ffd166" strokeWidth="0.9" />

          {/* Ambient corner hazard spheres */}
          <circle cx="52" cy="58" r="16" fill={`url(#ssRed-${uid})`} />
          <circle cx="268" cy="60" r="14" fill={`url(#ssRed-${uid})`} />

          {/* Cyan tension gap line + luminous white/lime player orb trail */}
          <line x1="140" y1="108" x2="170" y2="108" stroke="#22d3ee" strokeWidth="2.4" opacity="0.8" />
          <path d="M150 156 Q162 126 155 72" fill="none" stroke="#5bff38" strokeWidth="9" strokeLinecap="round" opacity="0.65" />
          <path d="M150 156 Q162 126 155 72" fill="none" stroke="#ffffff" strokeWidth="4" strokeLinecap="round" />
          <circle cx="155" cy="70" r="14" fill="#5bff38" opacity="0.4" />
          <circle cx="155" cy="70" r="9.5" fill="#ffffff" stroke="#5bff38" strokeWidth="3" />
        </svg>
      </div>
    );
  }

  if (id === 'pop-cascade') {
    return (
      <div className={`relative overflow-hidden flex items-center justify-center bg-[#120a24] ${className}`}>
        <svg
          viewBox="0 0 320 200"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 w-full h-full pointer-events-none transition-transform duration-300 group-hover/card:scale-[1.03]"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={`pcBg-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2c1059" />
              <stop offset="55%" stopColor="#160930" />
              <stop offset="100%" stopColor="#0d051c" />
            </linearGradient>
            <radialGradient id={`pcShock-${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#38e8ff" stopOpacity="0.48" />
              <stop offset="65%" stopColor="#ff5fc8" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#120a24" stopOpacity="0" />
            </radialGradient>
            <radialGradient id={`pcBall-${uid}`} cx="35%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="45%" stopColor="#ff8ce0" />
              <stop offset="100%" stopColor="#c4228b" />
            </radialGradient>
            <radialGradient id={`pcBlue-${uid}`} cx="35%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#bfe2ff" />
              <stop offset="45%" stopColor="#59a8ff" />
              <stop offset="100%" stopColor="#2357a8" />
            </radialGradient>
            <radialGradient id={`pcOrange-${uid}`} cx="35%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#ffe5bd" />
              <stop offset="45%" stopColor="#ff9a3c" />
              <stop offset="100%" stopColor="#a8490b" />
            </radialGradient>
            <radialGradient id={`pcPurple-${uid}`} cx="35%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#f0d6ff" />
              <stop offset="45%" stopColor="#c06bff" />
              <stop offset="100%" stopColor="#6c22a8" />
            </radialGradient>
          </defs>

          <rect width="320" height="200" fill={`url(#pcBg-${uid})`} />

          {/* Glowing Neon Parlor Board Frame */}
          <rect
            x="18"
            y="10"
            width="284"
            height="180"
            rx="16"
            fill="rgba(20, 8, 44, 0.9)"
            stroke="#ff5fc8"
            strokeWidth="3"
          />

          {/* Ambient Cyan POP Shockwave */}
          <circle cx="154" cy="96" r="68" fill={`url(#pcShock-${uid})`} />
          <circle cx="154" cy="96" r="46" fill="none" stroke="#38e8ff" strokeWidth="2.8" opacity="0.92" />
          <circle cx="154" cy="96" r="56" fill="none" stroke="#ff5fc8" strokeWidth="1.5" strokeDasharray="5 5" opacity="0.65" />

          {/* Outer Peg Grid */}
          {[
            [48, 36, 'blue'], [84, 36, 'orange'], [120, 36, 'blue'], [156, 36, 'blue'], [192, 36, 'purple'], [228, 36, 'blue'], [264, 36, 'blue'],
            [66, 62, 'blue'], [102, 62, 'purple'], [138, 62, 'lit'], [174, 62, 'lit'], [210, 62, 'orange'], [246, 62, 'blue'],
            [48, 88, 'orange'], [84, 88, 'blue'], [118, 92, 'lit'], [190, 92, 'lit'], [228, 88, 'green'], [264, 88, 'blue'],
            [66, 118, 'blue'], [102, 118, 'orange'], [136, 122, 'lit'], [172, 122, 'lit'], [210, 118, 'purple'], [246, 118, 'bomb'],
            [48, 144, 'blue'], [84, 144, 'purple'], [228, 144, 'blue'], [264, 144, 'orange'],
          ].map(([px, py, t], idx) => {
            const cx = Number(px);
            const cy = Number(py);
            if (t === 'lit') {
              return (
                <g key={idx}>
                  <circle cx={cx} cy={cy} r="14" fill="rgba(56,232,255,0.28)" />
                  <circle cx={cx} cy={cy} r="8" fill="#ffffff" stroke="#38e8ff" strokeWidth="2.4" />
                </g>
              );
            }
            if (t === 'bomb') {
              return (
                <g key={idx}>
                  <circle cx={cx} cy={cy} r="9" fill="#1a0b2e" stroke="#ff5a5a" strokeWidth="2.4" />
                  <circle cx={cx + 5} cy={cy - 6} r="2.2" fill="#ffd23f" />
                </g>
              );
            }
            if (t === 'green') {
              return (
                <g key={idx}>
                  <circle cx={cx} cy={cy} r="8.5" fill="#4cf0a0" stroke="#0d0620" strokeWidth="1.8" />
                  <text x={cx} y={cy + 3} textAnchor="middle" fontSize="8" fontWeight="900" fill="#0d0620">+1</text>
                </g>
              );
            }
            const fillUrl =
              t === 'orange'
                ? `url(#pcOrange-${uid})`
                : t === 'purple'
                  ? `url(#pcPurple-${uid})`
                  : `url(#pcBlue-${uid})`;
            return (
              <g key={idx}>
                <circle cx={cx} cy={cy} r="8.2" fill={fillUrl} stroke="#0d0620" strokeWidth="1.6" />
                {t === 'purple' && (
                  <text x={cx} y={cy + 3.5} textAnchor="middle" fontSize="10" fontWeight="900" fill="#ffffff">×</text>
                )}
              </g>
            );
          })}

          {/* Chain Explosion Sparks & Shards */}
          <g fill="#ffd23f" opacity="0.92">
            <polygon points="124,78 130,74 128,82" />
            <polygon points="184,74 191,78 185,84" />
            <circle cx="144" cy="112" r="2.6" fill="#ff5fc8" />
            <circle cx="166" cy="76" r="2.6" fill="#38e8ff" />
            <circle cx="176" cy="108" r="2.4" fill="#4cf0a0" />
          </g>

          {/* Gumball Blasting Upward With Neon Trail */}
          <path d="M150 144 Q158 118 154 78" fill="none" stroke="#ff5fc8" strokeWidth="8" strokeLinecap="round" opacity="0.55" />
          <path d="M150 144 Q158 118 154 78" fill="none" stroke="#ffffff" strokeWidth="2.8" strokeLinecap="round" opacity="0.85" />
          <circle cx="154" cy="76" r="10.5" fill={`url(#pcBall-${uid})`} stroke="#0d0620" strokeWidth="2" />

          {/* Bottom Bumpers */}
          <circle cx="48" cy="146" r="10" fill="#ff5fc8" stroke="#0d0620" strokeWidth="2" opacity="0.9" />
          <circle cx="272" cy="146" r="10" fill="#ff5fc8" stroke="#0d0620" strokeWidth="2" opacity="0.9" />

          {/* Bottom Multiplier Slots with Glowing ×10 Gold Center */}
          <g>
            <rect x="28" y="160" width="34" height="24" rx="5" fill="#2a144e" stroke="#5a35a0" strokeWidth="1.5" />
            <rect x="65" y="160" width="36" height="24" rx="5" fill="#1b3566" stroke="#59a8ff" strokeWidth="1.5" />
            <rect x="104" y="160" width="36" height="24" rx="5" fill="#411b69" stroke="#c06bff" strokeWidth="1.5" />
            <rect x="143" y="158" width="34" height="26" rx="6" fill="rgba(255,210,63,0.34)" stroke="#ffd23f" strokeWidth="2.4" />
            <rect x="180" y="160" width="36" height="24" rx="5" fill="#411b69" stroke="#c06bff" strokeWidth="1.5" />
            <rect x="219" y="160" width="36" height="24" rx="5" fill="#1b3566" stroke="#59a8ff" strokeWidth="1.5" />
            <rect x="258" y="160" width="34" height="24" rx="5" fill="#2a144e" stroke="#5a35a0" strokeWidth="1.5" />
            <text x="160" y="175" textAnchor="middle" fontSize="11.5" fontWeight="900" fill="#ffd23f">×10</text>
            <text x="122" y="175" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#fff6ff">×3</text>
            <text x="198" y="175" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#fff6ff">×3</text>
            <text x="83" y="175" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#fff6ff">×2</text>
            <text x="237" y="175" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#fff6ff">×2</text>
          </g>
        </svg>
      </div>
    );
  }

  // Fallback for other games
  return (
    <div className={`relative overflow-hidden flex items-center justify-center bg-gradient-to-br from-violet-900 via-fuchsia-900 to-purple-950 ${className}`}>
      {particleLayer}
      {vignetteOverlay}

      <div className="text-center p-4 z-[2]">
        <div className="w-12 h-12 mx-auto rounded-2xl bg-white/10 flex items-center justify-center mb-2 shadow-inner border border-white/20 transition-transform duration-300 group-hover/card:scale-110">
          <Zap className="w-6 h-6 text-fuchsia-300" />
        </div>
        <div className="text-xs font-bold text-white/90 tracking-wider uppercase">{title}</div>
      </div>
    </div>
  );
}
