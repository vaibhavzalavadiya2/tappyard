// Patang Paper-and-Ink Daylight Canvas 2D Renderer
// Exact back-to-front draw order with parallax depth, seeded hand-inked jitter,
// cached paper grain texture, optional [HUMAN] asset overrides, and reduced-motion support.

import { drawCity, drawPennant } from './sky';
import { patangAssets } from './assets';
import { KITE_PATTERNS, MANJHA_KITS, PATANG_CONFIG } from './config';
import {
  clamp,
  getEffectiveSpeed,
  getEffectiveZone,
  inPerfectZone,
  inZone,
  markerAt,
  windAt,
} from './logic';
import { handOffset, leanAngle, lineCurve, nearestLine, type LineCurve } from './flight';
import type { KiteEntity, KitePatternId, PatangSimulationState } from './types';

let dayBgCanvas: HTMLCanvasElement | null = null;
let duskBgCanvas: HTMLCanvasElement | null = null;
function aspectCorrection(ctx: CanvasRenderingContext2D) {
  return clamp(ctx.canvas.width * PATANG_CONFIG.LOGICAL_HEIGHT /
    (ctx.canvas.height * PATANG_CONFIG.LOGICAL_WIDTH), 0.5, 1.12);
}

function getBgCanvas(sky: 'day' | 'dusk' = 'day'): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (sky === 'day' && dayBgCanvas) return dayBgCanvas;
  if (sky === 'dusk' && duskBgCanvas) return duskBgCanvas;

  const { LOGICAL_WIDTH: W, LOGICAL_HEIGHT: H } = PATANG_CONFIG;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const bctx = c.getContext('2d');
  if (bctx) {
    const skyGrad = bctx.createLinearGradient(0, 0, 0, H);
    if (sky === 'dusk') {
      skyGrad.addColorStop(0, '#372a5c');
      skyGrad.addColorStop(0.35, '#9d4a6f');
      skyGrad.addColorStop(0.72, '#f28735');
      skyGrad.addColorStop(1, '#ffe29c');
    } else {
      skyGrad.addColorStop(0, '#186ec1');
      skyGrad.addColorStop(0.45, '#6ec6f5');
      skyGrad.addColorStop(0.82, '#ffecc7');
      skyGrad.addColorStop(1, '#ffd9a8');
    }
    bctx.fillStyle = skyGrad;
    bctx.fillRect(0, 0, W, H);

    const sunX = sky === 'dusk' ? 255 : 78;
    const sunY = sky === 'dusk' ? 196 : 74;
    const sunGlow = bctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 108);
    if (sky === 'dusk') {
      sunGlow.addColorStop(0, 'rgba(255,244,196,0.96)');
      sunGlow.addColorStop(0.42, 'rgba(255,180,72,0.52)');
      sunGlow.addColorStop(1, 'rgba(255,180,72,0)');
    } else {
      sunGlow.addColorStop(0, 'rgba(255,250,224,0.95)');
      sunGlow.addColorStop(0.4, 'rgba(255,232,164,0.45)');
      sunGlow.addColorStop(1, 'rgba(255,232,164,0)');
    }
    bctx.fillStyle = sunGlow;
    bctx.beginPath();
    bctx.arc(sunX, sunY, 108, 0, Math.PI * 2);
    bctx.fill();

  }
  if (sky === 'dusk') duskBgCanvas = c;
  else dayBgCanvas = c;
  return c;
}

const skylineCache = new Map<number, HTMLCanvasElement>();
function getSkylineCanvas(
  baseY: number,
  fill: string,
  accent: string,
  silhouetteSeed: number,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const cached = skylineCache.get(silhouetteSeed);
  if (cached) return cached;
  const { LOGICAL_WIDTH: W, LOGICAL_HEIGHT: H } = PATANG_CONFIG;
  const c = document.createElement('canvas');
  c.width = W + 40;
  c.height = H;
  const sctx = c.getContext('2d');
  if (sctx) {
    sctx.translate(20, 0);
    const blocks = [
      { x: -16, w: 54, h: 68, dome: false, tank: true },
      { x: 34, w: 62, h: 92, dome: true, tank: false },
      { x: 92, w: 48, h: 56, dome: false, tank: false },
      { x: 136, w: 68, h: 84, dome: false, tank: true },
      { x: 200, w: 52, h: 64, dome: true, tank: false },
      { x: 248, w: 64, h: 98, dome: false, tank: true },
      { x: 308, w: 68, h: 72, dome: true, tank: false },
    ];
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      const h = b.h + ((i + silhouetteSeed) % 2 === 0 ? 10 : -4);
      const y = baseY - h;
      sctx.fillStyle = fill;
      sctx.fillRect(b.x, y, b.w, h + 40);
      if (b.dome) {
        sctx.beginPath();
        sctx.arc(b.x + b.w * 0.5, y, 13, Math.PI, 0);
        sctx.fill();
        sctx.fillRect(b.x + b.w * 0.5 - 1.5, y - 20, 3, 8);
      } else if (b.tank) {
        sctx.fillStyle = accent;
        sctx.fillRect(b.x + b.w * 0.28, y - 13, 18, 13);
        sctx.fillRect(b.x + b.w * 0.25, y - 15, 24, 3);
      }
      sctx.fillStyle = accent;
      for (let wy = y + 12; wy < baseY - 14; wy += 16) {
        for (let wx = b.x + 8; wx < b.x + b.w - 10; wx += 14) {
          if ((wx + wy + i) % 3 !== 0) sctx.fillRect(wx, wy, 5, 7);
        }
      }
    }
    if (silhouetteSeed === 2) {
      const hazeGrad = sctx.createLinearGradient(0, 315, 0, PATANG_CONFIG.GY);
      hazeGrad.addColorStop(0, 'rgba(255,241,214,0)');
      hazeGrad.addColorStop(1, 'rgba(255,235,204,0.58)');
      sctx.fillStyle = hazeGrad;
      sctx.fillRect(-20, 315, W + 40, PATANG_CONFIG.GY - 315);
    }
  }
  skylineCache.set(silhouetteSeed, c);
  return c;
}

let overlayCanvas: HTMLCanvasElement | null = null;
function getOverlayCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!overlayCanvas) {
    const { LOGICAL_WIDTH: W, LOGICAL_HEIGHT: H } = PATANG_CONFIG;
    overlayCanvas = document.createElement('canvas');
    overlayCanvas.width = W;
    overlayCanvas.height = H;
    const octx = overlayCanvas.getContext('2d');
    if (octx) {
      // Warm soft-light wash
      octx.fillStyle = 'rgba(255, 224, 166, 0.08)';
      octx.fillRect(0, 0, W, H);

      // Subtle sepia vignette
      const vig = octx.createRadialGradient(W * 0.5, H * 0.45, 130, W * 0.5, H * 0.5, 285);
      vig.addColorStop(0, 'rgba(59,42,32,0)');
      vig.addColorStop(1, 'rgba(59,42,32,0.16)');
      octx.fillStyle = vig;
      octx.fillRect(0, 0, W, H);

      // Paper grain
      let seed = 48271;
      const rand = () => {
        seed = (seed * 16807) % 2147483647;
        return (seed - 1) / 2147483646;
      };
      for (let i = 0; i < 2400; i++) {
        const x = rand() * W;
        const y = rand() * H;
        const alpha = 0.025 + rand() * 0.035;
        octx.fillStyle = rand() > 0.45 ? `rgba(59,42,32,${alpha})` : `rgba(255,250,240,${alpha})`;
        octx.fillRect(x, y, rand() > 0.6 ? 2 : 1, 1);
      }
    }
  }
  return overlayCanvas;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawCloudCluster(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  highlight: string,
  shade: string,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale * 0.54);
  const light = ctx.createLinearGradient(0, -24, 0, 18);
  light.addColorStop(0, highlight);
  light.addColorStop(0.48, highlight);
  light.addColorStop(1, shade);
  ctx.fillStyle = light;
  ctx.globalAlpha = 0.78;
  ctx.beginPath();
  ctx.moveTo(-61, 13);
  ctx.bezierCurveTo(-54, 11, -42, 9, -38, 4);
  ctx.bezierCurveTo(-35, -3, -29, -7, -22, -5);
  ctx.bezierCurveTo(-14, -32, 6, -29, 11, -10);
  ctx.bezierCurveTo(20, -13, 26, -8, 28, 0);
  ctx.bezierCurveTo(39, -2, 38, 9, 61, 10);
  ctx.quadraticCurveTo(7, 20, -61, 13);
  ctx.fill();
  ctx.globalAlpha = 0.48;
  ctx.fillStyle = highlight;
  ctx.beginPath();
  ctx.ellipse(30, 19, 43, 1.6, -0.04, 0, Math.PI * 2);
  ctx.ellipse(-7, 23, 24, 1.2, -0.06, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawMiniAmbientKite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  color: string,
  tilt: number,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(scale, scale);
  ctx.globalAlpha = 0.72;

  // Tail streamer
  ctx.strokeStyle = 'rgba(59,42,32,0.45)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.quadraticCurveTo(4, 22, -2, 32);
  ctx.stroke();

  // Diamond body
  ctx.fillStyle = color;
  ctx.strokeStyle = PATANG_CONFIG.PALETTE.ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(12, 0);
  ctx.lineTo(0, 14);
  ctx.lineTo(-12, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = PATANG_CONFIG.PALETTE.cream;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(12, 0);
  ctx.lineTo(0, 14);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawBirdFlocks(
  ctx: CanvasRenderingContext2D,
  time: number,
  camOffset: number,
  reducedMotion: boolean,
): void {
  const drift = reducedMotion ? 0 : time;
  ctx.save();
  ctx.strokeStyle = 'rgba(59, 42, 32, 0.42)';
  ctx.lineWidth = 1.25;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const bx = (((60 + drift * (11 + (i % 3) * 3) + i * 54) % 420) - 30) + camOffset * 0.06;
    const by = 68 + (i % 3) * 24 + Math.sin(drift * 1.4 + i) * 6;
    const flap = reducedMotion ? 0.25 : Math.sin(drift * 9 + i * 1.7) * 0.65;
    const span = 4.2 + (i % 2) * 1.2;
    ctx.beginPath();
    ctx.moveTo(bx - span, by - flap * 2.4);
    ctx.quadraticCurveTo(bx - span * 0.45, by - 2.6, bx, by);
    ctx.quadraticCurveTo(bx + span * 0.45, by - 2.6, bx + span, by - flap * 2.4);
    ctx.stroke();
  }
  ctx.restore();
}

function drawDuskLanterns(
  ctx: CanvasRenderingContext2D,
  time: number,
  camOffset: number,
  reducedMotion: boolean,
): void {
  const drift = reducedMotion ? 0 : time;
  ctx.save();
  for (let i = 0; i < 5; i++) {
    const lx = 44 + i * 74 + Math.sin(drift * 0.7 + i * 2) * 10 + camOffset * 0.04;
    const rawY = 340 - ((drift * (6 + i * 1.3) + i * 55) % 280);
    ctx.fillStyle = 'rgba(255, 207, 77, 0.22)';
    ctx.beginPath();
    ctx.arc(lx, rawY, 8.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = i % 2 === 0 ? '#ffd166' : '#ff9f43';
    ctx.strokeStyle = 'rgba(59, 42, 32, 0.45)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.roundRect(lx - 2.6, rawY - 3.6, 5.2, 6.8, 1.8);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawSkylineLayer(
  ctx: CanvasRenderingContext2D,
  offsetX: number,
  baseY: number,
  fill: string,
  accent: string,
  silhouetteSeed: number,
  assetFile: string,
): void {
  const customImg = patangAssets.get(assetFile);
  if (customImg) {
    ctx.drawImage(customImg, clamp(offsetX, -20, 20), baseY - 120, PATANG_CONFIG.LOGICAL_WIDTH, 130);
    return;
  }

  const cached = getSkylineCanvas(baseY, fill, accent, silhouetteSeed);
  if (cached) {
    ctx.drawImage(cached, offsetX - 20, 0);
  }
}

function drawRooftops(
  ctx: CanvasRenderingContext2D,
  camX: number,
  time: number,
  reducedMotion: boolean,
  isDusk = false,
): void {
  const { GY, PALETTE } = PATANG_CONFIG;
  const px = camX * 0.02;
  const breeze = windAt(time);
  const flutterAt = (index: number) => breeze * 0.13 + (reducedMotion ? 0 : Math.sin(time * 6 + index) * 1.3);

  const customLeft = patangAssets.get('roof-left.webp');
  const customRight = patangAssets.get('roof-right.webp');

  ctx.save();
  ctx.translate(px, 0);

  // Left terrace rooftop (Player roof)
  if (customLeft) {
    ctx.drawImage(customLeft, -10, GY - 48, 175, 110);
  } else {
    // 3D chimney box at far left edge
    ctx.fillStyle = '#c86f4d';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.fillRect(10, GY - 34, 24, 34);
    ctx.strokeRect(10, GY - 34, 24, 34);
    ctx.fillStyle = '#a85337';
    ctx.fillRect(34, GY - 34, 8, 34);
    ctx.strokeRect(34, GY - 34, 8, 34);
    ctx.fillStyle = '#e79573';
    ctx.fillRect(7, GY - 39, 38, 6);
    ctx.strokeRect(7, GY - 39, 38, 6);

    // Brick parapet wall
    ctx.fillStyle = '#d9825c';
    ctx.fillRect(-10, GY, 152, 56);

    // Brick courses
    ctx.strokeStyle = 'rgba(59,42,32,0.22)';
    ctx.lineWidth = 1;
    for (let by = GY + 11; by < 448; by += 10) {
      ctx.beginPath();
      ctx.moveTo(-10, by);
      ctx.lineTo(142, by);
      ctx.stroke();
      const stagger = ((by - GY) / 10) % 2 === 0 ? 0 : 11;
      for (let bx = -4 + stagger; bx < 140; bx += 22) {
        ctx.beginPath();
        ctx.moveTo(bx, by - 10);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
    }

    // Cast shadow beneath coping cap
    ctx.fillStyle = 'rgba(59,42,32,0.22)';
    ctx.fillRect(-10, GY + 5, 152, 5);

    // Spare Patangs leaning cleanly against brick parapet + clay Matka pot + chai kettle
    const spareAngles = [-0.22, -0.08];
    const spareColors = [PALETTE.turmeric, PALETTE.sky];
    for (let s = 0; s < 2; s++) {
      ctx.save();
      ctx.translate(108 + s * 10, GY - 12);
      ctx.rotate(spareAngles[s]);
      ctx.fillStyle = spareColors[s];
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(8, 0);
      ctx.lineTo(0, 10);
      ctx.lineTo(-8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Terracotta Matka water pot on far left ledge
    ctx.fillStyle = '#b4532a';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(84, GY - 10, 6.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(80.5, GY - 17, 7, 2.5);
    ctx.strokeRect(80.5, GY - 17, 7, 2.5);

    // Coping cap
    ctx.fillStyle = PALETTE.cream;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.2;
    ctx.fillRect(-10, GY - 4, 154, 10);
    ctx.strokeRect(-10, GY - 4, 154, 10);

    // Festive Uttarayan paper bunting garlands on left terrace parapet
    const buntingColors = [PALETTE.chili, PALETTE.turmeric, PALETTE.leaf, PALETTE.sky];
    for (let b = 0; b < 7; b++) {
      const bx = 4 + b * 18;
      ctx.fillStyle = buntingColors[b % buntingColors.length];
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx, GY + 6);
      ctx.lineTo(bx + 12, GY + 6);
      ctx.lineTo(bx + 6 + flutterAt(b), GY + 15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // Right terrace rooftop (Rivals roof)
  if (customRight) {
    ctx.drawImage(customRight, 175, GY - 54, 195, 118);
  } else {
    // Shaded water tank on far right
    ctx.fillStyle = '#5390b3';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.fillRect(314, GY - 36, 36, 36);
    ctx.fillStyle = '#3c6e8c';
    ctx.fillRect(334, GY - 36, 16, 36);
    ctx.strokeRect(314, GY - 36, 36, 36);
    ctx.fillStyle = '#6db3d6';
    ctx.fillRect(311, GY - 41, 42, 6);
    ctx.strokeRect(311, GY - 41, 42, 6);

    // Clothesline between chimney pole & water tank
    const flutter = flutterAt(2);
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(205, GY - 28);
    ctx.quadraticCurveTo(260, GY - 18, 314, GY - 31);
    ctx.stroke();

    // Two poles + clothes on line (plus warm glowing lanterns during Dusk finals)
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(205, GY);
    ctx.lineTo(205, GY - 31);
    ctx.stroke();

    if (isDusk) {
      const lanternXs = [218, 244, 270, 298];
      for (let i = 0; i < lanternXs.length; i++) {
        const lx = lanternXs[i] + flutter * 0.35;
        const ly = GY - 23 + (i % 2) * 2;
        ctx.fillStyle = 'rgba(255, 207, 77, 0.34)';
        ctx.beginPath();
        ctx.arc(lx, ly + 4, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = i % 2 === 0 ? PALETTE.gold : '#ff8c42';
        ctx.strokeStyle = PALETTE.ink;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(lx, ly + 4, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Warm glow on left rooftop chimney
      ctx.fillStyle = 'rgba(255, 207, 77, 0.28)';
      ctx.beginPath();
      ctx.arc(26, GY - 44, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    const clothes = [
      { x: 228, c: PALETTE.turmeric, w: 14, h: 16 },
      { x: 256, c: PALETTE.chili, w: 16, h: 19 },
      { x: 282, c: PALETTE.leaf, w: 13, h: 15 },
    ];
    for (let i = 0; i < clothes.length; i++) {
      const cl = clothes[i];
      ctx.fillStyle = cl.c;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cl.x, GY - 23);
      ctx.lineTo(cl.x + cl.w, GY - 23);
      ctx.lineTo(cl.x + cl.w + flutter * (i % 2 ? 1 : 0.6), GY - 23 + cl.h);
      ctx.lineTo(cl.x + flutter * 0.5, GY - 23 + cl.h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Brick wall on right roof
    ctx.fillStyle = '#cf7a56';
    ctx.fillRect(184, GY, 188, 56);

    ctx.strokeStyle = 'rgba(59,42,32,0.22)';
    ctx.lineWidth = 1;
    for (let by = GY + 11; by < 448; by += 10) {
      ctx.beginPath();
      ctx.moveTo(184, by);
      ctx.lineTo(372, by);
      ctx.stroke();
      const stagger = ((by - GY) / 10) % 2 === 0 ? 0 : 12;
      for (let bx = 188 + stagger; bx < 370; bx += 24) {
        ctx.beginPath();
        ctx.moveTo(bx, by - 10);
        ctx.lineTo(bx, by);
        ctx.stroke();
      }
    }

    ctx.fillStyle = 'rgba(59,42,32,0.22)';
    ctx.fillRect(184, GY + 5, 188, 5);

    ctx.fillStyle = PALETTE.cream;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.2;
    ctx.fillRect(182, GY - 4, 190, 10);
    ctx.strokeRect(182, GY - 4, 190, 10);

    // Festive right parapet bunting
    const rBunt = [PALETTE.turmeric, PALETTE.plum, PALETTE.sky, PALETTE.chili];
    for (let b = 0; b < 8; b++) {
      const bx = 194 + b * 20;
      ctx.fillStyle = rBunt[b % rBunt.length];
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(bx, GY + 6);
      ctx.lineTo(bx + 12, GY + 6);
      ctx.lineTo(bx + 6 + flutterAt(b), GY + 15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawPerson(
  ctx: CanvasRenderingContext2D,
  x: number,
  roofY: number,
  facingRight: boolean,
  shirtColor: string,
  shadeColor: string,
  lookY: number,
  pulling: boolean,
  spoolRot = 0,
  recoil = 0,
  spoolAccent = '#f2a900',
  withHelper = false,
): void {
  const { PALETTE } = PATANG_CONFIG;
  ctx.save();
  ctx.translate(x, roofY);

  const dir = facingRight ? 1 : -1;
  ctx.scale(dir, 1);

  // Teammate holding the two-handled wooden Charkhi / Firki right behind the flyer
  if (withHelper) {
    ctx.save();
    ctx.translate(-19, 0);
    ctx.fillStyle = 'rgba(59,42,32,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 10, 3, 0, 0, Math.PI * 2);
    ctx.fill();

    // Seated / kneeled helper body
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(-3, -10);
    ctx.lineTo(-5, 0);
    ctx.moveTo(3, -10);
    ctx.lineTo(6, 0);
    ctx.stroke();

    ctx.fillStyle = PALETTE.sky;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.roundRect(-7, -25, 14, 16, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e09f72';
    ctx.beginPath();
    ctx.arc(0.5, -30, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Spoked wooden Charkhi held in front of chest
    ctx.strokeStyle = '#8b5a2b';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(6, -24);
    ctx.lineTo(6, -8);
    ctx.stroke();

    ctx.save();
    ctx.translate(6, -16);
    ctx.rotate(spoolRot);
    ctx.fillStyle = spoolAccent;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-4.5, -6, 9, 12, 2);
    ctx.fill();
    ctx.stroke();
    // Wooden spool end discs
    ctx.fillStyle = '#c48341';
    ctx.fillRect(-5.5, -6.5, 11, 2.2);
    ctx.fillRect(-5.5, 4.3, 11, 2.2);
    ctx.restore();
    ctx.restore();
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(59,42,32,0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 12, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dynamic body lean: leans back (-0.18 rad) on KHEENCH yank, forward on DHEEL
  const lean = leanAngle(pulling, recoil);
  ctx.rotate(lean);

  // Legs (braced wide during pull!)
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, -14);
  ctx.lineTo(pulling ? -8 : -6, 0);
  ctx.moveTo(4, -14);
  ctx.lineTo(pulling ? 7 : 6, 0);
  ctx.stroke();

  // Kurta/shirt body with shaded back side
  ctx.fillStyle = shirtColor;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-8, -32, 16, 19, 5);
  ctx.fill();
  ctx.fillStyle = shadeColor;
  ctx.fillRect(-7, -30, 5, 16);
  ctx.stroke();

  // Head + Sunglasses / cap detail for rooftop flair
  ctx.fillStyle = '#e7a97f';
  ctx.beginPath();
  ctx.arc(1, -38, 6.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair cap
  ctx.fillStyle = PALETTE.ink;
  ctx.beginPath();
  ctx.arc(0, -40, 6.3, Math.PI * 0.9, Math.PI * 2.05);
  ctx.fill();

  // Raised arm + taped pulling hand
  const { x: hx, y: hy } = handOffset(lookY, pulling, recoil);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(4, -27);
  ctx.lineTo(hx, hy);
  ctx.stroke();

  // White finger-tape wrist/hand guard (patti) or small hand firki on rivals
  if (withHelper) {
    ctx.fillStyle = PALETTE.paper;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(hx, hy, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.save();
    ctx.translate(hx + 2, hy);
    ctx.rotate(spoolRot);
    ctx.fillStyle = spoolAccent;
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-3, 0);
    ctx.lineTo(3, 0);
    ctx.moveTo(0, -3);
    ctx.lineTo(0, 3);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

function drawStringLine(
  ctx: CanvasRenderingContext2D,
  {a, b, c}: LineCurve,
  kite: KiteEntity,
  inDuel: boolean,
  flashing: boolean,
  slack: boolean,
  tautSlash: boolean,
  kitAccent: string,
  hotManjha: boolean,
): void {
  const { PALETTE } = PATANG_CONFIG;
  const traceManjhaCurve = (offsetX: number, offsetY: number) => {
    ctx.beginPath();
    ctx.moveTo(a.x + offsetX, a.y + offsetY);
    ctx.quadraticCurveTo(c.x + offsetX, c.y + offsetY, b.x + offsetX, b.y + offsetY);
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Soft cast shadow
  ctx.strokeStyle = 'rgba(59,42,32,0.16)';
  ctx.lineWidth = inDuel || tautSlash ? 2.4 : 1.25;
  traceManjhaCurve(0.7, 0.8);
  ctx.stroke();

  // Outer hot aura when glass-coated Manjha is burning hot in sustained sawing
  if (hotManjha && inDuel && !flashing) {
    ctx.strokeStyle = 'rgba(255, 207, 77, 0.42)';
    ctx.lineWidth = 6.2;
    traceManjhaCurve(0, 0);
    ctx.stroke();
  }

  // Primary Manjha color (Flashing damage / Slash gold / Pecha duel / Dheel sky / Kit tint)
  ctx.strokeStyle = flashing
    ? PALETTE.plum
    : tautSlash
      ? PALETTE.gold
      : inDuel
        ? PALETTE.chili
        : slack
          ? '#0284c7'
          : PALETTE.ink;
  ctx.lineWidth = inDuel || tautSlash ? 2.1 : 1.25;
  traceManjhaCurve(0, 0);
  ctx.stroke();

  // Thin colored glass-coated manjha sheen along string
  ctx.strokeStyle = flashing
    ? '#fffaf0'
    : tautSlash || hotManjha
      ? '#fff3b0'
      : inDuel
        ? 'rgba(255,235,140,0.9)'
        : kitAccent;
  ctx.globalAlpha = inDuel || tautSlash ? 0.92 : 0.45;
  ctx.lineWidth = 0.65;
  traceManjhaCurve(-0.3, -0.3);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Authentic two-point Kanni V-bridle attached to kite spine
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = inDuel ? PALETTE.chili : PALETTE.ink;
  ctx.beginPath();
  const dx = Math.sin(kite.bankAngle) * 6, dy = Math.cos(kite.bankAngle) * 6;
  ctx.moveTo(kite.x + dx, kite.y - dy);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(kite.x - dx, kite.y + dy);
  ctx.stroke();

  ctx.restore();
}

function drawPatangKite(
  ctx: CanvasRenderingContext2D,
  kite: KiteEntity,
  primaryColor: string,
  isPlayer: boolean,
  time: number,
  reducedMotion: boolean,
  spriteKey?: string,
  patternId: KitePatternId = 'cheekh',
  auraMode: 'none' | 'dheel' | 'slash' | 'warn' | 'exposed' | 'catchable' = 'none',
): void {
  if (kite.alpha <= 0.02) return;
  const { PALETTE } = PATANG_CONFIG;
  const w = isPlayer ? 20 : 17;
  const h = isPlayer ? 21 : 18;

  // Aerodynamic nose tilt (bankAngle) + gentle wind flutter yaw
  const flutter = reducedMotion ? 0 : Math.sin(time * 2.4 + kite.seed) * 0.24;
  const yaw = clamp(flutter + kite.vx / 480, -0.78, 0.78);
  const scaleX = clamp(Math.cos(yaw), 0.36, 1);
  const tiltAngle = kite.cut ? kite.cutRot : kite.bankAngle + yaw * 0.18;

  const customSprite = spriteKey ? patangAssets.get(spriteKey) : null;
  const patSpec = KITE_PATTERNS[patternId] ?? KITE_PATTERNS.cheekh;
  const mainC = isPlayer ? patSpec.primary : primaryColor;
  const secC = isPlayer
    ? patSpec.secondary
    : patternId === 'kaala'
      ? '#ffcf4d'
      : patternId === 'chand'
        ? '#ffd97d'
        : '#ffe6b0';

  ctx.save();
  ctx.globalAlpha = kite.alpha;
  ctx.translate(kite.x, kite.y);
  // Preserve the diamond silhouette when the arena is taller on phones.
  ctx.scale(1, aspectCorrection(ctx));

  // Tactical aura ring behind kite (dheel soar, swoop slash, rival attack, exposed, or catchable trophy!)
  if (auraMode !== 'none') {
    const pulse = reducedMotion ? 24 : 23 + Math.sin(time * 12) * 3;
    ctx.save();
    ctx.strokeStyle =
      auraMode === 'warn'
        ? PALETTE.chili
        : auraMode === 'exposed'
          ? '#0ea5e9'
          : auraMode === 'dheel'
            ? '#38bdf8'
            : PALETTE.gold;
    ctx.lineWidth = auraMode === 'warn' ? 2.6 : 2;
    ctx.setLineDash(auraMode === 'exposed' || auraMode === 'catchable' ? [4, 3] : []);
    ctx.beginPath();
    ctx.arc(0, 0, pulse, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Soft drop shadow
  ctx.save();
  ctx.translate(1.4, 1.6);
  ctx.rotate(tiltAngle);
  ctx.scale(scaleX, 1);
  ctx.fillStyle = 'rgba(59,42,32,0.18)';
  ctx.beginPath();
  ctx.moveTo(0, -h);
  ctx.lineTo(w, -1);
  ctx.lineTo(0, h);
  ctx.lineTo(-w, -1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Trailing severed Manjha string whip when this kite has been cut!
  if (kite.cut && !isPlayer) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.85)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    const wave = reducedMotion ? 4 : Math.sin(time * 11 + kite.seed) * 7;
    ctx.bezierCurveTo(-10, 12, wave - 6, 26, wave + 4, 38);
    ctx.stroke();
    ctx.restore();
  }

  // Body transform
  ctx.rotate(tiltAngle);

  // Flowing two-tone paper Puchhada tail & ribbon trailing motion
  const windBend = kite.cut ? windAt(time) * 0.38 : kite.tailBend;
  ctx.save();
  ctx.fillStyle = mainC;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, h - 1);
  ctx.lineTo(-4.8, h + 7.5);
  ctx.lineTo(4.8, h + 7.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Two strips cut from the same tissue, with a travelling fold along each.
  for (const side of [-1, 1]) {
    ctx.fillStyle = side < 0 ? secC : mainC;
    ctx.beginPath();
    for (let i = 0; i <= 20; i++) {
      const u = (i <= 10 ? i : 20 - i) / 10;
      const ripple = reducedMotion ? 0 : Math.sin(time * 8 - u * 6 + kite.seed + side * 0.4);
      const x = side * (1.5 + u * 2) + windBend * u * u + ripple * u * 4;
      const y = h + 7 + (side > 0 ? 19 : 25) * u - Math.abs(windBend) * 0.35 * u;
      ctx.lineTo(x + (i <= 10 ? -1 : 1) * (1.6 - u), y);
    }
    ctx.closePath();
    ctx.lineWidth = 0.45;
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  ctx.scale(scaleX, 1);

  if (customSprite) {
    ctx.drawImage(customSprite, -w - 2, -h - 2, (w + 2) * 2, (h + 2) * 2);
    ctx.restore();
    return;
  }

  const j = kite.jitter;
  const top: [number, number] = [j[0] * 0.4, -h + j[1] * 0.4];
  const right: [number, number] = [w + j[2] * 0.4, -1 + j[3] * 0.4];
  const bot: [number, number] = [j[4] * 0.4, h + j[5] * 0.4];
  const left: [number, number] = [-w + j[6] * 0.4, -1 + j[7] * 0.4];

  if (patternId === 'tiranga') {
    ctx.fillStyle = mainC;
    ctx.beginPath();
    ctx.moveTo(...top);
    ctx.lineTo(10, -7);
    ctx.lineTo(-10, -7);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = PALETTE.paper;
    ctx.beginPath();
    ctx.moveTo(-10, -7);
    ctx.lineTo(10, -7);
    ctx.lineTo(...right);
    ctx.lineTo(10, 6);
    ctx.lineTo(-10, 6);
    ctx.lineTo(...left);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = secC;
    ctx.beginPath();
    ctx.moveTo(-10, 6);
    ctx.lineTo(10, 6);
    ctx.lineTo(...bot);
    ctx.closePath();
    ctx.fill();
  } else {
    // 4-facet quartered traditional Patang (Cheekh / Chand / Kaala / Rivals)
    ctx.fillStyle = mainC;
    ctx.beginPath();
    ctx.moveTo(...top);
    ctx.lineTo(0, 0);
    ctx.lineTo(...left);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = mainC;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(...right);
    ctx.lineTo(...bot);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = secC;
    ctx.beginPath();
    ctx.moveTo(...top);
    ctx.lineTo(...right);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = secC;
    ctx.beginPath();
    ctx.moveTo(...left);
    ctx.lineTo(0, 0);
    ctx.lineTo(...bot);
    ctx.closePath();
    ctx.fill();
  }

  // Hero crescent emblem on Chand-Tara pattern
  if (patternId === 'chand') {
    ctx.fillStyle = PALETTE.gold;
    ctx.beginPath();
    ctx.arc(0, -1, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = mainC;
    ctx.beginPath();
    ctx.arc(2.2, -2.2, 4.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // The paper bows between the spine and the tips as the bridle loads up.
  const shade = ctx.createLinearGradient(-w, -4, w, 4);
  shade.addColorStop(0, 'rgba(255,246,200,.56)');
  shade.addColorStop(0.38, 'rgba(255,251,228,.08)');
  shade.addColorStop(0.5, 'rgba(255,248,211,.4)');
  shade.addColorStop(0.52, 'rgba(78,24,26,.22)');
  shade.addColorStop(0.83, 'rgba(78,24,26,.06)');
  shade.addColorStop(1, 'rgba(68,20,26,.42)');
  ctx.beginPath();
  ctx.moveTo(...top);
  ctx.lineTo(...right);
  ctx.lineTo(...bot);
  ctx.lineTo(...left);
  ctx.closePath();
  ctx.fillStyle = shade;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,230,.38)';
  ctx.lineWidth = 0.45;
  for (const side of [-1, 1]) {
    for (let i = 1; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(0, -h + i * 7);
      ctx.quadraticCurveTo(side * 7, -10 + 5*i - kite.tension * 3, side * (w-1), -1);
      ctx.stroke();
    }
  }

  // Sunlit translucent tissue gleam across upper windward edge
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.beginPath();
  ctx.moveTo(top[0], top[1] + 2);
  ctx.lineTo(left[0] + 4, left[1]);
  ctx.lineTo(-2, -1);
  ctx.closePath();
  ctx.fill();

  // Authentic white corner reinforcement paper patches ("Papdi / Tape")
  ctx.fillStyle = 'rgba(255, 250, 240, 0.85)';
  ctx.beginPath();
  ctx.moveTo(...top);
  ctx.lineTo(top[0] + 3.6, top[1] + 5.2);
  ctx.lineTo(top[0] - 3.6, top[1] + 5.2);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(...bot);
  ctx.lineTo(bot[0] + 3.2, bot[1] - 4.4);
  ctx.lineTo(bot[0] - 3.2, bot[1] - 4.4);
  ctx.closePath();
  ctx.fill();

  // Bent bamboo Kaman cross-bow spar + vertical Thadda spine
  ctx.strokeStyle = patternId === 'kaala' ? 'rgba(255,207,77,0.82)' : 'rgba(59,42,32,0.72)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(...top);
  ctx.lineTo(...bot);
  ctx.moveTo(...left);
  ctx.quadraticCurveTo(0, -9 - 5 * kite.tension, ...right);
  ctx.stroke();

  // A narrow paper hem leaves room for the illuminated panels.
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.25;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(...top);
  ctx.lineTo(...right);
  ctx.lineTo(...bot);
  ctx.lineTo(...left);
  ctx.closePath();
  ctx.stroke();

  ctx.restore();
}

function drawThermalGust(
  ctx: CanvasRenderingContext2D,
  state: PatangSimulationState,
  reducedMotion: boolean,
): void {
  const g = state.gust;
  if (!g.active || state.outcome !== 'none') return;
  const { PALETTE } = PATANG_CONFIG;
  const r = g.radius + (reducedMotion ? 0 : Math.sin(state.time * 6) * 2);

  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.scale(1, aspectCorrection(ctx));

  // Warm emerald-gold shimmer ring
  ctx.fillStyle = 'rgba(255, 207, 77, 0.2)';
  ctx.beginPath();
  ctx.arc(0, 0, r + 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = PALETTE.leaf;
  ctx.lineWidth = 2.4;
  ctx.setLineDash([6, 4]);
  if (!reducedMotion) ctx.rotate(state.time * 2.2);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  ctx.save();
  ctx.font = '700 10px var(--font-mukta), sans-serif';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.ink;
  ctx.strokeText('+12%', g.x, g.y + 3);
  ctx.fillStyle = PALETTE.gold;
  ctx.fillText('+12%', g.x, g.y + 3);
  ctx.restore();
}

function drawTimingGauge(ctx: CanvasRenderingContext2D, state: PatangSimulationState): void {
  if (state.duels.length === 0 || state.outcome !== 'none') return;
  const { PALETTE, LOGICAL_WIDTH } = PATANG_CONFIG;

  const effZone = getEffectiveZone(state);
  const effSpeed = getEffectiveSpeed(state);

  const gw = 216;
  const gh = 18;
  const gx = (LOGICAL_WIDTH - gw) * 0.5;
  const gy = 334;

  const marker = markerAt(state.clock, effSpeed);
  const halfZone = effZone * 0.5;
  const zoneLeft = clamp(state.zoneCenter - halfZone, 0, 1);
  const zoneRight = clamp(state.zoneCenter + halfZone, 0, 1);
  const hitReady = inZone(marker, state.zoneCenter, effZone);
  const perfectReady = inPerfectZone(marker, state.zoneCenter, effZone);

  const coreHalf = (effZone * PATANG_CONFIG.PERFECT_CORE_RATIO) / 2;
  const coreLeft = clamp(state.zoneCenter - coreHalf, 0, 1);
  const coreRight = clamp(state.zoneCenter + coreHalf, 0, 1);

  const anyRivalWarn = state.duels.some(
    (d) => state.rivals[d.rivalIndex]?.tactic === 'windup',
  );

  ctx.save();
  // Ink backing shadow
  ctx.fillStyle = PALETTE.ink;
  drawRoundedRect(ctx, gx + 2, gy + 3, gw, gh, 9);
  ctx.fill();

  // Cream track
  ctx.fillStyle = PALETTE.paper;
  ctx.strokeStyle = anyRivalWarn ? PALETTE.chili : PALETTE.ink;
  ctx.lineWidth = anyRivalWarn ? 2.6 : 2.2;
  drawRoundedRect(ctx, gx, gy, gw, gh, 9);
  ctx.fill();
  ctx.stroke();

  // Sweet-spot green zone
  const zx = gx + 4 + zoneLeft * (gw - 8);
  const zw = Math.max(8, (zoneRight - zoneLeft) * (gw - 8));
  ctx.fillStyle = hitReady ? '#55c97b' : PALETTE.leaf;
  drawRoundedRect(ctx, zx, gy + 3, zw, gh - 6, 5);
  ctx.fill();

  // Golden Critical Bulls-Eye Core inside Green Zone
  const cx = gx + 4 + coreLeft * (gw - 8);
  const cw = Math.max(5, (coreRight - coreLeft) * (gw - 8));
  ctx.fillStyle = perfectReady ? '#fff3b0' : PALETTE.gold;
  drawRoundedRect(ctx, cx, gy + 3.5, cw, gh - 7, 3);
  ctx.fill();

  // Marker needle
  const mx = gx + 4 + marker * (gw - 8);
  ctx.fillStyle = perfectReady ? '#ffffff' : hitReady ? PALETTE.gold : PALETTE.chili;
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(mx - 4, gy - 4, 8, gh + 8, 4);
  ctx.fill();
  ctx.stroke();

  // Clear pill-backed action cue right above the gauge
  ctx.font = '700 10.5px var(--font-mukta), sans-serif';
  ctx.textAlign = 'center';
  const cueText = anyRivalWarn
    ? '⚠ RIVAL PULL! TAP DHEEL OR PERFECT!'
    : perfectReady
      ? '⚡ PERFECT GOLD CORE! KHEENCH!'
      : hitReady
        ? state.slackCharge >= 60
          ? '⚡ WHIP KHEENCH NOW!'
          : state.angleAdv === 'upper'
            ? 'UPPER CUT +18%! KHEENCH!'
            : 'TAP KHEENCH NOW!'
        : state.combo > 0
          ? `WAIT FOR GREEN · COMBO x${state.combo}`
          : state.hotManjha
            ? 'HOT MANJHA +22%! WAIT GREEN'
            : 'WAIT FOR GREEN · OR DHEEL TO DODGE';
  const cueW = Math.min(LOGICAL_WIDTH - 24, Math.max(176, ctx.measureText(cueText).width + 20));
  ctx.fillStyle = anyRivalWarn ? '#fff1f0' : perfectReady ? '#fff9db' : 'rgba(255, 250, 240, 0.94)';
  ctx.strokeStyle = anyRivalWarn ? PALETTE.chili : PALETTE.ink;
  ctx.lineWidth = 1.6;
  drawRoundedRect(ctx, LOGICAL_WIDTH * 0.5 - cueW * 0.5, gy - 20, cueW, 16, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = anyRivalWarn
    ? PALETTE.chili
    : perfectReady
      ? '#b45309'
      : hitReady
        ? '#15803d'
        : PALETTE.ink;
  ctx.fillText(cueText, LOGICAL_WIDTH * 0.5, gy - 8.5);

  ctx.restore();
}

export function renderPatangScene(
  ctx: CanvasRenderingContext2D,
  state: PatangSimulationState,
  reducedMotion: boolean,
): void {
  const { LOGICAL_WIDTH: W, LOGICAL_HEIGHT: H, AX, PALETTE } = PATANG_CONFIG;
  const t = state.time;
  const isDusk = state.level.sky === 'dusk';

  // Parallax camera offset slightly tracks player kite X around center
  const camOffset = reducedMotion ? 0 : (W * 0.5 - state.player.x) * 0.65;

  // 1 & 2) Cached sky gradient (day or sunset dusk) + sun glow + sun
  const bg = getBgCanvas(isDusk ? 'dusk' : 'day');
  if (bg) {
    ctx.drawImage(bg, 0, 0, W, H);
    const radius = isDusk ? 28 : 22;
    ctx.fillStyle = isDusk ? '#ffe89c' : '#fff8df';
    ctx.beginPath();
    ctx.ellipse(isDusk ? 255 : 78, isDusk ? 196 : 74, radius,
      radius * aspectCorrection(ctx), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  if (!reducedMotion && state.shakeTimer > 0) {
    const mag = (state.shakeTimer / PATANG_CONFIG.SHAKE_DURATION_SEC) * 4.5;
    const sx = Math.sin(t * 72) * mag;
    const sy = Math.cos(t * 64) * mag;
    ctx.translate(sx, sy);
  }

  // 3) 3 layers of shaded clouds (parallax 0.015 to 0.05)
  const drift = reducedMotion ? 0 : state.windTravel;
  const light = isDusk ? '#ffcea2' : '#fffdf5';
  const shadow = isDusk ? '#ad6b89' : '#b3d8ec';
  drawCloudCluster(ctx, 19 + drift * 0.12 + camOffset * 0.04, 94, 1.14, light, shadow);
  drawCloudCluster(ctx, 266 + drift * 0.21 + camOffset * 0.07, 58, 0.82, light, shadow);
  drawCloudCluster(ctx, 94 + drift * 0.26 + camOffset * 0.1, 157, 0.74, light, shadow);
  drawCloudCluster(ctx, 304 + drift * 0.1, 226, 1.34, light, shadow);
  drawCloudCluster(ctx, 22 + drift * 0.16, 249, 1.7, light, shadow);

  // 4) Ambient far kites & pigeon flocks (parallax 0.06-0.07)
  if (isDusk) {
    drawDuskLanterns(ctx, t, camOffset, reducedMotion);
  }
  drawBirdFlocks(ctx, t, camOffset, reducedMotion);

  const ambientColors = [PALETTE.chili, PALETTE.turmeric, PALETTE.leaf, PALETTE.plum];
  for (let i = 0; i < 4; i++) {
    const scale = 0.26 + i * 0.065;
    const baseAx = 48 + i * 88 + camOffset * 0.07;
    const bobX = reducedMotion ? 0 : Math.sin(t * (0.7 + i * 0.2) + i * 1.4) * 10;
    const bobY = reducedMotion ? 0 : Math.cos(t * (0.9 + i * 0.15) + i) * 7;
    drawMiniAmbientKite(
      ctx,
      baseAx + bobX + drift * 0.17,
      118 + (i % 2) * 34 + bobY,
      scale,
      ambientColors[i],
      (reducedMotion ? 0 : Math.sin(t + i) * 0.14) + state.windX * 0.006,
    );
  }

  // 5) Wind streaks
  const wSpd = state.windX;
  if (!reducedMotion) {
    ctx.strokeStyle = 'rgba(255,250,240,' + Math.abs(wSpd) * 0.009 + ')';
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) {
      const sy = 80 + i * 48;
      const sx = (((drift * (1.6 + i * 0.4) + i * 83) % (W + 80)) + (W + 80)) % (W + 80) - 40;
      const dir = wSpd >= 0 ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + dir * 16, sy - 3, sx + dir * 34, sy + 1);
      ctx.stroke();
    }
  }

  // 6) 2 hazy skyline layers (parallax 0.05 & 0.1, with domes/tanks + horizon haze gradient)
  drawSkylineLayer(
    ctx,
    camOffset * 0.05,
    376,
    'rgba(133, 166, 194, 0.55)',
    'rgba(255, 241, 214, 0.28)',
    1,
    'skyline-2.webp',
  );
  drawSkylineLayer(
    ctx,
    camOffset * 0.1,
    388,
    'rgba(104, 134, 164, 0.65)',
    'rgba(255, 232, 185, 0.36)',
    2,
    'skyline-1.webp',
  );

  drawCity(ctx, isDusk, camOffset);
  drawPennant(ctx, wSpd, t, reducedMotion);

  // 7) Rooftops (parallax 0.02)
  drawRooftops(ctx, camOffset, t, reducedMotion, isDusk);

  // 8) People with ground shadows, leaning pull posture & spinning Charkhi helper
  const activeRivalSet = new Set(state.duels.map((d) => d.rivalIndex));
  const kitAccent = MANJHA_KITS[state.kitId]?.accent ?? PALETTE.chili;
  drawPerson(
    ctx,
    AX - 6,
    PATANG_CONFIG.GY - 4,
    true,
    PALETTE.cream,
    '#ebd6b0',
    state.player.y,
    state.cooldown > 0.14 || state.dashTimer > 0,
    state.spoolAngle,
    state.pullRecoil,
    kitAccent,
    true,
  );
  for (const r of state.rivals) {
    const customAvatar = patangAssets.get(r.spec.avatarKey || `rival-${state.level.id}.webp`);
    if (customAvatar) {
      ctx.drawImage(customAvatar, r.spec.ax - 18, PATANG_CONFIG.GY - 52, 36, 48);
    } else {
      drawPerson(
        ctx,
        r.spec.ax,
        PATANG_CONFIG.GY - 4,
        false,
        r.spec.color,
        'rgba(59,42,32,0.22)',
        r.y,
        r.tactic === 'windup' || r.tactic === 'pulling',
        t * 2,
        r.tactic === 'pulling' ? 0.85 : 0,
        r.spec.color,
        false,
      );
    }
  }

  // 9) Strings starting cleanly out of each flyer's raised hand + feeder line from Charkhi
  const playerLine = lineCurve(state);
  const {x: pHandX, y: pHandY} = playerLine.a;

  // Subtle feeder cotton line connecting helper's Charkhi up to flyer's taped hand
  if (!state.player.cut) {
    ctx.save();
    ctx.strokeStyle = kitAccent;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(AX - 19, PATANG_CONFIG.GY - 20);
    ctx.quadraticCurveTo(AX - 8, PATANG_CONFIG.GY - 15, pHandX, pHandY);
    ctx.stroke();
    ctx.restore();
  }

  for (const r of state.rivals) {
    const rPulling = r.tactic === 'windup' || r.tactic === 'pulling';
    const line = lineCurve(state, r);
    const {x: rHandX, y: rHandY} = line.a;

    if (!r.alive) {
      if (r.stubPoint && r.stubTimer && r.stubTimer > 0) {
        ctx.save();
        ctx.globalAlpha = clamp(r.stubTimer / 0.72, 0, 1);
        ctx.strokeStyle = 'rgba(255, 250, 240, 0.82)';
        ctx.lineWidth = 1.6;
        const frac = clamp(r.stubTimer / 0.72, 0, 1);
        const endX = rHandX + (r.stubPoint.x - rHandX) * frac;
        const endY = rHandY + (r.stubPoint.y - rHandY) * frac;
        ctx.beginPath();
        ctx.moveTo(rHandX, rHandY);
        ctx.quadraticCurveTo(
          (rHandX + endX) * 0.5 + Math.sin(t * 24) * 8,
          (rHandY + endY) * 0.5 + 16,
          endX,
          endY,
        );
        ctx.stroke();
        ctx.restore();
      }
      continue;
    }
    drawStringLine(ctx, line, r, activeRivalSet.has(r.index), rPulling,
      r.tactic === 'dheel', r.tactic === 'pulling', r.spec.color, state.hotManjha);
  }
  if (!state.player.cut) {
    drawStringLine(ctx, playerLine, state.player, state.duels.length > 0,
      state.stringFlashTimer > 0, state.dheelActive, state.dashTimer > 0 || state.pullRecoil > 0.3,
      kitAccent, state.hotManjha);
  }

  // 10) Duel spark with fast concentric glow + peripheral green/gold strike ring
  const effZoneSpark = getEffectiveZone(state);
  const effSpeedSpark = getEffectiveSpeed(state);
  const mSpark = markerAt(state.clock, effSpeedSpark);
  const inGreenSpark = state.duels.length > 0 && inZone(mSpark, state.zoneCenter, effZoneSpark);
  const inGoldSpark = state.duels.length > 0 && inPerfectZone(mSpark, state.zoneCenter, effZoneSpark);

  for (const d of state.duels) {
    const { x: hx, y: hy } = d.hitPoint;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.scale(1, aspectCorrection(ctx));
    ctx.translate(-hx, -hy);
    const sparkRadius = reducedMotion ? 15 : 17 + Math.sin(t * 28) * 3.5;

    if (inGreenSpark) {
      ctx.strokeStyle = inGoldSpark ? '#ffffff' : PALETTE.leaf;
      ctx.lineWidth = inGoldSpark ? 3 : 2.2;
      ctx.beginPath();
      ctx.arc(hx, hy, sparkRadius + 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = inGoldSpark
      ? 'rgba(255,207,77,0.45)'
      : state.hotManjha
        ? 'rgba(242,169,0,0.34)'
        : 'rgba(228,87,46,0.28)';
    ctx.beginPath();
    ctx.arc(hx, hy, sparkRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = inGreenSpark ? '#ffe57f' : 'rgba(255,207,77,0.85)';
    ctx.beginPath();
    ctx.arc(hx, hy, sparkRadius * 0.52, 0, Math.PI * 2);
    ctx.fill();

    // Crisp 4-point spark star
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = inGoldSpark ? 2.2 : 1.8;
    ctx.beginPath();
    ctx.moveTo(hx - 7, hy);
    ctx.lineTo(hx + 7, hy);
    ctx.moveTo(hx, hy - 7);
    ctx.lineTo(hx, hy + 7);
    ctx.stroke();

    if (d.advantage === 'upper') {
      ctx.font = '700 8.5px var(--font-mukta), sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.gold;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2.4;
      ctx.strokeText('▲ UPPER', hx, hy - sparkRadius - 4);
      ctx.fillText('▲ UPPER', hx, hy - sparkRadius - 4);
    }
    ctx.restore();
  }

  // 10b) Visual "CROSS HERE" guide on nearest rival string when not yet in a duel
  if (state.duels.length === 0 && state.outcome === 'none' && !state.player.cut) {
    const aim = nearestLine(state);
    if (aim) {
      const {x: gx, y: gy} = aim;
      const pulseR = reducedMotion ? 13 : 13 + Math.sin(t * 5) * 2.2;
      const distPlayerToGuide = Math.hypot(state.player.x - gx, state.player.y - gy);
      ctx.save();
      ctx.translate(gx, gy);
      ctx.scale(1, aspectCorrection(ctx));
      ctx.translate(-gx, -gy);
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = PALETTE.paper;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(gx, gy, pulseR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      if ((state.level.id === 1 || state.time < 6) && distPlayerToGuide > 44) {
        ctx.font = '700 10px var(--font-mukta), sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = PALETTE.ink;
        ctx.strokeText('CROSS HERE', gx, gy - pulseR - 5);
        ctx.fillStyle = PALETTE.gold;
        ctx.fillText('CROSS HERE', gx, gy - pulseR - 5);
      }
      ctx.restore();
    }
  }

  // 11) Kites (rivals first, then player kite + tactical stance labels + catchable halo)
  for (const r of state.rivals) {
    if (r.alpha <= 0.02) continue;
    const rivalAura =
      !r.alive && r.cut && r.catchable && !r.caught
        ? 'catchable'
        : r.tactic === 'windup' || r.tactic === 'pulling'
          ? 'warn'
          : r.tactic === 'exposed'
            ? 'exposed'
            : 'none';
    drawPatangKite(
      ctx,
      r,
      r.spec.color,
      false,
      t,
      reducedMotion,
      r.spec.spriteKey || `kite-rival-${r.index + 1}.webp`,
      r.pattern,
      rivalAura,
    );
    if (!r.alive && r.cut && r.catchable && !r.caught && r.y < 360) {
      ctx.save();
      ctx.font = '700 9.5px var(--font-mukta), sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.gold;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2.8;
      const lbl = 'CATCH! +15%';
      ctx.strokeText(lbl, r.x, clamp(r.y - 25, 18, 350));
      ctx.fillText(lbl, r.x, clamp(r.y - 25, 18, 350));
      ctx.restore();
    } else if (r.alive && (activeRivalSet.has(r.index) || r.s < r.maxS || r.tactic === 'windup' || r.tactic === 'exposed')) {
      const ratio = clamp(r.s / Math.max(1, r.maxS), 0, 1);
      const bx = clamp(r.x - 17, 12, W - 46);
      const by = clamp(r.y - 31, 12, 320);
      ctx.fillStyle = PALETTE.paper;
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1.6;
      drawRoundedRect(ctx, bx, by, 34, 6, 3);
      ctx.fill();
      ctx.fillStyle = r.tactic === 'exposed' ? '#0ea5e9' : activeRivalSet.has(r.index) ? PALETTE.chili : r.spec.color;
      drawRoundedRect(ctx, bx + 1, by + 1, Math.max(2, 32 * ratio), 4, 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.ink;
      drawRoundedRect(ctx, bx, by, 34, 6, 3);
      ctx.stroke();

      if (r.tactic === 'windup') {
        ctx.save();
        ctx.font = '700 9px var(--font-mukta), sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = PALETTE.paper;
        ctx.strokeText('PULLING!', r.x, by - 4);
        ctx.fillStyle = PALETTE.chili;
        ctx.fillText('PULLING!', r.x, by - 4);
        ctx.restore();
      } else if (r.tactic === 'exposed') {
        ctx.save();
        ctx.font = '700 9px var(--font-mukta), sans-serif';
        ctx.textAlign = 'center';
        ctx.lineWidth = 2.6;
        ctx.strokeStyle = PALETTE.ink;
        ctx.strokeText('EXPOSED 1.6x!', r.x, by - 4);
        ctx.fillStyle = '#38bdf8';
        ctx.fillText('EXPOSED 1.6x!', r.x, by - 4);
        ctx.restore();
      }
    }
  }
  if (state.player.alpha > 0.02) {
    const pAura = state.dashTimer > 0 ? 'slash' : state.dheelActive ? 'dheel' : 'none';
    drawPatangKite(
      ctx,
      state.player,
      KITE_PATTERNS[state.kitePattern]?.primary ?? PATANG_CONFIG.PALETTE.chili,
      true,
      t,
      reducedMotion,
      'kite-player.webp',
      state.kitePattern,
      pAura,
    );
    // Subtle YOU badge for early orientation
    if (state.time < 3.5 && !state.player.cut && state.duels.length === 0) {
      ctx.save();
      ctx.font = '700 9.5px var(--font-mukta), sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.ink;
      drawRoundedRect(ctx, state.player.x - 15, state.player.y - 34, 30, 13, 6);
      ctx.fill();
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText('YOU', state.player.x, state.player.y - 24.5);
      ctx.restore();
    }
  }

  // 11b) Subtle Steering Wind Lead Reticle (when guiding kite in open flight)
  if (
    state.outcome === 'none' &&
    !state.player.cut &&
    state.duels.length === 0 && Math.hypot(state.target.x - state.player.x, state.target.y - state.player.y) > 30
  ) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 250, 240, 0.55)';
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(state.player.x, state.player.y);
    ctx.lineTo(state.target.x, state.target.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255, 207, 77, 0.25)';
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(state.target.x, state.target.y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 11c) Drifting Thermal Breeze Ring (+12% string recovery)
  drawThermalGust(ctx, state, reducedMotion);

  // 12) Timing gauge
  drawTimingGauge(ctx, state);

  // 13) Particles (confetti, spark bursts, severed cotton ribbons)
  for (const pt of state.particles) {
    const a = clamp(pt.life / pt.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(pt.x, pt.y);
    ctx.rotate(pt.rot);
    ctx.fillStyle = pt.color;
    if (pt.kind === 'confetti') {
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 1;
      ctx.fillRect(-pt.size, -pt.size * 0.55, pt.size * 2, pt.size * 1.1);
      ctx.strokeRect(-pt.size, -pt.size * 0.55, pt.size * 2, pt.size * 1.1);
    } else if (pt.kind === 'string') {
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.quadraticCurveTo(0, -3.5, 5, 0);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 14) Pops / words
  for (const w of state.words) {
    const a = clamp(w.life / w.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = Math.min(1, a * 1.4);
    const width = Math.min(258, w.text.length * 11) * w.scale;
    const x = clamp(w.x, width / 2 + 6, W - width / 2 - 6);
    const y = clamp(w.y - 25, 47, 290);
    ctx.translate(x, y);
    ctx.scale(w.scale, w.scale * aspectCorrection(ctx));
    ctx.font = 'bold 15px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4;
    ctx.strokeStyle = PALETTE.ink;
    ctx.strokeText(w.text, 0, 0, width / w.scale);
    ctx.fillStyle = w.color;
    ctx.fillText(w.text, 0, 0, width / w.scale);
    ctx.restore();
  }

  ctx.restore();

  // 15) Pre-baked warm wash + vignette + paper grain + optional gold flash
  const overlay = getOverlayCanvas();
  if (overlay) {
    ctx.drawImage(overlay, 0, 0, W, H);
  }

  if (!reducedMotion && state.flashTimer > 0) {
    const fa = clamp(state.flashTimer / 0.26, 0, 1) * 0.22;
    ctx.fillStyle = `rgba(255,207,77,${fa})`;
    ctx.fillRect(0, 0, W, H);
  }
}
