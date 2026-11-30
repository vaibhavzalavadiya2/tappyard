// Offscreen Canvas Sprite Pre-Renderer for Void Feast
// Pre-renders extruded gems, crates, houses, towers (x4 colors), bombs & Golden Feast once.

import {
  VOID_FEAST_CONFIG,
  type ColorIndex,
  type ItemColorToken,
  type ItemKind,
} from './config';

export interface VoidFeastSpriteCache {
  items: Record<ItemKind, Record<ColorIndex, HTMLCanvasElement>>;
  bombNormal: HTMLCanvasElement;
  bombAlert: HTMLCanvasElement;
  goldenFeast: HTMLCanvasElement;
  cityGround: HTMLCanvasElement;
  customBgImage: HTMLImageElement | null;
  customBgLoaded: boolean;
}

const SPRITE_SIZE = 128;
const CENTER = SPRITE_SIZE / 2;

function createOffscreen(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawGemSprite(token: ItemColorToken): HTMLCanvasElement {
  const c = createOffscreen(SPRITE_SIZE, SPRITE_SIZE);
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = 44;

  // Soft ground drop shadow
  ctx.fillStyle = 'rgba(10, 14, 48, 0.35)';
  ctx.beginPath();
  ctx.ellipse(CENTER, CENTER + r * 0.25, r * 0.98, r * 0.92, 0, 0, Math.PI * 2);
  ctx.fill();

  // Extruded dark base
  ctx.fillStyle = token.dark;
  ctx.beginPath();
  ctx.arc(CENTER, CENTER + 7, r, 0, Math.PI * 2);
  ctx.fill();

  // Glossy sphere gradient
  const grad = ctx.createRadialGradient(
    CENTER - r * 0.32,
    CENTER - r * 0.34,
    r * 0.1,
    CENTER,
    CENTER,
    r
  );
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.24, token.light);
  grad.addColorStop(0.68, token.base);
  grad.addColorStop(1, token.dark);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(CENTER, CENTER, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 3.5;
  ctx.strokeStyle = token.rim;
  ctx.stroke();

  // Faceted diamond shine inside orb
  ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.beginPath();
  ctx.moveTo(CENTER, CENTER - r * 0.45);
  ctx.lineTo(CENTER + r * 0.35, CENTER);
  ctx.lineTo(CENTER, CENTER + r * 0.42);
  ctx.lineTo(CENTER - r * 0.35, CENTER);
  ctx.closePath();
  ctx.fill();

  // Specular pill highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.beginPath();
  ctx.ellipse(CENTER - r * 0.34, CENTER - r * 0.36, 12, 6, -0.55, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

function drawCrateSprite(token: ItemColorToken): HTMLCanvasElement {
  const c = createOffscreen(SPRITE_SIZE, SPRITE_SIZE);
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const s = 84;
  const x = CENTER - s / 2;
  const y = CENTER - s / 2;

  // Shadow
  ctx.fillStyle = 'rgba(10, 14, 48, 0.36)';
  drawRoundedRect(ctx, x - 1, y + 12, s + 2, s, 16);
  ctx.fill();

  // Dark extruded side wall
  ctx.fillStyle = token.dark;
  drawRoundedRect(ctx, x, y + 8, s, s, 16);
  ctx.fill();

  // Main beveled face
  const grad = ctx.createLinearGradient(x, y, x, y + s);
  grad.addColorStop(0, token.light);
  grad.addColorStop(0.55, token.base);
  grad.addColorStop(1, token.dark);

  ctx.fillStyle = grad;
  drawRoundedRect(ctx, x, y, s, s, 16);
  ctx.fill();

  ctx.lineWidth = 3;
  ctx.strokeStyle = token.rim;
  ctx.stroke();

  // Inset square crate lid
  const pad = 16;
  ctx.fillStyle = 'rgba(10, 14, 48, 0.18)';
  drawRoundedRect(ctx, x + pad, y + pad, s - pad * 2, s - pad * 2, 8);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 2.5;
  drawRoundedRect(ctx, x + pad + 2, y + pad + 2, s - pad * 2 - 4, s - pad * 2 - 4, 6);
  ctx.stroke();

  // Diagonal wood brace highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + pad + 8, y + s - pad - 8);
  ctx.lineTo(x + s - pad - 8, y + pad + 8);
  ctx.stroke();

  // Top gloss strip
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  drawRoundedRect(ctx, x + 7, y + 5, s - 14, 14, 7);
  ctx.fill();

  return c;
}

function drawHouseSprite(token: ItemColorToken): HTMLCanvasElement {
  const c = createOffscreen(SPRITE_SIZE, SPRITE_SIZE);
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const w = 92;
  const h = 86;
  const x = CENTER - w / 2;
  const y = CENTER - h / 2 - 2;

  // Ground shadow
  ctx.fillStyle = 'rgba(10, 14, 48, 0.38)';
  drawRoundedRect(ctx, x - 2, y + 14, w + 4, h + 2, 16);
  ctx.fill();

  // Extruded wall base
  ctx.fillStyle = token.dark;
  drawRoundedRect(ctx, x, y + 10, w, h, 15);
  ctx.fill();

  // Front facade stripe with warm lit windows
  ctx.fillStyle = '#e7ecff';
  drawRoundedRect(ctx, x + 3, y + h * 0.56, w - 6, h * 0.44, 12);
  ctx.fill();

  // Warm glowing window marks
  ctx.fillStyle = '#ffe066';
  drawRoundedRect(ctx, x + 16, y + h - 18, 16, 12, 3);
  ctx.fill();
  drawRoundedRect(ctx, x + w - 32, y + h - 18, 16, 12, 3);
  ctx.fill();

  // Pitched roof panel
  const roofGrad = ctx.createLinearGradient(x, y, x, y + h * 0.72);
  roofGrad.addColorStop(0, token.light);
  roofGrad.addColorStop(0.55, token.base);
  roofGrad.addColorStop(1, token.dark);
  ctx.fillStyle = roofGrad;
  drawRoundedRect(ctx, x, y, w, h * 0.68, 14);
  ctx.fill();

  ctx.lineWidth = 3;
  ctx.strokeStyle = token.rim;
  ctx.stroke();

  // Central roof ridge line
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 14, y + h * 0.34);
  ctx.lineTo(x + w - 14, y + h * 0.34);
  ctx.stroke();

  // Small chimney cube
  ctx.fillStyle = token.dark;
  drawRoundedRect(ctx, x + w - 26, y + 8, 14, 14, 3);
  ctx.fill();
  ctx.fillStyle = token.rim;
  drawRoundedRect(ctx, x + w - 25, y + 6, 12, 8, 2);
  ctx.fill();

  return c;
}

function drawTowerSprite(token: ItemColorToken): HTMLCanvasElement {
  const c = createOffscreen(SPRITE_SIZE, SPRITE_SIZE);
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const s = 96;
  const x = CENTER - s / 2;
  const y = CENTER - s / 2 - 4;

  // Deep tower shadow
  ctx.fillStyle = 'rgba(8, 11, 42, 0.44)';
  drawRoundedRect(ctx, x + 2, y + 18, s, s, 18);
  ctx.fill();

  // Tall 3D shaft base
  ctx.fillStyle = token.dark;
  drawRoundedRect(ctx, x, y + 13, s, s, 17);
  ctx.fill();

  // Lit window bands along lower edge
  ctx.fillStyle = '#ffe373';
  for (let wx = x + 15; wx <= x + s - 26; wx += 22) {
    drawRoundedRect(ctx, wx, y + s - 4, 12, 11, 2.5);
    ctx.fill();
  }

  // Stepped roof Tier 1
  const grad1 = ctx.createLinearGradient(x, y, x, y + s);
  grad1.addColorStop(0, token.light);
  grad1.addColorStop(0.55, token.base);
  grad1.addColorStop(1, token.dark);
  ctx.fillStyle = grad1;
  drawRoundedRect(ctx, x, y, s, s - 6, 16);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = token.rim;
  ctx.stroke();

  // Stepped roof Tier 2 (inner deck)
  const tier2Pad = 14;
  ctx.fillStyle = 'rgba(11, 18, 51, 0.3)';
  drawRoundedRect(ctx, x + tier2Pad, y + tier2Pad, s - tier2Pad * 2, s - tier2Pad * 2 - 6, 10);
  ctx.fill();

  ctx.fillStyle = token.light;
  drawRoundedRect(
    ctx,
    x + tier2Pad + 2,
    y + tier2Pad,
    s - tier2Pad * 2 - 4,
    s - tier2Pad * 2 - 12,
    9
  );
  ctx.fill();

  // Rooftop AC/crown pad + red aviation beacon
  const capS = 32;
  ctx.fillStyle = token.dark;
  drawRoundedRect(ctx, CENTER - capS / 2, CENTER - capS / 2 - 4, capS, capS, 7);
  ctx.fill();

  ctx.fillStyle = '#ff3b30';
  ctx.beginPath();
  ctx.arc(CENTER, CENTER - 4, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd4d1';
  ctx.beginPath();
  ctx.arc(CENTER - 2.5, CENTER - 6.5, 3, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

function drawBombSprite(alertMode: boolean): HTMLCanvasElement {
  const c = createOffscreen(SPRITE_SIZE, SPRITE_SIZE);
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = 34;

  // Drop shadow
  ctx.fillStyle = 'rgba(8, 10, 30, 0.48)';
  ctx.beginPath();
  ctx.arc(CENTER, CENTER + 8, r + 4, 0, Math.PI * 2);
  ctx.fill();

  // 8 metallic black spikes
  ctx.fillStyle = '#181c2e';
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const tipX = CENTER + Math.cos(angle) * (r + 14);
    const tipY = CENTER + Math.sin(angle) * (r + 14);
    const leftX = CENTER + Math.cos(angle - 0.25) * (r - 4);
    const leftY = CENTER + Math.sin(angle - 0.25) * (r - 4);
    const rightX = CENTER + Math.cos(angle + 0.25) * (r - 4);
    const rightY = CENTER + Math.sin(angle + 0.25) * (r - 4);

    ctx.beginPath();
    ctx.moveTo(leftX, leftY);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(rightX, rightY);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Dark metallic iron sphere
  const metalGrad = ctx.createRadialGradient(
    CENTER - 12,
    CENTER - 14,
    4,
    CENTER,
    CENTER,
    r
  );
  metalGrad.addColorStop(0, '#475569');
  metalGrad.addColorStop(0.45, '#1e293b');
  metalGrad.addColorStop(1, '#090d16');
  ctx.fillStyle = metalGrad;
  ctx.beginPath();
  ctx.arc(CENTER, CENTER, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 3;
  ctx.strokeStyle = alertMode ? '#ff6b6b' : '#334155';
  ctx.stroke();

  // Pulsing red danger core
  const coreGrad = ctx.createRadialGradient(CENTER, CENTER, 2, CENTER, CENTER, 18);
  coreGrad.addColorStop(0, '#fff5f5');
  coreGrad.addColorStop(0.35, alertMode ? '#ff6b6b' : '#ff3b30');
  coreGrad.addColorStop(1, '#991b1b');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(CENTER, CENTER, alertMode ? 17 : 14, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

function drawGoldenFeastSprite(): HTMLCanvasElement {
  const c = createOffscreen(SPRITE_SIZE, SPRITE_SIZE);
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = 40;

  // Golden radial aura baked into sprite
  const aura = ctx.createRadialGradient(CENTER, CENTER, r * 0.4, CENTER, CENTER, r * 1.45);
  aura.addColorStop(0, 'rgba(255, 232, 110, 0.75)');
  aura.addColorStop(0.6, 'rgba(255, 194, 71, 0.35)');
  aura.addColorStop(1, 'rgba(255, 194, 71, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(CENTER, CENTER, r * 1.45, 0, Math.PI * 2);
  ctx.fill();

  // 8-point crown star emblem
  ctx.fillStyle = '#b45309';
  ctx.beginPath();
  ctx.arc(CENTER, CENTER + 5, r * 0.88, 0, Math.PI * 2);
  ctx.fill();

  const grad = ctx.createRadialGradient(CENTER - 10, CENTER - 12, 4, CENTER, CENTER, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.3, '#fff3a1');
  grad.addColorStop(0.7, '#ffd23f');
  grad.addColorStop(1, '#d97706');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(CENTER, CENTER, r * 0.88, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#fff9d1';
  ctx.stroke();

  // Crisp inner 4-point star
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? 22 : 9;
    const angle = (i * Math.PI) / 4 - Math.PI / 2;
    const px = CENTER + Math.cos(angle) * rad;
    const py = CENTER + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  return c;
}

function drawStaticCityGround(): HTMLCanvasElement {
  const { width, height } = VOID_FEAST_CONFIG.WORLD;
  const c = createOffscreen(width * 2, height * 2);
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  ctx.scale(2, 2);

  // Base pavement
  ctx.fillStyle = VOID_FEAST_CONFIG.COLORS.pavement;
  ctx.fillRect(0, 0, width, height);

  // 3 District horizontal bands
  for (const dist of VOID_FEAST_CONFIG.DISTRICTS) {
    ctx.fillStyle = dist.pavementTint;
    ctx.fillRect(0, dist.yStart, width, dist.yEnd - dist.yStart);
  }

  // City blocks under grid roads
  const vRoads = [108, 252];
  const hRoads = [174, 346];
  const roadW = 30;

  const colBounds = [
    [8, vRoads[0] - roadW / 2 - 6],
    [vRoads[0] + roadW / 2 + 6, vRoads[1] - roadW / 2 - 6],
    [vRoads[1] + roadW / 2 + 6, width - 8],
  ];
  const rowBounds = [
    [8, hRoads[0] - roadW / 2 - 6],
    [hRoads[0] + roadW / 2 + 6, hRoads[1] - roadW / 2 - 6],
    [hRoads[1] + roadW / 2 + 6, height - 8],
  ];

  for (let r = 0; r < rowBounds.length; r++) {
    const [ry1, ry2] = rowBounds[r];
    const dist = VOID_FEAST_CONFIG.DISTRICTS[r];
    for (let col = 0; col < colBounds.length; col++) {
      const [cx1, cx2] = colBounds[col];
      // Subtle lower bevel on city block pad
      ctx.fillStyle = VOID_FEAST_CONFIG.COLORS.blockShadow;
      drawRoundedRect(ctx, cx1, ry1 + 3, cx2 - cx1, ry2 - ry1, 14);
      ctx.fill();

      ctx.fillStyle = dist?.blockTint || VOID_FEAST_CONFIG.COLORS.block;
      drawRoundedRect(ctx, cx1, ry1, cx2 - cx1, ry2 - ry1, 14);
      ctx.fill();
    }
  }

  // Roads (#4f59cc) with curb borders
  ctx.fillStyle = VOID_FEAST_CONFIG.COLORS.road;
  for (const vx of vRoads) {
    ctx.fillRect(vx - roadW / 2, 0, roadW, height);
  }
  for (const hy of hRoads) {
    ctx.fillRect(0, hy - roadW / 2, width, roadW);
  }

  // Road curb borders
  ctx.strokeStyle = VOID_FEAST_CONFIG.COLORS.roadEdge;
  ctx.lineWidth = 2;
  for (const vx of vRoads) {
    ctx.beginPath();
    ctx.moveTo(vx - roadW / 2, 0);
    ctx.lineTo(vx - roadW / 2, height);
    ctx.moveTo(vx + roadW / 2, 0);
    ctx.lineTo(vx + roadW / 2, height);
    ctx.stroke();
  }
  for (const hy of hRoads) {
    ctx.beginPath();
    ctx.moveTo(0, hy - roadW / 2);
    ctx.lineTo(width, hy - roadW / 2);
    ctx.moveTo(0, hy + roadW / 2);
    ctx.lineTo(width, hy + roadW / 2);
    ctx.stroke();
  }

  // Dashed lane lines
  ctx.save();
  ctx.strokeStyle = VOID_FEAST_CONFIG.COLORS.laneDash;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 8]);
  for (const vx of vRoads) {
    ctx.beginPath();
    ctx.moveTo(vx, 0);
    ctx.lineTo(vx, height);
    ctx.stroke();
  }
  for (const hy of hRoads) {
    ctx.beginPath();
    ctx.moveTo(0, hy);
    ctx.lineTo(width, hy);
    ctx.stroke();
  }
  ctx.restore();

  // Subtle decorative tiny trees in corners of blocks (pure ground flair, never blocks gameplay)
  const treeSpots = [
    [22, 22],
    [338, 22],
    [22, 502],
    [338, 502],
    [136, 200],
    [224, 318],
  ];
  for (const [tx, ty] of treeSpots) {
    ctx.fillStyle = 'rgba(10, 18, 48, 0.22)';
    ctx.beginPath();
    ctx.arc(tx, ty + 2.5, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(tx, ty, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#86efac';
    ctx.beginPath();
    ctx.arc(tx - 2, ty - 2, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

export function createVoidFeastSpriteCache(loadCustomBg = false): VoidFeastSpriteCache {
  const kinds: ItemKind[] = ['gem', 'crate', 'house', 'tower'];
  const items = {} as Record<ItemKind, Record<ColorIndex, HTMLCanvasElement>>;

  for (const kind of kinds) {
    items[kind] = {} as Record<ColorIndex, HTMLCanvasElement>;
    for (const token of VOID_FEAST_CONFIG.COLORS.itemColors) {
      if (kind === 'gem') items[kind][token.index] = drawGemSprite(token);
      else if (kind === 'crate') items[kind][token.index] = drawCrateSprite(token);
      else if (kind === 'house') items[kind][token.index] = drawHouseSprite(token);
      else items[kind][token.index] = drawTowerSprite(token);
    }
  }

  const cache: VoidFeastSpriteCache = {
    items,
    bombNormal: drawBombSprite(false),
    bombAlert: drawBombSprite(true),
    goldenFeast: drawGoldenFeastSprite(),
    cityGround: drawStaticCityGround(),
    customBgImage: null,
    customBgLoaded: false,
  };

  if (loadCustomBg && typeof Image !== 'undefined') {
    const img = new Image();
    img.onload = () => {
      cache.customBgLoaded = true;
    };
    img.onerror = () => {
      cache.customBgLoaded = false;
    };
    img.src = VOID_FEAST_CONFIG.RENDER.optionalBgUrl;
    cache.customBgImage = img;
  }

  return cache;
}
