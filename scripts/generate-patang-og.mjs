import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const OUT_PATH = path.resolve(process.cwd(), 'public/og/patang-og.png');
fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#3A9FE0" />
      <stop offset="55%" stop-color="#72C5F2" />
      <stop offset="100%" stop-color="#FFECC7" />
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#sky)" />

  <!-- Warm sun -->
  <circle cx="980" cy="126" r="108" fill="rgba(255,248,223,0.38)" />
  <circle cx="980" cy="126" r="46" fill="#FFF8DF" />

  <!-- Hazy skyline -->
  <path d="M0 530 H96 V456 H172 V505 H238 V425 H336 V520 H448 V460 H548 V525 H660 V440 H770 V510 H890 V420 H990 V495 H1110 V450 H1200 V630 H0 Z" fill="rgba(104,134,164,0.42)" />

  <!-- Rooftop -->
  <rect x="0" y="546" width="1200" height="84" fill="#D9825C" />
  <rect x="0" y="534" width="1200" height="16" fill="#FFF1D6" stroke="#3B2A20" stroke-width="4" />

  <!-- Card panel left -->
  <rect x="74" y="96" width="600" height="402" rx="28" fill="#3B2A20" />
  <rect x="66" y="88" width="600" height="402" rx="28" fill="#FFFAF0" stroke="#3B2A20" stroke-width="5" />

  <g transform="translate(114, 134)">
    <rect x="0" y="0" width="290" height="40" rx="20" fill="#F2A900" stroke="#3B2A20" stroke-width="3" />
    <text x="145" y="26" text-anchor="middle" fill="#3B2A20" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="800">TAPPYARD • INDIAN KITE DUEL</text>

    <text x="0" y="132" fill="#3B2A20" font-family="Georgia, Arial Black, serif" font-size="96" font-weight="900">PATANG</text>
    <text x="2" y="182" fill="#E4572E" font-family="Segoe UI, Arial, sans-serif" font-size="30" font-weight="800">Cross Strings. Pull KHEENCH. Kai Po Che!</text>

    <text x="2" y="232" fill="#3B2A20" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600">Sunlit Uttarayan rooftop kite duels in your browser.</text>

    <rect x="0" y="274" width="248" height="58" rx="18" fill="#E4572E" stroke="#3B2A20" stroke-width="4" />
    <text x="124" y="311" text-anchor="middle" fill="#FFFAF0" font-family="Arial Black, sans-serif" font-size="22" font-weight="900">FLY KITE FREE</text>
    <text x="268" y="311" fill="#3B2A20" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700">tappyard.com/games/patang</text>
  </g>

  <!-- Right side kite battle -->
  <path d="M680 546 Q780 410 855 246" fill="none" stroke="#E4572E" stroke-width="5" stroke-linecap="round" />
  <path d="M1080 546 Q990 420 1005 270" fill="none" stroke="#E4572E" stroke-width="5" stroke-linecap="round" />
  <circle cx="928" cy="364" r="24" fill="rgba(255,207,77,0.75)" />
  <circle cx="928" cy="364" r="10" fill="#FFFAF0" />

  <g transform="translate(855, 246) rotate(-14)">
    <polygon points="0,54 -14,76 14,76" fill="#E4572E" stroke="#3B2A20" stroke-width="4" />
    <polygon points="0,-54 46,-2 0,54 -46,-2" fill="#E4572E" stroke="#3B2A20" stroke-width="5" stroke-linejoin="round" />
    <polygon points="0,-54 46,-2 0,-2" fill="#FFF1D6" />
    <polygon points="-46,-2 0,-2 0,54" fill="#F8E3BA" />
    <path d="M-46,-2 Q0,-26 46,-2" fill="none" stroke="#3B2A20" stroke-width="3.5" />
    <polygon points="0,-54 46,-2 0,54 -46,-2" fill="none" stroke="#3B2A20" stroke-width="5" stroke-linejoin="round" />
  </g>

  <g transform="translate(1015, 266) rotate(12)">
    <polygon points="0,46 -12,64 12,64" fill="#7B3F8C" stroke="#3B2A20" stroke-width="4" />
    <polygon points="0,-46 38,-2 0,46 -38,-2" fill="#7B3F8C" stroke="#3B2A20" stroke-width="5" stroke-linejoin="round" />
    <polygon points="0,-46 38,-2 0,-2" fill="#FFF1D6" />
    <polygon points="-38,-2 0,-2 0,46" fill="#F8E3BA" />
    <path d="M-38,-2 Q0,-22 38,-2" fill="none" stroke="#3B2A20" stroke-width="3.5" />
    <polygon points="0,-46 38,-2 0,46 -38,-2" fill="none" stroke="#3B2A20" stroke-width="5" stroke-linejoin="round" />
  </g>
</svg>`;

await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(OUT_PATH);
const bytes = fs.statSync(OUT_PATH).size;
console.log('Generated', OUT_PATH, `${(bytes / 1024).toFixed(1)} KB`);
