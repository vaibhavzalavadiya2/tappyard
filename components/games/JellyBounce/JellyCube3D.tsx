'use client';

import { useId, useState, useCallback, type MouseEvent } from 'react';
import { Sparkles } from 'lucide-react';
import type { JellySkin } from '@/lib/games/jelly-bounce/config';

type JellyMood = 'happy' | 'chill' | 'dizzy';
type JellySize = 'sm' | 'md' | 'lg' | 'xl';

interface JellyCube3DProps {
  skin: JellySkin;
  size?: JellySize;
  mood?: JellyMood;
  showPedestal?: boolean;
  interactive?: boolean;
  className?: string;
}

const SIZE_CLASS: Record<JellySize, string> = {
  sm: 'w-11 h-11',
  md: 'w-14 h-14 sm:w-16 sm:h-16',
  lg: 'w-20 h-20 sm:w-24 sm:h-24',
  xl: 'w-24 h-24 sm:w-28 sm:h-28',
};

function toHex(num: number): string {
  return '#' + num.toString(16).padStart(6, '0');
}

export function JellyCube3D({
  skin,
  size = 'lg',
  mood = 'happy',
  showPedestal = false,
  interactive = false,
  className = '',
}: JellyCube3DProps) {
  const uid = useId().replace(/:/g, '');
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });

  const topHex = toHex(skin.topColor);
  const faceHex = toHex(skin.color);
  const sideHex = toHex(skin.sideColor);
  const eyeHex = toHex(skin.eyeColor);
  const isRainbow = skin.id === 'rainbow-cube';
  const isGold = skin.id === 'golden-comet';
  const isVoid = skin.id === 'void-phantom';

  const handleMouseMove = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      if (!interactive) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      setTilt({
        rx: Number((-ny * 18).toFixed(1)),
        ry: Number((nx * 22).toFixed(1)),
      });
    },
    [interactive]
  );

  const handleMouseLeave = useCallback(() => {
    if (interactive) setTilt({ rx: 0, ry: 0 });
  }, [interactive]);

  return (
    <div
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className={`relative flex flex-col items-center justify-center select-none ${
        interactive ? 'cursor-pointer' : ''
      } ${className}`}
      style={{ perspective: '680px' }}
    >
      {/* Floating Volumetric 3D Cube */}
      <div
        className={`relative ${SIZE_CLASS[size]} ${
          mood === 'dizzy' ? 'animate-float' : 'jelly-float-3d'
        } transition-transform duration-150 ease-out will-change-transform`}
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) ${
            mood === 'dizzy' ? 'rotateZ(-7deg)' : ''
          }`,
          transformStyle: 'preserve-3d',
        }}
      >
        {/* Soft Subsurface Bloom Behind Cube */}
        <div
          className="absolute inset-2 rounded-full blur-xl opacity-55 pointer-events-none"
          style={{
            background: isRainbow
              ? 'radial-gradient(circle, #ff7eb3 0%, #54a0ff 60%, transparent 100%)'
              : `radial-gradient(circle, ${faceHex} 0%, transparent 75%)`,
          }}
        />

        <svg
          viewBox="0 0 100 100"
          className="relative w-full h-full overflow-visible drop-shadow-[0_14px_18px_rgba(0,0,0,0.55)]"
        >
          <defs>
            {/* Top Sunlit Gloss Face */}
            <linearGradient id={`top-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
              <stop offset="28%" stopColor={isRainbow ? '#ffd166' : topHex} />
              <stop offset="100%" stopColor={isRainbow ? '#ff6b9d' : faceHex} />
            </linearGradient>

            {/* Left Lit Front Face */}
            <linearGradient id={`left-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={isRainbow ? '#ff758c' : topHex} />
              <stop offset="52%" stopColor={isRainbow ? '#845ec2' : faceHex} />
              <stop offset="100%" stopColor={isRainbow ? '#4d96ff' : sideHex} />
            </linearGradient>

            {/* Right Deep Shaded Face */}
            <linearGradient id={`right-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={isRainbow ? '#54a0ff' : faceHex} />
              <stop offset="100%" stopColor={isRainbow ? '#2c1654' : sideHex} />
            </linearGradient>

            {/* Specular Glass Sheen */}
            <linearGradient id={`sheen-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </linearGradient>

            {/* Inner Subsurface Jelly Core */}
            <radialGradient id={`core-${uid}`} cx="38%" cy="55%" r="52%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.38" />
              <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Back Extrusion Glow Rim */}
          <path
            d="M 50 11 L 83 25 C 86 26.5 87 29 87 32 L 87 67 C 87 70.5 85 73 82 74.5 L 53 87 C 51 88 49 88 47 87 L 18 74.5 C 15 73 13 70.5 13 67 L 13 32 C 13 29 14 26.5 17 25 Z"
            fill={sideHex}
            fillOpacity="0.35"
            stroke="#ffffff"
            strokeOpacity="0.22"
            strokeWidth="1.2"
          />

          {/* Top Beveled Isometric Plane */}
          <path
            d="M 50 12 L 84 26.5 C 85.5 27.2 85.5 28.8 84 29.5 L 52 43.2 C 50.7 43.8 49.3 43.8 48 43.2 L 16 29.5 C 14.5 28.8 14.5 27.2 16 26.5 Z"
            fill={`url(#top-${uid})`}
          />

          {/* Front-Left Illuminated Plane */}
          <path
            d="M 15 28.5 L 49.5 43.3 L 49.5 86 L 17.5 72.5 C 15.8 71.8 15 70.2 15 68.4 Z"
            fill={`url(#left-${uid})`}
          />

          {/* Front-Right Shaded Plane */}
          <path
            d="M 49.5 43.3 L 85 28.5 L 85 68.4 C 85 70.2 84.2 71.8 82.5 72.5 L 49.5 86 Z"
            fill={`url(#right-${uid})`}
          />

          {/* Translucent Jelly Subsurface Highlight on Front Face */}
          <path
            d="M 17 31 L 47.5 44 L 47.5 82.5 L 17 69.5 Z"
            fill={`url(#core-${uid})`}
          />

          {/* Glossy Top Bevel Ridge Catchlight */}
          <path
            d="M 19 27.8 L 50 41 L 81 27.8"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.82"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <line
            x1="49.5"
            y1="42"
            x2="49.5"
            y2="83.5"
            stroke="#ffffff"
            strokeOpacity="0.45"
            strokeWidth="1.5"
            strokeLinecap="round"
          />

          {/* Glossy Top Specular Bubble */}
          <ellipse
            cx="48"
            cy="24.5"
            rx="14"
            ry="5"
            fill={`url(#sheen-${uid})`}
            transform="rotate(-4 48 24.5)"
          />

          {/* Cheek Specular Droplet */}
          <ellipse
            cx="23.5"
            cy="39.5"
            rx="3.2"
            ry="6.5"
            fill="#ffffff"
            fillOpacity="0.42"
            transform="rotate(-12 23.5 39.5)"
          />

          {/* Isometric 3D Expressive Face on Front-Left Face */}
          {mood === 'dizzy' ? (
            <g transform="translate(0, 1)">
              {/* Surprised Left & Right Eyes >< */}
              <path
                d="M 24 46 L 31 50 L 24 54"
                fill="none"
                stroke={eyeHex}
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M 43 49 L 36 52.5 L 43 56"
                fill="none"
                stroke={eyeHex}
                strokeWidth="3.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <ellipse cx="33.5" cy="63" rx="3.4" ry="4.2" fill={eyeHex} />
              <ellipse cx="32.5" cy="61.6" rx="1.1" ry="1.3" fill="#ffffff" fillOpacity="0.7" />
            </g>
          ) : mood === 'chill' ? (
            <g>
              {/* Relaxed Chill Blinking Eyes */}
              <path
                d="M 22 50 Q 26.5 53.5 31 50.5"
                fill="none"
                stroke={eyeHex}
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M 35.5 52 Q 40 55.5 44.5 52.5"
                fill="none"
                stroke={eyeHex}
                strokeWidth="3"
                strokeLinecap="round"
              />
              <path
                d="M 29 61 Q 33.5 64 38 61.5"
                fill="none"
                stroke={eyeHex}
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </g>
          ) : (
            <g>
              {/* Big Expressive Arcade Eye */}
              <ellipse
                cx="32"
                cy="54"
                rx="9.5"
                ry="10.2"
                fill="#020617"
                fillOpacity="0.22"
                transform="skewY(18)"
                style={{ transformOrigin: '32px 54px' }}
              />
              <ellipse cx="32.5" cy="53" rx="9" ry="9.6" fill="#ffffff" />
              <ellipse cx="34" cy="53.8" rx="5.3" ry="5.9" fill={eyeHex} />
              <ellipse
                cx="34.5"
                cy="54.2"
                rx="2.3"
                ry="2.7"
                fill={isVoid ? '#e879f9' : '#020617'}
              />
              <circle cx="31.3" cy="50.3" r="2.2" fill="#ffffff" />
              <circle cx="36.2" cy="56.4" r="1.1" fill="#ffffff" fillOpacity="0.85" />
            </g>
          )}
        </svg>

        {/* Special Skin Aura Sparkle */}
        {(isRainbow || isGold || isVoid) && (
          <Sparkles
            className={`w-4 h-4 absolute -top-1 -right-1 drop-shadow-md pointer-events-none ${
              isGold
                ? 'text-amber-300'
                : isVoid
                ? 'text-fuchsia-300'
                : 'text-white'
            }`}
          />
        )}
      </div>

      {/* 3D Floating Neon Pedestal Ring + Ground Contact Shadow */}
      {showPedestal && (
        <div
          className={`relative -mt-3 flex items-center justify-center pointer-events-none ${
            size === 'md' || size === 'sm' ? 'w-16 h-6' : 'w-24 h-7'
          }`}
        >
          {/* Perspective glowing track pad */}
          <div
            className={`jelly-pedestal-ring rounded-full border-2 ${
              size === 'md' || size === 'sm' ? 'w-14 h-5' : 'w-20 h-6'
            }`}
            style={{
              borderColor: isGold ? '#facc15' : '#38bdf8',
              background: isGold
                ? 'radial-gradient(ellipse at center, rgba(250,204,21,0.45) 0%, rgba(250,204,21,0.08) 65%, transparent 100%)'
                : 'radial-gradient(ellipse at center, rgba(34,211,238,0.45) 0%, rgba(6,182,212,0.08) 65%, transparent 100%)',
              boxShadow: isGold
                ? '0 0 22px rgba(250,204,21,0.55), inset 0 0 10px rgba(250,204,21,0.45)'
                : '0 0 22px rgba(34,211,238,0.55), inset 0 0 10px rgba(34,211,238,0.45)',
            }}
          />
          {/* Contact shadow ellipse directly under hovering cube */}
          <div
            className={`jelly-shadow-pulse absolute rounded-full bg-black/75 blur-[3px] ${
              size === 'md' || size === 'sm' ? 'w-9 h-2.5' : 'w-12 h-3'
            }`}
          />
        </div>
      )}
    </div>
  );
}

interface Diamond3DProps {
  className?: string;
}

export function Diamond3D({ className = 'w-4 h-4' }: Diamond3DProps) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg
      viewBox="0 0 32 32"
      className={`${className} shrink-0 drop-shadow-[0_0_8px_rgba(34,211,238,0.75)]`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`dia-l-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#cffafe" />
          <stop offset="100%" stopColor="#06b6d4" />
        </linearGradient>
        <linearGradient id={`dia-r-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#0369a1" />
        </linearGradient>
      </defs>
      {/* Crown Top Left */}
      <polygon points="16,2 5,12 16,14" fill="#ecfeff" />
      {/* Crown Top Right */}
      <polygon points="16,2 27,12 16,14" fill="#67e8f9" />
      {/* Center Facet */}
      <polygon points="16,2 21,12 16,14 11,12" fill="#ffffff" fillOpacity="0.65" />
      {/* Pavilion Bottom Left */}
      <polygon points="5,12 16,14 16,30" fill={`url(#dia-l-${uid})`} />
      {/* Pavilion Bottom Right */}
      <polygon points="27,12 16,14 16,30" fill={`url(#dia-r-${uid})`} />
      {/* Specular Edge Glint */}
      <polyline
        points="6,12 16,14 26,12"
        fill="none"
        stroke="#ffffff"
        strokeOpacity="0.7"
        strokeWidth="1"
      />
    </svg>
  );
}
