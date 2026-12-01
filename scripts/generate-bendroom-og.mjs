import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const OUT_PATH = path.resolve(process.cwd(), 'public/og/bendroom-og.png');
fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="bgGlow" cx="65%" cy="48%" r="72%">
      <stop offset="0%" stop-color="#17246e" />
      <stop offset="52%" stop-color="#0b133d" />
      <stop offset="100%" stop-color="#060920" />
    </radialGradient>
    <radialGradient id="cyanAura" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#30DDF4" stop-opacity="0.34" />
      <stop offset="100%" stop-color="#30DDF4" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="magAura" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#EC62DE" stop-opacity="0.28" />
      <stop offset="100%" stop-color="#EC62DE" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="titleGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#fffbe6" />
      <stop offset="52%" stop-color="#ffd45c" />
      <stop offset="100%" stop-color="#ff8a3d" />
    </linearGradient>
    <linearGradient id="ctaGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#ffd45c" />
      <stop offset="100%" stop-color="#f59e0b" />
    </linearGradient>
    <linearGradient id="wallGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#30DDF4" />
      <stop offset="45%" stop-color="#398BFF" />
      <stop offset="100%" stop-color="#EC62DE" />
    </linearGradient>
  </defs>

  <rect width="1200" height="630" fill="url(#bgGlow)" />
  <circle cx="910" cy="315" r="320" fill="url(#cyanAura)" />
  <circle cx="290" cy="490" r="260" fill="url(#magAura)" />
  <rect x="24" y="24" width="1152" height="582" rx="28" fill="none" stroke="rgba(48,221,244,0.34)" stroke-width="2" />

  <!-- Left Title & Pitch -->
  <g transform="translate(72, 118)">
    <rect x="0" y="0" width="320" height="38" rx="19" fill="rgba(48,221,244,0.16)" stroke="rgba(48,221,244,0.52)" stroke-width="1.5" />
    <text x="160" y="24" text-anchor="middle" fill="#99f6ff" font-family="Segoe UI, Arial, sans-serif" font-size="15" font-weight="800" letter-spacing="2">TAPPYARD • PHYSICS PUZZLE</text>

    <text x="0" y="138" fill="url(#titleGrad)" font-family="Arial Black, Impact, Segoe UI, sans-serif" font-size="78" font-weight="900">BENDROOM</text>
    <text x="4" y="196" fill="#e2e8f0" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="700">Don't move the marble. Move the world.</text>

    <g transform="translate(0, 248)">
      <rect x="0" y="0" width="174" height="44" rx="12" fill="rgba(11,18,51,0.9)" stroke="rgba(48,221,244,0.52)" stroke-width="1.5" />
      <text x="87" y="27" text-anchor="middle" fill="#67e8f9" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="700">Elastic Wall Physics</text>

      <rect x="188" y="0" width="166" height="44" rx="12" fill="rgba(11,18,51,0.9)" stroke="rgba(236,98,222,0.52)" stroke-width="1.5" />
      <text x="271" y="27" text-anchor="middle" fill="#f9a8d4" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="700">50 Craft Levels</text>

      <rect x="368" y="0" width="176" height="44" rx="12" fill="rgba(11,18,51,0.9)" stroke="rgba(255,212,92,0.58)" stroke-width="1.5" />
      <text x="456" y="27" text-anchor="middle" fill="#ffd45c" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="700">Daily Seed Challenge</text>
    </g>

    <g transform="translate(0, 336)">
      <rect x="0" y="0" width="256" height="54" rx="27" fill="url(#ctaGrad)" />
      <text x="128" y="34" text-anchor="middle" fill="#091538" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="900" letter-spacing="1">PLAY INSTANTLY</text>
      <text x="278" y="33" fill="#94a3b8" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="600">tappyard.com/games/bendroom</text>
    </g>
  </g>

  <!-- Right Elastic Chamber Showcase -->
  <g transform="translate(720, 62)">
    <rect x="0" y="0" width="400" height="506" rx="34" fill="#080e2c" stroke="rgba(57,139,255,0.4)" stroke-width="2" />
    <!-- Stretched glowing chamber loop -->
    <path d="M84 62 L308 62 Q342 62 342 96 L342 152 Q396 254 342 356 L342 412 Q342 446 308 446 L84 446 Q50 446 50 412 L50 96 Q50 62 84 62 Z"
      fill="#0d1744" stroke="url(#wallGrad)" stroke-width="14" stroke-linejoin="round" />
    <path d="M84 62 L308 62 Q342 62 342 96 L342 152 Q396 254 342 356 L342 412 Q342 446 308 446 L84 446 Q50 446 50 412 L50 96 Q50 62 84 62 Z"
      fill="none" stroke="rgba(255,255,255,0.68)" stroke-width="3" stroke-linejoin="round" />

    <!-- Hazard amber block -->
    <rect x="172" y="136" width="60" height="60" rx="10" fill="#1F2548" stroke="#FFD45C" stroke-width="3" />
    <line x1="180" y1="186" x2="222" y2="144" stroke="#F59E0B" stroke-width="6" />
    <line x1="202" y1="188" x2="224" y2="166" stroke="#F59E0B" stroke-width="6" />

    <!-- Crystals -->
    <polygon points="106,144 122,162 106,180 90,162" fill="#EC62DE" stroke="#fff" stroke-width="2.5" />
    <polygon points="106,298 122,316 106,334 90,316" fill="#30DDF4" stroke="#fff" stroke-width="2.5" />

    <!-- Swirling cyan portal -->
    <circle cx="256" cy="376" r="32" fill="none" stroke="#30DDF4" stroke-width="5" />
    <circle cx="256" cy="376" r="19" fill="none" stroke="#398BFF" stroke-width="4" />
    <circle cx="256" cy="376" r="8" fill="#E0FFFF" />

    <!-- Energy wave ripples + Chevrons -->
    <path d="M312 192 A84 84 0 0 0 312 316" fill="none" stroke="#30DDF4" stroke-width="5" stroke-linecap="round" />
    <path d="M292 208 A64 64 0 0 0 292 300" fill="none" stroke="#9B68FF" stroke-width="3" stroke-linecap="round" />
    <path d="M332 246 L321 254 L332 262 M318 246 L307 254 L318 262" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />

    <!-- Touch drag rings -->
    <circle cx="368" cy="254" r="24" fill="rgba(48,221,244,0.28)" stroke="#fff" stroke-width="3" />
    <circle cx="368" cy="254" r="11" fill="#30DDF4" />

    <!-- Glowing Marble -->
    <circle cx="192" cy="272" r="21" fill="#30DDF4" stroke="#fff" stroke-width="3" />
    <ellipse cx="185" cy="264" rx="6" ry="3.5" fill="#fff" opacity="0.88" />
  </g>
</svg>`;

await sharp(Buffer.from(svg))
  .png({ compressionLevel: 9, palette: true })
  .toFile(OUT_PATH);

const stats = fs.statSync(OUT_PATH);
console.log(`Generated ${OUT_PATH} (${(stats.size / 1024).toFixed(1)} KB)`);
