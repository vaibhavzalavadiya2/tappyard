import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const OUT_PATH = path.resolve(process.cwd(), 'public/og/gyroglide-og.png');
fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="tunnel" cx="76%" cy="46%" r="65%">
      <stop offset="0%" stop-color="#1D2C6B" />
      <stop offset="55%" stop-color="#111A42" />
      <stop offset="100%" stop-color="#101A39" />
    </radialGradient>
    <pattern id="paperGrid" width="28" height="28" patternUnits="userSpaceOnUse">
      <rect width="28" height="28" fill="#EAF3FF" />
      <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#C8DDF7" stroke-width="1.5" />
    </pattern>
  </defs>

  <!-- Right side dark space tunnel -->
  <rect width="1200" height="630" fill="url(#tunnel)" />

  <!-- Tunnel speed lines -->
  <g stroke="rgba(255,255,255,0.45)" stroke-width="3" stroke-linecap="round">
    <line x1="920" y1="240" x2="640" y2="30" />
    <line x1="920" y1="240" x2="1180" y2="40" />
    <line x1="920" y1="240" x2="640" y2="570" />
    <line x1="920" y1="240" x2="1190" y2="540" />
  </g>

  <!-- Asteroids -->
  <polygon points="690,415 740,385 775,440 738,492 678,468" fill="#7D5BD1" stroke="#101525" stroke-width="5" stroke-linejoin="round" />
  <polygon points="1075,115 1135,96 1164,158 1110,198 1060,162" fill="#9270F2" stroke="#101525" stroke-width="5" stroke-linejoin="round" />

  <!-- Cyan segmented gates -->
  <path d="M845 268 A85 85 0 1 1 995 268" fill="none" stroke="#32C7F4" stroke-width="14" stroke-linecap="round" opacity="0.6" />
  <path d="M775 405 A162 162 0 1 1 1065 405" fill="none" stroke="#101525" stroke-width="36" stroke-linecap="round" />
  <path d="M775 405 A162 162 0 1 1 1065 405" fill="none" stroke="#32C7F4" stroke-width="24" stroke-linecap="round" />

  <!-- Center Hero Spacecraft + Orange Rotor -->
  <g transform="translate(920, 368) rotate(-14)">
    <path d="M-28 38 Q0 116 28 38 Z" fill="#32C7F4" />
    <path d="M-14 38 Q0 84 14 38 Z" fill="#FFFFFF" />
    <path d="M-32 -4 L-90 36 L-36 30 Z" fill="#FFFFFF" stroke="#101525" stroke-width="6" stroke-linejoin="round" />
    <path d="M32 -4 L90 36 L36 30 Z" fill="#FFFFFF" stroke="#101525" stroke-width="6" stroke-linejoin="round" />
    <path d="M-28 -26 Q0 -88 28 -26 Z" fill="#FFFFFF" stroke="#101525" stroke-width="6" stroke-linejoin="round" />
    <path d="M0 -72 Q18 -46 22 -28 L0 -32 Z" fill="#348BFF" />
    <circle cx="0" cy="0" r="46" fill="#FFFFFF" stroke="#101525" stroke-width="6.5" />
    <circle cx="0" cy="0" r="31" fill="#242A54" stroke="#101525" stroke-width="5" />
    <path d="M0 0 L-10 -27 A28 28 0 0 1 10 -27 Z" fill="#FF9F1C" stroke="#101525" stroke-width="3.5" />
    <path d="M0 0 L27 -10 A28 28 0 0 1 27 10 Z" fill="#FFD13F" stroke="#101525" stroke-width="3.5" />
    <path d="M0 0 L-10 27 A28 28 0 0 0 10 27 Z" fill="#FF9F1C" stroke="#101525" stroke-width="3.5" />
    <path d="M0 0 L-27 -10 A28 28 0 0 0 -27 10 Z" fill="#FFD13F" stroke="#101525" stroke-width="3.5" />
    <circle cx="0" cy="0" r="10" fill="#FFD43B" stroke="#101525" stroke-width="3.5" />
  </g>

  <!-- Left graph-paper comic card -->
  <rect x="64" y="92" width="560" height="446" rx="28" fill="#101525" />
  <rect x="54" y="82" width="560" height="446" rx="28" fill="url(#paperGrid)" stroke="#101525" stroke-width="6" />

  <g transform="translate(96, 128)">
    <rect x="0" y="0" width="330" height="42" rx="21" fill="#FFD13F" stroke="#101525" stroke-width="4" />
    <text x="165" y="27" text-anchor="middle" fill="#101525" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="900">TAPPYARD • REACTION WHEEL ARCADE</text>

    <text x="0" y="138" fill="#101525" font-family="Arial Black, sans-serif" font-size="76" font-weight="900">GYROGLIDE</text>
    <text x="2" y="186" fill="#7754D6" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="900">Spin the Core. Rotate the Ship.</text>
    <text x="2" y="232" fill="#101525" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="700">50 Campaign Levels • Daily Run • Endless Mode</text>

    <rect x="0" y="280" width="248" height="62" rx="18" fill="#FFD13F" stroke="#101525" stroke-width="5" />
    <text x="124" y="320" text-anchor="middle" fill="#101525" font-family="Arial Black, sans-serif" font-size="24" font-weight="900">PLAY FREE NOW</text>
    <text x="266" y="318" fill="#101525" font-family="Segoe UI, Arial, sans-serif" font-size="19" font-weight="800">tappyard.com/games/gyroglide</text>
  </g>
</svg>`;

await sharp(Buffer.from(svg))
  .png({ compressionLevel: 9, palette: true })
  .toFile(OUT_PATH);

const stat = fs.statSync(OUT_PATH);
console.log(`Generated ${OUT_PATH} (${Math.round(stat.size / 1024)} KB)`);
