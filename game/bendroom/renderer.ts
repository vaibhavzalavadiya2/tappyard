// BENDROOM — High-DPI Canvas 2D Glossy Elastic Renderer & Ambient Home Preview
// Visual design faithful to BENDROOM glossy cyan/violet/magenta aesthetic & TAPPYARD palette.

import { BENDROOM_CONFIG } from './config';
import { getObstaclePose } from './physics';
import type {
  CrystalEntity,
  CrystalShape,
  ObstacleDef,
  PhysicsWorldState,
  WallSidePoint,
} from './types';

export interface BendroomRenderOptions {
  reducedMotion?: boolean;
  showTutorialHand?: boolean;
  tutorialTargetNodeIdx?: number;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w * 0.5, h * 0.5);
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

/**
 * Traces a C1-smooth closed loop through all boundary control points using quadratic midpoint splines.
 */
function traceElasticBoundaryPath(ctx: CanvasRenderingContext2D, nodes: WallSidePoint[]): void {
  const n = nodes.length;
  if (n < 3) return;
  const firstMidX = (nodes[n - 1].x + nodes[0].x) * 0.5;
  const firstMidY = (nodes[n - 1].y + nodes[0].y) * 0.5;

  ctx.beginPath();
  ctx.moveTo(firstMidX, firstMidY);
  for (let i = 0; i < n; i++) {
    const cur = nodes[i];
    const next = nodes[(i + 1) % n];
    const midX = (cur.x + next.x) * 0.5;
    const midY = (cur.y + next.y) * 0.5;
    ctx.quadraticCurveTo(cur.x, cur.y, midX, midY);
  }
  ctx.closePath();
}

function drawChamberInteriorGrid(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number
): void {
  // Subtle deep cosmic fill inside chamber
  const bgGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, 24, w * 0.5, h * 0.5, h * 0.72);
  bgGrad.addColorStop(0, '#101C4D');
  bgGrad.addColorStop(0.6, '#0A1032');
  bgGrad.addColorStop(1, '#060920');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(-90, -90, w + 180, h + 180);

  // Subtle square grid texture (36px pitch)
  ctx.strokeStyle = BENDROOM_CONFIG.COLORS.gridLine;
  ctx.lineWidth = 1;
  ctx.beginPath();
  const step = 36;
  for (let x = 0; x <= w; x += step) {
    ctx.moveTo(x, -75);
    ctx.lineTo(x, h + 75);
  }
  for (let y = 0; y <= h; y += step) {
    ctx.moveTo(-75, y);
    ctx.lineTo(w + 75, y);
  }
  ctx.stroke();

  // Subtle faint tech crosshairs at grid intersections near center
  ctx.fillStyle = 'rgba(130, 178, 255, 0.14)';
  for (let x = step; x < w; x += step * 2) {
    for (let y = step; y < h; y += step * 2) {
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }
  }
}

function drawEnergyPulses(
  ctx: CanvasRenderingContext2D,
  world: PhysicsWorldState,
  reducedMotion: boolean
): void {
  for (const pulse of world.pulses) {
    const progress = pulse.radius / pulse.maxRadius;
    const alpha = Math.max(0, Math.min(1, pulse.alpha)) * (1 - progress * 0.55);
    if (alpha <= 0.02) continue;

    ctx.save();
    // Glowing shockwave ring
    ctx.strokeStyle = `rgba(48, 221, 244, ${alpha * 0.85})`;
    ctx.lineWidth = 4.5 * pulse.stretchRatio + 2;
    ctx.beginPath();
    ctx.arc(pulse.originX, pulse.originY, pulse.radius, 0, Math.PI * 2);
    ctx.stroke();

    if (!reducedMotion) {
      // Secondary trailing concentric ripple
      if (pulse.radius > 18) {
        ctx.strokeStyle = `rgba(155, 104, 255, ${alpha * 0.5})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(pulse.originX, pulse.originY, pulse.radius - 14, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (pulse.radius > 34) {
        ctx.strokeStyle = `rgba(236, 98, 222, ${alpha * 0.3})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(pulse.originX, pulse.originY, pulse.radius - 28, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Bright directional wavefront highlight crescent
    const dirAngle = Math.atan2(pulse.dirY, pulse.dirX);
    ctx.strokeStyle = `rgba(246, 250, 255, ${alpha * 0.92})`;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(pulse.originX, pulse.originY, pulse.radius, dirAngle - 0.65, dirAngle + 0.65);
    ctx.stroke();
    ctx.restore();
  }
}

function drawHazardBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  isMoving: boolean,
  timeSec: number
): void {
  const rx = x - w * 0.5;
  const ry = y - h * 0.5;
  const r = Math.min(9, w * 0.25, h * 0.25);

  ctx.save();
  // Drop shadow / under-glow
  ctx.fillStyle = isMoving ? 'rgba(48, 221, 244, 0.22)' : 'rgba(245, 158, 11, 0.2)';
  drawRoundedRectPath(ctx, rx - 3, ry - 3, w + 6, h + 6, r + 2);
  ctx.fill();

  // Clip to rounded block body for crisp hazard diagonal stripes
  drawRoundedRectPath(ctx, rx, ry, w, h, r);
  ctx.save();
  ctx.clip();

  ctx.fillStyle = isMoving ? '#182A5E' : '#1F2548';
  ctx.fillRect(rx, ry, w, h);

  // Diagonal caution stripes
  ctx.fillStyle = isMoving ? '#38BDF8' : '#F59E0B';
  const stripeSpacing = 14;
  const stripeW = 6;
  const diagSpan = w + h + 20;
  for (let d = -h - 10; d < diagSpan; d += stripeSpacing) {
    ctx.beginPath();
    ctx.moveTo(rx + d, ry);
    ctx.lineTo(rx + d + stripeW, ry);
    ctx.lineTo(rx + d + stripeW - h, ry + h);
    ctx.lineTo(rx + d - h, ry + h);
    ctx.closePath();
    ctx.fill();
  }

  // Glossy top sheen bevel
  const sheen = ctx.createLinearGradient(rx, ry, rx, ry + h);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
  sheen.addColorStop(0.4, 'rgba(255, 255, 255, 0.04)');
  sheen.addColorStop(1, 'rgba(0, 0, 0, 0.38)');
  ctx.fillStyle = sheen;
  ctx.fillRect(rx, ry, w, h);
  ctx.restore();

  // Neon crisp frame
  ctx.strokeStyle = isMoving ? '#67E8F9' : '#FFD45C';
  ctx.lineWidth = 2.2;
  drawRoundedRectPath(ctx, rx, ry, w, h, r);
  ctx.stroke();

  if (isMoving) {
    const pulse = 0.55 + 0.45 * Math.sin(timeSec * 5);
    ctx.fillStyle = `rgba(103, 232, 249, ${pulse})`;
    ctx.beginPath();
    ctx.arc(x, y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawObstacle(
  ctx: CanvasRenderingContext2D,
  obs: ObstacleDef,
  timeSec: number,
  reducedMotion: boolean
): void {
  const pose = getObstaclePose(obs, timeSec);

  if (obs.kind === 'magnet') {
    const zoneR = obs.radius ?? 76;
    const isRepel = obs.magnetMode === 'repel';
    const baseRgb = isRepel ? '236, 98, 222' : '48, 221, 244';

    ctx.save();
    const grad = ctx.createRadialGradient(pose.x, pose.y, 4, pose.x, pose.y, zoneR);
    grad.addColorStop(0, `rgba(${baseRgb}, 0.25)`);
    grad.addColorStop(0.65, `rgba(${baseRgb}, 0.08)`);
    grad.addColorStop(1, `rgba(${baseRgb}, 0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(pose.x, pose.y, zoneR, 0, Math.PI * 2);
    ctx.fill();

    // Animated inward/outward field rings
    const phase = reducedMotion ? 0.5 : (timeSec * 0.9) % 1;
    for (let ring = 0; ring < 2; ring++) {
      const t = (phase + ring * 0.5) % 1;
      const rad = isRepel ? 14 + t * (zoneR - 14) : zoneR - t * (zoneR - 14);
      const alpha = Math.sin(t * Math.PI) * 0.45;
      ctx.strokeStyle = `rgba(${baseRgb}, ${alpha})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([5, 6]);
      ctx.beginPath();
      ctx.arc(pose.x, pose.y, rad, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Core magnet emblem
    ctx.fillStyle = isRepel ? '#EC62DE' : '#30DDF4';
    ctx.beginPath();
    ctx.arc(pose.x, pose.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#F6FAFF';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.strokeStyle = '#070B24';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(pose.x - 4, pose.y);
    ctx.lineTo(pose.x + 4, pose.y);
    if (!isRepel) {
      ctx.moveTo(pose.x, pose.y - 4);
      ctx.lineTo(pose.x, pose.y + 4);
    }
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (obs.kind === 'moving_block') {
    const dx = obs.moveDx ?? 0;
    const dy = obs.moveDy ?? 0;
    ctx.save();
    ctx.strokeStyle = 'rgba(48, 221, 244, 0.25)';
    ctx.lineWidth = 3;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(obs.x - dx, obs.y - dy);
    ctx.lineTo(obs.x + dx, obs.y + dy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    drawHazardBlock(ctx, pose.x, pose.y, obs.w ?? 46, obs.h ?? 22, true, timeSec);
    return;
  }

  if (obs.kind === 'block') {
    drawHazardBlock(ctx, pose.x, pose.y, obs.w ?? 46, obs.h ?? 46, false, timeSec);
    return;
  }

  if (obs.kind === 'gate') {
    const w = obs.w ?? 86;
    const h = obs.h ?? 14;
    const rx = pose.x - w * 0.5;
    const ry = pose.y - h * 0.5;
    const horizontal = w >= h;

    ctx.save();
    if (!pose.open) {
      // Closed glowing plasma barrier
      ctx.fillStyle = 'rgba(255, 69, 87, 0.26)';
      drawRoundedRectPath(ctx, rx - 4, ry - 4, w + 8, h + 8, 9);
      ctx.fill();

      const gateGrad = ctx.createLinearGradient(rx, ry, rx + w, ry + h);
      gateGrad.addColorStop(0, '#FF4557');
      gateGrad.addColorStop(0.5, '#FF9EC6');
      gateGrad.addColorStop(1, '#FF4557');
      ctx.fillStyle = gateGrad;
      drawRoundedRectPath(ctx, rx, ry, w, h, 7);
      ctx.fill();
      ctx.strokeStyle = '#FFE4E8';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    } else {
      // Open faint dashed doorway
      ctx.strokeStyle = 'rgba(48, 221, 244, 0.35)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 5]);
      drawRoundedRectPath(ctx, rx, ry, w, h, 7);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // End cap anchors
    const p1x = horizontal ? rx : pose.x;
    const p1y = horizontal ? pose.y : ry;
    const p2x = horizontal ? rx + w : pose.x;
    const p2y = horizontal ? pose.y : ry + h;
    for (const [px, py] of [
      [p1x, p1y],
      [p2x, p2y],
    ]) {
      ctx.fillStyle = '#1E2A5E';
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pose.open ? '#30DDF4' : '#FF7685';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (obs.kind === 'bumper' || obs.kind === 'spring_bumper') {
    const isSpring = obs.kind === 'spring_bumper';
    const r = obs.radius ?? (isSpring ? 22 : 20);
    const pulse = reducedMotion ? 0 : Math.sin(timeSec * (isSpring ? 7 : 3)) * 1.4;
    ctx.save();
    ctx.fillStyle = isSpring ? 'rgba(236, 98, 222, 0.24)' : 'rgba(57, 139, 255, 0.24)';
    ctx.beginPath();
    ctx.arc(pose.x, pose.y, r + 6 + pulse, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createRadialGradient(pose.x - r * 0.28, pose.y - r * 0.28, 2, pose.x, pose.y, r);
    if (isSpring) {
      grad.addColorStop(0, '#FFF1FF');
      grad.addColorStop(0.4, '#EC62DE');
      grad.addColorStop(1, '#7E22CE');
    } else {
      grad.addColorStop(0, '#E0F7FF');
      grad.addColorStop(0.45, '#398BFF');
      grad.addColorStop(1, '#1E3A8A');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(pose.x, pose.y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = isSpring ? '#FFD45C' : '#67E8F9';
    ctx.lineWidth = isSpring ? 3 : 2.2;
    ctx.stroke();

    // Inner bumper ring
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(pose.x, pose.y, r * 0.56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (obs.kind === 'triangle' && obs.points) {
    const pts = obs.points;
    ctx.save();
    ctx.fillStyle = 'rgba(155, 104, 255, 0.2)';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    ctx.lineTo(pts[1].x, pts[1].y);
    ctx.lineTo(pts[2].x, pts[2].y);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.lineWidth = 10;
    ctx.strokeStyle = 'rgba(57, 139, 255, 0.22)';
    ctx.stroke();

    const triGrad = ctx.createLinearGradient(pts[0].x, pts[0].y, pts[2].x, pts[2].y);
    triGrad.addColorStop(0, '#4F6EF7');
    triGrad.addColorStop(1, '#9B68FF');
    ctx.fillStyle = triGrad;
    ctx.fill();

    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#A5F3FC';
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (obs.kind === 'spinner') {
    const halfL = (obs.armLength ?? 96) * 0.5;
    const thickR = (obs.armThickness ?? 12) * 0.5;
    ctx.save();
    ctx.translate(pose.x, pose.y);
    ctx.rotate(pose.angle);

    ctx.fillStyle = 'rgba(236, 98, 222, 0.24)';
    drawRoundedRectPath(ctx, -halfL - 3, -thickR - 3, halfL * 2 + 6, thickR * 2 + 6, thickR + 3);
    ctx.fill();

    const armGrad = ctx.createLinearGradient(-halfL, -thickR, halfL, thickR);
    armGrad.addColorStop(0, '#30DDF4');
    armGrad.addColorStop(0.5, '#9B68FF');
    armGrad.addColorStop(1, '#EC62DE');
    ctx.fillStyle = armGrad;
    drawRoundedRectPath(ctx, -halfL, -thickR, halfL * 2, thickR * 2, thickR);
    ctx.fill();
    ctx.strokeStyle = '#F6FAFF';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Center hub
    ctx.fillStyle = '#0F1A45';
    ctx.beginPath();
    ctx.arc(0, 0, thickR + 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFD45C';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (obs.kind === 'spike') {
    const r = obs.radius ?? 18;
    const rot = reducedMotion ? 0 : timeSec * 0.9;
    const teeth = 8;

    ctx.save();
    ctx.translate(pose.x, pose.y);
    ctx.rotate(rot);

    // Outer danger halo
    const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, r + 9);
    halo.addColorStop(0, 'rgba(255, 69, 87, 0.45)');
    halo.addColorStop(1, 'rgba(255, 69, 87, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, r + 9, 0, Math.PI * 2);
    ctx.fill();

    // Star-spiked metal body matching visual reference
    ctx.beginPath();
    for (let i = 0; i < teeth * 2; i++) {
      const ang = (i / (teeth * 2)) * Math.PI * 2;
      const rad = i % 2 === 0 ? r + 2 : r * 0.58;
      const sx = Math.cos(ang) * rad;
      const sy = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.closePath();
    const metalGrad = ctx.createLinearGradient(-r, -r, r, r);
    metalGrad.addColorStop(0, '#94A3B8');
    metalGrad.addColorStop(0.5, '#334155');
    metalGrad.addColorStop(1, '#1E293B');
    ctx.fillStyle = metalGrad;
    ctx.fill();
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Glowing red center gem
    const core = ctx.createRadialGradient(-2, -2, 1, 0, 0, r * 0.42);
    core.addColorStop(0, '#FFE4E6');
    core.addColorStop(0.35, '#FF4557');
    core.addColorStop(1, '#991B1B');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function traceCrystalPolygon(
  ctx: CanvasRenderingContext2D,
  shape: CrystalShape,
  r: number
): void {
  ctx.beginPath();
  if (shape === 'hex') {
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 - Math.PI / 2;
      const rx = Math.cos(ang) * r;
      const ry = Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    return;
  }
  if (shape === 'star') {
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 - Math.PI / 2;
      const rad = i % 2 === 0 ? r * 1.15 : r * 0.48;
      const rx = Math.cos(ang) * rad;
      const ry = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    return;
  }
  // Classic cut diamond (matches reference)
  ctx.moveTo(0, -r * 1.15);
  ctx.lineTo(r * 0.92, -r * 0.1);
  ctx.lineTo(0, r * 1.15);
  ctx.lineTo(-r * 0.92, -r * 0.1);
  ctx.closePath();
}

function drawCrystal(
  ctx: CanvasRenderingContext2D,
  crystal: CrystalEntity,
  timeSec: number,
  reducedMotion: boolean
): void {
  if (crystal.collected && crystal.collectAnim >= 1) return;

  const scale = crystal.collected ? Math.max(0, 1 - crystal.collectAnim) : 1;
  const hoverY = reducedMotion ? 0 : Math.sin(timeSec * 3.1 + crystal.phase) * 2.5;
  const r = BENDROOM_CONFIG.OBJECTIVES.crystalRadius * (0.95 + 0.08 * Math.sin(timeSec * 4 + crystal.phase));

  ctx.save();
  ctx.translate(crystal.x, crystal.y + hoverY);
  ctx.scale(scale, scale);

  // Soft outer aura
  const auraColor =
    crystal.shape === 'star'
      ? 'rgba(255, 212, 92, 0.35)'
      : crystal.shape === 'hex'
        ? 'rgba(48, 221, 244, 0.35)'
        : 'rgba(236, 98, 222, 0.38)';
  const aura = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 1.9);
  aura.addColorStop(0, auraColor);
  aura.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, r * 1.9, 0, Math.PI * 2);
  ctx.fill();

  // Body gradient
  const fillGrad = ctx.createLinearGradient(-r, -r, r, r);
  if (crystal.shape === 'star') {
    fillGrad.addColorStop(0, '#FFF8D6');
    fillGrad.addColorStop(0.5, '#FFD45C');
    fillGrad.addColorStop(1, '#EA580C');
  } else if (crystal.shape === 'hex') {
    fillGrad.addColorStop(0, '#E0FFFF');
    fillGrad.addColorStop(0.5, '#30DDF4');
    fillGrad.addColorStop(1, '#2563EB');
  } else {
    fillGrad.addColorStop(0, '#FFD6F7');
    fillGrad.addColorStop(0.5, '#EC62DE');
    fillGrad.addColorStop(1, '#9333EA');
  }

  traceCrystalPolygon(ctx, crystal.shape, r);
  ctx.fillStyle = fillGrad;
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Inner facet highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.beginPath();
  ctx.moveTo(0, -r * 0.8);
  ctx.lineTo(r * 0.45, -r * 0.08);
  ctx.lineTo(0, 0);
  ctx.lineTo(-r * 0.45, -r * 0.08);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawPortal(
  ctx: CanvasRenderingContext2D,
  world: PhysicsWorldState,
  reducedMotion: boolean
): void {
  const { x, y, radius, unlocked, unlockAnim } = world.portal;
  const r = radius + (unlocked ? Math.sin(world.timeSec * 4) * 1.2 : 0);

  ctx.save();
  ctx.translate(x, y);

  if (unlocked) {
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, r * 1.8);
    aura.addColorStop(0, 'rgba(246, 250, 255, 0.85)');
    aura.addColorStop(0.35, 'rgba(48, 221, 244, 0.65)');
    aura.addColorStop(0.7, 'rgba(57, 139, 255, 0.28)');
    aura.addColorStop(1, 'rgba(57, 139, 255, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Swirling vortex spiral arms
    const spin = reducedMotion ? 0 : world.timeSec * 2.8;
    for (let ring = 0; ring < 3; ring++) {
      const rr = r * (0.95 - ring * 0.25);
      ctx.strokeStyle = ring === 0 ? '#F6FAFF' : ring === 1 ? '#30DDF4' : '#398BFF';
      ctx.lineWidth = 3 - ring * 0.6;
      for (let arm = 0; arm < 2; arm++) {
        const aStart = spin * (ring % 2 === 0 ? 1 : -1.3) + arm * Math.PI + ring * 0.8;
        ctx.beginPath();
        ctx.arc(0, 0, rr, aStart, aStart + Math.PI * 0.68);
        ctx.stroke();
      }
    }

    // Core gleam
    ctx.fillStyle = '#E0FFFF';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5 + (1 - unlockAnim) * 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Locked vortex outline + crystal lock progress arcs (3 segments)
    ctx.fillStyle = 'rgba(30, 48, 108, 0.36)';
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(130, 165, 228, 0.35)';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 3 progress crystal arc segments around rim
    for (let i = 0; i < 3; i++) {
      const collected = i < world.crystalsCollected;
      const a0 = -Math.PI / 2 + (i * Math.PI * 2) / 3 + 0.14;
      const a1 = -Math.PI / 2 + ((i + 1) * Math.PI * 2) / 3 - 0.14;
      ctx.strokeStyle = collected ? '#EC62DE' : 'rgba(130, 165, 228, 0.42)';
      ctx.lineWidth = collected ? 3.8 : 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, r, a0, a1);
      ctx.stroke();
    }

    // Center padlock dot
    ctx.fillStyle = 'rgba(169, 185, 222, 0.55)';
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawMarble(
  ctx: CanvasRenderingContext2D,
  world: PhysicsWorldState,
  reducedMotion: boolean
): void {
  const m = world.marble;
  if (world.portalEnterAnim > 0) {
    ctx.save();
    const s = Math.max(0.05, 1 - world.portalEnterAnim);
    ctx.translate(m.x, m.y);
    ctx.scale(s, s);
    ctx.translate(-m.x, -m.y);
  }

  // Motion trail
  if (!reducedMotion && m.trail.length > 1) {
    for (let i = 0; i < m.trail.length - 1; i++) {
      const frac = (i + 1) / m.trail.length;
      const pt = m.trail[i];
      ctx.fillStyle = `rgba(48, 221, 244, ${frac * 0.28})`;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, m.radius * frac * 0.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.save();
  ctx.translate(m.x, m.y);

  // Soft outer glow
  const outerGlow = ctx.createRadialGradient(0, 0, 2, 0, 0, m.radius * 2.1);
  if (world.spikePenaltyFlash > 0.1) {
    outerGlow.addColorStop(0, `rgba(255, 69, 87, ${0.7 * world.spikePenaltyFlash})`);
  } else {
    outerGlow.addColorStop(0, 'rgba(48, 221, 244, 0.52)');
  }
  outerGlow.addColorStop(1, 'rgba(48, 221, 244, 0)');
  ctx.fillStyle = outerGlow;
  ctx.beginPath();
  ctx.arc(0, 0, m.radius * 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Squash & stretch aligned along impact/travel direction
  ctx.rotate(m.squashAngle);
  ctx.scale(m.squashX, m.squashY);

  const sphereGrad = ctx.createRadialGradient(-m.radius * 0.34, -m.radius * 0.36, 1.5, 0, 0, m.radius);
  if (world.spikePenaltyFlash > 0.2) {
    sphereGrad.addColorStop(0, '#FFFFFF');
    sphereGrad.addColorStop(0.4, '#FF6B7B');
    sphereGrad.addColorStop(1, '#B91C1C');
  } else {
    sphereGrad.addColorStop(0, '#FFFFFF');
    sphereGrad.addColorStop(0.32, '#7FF5FF');
    sphereGrad.addColorStop(0.75, '#1EA7FD');
    sphereGrad.addColorStop(1, '#1D4ED8');
  }

  ctx.fillStyle = sphereGrad;
  ctx.beginPath();
  ctx.arc(0, 0, m.radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Glossy marble catchlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.beginPath();
  ctx.ellipse(-m.radius * 0.34, -m.radius * 0.36, m.radius * 0.28, m.radius * 0.16, -0.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  if (world.portalEnterAnim > 0) {
    ctx.restore();
  }
}

function drawWallInteractionFeedback(
  ctx: CanvasRenderingContext2D,
  world: PhysicsWorldState,
  opts: BendroomRenderOptions
): void {
  // Subtle grab pips at the 4 mid-walls when not actively dragging
  if (!world.drag.active) {
    const midIndices = [
      Math.round(world.nodes.length * 0.125),
      Math.round(world.nodes.length * 0.375),
      Math.round(world.nodes.length * 0.625),
      Math.round(world.nodes.length * 0.875),
    ];
    for (const idx of midIndices) {
      const node = world.nodes[idx];
      if (!node || node.anchorWeight < 0.65) continue;
      const isHovered = world.hoverNodeIdx !== null && Math.abs(world.hoverNodeIdx - idx) <= 3;
      const pulse = 0.55 + 0.35 * Math.sin(world.timeSec * 3.4);
      ctx.save();
      ctx.fillStyle = isHovered ? '#FFFFFF' : `rgba(246, 250, 255, ${pulse * 0.7})`;
      ctx.beginPath();
      ctx.arc(node.x, node.y, isHovered ? 5.2 : 3.4, 0, Math.PI * 2);
      ctx.fill();
      if (isHovered) {
        ctx.strokeStyle = 'rgba(48, 221, 244, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(node.x, node.y, 12, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Hover ring anywhere along draggable walls
    if (world.hoverNodeIdx !== null) {
      const hn = world.nodes[world.hoverNodeIdx];
      if (hn) {
        ctx.save();
        ctx.strokeStyle = 'rgba(48, 221, 244, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(hn.x, hn.y, 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Level 1 animated tutorial drag indicator before first move
    if (opts.showTutorialHand && world.moves === 0 && world.nodes.length > 0) {
      const tIdx = opts.tutorialTargetNodeIdx ?? 42;
      const n = world.nodes[tIdx % world.nodes.length];
      if (n) {
        const cycle = (world.timeSec * 0.95) % 1;
        const pull = Math.sin(Math.min(1, cycle * 1.15) * Math.PI) * 52;
        const hx = n.restX + n.nx * (6 + pull);
        const hy = n.restY + n.ny * (6 + pull);

        ctx.save();
        // Dashed outward track
        ctx.strokeStyle = 'rgba(48, 221, 244, 0.55)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.moveTo(n.restX, n.restY);
        ctx.lineTo(n.restX + n.nx * 58, n.restY + n.ny * 58);
        ctx.stroke();
        ctx.setLineDash([]);

        // Glowing touch ring
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(hx, hy, 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = 'rgba(48, 221, 244, 0.42)';
        ctx.fill();
        ctx.restore();
      }
    }
    return;
  }

  // Active stretch HUD feedback!
  const { originX, originY, inwardX, inwardY, pullPx } = world.drag;
  const meaningful = pullPx >= BENDROOM_CONFIG.ELASTIC.minMeaningfulPullPx;
  const ratio = Math.min(1, pullPx / BENDROOM_CONFIG.ELASTIC.maxDisplacementPx);

  ctx.save();
  // Faint inward trajectory aim dots while stretched enough to fire
  if (meaningful) {
    ctx.fillStyle = 'rgba(246, 250, 255, 0.36)';
    for (let d = 1; d <= 5; d++) {
      const dist = 28 + d * 24;
      const dotX = originX + inwardX * dist;
      const dotY = originY + inwardY * dist;
      ctx.beginPath();
      ctx.arc(dotX, dotY, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Animated inward chevrons (<<< style from Reference Panel 1 & 2)
  const inAngle = Math.atan2(inwardY, inwardX);
  ctx.save();
  ctx.translate(originX + inwardX * 26, originY + inwardY * 26);
  ctx.rotate(inAngle);
  const pulseShift = (world.timeSec * 16) % 10;
  for (let c = 0; c < 3; c++) {
    const cx = c * 11 + pulseShift * 0.45;
    const alpha = meaningful ? 0.92 - c * 0.18 : 0.35;
    ctx.strokeStyle = meaningful
      ? `rgba(246, 250, 255, ${alpha})`
      : `rgba(169, 185, 222, ${alpha})`;
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 5, -6);
    ctx.lineTo(cx + 2, 0);
    ctx.lineTo(cx - 5, 6);
    ctx.stroke();
  }
  ctx.restore();

  // Concentric touch-grab ripple rings at pull origin (matching reference)
  const ringColor = meaningful ? '48, 221, 244' : '169, 185, 222';
  ctx.strokeStyle = `rgba(${ringColor}, 0.45)`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(originX, originY, 24 + ratio * 6, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = `rgba(255, 255, 255, ${meaningful ? 0.92 : 0.6})`;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(originX, originY, 14, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = `rgba(${ringColor}, ${meaningful ? 0.45 : 0.25})`;
  ctx.beginPath();
  ctx.arc(originX, originY, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawElasticChamberWalls(
  ctx: CanvasRenderingContext2D,
  world: PhysicsWorldState
): void {
  const { width: W, height: H } = BENDROOM_CONFIG.WORLD;

  // Compute max active stretch for dynamic wall intensity
  let maxAbsU = 0;
  for (const node of world.nodes) {
    if (Math.abs(node.u) > maxAbsU) maxAbsU = Math.abs(node.u);
  }
  const tensionFrac = Math.min(1, maxAbsU / BENDROOM_CONFIG.ELASTIC.maxDisplacementPx);

  ctx.save();
  traceElasticBoundaryPath(ctx, world.nodes);

  // 1. Wide soft neon outer aura
  ctx.strokeStyle = `rgba(57, 139, 255, ${0.32 + tensionFrac * 0.25})`;
  ctx.lineWidth = 22 + tensionFrac * 8;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();

  // 2. Gradient multi-hue elastic membrane body (Cyan -> Electric Blue -> Violet -> Magenta)
  const wallGrad = ctx.createLinearGradient(0, 0, W, H);
  wallGrad.addColorStop(0, '#30DDF4');
  wallGrad.addColorStop(0.32, '#398BFF');
  wallGrad.addColorStop(0.68, '#9B68FF');
  wallGrad.addColorStop(1, '#EC62DE');
  ctx.strokeStyle = wallGrad;
  ctx.lineWidth = 10.5;
  ctx.stroke();

  // 3. Hot magenta glow hotspot around active stretched region
  if (world.drag.active && world.drag.pullPx > 8) {
    const rad = Math.min(1, world.drag.pullPx / BENDROOM_CONFIG.ELASTIC.maxDisplacementPx);
    const hotGrad = ctx.createRadialGradient(
      world.drag.originX,
      world.drag.originY,
      4,
      world.drag.originX,
      world.drag.originY,
      105
    );
    hotGrad.addColorStop(0, `rgba(255, 230, 255, ${0.9 * rad})`);
    hotGrad.addColorStop(0.38, `rgba(236, 98, 222, ${0.85 * rad})`);
    hotGrad.addColorStop(1, 'rgba(236, 98, 222, 0)');
    ctx.strokeStyle = hotGrad;
    ctx.lineWidth = 11.5;
    ctx.stroke();
  }

  // 4. Glossy inner white specular rim so chamber looks liquid-elastic
  ctx.strokeStyle = 'rgba(246, 250, 255, 0.72)';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.restore();
}

function drawParticlesAndTags(
  ctx: CanvasRenderingContext2D,
  world: PhysicsWorldState
): void {
  for (const p of world.particles) {
    const t = Math.max(0, 1 - p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = t;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (0.4 + t * 0.6), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const tag of world.floatingTags) {
    const t = Math.max(0, 1 - tag.life / tag.maxLife);
    ctx.save();
    ctx.globalAlpha = Math.min(1, t * 1.4);
    ctx.font = '800 13px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = '#070B24';
    ctx.lineWidth = 4;
    ctx.strokeText(tag.text, tag.x, tag.y);
    ctx.fillStyle = tag.color;
    ctx.fillText(tag.text, tag.x, tag.y);
    ctx.restore();
  }
}

/**
 * Full gameplay scene render into logical 520 x 680 coordinate space.
 */
export function renderBendroomScene(
  ctx: CanvasRenderingContext2D,
  world: PhysicsWorldState,
  opts: BendroomRenderOptions = {}
): void {
  const { width: W, height: H, bleedX, bleedY, canvasWidth, canvasHeight } = BENDROOM_CONFIG.WORLD;
  const reducedMotion = Boolean(opts.reducedMotion);

  ctx.save();
  ctx.clearRect(0, 0, canvasWidth, canvasHeight);

  // Translate into chamber interior space [0..360, 0..520]
  ctx.translate(bleedX, bleedY);

  // 1. Clipped chamber interior + pulses
  ctx.save();
  traceElasticBoundaryPath(ctx, world.nodes);
  ctx.clip();

  drawChamberInteriorGrid(ctx, W, H);
  drawEnergyPulses(ctx, world, reducedMotion);

  // Subtle ambient ground glow under portal & marble
  const mGlow = ctx.createRadialGradient(world.marble.x, world.marble.y, 2, world.marble.x, world.marble.y, 48);
  mGlow.addColorStop(0, 'rgba(48, 221, 244, 0.14)');
  mGlow.addColorStop(1, 'rgba(48, 221, 244, 0)');
  ctx.fillStyle = mGlow;
  ctx.beginPath();
  ctx.arc(world.marble.x, world.marble.y, 48, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  // 2. Obstacles & Zones inside room
  for (const obs of world.level.obstacles) {
    drawObstacle(ctx, obs, world.timeSec, reducedMotion);
  }

  // 3. Swirling Exit Portal
  drawPortal(ctx, world, reducedMotion);

  // 4. Collectible Crystals
  for (const crystal of world.crystals) {
    drawCrystal(ctx, crystal, world.timeSec, reducedMotion);
  }

  // 5. Glowing Marble
  drawMarble(ctx, world, reducedMotion);

  // 6. Elastic Chamber Walls (drawn crisp over interior clip seam)
  drawElasticChamberWalls(ctx, world);

  // 7. Wall Touch Grips, Tutorial Hand, Chevrons & Drag Rings
  drawWallInteractionFeedback(ctx, world, opts);

  // 8. Sparks & Floating Feedback Tags
  drawParticlesAndTags(ctx, world);

  ctx.restore();
}

/**
 * Helper to map client pointer event coordinates cleanly into world [0..360, 0..520] coords.
 */
export function clientPointToWorldCoords(
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number
): { wx: number; wy: number } {
  const rect = canvas.getBoundingClientRect();
  const { canvasWidth, canvasHeight, bleedX, bleedY } = BENDROOM_CONFIG.WORLD;
  const scaleX = rect.width > 0 ? canvasWidth / rect.width : 1;
  const scaleY = rect.height > 0 ? canvasHeight / rect.height : 1;
  return {
    wx: (clientX - rect.left) * scaleX - bleedX,
    wy: (clientY - rect.top) * scaleY - bleedY,
  };
}
