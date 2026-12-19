import { WHEELIE_CONFIG } from '@/lib/games/wheelie-bloom/config';
import { routes } from '@/lib/games/wheelie-bloom/career';
import { drawRoute } from './Routes';
import type { DynamicLight } from '@/lib/games/wheelie-bloom/types';
import { worldToScreenX, type CameraMetrics } from '../engine/Camera';

interface AmbientStar {
  nx: number; // 0..1 normalized screen X
  ny: number; // 0..1 normalized sky Y
  r: number;
  alpha: number;
  phase: number;
}

/**
 * Retro screen-print midnight city renderer closely matching the uploaded reference poster:
 * - Deep midnight sky with tiny sparse decorative stars (never confused with 4-point targets)
 * - Warm coral-salmon sunset horizon ribbon with stylized crimson streaks
 * - Pre-rendered seamless tileable parallax citystrips featuring onion domes, spires & lit 2x2 windows
 * - Crisp dark asphalt road with scrolling cream dashed lines & subtle firework rim illumination
 */
export class BackgroundRenderer {
  private farStrip: HTMLCanvasElement | null = null;
  private nearStrip: HTMLCanvasElement | null = null;
  private sunsetStrip: HTMLCanvasElement | null = null;
  private readonly farTileW = 920;
  private readonly nearTileW = 860;
  private readonly sunsetTileW = 960;
  private readonly stripH = 260;
  private readonly ambientStars: AmbientStar[] = [];

  constructor() {
    // Deterministic decorative pinprick stars kept very subtle
    let seed = 918273;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    for (let i = 0; i < 42; i++) {
      this.ambientStars.push({
        nx: rand(),
        ny: 0.04 + rand() * 0.62,
        r: rand() < 0.78 ? 1.1 : 1.75,
        alpha: 0.16 + rand() * 0.28,
        phase: rand() * Math.PI * 2,
      });
    }
  }

  private ensureStrips(): void {
    if (this.farStrip && this.nearStrip && this.sunsetStrip) return;
    this.sunsetStrip = this.buildSunsetStrip();
    this.farStrip = this.buildFarCityStrip();
    this.nearStrip = this.buildNearCityStrip();
  }

  private buildSunsetStrip(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = this.sunsetTileW;
    c.height = 175;
    const ctx = c.getContext('2d')!;

    // Rich vibrant coral-salmon sunset ribbon rising boldly behind domed skyline (matching poster!)
    const grad = ctx.createLinearGradient(0, 12, 0, 175);
    grad.addColorStop(0, '#FA8572');
    grad.addColorStop(0.45, '#F2645A');
    grad.addColorStop(1, '#CC4346');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 18, this.sunsetTileW, 157);

    // Stylized flat screen-printed crimson cloud streaks across the coral band
    ctx.fillStyle = '#D14547';
    const bands = [
      [0, 38, 185, 11],
      [215, 29, 240, 9],
      [485, 42, 195, 12],
      [710, 30, 210, 10],
      [60, 68, 255, 14],
      [355, 72, 230, 12],
      [635, 64, 275, 14],
      [140, 98, 210, 11],
      [430, 104, 260, 12],
      [750, 95, 190, 11],
    ];
    for (const [x, y, w, h] of bands) {
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, h * 0.5);
      ctx.fill();
    }

    // Warm peach top atmospheric edge
    ctx.fillStyle = '#FFC0AE';
    ctx.globalAlpha = 0.5;
    const wisps = [
      [30, 18, 175, 5],
      [290, 18, 210, 5],
      [580, 18, 165, 5],
      [805, 18, 130, 5],
    ];
    for (const [x, y, w, h] of wisps) {
      ctx.fillRect(x, y, w, h);
    }
    ctx.globalAlpha = 1;
    return c;
  }

  private drawDomeBuilding(
    ctx: CanvasRenderingContext2D,
    x: number,
    w: number,
    baseH: number,
    domeR: number,
    color: string,
    hasLitWindows = false,
  ): void {
    const baseY = this.stripH;
    ctx.fillStyle = color;
    ctx.fillRect(x, baseY - baseH, w, baseH);
    // Pediment collar
    ctx.fillRect(x + w * 0.14, baseY - baseH - 12, w * 0.72, 14);
    // Classic rounded onion/civic dome matching reference skyline
    const cx = x + w * 0.5;
    const domeY = baseY - baseH - 12;
    ctx.beginPath();
    ctx.arc(cx, domeY, domeR, Math.PI, 0, false);
    ctx.fill();
    // Pointed finial spire
    ctx.fillRect(cx - 2, domeY - domeR - 18, 4, 20);
    ctx.beginPath();
    ctx.arc(cx, domeY - domeR - 19, 3, 0, Math.PI * 2);
    ctx.fill();

    if (hasLitWindows) {
      this.drawWindows(ctx, x + 8, baseY - baseH + 14, w - 16, baseH - 22, 12, 18, 0.35);
    }
  }

  private drawWindows(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    stepX: number,
    stepY: number,
    litProb: number,
  ): void {
    let seed = Math.floor(x * 31 + y * 17 + w * 7);
    const rand = () => {
      seed = (seed * 1103515245 + 12345) >>> 0;
      return seed / 4294967296;
    };
    for (let py = y; py + 12 < y + h; py += stepY) {
      for (let px = x; px + 10 < x + w; px += stepX) {
        if (rand() > litProb) continue;
        const warm = rand() < 0.35;
        ctx.fillStyle = warm ? WHEELIE_CONFIG.COLORS.windowWarm : WHEELIE_CONFIG.COLORS.windowLit;
        // Crisp 2x2 retro paned window
        ctx.fillRect(px, py, 4, 5);
        ctx.fillRect(px + 5.5, py, 4, 5);
        ctx.fillRect(px, py + 6.5, 4, 5);
        ctx.fillRect(px + 5.5, py + 6.5, 4, 5);
      }
    }
  }

  private buildFarCityStrip(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = this.farTileW;
    c.height = this.stripH;
    const ctx = c.getContext('2d')!;
    const col = WHEELIE_CONFIG.COLORS.farCity;
    const baseY = this.stripH;

    // Rhythmic skyline alternating blocky flats, stepped towers, radio masts, and classic domes
    const blocks: Array<{ x: number; w: number; h: number; cap?: 'step' | 'mast' | 'tank' }> = [
      { x: 0, w: 68, h: 72 },
      { x: 64, w: 54, h: 98, cap: 'mast' },
      { x: 114, w: 66, h: 64 },
      { x: 256, w: 72, h: 108, cap: 'step' },
      { x: 324, w: 56, h: 78, cap: 'tank' },
      { x: 376, w: 80, h: 92 },
      { x: 548, w: 64, h: 114, cap: 'step' },
      { x: 608, w: 76, h: 74 },
      { x: 680, w: 58, h: 102, cap: 'mast' },
      { x: 822, w: 98, h: 80 },
    ];

    ctx.fillStyle = col;
    for (const b of blocks) {
      ctx.fillRect(b.x, baseY - b.h, b.w, b.h);
      if (b.cap === 'step') {
        ctx.fillRect(b.x + 12, baseY - b.h - 14, b.w - 24, 15);
        ctx.fillRect(b.x + b.w * 0.5 - 2, baseY - b.h - 32, 4, 19);
      } else if (b.cap === 'mast') {
        ctx.fillRect(b.x + b.w * 0.35, baseY - b.h - 26, 3, 27);
        ctx.fillRect(b.x + b.w * 0.65, baseY - b.h - 18, 2, 19);
      } else if (b.cap === 'tank') {
        ctx.fillRect(b.x + 14, baseY - b.h - 18, 22, 12);
        ctx.fillRect(b.x + 17, baseY - b.h - 6, 3, 7);
        ctx.fillRect(b.x + 30, baseY - b.h - 6, 3, 7);
      }
    }

    // Two signature domed silhouettes per tile
    this.drawDomeBuilding(ctx, 174, 86, 70, 28, col, false);
    this.drawDomeBuilding(ctx, 452, 98, 74, 31, col, false);
    this.drawDomeBuilding(ctx, 734, 92, 68, 26, col, false);

    return c;
  }

  private buildNearCityStrip(): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = this.nearTileW;
    c.height = this.stripH;
    const ctx = c.getContext('2d')!;
    const col = WHEELIE_CONFIG.COLORS.nearCity;
    const baseY = this.stripH;

    const buildings: Array<{ x: number; w: number; h: number; dome?: boolean; win?: boolean }> = [
      { x: 0, w: 72, h: 58, win: true },
      { x: 76, w: 62, h: 46 },
      { x: 142, w: 74, h: 74, win: true },
      { x: 222, w: 84, h: 54, dome: true, win: true },
      { x: 312, w: 58, h: 62 },
      { x: 374, w: 94, h: 50, win: true },
      { x: 472, w: 66, h: 76, win: true },
      { x: 544, w: 76, h: 44 },
      { x: 626, w: 88, h: 58, dome: true, win: true },
      { x: 720, w: 72, h: 70, win: true },
      { x: 796, w: 64, h: 48 },
    ];

    for (const b of buildings) {
      if (b.dome) {
        this.drawDomeBuilding(ctx, b.x, b.w, b.h, Math.min(26, b.w * 0.3), col, Boolean(b.win));
      } else {
        ctx.fillStyle = col;
        ctx.fillRect(b.x, baseY - b.h, b.w, b.h);
        // Subtle rooftop railing parapet
        ctx.fillRect(b.x - 1, baseY - b.h - 4, b.w + 2, 4);
        if (b.win) {
          this.drawWindows(ctx, b.x + 10, baseY - b.h + 14, b.w - 20, b.h - 18, 16, 20, 0.28);
        }
      }
    }

    return c;
  }

  public render(
    ctx: CanvasRenderingContext2D,
    cam: CameraMetrics,
    bikeWorldX: number,
    timeSec: number,
    lights: DynamicLight[],
    reducedMotion: boolean,
    route = 0,
  ): void {
    this.ensureStrips();
    const { width, height, roadY, scale } = cam;

    // 1. Deep midnight sky
    const skyGrad = ctx.createLinearGradient(0, 0, 0, roadY);
    skyGrad.addColorStop(0, routes[route].sky);
    skyGrad.addColorStop(0.55, route ? routes[route].sky : WHEELIE_CONFIG.COLORS.skyMid);
    skyGrad.addColorStop(1, routes[route].horizon);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, width, roadY);

    // 2. Sparse decorative distant pinpricks (strictly tiny circles!)
    for (const st of this.ambientStars) {
      const twinkle = reducedMotion ? 1 : 0.78 + Math.sin(timeSec * 1.9 + st.phase) * 0.22;
      ctx.globalAlpha = st.alpha * twinkle;
      ctx.fillStyle = '#DCE8FF';
      ctx.beginPath();
      ctx.arc(st.nx * width, st.ny * roadY, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Scale skyline proportionally to camera so domes hug the road crisply across mobile/desktop
    const cityScale = Math.max(0.62, Math.min(1.18, scale * 0.92));

    // 3. Coral-salmon sunset horizon ribbon behind city silhouettes (exact poster landmark!)
    if (route) drawRoute(ctx, cam, route, bikeWorldX);
    if (this.sunsetStrip && route === 0) {
      const sw = this.sunsetTileW * cityScale;
      const sh = this.sunsetStrip.height * cityScale * 0.88;
      const scroll = ((bikeWorldX * 0.08 * scale) % sw + sw) % sw;
      const topY = roadY - sh + 28 * cityScale;
      for (let x = -scroll; x < width + sw; x += sw) {
        ctx.drawImage(this.sunsetStrip, x, topY, sw + 1, sh);
      }
    }

    // 4. Far parallax city silhouettes (onion domes, stepped towers)
    if (this.farStrip && route < 2) {
      const fw = this.farTileW * cityScale;
      const fh = this.stripH * cityScale;
      const scroll = ((bikeWorldX * 0.16 * scale) % fw + fw) % fw;
      const topY = roadY - fh;
      for (let x = -scroll; x < width + fw; x += fw) {
        ctx.drawImage(this.farStrip, x, topY, fw + 1, fh);
      }
    }

    // 5. Near parallax city silhouettes with warm golden 2x2 windows
    if (this.nearStrip && route < 2) {
      const nw = this.nearTileW * cityScale;
      const nh = this.stripH * cityScale;
      const scroll = ((bikeWorldX * 0.34 * scale) % nw + nw) % nw;
      const topY = roadY - nh;
      for (let x = -scroll; x < width + nw; x += nw) {
        ctx.drawImage(this.nearStrip, x, topY, nw + 1, nh);
      }
    }

    // 6. Subtle dynamic skyline rim tint when fireworks pop nearby
    if (lights.length > 0 && !reducedMotion) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const l of lights) {
        const sx = worldToScreenX(cam, l.wx, bikeWorldX);
        const fade = Math.max(0, 1 - l.age / l.duration);
        const alpha = fade * fade * l.intensity * 0.22;
        if (alpha < 0.01) continue;
        const w = 180 * cityScale;
        const g = ctx.createRadialGradient(sx, roadY - 28 * cityScale, 4, sx, roadY - 12 * cityScale, w);
        g.addColorStop(0, l.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = alpha;
        ctx.fillStyle = g;
        ctx.fillRect(sx - w, roadY - w * 0.7, w * 2, w * 0.9);
      }
      ctx.restore();
    }

    // 7. Flat dark midnight asphalt road with horizon rule + scrolling cream dashed centerline
    ctx.fillStyle = WHEELIE_CONFIG.COLORS.roadBase;
    ctx.fillRect(0, roadY, width, height - roadY);

    ctx.fillStyle = WHEELIE_CONFIG.COLORS.roadTopEdge;
    ctx.fillRect(0, roadY, width, Math.max(1.5, 2 * cityScale));

    // Crisp cream-white dashed road line matching reference poster
    const dashLen = 36 * scale;
    const dashGap = 44 * scale;
    const period = dashLen + dashGap;
    const dashH = Math.max(3, Math.round(4.5 * scale));
    const dashY = Math.round(roadY + Math.min(height - roadY - dashH - 4, 24 * scale));
    const offset = ((bikeWorldX * scale) % period + period) % period;
    ctx.fillStyle = WHEELIE_CONFIG.COLORS.roadDash;
    for (let x = -offset; x < width + period; x += period) {
      ctx.fillRect(x, dashY, dashLen, dashH);
    }

    // Subtle colored reflection ellipse across the road beneath active firework blasts
    if (lights.length > 0 && !reducedMotion) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const l of lights) {
        const sx = worldToScreenX(cam, l.wx, bikeWorldX);
        const fade = Math.max(0, 1 - l.age / l.duration);
        const alpha = fade * l.intensity * 0.14;
        if (alpha < 0.01) continue;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = l.color;
        ctx.beginPath();
        ctx.ellipse(sx, dashY + 2, 78 * scale, 10 * scale, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
