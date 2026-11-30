// Void Feast — Canvas 2D City, Sinkhole & FX Renderer
// Uses offscreen pre-rendered sprites; respects prefers-reduced-motion & adaptive perf fallback.

import {
  VOID_FEAST_CONFIG,
  type ColorIndex,
  type ItemKind,
} from './config';
import type { VoidFeastSpriteCache } from './sprites';

export interface CityItem {
  id: number;
  kind: ItemKind;
  colorIndex: ColorIndex;
  x: number;
  y: number;
  r: number;
  golden?: boolean;
  swallowTimer?: number; // 0..0.2s when being swallowed
  swallowStartX?: number;
  swallowStartY?: number;
}

export interface CityBomb {
  id: number;
  x: number;
  y: number;
  r: number;
  nearCandidate?: boolean;
  nearMissed?: boolean;
}

export interface FeastParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface RingPulseFx {
  x: number;
  y: number;
  rStart: number;
  rEnd: number;
  color: string;
  life: number;
  maxLife: number;
}

export interface FloatingPopText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface VoidRenderState {
  items: CityItem[];
  swallowing: CityItem[];
  bombs: CityBomb[];
  particles: FeastParticle[];
  rings: RingPulseFx[];
  pops: FloatingPopText[];
  holeX: number;
  holeY: number;
  holeR: number;
  gulpTimer: number;
  redFlashAlpha: number;
  shakeTimer: number;
  pointerTargetX: number | null;
  pointerTargetY: number | null;
  timeSec: number;
  reducedMotion: boolean;
  lowPerfMode: boolean;
}

function drawItemSprite(
  ctx: CanvasRenderingContext2D,
  cache: VoidFeastSpriteCache,
  item: CityItem,
  x: number,
  y: number,
  scale: number,
  alpha: number,
  timeSec: number,
  lowPerf: boolean
) {
  ctx.save();
  ctx.globalAlpha = alpha;

  const sprite = item.golden
    ? cache.goldenFeast
    : cache.items[item.kind][item.colorIndex];
  // Visual diameter maps item radius (~2.4x for clean crisp read vs hit radius)
  const drawSize = item.r * 2.38 * scale;

  if (item.golden && !lowPerf) {
    const pulse = 1 + Math.sin(timeSec * 6) * 0.08;
    ctx.drawImage(
      sprite,
      x - (drawSize * pulse) / 2,
      y - (drawSize * pulse) / 2,
      drawSize * pulse,
      drawSize * pulse
    );
  } else {
    ctx.drawImage(sprite, x - drawSize / 2, y - drawSize / 2, drawSize, drawSize);
  }

  ctx.restore();
}

export function renderVoidFeastScene(
  ctx: CanvasRenderingContext2D,
  canvasWidthPx: number,
  canvasHeightPx: number,
  state: VoidRenderState,
  cache: VoidFeastSpriteCache
): void {
  const { width: worldW, height: worldH } = VOID_FEAST_CONFIG.WORLD;

  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvasWidthPx, canvasHeightPx);

  // Map logical 360x520 world cleanly onto physical canvas pixel dimensions
  const scaleX = canvasWidthPx / worldW;
  const scaleY = canvasHeightPx / worldH;
  ctx.scale(scaleX, scaleY);

  // Optional screen shake (disabled for prefers-reduced-motion)
  if (!state.reducedMotion && state.shakeTimer > 0) {
    const mag = 4.5 * Math.min(1, state.shakeTimer / 0.25);
    const dx = Math.sin(state.timeSec * 90) * mag;
    const dy = Math.cos(state.timeSec * 110) * mag;
    ctx.translate(dx, dy);
  }

  // 1. Static ground (or optional bg.webp underneath road lines)
  if (cache.customBgLoaded && cache.customBgImage) {
    ctx.drawImage(cache.customBgImage, 0, 0, worldW, worldH);
  } else {
    ctx.drawImage(cache.cityGround, 0, 0, worldW, worldH);
  }

  // Partition items: edible drawn BELOW hole, oversize drawn OVER hole
  const edibleThreshold = state.holeR / VOID_FEAST_CONFIG.PHYSICS.edibleRadiusRatio;
  const belowHole: CityItem[] = [];
  const aboveHole: CityItem[] = [];

  for (let i = 0; i < state.items.length; i++) {
    const it = state.items[i];
    if (it.r <= edibleThreshold) {
      belowHole.push(it);
    } else {
      aboveHole.push(it);
    }
  }

  // 2. Edible items (drawn under hole)
  for (let i = 0; i < belowHole.length; i++) {
    const it = belowHole[i];
    drawItemSprite(ctx, cache, it, it.x, it.y, 1, 1, state.timeSec, state.lowPerfMode);
  }

  // 3. Swallowing shrink/slide animations
  for (let i = 0; i < state.swallowing.length; i++) {
    const sw = state.swallowing[i];
    const duration = VOID_FEAST_CONFIG.GAMEPLAY.swallowDurationSec;
    const elapsed = Math.min(duration, sw.swallowTimer || 0);
    const t = elapsed / duration;
    const sx = (sw.swallowStartX ?? sw.x) + (state.holeX - (sw.swallowStartX ?? sw.x)) * t;
    const sy = (sw.swallowStartY ?? sw.y) + (state.holeY - (sw.swallowStartY ?? sw.y)) * t;
    const sc = 1 - (1 - VOID_FEAST_CONFIG.GAMEPLAY.swallowMinScale) * t;
    const alpha = Math.max(0, 1 - t);
    drawItemSprite(ctx, cache, sw, sx, sy, sc, alpha, state.timeSec, state.lowPerfMode);
  }

  // 4. The Sinkhole itself (glow + deep black gradient + top-left arc)
  const gulpT =
    state.gulpTimer > 0
      ? Math.sin((state.gulpTimer / VOID_FEAST_CONFIG.GAMEPLAY.gulpDurationSec) * Math.PI)
      : 0;
  const drawHoleR =
    state.holeR * (1 + (VOID_FEAST_CONFIG.GAMEPLAY.gulpScale - 1) * gulpT);

  ctx.save();
  // Outer cyan halo
  if (!state.lowPerfMode) {
    const glow = ctx.createRadialGradient(
      state.holeX,
      state.holeY,
      drawHoleR * 0.88,
      state.holeX,
      state.holeY,
      drawHoleR * 1.24
    );
    glow.addColorStop(0, VOID_FEAST_CONFIG.COLORS.holeRingGlow);
    glow.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(state.holeX, state.holeY, drawHoleR * 1.24, 0, Math.PI * 2);
    ctx.fill();
  }

  // Cyan outer rim
  ctx.fillStyle = '#0ea5e9';
  ctx.beginPath();
  ctx.arc(state.holeX, state.holeY, drawHoleR + 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Deep void interior gradient
  const holeGrad = ctx.createRadialGradient(
    state.holeX,
    state.holeY + drawHoleR * 0.14,
    drawHoleR * 0.15,
    state.holeX,
    state.holeY,
    drawHoleR
  );
  holeGrad.addColorStop(0, '#02040d');
  holeGrad.addColorStop(0.75, '#070b22');
  holeGrad.addColorStop(1, '#112255');
  ctx.fillStyle = holeGrad;
  ctx.beginPath();
  ctx.arc(state.holeX, state.holeY, drawHoleR, 0, Math.PI * 2);
  ctx.fill();

  // Top-left specular highlight arc
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = Math.max(2, drawHoleR * 0.09);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(state.holeX, state.holeY, drawHoleR * 0.86, -Math.PI * 0.86, -Math.PI * 0.42);
  ctx.stroke();
  ctx.restore();

  // 5. Ring pulse effects on swallow
  for (let i = 0; i < state.rings.length; i++) {
    const ring = state.rings[i];
    const p = 1 - ring.life / ring.maxLife;
    const rad = ring.rStart + (ring.rEnd - ring.rStart) * p;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p) * 0.85;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = 3 * (1 - p * 0.6);
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 6. Bombs (blink faster within 70px of hole)
  for (let i = 0; i < state.bombs.length; i++) {
    const bomb = state.bombs[i];
    const dist = Math.hypot(bomb.x - state.holeX, bomb.y - state.holeY) - state.holeR;
    const nearWarn = dist <= VOID_FEAST_CONFIG.SCORING.bombWarnDistancePx;
    const blinkSpeed = nearWarn ? 16 : 4;
    const blinkOn = Math.sin(state.timeSec * blinkSpeed + bomb.id) > 0;
    const sprite = blinkOn ? cache.bombAlert : cache.bombNormal;
    const size = bomb.r * 2.95 * (nearWarn && blinkOn ? 1.08 : 1);

    if (nearWarn && !state.reducedMotion) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 59, 48, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bomb.x, bomb.y, bomb.r + 7 + (blinkOn ? 3 : 0), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.drawImage(sprite, bomb.x - size / 2, bomb.y - size / 2, size, size);
  }

  // 7. Oversize items drawn OVER the hole so player clearly sees what can't be eaten yet
  for (let i = 0; i < aboveHole.length; i++) {
    const it = aboveHole[i];
    drawItemSprite(ctx, cache, it, it.x, it.y, 1, 1, state.timeSec, state.lowPerfMode);
  }

  // 8. Dashed cyan silhouette ring ALWAYS drawn on top so hole remains visible beneath towers/houses
  ctx.save();
  ctx.strokeStyle = VOID_FEAST_CONFIG.COLORS.holeRingCyan;
  ctx.lineWidth = 2.5;
  ctx.setLineDash([7, 5]);
  ctx.lineDashOffset = state.reducedMotion ? 0 : -state.timeSec * 22;
  ctx.beginPath();
  ctx.arc(state.holeX, state.holeY, drawHoleR + 1.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Subtle pointer guide target dot while finger/mouse is held
  if (state.pointerTargetX !== null && state.pointerTargetY !== null) {
    ctx.save();
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(state.pointerTargetX, state.pointerTargetY, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 9. Swallow & Bomb particles
  const stepCap = state.lowPerfMode ? Math.ceil(state.particles.length / 2) : state.particles.length;
  for (let i = 0; i < stepCap; i++) {
    const pt = state.particles[i];
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.alpha);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 10. Floating score/callout pops
  for (let i = 0; i < state.pops.length; i++) {
    const pop = state.pops[i];
    const p = 1 - pop.life / pop.maxLife;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p * p);
    ctx.font = `900 ${Math.round(15 * pop.scale)}px var(--font-lilita-one), system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#09123a';
    ctx.strokeText(pop.text, pop.x, pop.y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
    ctx.restore();
  }

  // 11. Bomb red screen flash overlay
  if (state.redFlashAlpha > 0.01) {
    ctx.fillStyle = `rgba(255, 59, 48, ${Math.min(0.45, state.redFlashAlpha)})`;
    ctx.fillRect(0, 0, worldW, worldH);
  }

  ctx.restore();
}
