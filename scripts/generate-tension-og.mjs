import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const OUT_PATH = path.resolve(process.cwd(), 'public/og/tension-og.png');
fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <rect width="1200" height="630" fill="#14182B" />
  <rect x="32" y="32" width="1136" height="566" rx="32" fill="#20263D" stroke="rgba(167,139,250,0.3)" stroke-width="3" />

  <g transform="translate(88, 125)">
    <rect x="0" y="0" width="290" height="42" rx="21" fill="rgba(167,139,250,0.22)" />
    <text x="145" y="27" text-anchor="middle" fill="#A78BFA" font-family="Segoe UI, Arial, sans-serif" font-size="16" font-weight="800">TAPPYARD • PHYSICS ARCADE</text>

    <text x="0" y="140" fill="#F8FAFC" font-family="Arial Black, Impact, sans-serif" font-size="88" font-weight="900">TENSION</text>
    <text x="2" y="192" fill="#5DE2D0" font-family="Segoe UI, Arial, sans-serif" font-size="32" font-weight="800">Catch. Stretch. Snap.</text>

    <text x="2" y="252" fill="#94A3B8" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600">60-second elastic physics precision rounds.</text>
    <text x="2" y="284" fill="#94A3B8" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="600">Predict arcs, bank off walls &amp; save missed shots.</text>

    <rect x="0" y="326" width="252" height="58" rx="18" fill="#FFD166" />
    <text x="126" y="362" text-anchor="middle" fill="#14182B" font-family="Arial Black, sans-serif" font-size="22" font-weight="900">PLAY INSTANTLY</text>
    <text x="276" y="362" fill="#94A3B8" font-family="Segoe UI, Arial, sans-serif" font-size="20" font-weight="700">tappyard.com/games/tension</text>
  </g>

  <g transform="translate(760, 80)">
    <rect x="0" y="0" width="320" height="470" rx="26" fill="#14182B" stroke="rgba(248,250,252,0.14)" stroke-width="3" />
    <circle cx="160" cy="108" r="46" fill="rgba(93,226,208,0.14)" />
    <circle cx="160" cy="108" r="36" fill="#14182B" stroke="#5DE2D0" stroke-width="6" />
    <circle cx="160" cy="108" r="22" fill="none" stroke="rgba(248,250,252,0.5)" stroke-width="3" />
    <circle cx="160" cy="108" r="13" fill="#FFD166" />

    <circle cx="160" cy="270" r="4" fill="rgba(248,250,252,0.75)" />
    <circle cx="160" cy="235" r="3.6" fill="rgba(248,250,252,0.6)" />
    <circle cx="160" cy="200" r="3.2" fill="rgba(248,250,252,0.45)" />
    <circle cx="160" cy="166" r="2.8" fill="rgba(248,250,252,0.3)" />

    <path d="M52 328 Q160 448 268 328" fill="none" stroke="rgba(167,139,250,0.28)" stroke-width="22" stroke-linecap="round" />
    <path d="M52 328 Q160 448 268 328" fill="none" stroke="#A78BFA" stroke-width="11" stroke-linecap="round" />
    <circle cx="52" cy="328" r="8" fill="#F8FAFC" />
    <circle cx="268" cy="328" r="8" fill="#F8FAFC" />
    <circle cx="160" cy="364" r="20" fill="#FFD166" />
    <circle cx="152" cy="356" r="5" fill="rgba(255,255,255,0.55)" />
  </g>
</svg>`;

await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(OUT_PATH);
console.log('Generated', OUT_PATH);
