import { RICOCHET_CONFIG, getBlockPaletteForHp } from './config';
import {
  getCellBounds,
  type ActiveBall,
  type BeamFlash,
  type FloatingCallout,
  type GridBlock,
  type GridPickup,
  type RicochetParticle,
  type ShockwaveFx,
} from './physics';

export interface RicochetRenderCache {
  bgCanvas: HTMLCanvasElement;
  orbCanvas: HTMLCanvasElement;
  dpr: number;
}

export function createRicochetRenderCache(dpr: number): RicochetRenderCache {
  const safeDpr = Math.min(2, Math.max(1, dpr));
  const bgCanvas = document.createElement('canvas');
  bgCanvas.width = Math.round(RICOCHET_CONFIG.ARENA_W * safeDpr);
  bgCanvas.height = Math.round(RICOCHET_CONFIG.ARENA_H * safeDpr);
  const bCtx = bgCanvas.getContext('2d');

  if (bCtx) {
    bCtx.scale(safeDpr, safeDpr);
    const W = RICOCHET_CONFIG.ARENA_W;
    const H = RICOCHET_CONFIG.ARENA_H;

    // Deep obsidian cyber-arcade background
    const bgGrad = bCtx.createLinearGradient(0, 0, 0, H);
    bgGrad.addColorStop(0, '#070b1e');
    bgGrad.addColorStop(0.65, '#0b1433');
    bgGrad.addColorStop(1, '#070c22');
    bCtx.fillStyle = bgGrad;
    bCtx.fillRect(0, 0, W, H);

    // Subtle radial arena spotlight
    const rad = bCtx.createRadialGradient(W * 0.5, H * 0.35, 20, W * 0.5, H * 0.42, W * 0.85);
    rad.addColorStop(0, 'rgba(56, 189, 248, 0.08)');
    rad.addColorStop(0.55, 'rgba(168, 85, 247, 0.05)');
    rad.addColorStop(1, 'rgba(7, 11, 30, 0)');
    bCtx.fillStyle = rad;
    bCtx.fillRect(0, 0, W, H);

    // Faint blueprint grid guidelines across 7x8 playfield
    bCtx.strokeStyle = 'rgba(56, 189, 248, 0.055)';
    bCtx.lineWidth = 1;
    for (let c = 0; c <= RICOCHET_CONFIG.GRID_COLS; c++) {
      const gx = RICOCHET_CONFIG.GRID_LEFT + c * RICOCHET_CONFIG.CELL_SIZE;
      bCtx.beginPath();
      bCtx.moveTo(gx, RICOCHET_CONFIG.GRID_TOP);
      bCtx.lineTo(gx, RICOCHET_CONFIG.DANGER_LINE_Y);
      bCtx.stroke();
    }
    for (let r = 0; r <= RICOCHET_CONFIG.GRID_ROWS; r++) {
      const gy = RICOCHET_CONFIG.GRID_TOP + r * RICOCHET_CONFIG.CELL_SIZE;
      bCtx.beginPath();
      bCtx.moveTo(RICOCHET_CONFIG.GRID_LEFT, gy);
      bCtx.lineTo(RICOCHET_CONFIG.GRID_LEFT + RICOCHET_CONFIG.GRID_COLS * RICOCHET_CONFIG.CELL_SIZE, gy);
      bCtx.stroke();
    }

    // Launcher bay deck below floor rail
    const deckGrad = bCtx.createLinearGradient(0, RICOCHET_CONFIG.FLOOR_Y, 0, H);
    deckGrad.addColorStop(0, 'rgba(15, 23, 42, 0.85)');
    deckGrad.addColorStop(1, 'rgba(5, 8, 22, 0.98)');
    bCtx.fillStyle = deckGrad;
    bCtx.fillRect(0, RICOCHET_CONFIG.FLOOR_Y, W, H - RICOCHET_CONFIG.FLOOR_Y);

    // Glowing arena boundary rails
    bCtx.strokeStyle = 'rgba(56, 189, 248, 0.4)';
    bCtx.lineWidth = 2;
    bCtx.strokeRect(2, 2, W - 4, H - 4);

    // Floor launch rail line
    bCtx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    bCtx.lineWidth = 1.5;
    bCtx.beginPath();
    bCtx.moveTo(8, RICOCHET_CONFIG.FLOOR_Y);
    bCtx.lineTo(W - 8, RICOCHET_CONFIG.FLOOR_Y);
    bCtx.stroke();
  }

  // Pre-rendered glowing plasma orb sprite
  const orbSize = 32;
  const orbCanvas = document.createElement('canvas');
  orbCanvas.width = Math.round(orbSize * safeDpr);
  orbCanvas.height = Math.round(orbSize * safeDpr);
  const oCtx = orbCanvas.getContext('2d');
  if (oCtx) {
    oCtx.scale(safeDpr, safeDpr);
    const c = orbSize * 0.5;
    const halo = oCtx.createRadialGradient(c, c, 2, c, c, c);
    halo.addColorStop(0, 'rgba(255, 255, 255, 1)');
    halo.addColorStop(0.35, 'rgba(125, 211, 252, 0.95)');
    halo.addColorStop(0.65, 'rgba(56, 189, 248, 0.35)');
    halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
    oCtx.fillStyle = halo;
    oCtx.fillRect(0, 0, orbSize, orbSize);

    oCtx.fillStyle = '#ffffff';
    oCtx.beginPath();
    oCtx.arc(c, c, 6.2, 0, Math.PI * 2);
    oCtx.fill();
  }

  return { bgCanvas, orbCanvas, dpr: safeDpr };
}

export interface RenderRicochetSceneInput {
  ctx: CanvasRenderingContext2D;
  cache: RicochetRenderCache;
  blocks: GridBlock[];
  pickups: GridPickup[];
  balls: ActiveBall[];
  particles: RicochetParticle[];
  beams: BeamFlash[];
  shockwaves: ShockwaveFx[];
  callouts: FloatingCallout[];
  aimPoints: { x: number; y: number }[] | null;
  laserSightActive: boolean;
  launchX: number;
  landingMarkerX: number | null;
  readyBallCount: number;
  inDanger: boolean;
  isFiring: boolean;
  timeSec: number;
  shakeX: number;
  shakeY: number;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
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

function drawTrianglePath(
  ctx: CanvasRenderingContext2D,
  shape: GridBlock['shape'],
  x: number,
  y: number,
  w: number,
  h: number
) {
  ctx.beginPath();
  if (shape === 'tri-tl') {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x, y + h);
  } else if (shape === 'tri-tr') {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h);
  } else if (shape === 'tri-bl') {
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
  } else {
    ctx.moveTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.lineTo(x, y + h);
  }
  ctx.closePath();
}

export function renderRicochetScene(input: RenderRicochetSceneInput) {
  const {
    ctx,
    cache,
    blocks,
    pickups,
    balls,
    particles,
    beams,
    shockwaves,
    callouts,
    aimPoints,
    laserSightActive,
    launchX,
    landingMarkerX,
    readyBallCount,
    inDanger,
    isFiring,
    timeSec,
    shakeX,
    shakeY,
  } = input;

  const W = RICOCHET_CONFIG.ARENA_W;
  const H = RICOCHET_CONFIG.ARENA_H;

  ctx.save();
  ctx.translate(shakeX, shakeY);

  // 1. Static Background
  ctx.drawImage(cache.bgCanvas, 0, 0, W, H);

  // 2. Danger Laser Line at Row 8 border (pulses bright coral when any block sits at Row 7)
  const dangerAlpha = inDanger ? 0.55 + Math.sin(timeSec * 10) * 0.35 : 0.22;
  ctx.save();
  ctx.strokeStyle = inDanger
    ? `rgba(244, 63, 94, ${dangerAlpha.toFixed(2)})`
    : 'rgba(148, 163, 184, 0.2)';
  ctx.lineWidth = inDanger ? 2.5 : 1;
  ctx.setLineDash([7, 6]);
  ctx.beginPath();
  ctx.moveTo(RICOCHET_CONFIG.GRID_LEFT, RICOCHET_CONFIG.DANGER_LINE_Y);
  ctx.lineTo(W - RICOCHET_CONFIG.GRID_LEFT, RICOCHET_CONFIG.DANGER_LINE_Y);
  ctx.stroke();
  ctx.restore();

  // 3. Laser Beam Flashes
  for (const beam of beams) {
    ctx.save();
    ctx.globalAlpha = beam.alpha;
    ctx.strokeStyle = beam.color;
    ctx.lineWidth = 10 * beam.alpha;
    ctx.beginPath();
    if (beam.axis === 'h') {
      ctx.moveTo(4, beam.y);
      ctx.lineTo(W - 4, beam.y);
    } else {
      ctx.moveTo(beam.x, 4);
      ctx.lineTo(beam.x, RICOCHET_CONFIG.FLOOR_Y);
    }
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3 * beam.alpha;
    ctx.stroke();
    ctx.restore();
  }

  // 4. Blocks (Squares, 45° Triangles, Nova Bombs)
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const b of blocks) {
    const bounds = getCellBounds(b.col, b.row);
    const pal = getBlockPaletteForHp(b.hp, b.maxHp, b.shape);
    const bump = b.hitFlash > 0 ? 1 + b.hitFlash * 0.06 : 1;

    ctx.save();
    ctx.translate(bounds.cx, bounds.cy);
    ctx.scale(bump, bump);
    const x = -bounds.w * 0.5;
    const y = -bounds.h * 0.5;
    const w = bounds.w;
    const h = bounds.h;

    if (b.shape === 'square' || b.shape === 'bomb') {
      drawRoundedRectPath(ctx, x, y, w, h, 9);
      ctx.fillStyle = pal.bottom;
      ctx.fill();

      drawRoundedRectPath(ctx, x + 2, y + 2, w - 4, h - 5, 7);
      ctx.fillStyle = pal.top;
      ctx.fill();

      // Specular top gloss
      drawRoundedRectPath(ctx, x + 5, y + 4, w - 10, 8, 4);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.fill();

      drawRoundedRectPath(ctx, x, y, w, h, 9);
      ctx.strokeStyle = b.hitFlash > 0 ? '#ffffff' : pal.rim;
      ctx.lineWidth = b.hitFlash > 0 ? 2.5 : 1.5;
      ctx.stroke();

      if (b.shape === 'bomb') {
        // Subtle glowing hazard core ring
        ctx.strokeStyle = 'rgba(255, 237, 213, 0.65)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, w * 0.36, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      drawTrianglePath(ctx, b.shape, x, y, w, h);
      ctx.fillStyle = pal.top;
      ctx.fill();
      ctx.strokeStyle = b.hitFlash > 0 ? '#ffffff' : pal.rim;
      ctx.lineWidth = b.hitFlash > 0 ? 2.5 : 1.75;
      ctx.stroke();
    }

    if (b.hitFlash > 0) {
      if (b.shape === 'square' || b.shape === 'bomb') {
        drawRoundedRectPath(ctx, x, y, w, h, 9);
      } else {
        drawTrianglePath(ctx, b.shape, x, y, w, h);
      }
      ctx.fillStyle = `rgba(255, 255, 255, ${(b.hitFlash * 0.45).toFixed(2)})`;
      ctx.fill();
    }

    // Centered HP Label (shifted slightly into triangle centroid for triangles)
    let tx = 0;
    let ty = 0;
    if (b.shape === 'tri-tl') {
      tx = -w * 0.16;
      ty = -h * 0.16;
    } else if (b.shape === 'tri-tr') {
      tx = w * 0.16;
      ty = -h * 0.16;
    } else if (b.shape === 'tri-bl') {
      tx = -w * 0.16;
      ty = h * 0.16;
    } else if (b.shape === 'tri-br') {
      tx = w * 0.16;
      ty = h * 0.16;
    }

    ctx.fillStyle = 'rgba(4, 10, 28, 0.65)';
    ctx.font = `900 ${b.hp >= 100 ? 15 : 17}px system-ui, -apple-system, sans-serif`;
    ctx.fillText(b.shape === 'bomb' ? `💣${b.hp}` : String(b.hp), tx, ty + 1.5);
    ctx.fillStyle = pal.text;
    ctx.fillText(b.shape === 'bomb' ? `💣${b.hp}` : String(b.hp), tx, ty);
    ctx.restore();
  }

  // 5. Pickups (+1 Orb, H/V Lasers, Wallet Diamonds)
  for (const p of pickups) {
    const bounds = getCellBounds(p.col, p.row);
    const pulse = 1 + Math.sin(timeSec * 5 + p.id) * 0.08;
    ctx.save();
    ctx.translate(bounds.cx, bounds.cy);
    ctx.scale(pulse, pulse);

    if (p.kind === 'plusBall') {
      ctx.strokeStyle = p.hitFlash > 0 ? '#ffffff' : '#34d399';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 10px system-ui, sans-serif';
      ctx.fillText('+1', 0, -19);
    } else if (p.kind === 'diamond') {
      ctx.fillStyle = '#22d3ee';
      ctx.strokeStyle = '#ecfeff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(11, 0);
      ctx.lineTo(0, 13);
      ctx.lineTo(-11, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.moveTo(0, -13);
      ctx.lineTo(11, 0);
      ctx.lineTo(0, 0);
      ctx.lineTo(-11, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      const color = p.kind === 'laserH' ? '#22d3ee' : '#f472b6';
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, 13, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = color;
      ctx.beginPath();
      if (p.kind === 'laserH') {
        ctx.moveTo(-8, 0);
        ctx.lineTo(8, 0);
        ctx.moveTo(-4, -4);
        ctx.lineTo(-8, 0);
        ctx.lineTo(-4, 4);
        ctx.moveTo(4, -4);
        ctx.lineTo(8, 0);
        ctx.lineTo(4, 4);
      } else {
        ctx.moveTo(0, -8);
        ctx.lineTo(0, 8);
        ctx.moveTo(-4, -4);
        ctx.lineTo(0, -8);
        ctx.lineTo(4, -4);
        ctx.moveTo(-4, 4);
        ctx.lineTo(0, 8);
        ctx.lineTo(4, 4);
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  // 6. Shockwaves & Particles
  for (const sw of shockwaves) {
    ctx.save();
    ctx.globalAlpha = sw.alpha;
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (const pt of particles) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, pt.alpha);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 7. Trajectory Aiming Laser (before shooting)
  if (aimPoints && aimPoints.length >= 2 && !isFiring) {
    ctx.save();
    ctx.strokeStyle = laserSightActive ? '#facc15' : 'rgba(125, 211, 252, 0.85)';
    ctx.lineWidth = laserSightActive ? 2.6 : 2.2;
    ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = -(timeSec * 42) % 14;
    ctx.beginPath();
    ctx.moveTo(aimPoints[0].x, aimPoints[0].y);
    for (let i = 1; i < aimPoints.length; i++) {
      ctx.lineTo(aimPoints[i].x, aimPoints[i].y);
    }
    ctx.stroke();

    const tip = aimPoints[aimPoints.length - 1];
    ctx.setLineDash([]);
    ctx.fillStyle = laserSightActive ? '#fef08a' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(tip.x, tip.y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 8. Launcher Orb / Returning Convergence Marker on Floor
  const floorY = RICOCHET_CONFIG.FLOOR_Y;
  if (!isFiring) {
    ctx.drawImage(cache.orbCanvas, launchX - 16, floorY - 16, 32, 32);
    ctx.fillStyle = '#bae6fd';
    ctx.font = '800 12px system-ui, sans-serif';
    ctx.fillText(`x${readyBallCount}`, launchX, floorY + 14);
  } else if (landingMarkerX !== null) {
    ctx.save();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(landingMarkerX, floorY, 8.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(landingMarkerX, floorY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 9. Active In-Flight Orbs with Subtle Motion Tails
  for (const ball of balls) {
    if (ball.returned) continue;
    const spd = Math.hypot(ball.vx, ball.vy);
    if (spd > 10) {
      const tx = ball.x - (ball.vx / spd) * 16;
      const ty = ball.y - (ball.vy / spd) * 16;
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(ball.x, ball.y);
      ctx.stroke();
      ctx.restore();
    }
    ctx.drawImage(cache.orbCanvas, ball.x - 16, ball.y - 16, 32, 32);
  }

  // 10. Floating World Callouts
  for (const co of callouts) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, co.alpha);
    ctx.font = '900 13px system-ui, sans-serif';
    ctx.fillStyle = '#040a1a';
    ctx.fillText(co.text, co.x, co.y + 1.5);
    ctx.fillStyle = co.color;
    ctx.fillText(co.text, co.x, co.y);
    ctx.restore();
  }

  ctx.restore();
}
