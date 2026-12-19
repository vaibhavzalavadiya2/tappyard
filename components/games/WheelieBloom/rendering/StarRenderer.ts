import { WHEELIE_CONFIG } from '@/lib/games/wheelie-bloom/config';
import type { BurstPrediction, StarEntity } from '@/lib/games/wheelie-bloom/types';
import { worldToScreenX, worldToScreenY, type CameraMetrics } from '../engine/Camera';
import type { GlowAtlas } from '../engine/GlowAtlas';

/**
 * Draws the signature concave 4-pointed star matching the reference poster.
 */
export function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerRatio = 0.27,
  color: string = WHEELIE_CONFIG.COLORS.gold,
  rotation = 0,
): void {
  const inner = outerR * innerRatio;
  ctx.save();
  ctx.translate(x, y);
  if (rotation !== 0) ctx.rotate(rotation);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -outerR);
  ctx.quadraticCurveTo(inner, -inner, outerR, 0);
  ctx.quadraticCurveTo(inner, inner, 0, outerR);
  ctx.quadraticCurveTo(-inner, inner, -outerR, 0);
  ctx.quadraticCurveTo(-inner, -inner, 0, -outerR);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function renderStarsAndPrediction(
  ctx: CanvasRenderingContext2D,
  cam: CameraMetrics,
  bikeWorldX: number,
  stars: StarEntity[],
  prediction: BurstPrediction | null,
  showPrediction: boolean,
  timeSec: number,
  glows: GlowAtlas,
  reducedMotion: boolean,
): void {
  const C = WHEELIE_CONFIG.COLORS;
  const scale = cam.scale;

  // 1. Subtle targeting guide & predicted explosion ring while HOLDing
  if (showPrediction && prediction) {
    const px = worldToScreenX(cam, prediction.impactX, bikeWorldX);
    const py = worldToScreenY(cam, prediction.burstAlt);
    const pr = prediction.burstRadius * scale;
    const hasHit = prediction.projectedChainCount > 0;

    ctx.save();
    // Delicate vertical dotted launch guide from road contact up to predicted burst
    ctx.strokeStyle = hasHit ? 'rgba(255, 211, 78, 0.36)' : 'rgba(255, 240, 197, 0.16)';
    ctx.lineWidth = Math.max(1.2, 1.8 * scale);
    ctx.setLineDash([4 * scale, 7 * scale]);
    ctx.beginPath();
    ctx.moveTo(px, cam.roadY - 6 * scale);
    ctx.lineTo(px, py + pr * 0.2);
    ctx.stroke();

    // Small ground impact tick on asphalt
    ctx.setLineDash([]);
    ctx.fillStyle = hasHit ? C.gold : 'rgba(255,240,197,0.45)';
    ctx.beginPath();
    ctx.ellipse(px, cam.roadY - 1, (hasHit ? 9 : 6) * scale, 2.5 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Solid lock and a distinct core for precision, also readable without colour.
    const lock = '#54ffaf';
    const lockPulse = hasHit && !reducedMotion ? 1 + Math.sin(timeSec * 14) * 0.035 : 1;
    ctx.strokeStyle = hasHit ? (prediction.projectedPerfect ? C.gold : lock) : C.gold;
    ctx.lineWidth = hasHit ? 3.2 : 2;
    ctx.setLineDash(hasHit ? [] : [7 * scale, 5 * scale]);
    ctx.beginPath();
    ctx.arc(px, py, pr * lockPulse, 0, Math.PI * 2);
    ctx.fillStyle = hasHit
      ? prediction.projectedPerfect
        ? 'rgba(255,211,78,0.16)'
        : 'rgba(54,245,162,0.14)'
      : 'rgba(255,211,78,0.04)';
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    if (hasHit) {
      const count = prediction.projectedChainCount;
      const tag = (prediction.projectedPerfect ? 'BULLSEYE' : 'LOCK') + ' · ' + count + (count > 1 ? ' STARS' : ' STAR');
      const size = cam.isCompactLandscape ? 11 : cam.isPortrait ? 13 : 15;
      ctx.font = 'bold ' + size + 'px system-ui';
      const w = ctx.measureText(tag).width + 18;
      // Clear the whole highlighted group, including stars beyond the burst ring.
      let top = py - pr;
      let bottom = py + pr;
      for (const star of stars) {
        if (!prediction.directStarIds.includes(star.id) && !prediction.chainStarIds.includes(star.id)) continue;
        const y = worldToScreenY(cam, star.alt);
        top = Math.min(top, y - star.radius * 1.7 * scale);
        bottom = Math.max(bottom, y + star.radius * 1.7 * scale);
      }
      const ty = top - 23 < 78 ? bottom + 21 : top - 23;
      const tx = Math.max(w / 2 + 4, px);
      ctx.beginPath();
      ctx.roundRect(tx - w / 2, ty - size, w, size * 2, size);
      ctx.fillStyle = prediction.projectedPerfect ? C.gold : lock;
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = C.skyTop;
      ctx.fillText(tag, tx, ty);
    }

    // Inner precision crosshair ring if aiming straight at a star!
    if (prediction.projectedPerfect) {
      ctx.strokeStyle = C.gold;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(px, py, prediction.perfectRadius * scale * 0.85, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Vivid chain connection lines previewing deterministic cascade
    if (hasHit && prediction.chainStarIds.length > 0) {
      const chainSet = new Set(prediction.chainStarIds);
      const activeSet = new Set(prediction.directStarIds);
      ctx.strokeStyle = prediction.projectedPerfect ? 'rgba(255, 224, 114, 0.9)' : 'rgba(84, 255, 175, 0.86)';
      ctx.lineWidth = Math.max(1.8, 2.3 * scale);
      ctx.setLineDash([5 * scale, 4 * scale]);
      for (const s of stars) {
        if (s.state !== 'alive') continue;
        if (!activeSet.has(s.id) && !chainSet.has(s.id)) continue;
        for (const t of stars) {
          if (t.state !== 'alive' || t.id <= s.id || t.formationId !== s.formationId) continue;
          if (!activeSet.has(t.id) && !chainSet.has(t.id)) continue;
          const d = Math.hypot(s.wx - t.wx, s.alt - t.alt);
          const reach = Math.max(s.chainRadius, t.chainRadius) + (prediction.projectedPerfect ? 14 : 0);
          if (d <= reach + Math.max(s.radius, t.radius)) {
            ctx.beginPath();
            ctx.moveTo(worldToScreenX(cam, s.wx, bikeWorldX), worldToScreenY(cam, s.alt));
            ctx.lineTo(worldToScreenX(cam, t.wx, bikeWorldX), worldToScreenY(cam, t.alt));
            ctx.stroke();
          }
        }
      }
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  // 2. Render interactive stars with distinct silhouettes per type
  const directSet = new Set(showPrediction && prediction ? prediction.directStarIds : []);
  const chainSet = new Set(showPrediction && prediction ? prediction.chainStarIds : []);

  for (const s of stars) {
    if (s.state !== 'alive' && s.state !== 'queued') continue;
    const sx = worldToScreenX(cam, s.wx, bikeWorldX);
    if (sx < -60 || sx > cam.width + 60) continue;
    const sy = worldToScreenY(cam, s.alt);

    const isDirect = directSet.has(s.id);
    const isChained = chainSet.has(s.id);
    const pulse = reducedMotion ? 1 : 0.94 + Math.sin(timeSec * 3.8 + s.bobPhase) * 0.08;
    const queuedBoost = s.state === 'queued' ? 1.24 : 1;
    const r = s.radius * scale * pulse * queuedBoost * (isDirect ? 1.15 : isChained ? 1.08 : 1);

    // Subtle soft glow halo from pre-rendered atlas (zero shadowBlur!)
    const glowSprite =
      s.type === 'white'
        ? glows.white
        : s.type === 'blue'
          ? glows.blue
          : s.type === 'rainbow'
            ? glows.coral
            : glows.gold;
    const haloSize = r * (isDirect ? 4.4 : isChained ? 3.8 : 3.0);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = s.state === 'queued' ? 0.72 : isDirect ? 0.56 : 0.34;
    ctx.drawImage(glowSprite, sx - haloSize * 0.5, sy - haloSize * 0.5, haloSize, haloSize);
    ctx.restore();

    // Blue Star: outer dashed chain-link ring clearly communicating wide blast radius
    if (s.type === 'blue') {
      ctx.save();
      ctx.strokeStyle = 'rgba(78, 191, 255, 0.55)';
      ctx.lineWidth = Math.max(1.2, 1.6 * scale);
      ctx.setLineDash([4 * scale, 4 * scale]);
      ctx.beginPath();
      ctx.arc(sx, sy, r * 1.48, timeSec * 0.7, timeSec * 0.7 + Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // In-range selection ring around targeted or chained stars
    if (isDirect || isChained) {
      ctx.save();
      ctx.strokeStyle = isDirect ? C.cream : C.gold;
      ctx.globalAlpha = isDirect ? 0.9 : 0.62;
      ctx.lineWidth = isDirect ? 2.1 : 1.5;
      ctx.beginPath();
      ctx.arc(sx, sy, r * 1.38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Star silhouette tailored to type (accessible shape + color distinction!)
    if (s.type === 'clock' || s.type === 'magnet' || s.type === 'blast' || s.type === 'diamond') {
      const color = { clock: '#5afe92', magnet: '#d58aff', blast: '#ff604e', diamond: '#63eaff' }[s.type];
      ctx.save();
      ctx.translate(sx, sy);
      ctx.scale(r, r);
      ctx.fillStyle = color;
      ctx.strokeStyle = C.skyTop;
      ctx.lineWidth = 0.16;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      if (s.type === 'diamond') {
        ctx.moveTo(-1, -0.3); ctx.lineTo(-0.52, -0.9); ctx.lineTo(0.52, -0.9);
        ctx.lineTo(1, -0.3); ctx.lineTo(0, 1.08); ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-1, -0.3); ctx.lineTo(1, -0.3);
        ctx.moveTo(-0.4, -0.3); ctx.lineTo(0, 1); ctx.lineTo(0.4, -0.3);
      } else {
        ctx.arc(0, 0, 1, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        if (s.type === 'clock') {
          ctx.moveTo(0, -0.62); ctx.lineTo(0, 0); ctx.lineTo(0.42, 0.25);
        } else if (s.type === 'magnet') {
          ctx.lineWidth = 0.32;
          ctx.moveTo(-0.46, -0.52); ctx.lineTo(-0.46, 0.04);
          ctx.arc(0, 0.04, 0.46, Math.PI, 0, true); ctx.lineTo(0.46, -0.52);
        } else {
          drawFourPointStar(ctx, 0, 0, 0.84, 0.35, C.cream, Math.PI / 4);
          drawFourPointStar(ctx, 0, 0, 0.8, 0.35, C.cream);
          ctx.beginPath();
        }
      }
      ctx.stroke();
      ctx.restore();
    } else if (s.type === 'white') {
      // Precision 8-point faceted diamond star
      drawFourPointStar(ctx, sx, sy, r * 1.05, 0.24, C.whiteStar, s.rotation);
      drawFourPointStar(ctx, sx, sy, r * 0.72, 0.24, C.cream, s.rotation + Math.PI * 0.25);
      drawFourPointStar(ctx, sx, sy, r * 0.32, 0.32, C.gold, s.rotation);
    } else if (s.type === 'blue') {
      drawFourPointStar(ctx, sx, sy, r * 1.05, 0.27, C.blueStar, s.rotation);
      drawFourPointStar(ctx, sx, sy, r * 0.45, 0.28, C.cream, s.rotation);
    } else if (s.type === 'rainbow') {
      const idx = Math.floor(timeSec * 5) % C.rainbow.length;
      drawFourPointStar(ctx, sx, sy, r * 1.15, 0.25, C.rainbow[idx], s.rotation);
      drawFourPointStar(
        ctx,
        sx,
        sy,
        r * 0.82,
        0.25,
        C.rainbow[(idx + 2) % C.rainbow.length],
        s.rotation + Math.PI * 0.25,
      );
      drawFourPointStar(ctx, sx, sy, r * 0.38, 0.3, C.cream, s.rotation);
    } else {
      // Iconic bright golden 4-pointed star matching reference poster verbatim!
      drawFourPointStar(ctx, sx, sy, r, 0.27, isDirect ? '#FFE57F' : C.gold, s.rotation);
      if (isDirect) {
        drawFourPointStar(ctx, sx, sy, r * 0.42, 0.28, C.cream, s.rotation);
      }
    }
  }
}
