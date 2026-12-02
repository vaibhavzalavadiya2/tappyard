import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const OUT_PATH = path.resolve(process.cwd(), 'public/og/jam-out-og.png');
fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <rect width="1200" height="630" fill="#dfe7ff" />
  <path d="M56 0 V630 M112 0 V630 M168 0 V630 M224 0 V630 M280 0 V630 M336 0 V630 M392 0 V630 M448 0 V630 M504 0 V630 M560 0 V630 M616 0 V630 M672 0 V630 M728 0 V630 M784 0 V630 M840 0 V630 M896 0 V630 M952 0 V630 M1008 0 V630 M1064 0 V630 M1120 0 V630 M1176 0 V630 M0 56 H1200 M0 112 H1200 M0 168 H1200 M0 224 H1200 M0 280 H1200 M0 336 H1200 M0 392 H1200 M0 448 H1200 M0 504 H1200 M0 560 H1200 M0 616 H1200" stroke="rgba(17,17,17,0.08)" stroke-width="2" />
  <rect x="28" y="28" width="1144" height="574" rx="28" fill="none" stroke="#111111" stroke-width="4" />

  <!-- Left Editorial Neo-Brutalist Hero Stack -->
  <g transform="translate(76, 108)">
    <rect x="4" y="4" width="330" height="44" rx="12" fill="#111111" />
    <rect x="0" y="0" width="330" height="44" rx="12" fill="#2ec4b6" stroke="#111111" stroke-width="4" />
    <text x="165" y="28" text-anchor="middle" fill="#111111" font-family="Arial Black, sans-serif" font-size="16" font-weight="900">TAPPYARD • SLIDE PUZZLE GAME</text>

    <rect x="8" y="76" width="460" height="122" rx="18" fill="#111111" />
    <rect x="0" y="68" width="460" height="122" rx="18" fill="#ffffff" stroke="#111111" stroke-width="5" />
    <text x="34" y="152" fill="#111111" font-family="Arial Black, Impact, sans-serif" font-size="82" font-weight="900">JAM OUT</text>

    <text x="4" y="238" fill="#111111" font-family="Segoe UI, Arial, sans-serif" font-size="26" font-weight="800">Clear the board. Tap, slide, jam out!</text>

    <g transform="translate(0, 276)">
      <rect x="4" y="4" width="174" height="48" rx="12" fill="#111111" />
      <rect x="0" y="0" width="174" height="48" rx="12" fill="#ffd23f" stroke="#111111" stroke-width="4" />
      <text x="87" y="30" text-anchor="middle" fill="#111111" font-family="Segoe UI, sans-serif" font-size="17" font-weight="800">9x12 Daily Seed</text>

      <rect x="196" y="4" width="170" height="48" rx="12" fill="#111111" />
      <rect x="192" y="0" width="170" height="48" rx="12" fill="#7b6cff" stroke="#111111" stroke-width="4" />
      <text x="277" y="30" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, sans-serif" font-size="17" font-weight="800">1.3s Combo x5</text>

      <rect x="388" y="4" width="164" height="48" rx="12" fill="#111111" />
      <rect x="384" y="0" width="164" height="48" rx="12" fill="#ff5a5f" stroke="#111111" stroke-width="4" />
      <text x="466" y="30" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, sans-serif" font-size="17" font-weight="800">3-Heart Endless</text>
    </g>

    <g transform="translate(0, 356)">
      <rect x="4" y="4" width="248" height="58" rx="16" fill="#111111" />
      <rect x="0" y="0" width="248" height="58" rx="16" fill="#ffd23f" stroke="#111111" stroke-width="4" />
      <text x="124" y="36" text-anchor="middle" fill="#111111" font-family="Arial Black, sans-serif" font-size="22" font-weight="900">PLAY INSTANTLY</text>
      <text x="272" y="35" fill="#111111" font-family="Segoe UI, sans-serif" font-size="19" font-weight="700">tappyard.com/games/jam-out</text>
    </g>
  </g>

  <!-- Right Sticker Board Illustration -->
  <g transform="translate(712, 74)">
    <rect x="10" y="10" width="404" height="476" rx="22" fill="#111111" />
    <rect x="0" y="0" width="404" height="476" rx="22" fill="#ffffff" stroke="#111111" stroke-width="5" />

    <!-- Sticker Pieces -->
    <g transform="translate(30, 34)">
      <!-- Yellow bar -> -->
      <rect x="6" y="6" width="206" height="62" rx="12" fill="#111111" />
      <rect x="0" y="0" width="206" height="62" rx="12" fill="#ffd23f" stroke="#111111" stroke-width="4" />
      <rect x="10" y="8" width="184" height="8" rx="4" fill="rgba(255,255,255,0.45)" />
      <path d="M168 20 L186 31 L168 42 M152 31 H184" stroke="#111111" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round" />

      <!-- Violet tall down -->
      <rect x="272" y="6" width="66" height="200" rx="12" fill="#111111" />
      <rect x="266" y="0" width="66" height="200" rx="12" fill="#7b6cff" stroke="#111111" stroke-width="4" />
      <rect x="274" y="10" width="8" height="178" rx="4" fill="rgba(255,255,255,0.42)" />
      <path d="M288 164 L299 182 L310 164 M299 148 V180" stroke="#111111" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round" />

      <!-- Teal tall up -->
      <rect x="6" y="90" width="66" height="196" rx="12" fill="#111111" />
      <rect x="0" y="84" width="66" height="196" rx="12" fill="#2ec4b6" stroke="#111111" stroke-width="4" />
      <rect x="8" y="94" width="8" height="174" rx="4" fill="rgba(255,255,255,0.42)" />
      <path d="M22 118 L33 100 L44 118 M33 102 V134" stroke="#111111" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round" />

      <!-- Coral wide <- -->
      <rect x="94" y="152" width="150" height="62" rx="12" fill="#111111" />
      <rect x="88" y="146" width="150" height="62" rx="12" fill="#ff5a5f" stroke="#111111" stroke-width="4" />
      <rect x="98" y="154" width="128" height="8" rx="4" fill="rgba(255,255,255,0.42)" />
      <path d="M126 166 L108 177 L126 188 M110 177 H142" stroke="#111111" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round" />

      <!-- Sky wide -> -->
      <rect x="94" y="256" width="244" height="64" rx="12" fill="#111111" />
      <rect x="88" y="250" width="244" height="64" rx="12" fill="#4dabf7" stroke="#111111" stroke-width="4" />
      <rect x="98" y="258" width="222" height="8" rx="4" fill="rgba(255,255,255,0.42)" />
      <path d="M294 271 L312 282 L294 293 M278 282 H310" stroke="#111111" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round" />

      <!-- Yellow bottom bar <- -->
      <rect x="6" y="346" width="206" height="62" rx="12" fill="#111111" />
      <rect x="0" y="340" width="206" height="62" rx="12" fill="#ffd23f" stroke="#111111" stroke-width="4" />
      <rect x="10" y="348" width="184" height="8" rx="4" fill="rgba(255,255,255,0.45)" />
      <path d="M38 360 L20 371 L38 382 M22 371 H54" stroke="#111111" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round" />
    </g>
  </g>
</svg>`;

await sharp(Buffer.from(svg))
  .png({ compressionLevel: 9, palette: true })
  .toFile(OUT_PATH);

const stats = fs.statSync(OUT_PATH);
console.log(`Generated ${OUT_PATH} (${(stats.size / 1024).toFixed(1)} KB)`);
