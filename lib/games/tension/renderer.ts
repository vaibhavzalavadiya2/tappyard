// TENSION — Tactile Canvas 2D Renderer (360 x 640 Logical Arena)
// Soft rounded shapes, elastic material deformation, high-readability markings, zero visual clutter.

import { BALL_SPECS, TENSION_CONFIG } from './config';
import { clamp, getCaughtBallPosition, predictTrajectoryPoints } from './physics';
import type {
  RibbonState,
  TensionBall,
  TensionFloatingCallout,
  TensionParticle,
  TensionTarget,
} from './types';

export interface TensionVisualState {
  ribbon: RibbonState;
  ball: TensionBall | null;
  target: TensionTarget | null;
  particles: TensionParticle[];
  callouts: TensionFloatingCallout[];
  combo: number;
  timeSec: number;
  isPulling: boolean;
  dangerFlashTimer: number;
  screenShakeTimer: number;
  reducedMotion: boolean;
  showPullHint?: boolean;
  tutorialStep?: 1 | 2 | 3 | null;
}

function lerpChannel(a: number, b: number, t: number): number {
  return Math.round(a + (b - a) * t);
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const c = clamp(t, 0, 1);
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const r = lerpChannel((a >> 16) & 255, (b >> 16) & 255, c);
  const g = lerpChannel((a >> 8) & 255, (b >> 8) & 255, c);
  const bl = lerpChannel(a & 255, b & 255, c);
  return `rgb(${r}, ${g}, ${bl})`;
}

function drawArenaBackground(
  ctx: CanvasRenderingContext2D,
  state: TensionVisualState
): void {
  const { width: W, height: H, dangerFloorY } = TENSION_CONFIG.ARENA;
  ctx.fillStyle = TENSION_CONFIG.PALETTE.arena;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural dot grid
  ctx.fillStyle = TENSION_CONFIG.PALETTE.arenaGrid;
  for (let y = 32; y < H - 24; y += 32) {
    for (let x = 30; x < W; x += 32) {
      ctx.beginPath();
      ctx.arc(x, y, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Danger floor zone
  const dangerProximity =
    state.ball && state.ball.phase !== 'caught' && state.ball.y > TENSION_CONFIG.PHYSICS.nearMissThresholdY
      ? clamp((state.ball.y - TENSION_CONFIG.PHYSICS.nearMissThresholdY) / 90, 0, 1)
      : 0;
  const floorAlpha = 0.1 + dangerProximity * 0.22 + (state.dangerFlashTimer > 0 ? 0.26 : 0);

  ctx.fillStyle = `rgba(255, 100, 124, ${floorAlpha})`;
  ctx.fillRect(0, dangerFloorY, W, H - dangerFloorY);

  ctx.save();
  ctx.strokeStyle = `rgba(255, 100, 124, ${0.4 + dangerProximity * 0.5})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(12, dangerFloorY);
  ctx.lineTo(W - 12, dangerFloorY);
  ctx.stroke();
  ctx.restore();
}

function drawTarget(
  ctx: CanvasRenderingContext2D,
  target: TensionTarget,
  timeSec: number,
  reducedMotion: boolean
): void {
  // Subtle motion rail indicator for moving targets
  if (target.moveAmpX > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(93, 226, 208, 0.18)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(target.baseX - target.moveAmpX, target.baseY);
    ctx.lineTo(target.baseX + target.moveAmpX, target.baseY);
    ctx.stroke();
    ctx.restore();
  }

  const spawnScale =
    !reducedMotion && target.pulseTimer > 0
      ? 1 + 0.18 * Math.sin((target.pulseTimer / 0.25) * Math.PI)
      : 1;
  const idlePulse = reducedMotion ? 1 : 1 + 0.025 * Math.sin(timeSec * 3.4);
  const scale = spawnScale * idlePulse;

  ctx.save();
  ctx.translate(target.x, target.y);
  ctx.scale(scale, scale);

  // Soft outer halo
  ctx.fillStyle = 'rgba(93, 226, 208, 0.12)';
  ctx.beginPath();
  ctx.arc(0, 0, target.r + 7, 0, Math.PI * 2);
  ctx.fill();

  // Outer ring
  ctx.fillStyle = 'rgba(20, 24, 43, 0.65)';
  ctx.strokeStyle = TENSION_CONFIG.PALETTE.secondaryAccent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, target.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Mid precision ring
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, target.r * 0.66, 0, Math.PI * 2);
  ctx.stroke();

  // Perfect bullseye center
  ctx.fillStyle = TENSION_CONFIG.PALETTE.primaryBall;
  ctx.beginPath();
  ctx.arc(0, 0, target.r * TENSION_CONFIG.GAMEPLAY.perfectRatio, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-2, -2, Math.max(2.5, target.r * 0.14), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawTrajectoryPreview(
  ctx: CanvasRenderingContext2D,
  state: TensionVisualState
): void {
  const { ribbon, ball, isPulling } = state;
  if (!ball || ball.phase !== 'caught' || !isPulling) return;
  if (ribbon.pullY < TENSION_CONFIG.PHYSICS.minLaunchPullY) return;

  const pts = predictTrajectoryPoints(ribbon, ball.variant);
  if (pts.length === 0) return;

  const tensionFrac = clamp(ribbon.pullY / TENSION_CONFIG.PHYSICS.maxPullY, 0, 1);

  ctx.save();
  for (let i = 0; i < pts.length; i++) {
    // Draw every 2nd step cleanly so dots have crisp spacing
    if (i % 2 !== 0) continue;
    const p = pts[i];
    const fade = 1 - i / pts.length;
    const alpha = (0.28 + 0.55 * tensionFrac) * fade;
    const rad = Math.max(1.8, 3.8 * fade);

    ctx.fillStyle = p.bounced
      ? `rgba(255, 209, 102, ${Math.min(0.95, alpha + 0.2)})`
      : `rgba(248, 250, 252, ${alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.bounced ? rad + 1.4 : rad, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawElasticRibbon(
  ctx: CanvasRenderingContext2D,
  state: TensionVisualState
): void {
  const { ribbon, ball, isPulling } = state;
  const tensionFrac = clamp(ribbon.pullY / TENSION_CONFIG.PHYSICS.maxPullY, 0, 1);

  // Subtle inward anchor flex as ribbon stretches downward
  const halfW = ribbon.width * 0.5 * (1 - tensionFrac * 0.055);
  const leftX = ribbon.x - halfW;
  const rightX = ribbon.x + halfW;
  const anchorY = ribbon.y;

  const apex =
    ball && ball.phase === 'caught'
      ? getCaughtBallPosition(ribbon, ball.variant)
      : {
          x: ribbon.x + ribbon.pullX * 0.72,
          y: ribbon.y + ribbon.pullY * 0.78 + ribbon.recoilY,
        };

  // Quadratic control point sits slightly below apex so curve wraps cleanly around ball bottom
  const ballOffset = ball && ball.phase === 'caught' ? ball.r * 0.92 : 0;
  const curveApexY = apex.y + ballOffset;
  const ctrlX = 2 * apex.x - 0.5 * (leftX + rightX);
  const ctrlY = 2 * curveApexY - 0.5 * (anchorY + anchorY);

  const ribbonColor =
    tensionFrac < 0.55
      ? lerpHex(TENSION_CONFIG.PALETTE.ribbon, TENSION_CONFIG.PALETTE.secondaryAccent, tensionFrac / 0.55)
      : lerpHex(TENSION_CONFIG.PALETTE.secondaryAccent, TENSION_CONFIG.PALETTE.ribbonTaut, (tensionFrac - 0.55) / 0.45);

  const thickness = 8.5 - tensionFrac * 3.5;

  // Soft catch zone guide bar underneath anchors
  ctx.save();
  ctx.strokeStyle = 'rgba(167, 139, 250, 0.14)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(leftX, anchorY);
  ctx.lineTo(rightX, anchorY);
  ctx.stroke();

  // Sample curve with optional damped harmonic wave ripple after snap
  const segs = 20;
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const inv = 1 - t;
    const bx = inv * inv * leftX + 2 * inv * t * ctrlX + t * t * rightX;
    const by = inv * inv * anchorY + 2 * inv * t * ctrlY + t * t * anchorY;
    const env = Math.sin(t * Math.PI);
    const wave =
      !state.reducedMotion && ribbon.rippleAmp > 0.05
        ? Math.sin(ribbon.ripplePhase + t * Math.PI * 2) * ribbon.rippleAmp * env
        : 0;
    pts.push({ x: bx, y: by + wave });
  }

  // Soft glow pass
  ctx.strokeStyle =
    tensionFrac > 0.75 ? 'rgba(255, 100, 124, 0.25)' : TENSION_CONFIG.PALETTE.ribbonGlow;
  ctx.lineWidth = thickness + 8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();

  // Core elastic material stroke
  ctx.strokeStyle = ribbonColor;
  ctx.lineWidth = thickness;
  ctx.beginPath();
  pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();

  // Crisp inner highlight filament
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y - 1.2) : ctx.lineTo(p.x, p.y - 1.2)));
  ctx.stroke();

  // Left & Right tactile end-caps
  for (const ex of [leftX, rightX]) {
    ctx.fillStyle = TENSION_CONFIG.PALETTE.text;
    ctx.beginPath();
    ctx.arc(ex, anchorY, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = ribbonColor;
    ctx.beginPath();
    ctx.arc(ex, anchorY, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Max-stretch tension meter ring under apex when pulling
  if (isPulling && ball && ball.phase === 'caught') {
    const armed = ribbon.pullY >= TENSION_CONFIG.PHYSICS.minLaunchPullY;
    ctx.fillStyle = armed ? ribbonColor : 'rgba(248, 250, 252, 0.45)';
    ctx.font = '700 10px "Nunito", "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    const pct = Math.round(tensionFrac * 100);
    ctx.fillText(armed ? `${pct}%` : 'PULL', apex.x, curveApexY + 14);
  }

  ctx.restore();
}

function drawBall(
  ctx: CanvasRenderingContext2D,
  ball: TensionBall,
  reducedMotion: boolean
): void {
  const spec = BALL_SPECS[ball.variant];

  // Motion trail during flight
  if (ball.phase === 'flying' && ball.trail.length > 1) {
    ctx.save();
    for (let i = 0; i < ball.trail.length; i++) {
      const tp = ball.trail[i];
      const frac = (i + 1) / ball.trail.length;
      ctx.globalAlpha = frac * 0.25;
      ctx.fillStyle = spec.color;
      ctx.beginPath();
      ctx.arc(tp.x, tp.y, ball.r * frac * 0.72, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  let sx = 1;
  let sy = 1;
  if (!reducedMotion && ball.squashTimer > 0) {
    const p = ball.squashTimer / 0.14;
    const amt = Math.sin(p * Math.PI) * 0.22;
    sx = 1 + amt;
    sy = 1 - amt * 0.85;
  }

  ctx.save();
  ctx.translate(ball.x, ball.y);
  ctx.scale(sx, sy);

  // Soft drop shadow
  ctx.fillStyle = 'rgba(10, 12, 24, 0.35)';
  ctx.beginPath();
  ctx.arc(0, 3, ball.r, 0, Math.PI * 2);
  ctx.fill();

  // Main body
  ctx.fillStyle = spec.color;
  ctx.beginPath();
  ctx.arc(0, 0, ball.r, 0, Math.PI * 2);
  ctx.fill();

  // Distinct non-color-only physical markings per ball variant
  if (ball.variant === 'heavy') {
    ctx.strokeStyle = spec.accentColor;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, ball.r * 0.56, 0, Math.PI * 2);
    ctx.moveTo(-ball.r * 0.42, 0);
    ctx.lineTo(ball.r * 0.42, 0);
    ctx.moveTo(0, -ball.r * 0.42);
    ctx.lineTo(0, ball.r * 0.42);
    ctx.stroke();
  } else if (ball.variant === 'light') {
    ctx.strokeStyle = spec.accentColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, ball.r * 0.55, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-4, 1.5);
    ctx.lineTo(0, -3.5);
    ctx.lineTo(4, 1.5);
    ctx.stroke();
  } else if (ball.variant === 'bouncy') {
    ctx.strokeStyle = spec.accentColor;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, ball.r * 0.64, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = spec.accentColor;
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft glossy highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
  ctx.beginPath();
  ctx.arc(-ball.r * 0.32, -ball.r * 0.34, ball.r * 0.24, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawParticlesAndCallouts(
  ctx: CanvasRenderingContext2D,
  state: TensionVisualState
): void {
  for (const p of state.particles) {
    const t = clamp(p.life / p.maxLife, 0, 1);
    const alpha = 1 - t;
    ctx.save();
    ctx.globalAlpha = alpha;
    if (p.ring) {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3 * (1 - t * 0.6);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.45 + t * 1.45), 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (1 - t * 0.4), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  for (const c of state.callouts) {
    const progress = clamp(c.life / c.maxLife, 0, 1);
    const alpha = progress > 0.65 ? 1 - (progress - 0.65) / 0.35 : 1;
    const tx = clamp(c.x, 58, TENSION_CONFIG.ARENA.width - 58);
    ctx.save();
    ctx.globalAlpha = clamp(alpha, 0, 1);
    ctx.translate(tx, c.y);
    ctx.scale(c.scale, c.scale);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = '800 18px "Fredoka", "Space Grotesk", system-ui, sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(20, 24, 43, 0.9)';
    ctx.lineJoin = 'round';
    ctx.strokeText(c.text, 0, 0);
    ctx.fillStyle = c.color;
    ctx.fillText(c.text, 0, 0);

    if (c.subtext) {
      ctx.font = '700 11px "Nunito", "Space Grotesk", system-ui, sans-serif';
      ctx.strokeText(c.subtext, 0, 16);
      ctx.fillStyle = TENSION_CONFIG.PALETTE.text;
      ctx.fillText(c.subtext, 0, 16);
    }
    ctx.restore();
  }
}

function drawFirstBallPullHint(
  ctx: CanvasRenderingContext2D,
  state: TensionVisualState
): void {
  const { ball, ribbon, timeSec, reducedMotion } = state;
  if (!state.showPullHint || !ball || ball.phase !== 'caught') return;

  const apex = getCaughtBallPosition(ribbon, ball.variant);
  const hx = clamp(apex.x, 78, TENSION_CONFIG.ARENA.width - 78);
  const startY = apex.y + ball.r + 12;
  const bob = reducedMotion ? 0 : Math.sin(timeSec * 5.2) * 5;
  const chevY = startY + 26 + Math.max(0, bob);

  ctx.save();

  // Vertical dashed guide track showing downward pull direction
  ctx.strokeStyle = 'rgba(93, 226, 208, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(hx, startY);
  ctx.lineTo(hx, startY + 34);
  ctx.stroke();
  ctx.setLineDash([]);

  // Animated downward chevron
  ctx.strokeStyle = TENSION_CONFIG.PALETTE.primaryBall;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(hx - 7, chevY - 5);
  ctx.lineTo(hx, chevY + 2);
  ctx.lineTo(hx + 7, chevY - 5);
  ctx.stroke();

  // Crisp suggestion pill cleanly below the arrow
  const pillW = 128;
  const pillH = 24;
  const pillY = startY + 42;
  ctx.fillStyle = 'rgba(20, 24, 43, 0.9)';
  ctx.strokeStyle = 'rgba(93, 226, 208, 0.72)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(hx - pillW * 0.5, pillY, pillW, pillH, 12);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = TENSION_CONFIG.PALETTE.secondaryAccent;
  ctx.font = '800 11px "Nunito", "Space Grotesk", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PULL DOWN TO AIM', hx, pillY + pillH * 0.5);

  ctx.restore();
}

export function renderTensionScene(
  ctx: CanvasRenderingContext2D,
  state: TensionVisualState
): void {
  const { width: W, height: H } = TENSION_CONFIG.ARENA;

  ctx.save();

  let sx = 0;
  let sy = 0;
  if (!state.reducedMotion && state.screenShakeTimer > 0) {
    const amp = (state.screenShakeTimer / 0.16) * 3.5;
    sx = Math.sin(state.timeSec * 72) * amp;
    sy = Math.cos(state.timeSec * 58) * amp;
  }
  ctx.translate(sx, sy);

  drawArenaBackground(ctx, state);
  if (state.target) {
    drawTarget(ctx, state.target, state.timeSec, state.reducedMotion);
  }
  drawTrajectoryPreview(ctx, state);
  drawElasticRibbon(ctx, state);
  if (state.ball) {
    drawBall(ctx, state.ball, state.reducedMotion);
  }
  drawFirstBallPullHint(ctx, state);
  drawParticlesAndCallouts(ctx, state);

  // Subtle interactive tutorial prompt overlay inside arena (does not block touch!)
  if (state.tutorialStep) {
    const label =
      state.tutorialStep === 1
        ? 'Slide ribbon under the ball'
        : state.tutorialStep === 2
          ? 'Pull downward & sideways to aim'
          : 'Release to SNAP at the target!';
    ctx.save();
    ctx.fillStyle = 'rgba(20, 24, 43, 0.85)';
    ctx.strokeStyle = 'rgba(167, 139, 250, 0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(36, 368, W - 72, 34, 17);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = TENSION_CONFIG.PALETTE.text;
    ctx.font = '700 13px "Nunito", "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, W * 0.5, 385);
    ctx.restore();
  }

  // Subtle arena border
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.08)';
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, W - 2, H - 2);

  ctx.restore();
}
