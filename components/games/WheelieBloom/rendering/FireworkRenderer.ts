import { WHEELIE_CONFIG } from '@/lib/games/wheelie-bloom/config';
import type { ActiveBurst, FireworkRocket, ShockwaveRing } from '@/lib/games/wheelie-bloom/types';
import { worldToScreenX, worldToScreenY, type CameraMetrics } from '../engine/Camera';
import type { GlowAtlas } from '../engine/GlowAtlas';
import type { ParticlePool } from '../engine/ParticlePool';
import { drawFourPointStar } from './StarRenderer';

/**
 * Renders the vertical rising comet trail matching the RELEASE panel in the reference poster!
 */
export function renderRockets(
  ctx: CanvasRenderingContext2D,
  cam: CameraMetrics,
  bikeWorldX: number,
  rockets: FireworkRocket[],
  glows: GlowAtlas,
): void {
  const C = WHEELIE_CONFIG.COLORS;
  const s = cam.scale;

  for (const r of rockets) {
    const sx = worldToScreenX(cam, r.wx, bikeWorldX);
    const sy = worldToScreenY(cam, r.alt);
    if (sx < -80 || sx > cam.width + 80) continue;

    // Tapered golden comet tail streaming back to the asphalt launch origin
    if (r.trail.length > 1) {
      ctx.save();
      for (let i = 1; i < r.trail.length; i++) {
        const prev = r.trail[i - 1];
        const curr = r.trail[i];
        const t = i / r.trail.length;
        const x0 = worldToScreenX(cam, prev.wx, bikeWorldX);
        const y0 = worldToScreenY(cam, prev.alt);
        const x1 = worldToScreenX(cam, curr.wx, bikeWorldX);
        const y1 = worldToScreenY(cam, curr.alt);
        ctx.strokeStyle = i % 3 === 0 ? C.cream : r.primaryColor;
        ctx.globalAlpha = Math.min(0.95, t * 0.92);
        ctx.lineWidth = Math.max(1.2, (1.2 + t * 3.8) * s);
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();

        // Crisp screen-print golden dotted sparks hugging the vertical trail
        if (i % 2 === 0 && t > 0.12) {
          ctx.fillStyle = C.gold;
          ctx.beginPath();
          ctx.arc(x1 + ((i % 4 === 0 ? 1 : -1) * 3.2 * s * t), y1, (1.1 + t * 1.1) * s, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // Bright shell head & anticipation swell right before detonation
    const headR = (r.anticipating ? 7.8 : 4.6) * s;
    const gSize = headR * 6.5;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(glows.gold, sx - gSize * 0.5, sy - gSize * 0.5, gSize, gSize);
    ctx.restore();

    ctx.fillStyle = C.cream;
    ctx.beginPath();
    ctx.arc(sx, sy, headR, 0, Math.PI * 2);
    ctx.fill();
  }
}

/**
 * Draws iconic retro screen-printed tapered wedge-ray starburst fireworks
 * closely matching the CHAIN! panel (golden chrysanthemum, coral burst, turquoise bloom, etc.)!
 */
export function renderBursts(
  ctx: CanvasRenderingContext2D,
  cam: CameraMetrics,
  bikeWorldX: number,
  bursts: ActiveBurst[],
  shockwaves: ShockwaveRing[],
  glows: GlowAtlas,
): void {
  const C = WHEELIE_CONFIG.COLORS;
  const s = cam.scale;

  // Expanding thin crisp shockwave rings
  for (const sw of shockwaves) {
    const sx = worldToScreenX(cam, sw.wx, bikeWorldX);
    const sy = worldToScreenY(cam, sw.alt);
    const u = sw.age / sw.duration;
    if (u >= 1) continue;
    // Flat asphalt impact ring stays crisp; sky rings dissolve quickly so wedge rays stay poster-clean!
    if (!sw.flatRoad && u > 0.52) continue;
    const fadeU = sw.flatRoad ? u : u / 0.52;
    const alpha = (1 - fadeU) * (1 - fadeU) * (sw.flatRoad ? 0.85 : 0.42);
    ctx.save();
    ctx.strokeStyle = sw.color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = Math.max(1.2, (2.6 * (1 - fadeU) + 0.6) * s);
    ctx.beginPath();
    if (sw.flatRoad) {
      ctx.ellipse(sx, sy, sw.maxRadius * u * s, sw.maxRadius * u * s * 0.22, 0, 0, Math.PI * 2);
    } else {
      ctx.arc(sx, sy, sw.maxRadius * (0.18 + u * 0.92) * s, 0, Math.PI * 2);
    }
    ctx.stroke();
    ctx.restore();
  }

  for (const b of bursts) {
    const sx = worldToScreenX(cam, b.wx, bikeWorldX);
    if (sx < -220 || sx > cam.width + 220) continue;
    const sy = worldToScreenY(cam, b.alt);
    const u = Math.min(1, b.age / b.duration);

    // Fast punchy bloom out, graceful fade + slight droop
    const expand = 1 - Math.pow(1 - u, 3.2);
    const fade = u < 0.62 ? 1 : Math.max(0, 1 - (u - 0.62) / 0.38);
    const droop = b.pattern === 'palm' || b.pattern === 'golden-rain' ? u * u * 26 * s : u * u * 9 * s;
    const outerR = b.maxRadius * (0.26 + expand * 0.78) * s;
    const innerR = outerR * (0.06 + u * 0.22);

    ctx.save();
    ctx.translate(sx, sy + droop * 0.2);

    // Subtle atmospheric radial flash behind starburst
    const glowSprite =
      b.pattern === 'coral'
        ? glows.coral
        : b.pattern === 'turquoise'
          ? glows.turquoise
          : glows.gold;
    const gSize = outerR * 2.25;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = fade * (u < 0.18 ? 0.6 : 0.28);
    ctx.drawImage(glowSprite, -gSize * 0.5, -gSize * 0.5, gSize, gSize);
    ctx.restore();

    ctx.globalAlpha = fade;

    // 1. Primary bold tapered wedge rays (exact visual signature of CHAIN! panel!)
    const rays = b.rayCount;
    for (let i = 0; i < rays; i++) {
      const aBase = b.rotation + (i / rays) * Math.PI * 2;
      const twist = b.pattern === 'spiral' ? expand * 0.55 : 0;
      const a = aBase + twist;
      const lenMod = i % 2 === 0 ? 1.12 : i % 3 === 0 ? 0.72 : 0.92;
      const r0 = innerR * (i % 2 === 0 ? 0.55 : 1.05);
      const r1 = outerR * lenMod;
      const halfW = (b.pattern === 'palm' ? 4.4 : 2.35) * s * (1 - u * 0.35);

      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const px = -sin * halfW;
      const py = cos * halfW;

      let rayCol = b.primaryColor;
      if (b.pattern === 'rainbow') {
        rayCol = C.rainbow[i % C.rainbow.length];
      } else if (i % 3 === 0 && b.pattern !== 'chrysanthemum') {
        rayCol = b.secondaryColor;
      }

      ctx.fillStyle = rayCol;
      ctx.beginPath();
      ctx.moveTo(cos * r0, sin * r0);
      ctx.lineTo(cos * (r0 + (r1 - r0) * 0.86) + px, sin * (r0 + (r1 - r0) * 0.86) + py);
      ctx.lineTo(cos * r1, sin * r1);
      ctx.lineTo(cos * (r0 + (r1 - r0) * 0.86) - px, sin * (r0 + (r1 - r0) * 0.86) - py);
      ctx.closePath();
      ctx.fill();
    }

    // 2. Secondary crisp inner accent ring for double-ring & golden chrysanthemum bursts
    if (b.pattern === 'double-ring' || b.pattern === 'chrysanthemum' || b.pattern === 'rainbow') {
      const innerCount = Math.floor(rays * 0.65);
      const rIn0 = outerR * 0.08;
      const rIn1 = outerR * 0.56;
      const wIn = 2.0 * s * (1 - u * 0.3);
      ctx.fillStyle = b.pattern === 'double-ring' ? b.secondaryColor : C.cream;
      for (let i = 0; i < innerCount; i++) {
        const a = b.rotation + ((i + 0.5) / innerCount) * Math.PI * 2;
        const cos = Math.cos(a);
        const sin = Math.sin(a);
        ctx.beginPath();
        ctx.moveTo(cos * rIn0, sin * rIn0);
        ctx.lineTo(cos * rIn1 + -sin * wIn, sin * rIn1 + cos * wIn);
        ctx.lineTo(cos * (rIn1 + 4 * s), sin * (rIn1 + 4 * s));
        ctx.lineTo(cos * rIn1 - -sin * wIn, sin * rIn1 - cos * wIn);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 3. Hot glowing center core & crisp cream flash on early detonation
    const coreR = (b.isPerfect ? 10 : 7) * s * (1 - u * 0.68);
    if (coreR > 0.6) {
      ctx.fillStyle = C.cream;
      ctx.beginPath();
      ctx.arc(0, 0, coreR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 4. Tiny fluttering golden 4-point perimeter sparkles around mature burst
    if (u > 0.2 && u < 0.92) {
      const sparkR = outerR * 1.07;
      for (let i = 0; i < 6; i++) {
        const a = b.rotation * 1.7 + (i / 6) * Math.PI * 2;
        drawFourPointStar(
          ctx,
          Math.cos(a) * sparkR,
          Math.sin(a) * sparkR,
          (4.2 - u * 1.8) * s,
          0.26,
          i % 2 === 0 ? C.cream : b.primaryColor,
          a,
        );
      }
    }

    ctx.restore();
  }
}

export function renderParticles(
  ctx: CanvasRenderingContext2D,
  cam: CameraMetrics,
  bikeWorldX: number,
  pool: ParticlePool,
): void {
  const s = cam.scale;
  for (let i = 0; i < pool.items.length; i++) {
    const p = pool.items[i];
    if (!p.active) continue;
    const sx = worldToScreenX(cam, p.wx, bikeWorldX);
    if (sx < -24 || sx > cam.width + 24) continue;
    const sy = worldToScreenY(cam, p.alt);
    const u = p.age / p.life;
    const alpha = Math.max(0, 1 - u * u);

    ctx.globalAlpha = alpha;
    if (p.kind === 'star4') {
      drawFourPointStar(ctx, sx, sy, p.size * (1 - u * 0.45) * s, 0.26, p.color, p.rotation);
    } else if (p.kind === 'streak') {
      const len = p.size * (1 - u * 0.5) * s;
      const spd = Math.hypot(p.vx, p.vy) || 1;
      const dx = (p.vx / spd) * len;
      const dy = -(p.vy / spd) * len;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.2, 2.2 * (1 - u * 0.4) * s);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - dx, sy - dy);
      ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1, p.size * (1 - u * 0.5) * s), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
