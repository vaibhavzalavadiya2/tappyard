import { WHEELIE_CONFIG } from '@/lib/games/wheelie-bloom/config';
import type { FloatingCallout } from '@/lib/games/wheelie-bloom/types';
import { worldToScreenX, worldToScreenY, type CameraMetrics } from '../engine/Camera';

/**
 * Renders slanted bold cream/gold arcade callouts (`5×`, `PERFECT!`, `+500`) right
 * beside firework explosions using self-hosted Barlow Condensed ExtraBold Italic!
 */
export function renderCallouts(
  ctx: CanvasRenderingContext2D,
  cam: CameraMetrics,
  bikeWorldX: number,
  callouts: FloatingCallout[],
  fontFamily: string,
): void {
  const s = cam.scale;
  for (const co of callouts) {
    const u = Math.min(1, co.age / co.duration);
    const sx = worldToScreenX(cam, co.wx, bikeWorldX);
    const sy = worldToScreenY(cam, co.alt) - u * 30 * s;
    const pop = u < 0.16 ? 0.65 + (u / 0.16) * 0.52 : u < 0.28 ? 1.17 - ((u - 0.16) / 0.12) * 0.17 : 1;
    const alpha = u < 0.65 ? 1 : Math.max(0, 1 - (u - 0.65) / 0.35);

    ctx.save();
    const inset = Math.min(102, cam.width * 0.26);
    ctx.translate(Math.max(inset, Math.min(cam.width - inset, sx)), Math.max(85, sy));
    ctx.globalAlpha = alpha;
    ctx.scale(pop, pop);

    const fontPx = Math.round(co.scale * Math.max(0.85, Math.min(1.4, s * 0.95)));
    ctx.font = `italic 800 ${fontPx}px ${fontFamily}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Crisp poster stroke + offset drop shadow for razor-sharp contrast over bright bursts
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;
    ctx.strokeStyle = WHEELIE_CONFIG.COLORS.skyTop;
    ctx.lineWidth = Math.max(4, fontPx * 0.19);
    ctx.strokeText(co.text, 0, 0);
    ctx.fillStyle = WHEELIE_CONFIG.COLORS.skyTop;
    ctx.fillText(co.text, 2.5, 3);

    ctx.fillStyle = co.color;
    ctx.fillText(co.text, 0, 0);

    if (co.subText) {
      const subPx = Math.max(15, Math.round(fontPx * 0.5));
      const subY = fontPx * 0.78;
      ctx.font = `italic 800 ${subPx}px ${fontFamily}`;
      ctx.lineWidth = Math.max(3, subPx * 0.22);
      ctx.strokeText(co.subText, 0, subY);
      ctx.fillStyle = WHEELIE_CONFIG.COLORS.skyTop;
      ctx.fillText(co.subText, 1.5, subY + 1.5);
      ctx.fillStyle = WHEELIE_CONFIG.COLORS.cream;
      ctx.fillText(co.subText, 0, subY);
    }

    ctx.restore();
  }
}

/**
 * Renders minimal diegetic HOLD / RELEASE cue inside the open sky during first tutorial shots.
 */
export function renderTutorialCue(
  ctx: CanvasRenderingContext2D,
  cam: CameraMetrics,
  tutorialStep: 0 | 1 | 2 | 3,
  isHolding: boolean,
  locked: boolean,
  fontFamily: string,
): void {
  if (tutorialStep >= 3) return;
  const label = locked ? 'RELEASE!' : isHolding ? 'AIM FOR GREEN' :
    tutorialStep === 2 ? 'HOLD TO LINK THE STARS' : 'HOLD TO WHEELIE';
  const y = cam.isCompactLandscape ? 68 : cam.height * (cam.isPortrait ? 0.3 : 0.17);
  const fontPx = Math.round(cam.isPortrait ? 26 : cam.isCompactLandscape ? 22 : 34);

  ctx.save();
  ctx.translate(cam.width * 0.5, y);
  if (cam.isCompactLandscape) ctx.translate(cam.width * 0.2, 0);
  ctx.font = `italic 800 ${fontPx}px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = WHEELIE_CONFIG.COLORS.skyTop;
  ctx.fillText(label, 2.5, 3);
  ctx.fillStyle = locked ? '#54ffaf' : WHEELIE_CONFIG.COLORS.cream;
  ctx.fillText(label, 0, 0);
  ctx.restore();
}

export function renderFever(ctx: CanvasRenderingContext2D, cam: CameraMetrics, time: number, calm: boolean) {
  ctx.save();
  const { roadY, bikeScreenX, width, scale } = cam;
  const glow = ctx.createLinearGradient(0, 0, 0, roadY);
  glow.addColorStop(0, 'rgba(90,22,154,.22)');
  glow.addColorStop(0.64, 'rgba(245,40,130,.06)');
  glow.addColorStop(1, 'rgba(253,106,40,.41)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, roadY);
  ctx.translate(bikeScreenX, roadY - 31 * scale);
  ctx.globalCompositeOperation = 'lighter';
  const colors = ['#ff3975', '#ffb743', '#54ffaf'];
  colors.forEach((color, index) => {
    const wave = calm ? 0 : Math.sin(time * 26 + index) * 8;
    const y = index * 5 * scale;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-14 * scale, y);
    ctx.lineTo(-bikeScreenX + (index * 22 + wave) * scale, y - 6 * scale);
    ctx.lineTo(-10 * scale, y + 5 * scale);
    ctx.fill();
  });
  ctx.restore();
}
