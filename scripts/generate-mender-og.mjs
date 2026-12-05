import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const OUT_PATH = path.resolve(process.cwd(), 'public/og/project-mender-og.png');
fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="dawnSky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#4e79ab" />
      <stop offset="52%" stop-color="#b2c8dc" />
      <stop offset="100%" stop-color="#f6d6ba" />
    </linearGradient>
  </defs>

  <rect width="1200" height="630" fill="url(#dawnSky)" />

  <!-- Warm morning sun and mist cloud bed -->
  <circle cx="960" cy="145" r="95" fill="rgba(255,244,199,0.45)" />
  <circle cx="960" cy="145" r="36" fill="#fff8df" />
  <ellipse cx="640" cy="590" rx="700" ry="95" fill="rgba(217,212,225,0.72)" />

  <!-- Floating islands & stone archway right -->
  <polygon points="620,440 825,440 792,580 652,566" fill="#626b79" />
  <rect x="610" y="422" width="225" height="28" rx="9" fill="#93aa58" />

  <polygon points="940,400 1185,400 1150,575 970,560" fill="#626b79" />
  <rect x="930" y="382" width="265" height="28" rx="9" fill="#93aa58" />

  <!-- Stone Archway -->
  <path d="M1010 382 V290 A42 42 0 0 1 1094 290 V382 H1072 V294 A20 20 0 0 0 1032 294 V382 Z" fill="#c5b798" />

  <!-- Overhead anchor beam + glowing golden ring -->
  <rect x="920" y="138" width="32" height="248" rx="6" fill="#c5b798" />
  <rect x="810" y="136" width="142" height="22" rx="6" fill="#805c43" />
  <circle cx="835" cy="182" r="24" fill="none" stroke="#ffc447" stroke-width="9" />

  <!-- Elastic golden thread -->
  <path d="M835 204 Q810 268 776 314" fill="none" stroke="#ffe48f" stroke-width="7" stroke-linecap="round" />

  <!-- Milo in amber cloak & glowing cyan Pip -->
  <g transform="translate(772, 322) rotate(-14)">
    <ellipse cx="-2" cy="-28" rx="7" ry="22" fill="#ffdfaa" />
    <ellipse cx="10" cy="-26" rx="7" ry="22" fill="#ffdfaa" />
    <circle cx="2" cy="-4" r="20" fill="#cd682e" />
    <polygon points="-16,10 18,10 24,42 -22,42" fill="#be5035" />
  </g>
  <circle cx="826" cy="292" r="11" fill="#8ef3ff" />
  <ellipse cx="826" cy="292" rx="22" ry="8" fill="none" stroke="#ffe49c" stroke-width="3.5" />

  <!-- Left atmospheric card panel -->
  <rect x="64" y="96" width="540" height="430" rx="28" fill="#152e32" stroke="#efbb66" stroke-width="4" />
  <g transform="translate(106, 144)">
    <rect x="0" y="0" width="318" height="42" rx="21" fill="#234748" stroke="#efbb66" stroke-width="2.5" />
    <text x="159" y="27" text-anchor="middle" fill="#ffe4a4" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="800">TAPPYARD • 3D THREAD ADVENTURE</text>

    <text x="0" y="128" fill="#fff5d9" font-family="Georgia, serif" font-size="56" font-weight="700">PROJECT MENDER</text>
    <text x="2" y="176" fill="#ffe4a4" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="800">The Last Thread • Chapters 1 &amp; 2</text>
    <text x="2" y="222" fill="#d8e3db" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="600">Swing floating islands, mend bridges &amp; revive the grove.</text>

    <rect x="0" y="272" width="242" height="58" rx="14" fill="#ffe4a4" />
    <text x="121" y="309" text-anchor="middle" fill="#152e32" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="900">PLAY 3D FREE</text>
    <text x="262" y="308" fill="#ffe4a4" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="700">tappyard.com/games/project-mender</text>
  </g>
</svg>`;

await sharp(Buffer.from(svg))
  .png({ compressionLevel: 9, palette: true })
  .toFile(OUT_PATH);

const stat = fs.statSync(OUT_PATH);
console.log(`Generated ${OUT_PATH} (${Math.round(stat.size / 1024)} KB)`);
