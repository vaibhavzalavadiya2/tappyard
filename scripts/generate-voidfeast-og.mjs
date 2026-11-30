import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const OUT_PATH = path.resolve(process.cwd(), 'public/og/void-feast-og.png');
fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="bgGlow" cx="68%" cy="48%" r="72%">
      <stop offset="0%" stop-color="#1e2d7d" />
      <stop offset="52%" stop-color="#0f1742" />
      <stop offset="100%" stop-color="#070b22" />
    </radialGradient>
    <radialGradient id="cyanAura" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.34" />
      <stop offset="100%" stop-color="#38bdf8" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="pinkAura" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ff6b9d" stop-opacity="0.28" />
      <stop offset="100%" stop-color="#ff6b9d" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="titleGrad" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#fff59e" />
      <stop offset="55%" stop-color="#ffd84a" />
      <stop offset="100%" stop-color="#f59e0b" />
    </linearGradient>
    <linearGradient id="ctaGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#ff6b9d" />
      <stop offset="100%" stop-color="#38bdf8" />
    </linearGradient>
  </defs>

  <rect width="1200" height="630" fill="url(#bgGlow)" />
  <circle cx="910" cy="315" r="320" fill="url(#cyanAura)" />
  <circle cx="290" cy="490" r="260" fill="url(#pinkAura)" />
  <rect x="24" y="24" width="1152" height="582" rx="28" fill="none" stroke="rgba(90,169,255,0.34)" stroke-width="2" />

  <!-- Left Title & Highlights -->
  <g transform="translate(76, 118)">
    <rect x="0" y="0" width="290" height="38" rx="19" fill="rgba(56,189,248,0.16)" stroke="rgba(90,169,255,0.5)" stroke-width="1.5" />
    <text x="145" y="24" text-anchor="middle" fill="#92c2ff" font-family="Segoe UI, Arial, sans-serif" font-size="15" font-weight="800" letter-spacing="2">TAPPYARD • FREE ARCADE</text>

    <text x="0" y="132" fill="url(#titleGrad)" font-family="Arial Black, Impact, Segoe UI, sans-serif" font-size="78" font-weight="900">VOID</text>
    <text x="0" y="210" fill="url(#titleGrad)" font-family="Arial Black, Impact, Segoe UI, sans-serif" font-size="78" font-weight="900">FEAST</text>

    <text x="2" y="260" fill="#cbd5e1" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="700">Hole.io City Eater &amp; Hunger Survival</text>

    <g transform="translate(0, 298)">
      <rect x="0" y="0" width="170" height="42" rx="12" fill="rgba(11,18,51,0.88)" stroke="rgba(255,107,157,0.5)" stroke-width="1.5" />
      <text x="85" y="26" text-anchor="middle" fill="#ff9ec0" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="700">x5 Color Chains</text>

      <rect x="184" y="0" width="174" height="42" rx="12" fill="rgba(11,18,51,0.88)" stroke="rgba(61,224,197,0.5)" stroke-width="1.5" />
      <text x="271" y="26" text-anchor="middle" fill="#7ff3df" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="700">3 City Districts</text>

      <rect x="372" y="0" width="170" height="42" rx="12" fill="rgba(11,18,51,0.88)" stroke="rgba(255,194,71,0.55)" stroke-width="1.5" />
      <text x="457" y="26" text-anchor="middle" fill="#ffd84a" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="700">Daily City 60s</text>
    </g>

    <g transform="translate(0, 368)">
      <rect x="0" y="0" width="256" height="52" rx="26" fill="url(#ctaGrad)" />
      <text x="128" y="33" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="900" letter-spacing="1">PLAY INSTANTLY</text>
      <text x="278" y="32" fill="#94a3b8" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="600">tappyard.com/games/void-feast</text>
    </g>
  </g>

  <!-- Right Portrait City Stage Preview -->
  <g transform="translate(720, 56)">
    <rect x="0" y="0" width="380" height="518" rx="28" fill="#7580ee" stroke="#5aa9ff" stroke-width="3.5" />
    <!-- Road cross + lane lines -->
    <rect x="165" y="0" width="44" height="518" fill="#4f59cc" />
    <rect x="0" y="232" width="380" height="44" fill="#4f59cc" />
    <line x1="187" y1="10" x2="187" y2="508" stroke="rgba(190,200,255,0.55)" stroke-width="3" stroke-dasharray="10 10" />
    <line x1="10" y1="254" x2="370" y2="254" stroke="rgba(190,200,255,0.55)" stroke-width="3" stroke-dasharray="10 10" />

    <!-- Top glossy HUD mini pills -->
    <rect x="18" y="16" width="110" height="32" rx="16" fill="#0b1233" stroke="#5aa9ff" stroke-width="2" />
    <text x="73" y="37" text-anchor="middle" fill="#ffd84a" font-family="Arial Black, sans-serif" font-size="14">SCORE 840</text>
    <rect x="252" y="16" width="110" height="32" rx="16" fill="#0b1233" stroke="#5aa9ff" stroke-width="2" />
    <text x="307" y="37" text-anchor="middle" fill="#7ff3df" font-family="Arial Black, sans-serif" font-size="14">CHAIN x3</text>

    <!-- Houses & Towers -->
    <g transform="translate(36, 78)">
      <rect x="0" y="8" width="96" height="84" rx="14" fill="#b83264" />
      <rect x="0" y="0" width="96" height="72" rx="14" fill="#ff6b9d" stroke="#ffc7dc" stroke-width="2.5" />
      <rect x="16" y="72" width="18" height="12" rx="3" fill="#ffe066" />
      <rect x="62" y="72" width="18" height="12" rx="3" fill="#ffe066" />
    </g>

    <g transform="translate(242, 74)">
      <rect x="0" y="12" width="106" height="106" rx="16" fill="#4d32bf" />
      <rect x="0" y="0" width="106" height="98" rx="16" fill="#8a6bff" stroke="#d7cbff" stroke-width="2.5" />
      <rect x="18" y="18" width="70" height="62" rx="10" fill="#b49eff" />
      <circle cx="53" cy="49" r="9" fill="#ff3b30" />
    </g>

    <!-- Sinkhole in center -->
    <circle cx="187" cy="285" r="78" fill="#0ea5e9" fill-opacity="0.32" />
    <circle cx="187" cy="285" r="64" fill="#050816" stroke="#38bdf8" stroke-width="4" />
    <path d="M 142 252 A 54 54 0 0 1 182 230" fill="none" stroke="rgba(255,255,255,0.75)" stroke-width="5" stroke-linecap="round" />
    <circle cx="187" cy="285" r="72" fill="none" stroke="#67e8f9" stroke-width="3" stroke-dasharray="10 8" />

    <!-- Gems & Crates -->
    <circle cx="187" cy="285" r="18" fill="#ff6b9d" stroke="#ffc7dc" stroke-width="2.5" />
    <circle cx="106" cy="296" r="15" fill="#3de0c5" stroke="#bffcf2" stroke-width="2.5" />
    <rect x="52" y="346" width="54" height="54" rx="10" fill="#ffc247" stroke="#ffedb8" stroke-width="2.5" />
    <rect x="262" y="352" width="74" height="72" rx="14" fill="#3de0c5" stroke="#bffcf2" stroke-width="2.5" />

    <!-- Spiked Bomb -->
    <g transform="translate(274, 214)">
      <circle cx="0" cy="0" r="22" fill="#1e293b" stroke="#ff6b6b" stroke-width="2.5" />
      <circle cx="0" cy="0" r="10" fill="#ff3b30" />
    </g>

    <!-- Bottom HUNGER Bar Preview -->
    <rect x="20" y="458" width="340" height="38" rx="19" fill="#0b1233" stroke="#5aa9ff" stroke-width="2.5" />
    <rect x="108" y="467" width="144" height="20" rx="10" fill="#2fbf4a" />
    <text x="64" y="482" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, Arial, sans-serif" font-size="13" font-weight="900">HUNGER</text>
    <text x="234" y="482" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, Arial, sans-serif" font-size="13" font-weight="900">60%</text>
  </g>
</svg>`;

async function main() {
  await sharp(Buffer.from(svg))
    .png({ compressionLevel: 9, palette: true, quality: 90 })
    .toFile(OUT_PATH);

  const sizeKb = (fs.statSync(OUT_PATH).size / 1024).toFixed(1);
  console.log(`Generated ${OUT_PATH} (${sizeKb} KB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
