// Jam Out — Neo-Brutalist Sticker Style Canvas 2D Renderer (360 x 440)
// Flat solid fills, 3px #111 ink outlines, hard offset shadows, zero gradients, zero glow.

import { JAM_OUT_CONFIG } from './config';
import { DX, DY } from './generator';
import { getComboBarTierColor } from './logic';
import type { BoardLayoutMetrics, JamOutDir, JamOutPiece, SlidingPieceAnim } from './types';

export interface StickerParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rot: number;
  vrot: number;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'square' | 'confetti' | 'sparkle';
}

export interface ComicWordPop {
  text: string;
  x: number;
  y: number;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
  isStarburst: boolean;
}

export interface FloatingTag {
  text: string;
  x: number;
  y: number;
  color: string;
  life: number;
  maxLife: number;
  scale?: number;
}

export interface BlockerHighlight {
  pieceId: number;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  timer: number;
}

export interface JamOutVisualState {
  pieces: JamOutPiece[];
  totalPieces: number;
  piecesLeft: number;
  sliding: SlidingPieceAnim[];
  layout: BoardLayoutMetrics;
  timeSec: number;
  levelElapsedSec: number;
  combo: number;
  comboTimerSec: number;
  comboPopTimer: number;
  unlockTimers: Map<number, number>;
  hintPieceId: number | null;
  hoveredPieceId: number | null;
  blockerHighlight: BlockerHighlight | null;
  boardShakeTimer: number;
  boardBounceTimer: number;
  edgeFlashColor: string | null;
  edgeFlashAlpha: number;
  particles: StickerParticle[];
  wordPops: ComicWordPop[];
  floatingTags: FloatingTag[];
  reducedMotion: boolean;
}

function easeOutBack(x: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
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

function getPieceSpanRect(
  piece: JamOutPiece,
  layout: BoardLayoutMetrics
): { x: number; y: number; w: number; h: number; headCx: number; headCy: number } {
  const { ox, oy, cell } = layout;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const c of piece.cells) {
    if (c.x < minX) minX = c.x;
    if (c.x > maxX) maxX = c.x;
    if (c.y < minY) minY = c.y;
    if (c.y > maxY) maxY = c.y;
  }
  const inset = Math.max(2, Math.round(cell * 0.08));
  const x = ox + minX * cell + inset;
  const y = oy + minY * cell + inset;
  const w = (maxX - minX + 1) * cell - inset * 2;
  const h = (maxY - minY + 1) * cell - inset * 2;
  const head = piece.cells[piece.cells.length - 1];
  const headCx = ox + (head.x + 0.5) * cell;
  const headCy = oy + (head.y + 0.5) * cell;
  return { x, y, w, h, headCx, headCy };
}

function drawDirectionArrow(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  dir: JamOutDir,
  cell: number
): void {
  const s = Math.max(5.5, cell * 0.24);
  ctx.save();
  ctx.translate(cx, cy);
  if (dir === 'L') ctx.rotate(Math.PI);
  else if (dir === 'D') ctx.rotate(Math.PI / 2);
  else if (dir === 'U') ctx.rotate(-Math.PI / 2);

  // Bold neo-brutalist black chevron/arrow head on piece front cell
  ctx.fillStyle = JAM_OUT_CONFIG.PALETTE.ink;
  ctx.beginPath();
  ctx.moveTo(s * 0.85, 0);
  ctx.lineTo(-s * 0.5, -s * 0.72);
  ctx.lineTo(-s * 0.22, -s * 0.22);
  ctx.lineTo(-s * 0.85, -s * 0.22);
  ctx.lineTo(-s * 0.85, s * 0.22);
  ctx.lineTo(-s * 0.22, s * 0.22);
  ctx.lineTo(-s * 0.5, s * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawStickerPiece(
  ctx: CanvasRenderingContext2D,
  piece: JamOutPiece,
  layout: BoardLayoutMetrics,
  opts: {
    scale?: number;
    scaleX?: number;
    scaleY?: number;
    offsetX?: number;
    offsetY?: number;
    shadowOffset?: number;
    alpha?: number;
    redFlash?: number;
    whiteFlash?: number;
    isHinted?: boolean;
    isHovered?: boolean;
    timeSec?: number;
  }
): void {
  const span = getPieceSpanRect(piece, layout);
  const rx = Math.max(5, Math.min(10, layout.cell * 0.24));
  const hoverLift = opts.isHovered ? -1.5 : 0;
  const cx = span.x + span.w * 0.5 + (opts.offsetX ?? 0) + hoverLift;
  const cy = span.y + span.h * 0.5 + (opts.offsetY ?? 0) + hoverLift;
  const sx = (opts.scale ?? 1) * (opts.scaleX ?? 1);
  const sy = (opts.scale ?? 1) * (opts.scaleY ?? 1);
  if (sx <= 0.02 || sy <= 0.02) return;

  const baseColor =
    JAM_OUT_CONFIG.PALETTE.pieces[piece.color % JAM_OUT_CONFIG.PALETTE.pieces.length];
  const shadowOff = opts.shadowOffset ?? (opts.isHovered ? 5 : 3.5);

  ctx.save();
  ctx.globalAlpha = opts.alpha ?? 1;
  ctx.translate(cx, cy);
  ctx.scale(sx, sy);

  const halfW = span.w * 0.5;
  const halfH = span.h * 0.5;

  // Hard offset ink shadow (no blur!)
  ctx.fillStyle = JAM_OUT_CONFIG.PALETTE.ink;
  drawRoundedRectPath(ctx, -halfW + shadowOff, -halfH + shadowOff, span.w, span.h, rx);
  ctx.fill();

  // Flat solid fill body
  ctx.fillStyle = baseColor;
  drawRoundedRectPath(ctx, -halfW, -halfH, span.w, span.h, rx);
  ctx.fill();

  // Crisp flat glossy sticker highlight bar (top-left flat pill, no gradient)
  const horiz = piece.dir === 'L' || piece.dir === 'R';
  ctx.fillStyle = opts.isHovered ? 'rgba(255, 255, 255, 0.58)' : 'rgba(255, 255, 255, 0.42)';
  if (horiz) {
    drawRoundedRectPath(ctx, -halfW + 5, -halfH + 3.5, Math.max(8, span.w - 10), 4, 2);
  } else {
    drawRoundedRectPath(ctx, -halfW + 3.5, -halfH + 5, 4, Math.max(8, span.h - 10), 2);
  }
  ctx.fill();

  // Bump red flash or unlock white flash
  if ((opts.redFlash ?? 0) > 0) {
    ctx.fillStyle = `rgba(255, 90, 95, ${Math.min(0.75, opts.redFlash ?? 0)})`;
    drawRoundedRectPath(ctx, -halfW, -halfH, span.w, span.h, rx);
    ctx.fill();
  } else if ((opts.whiteFlash ?? 0) > 0) {
    ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.75, opts.whiteFlash ?? 0)})`;
    drawRoundedRectPath(ctx, -halfW, -halfH, span.w, span.h, rx);
    ctx.fill();
  }

  // Thick 3px #111 neo-brutalist ink outline
  ctx.strokeStyle = JAM_OUT_CONFIG.PALETTE.ink;
  ctx.lineWidth = 2.8;
  drawRoundedRectPath(ctx, -halfW, -halfH, span.w, span.h, rx);
  ctx.stroke();

  // Hint dashed ring highlight around hinted piece
  if (opts.isHinted) {
    const pulse = 1 + 0.05 * Math.sin((opts.timeSec ?? 0) * 10);
    ctx.save();
    ctx.scale(pulse, pulse);
    ctx.strokeStyle = JAM_OUT_CONFIG.PALETTE.teal;
    ctx.lineWidth = 3.2;
    ctx.setLineDash([5, 4]);
    drawRoundedRectPath(ctx, -halfW - 4, -halfH - 4, span.w + 8, span.h + 8, rx + 3);
    ctx.stroke();
    ctx.restore();
  }

  // Arrow on the head cell relative to span center
  const relHeadX = span.headCx - (span.x + span.w * 0.5);
  const relHeadY = span.headCy - (span.y + span.h * 0.5);
  drawDirectionArrow(ctx, relHeadX, relHeadY, piece.dir, layout.cell);

  ctx.restore();
}

function drawGraphPaperBackground(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = JAM_OUT_CONFIG.PALETTE.ground;
  ctx.fillRect(0, 0, w, h);

  const pitch = JAM_OUT_CONFIG.CANVAS.gridSpacingPx;
  ctx.strokeStyle = JAM_OUT_CONFIG.PALETTE.gridInk;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = pitch * 0.5; x < w; x += pitch) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = pitch * 0.5; y < h; y += pitch) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();
}

function drawTopStatusBar(
  ctx: CanvasRenderingContext2D,
  state: JamOutVisualState
): void {
  const { combo, comboTimerSec, comboPopTimer, totalPieces, piecesLeft } = state;
  const isComboActive = combo >= 2 && comboTimerSec > 0;

  if (!isComboActive && totalPieces <= 0) return;

  const popScale =
    isComboActive && !state.reducedMotion && comboPopTimer > 0
      ? 1 + 0.25 * (comboPopTimer / 0.25)
      : 1;

  ctx.save();
  ctx.translate(180, 21);
  ctx.scale(popScale, popScale);

  // Sticker pill backing
  ctx.fillStyle = JAM_OUT_CONFIG.PALETTE.ink;
  drawRoundedRectPath(ctx, -112 + 3, -15 + 3, 224, 30, 10);
  ctx.fill();

  const isFever = isComboActive && combo >= 5;
  ctx.fillStyle = isFever ? '#fff7d6' : JAM_OUT_CONFIG.PALETTE.paper;
  drawRoundedRectPath(ctx, -112, -15, 224, 30, 10);
  ctx.fill();
  ctx.strokeStyle = JAM_OUT_CONFIG.PALETTE.ink;
  ctx.lineWidth = isFever ? 3 : 2.6;
  ctx.stroke();

  const barW = 200;
  const barX = -100;
  const barY = 7;

  if (isComboActive) {
    const tierColor = getComboBarTierColor(combo);
    const frac = clamp(comboTimerSec / JAM_OUT_CONFIG.TIMING.comboWindowSec, 0, 1);

    ctx.fillStyle = JAM_OUT_CONFIG.PALETTE.ink;
    ctx.font = '900 12px "Archivo Black", "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`COMBO x${combo}`, -100, -3);

    const badge = combo >= 8 ? 'FEVER!' : combo >= 5 ? 'MAX x5' : 'CHAIN';
    ctx.font = '900 10px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = tierColor === JAM_OUT_CONFIG.PALETTE.yellow ? '#b45309' : tierColor;
    ctx.fillText(badge, 100, -3);

    ctx.fillStyle = '#e2e8f0';
    drawRoundedRectPath(ctx, barX, barY, barW, 5, 2.5);
    ctx.fill();

    ctx.fillStyle = tierColor;
    drawRoundedRectPath(ctx, barX, barY, Math.max(4, barW * frac), 5, 2.5);
    ctx.fill();
  } else {
    const cleared = Math.max(0, totalPieces - piecesLeft);
    const frac = clamp(cleared / Math.max(1, totalPieces), 0, 1);
    const isFinalStretch = piecesLeft > 0 && piecesLeft <= 3;

    ctx.fillStyle = JAM_OUT_CONFIG.PALETTE.ink;
    ctx.font = '900 11px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`CLEAR ${cleared} / ${totalPieces}`, -100, -3);

    ctx.textAlign = 'right';
    ctx.fillStyle =
      piecesLeft === 0
        ? JAM_OUT_CONFIG.PALETTE.teal
        : isFinalStretch
          ? JAM_OUT_CONFIG.PALETTE.coral
          : 'rgba(17,17,17,0.6)';
    ctx.fillText(
      piecesLeft === 0 ? 'DONE!' : isFinalStretch ? `FINAL ${piecesLeft}!` : `${Math.round(frac * 100)}%`,
      100,
      -3
    );

    ctx.fillStyle = '#e2e8f0';
    drawRoundedRectPath(ctx, barX, barY, barW, 5, 2.5);
    ctx.fill();

    if (frac > 0) {
      ctx.fillStyle =
        piecesLeft === 0
          ? JAM_OUT_CONFIG.PALETTE.yellow
          : isFinalStretch
            ? JAM_OUT_CONFIG.PALETTE.coral
            : JAM_OUT_CONFIG.PALETTE.teal;
      drawRoundedRectPath(ctx, barX, barY, Math.max(5, barW * frac), 5, 2.5);
      ctx.fill();
    }

    // 25% / 50% / 75% tick marks
    ctx.fillStyle = 'rgba(17,17,17,0.35)';
    for (const q of [0.25, 0.5, 0.75]) {
      ctx.fillRect(barX + barW * q - 0.5, barY, 1.2, 5);
    }
  }

  ctx.strokeStyle = JAM_OUT_CONFIG.PALETTE.ink;
  ctx.lineWidth = 1.2;
  drawRoundedRectPath(ctx, barX, barY, barW, 5, 2.5);
  ctx.stroke();

  ctx.restore();
}

function drawSpeedLinesForSlide(
  ctx: CanvasRenderingContext2D,
  sl: SlidingPieceAnim,
  layout: BoardLayoutMetrics,
  offsetPx: number,
  s: number
): void {
  if (s <= 0.04) return;
  const span = getPieceSpanRect(sl.piece, layout);
  const cx = span.x + span.w * 0.5 + DX[sl.piece.dir] * offsetPx;
  const cy = span.y + span.h * 0.5 + DY[sl.piece.dir] * offsetPx;
  const tailLen = (14 + 22 * s) * (1 - s * 0.4);
  const dirX = DX[sl.piece.dir];
  const dirY = DY[sl.piece.dir];
  const perpX = -dirY;
  const perpY = dirX;
  const halfAlong = (dirX !== 0 ? span.w : span.h) * 0.5;
  const halfAcross = (dirX !== 0 ? span.h : span.w) * 0.34;

  ctx.save();
  ctx.globalAlpha = 0.75 * (1 - s * 0.5);
  ctx.strokeStyle = JAM_OUT_CONFIG.PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (const lane of [-1, 0, 1]) {
    const sx = cx - dirX * (halfAlong + 4) + perpX * (lane * halfAcross);
    const sy = cy - dirY * (halfAlong + 4) + perpY * (lane * halfAcross);
    const mult = lane === 0 ? 1.15 : 0.78;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - dirX * tailLen * mult, sy - dirY * tailLen * mult);
    ctx.stroke();
  }
  ctx.restore();
}

function drawBlockerClash(ctx: CanvasRenderingContext2D, blocker: BlockerHighlight | null): void {
  if (!blocker || blocker.timer <= 0) return;
  const prog = clamp(blocker.timer / JAM_OUT_CONFIG.TIMING.blockerFlashDurationSec, 0, 1);

  ctx.save();
  ctx.globalAlpha = prog;

  // Dashed clash line from tapped piece to blocker cell
  ctx.strokeStyle = JAM_OUT_CONFIG.PALETTE.coral;
  ctx.lineWidth = 3.2;
  ctx.setLineDash([6, 4]);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(blocker.fromX, blocker.fromY);
  ctx.lineTo(blocker.toX, blocker.toY);
  ctx.stroke();
  ctx.setLineDash([]);

  // Chunky X impact marker on the blocking cell
  const sz = 7 + (1 - prog) * 4;
  ctx.translate(blocker.toX, blocker.toY);
  ctx.fillStyle = JAM_OUT_CONFIG.PALETTE.yellow;
  ctx.strokeStyle = JAM_OUT_CONFIG.PALETTE.ink;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, sz + 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = JAM_OUT_CONFIG.PALETTE.ink;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-sz * 0.55, -sz * 0.55);
  ctx.lineTo(sz * 0.55, sz * 0.55);
  ctx.moveTo(sz * 0.55, -sz * 0.55);
  ctx.lineTo(-sz * 0.55, sz * 0.55);
  ctx.stroke();

  ctx.restore();
}

function drawParticles(ctx: CanvasRenderingContext2D, state: JamOutVisualState): void {
  for (const p of state.particles) {
    const t = clamp(1 - p.life / p.maxLife, 0, 1);
    ctx.save();
    ctx.globalAlpha = t;
    ctx.translate(p.x, p.y);
    if (!state.reducedMotion) ctx.rotate(p.rot);

    if (p.shape === 'sparkle') {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = JAM_OUT_CONFIG.PALETTE.ink;
      ctx.lineWidth = 1.5;
      const r = p.size * (0.6 + 0.5 * t);
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.35, -r * 0.35);
      ctx.lineTo(r, 0);
      ctx.lineTo(r * 0.35, r * 0.35);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.35, r * 0.35);
      ctx.lineTo(-r, 0);
      ctx.lineTo(-r * 0.35, -r * 0.35);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      ctx.strokeStyle = JAM_OUT_CONFIG.PALETTE.ink;
      ctx.lineWidth = 1.4;
      const w = p.size;
      const h = p.shape === 'confetti' ? p.size * 0.58 : p.size;
      ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
      ctx.strokeRect(-w * 0.5, -h * 0.5, w, h);
    }
    ctx.restore();
  }
}

function drawComicWordsAndTags(
  ctx: CanvasRenderingContext2D,
  state: JamOutVisualState
): void {
  for (const pop of state.wordPops) {
    const progress = clamp(pop.life / pop.maxLife, 0, 1);
    const enter = state.reducedMotion ? 1 : easeOutBack(Math.min(1, progress * 3.4));
    const exitAlpha = progress > 0.72 ? 1 - (progress - 0.72) / 0.28 : 1;

    ctx.save();
    ctx.globalAlpha = clamp(exitAlpha, 0, 1);
    ctx.translate(pop.x, pop.y);
    ctx.scale(pop.scale * enter, pop.scale * enter);

    if (pop.isStarburst) {
      ctx.save();
      if (!state.reducedMotion) ctx.rotate(state.timeSec * 1.4);
      const pts = 14;
      ctx.beginPath();
      for (let i = 0; i < pts; i++) {
        const ang = (i / pts) * Math.PI * 2;
        const rad = i % 2 === 0 ? 54 : 38;
        const sx = Math.cos(ang) * rad;
        const sy = Math.sin(ang) * (rad * 0.68);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      // Hard shadow offset behind starburst
      ctx.save();
      ctx.translate(4, 4);
      ctx.fillStyle = JAM_OUT_CONFIG.PALETTE.ink;
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = pop.color;
      ctx.fill();
      ctx.strokeStyle = JAM_OUT_CONFIG.PALETTE.ink;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }

    ctx.font = '900 22px "Archivo Black", "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = JAM_OUT_CONFIG.PALETTE.ink;
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.strokeText(pop.text, 0, 0);
    ctx.fillStyle = JAM_OUT_CONFIG.PALETTE.paper;
    ctx.fillText(pop.text, 0, 0);
    ctx.restore();
  }

  for (const tag of state.floatingTags) {
    const progress = clamp(tag.life / tag.maxLife, 0, 1);
    const alpha = progress > 0.68 ? clamp(1 - (progress - 0.68) / 0.32, 0, 1) : 1;
    const pop = state.reducedMotion ? 1 : easeOutBack(Math.min(1, progress * 4.5));
    const scale = (tag.scale ?? 1) * pop;
    const tx = clamp(tag.x, 42, 318);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(tx, tag.y);
    ctx.scale(scale, scale);
    ctx.font = '900 16px "Archivo Black", "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = JAM_OUT_CONFIG.PALETTE.ink;
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeText(tag.text, 0, 0);
    ctx.fillStyle = tag.color;
    ctx.fillText(tag.text, 0, 0);
    ctx.restore();
  }
}

export function renderJamOutScene(
  ctx: CanvasRenderingContext2D,
  state: JamOutVisualState
): void {
  const { logicalWidth: W, logicalHeight: H } = JAM_OUT_CONFIG.CANVAS;
  const { ox, oy, boardWidth, boardHeight, cell, cols, rows } = state.layout;

  ctx.save();
  drawGraphPaperBackground(ctx, W, H);

  // Screen-edge neo-brutalist solid border flash
  if (state.edgeFlashColor && state.edgeFlashAlpha > 0.02 && !state.reducedMotion) {
    ctx.save();
    ctx.globalAlpha = state.edgeFlashAlpha;
    ctx.strokeStyle = state.edgeFlashColor;
    ctx.lineWidth = 12;
    ctx.strokeRect(6, 6, W - 12, H - 12);
    ctx.restore();
  }

  // Board shake offset during bump + subtle celebratory bounce on clear
  let shakeX = 0;
  let shakeY = 0;
  if (state.boardShakeTimer > 0 && !state.reducedMotion) {
    const amp = (state.boardShakeTimer / JAM_OUT_CONFIG.TIMING.bumpDurationSec) * 5;
    shakeX = Math.sin(state.timeSec * 65) * amp;
    shakeY = Math.cos(state.timeSec * 52) * (amp * 0.7);
  }

  let boardScale = 1;
  if (state.boardBounceTimer > 0 && !state.reducedMotion) {
    const bProg = 1 - state.boardBounceTimer / JAM_OUT_CONFIG.TIMING.boardBounceDurationSec;
    boardScale = 1 + 0.032 * Math.sin(bProg * Math.PI);
  }

  const boardCx = ox + boardWidth * 0.5;
  const boardCy = oy + boardHeight * 0.5;

  ctx.save();
  ctx.translate(boardCx + shakeX, boardCy + shakeY);
  ctx.scale(boardScale, boardScale);
  ctx.translate(-boardCx, -boardCy);

  // White Board Panel + 5px Hard Offset Shadow + 3px Ink Border
  const boardPad = 6;
  const bx = ox - boardPad;
  const by = oy - boardPad;
  const bw = boardWidth + boardPad * 2;
  const bh = boardHeight + boardPad * 2;

  ctx.fillStyle = JAM_OUT_CONFIG.PALETTE.ink;
  drawRoundedRectPath(ctx, bx + 5, by + 5, bw, bh, 12);
  ctx.fill();

  ctx.fillStyle = JAM_OUT_CONFIG.PALETTE.paper;
  drawRoundedRectPath(ctx, bx, by, bw, bh, 12);
  ctx.fill();
  ctx.strokeStyle = JAM_OUT_CONFIG.PALETTE.ink;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Faint dot at each grid cell center
  ctx.fillStyle = 'rgba(17, 17, 17, 0.16)';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.beginPath();
      ctx.arc(ox + (c + 0.5) * cell, oy + (r + 0.5) * cell, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Draw Alive Stationary Pieces with Staggered Spawn & Unlock Pulse & Bump Shake
  for (let i = 0; i < state.pieces.length; i++) {
    const p = state.pieces[i];
    if (!p.alive) continue;

    // Staggered easeOutBack entrance
    let spawnScale = 1;
    if (!state.reducedMotion) {
      const startAt = i * JAM_OUT_CONFIG.TIMING.spawnStaggerSec;
      const localT = (state.levelElapsedSec - startAt) / JAM_OUT_CONFIG.TIMING.spawnItemDurationSec;
      if (localT < 0) spawnScale = 0;
      else if (localT < 1) spawnScale = Math.max(0, easeOutBack(localT));
    }
    if (spawnScale <= 0.01) continue;

    // Unlock newly-free pulse (+14% scale + white flash)
    const unlockLeft = state.unlockTimers.get(p.id) ?? 0;
    let unlockScale = 1;
    let whiteFlash = 0;
    if (unlockLeft > 0 && !state.reducedMotion) {
      const uProg = unlockLeft / JAM_OUT_CONFIG.TIMING.unlockPulseDurationSec;
      const bell = Math.sin(uProg * Math.PI);
      unlockScale = 1 + 0.14 * bell;
      whiteFlash = bell * 0.68;
    }

    // Bump shake along axis (0.28s) + red flash overlay (including blocker flash!)
    let bumpOffsetX = 0;
    let bumpOffsetY = 0;
    let redFlash = 0;
    if (p.bump > 0) {
      const bProg = p.bump / JAM_OUT_CONFIG.TIMING.bumpDurationSec;
      redFlash = bProg * 0.72;
      if (!state.reducedMotion) {
        const osc = Math.sin(bProg * Math.PI * 6) * 5 * bProg;
        bumpOffsetX = DX[p.dir] * osc;
        bumpOffsetY = DY[p.dir] * osc;
      }
    } else if (state.blockerHighlight && state.blockerHighlight.pieceId === p.id && state.blockerHighlight.timer > 0) {
      const blProg = state.blockerHighlight.timer / JAM_OUT_CONFIG.TIMING.blockerFlashDurationSec;
      redFlash = blProg * 0.55;
    }

    drawStickerPiece(ctx, p, state.layout, {
      scale: spawnScale * unlockScale,
      offsetX: bumpOffsetX,
      offsetY: bumpOffsetY,
      redFlash,
      whiteFlash,
      isHinted: state.hintPieceId === p.id,
      isHovered: state.hoveredPieceId === p.id && p.bump <= 0 && !state.reducedMotion,
      timeSec: state.timeSec,
    });
  }

  // Draw Exiting Sliding Pieces (Pull-back anticipation, Speed lines, Stretch & Squash, 50% end fade)
  for (const sl of state.sliding) {
    const pullSec = JAM_OUT_CONFIG.TIMING.pullDurationSec;
    const pullDist = JAM_OUT_CONFIG.TIMING.pullDistanceRatio * cell;
    let offset = 0;
    let s = 0;

    if (sl.t < pullSec) {
      offset = -pullDist * (sl.t / pullSec);
    } else {
      s = clamp((sl.t - pullSec) / (sl.dur - pullSec), 0, 1);
      offset = -pullDist + (sl.distPx + pullDist) * s * s;
    }

    const horiz = sl.piece.dir === 'L' || sl.piece.dir === 'R';
    const stretch = state.reducedMotion ? 1 : 1 + 0.28 * s;
    const squash = state.reducedMotion ? 1 : 1 - 0.14 * s;
    const scaleX = horiz ? stretch : squash;
    const scaleY = horiz ? squash : stretch;
    const alpha = 1 - 0.5 * s;

    if (!state.reducedMotion && sl.t > pullSec) {
      drawSpeedLinesForSlide(ctx, sl, state.layout, offset, s);
    }

    drawStickerPiece(ctx, sl.piece, state.layout, {
      scaleX,
      scaleY,
      offsetX: DX[sl.piece.dir] * offset,
      offsetY: DY[sl.piece.dir] * offset,
      alpha,
    });
  }

  if (!state.reducedMotion) {
    drawBlockerClash(ctx, state.blockerHighlight);
  }

  ctx.restore(); // end board shake transform

  // Progress / Combo Bar inside top 44px reserve
  drawTopStatusBar(ctx, state);

  // Particles & Comic Words
  drawParticles(ctx, state);
  drawComicWordsAndTags(ctx, state);

  ctx.restore();
}
