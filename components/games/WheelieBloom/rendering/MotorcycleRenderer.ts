import { WHEELIE_CONFIG } from '@/lib/games/wheelie-bloom/config';
import type { MotorcycleState, Vec2 } from '@/lib/games/wheelie-bloom/types';
import type { GlowAtlas } from '../engine/GlowAtlas';

export interface BikeAnchors {
  /** Handlebar grip in bike-local coords (origin = rear axle, +Y UP). */
  grip: Vec2;
  /** Footpeg in bike-local coords (origin = rear axle, +Y UP). */
  peg: Vec2;
  /** Saddle hip anchor in bike-local coords (origin = rear axle, +Y UP). */
  seat: Vec2;
  /** Front wheel axle in bike-local coords. */
  frontAxle: Vec2;
}

/**
 * Computes articulated bike anchors dynamically reflecting front fork & rear shock compression.
 * All coordinates are in bike-local space: origin at rear axle center, +X forward, +Y UP.
 */
export function getBikeAnchors(bike: MotorcycleState): BikeAnchors {
  const wb = WHEELIE_CONFIG.BIKE.wheelbase;
  const fDrop = bike.frontCompression * 8.5;
  const rDrop = bike.rearCompression * 4.5;
  return {
    grip: { x: 46, y: 49 - fDrop * 0.55 - rDrop * 0.45 },
    peg: { x: 25, y: 5 - rDrop * 0.4 },
    seat: { x: 16, y: 31 - rDrop * 0.85 },
    frontAxle: { x: wb, y: 0 + fDrop * 0.2 },
  };
}

/**
 * Draws the chunky retro scrambler knobby tire with cream outer tread blocks,
 * golden rim, brake rotor, hub & radial spokes.
 */
function drawScramblerWheel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  wheelAngle: number,
  isFront: boolean,
): void {
  const C = WHEELIE_CONFIG.COLORS;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-wheelAngle); // clockwise forward roll in Canvas +Y-down space

  // 1. Cream scalloped knobby tread lugs around the outer tire perimeter (signature poster look!)
  const lugCount = isFront ? 16 : 18;
  ctx.fillStyle = C.cream;
  for (let i = 0; i < lugCount; i++) {
    const a = (i / lugCount) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.roundRect(r - 3.6, -2.4, 4.9, 4.8, 1.3);
    ctx.fill();
    ctx.restore();
  }

  // 2. Thick black rubber tire casing
  ctx.fillStyle = C.tireBlack;
  ctx.beginPath();
  ctx.arc(0, 0, r - 1.9, 0, Math.PI * 2);
  ctx.fill();

  // 3. Bright golden wheel rim ring
  const rimOuter = r * 0.67;
  const rimInner = r * 0.49;
  ctx.fillStyle = C.gold;
  ctx.beginPath();
  ctx.arc(0, 0, rimOuter, 0, Math.PI * 2);
  ctx.fill();

  // Subtle rim shine arc
  ctx.strokeStyle = C.cream;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(0, 0, rimOuter - 1.8, -Math.PI * 0.85, -Math.PI * 0.35);
  ctx.stroke();

  // 4. Inner dark wheel cavity
  ctx.fillStyle = C.darkMetal;
  ctx.beginPath();
  ctx.arc(0, 0, rimInner, 0, Math.PI * 2);
  ctx.fill();

  // 5. Crisp wheel spokes
  ctx.strokeStyle = '#3B4C73';
  ctx.lineWidth = 1.35;
  const spokeCount = 8;
  for (let i = 0; i < spokeCount; i++) {
    const a = (i / spokeCount) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 3.5, Math.sin(a) * 3.5);
    ctx.lineTo(Math.cos(a) * rimInner, Math.sin(a) * rimInner);
    ctx.stroke();
  }

  // 6. Central steel brake disc & golden axle nut
  ctx.fillStyle = C.steelLight;
  ctx.beginPath();
  ctx.arc(0, 0, 6.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = C.gold;
  ctx.beginPath();
  ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws the detailed retro stunt motorcycle matching the uploaded poster closely:
 * - Red sculpted tank with twin gold stripes
 * - Cream horizontal cylinder cooling fins
 * - Diagonal golden coil-spring rear shock
 * - Perforated cream exhaust heat-shield muffler (4 holes)
 * - Front telescopic forks with suspension compression
 * - Orbiting golden charge beads around the front tire during HOLD
 * - Bold multi-spike golden landing starburst splash on tire contact
 */
export function renderMotorcycleBackAndFrame(
  ctx: CanvasRenderingContext2D,
  bike: MotorcycleState,
  anchors: BikeAnchors,
  glows: GlowAtlas,
  rimTintColor: string | null,
  C: import('@/lib/games/wheelie-bloom/career').Paint = WHEELIE_CONFIG.COLORS,
): void {
  const wb = WHEELIE_CONFIG.BIKE.wheelbase;
  const rr = WHEELIE_CONFIG.BIKE.rearWheelRadius;
  const fr = WHEELIE_CONFIG.BIKE.frontWheelRadius;
  const chassisDrop = bike.rearCompression * 4.5 + bike.engineVib * 0.55;
  const forkDrop = bike.frontCompression * 8.5;

  // Rear knobby tire (at local origin 0,0)
  drawScramblerWheel(ctx, 0, 0, rr, bike.wheelAngle, false);

  // Front knobby tire (at local (wb, 0), slightly raised vertically on landing squash via chassis drop)
  drawScramblerWheel(ctx, wb, 0, fr, bike.wheelAngle, true);

  // Subtle headlight warm beam cone extending forward in bike space
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const beamGrad = ctx.createLinearGradient(wb + 2, -41 + forkDrop * 0.4, wb + 98, -32 + forkDrop * 0.4);
  beamGrad.addColorStop(0, 'rgba(255, 240, 197, 0.24)');
  beamGrad.addColorStop(1, 'rgba(255, 240, 197, 0)');
  ctx.fillStyle = beamGrad;
  ctx.beginPath();
  ctx.moveTo(wb - 8, -42 + forkDrop * 0.5);
  ctx.lineTo(wb + 104, -56 + forkDrop * 0.4);
  ctx.lineTo(wb + 104, -8 + forkDrop * 0.4);
  ctx.lineTo(wb - 8, -32 + forkDrop * 0.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Rear swingarm + lower chain line
  ctx.strokeStyle = C.midMetal;
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(28, -5 + chassisDrop * 0.5);
  ctx.stroke();

  ctx.strokeStyle = C.creamShade;
  ctx.lineWidth = 1.6;
  ctx.setLineDash([3, 2.5]);
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.lineTo(28, 3 + chassisDrop * 0.5);
  ctx.stroke();
  ctx.setLineDash([]);

  // Detailed retro engine crankcase & horizontal cream cooling fins
  const engY = -12 + chassisDrop;
  ctx.fillStyle = C.darkMetal;
  ctx.beginPath();
  ctx.roundRect(22, engY - 12, 30, 22, 6);
  ctx.fill();
  ctx.strokeStyle = C.steelLight;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Horizontal cylinder cooling fins (cream ribs straight from reference poster!)
  ctx.fillStyle = C.cream;
  for (let i = 0; i < 4; i++) {
    ctx.fillRect(28, engY - 11 + i * 3.8, 17, 1.9);
  }
  // Golden engine side badge / clutch cover
  ctx.fillStyle = C.midMetal;
  ctx.beginPath();
  ctx.arc(33, engY + 4, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.gold;
  ctx.beginPath();
  ctx.arc(33, engY + 4, 2.1, 0, Math.PI * 2);
  ctx.fill();

  // Lower exhaust header curving underneath crankcase
  ctx.strokeStyle = C.bikeRedDark;
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(45, engY - 2);
  ctx.quadraticCurveTo(54, engY + 12, 32, engY + 13);
  ctx.lineTo(14, engY + 8);
  ctx.stroke();

  // Swept-up perforated cream muffler heat shield (iconic 4-hole plate from reference!)
  ctx.save();
  ctx.translate(15, engY + 4);
  ctx.rotate(-0.46);
  ctx.fillStyle = C.darkMetal;
  ctx.beginPath();
  ctx.roundRect(-24, -4.5, 32, 9.5, 4);
  ctx.fill();
  ctx.fillStyle = C.cream;
  ctx.beginPath();
  ctx.roundRect(-20, -3.2, 24, 6.8, 3);
  ctx.fill();
  ctx.fillStyle = C.darkMetal;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.arc(-15.5 + i * 5.2, 0.2, 1.55, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Exposed diagonal golden coil-spring rear shock absorber (compresses cleanly!)
  const shockBotX = 4;
  const shockBotY = -8;
  const shockTopX = 16;
  const shockTopY = -28 + chassisDrop;
  ctx.strokeStyle = C.steelLight;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(shockBotX, shockBotY);
  ctx.lineTo(shockTopX, shockTopY);
  ctx.stroke();

  // Zigzag golden coil spring
  const coils = 5;
  ctx.strokeStyle = C.gold;
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= coils; i++) {
    const t = 0.16 + (i / coils) * 0.68;
    const bx = shockBotX + (shockTopX - shockBotX) * t;
    const by = shockBotY + (shockTopY - shockBotY) * t;
    const side = i % 2 === 0 ? -4.2 : 4.2;
    const nx = (shockTopY - shockBotY) / Math.hypot(shockTopX - shockBotX, shockTopY - shockBotY);
    const ny = -(shockTopX - shockBotX) / Math.hypot(shockTopX - shockBotX, shockTopY - shockBotY);
    if (i === 0) ctx.moveTo(bx + nx * side * 0.5, by + ny * side * 0.5);
    else ctx.lineTo(bx + nx * side, by + ny * side);
  }
  ctx.stroke();

  // Arched red rear fender
  ctx.strokeStyle = C.bikeRed;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, rr + 3.5, Math.PI * 1.12, Math.PI * 1.62);
  ctx.stroke();

  // Front red high-mounted scrambler fender + telescopic fork tubes
  const neckX = 56;
  const neckY = -40 + chassisDrop * 0.5 + forkDrop * 0.65;
  // Fork lower steel slider (bottomed on landing!)
  ctx.strokeStyle = C.cream;
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(wb, 0);
  ctx.lineTo(neckX + 9, neckY + 19);
  ctx.stroke();
  // Fork upper vermilion red stanchion shroud
  ctx.strokeStyle = C.bikeRed;
  ctx.lineWidth = 6.2;
  ctx.beginPath();
  ctx.moveTo(neckX + 10, neckY + 21);
  ctx.lineTo(neckX, neckY);
  ctx.stroke();
  // Golden fork triple-clamp bolt accents
  ctx.fillStyle = C.gold;
  ctx.fillRect(neckX - 2, neckY + 1, 7, 3);
  ctx.fillRect(neckX + 2, neckY + 10, 7, 3);

  // Scrambler front fender lip
  ctx.fillStyle = C.bikeRed;
  ctx.beginPath();
  ctx.moveTo(wb - 14, neckY + 18);
  ctx.quadraticCurveTo(wb + 2, neckY + 11, wb + 19, neckY + 18);
  ctx.lineTo(wb + 16, neckY + 21);
  ctx.quadraticCurveTo(wb + 1, neckY + 16, wb - 12, neckY + 21);
  ctx.closePath();
  ctx.fill();

  // Sculpted vermilion red teardrop fuel tank + dual golden racing stripes
  ctx.save();
  ctx.fillStyle = C.bikeRed;
  ctx.beginPath();
  ctx.moveTo(26, -28 + chassisDrop);
  ctx.quadraticCurveTo(30, -45 + chassisDrop, 51, -43 + chassisDrop * 0.6 + forkDrop * 0.45);
  ctx.quadraticCurveTo(58, -41 + chassisDrop * 0.6 + forkDrop * 0.45, 56, -28 + chassisDrop * 0.7 + forkDrop * 0.3);
  ctx.lineTo(27, -23 + chassisDrop);
  ctx.closePath();
  ctx.fill();

  // Dual golden racing stripes across the side of the fuel tank (poster signature!)
  ctx.strokeStyle = C.gold;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(32, -32 + chassisDrop);
  ctx.lineTo(50, -37 + chassisDrop * 0.65 + forkDrop * 0.4);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(34, -27.5 + chassisDrop);
  ctx.lineTo(51.5, -32.2 + chassisDrop * 0.65 + forkDrop * 0.4);
  ctx.stroke();

  // Subtle top highlight / dynamic firework rim light on tank
  ctx.strokeStyle = rimTintColor ?? C.bikeRedLight;
  ctx.lineWidth = rimTintColor ? 2.4 : 1.6;
  ctx.beginPath();
  ctx.moveTo(33, -39.5 + chassisDrop);
  ctx.quadraticCurveTo(43, -43.5 + chassisDrop * 0.7, 51, -41.5 + chassisDrop * 0.65 + forkDrop * 0.4);
  ctx.stroke();
  ctx.restore();

  // Classic dark saddle seat + red rear tail cowl
  ctx.fillStyle = C.bikeRed;
  ctx.beginPath();
  ctx.moveTo(-4, -30 + chassisDrop);
  ctx.lineTo(14, -31 + chassisDrop);
  ctx.lineTo(10, -23 + chassisDrop);
  ctx.lineTo(-9, -24 + chassisDrop);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = C.darkMetal;
  ctx.beginPath();
  ctx.moveTo(4, -30 + chassisDrop);
  ctx.quadraticCurveTo(18, -32.5 + chassisDrop, 32, -28 + chassisDrop);
  ctx.lineTo(29, -23 + chassisDrop);
  ctx.lineTo(4, -26 + chassisDrop);
  ctx.closePath();
  ctx.fill();

  // Classic round headlight shell + warm cream glowing lens
  ctx.fillStyle = C.darkMetal;
  ctx.beginPath();
  ctx.ellipse(wb - 14, neckY - 2, 5.5, 7, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.cream;
  ctx.beginPath();
  ctx.ellipse(wb - 11.2, neckY - 1.5, 2.8, 5.8, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.drawImage(glows.gold, wb - 20, neckY - 14, 24, 24);

  // Red handlebar riser & grip
  ctx.strokeStyle = C.bikeRed;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(neckX - 1, neckY);
  ctx.lineTo(anchors.grip.x, -anchors.grip.y);
  ctx.stroke();

  // Footpeg metal stud
  ctx.fillStyle = C.steelLight;
  ctx.beginPath();
  ctx.roundRect(anchors.peg.x - 4, -anchors.peg.y - 2, 8, 4, 1.5);
  ctx.fill();

  // HOLD panel iconic golden dotted charge beads arcing tightly around front wheel!
  if (bike.holding && bike.charge > 0.04) {
    const stage = bike.chargeStage;
    const count = 9;
    const arcStart = -Math.PI * 0.92;
    const arcEnd = Math.PI * 0.08;
    const beadR = fr + 7.5 + (stage === 4 ? Math.sin(bike.idlePhase * 16) * 2 : 0);

    // Subtle wheel rim golden aura proportional to charge
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.2 + bike.charge * 0.36;
    const gSize = (fr * 2.5 + bike.charge * 18);
    ctx.drawImage(glows.gold, wb - gSize * 0.5, -gSize * 0.5, gSize, gSize);
    ctx.restore();

    // Orbiting dotted golden charge beads (matching HOLD panel verbatim!)
    for (let i = 0; i < count; i++) {
      const u = i / (count - 1);
      if (u > bike.charge * 1.08) break;
      const a = arcStart + u * (arcEnd - arcStart);
      const bx = wb + Math.cos(a) * beadR;
      const by = Math.sin(a) * beadR;
      const dotR = stage === 4 ? 2.8 : 1.9 + u * 0.8;
      ctx.fillStyle = stage === 4 && i % 2 === 0 ? C.cream : C.gold;
      ctx.beginPath();
      ctx.arc(bx, by, dotR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stage 4 crisp max-charge pulse ring around front tire
    if (stage === 4) {
      const pulse = 0.5 + 0.5 * Math.sin(bike.idlePhase * 14);
      ctx.strokeStyle = C.cream;
      ctx.globalAlpha = 0.38 + pulse * 0.35;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(wb, 0, fr + 12 + pulse * 3, arcStart - 0.1, arcEnd + 0.1);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }
}

/**
 * Renders the bold retro golden starburst splash at the exact asphalt contact point
 * when the front tire slams down (matching RELEASE panel verbatim!).
 */
export function renderLandingStarburst(
  ctx: CanvasRenderingContext2D,
  screenX: number,
  roadY: number,
  scale: number,
  flashNorm: number,
  glows: GlowAtlas,
): void {
  if (flashNorm <= 0) return;
  const C = WHEELIE_CONFIG.COLORS;
  const grow = 1 - flashNorm;
  const spread = (28 + grow * 36) * scale;

  ctx.save();
  ctx.translate(screenX, roadY - 2 * scale);

  // Soft additive asphalt light pool
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = flashNorm * 0.65;
  const gw = 110 * scale;
  ctx.drawImage(glows.gold, -gw * 0.5, -gw * 0.48, gw, gw * 0.82);

  // Crisp flat-vector asymmetric golden splash rays fanning up/sideways from tire!
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = Math.min(1, flashNorm * 1.25);
  const rays = [
    { ang: -Math.PI * 0.96, len: spread * 1.05, w: 4.5 * scale },
    { ang: -Math.PI * 0.83, len: spread * 0.82, w: 3.8 * scale },
    { ang: -Math.PI * 0.68, len: spread * 0.55, w: 3.2 * scale },
    { ang: -Math.PI * 0.5, len: spread * 1.15, w: 4.2 * scale },
    { ang: -Math.PI * 0.32, len: spread * 0.58, w: 3.2 * scale },
    { ang: -Math.PI * 0.17, len: spread * 0.86, w: 3.8 * scale },
    { ang: -Math.PI * 0.04, len: spread * 1.1, w: 4.5 * scale },
  ];

  ctx.fillStyle = C.gold;
  ctx.beginPath();
  for (const r of rays) {
    const tx = Math.cos(r.ang) * r.len;
    const ty = Math.sin(r.ang) * r.len;
    const px = -Math.sin(r.ang) * r.w * 0.5;
    const py = Math.cos(r.ang) * r.w * 0.5;
    ctx.moveTo(px, py);
    ctx.lineTo(tx, ty);
    ctx.lineTo(-px, -py);
    ctx.closePath();
  }
  ctx.fill();

  // Cream hot center core
  ctx.fillStyle = C.cream;
  ctx.beginPath();
  ctx.ellipse(0, 0, spread * 0.28, spread * 0.16, 0, Math.PI, 0, false);
  ctx.fill();

  ctx.restore();
}
