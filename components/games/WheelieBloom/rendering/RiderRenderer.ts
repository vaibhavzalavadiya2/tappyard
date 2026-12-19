import { WHEELIE_CONFIG, clamp, lerp } from '@/lib/games/wheelie-bloom/config';
import { solveTwoBoneIK } from '@/lib/games/wheelie-bloom/physics';
import type { MotorcycleState, Vec2 } from '@/lib/games/wheelie-bloom/types';
import type { BikeAnchors } from './MotorcycleRenderer';

export interface RiderCollarAnchor {
  x: number;
  y: number;
}

/**
 * Computes collar anchor in bike-local canvas Y-down coordinates so the Verlet
 * cloth scarf stays physically pinned to the rider's neck across wheelies & landings.
 */
export function getRiderCollarPosition(bike: MotorcycleState, anchors: BikeAnchors): RiderCollarAnchor {
  const breathe = Math.sin(bike.idlePhase * 3.1) * 1.1;
  const landDuck = bike.frontCompression * 5.2 + bike.recoilTimer * 14;
  // Counter-rotate torso proportionally to bike.angle so rider stays proud & athletic in WORLD space!
  const torsoAngleFromUp = bike.holding
    ? lerp(0.24, 0.08, bike.charge) + bike.angle * 0.64
    : lerp(0.24, 0.44, clamp(landDuck / 6, 0, 1)) + bike.angle * 0.64;
  const hipX = anchors.seat.x - (bike.holding ? bike.charge * 2.2 : 0);
  const hipY = -anchors.seat.y + bike.rearCompression * 2.5 + landDuck * 0.36;
  const spineLen = 25 + breathe * 0.35;
  const shoulderX = hipX + Math.sin(torsoAngleFromUp) * spineLen;
  const shoulderY = hipY - Math.cos(torsoAngleFromUp) * spineLen;
  return { x: shoulderX - 3, y: shoulderY - 2 };
}

/**
 * Renders the articulated retro stunt rider (golden helmet, dark visor, red racing jacket,
 * dark trousers, chunky cream stunt boots, 2-bone IK arms/legs locked to grips/footpegs,
 * and flowing multi-segment notched cream scarf!).
 */
export function renderRider(
  ctx: CanvasRenderingContext2D,
  bike: MotorcycleState,
  anchors: BikeAnchors,
  rimTintColor: string | null,
  C: import('@/lib/games/wheelie-bloom/career').Paint = WHEELIE_CONFIG.COLORS,
): void {
  const breathe = Math.sin(bike.idlePhase * 3.1) * 1.05;
  const landDuck = bike.frontCompression * 5.2 + bike.recoilTimer * 14;

  // Hip anchor sits solidly on the saddle
  const hip: Vec2 = {
    x: anchors.seat.x - (bike.holding ? bike.charge * 2.2 : 0),
    y: -anchors.seat.y + bike.rearCompression * 2.5 + landDuck * 0.36,
  };

  // Counter-rotate torso cleanly against bike pitch so rider leans proudly back ~15-20 deg in WORLD space!
  const torsoAngleFromUp = bike.holding
    ? lerp(0.24, 0.08, bike.charge) + bike.angle * 0.64
    : lerp(0.24, 0.44, clamp(landDuck / 6, 0, 1)) + bike.angle * 0.64;
  const spineLen = 25 + breathe * 0.35;
  const shoulder: Vec2 = {
    x: hip.x + Math.sin(torsoAngleFromUp) * spineLen,
    y: hip.y - Math.cos(torsoAngleFromUp) * spineLen,
  };

  // Target grips & footpegs in Canvas Y-down space
  const gripTarget: Vec2 = { x: anchors.grip.x, y: -anchors.grip.y };
  const pegTarget: Vec2 = { x: anchors.peg.x, y: -anchors.peg.y };

  // 2-bone analytical IK guarantees hands stay glued to bars & boots glued to pegs!
  const knee = solveTwoBoneIK(hip, pegTarget, 19.5, 19.5, -1); // knee bends forward (+X)
  const elbow = solveTwoBoneIK(shoulder, gripTarget, 16, 15.5, 1); // elbow drops naturally below

  // 1. Flowing cream scarf drawn BEHIND helmet & shoulders (with notched double-fork tail!)
  if (bike.scarf.length >= 3) {
    ctx.save();
    ctx.fillStyle = C.cream;
    ctx.beginPath();
    const pts = bike.scarf;
    // Top edge forward -> tail
    for (let i = 0; i < pts.length; i++) {
      const halfW = 5.2 - (i / (pts.length - 1)) * 1.1;
      const dx = i < pts.length - 1 ? pts[i + 1].x - pts[i].x : pts[i].x - pts[i - 1].x;
      const dy = i < pts.length - 1 ? pts[i + 1].y - pts[i].y : pts[i].y - pts[i - 1].y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const x = pts[i].x + nx * halfW;
      const y = pts[i].y + ny * halfW;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    // Signature notched double-fork ribbon tail
    const last = pts[pts.length - 1];
    const prev = pts[pts.length - 2];
    const dirX = (last.x - prev.x) / (Math.hypot(last.x - prev.x, last.y - prev.y) || 1);
    const dirY = (last.y - prev.y) / (Math.hypot(last.x - prev.x, last.y - prev.y) || 1);
    ctx.lineTo(last.x - dirX * 9.5, last.y - dirY * 9.5);
    // Bottom edge tail -> neck
    for (let i = pts.length - 1; i >= 0; i--) {
      const halfW = 5.2 - (i / (pts.length - 1)) * 1.1;
      const dx = i < pts.length - 1 ? pts[i + 1].x - pts[i].x : pts[i].x - pts[i - 1].x;
      const dy = i < pts.length - 1 ? pts[i + 1].y - pts[i].y : pts[i].y - pts[i - 1].y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      ctx.lineTo(pts[i].x - nx * halfW, pts[i].y - ny * halfW);
    }
    ctx.closePath();
    ctx.fill();

    // Subtle crisp scarf fold shadow line
    ctx.strokeStyle = C.creamShade;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y + 1);
    for (let i = 1; i < pts.length - 1; i++) {
      ctx.lineTo(pts[i].x, pts[i].y + 0.8);
    }
    ctx.stroke();
    ctx.restore();
  }

  // 2. Dark navy racing trousers (thigh + calf)
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#091024';
  ctx.lineWidth = 10.5;
  ctx.beginPath();
  ctx.moveTo(hip.x, hip.y);
  ctx.lineTo(knee.x, knee.y);
  ctx.lineTo(pegTarget.x, pegTarget.y - 3);
  ctx.stroke();

  // Subtle fabric crease highlight on knee
  ctx.strokeStyle = '#1E2D52';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(hip.x + 2, hip.y - 2);
  ctx.lineTo(knee.x + 2.5, knee.y - 1.5);
  ctx.stroke();

  // 3. Chunky cream stunt boot planted firmly on the footpeg!
  ctx.save();
  ctx.translate(pegTarget.x, pegTarget.y);
  ctx.fillStyle = C.cream;
  ctx.beginPath();
  ctx.moveTo(-4, -10);
  ctx.lineTo(4, -10);
  ctx.lineTo(6.5, -2.5);
  ctx.lineTo(12, -1.5);
  ctx.quadraticCurveTo(13, 2, 10, 2.5);
  ctx.lineTo(-5, 2.5);
  ctx.closePath();
  ctx.fill();
  // Dark sole + ankle strap
  ctx.fillStyle = C.darkMetal;
  ctx.fillRect(-5, 1.2, 16, 2.2);
  ctx.fillRect(-3.5, -6.5, 7.5, 2.2);
  ctx.restore();

  // 4. Red racing jacket torso (slightly tapered retro silhouette)
  ctx.save();
  ctx.translate(hip.x, hip.y);
  ctx.rotate(torsoAngleFromUp);
  ctx.fillStyle = C.bikeRed;
  ctx.beginPath();
  ctx.moveTo(-7.5, 3);
  ctx.lineTo(-10.5, -spineLen + 3);
  ctx.quadraticCurveTo(-8, -spineLen - 7, 2, -spineLen - 6);
  ctx.quadraticCurveTo(10, -spineLen - 5, 9.5, -spineLen + 5);
  ctx.lineTo(7, 3);
  ctx.closePath();
  ctx.fill();

  // Dark waist trim & shaded back fold matching reference illustration
  ctx.fillStyle = C.darkMetal;
  ctx.fillRect(-7.5, 0, 14.5, 3.2);
  ctx.strokeStyle = C.bikeRedDark;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(-5, -spineLen + 6);
  ctx.lineTo(-3, -3);
  ctx.stroke();

  // Dynamic firework rim highlight along back edge of jacket
  if (rimTintColor) {
    ctx.strokeStyle = rimTintColor;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-9, -spineLen + 3);
    ctx.lineTo(-6.5, -2);
    ctx.stroke();
  }
  ctx.restore();

  // 5. Articulated arm in red racing sleeve (shoulder -> elbow -> grip)
  ctx.strokeStyle = C.bikeRed;
  ctx.lineWidth = 8.4;
  ctx.beginPath();
  ctx.moveTo(shoulder.x, shoulder.y + 3);
  ctx.lineTo(elbow.x, elbow.y);
  ctx.lineTo(gripTarget.x, gripTarget.y);
  ctx.stroke();

  // Crisp red sleeve crease
  ctx.strokeStyle = C.bikeRedDark;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(shoulder.x + 1, shoulder.y + 5.5);
  ctx.lineTo(elbow.x, elbow.y + 2);
  ctx.stroke();

  // Dark glove gripping the handlebar solidly
  ctx.fillStyle = C.darkMetal;
  ctx.beginPath();
  ctx.arc(gripTarget.x, gripTarget.y, 4.4, 0, Math.PI * 2);
  ctx.fill();

  // 6. Neck scarf wrap collar
  ctx.fillStyle = C.cream;
  ctx.beginPath();
  ctx.ellipse(shoulder.x + 1.5, shoulder.y - 3, 7.5, 4.6, torsoAngleFromUp * 0.6, 0, Math.PI * 2);
  ctx.fill();

  // 7. Iconic bold golden-yellow full-face helmet + dark visor!
  const headX = shoulder.x + Math.sin(torsoAngleFromUp) * 11 + 1.5;
  const headY = shoulder.y - Math.cos(torsoAngleFromUp) * 12;
  const headPitch = torsoAngleFromUp * 0.45 + (bike.holding ? -bike.charge * 0.14 : 0.08)
    - Math.sin(Math.PI * bike.salute / 0.55) * 0.45;

  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(headPitch);

  // Outer golden full-face shell
  ctx.fillStyle = C.gold;
  ctx.beginPath();
  ctx.ellipse(0, 0, 12.2, 11.4, 0.05, 0, Math.PI * 2);
  ctx.fill();
  // Chin guard snout forward
  ctx.beginPath();
  ctx.moveTo(6, -1);
  ctx.lineTo(13.2, 3.5);
  ctx.quadraticCurveTo(13, 9.5, 6.5, 9.6);
  ctx.lineTo(2, 5);
  ctx.closePath();
  ctx.fill();

  // Bold dark navy/black visor opening (exact poster look!)
  ctx.fillStyle = C.darkMetal;
  ctx.beginPath();
  ctx.moveTo(2.5, -5.2);
  ctx.quadraticCurveTo(11.6, -4.6, 12.5, 2.2);
  ctx.lineTo(6.2, 4.2);
  ctx.quadraticCurveTo(3.2, 1.8, 2.5, -5.2);
  ctx.closePath();
  ctx.fill();

  // Crisp glossy visor reflection sliver + helmet crown rim light
  ctx.strokeStyle = rimTintColor ?? C.cream;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(-1, -1.2, 9.5, Math.PI * 1.15, Math.PI * 1.62);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255,240,197,0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(5.2, -2.5);
  ctx.lineTo(9.8, -1.6);
  ctx.stroke();

  ctx.restore();
}
