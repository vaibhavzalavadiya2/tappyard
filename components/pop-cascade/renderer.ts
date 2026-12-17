// Pure Canvas 2D renderer for Pop Cascade (logical 360x640, night-arcade pachinko parlor).
// Zero mutations to RunState; reads RunState + ephemeral UI juice state only.

import {
  BOARD_BOTTOM,
  BOARD_LEFT,
  BOARD_RIGHT,
  BOARD_TOP,
  BH,
  BR,
  BW,
  PC_PALETTE,
  PR,
  RELICS,
  ROUNDS,
  SLOT_Y,
  SPAWN_Y,
  WL,
  WR,
} from '@/lib/pop-cascade/constants';
import { fmt } from '@/lib/pop-cascade/format';
import { canPop, lv, slots } from '@/lib/pop-cascade/sim';
import type { PegType, RelicId, RunState } from '@/lib/pop-cascade/types';

export interface ParticleFx {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  r: number;
  color: string;
}

export interface RingFx {
  x: number;
  y: number;
  r0: number;
  r1: number;
  life: number;
  maxLife: number;
  color: string;
  lineWidth: number;
}

export interface FloatTextFx {
  text: string;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface BannerFx {
  title: string;
  sub?: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface UiRenderState {
  displayTotal: number;
  multPulse: number; // 0..1 decaying scale pulse
  chainDisplay: number;
  chainFade: number; // 0..1.2 remaining seconds
  shake: number; // 0..1
  flash: number; // 0..1
  flashColor: string;
  particles: ParticleFx[];
  rings: RingFx[];
  texts: FloatTextFx[];
  banner: BannerFx | null;
  tallyChordFired: boolean;
  isDemo?: boolean;
  reducedMotion: boolean;
}

export function createInitialUiState(reducedMotion = false): UiRenderState {
  return {
    displayTotal: 0,
    multPulse: 0,
    chainDisplay: 0,
    chainFade: 0,
    shake: 0,
    flash: 0,
    flashColor: PC_PALETTE.cyan,
    particles: [],
    rings: [],
    texts: [],
    banner: null,
    tallyChordFired: false,
    reducedMotion,
  };
}

export interface CanvasFontSet {
  display: string;
  body: string;
}

export const DEFAULT_CANVAS_FONTS: CanvasFontSet = {
  display: '"Lilita One", Impact, system-ui, sans-serif',
  body: '"Fredoka", system-ui, -apple-system, sans-serif',
};

export function resolveCanvasFonts(canvas: HTMLCanvasElement | null): CanvasFontSet {
  if (!canvas || typeof window === 'undefined') return DEFAULT_CANVAS_FONTS;
  const root = canvas.closest('.pc-root') as HTMLElement | null;
  const displayEl = root?.querySelector('.pc-display') as HTMLElement | null;
  const bodyFamily = root ? getComputedStyle(root).fontFamily : '';
  const displayFamily = displayEl ? getComputedStyle(displayEl).fontFamily : '';
  return {
    display:
      displayFamily && !displayFamily.includes('var(')
        ? displayFamily
        : DEFAULT_CANVAS_FONTS.display,
    body:
      bodyFamily && !bodyFamily.includes('var(')
        ? bodyFamily
        : DEFAULT_CANVAS_FONTS.body,
  };
}

let cachedBg: HTMLCanvasElement | null = null;
function getBgCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (cachedBg) return cachedBg;
  const c = document.createElement('canvas');
  c.width = BW;
  c.height = BH;
  const b = c.getContext('2d');
  if (b) {
    const g = b.createLinearGradient(0, 0, 0, BH);
    g.addColorStop(0, PC_PALETTE.bgTop);
    g.addColorStop(0.55, PC_PALETTE.bg);
    g.addColorStop(1, PC_PALETTE.bgBot);
    b.fillStyle = g;
    b.fillRect(0, 0, BW, BH);

    // Subtle parlor radial spotlight behind pegboard
    const rg = b.createRadialGradient(BW * 0.5, 345, 24, BW * 0.5, 345, 245);
    rg.addColorStop(0, 'rgba(116, 62, 206, 0.34)');
    rg.addColorStop(0.65, 'rgba(66, 29, 128, 0.14)');
    rg.addColorStop(1, 'rgba(14, 6, 32, 0)');
    b.fillStyle = rg;
    b.fillRect(0, 0, BW, BH);

    // Subtle arcade dot lattice inside board area
    b.fillStyle = 'rgba(185, 162, 224, 0.05)';
    for (let y = 112; y <= 582; y += 20) {
      for (let x = 22; x <= BW - 22; x += 20) {
        b.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
      }
    }
  }
  cachedBg = c;
  return c;
}

function drawOutlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  fill: string,
  strokeWidth = 3.5,
): void {
  ctx.lineJoin = 'round';
  ctx.lineWidth = strokeWidth;
  ctx.strokeStyle = PC_PALETTE.outline;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = fill;
  ctx.fillText(text, x, y);
}

function drawGumball(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
): void {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.12, x, y, r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.45, '#ff9de0');
  g.addColorStop(1, '#d0359a');
  ctx.fillStyle = g;
  ctx.strokeStyle = PC_PALETTE.outline;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

export function pegColor(type: PegType): string {
  switch (type) {
    case 'orange':
      return PC_PALETTE.orange;
    case 'purple':
      return PC_PALETTE.purple;
    case 'green':
      return PC_PALETTE.lime;
    case 'bomb':
      return PC_PALETTE.bombRing;
    default:
      return PC_PALETTE.blue;
  }
}

function pegHiColor(type: PegType): string {
  switch (type) {
    case 'orange':
      return '#ffe3b3';
    case 'purple':
      return '#f0d4ff';
    case 'green':
      return '#d6ffe9';
    case 'bomb':
      return '#3c2556';
    default:
      return '#d1ecff';
  }
}

function pegDarkColor(type: PegType): string {
  switch (type) {
    case 'orange':
      return '#b24b08';
    case 'purple':
      return '#6d23aa';
    case 'green':
      return '#178753';
    case 'bomb':
      return '#0f061e';
    default:
      return '#2259ad';
  }
}

export function renderPopCascade(
  ctx: CanvasRenderingContext2D,
  run: RunState,
  ui: UiRenderState,
  time: number,
  fonts: CanvasFontSet = DEFAULT_CANVAS_FONTS,
): void {
  const FONT_DISPLAY = fonts.display;
  const FONT_BODY = fonts.body;
  const bg = getBgCanvas();
  if (bg) {
    ctx.drawImage(bg, 0, 0, BW, BH);
  } else {
    ctx.fillStyle = PC_PALETTE.bg;
    ctx.fillRect(0, 0, BW, BH);
  }

  ctx.save();
  if (!ui.reducedMotion && ui.shake > 0.01) {
    const mag = ui.shake * 7.5;
    ctx.translate(Math.sin(time * 95) * mag, Math.cos(time * 83) * mag);
  }

  // ===== 1. TOP HUD (y < 96) =====
  ctx.textBaseline = 'middle';

  // Top Pill Row (y = 5..26): ROUND pill + Gold pill + Balls
  ctx.fillStyle = 'rgba(36, 16, 63, 0.94)';
  ctx.strokeStyle = PC_PALETTE.line;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(12, 5, 100, 21, 10.5);
  ctx.fill();
  ctx.stroke();

  ctx.font = `400 14.5px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  drawOutlinedText(ctx, `ROUND ${run.round}/${ROUNDS}`, 62, 16, PC_PALETTE.ink, 3.2);

  // Gold pill (x 117..178)
  ctx.fillStyle = 'rgba(36, 16, 63, 0.94)';
  ctx.strokeStyle = PC_PALETTE.yellow;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(117, 5, 61, 21, 10.5);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = PC_PALETTE.yellow;
  ctx.strokeStyle = PC_PALETTE.outline;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(130, 15.5, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff9d6';
  ctx.beginPath();
  ctx.arc(128, 13.8, 1.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = `400 14.5px ${FONT_DISPLAY}`;
  ctx.textAlign = 'left';
  drawOutlinedText(ctx, fmt(run.gold), 140, 16, PC_PALETTE.yellow, 3);

  // Balls row pill on right
  const visibleBalls = Math.min(run.balls, 7);
  for (let i = 0; i < visibleBalls; i++) {
    drawGumball(ctx, 192 + i * 14, 15.5, 5);
  }
  if (run.balls > 7) {
    ctx.font = `700 11px ${FONT_BODY}`;
    ctx.textAlign = 'left';
    drawOutlinedText(ctx, `+${run.balls - 7}`, 192 + 7 * 14 - 2, 16, PC_PALETTE.ink, 2.5);
  }

  // Row 2: Quota Progress Bar (x 12..348, y 30..48)
  const qx = 12;
  const qy = 30;
  const qw = BW - 24;
  const qh = 18;
  ctx.fillStyle = PC_PALETTE.bgBot;
  ctx.strokeStyle = PC_PALETTE.line;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(qx, qy, qw, qh, 9);
  ctx.fill();
  ctx.stroke();

  const ratio = run.quota > 0 ? Math.min(1, Math.max(0, ui.displayTotal / run.quota)) : 0;
  if (ratio > 0) {
    const fillW = Math.max(14, (qw - 4) * ratio);
    const barGrad = ctx.createLinearGradient(qx, qy, qx + qw, qy);
    barGrad.addColorStop(0, PC_PALETTE.cyan);
    barGrad.addColorStop(0.55, '#68b9ff');
    barGrad.addColorStop(1, PC_PALETTE.pink);
    ctx.fillStyle = barGrad;
    ctx.beginPath();
    ctx.roundRect(qx + 2, qy + 2, fillW, qh - 4, 7);
    ctx.fill();

    // Subtle glass top highlight inside quota fill
    ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.beginPath();
    ctx.roundRect(qx + 4, qy + 2.5, Math.max(8, fillW - 4), 4.5, 3);
    ctx.fill();
  }
  ctx.font = `400 13px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  drawOutlinedText(
    ctx,
    `${fmt(Math.round(ui.displayTotal))} / ${fmt(run.quota)}`,
    BW * 0.5,
    qy + qh * 0.5 + 0.5,
    PC_PALETTE.ink,
    3.2,
  );

  // Row 3 (y 52..73): Persistent CHIPS x MULT pill (leaves clear gap above y=84 launcher!)
  const liveChips = run.drop ? run.drop.chips : 0;
  const liveMult = run.drop ? run.drop.mult : 1;
  ctx.fillStyle = 'rgba(24, 10, 48, 0.94)';
  ctx.strokeStyle = run.drop ? PC_PALETTE.pink : PC_PALETTE.line;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(12, 52, 206, 21, 10.5);
  ctx.fill();
  ctx.stroke();

  ctx.font = `700 9.5px ${FONT_BODY}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = PC_PALETTE.muted;
  ctx.fillText('CHIPS', 21, 63);

  ctx.font = `400 15px ${FONT_DISPLAY}`;
  ctx.textAlign = 'right';
  drawOutlinedText(ctx, fmt(liveChips), 112, 63, PC_PALETTE.cyan, 3);

  ctx.font = `400 13px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  drawOutlinedText(ctx, '×', 123, 63, PC_PALETTE.ink, 2.8);

  ctx.font = `700 9.5px ${FONT_BODY}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = PC_PALETTE.muted;
  ctx.fillText('MULT', 134, 63);

  const mScaleHud = ui.reducedMotion ? 1 : 1 + 0.25 * ui.multPulse;
  ctx.save();
  ctx.translate(188, 63);
  ctx.scale(mScaleHud, mScaleHud);
  ctx.font = `400 15px ${FONT_DISPLAY}`;
  ctx.textAlign = 'center';
  drawOutlinedText(ctx, `${liveMult.toFixed(1)}`, 0, 0, PC_PALETTE.pink, 3);
  ctx.restore();

  // Owned relic badges neatly right of equation pill (y=62.5)
  const ownedIds = (Object.keys(run.relics) as RelicId[]).filter((id) => lv(run, id) > 0);
  ownedIds.slice(0, 5).forEach((id, idx) => {
    const spec = RELICS.find((r) => r.id === id);
    if (!spec) return;
    const rx = BW - 22 - idx * 23;
    const ry = 62.5;
    ctx.fillStyle = PC_PALETTE.card2;
    ctx.strokeStyle = spec.c;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(rx, ry, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.font = `700 10.5px ${FONT_BODY}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = spec.c;
    ctx.fillText(spec.g, rx, ry + 0.5);

    const level = lv(run, id);
    if (level > 1) {
      ctx.font = `700 8px ${FONT_BODY}`;
      drawOutlinedText(ctx, `${level}`, rx + 6, ry + 7, PC_PALETTE.yellow, 2.2);
    }
  });

  // ===== 2. ROUNDED PACHINKO BOARD FRAME (x 4..356, y 96..628) =====
  ctx.save();
  ctx.fillStyle = 'rgba(20, 9, 44, 0.88)';
  ctx.strokeStyle = PC_PALETTE.pink;
  ctx.lineWidth = 3;
  ctx.shadowColor = PC_PALETTE.pink;
  ctx.shadowBlur = 14;
  ctx.beginPath();
  ctx.roundRect(
    BOARD_LEFT,
    BOARD_TOP,
    BOARD_RIGHT - BOARD_LEFT,
    BOARD_BOTTOM - BOARD_TOP,
    18,
  );
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Inner wall tracks x = WL..WR
  ctx.strokeStyle = 'rgba(90, 53, 160, 0.45)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(WL, BOARD_TOP + 6);
  ctx.lineTo(WL, SLOT_Y);
  ctx.moveTo(WR, BOARD_TOP + 6);
  ctx.lineTo(WR, SLOT_Y);
  ctx.stroke();

  // ===== 3. BOTTOM SLOTS & DIVIDERS =====
  const sl = run.drop?.slotsCache ?? slots(run);
  const pulseJack = 0.65 + 0.35 * Math.sin(time * 5.5);
  sl.forEach((s, i) => {
    const isJack = i === 3;
    const sw = s.x1 - s.x0;
    const sh = BOARD_BOTTOM - SLOT_Y - 2;
    ctx.save();
    const cupGrad = ctx.createLinearGradient(0, SLOT_Y, 0, BOARD_BOTTOM);
    if (isJack) {
      cupGrad.addColorStop(0, `rgba(255, 210, 63, ${0.42 + pulseJack * 0.22})`);
      cupGrad.addColorStop(1, 'rgba(184, 108, 12, 0.72)');
      ctx.strokeStyle = PC_PALETTE.yellow;
      ctx.shadowColor = PC_PALETTE.yellow;
      ctx.shadowBlur = 10;
    } else if (s.m >= 3) {
      cupGrad.addColorStop(0, 'rgba(192, 107, 255, 0.34)');
      cupGrad.addColorStop(1, 'rgba(72, 22, 120, 0.75)');
      ctx.strokeStyle = PC_PALETTE.purple;
    } else if (s.m >= 2) {
      cupGrad.addColorStop(0, 'rgba(89, 168, 255, 0.30)');
      cupGrad.addColorStop(1, 'rgba(22, 50, 118, 0.75)');
      ctx.strokeStyle = PC_PALETTE.blue;
    } else {
      cupGrad.addColorStop(0, 'rgba(76, 36, 132, 0.42)');
      cupGrad.addColorStop(1, 'rgba(26, 10, 52, 0.85)');
      ctx.strokeStyle = PC_PALETTE.line;
    }
    ctx.fillStyle = cupGrad;
    ctx.lineWidth = isJack ? 2.2 : 1.4;
    ctx.beginPath();
    ctx.roundRect(s.x0 + 2, SLOT_Y + 2, sw - 4, sh - 2, [4, 4, 10, 10]);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.font = `400 ${isJack ? 16 : 13.5}px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    drawOutlinedText(
      ctx,
      `×${s.m}`,
      (s.x0 + s.x1) * 0.5,
      SLOT_Y + sh * 0.5 + 2,
      isJack ? PC_PALETTE.yellow : PC_PALETTE.ink,
      3.2,
    );
    ctx.restore();
  });

  // Pink slot divider posts
  ctx.strokeStyle = PC_PALETTE.pink;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  for (let i = 1; i < sl.length; i++) {
    const bx = sl[i].x0;
    ctx.beginPath();
    ctx.moveTo(bx, SLOT_Y);
    ctx.lineTo(bx, BOARD_BOTTOM - 6);
    ctx.stroke();
  }

  // ===== 4. BUMPERS (r=14 at (50,500) & (310,500)) =====
  for (const u of run.bump) {
    const active = u.cool && u.cool > 0;
    const br = active ? u.r * 1.18 : u.r;
    ctx.save();
    if (active) {
      ctx.shadowColor = PC_PALETTE.pink;
      ctx.shadowBlur = 14;
    }
    const bgB = ctx.createRadialGradient(u.x - 4, u.y - 4, 2, u.x, u.y, br);
    bgB.addColorStop(0, '#ffd4f2');
    bgB.addColorStop(0.55, PC_PALETTE.pink);
    bgB.addColorStop(1, '#8c1765');
    ctx.fillStyle = bgB;
    ctx.strokeStyle = PC_PALETTE.outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(u.x, u.y, br, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // ===== 5. PEGS =====
  for (const p of run.pegs) {
    if (!p.alive) continue;
    const wobScale = 1 + 0.35 * p.wob;
    const r = PR * wobScale;

    if (p.lit) {
      // Soft additive radial glow (radius 3x peg)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glowR = PR * 3;
      const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, glowR);
      g.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
      g.addColorStop(0.45, 'rgba(56, 232, 255, 0.34)');
      g.addColorStop(1, 'rgba(56, 232, 255, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, glowR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Under-shadow
    ctx.fillStyle = 'rgba(13, 6, 32, 0.6)';
    ctx.beginPath();
    ctx.arc(p.x, p.y + 2.2, r, 0, Math.PI * 2);
    ctx.fill();

    // Soft outer tint halo on special unlit pegs
    if (!p.lit && p.type !== 'blue') {
      ctx.fillStyle =
        p.type === 'bomb'
          ? 'rgba(255, 90, 90, 0.22)'
          : p.type === 'orange'
            ? 'rgba(255, 154, 60, 0.18)'
            : p.type === 'purple'
              ? 'rgba(192, 107, 255, 0.18)'
              : 'rgba(76, 240, 160, 0.18)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, r + 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3D Glossy Sphere Fill
    if (p.lit) {
      const lg = ctx.createRadialGradient(p.x - r * 0.3, p.y - r * 0.3, 1, p.x, p.y, r);
      lg.addColorStop(0, '#ffffff');
      lg.addColorStop(0.65, '#e8fbff');
      lg.addColorStop(1, '#84ebff');
      ctx.fillStyle = lg;
      ctx.strokeStyle = PC_PALETTE.cyan;
    } else {
      const sg = ctx.createRadialGradient(p.x - r * 0.32, p.y - r * 0.35, 1, p.x, p.y, r);
      sg.addColorStop(0, pegHiColor(p.type));
      sg.addColorStop(0.42, p.type === 'bomb' ? PC_PALETTE.bombBody : pegColor(p.type));
      sg.addColorStop(1, pegDarkColor(p.type));
      ctx.fillStyle = sg;
      ctx.strokeStyle = p.type === 'bomb' ? PC_PALETTE.bombRing : PC_PALETTE.outline;
    }
    ctx.lineWidth = p.type === 'bomb' && !p.lit ? 2.2 : 1.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Crisp specular pinpoint
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.beginPath();
    ctx.arc(p.x - r * 0.3, p.y - r * 0.34, r * 0.22, 0, Math.PI * 2);
    ctx.fill();

    // Special peg emblems
    if (!p.lit) {
      if (p.type === 'purple') {
        ctx.font = `700 11px ${FONT_BODY}`;
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.fillText('×', p.x, p.y + 0.5);
      } else if (p.type === 'green') {
        ctx.font = `700 9.5px ${FONT_BODY}`;
        ctx.textAlign = 'center';
        ctx.fillStyle = PC_PALETTE.outline;
        ctx.fillText('+1', p.x, p.y + 0.5);
      } else if (p.type === 'bomb') {
        // Flickering yellow fuse spark on top right
        const flick = ui.reducedMotion ? 1 : 0.7 + 0.5 * Math.sin(time * 28 + p.x);
        ctx.fillStyle = PC_PALETTE.yellow;
        ctx.beginPath();
        ctx.arc(p.x + r * 0.65, p.y - r * 0.75, 2.3 * flick, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // ===== 6. AIM LAUNCHER OR ACTIVE BALLS =====
  if (run.state === 'aim') {
    const ax = run.aimX;
    // Dotted aim guide
    ctx.save();
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = 'rgba(255, 246, 255, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ax, SPAWN_Y + 10);
    ctx.lineTo(ax, SPAWN_Y + 46);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    drawGumball(ctx, ax, SPAWN_Y, BR + 1);

    if (!ui.isDemo && run.stats.drops < 2) {
      ctx.font = `400 13px ${FONT_DISPLAY}`;
      ctx.textAlign = 'center';
      drawOutlinedText(ctx, 'DRAG TO AIM · RELEASE TO DROP', BW * 0.5, 118, PC_PALETTE.cyan, 3.2);
    }
  }

  // Active balls + trails + pop readiness indicator
  const popReady = canPop(run);
  const litCount = run.drop?.lit ?? 0;

  for (let bIdx = 0; bIdx < run.bl.length; bIdx++) {
    const b = run.bl[bIdx];
    if (!b.alive) continue;

    // 10-point fading trail
    for (let i = 0; i < b.trail.length; i++) {
      const [tx, ty] = b.trail[i];
      const frac = (i + 1) / b.trail.length;
      ctx.fillStyle = `rgba(255, 95, 200, ${frac * 0.35})`;
      ctx.beginPath();
      ctx.arc(tx, ty, BR * frac * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }

    if (bIdx === 0) {
      if (popReady) {
        // Pulsing cyan additive ring (radius +6, ~3 Hz)
        const pulse = ui.reducedMotion ? 0 : Math.sin(time * Math.PI * 6) * 2.5;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(56, 232, 255, 0.85)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(b.x, b.y, BR + 6 + pulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (litCount > 0 && run.drop && run.drop.pops < run.drop.popsMax) {
        // Progress arc toward 3 lit pegs
        ctx.strokeStyle = PC_PALETTE.cyan;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(
          b.x,
          b.y,
          BR + 4,
          -Math.PI * 0.5,
          -Math.PI * 0.5 + Math.min(1, litCount / 3) * Math.PI * 2,
        );
        ctx.stroke();
      }
    }

    drawGumball(ctx, b.x, b.y, BR);
  }

  // ===== 7. CLEAN TAP = POP! PILL AT BOARD TOP =====
  if (run.state === 'fly' && run.drop && popReady && !ui.isDemo) {
    const pw = 128;
    const ph = 26;
    const px = (BW - pw) * 0.5;
    const py = 104;
    ctx.save();
    ctx.fillStyle = 'rgba(14, 6, 32, 0.92)';
    ctx.strokeStyle = PC_PALETTE.cyan;
    ctx.lineWidth = 2.2;
    ctx.shadowColor = PC_PALETTE.cyan;
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 13);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.font = `400 14.5px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    drawOutlinedText(ctx, 'TAP = POP!', BW * 0.5, py + 13.5, PC_PALETTE.cyan, 2.8);
    ctx.restore();
  }

  // ===== 8. ADDITIVE RINGS, PARTICLES, CHAIN COUNTER, FLOATING TEXTS =====
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const ring of ui.rings) {
    const p = 1 - ring.life / ring.maxLife;
    const rad = ring.r0 + (ring.r1 - ring.r0) * p;
    ctx.globalAlpha = Math.max(0, 1 - p);
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = ring.lineWidth;
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, rad, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (const pt of ui.particles) {
    const a = Math.max(0, pt.life / pt.maxLife);
    ctx.globalAlpha = a;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.r * (0.4 + 0.6 * a), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Chain counter at y = 340 (only for n >= 3, fades 1.2s after last boom)
  if (ui.chainDisplay >= 3 && ui.chainFade > 0) {
    const a = Math.min(1, ui.chainFade / 0.8);
    const sz = Math.min(42, 24 + ui.chainDisplay * 0.65);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = `400 ${Math.round(sz)}px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    drawOutlinedText(ctx, `CHAIN ${ui.chainDisplay}`, BW * 0.5, 340, PC_PALETTE.cyan, 4.8);
    ctx.restore();
  }

  // Floating hit / score / pop callout texts
  for (const ft of ui.texts) {
    const a = Math.min(1, (ft.life / ft.maxLife) * 1.6);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.font = `400 ${ft.size}px ${FONT_DISPLAY}`;
    ctx.textAlign = 'center';
    drawOutlinedText(ctx, ft.text, ft.x, ft.y, ft.color, 3.6);
    ctx.restore();
  }

  // ===== 9. TALLY PANEL (state === 'tally', 1.7s breakdown) =====
  if (run.state === 'tally' && run.tally) {
    const ty = run.tally;
    const t = run.tallyT;
    const px = 24;
    const py = 196;
    const pw = 312;
    const ph = 236;

    ctx.save();
    ctx.fillStyle = 'rgba(36, 16, 63, 0.96)';
    ctx.strokeStyle = PC_PALETTE.pink;
    ctx.lineWidth = 3;
    ctx.shadowColor = PC_PALETTE.pink;
    ctx.shadowBlur = 16;
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 20);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;

    // 0.00-0.35s: CHIPS counts up ease-out cubic
    const cProg = Math.min(1, t / 0.35);
    const cEase = 1 - Math.pow(1 - cProg, 3);
    const cShow = Math.round(ty.chips * cEase);

    // 0.35-0.70s: MULT eases 1.0 -> final
    const mProg = t >= 0.35 ? Math.min(1, (t - 0.35) / 0.35) : 0;
    const mShow = 1 + (ty.mult - 1) * mProg;

    ctx.textAlign = 'center';
    ctx.font = `700 12px ${FONT_BODY}`;
    ctx.fillStyle = PC_PALETTE.muted;
    ctx.fillText('DROP SCORE', BW * 0.5, py + 28);

    // Formula line: CHIPS x MULT x SLOT
    ctx.font = `400 22px ${FONT_DISPLAY}`;
    const chipPart = fmt(cShow);
    const multPart = mProg > 0 ? ` × ${mShow.toFixed(2)}` : '';
    const slotPart = t >= 0.7 ? ` × ${ty.slot}` : '';
    drawOutlinedText(ctx, chipPart, BW * 0.5 - (t >= 0.35 ? 58 : 0), py + 64, PC_PALETTE.cyan, 3.6);
    if (multPart) {
      drawOutlinedText(ctx, multPart, BW * 0.5 + 16, py + 64, PC_PALETTE.pink, 3.6);
    }
    if (slotPart) {
      drawOutlinedText(ctx, slotPart, BW * 0.5 + 94, py + 64, PC_PALETTE.yellow, 3.6);
    }

    // 1.00-1.50s: big TOTAL counts up with scale pulse (1 -> 1.25 -> 1)
    if (t >= 1.0) {
      const totProg = Math.min(1, (t - 1.0) / 0.5);
      const totVal = Math.floor(ty.score * (1 - Math.pow(1 - totProg, 3)));
      const pulsePhase = Math.max(0, 1 - Math.abs(t - 1.15) / 0.16);
      const totScale = ui.reducedMotion ? 1 : 1 + 0.25 * pulsePhase;

      ctx.save();
      ctx.translate(BW * 0.5, py + 132);
      ctx.scale(totScale, totScale);
      ctx.font = `400 44px ${FONT_DISPLAY}`;
      drawOutlinedText(ctx, fmt(totVal), 0, 0, PC_PALETTE.ink, 5);
      ctx.restore();
    }

    // 1.07s+: tier callout word
    if (t >= 1.07 && run.quota > 0) {
      const qRatio = ty.score / run.quota;
      let tier = '';
      let tierColor: string = PC_PALETTE.lime;
      if (qRatio >= 1.0) {
        tier = 'ONE-DROP CLEAR!!';
        tierColor = PC_PALETTE.yellow;
      } else if (qRatio >= 0.5) {
        tier = 'JUICY!';
        tierColor = PC_PALETTE.pink;
      } else if (qRatio >= 0.25) {
        tier = 'SWEET!';
        tierColor = PC_PALETTE.cyan;
      } else if (qRatio >= 0.1) {
        tier = 'NICE';
        tierColor = PC_PALETTE.lime;
      }
      if (tier) {
        ctx.font = `400 24px ${FONT_DISPLAY}`;
        drawOutlinedText(ctx, tier, BW * 0.5, py + 188, tierColor, 4.2);
      }
    }

    ctx.restore();
  }

  // ===== 10. ROUND / CLEAR BANNERS =====
  if (ui.banner && ui.banner.life > 0 && !ui.isDemo) {
    const a = Math.min(1, (ui.banner.life / ui.banner.maxLife) * 2.2);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(13, 6, 32, 0.85)';
    ctx.strokeStyle = ui.banner.color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(36, 260, BW - 72, ui.banner.sub ? 68 : 48, 16);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = `400 24px ${FONT_DISPLAY}`;
    drawOutlinedText(
      ctx,
      ui.banner.title,
      BW * 0.5,
      ui.banner.sub ? 284 : 284,
      ui.banner.color,
      4,
    );
    if (ui.banner.sub) {
      ctx.font = `700 13px ${FONT_BODY}`;
      ctx.fillStyle = PC_PALETTE.ink;
      ctx.fillText(ui.banner.sub, BW * 0.5, 310);
    }
    ctx.restore();
  }

  // Screen flash (additive/subtle overlay when reducedMotion false)
  if (!ui.reducedMotion && ui.flash > 0.01) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.28, ui.flash * 0.28);
    ctx.fillStyle = ui.flashColor;
    ctx.fillRect(0, 0, BW, BH);
    ctx.restore();
  }

  ctx.restore();
}
