import { SLIP_SHATTER_CONFIG } from './config';
import type { GameRenderer, TouchIndicatorState } from './rendererTypes';
import type { SlipShatterSimulation } from './simulation';

/**
 * Shared 2D overlay layer rendering razor-sharp world-projected floating HUD callouts
 * ("PERFECT SNAP!", "CHAIN x4!") and the optional Concept-6 touch drag reticle cleanly.
 */
export function drawOverlayPopups(
  ctx: CanvasRenderingContext2D,
  cssW: number,
  cssH: number,
  project: (wx: number, wy: number, wz?: number) => { sx: number; sy: number },
  sim: SlipShatterSimulation,
  touchHint: TouchIndicatorState
): void {
  ctx.clearRect(0, 0, cssW, cssH);

  // First-time onboarding world cue: highlight closest opening seam only until player completes 1st lifetime snap
  if (sim.mode === 'playing' && sim.lifetimeSnaps === 0 && sim.candidateGaps.length > 0) {
    let bestGap = sim.candidateGaps[0];
    let bestDist = Infinity;
    for (const gap of sim.candidateGaps) {
      const d = Math.hypot(gap.midX - sim.playerX, gap.midY - sim.playerY);
      if (d < bestDist) {
        bestDist = d;
        bestGap = gap;
      }
    }
    const midPt = project(bestGap.midX, bestGap.midY, 0.35);
    const bounce = Math.sin(performance.now() * 0.0065) * 5;
    const tagSize = Math.round(Math.max(11, Math.min(13.5, cssW * 0.015)));

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Crisp pulsing cyan aim chevron pointing straight into gap center
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.92)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(midPt.sx - 8, midPt.sy + 14 + bounce);
    ctx.lineTo(midPt.sx, midPt.sy + 5 + bounce);
    ctx.lineTo(midPt.sx + 8, midPt.sy + 14 + bounce);
    ctx.stroke();

    // Compact dark pill reading "SLIP BETWEEN" so objective is effortless on first sight
    ctx.font = `800 ${tagSize}px system-ui, -apple-system, Segoe UI, sans-serif`;
    const label = 'SLIP BETWEEN';
    const textW = ctx.measureText(label).width;
    const pw = textW + 18;
    const ph = tagSize + 10;
    const py = midPt.sy - 26;
    ctx.fillStyle = 'rgba(7, 15, 32, 0.86)';
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.78)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.roundRect(midPt.sx - pw * 0.5, py - ph * 0.5, pw, ph, 999);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#a5f3fc';
    ctx.fillText(label, midPt.sx, py + 0.5);
    ctx.restore();
  }

  // Floating precision & chain popups cleanly projected above world events
  for (const p of sim.pops) {
    if (!p.active) continue;
    const t = p.life / p.maxLife;
    const alpha = Math.min(1, t * 2.2);
    const popScale = p.scale * (1 + (1 - Math.min(1, (1 - t) * 4)) * 0.14);
    const pt = project(p.x, p.y, 0.9);
    const fontSize = Math.round(Math.max(15, Math.min(24, cssW * 0.022)) * popScale);

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `900 ${fontSize}px system-ui, -apple-system, Segoe UI, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const fill =
      p.tone === 'lime'
        ? '#86ff70'
        : p.tone === 'orange'
        ? '#ffb347'
        : p.tone === 'gold'
        ? '#fde047'
        : '#67e8f9';

    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(4, 9, 18, 0.9)';
    ctx.shadowColor = fill;
    ctx.shadowBlur = 12;
    ctx.strokeText(p.text, pt.sx, pt.sy);
    ctx.fillStyle = fill;
    ctx.fillText(p.text, pt.sx, pt.sy);
    ctx.restore();
  }

  // Sleek 1:1 mobile touch target crosshair + subtle finger ripple (zero thumb occlusion)
  if (touchHint.visible && sim.mode === 'playing') {
    const pPt = project(sim.playerX, sim.playerY, 0.25);
    const tPt = project(touchHint.worldTargetX, touchHint.worldTargetY, 0.25);
    const distPx = Math.hypot(tPt.sx - pPt.sx, tPt.sy - pPt.sy);

    ctx.save();
    if (distPx > 6) {
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.38)';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(pPt.sx, pPt.sy);
      ctx.lineTo(tPt.sx, tPt.sy);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.strokeStyle = 'rgba(103, 232, 249, 0.85)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(tPt.sx, tPt.sy, 10, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#5bff38';
    ctx.beginPath();
    ctx.arc(tPt.sx, tPt.sy, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Very subtle translucent ring right under finger so touch tracking feels grounded
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.24)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(touchHint.anchorX, touchHint.anchorY, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  void SLIP_SHATTER_CONFIG;
}

/**
 * Lightweight 2.5D Canvas fallback renderer used automatically if WebGL 2 is unavailable.
 * Shares exact tilted scale mapping and color tokens with the WebGL2 renderer.
 */
export class SlipShatterCanvasFallback implements GameRenderer {
  readonly isWebGL = false;
  private canvas: HTMLCanvasElement;
  private overlay: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private octx: CanvasRenderingContext2D;
  private cssW = 800;
  private cssH = 500;
  private dpr = 1;
  private scale = 24;
  private centerX = 400;
  private centerY = 250;
  private tiltY = 0.88;

  constructor(canvas: HTMLCanvasElement, overlay: HTMLCanvasElement) {
    this.canvas = canvas;
    this.overlay = overlay;
    const c = canvas.getContext('2d');
    const o = overlay.getContext('2d');
    if (!c || !o) throw new Error('2D canvas context unavailable');
    this.ctx = c;
    this.octx = o;
  }

  resize(cssWidth: number, cssHeight: number, dpr: number): void {
    this.cssW = Math.max(1, cssWidth);
    this.cssH = Math.max(1, cssHeight);
    this.dpr = Math.max(1, dpr);

    this.canvas.width = Math.round(this.cssW * this.dpr);
    this.canvas.height = Math.round(this.cssH * this.dpr);
    this.overlay.width = Math.round(this.cssW * this.dpr);
    this.overlay.height = Math.round(this.cssH * this.dpr);

    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.octx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private computeProjection(sim: SlipShatterSimulation): void {
    const padW = sim.bounds.halfW * 2 + 2.2;
    const padH = (sim.bounds.halfH * 2 + 2.6) * this.tiltY;
    this.scale = Math.min((this.cssW - 24) / padW, (this.cssH - 72) / padH);
    this.centerX = this.cssW * 0.5;
    this.centerY = this.cssH * 0.53;
  }

  private toScreen = (wx: number, wy: number, wz = 0): { sx: number; sy: number } => {
    return {
      sx: this.centerX + wx * this.scale,
      sy: this.centerY + wy * this.scale * this.tiltY - wz * this.scale * 0.48,
    };
  };

  screenToWorld(cssX: number, cssY: number): { x: number; y: number } {
    return {
      x: (cssX - this.centerX) / this.scale,
      y: (cssY - this.centerY) / (this.scale * this.tiltY),
    };
  }

  render(sim: SlipShatterSimulation, timeSec: number, touchHint: TouchIndicatorState): void {
    this.computeProjection(sim);
    const ctx = this.ctx;
    const w = this.cssW;
    const h = this.cssH;

    // Dark navy charcoal backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0c1324');
    bg.addColorStop(1, '#070b14');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    if (sim.shakeMag > 0.005) {
      const ang = timeSec * 75;
      ctx.translate(Math.cos(ang) * sim.shakeMag * 8, Math.sin(ang * 1.3) * sim.shakeMag * 6);
    }

    const tl = this.toScreen(-sim.bounds.halfW, -sim.bounds.halfH);
    const br = this.toScreen(sim.bounds.halfW, sim.bounds.halfH);
    const rw = br.sx - tl.sx;
    const rh = br.sy - tl.sy;

    // Arena floor & subtle steel grid
    ctx.fillStyle = '#09101f';
    ctx.beginPath();
    ctx.roundRect(tl.sx, tl.sy, rw, rh, 14);
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.1)';
    ctx.lineWidth = 1;
    const step = 1.75;
    for (let gx = -Math.floor(sim.bounds.halfW); gx <= sim.bounds.halfW; gx += step) {
      const p0 = this.toScreen(gx, -sim.bounds.halfH);
      const p1 = this.toScreen(gx, sim.bounds.halfH);
      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy);
      ctx.lineTo(p1.sx, p1.sy);
      ctx.stroke();
    }
    for (let gy = -Math.floor(sim.bounds.halfH); gy <= sim.bounds.halfH; gy += step) {
      const p0 = this.toScreen(-sim.bounds.halfW, gy);
      const p1 = this.toScreen(sim.bounds.halfW, gy);
      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy);
      ctx.lineTo(p1.sx, p1.sy);
      ctx.stroke();
    }
    ctx.restore();

    // Chamfered Cyan Arena Border Rail
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.25)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.roundRect(tl.sx, tl.sy, rw, rh, 14);
    ctx.stroke();
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(tl.sx, tl.sy, rw, rh, 14);
    ctx.stroke();

    // Candidate cyan gap tension filaments (only close & perfect imminent gaps)
    for (const gap of sim.candidateGaps) {
      if (gap.tier === 'normal') continue;
      const pA = this.toScreen(gap.ax, gap.ay);
      const pB = this.toScreen(gap.bx, gap.by);
      ctx.save();
      ctx.strokeStyle =
        gap.tier === 'perfect'
          ? `rgba(103, 232, 249, ${0.45 + 0.35 * gap.tension01})`
          : `rgba(34, 211, 238, ${0.18 + 0.22 * gap.tension01})`;
      ctx.lineWidth = gap.tier === 'perfect' ? 2.4 : 1.3;
      ctx.beginPath();
      ctx.moveTo(pA.sx, pA.sy);
      ctx.lineTo(pB.sx, pB.sy);
      ctx.stroke();
      ctx.restore();
    }

    // Shock rings
    for (const r of sim.rings) {
      if (!r.active) continue;
      const p = this.toScreen(r.x, r.y);
      const frac = 1 - r.life / r.maxLife;
      const rad = (r.r0 + (r.r1 - r.r0) * frac) * this.scale;
      ctx.save();
      ctx.globalAlpha = Math.max(0, (1 - frac) * 0.8);
      ctx.strokeStyle = r.tone === 'orange' ? '#ff8424' : '#22d3ee';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(p.sx, p.sy, rad, rad * this.tiltY, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Player trail
    if (sim.trail.length >= 2) {
      for (let i = 0; i < sim.trail.length - 1; i++) {
        const a = this.toScreen(sim.trail[i].x, sim.trail[i].y, 0.28);
        const b = this.toScreen(sim.trail[i + 1].x, sim.trail[i + 1].y, 0.28);
        const alpha = (1 - i / sim.trail.length) * 0.7;
        ctx.strokeStyle = `rgba(91, 255, 56, ${alpha})`;
        ctx.lineWidth = Math.max(1.5, (1 - i / sim.trail.length) * this.scale * 0.48);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(a.sx, a.sy);
        ctx.lineTo(b.sx, b.sy);
        ctx.stroke();
      }
    }

    // Glass fragments
    for (const f of sim.fragments) {
      if (!f.active) continue;
      const fp = this.toScreen(f.x, f.y, f.z);
      const sz = f.scale * this.scale * 0.72;
      ctx.save();
      ctx.globalAlpha = Math.min(1, f.life / f.maxLife);
      ctx.translate(fp.sx, fp.sy);
      ctx.rotate(f.rz);
      ctx.fillStyle = f.hot > 0.75 ? '#ff7b24' : '#e03112';
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-sz, -sz * 0.5);
      ctx.lineTo(sz, 0);
      ctx.lineTo(-sz * 0.3, sz * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Chain shards
    for (const sh of sim.shards) {
      if (!sh.active) continue;
      const sp = this.toScreen(sh.x, sh.y, 0.4);
      ctx.save();
      ctx.translate(sp.sx, sp.sy);
      ctx.rotate(sh.yaw);
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.moveTo(this.scale * 0.45, 0);
      ctx.lineTo(-this.scale * 0.35, -this.scale * 0.14);
      ctx.lineTo(-this.scale * 0.35, this.scale * 0.14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Hazards (3D shaded sphere approximation with cracks + shadow)
    for (const hz of sim.hazards) {
      const spShadow = this.toScreen(hz.x + hz.radius * 0.16, hz.y + hz.radius * 0.18, 0);
      const spBody = this.toScreen(hz.x, hz.y, hz.radius * 0.55);
      const pxR = hz.radius * this.scale;

      if (hz.state === 'spawning') {
        ctx.save();
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(spBody.sx, spBody.sy, pxR, pxR * this.tiltY, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        continue;
      }

      // Ground contact shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
      ctx.beginPath();
      ctx.ellipse(spShadow.sx, spShadow.sy, pxR * 0.96, pxR * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();

      // Glossy red-orange sphere gradient
      const grad = ctx.createRadialGradient(
        spBody.sx - pxR * 0.35,
        spBody.sy - pxR * 0.35,
        pxR * 0.08,
        spBody.sx,
        spBody.sy,
        pxR
      );
      grad.addColorStop(0, '#ffae6e');
      grad.addColorStop(0.28, '#ff4d1a');
      grad.addColorStop(0.75, '#b61c09');
      grad.addColorStop(1, '#5e0b05');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(spBody.sx, spBody.sy, pxR, 0, Math.PI * 2);
      ctx.fill();

      // Internal glowing crack lines rotating cleanly
      ctx.save();
      ctx.beginPath();
      ctx.arc(spBody.sx, spBody.sy, pxR * 0.96, 0, Math.PI * 2);
      ctx.clip();
      ctx.translate(spBody.sx, spBody.sy);
      ctx.rotate(hz.rotAngle);
      ctx.strokeStyle = hz.archetype === 'seeker' ? '#ffe07d' : '#ff9a2e';
      ctx.lineWidth = hz.archetype === 'monolith' ? 2.6 : 1.7;
      ctx.beginPath();
      ctx.moveTo(-pxR * 0.5, -pxR * 0.25);
      ctx.lineTo(pxR * 0.05, pxR * 0.1);
      ctx.lineTo(pxR * 0.55, -pxR * 0.35);
      ctx.moveTo(pxR * 0.05, pxR * 0.1);
      ctx.lineTo(-pxR * 0.18, pxR * 0.65);
      ctx.stroke();
      ctx.restore();
    }

    // Player luminous white + lime sphere
    const ppShadow = this.toScreen(sim.playerX + 0.15, sim.playerY + 0.18, 0);
    const ppBody = this.toScreen(sim.playerX, sim.playerY, 0.35);
    const pR = SLIP_SHATTER_CONFIG.playerVisRadius * this.scale;
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(ppShadow.sx, ppShadow.sy, pR * 0.95, pR * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();

    const pAura = ctx.createRadialGradient(ppBody.sx, ppBody.sy, pR * 0.4, ppBody.sx, ppBody.sy, pR * 1.9);
    pAura.addColorStop(0, 'rgba(255,255,255,1)');
    pAura.addColorStop(0.42, 'rgba(91,255,56,0.95)');
    pAura.addColorStop(0.72, 'rgba(91,255,56,0.32)');
    pAura.addColorStop(1, 'rgba(91,255,56,0)');
    ctx.fillStyle = pAura;
    ctx.beginPath();
    ctx.arc(ppBody.sx, ppBody.sy, pR * 1.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ppBody.sx, ppBody.sy, pR * 0.68, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    drawOverlayPopups(this.octx, w, h, this.toScreen, sim, touchHint);
  }

  dispose(): void {
    // 2D contexts release with GC upon unmount
  }
}
