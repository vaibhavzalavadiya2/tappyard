import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const OUT_PATH = path.resolve(process.cwd(), 'public/og/neon-ricochet-og.png');
fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="bgGlow" cx="68%" cy="48%" r="72%">
      <stop offset="0%" stop-color="#172554" />
      <stop offset="48%" stop-color="#0b1029" />
      <stop offset="100%" stop-color="#050816" />
    </radialGradient>
    <radialGradient id="cyanAura" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#22d3ee" stop-opacity="0.34" />
      <stop offset="100%" stop-color="#22d3ee" stop-opacity="0" />
    </radialGradient>
    <radialGradient id="pinkAura" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ec4899" stop-opacity="0.28" />
      <stop offset="100%" stop-color="#ec4899" stop-opacity="0" />
    </radialGradient>
    <linearGradient id="titleGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#67e8f9" />
      <stop offset="50%" stop-color="#ffffff" />
      <stop offset="100%" stop-color="#f472b6" />
    </linearGradient>
    <linearGradient id="ctaGrad" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#06b6d4" />
      <stop offset="100%" stop-color="#ec4899" />
    </linearGradient>
    <pattern id="gridPattern" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(56,189,248,0.08)" stroke-width="1" />
    </pattern>
  </defs>

  <!-- Base & atmospheric glow -->
  <rect width="1200" height="630" fill="url(#bgGlow)" />
  <rect width="1200" height="630" fill="url(#gridPattern)" />
  <circle cx="910" cy="310" r="340" fill="url(#cyanAura)" />
  <circle cx="320" cy="480" r="280" fill="url(#pinkAura)" />

  <!-- Outer neon border -->
  <rect x="24" y="24" width="1152" height="582" rx="28" fill="none" stroke="rgba(56,189,248,0.28)" stroke-width="2" />

  <!-- Left column typography -->
  <g transform="translate(76, 118)">
    <rect x="0" y="0" width="290" height="38" rx="19" fill="rgba(34,211,238,0.14)" stroke="rgba(34,211,238,0.45)" stroke-width="1.5" />
    <text x="145" y="24" text-anchor="middle" fill="#67e8f9" font-family="Segoe UI, Arial, sans-serif" font-size="15" font-weight="800" letter-spacing="2">TAPPYARD • FREE ARCADE</text>

    <text x="0" y="128" fill="url(#titleGrad)" font-family="Arial Black, Impact, Segoe UI, sans-serif" font-size="74" font-weight="900" letter-spacing="-1">NEON</text>
    <text x="0" y="204" fill="url(#titleGrad)" font-family="Arial Black, Impact, Segoe UI, sans-serif" font-size="74" font-weight="900" letter-spacing="-1">RICOCHET</text>

    <text x="2" y="256" fill="#cbd5e1" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="700" letter-spacing="0.4">Brick Breaker &amp; Ballz Arcade Shooter</text>

    <!-- Feature pills -->
    <g transform="translate(0, 294)">
      <rect x="0" y="0" width="166" height="42" rx="12" fill="rgba(15,23,42,0.85)" stroke="rgba(56,189,248,0.45)" stroke-width="1.5" />
      <text x="83" y="26" text-anchor="middle" fill="#67e8f9" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="700">1x–3x Turbo</text>

      <rect x="180" y="0" width="176" height="42" rx="12" fill="rgba(15,23,42,0.85)" stroke="rgba(236,72,153,0.45)" stroke-width="1.5" />
      <text x="268" y="26" text-anchor="middle" fill="#f472b6" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="700">Bombs &amp; Lasers</text>

      <rect x="370" y="0" width="172" height="42" rx="12" fill="rgba(15,23,42,0.85)" stroke="rgba(250,204,21,0.45)" stroke-width="1.5" />
      <text x="456" y="26" text-anchor="middle" fill="#fde047" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="700">Daily Seed</text>
    </g>

    <!-- Play pill -->
    <g transform="translate(0, 366)">
      <rect x="0" y="0" width="256" height="52" rx="26" fill="url(#ctaGrad)" />
      <text x="128" y="33" text-anchor="middle" fill="#ffffff" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="900" letter-spacing="1">PLAY INSTANTLY</text>
      <text x="278" y="32" fill="#94a3b8" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="600">tappyard.com/games/neon-ricochet</text>
    </g>
  </g>

  <!-- Right side: Live Neon Ricochet arena showcase -->
  <g transform="translate(705, 58)">
    <!-- Board frame -->
    <rect x="0" y="0" width="420" height="514" rx="24" fill="#070b1e" stroke="#22d3ee" stroke-width="3" />
    <rect x="10" y="10" width="400" height="494" rx="18" fill="none" stroke="rgba(255,255,255,0.08)" stroke-width="1.5" />

    <!-- Top HUD mini pill inside preview -->
    <rect x="24" y="22" width="116" height="28" rx="14" fill="rgba(34,211,238,0.14)" stroke="rgba(34,211,238,0.4)" stroke-width="1" />
    <text x="82" y="41" text-anchor="middle" fill="#67e8f9" font-family="Segoe UI, Arial, sans-serif" font-size="13" font-weight="800">WAVE 24</text>

    <rect x="292" y="22" width="104" height="28" rx="14" fill="rgba(244,63,94,0.18)" stroke="rgba(244,63,94,0.45)" stroke-width="1" />
    <text x="344" y="41" text-anchor="middle" fill="#fda4af" font-family="Segoe UI, Arial, sans-serif" font-size="13" font-weight="800">24 ORBS</text>

    <!-- Row 1 bricks -->
    <g transform="translate(24, 72)">
      <rect x="0" y="0" width="50" height="50" rx="10" fill="#0891b2" stroke="#67e8f9" stroke-width="2" />
      <text x="25" y="32" text-anchor="middle" fill="#ffffff" font-family="Arial Black, sans-serif" font-size="19" font-weight="900">24</text>

      <rect x="54" y="0" width="50" height="50" rx="10" fill="#be185d" stroke="#f9a8d4" stroke-width="2" />
      <text x="79" y="32" text-anchor="middle" fill="#ffffff" font-family="Arial Black, sans-serif" font-size="19" font-weight="900">36</text>

      <!-- Triangle bumper -->
      <polygon points="108,0 158,0 108,50" fill="#7e22ce" stroke="#d8b4fe" stroke-width="2" stroke-linejoin="round" />
      <text x="124" y="25" text-anchor="middle" fill="#ffffff" font-family="Arial Black, sans-serif" font-size="15" font-weight="900">18</text>

      <rect x="216" y="0" width="50" height="50" rx="10" fill="#0284c7" stroke="#7dd3fc" stroke-width="2" />
      <text x="241" y="32" text-anchor="middle" fill="#ffffff" font-family="Arial Black, sans-serif" font-size="19" font-weight="900">19</text>

      <!-- Bomb block -->
      <rect x="270" y="0" width="50" height="50" rx="10" fill="#d97706" stroke="#fde047" stroke-width="2.5" />
      <text x="295" y="32" text-anchor="middle" fill="#ffffff" font-family="Arial Black, sans-serif" font-size="18" font-weight="900">12</text>

      <rect x="324" y="0" width="50" height="50" rx="10" fill="#9333ea" stroke="#e9d5ff" stroke-width="2" />
      <text x="349" y="32" text-anchor="middle" fill="#ffffff" font-family="Arial Black, sans-serif" font-size="19" font-weight="900">42</text>
    </g>

    <!-- Row 2 bricks -->
    <g transform="translate(24, 128)">
      <rect x="54" y="0" width="50" height="50" rx="10" fill="#e11d48" stroke="#fda4af" stroke-width="2" />
      <text x="79" y="32" text-anchor="middle" fill="#ffffff" font-family="Arial Black, sans-serif" font-size="19" font-weight="900">31</text>

      <!-- +Ball pickup -->
      <circle cx="133" cy="25" r="15" fill="rgba(16,185,129,0.22)" stroke="#34d399" stroke-width="2.5" />
      <text x="133" y="31" text-anchor="middle" fill="#a7f3d0" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="900">+1</text>

      <rect x="162" y="0" width="50" height="50" rx="10" fill="#0e7490" stroke="#22d3ee" stroke-width="2" />
      <text x="187" y="32" text-anchor="middle" fill="#ffffff" font-family="Arial Black, sans-serif" font-size="19" font-weight="900">15</text>

      <!-- Laser pickup -->
      <circle cx="241" cy="25" r="15" fill="rgba(56,189,248,0.22)" stroke="#38bdf8" stroke-width="2.5" />
      <line x1="227" y1="25" x2="255" y2="25" stroke="#67e8f9" stroke-width="3" stroke-linecap="round" />

      <polygon points="324,50 374,50 374,0" fill="#2563eb" stroke="#93c5fd" stroke-width="2" stroke-linejoin="round" />
      <text x="358" y="39" text-anchor="middle" fill="#ffffff" font-family="Arial Black, sans-serif" font-size="15" font-weight="900">14</text>
    </g>

    <!-- Active horizontal laser beam flash -->
    <line x1="16" y1="153" x2="404" y2="153" stroke="#67e8f9" stroke-width="6" opacity="0.45" />
    <line x1="16" y1="153" x2="404" y2="153" stroke="#ffffff" stroke-width="2" opacity="0.9" />

    <!-- Row 3 sparse danger blocks -->
    <g transform="translate(24, 184)">
      <rect x="108" y="0" width="50" height="50" rx="10" fill="#c026d3" stroke="#f0abfc" stroke-width="2" />
      <text x="133" y="32" text-anchor="middle" fill="#ffffff" font-family="Arial Black, sans-serif" font-size="19" font-weight="900">8</text>

      <rect x="270" y="0" width="50" height="50" rx="10" fill="#0d9488" stroke="#5eead4" stroke-width="2" />
      <text x="295" y="32" text-anchor="middle" fill="#ffffff" font-family="Arial Black, sans-serif" font-size="19" font-weight="900">5</text>
    </g>

    <!-- Dotted ricochet aim line -->
    <polyline points="210,468 26,304 148,236" fill="none" stroke="#67e8f9" stroke-width="3.5" stroke-dasharray="9 9" stroke-linecap="round" opacity="0.9" />
    <circle cx="26" cy="304" r="6" fill="#22d3ee" />

    <!-- Bouncing neon orb stream + trail -->
    <line x1="148" y1="236" x2="292" y2="132" stroke="#f472b6" stroke-width="4" opacity="0.35" stroke-linecap="round" />
    <circle cx="176" cy="216" r="8" fill="#a5f3fc" />
    <circle cx="212" cy="190" r="8.5" fill="#e0f2fe" />
    <circle cx="250" cy="162" r="9" fill="#ffffff" />
    <circle cx="250" cy="162" r="14" fill="rgba(34,211,238,0.3)" />

    <!-- Shatter spark dots -->
    <circle cx="288" cy="126" r="4" fill="#fde047" />
    <circle cx="302" cy="112" r="3" fill="#67e8f9" />
    <circle cx="314" cy="136" r="3.5" fill="#f472b6" />

    <!-- Bottom launch floor & cannon -->
    <line x1="18" y1="472" x2="402" y2="472" stroke="rgba(244,63,94,0.45)" stroke-width="2" stroke-dasharray="6 6" />
    <circle cx="210" cy="468" r="15" fill="rgba(34,211,238,0.24)" stroke="#67e8f9" stroke-width="2.5" />
    <circle cx="210" cy="468" r="7.5" fill="#ffffff" />
    <text x="210" y="497" text-anchor="middle" fill="#94a3b8" font-family="Segoe UI, Arial, sans-serif" font-size="13" font-weight="800">AIM • BANK • SHATTER</text>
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
