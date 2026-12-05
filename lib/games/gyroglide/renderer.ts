import { GYRO_PALETTE, GYRO_PHYSICS } from './config';
import { angularErrorDeg, signedAngleDiffDeg } from './physics';
import type { ActiveGate, GyroMode, GyroPhysicsState } from './types';

export interface SpaceParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface ComicPopup {
  text: string;
  subtext?: string;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  variant: 'perfect' | 'combo' | 'near' | 'hit';
}

export interface RendererStar {
  xFrac: number;
  yFrac: number;
  radius: number;
  phase: number;
  speedScale: number;
}

export interface RendererAsteroid {
  side: -1 | 1;
  offsetYFrac: number;
  size: number;
  seed: number;
  parallaxPhase: number;
}

export interface GyroRenderScene {
  width: number;
  height: number;
  mode: GyroMode;
  physics: GyroPhysicsState;
  gates: ActiveGate[];
  particles: SpaceParticle[];
  popups: ComicPopup[];
  reducedMotion: boolean;
  stars: RendererStar[];
  asteroids: RendererAsteroid[];
  streakIntensity: number;
}

export function createSceneProps(): {
  stars: RendererStar[];
  asteroids: RendererAsteroid[];
} {
  const stars: RendererStar[] = Array.from({ length: 42 }, (_, i) => ({
    xFrac: ((Math.sin(i * 19.31) + 1) * 0.5) * 0.94 + 0.03,
    yFrac: ((Math.cos(i * 47.17) + 1) * 0.5) * 0.88 + 0.04,
    radius: 0.9 + (i % 3) * 0.65,
    phase: i * 0.75,
    speedScale: 0.5 + (i % 4) * 0.25,
  }));

  const asteroids: RendererAsteroid[] = [
    { side: -1, offsetYFrac: 0.24, size: 22, seed: 1, parallaxPhase: 0 },
    { side: 1, offsetYFrac: 0.34, size: 34, seed: 2, parallaxPhase: 210 },
    { side: -1, offsetYFrac: 0.66, size: 42, seed: 3, parallaxPhase: 430 },
    { side: 1, offsetYFrac: 0.74, size: 24, seed: 4, parallaxPhase: 620 },
  ];

  return { stars, asteroids };
}

function drawPolygonAsteroid(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  seed: number,
): void {
  const verts = [
    { a: -2.6, m: 0.92 },
    { a: -1.65, m: 1.05 },
    { a: -0.7, m: 0.88 },
    { a: 0.2, m: 1.08 },
    { a: 1.2, m: 0.94 },
    { a: 2.25, m: 0.84 },
  ];
  const rot = seed * 0.55;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rot);

  // Outer silhouette
  ctx.beginPath();
  verts.forEach((v, idx) => {
    const px = Math.cos(v.a) * r * v.m;
    const py = Math.sin(v.a) * r * v.m;
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.fillStyle = GYRO_PALETTE.asteroidMid;
  ctx.fill();

  // Top sunlit facet
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(verts[0].a) * r * verts[0].m, Math.sin(verts[0].a) * r * verts[0].m);
  ctx.lineTo(Math.cos(verts[1].a) * r * verts[1].m, Math.sin(verts[1].a) * r * verts[1].m);
  ctx.lineTo(Math.cos(verts[2].a) * r * verts[2].m, Math.sin(verts[2].a) * r * verts[2].m);
  ctx.closePath();
  ctx.fillStyle = GYRO_PALETTE.asteroidLight;
  ctx.fill();

  // Deep shadow facet
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(Math.cos(verts[3].a) * r * verts[3].m, Math.sin(verts[3].a) * r * verts[3].m);
  ctx.lineTo(Math.cos(verts[4].a) * r * verts[4].m, Math.sin(verts[4].a) * r * verts[4].m);
  ctx.lineTo(Math.cos(verts[5].a) * r * verts[5].m, Math.sin(verts[5].a) * r * verts[5].m);
  ctx.closePath();
  ctx.fillStyle = GYRO_PALETTE.asteroidDark;
  ctx.fill();

  // Crater details
  ctx.fillStyle = GYRO_PALETTE.asteroidDark;
  ctx.beginPath();
  ctx.arc(-r * 0.22, -r * 0.16, r * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(r * 0.25, r * 0.18, r * 0.11, 0, Math.PI * 2);
  ctx.fill();

  // Crisp comic outline
  ctx.beginPath();
  verts.forEach((v, idx) => {
    const px = Math.cos(v.a) * r * v.m;
    const py = Math.sin(v.a) * r * v.m;
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.lineWidth = Math.max(2.2, r * 0.085);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = GYRO_PALETTE.ink;
  ctx.stroke();

  ctx.restore();
}

/**
 * Draw one segmented cyan/teal gyro gate at perspective depth scale.
 * 0 deg = crown/notch upright at top, wings horizontal, bottom exit open.
 */
function drawGateRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  angleDeg: number,
  gate: ActiveGate,
  isNextGate: boolean,
  isAlignedNow: boolean,
  isPerfectNow: boolean,
): void {
  const thickness = Math.max(4, radius * 0.165);
  const inkW = Math.max(1.2, Math.min(3.0, radius * 0.032));

  // Color encoding by gate type & alignment glow
  let fillMain: string = GYRO_PALETTE.cyan;
  let fillRim: string = GYRO_PALETTE.brightCyan;
  if (gate.type === 'narrow') {
    fillMain = GYRO_PALETTE.teal;
    fillRim = '#8BF9EE';
  } else if (gate.type === 'rotating') {
    fillMain = '#3DD5FF';
    fillRim = GYRO_PALETTE.brightYellow;
  } else if (gate.type === 'oscillating') {
    fillMain = '#34A6FF';
    fillRim = GYRO_PALETTE.brightCyan;
  } else if (gate.type === 'reverse') {
    fillMain = GYRO_PALETTE.pink;
    fillRim = '#FFB3DA';
  }

  if (isNextGate && isPerfectNow) {
    fillMain = '#28C76F';
    fillRim = GYRO_PALETTE.brightYellow;
  } else if (isNextGate && isAlignedNow) {
    fillMain = '#28C76F';
    fillRim = '#8EFFBF';
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate((angleDeg * Math.PI) / 180);

  // Ghost target ship keyhole silhouette inside the upcoming gate so goal orientation is 100% obvious
  if (isNextGate && radius > 26) {
    ctx.save();
    const gs = radius / 86;
    ctx.scale(gs, gs);
    ctx.beginPath();
    // Dorsal peak + left/right wings silhouette
    ctx.moveTo(0, -44);
    ctx.lineTo(15, -10);
    ctx.lineTo(48, 16);
    ctx.lineTo(20, 22);
    ctx.lineTo(14, 16);
    ctx.lineTo(-14, 16);
    ctx.lineTo(-20, 22);
    ctx.lineTo(-48, 16);
    ctx.lineTo(-15, -10);
    ctx.closePath();
    ctx.fillStyle = isAlignedNow
      ? 'rgba(40, 199, 111, 0.22)'
      : 'rgba(106, 228, 255, 0.14)';
    ctx.fill();
    ctx.lineWidth = Math.max(1.8, 2.2 / Math.max(0.4, gs));
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = isAlignedNow ? '#64FF9E' : 'rgba(255, 212, 59, 0.72)';
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Halo glow ring on nearest active gate
  if (isNextGate) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, radius + thickness * 0.45, Math.PI * 0.72, Math.PI * 2.28);
    ctx.lineWidth = thickness * 1.45;
    ctx.strokeStyle = isPerfectNow
      ? 'rgba(40, 199, 111, 0.36)'
      : isAlignedNow
        ? 'rgba(40, 199, 111, 0.28)'
        : 'rgba(50, 199, 244, 0.16)';
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }

  // Segmented outer cyan arch (leaving bottom opening spanning 78 deg so orientation is unmistakable!)
  const startRad = (128 * Math.PI) / 180; // lower-left
  const endRad = (412 * Math.PI) / 180;   // lower-right (284 deg total arc!)
  const segCount = 9;
  const totalSpan = endRad - startRad;
  const segSpan = totalSpan / segCount;

  const innerR = radius - thickness * 0.5;
  const outerR = radius + thickness * 0.5;

  for (let i = 0; i < segCount; i++) {
    const a0 = startRad + i * segSpan + 0.015;
    const a1 = startRad + (i + 1) * segSpan - 0.015;

    ctx.beginPath();
    ctx.arc(0, 0, outerR, a0, a1);
    ctx.arc(0, 0, innerR, a1, a0, true);
    ctx.closePath();

    // Crown center segment highlighted brighter
    ctx.fillStyle = i === 4 ? fillRim : fillMain;
    ctx.fill();

    ctx.lineWidth = inkW;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = GYRO_PALETTE.ink;
    ctx.stroke();
  }

  // Dorsal crown pointer notch at exact top (-90 deg) matching ship dorsal fin!
  if (radius > 22) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-thickness * 0.55, -innerR + 1);
    ctx.lineTo(0, -innerR + thickness * 0.75);
    ctx.lineTo(thickness * 0.55, -innerR + 1);
    ctx.closePath();
    ctx.fillStyle = isNextGate && isPerfectNow ? GYRO_PALETTE.brightYellow : GYRO_PALETTE.white;
    ctx.fill();
    ctx.lineWidth = Math.max(1.2, inkW * 0.85);
    ctx.strokeStyle = GYRO_PALETTE.ink;
    ctx.stroke();

    // Horizontal wing alignment ticks at left/right (-180 / 0 deg) inside ring
    const tickLen = Math.max(5, thickness * 0.7);
    ctx.fillStyle = fillRim;
    ctx.strokeStyle = GYRO_PALETTE.ink;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.rect(
        side === -1 ? -innerR - 1 : innerR - tickLen + 1,
        -thickness * 0.22,
        tickLen,
        thickness * 0.44,
      );
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draw the hero futuristic spacecraft viewed from rear-isometric tunnel perspective,
 * with wings, dorsal nose fin, cyan exhaust jet, and synchronized 4-blade orange rotor.
 */
function drawSpacecraft(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  shipAngleDeg: number,
  rotorAngleDeg: number,
  physics: GyroPhysicsState,
  reducedMotion: boolean,
): void {
  const pulseBoost = physics.pulseTimer > 0 ? 1 + Math.sin(physics.pulseTimer * 18) * 0.08 : 1;
  const s = scale * pulseBoost;

  // Flicker smoothly during post-collision invulnerability
  const invulnAlpha =
    physics.invulnTimer > 0 && Math.floor(physics.invulnTimer * 14) % 2 === 0 ? 0.52 : 1;

  ctx.save();
  ctx.globalAlpha = invulnAlpha;
  ctx.translate(cx, cy);
  ctx.rotate((shipAngleDeg * Math.PI) / 180);
  ctx.scale(s, s);

  // Cyan engine exhaust plume out the bottom (-Y is dorsal up, +Y is rear flame down)
  const flameJitter = reducedMotion ? 0 : Math.sin(physics.elapsed * 32) * 5;
  const flameLen = 54 + flameJitter + (physics.rotorRpmPct / 100) * 14;
  ctx.save();
  const flameGrad = ctx.createLinearGradient(0, 20, 0, 20 + flameLen);
  flameGrad.addColorStop(0, '#FFFFFF');
  flameGrad.addColorStop(0.35, GYRO_PALETTE.brightCyan);
  flameGrad.addColorStop(1, 'rgba(50, 199, 244, 0)');

  ctx.beginPath();
  ctx.moveTo(-16, 22);
  ctx.quadraticCurveTo(-20, 42, 0, 24 + flameLen);
  ctx.quadraticCurveTo(20, 42, 16, 22);
  ctx.closePath();
  ctx.fillStyle = flameGrad;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-8, 22);
  ctx.quadraticCurveTo(0, 32 + flameLen * 0.65, 8, 22);
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  // Thruster nozzle bell
  ctx.beginPath();
  ctx.moveTo(-16, 22);
  ctx.lineTo(16, 22);
  ctx.lineTo(20, 31);
  ctx.lineTo(-20, 31);
  ctx.closePath();
  ctx.fillStyle = '#31447C';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = GYRO_PALETTE.ink;
  ctx.stroke();

  // Swept left & right wings
  for (const dir of [-1, 1] as const) {
    ctx.beginPath();
    ctx.moveTo(dir * 18, -6);
    ctx.quadraticCurveTo(dir * 42, 4, dir * 56, 24);
    ctx.quadraticCurveTo(dir * 54, 30, dir * 44, 27);
    ctx.lineTo(dir * 20, 18);
    ctx.closePath();
    ctx.fillStyle = GYRO_PALETTE.white;
    ctx.fill();

    // Blue underside shading stripe on wing
    ctx.beginPath();
    ctx.moveTo(dir * 22, 14);
    ctx.lineTo(dir * 52, 24);
    ctx.quadraticCurveTo(dir * 48, 29, dir * 40, 26);
    ctx.lineTo(dir * 20, 18);
    ctx.closePath();
    ctx.fillStyle = GYRO_PALETTE.lightBlue;
    ctx.fill();

    // Wing tip accent
    ctx.beginPath();
    ctx.moveTo(dir * 41, 14);
    ctx.lineTo(dir * 55, 24);
    ctx.lineTo(dir * 45, 26);
    ctx.closePath();
    ctx.fillStyle = GYRO_PALETTE.blue;
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(dir * 18, -6);
    ctx.quadraticCurveTo(dir * 42, 4, dir * 56, 24);
    ctx.quadraticCurveTo(dir * 54, 30, dir * 44, 27);
    ctx.lineTo(dir * 20, 18);
    ctx.closePath();
    ctx.lineWidth = 3.2;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = GYRO_PALETTE.ink;
    ctx.stroke();
  }

  // Prominent dorsal fin & nose cone at TOP (-Y) so ship orientation is crystal-clear
  ctx.beginPath();
  ctx.moveTo(-17, -14);
  ctx.quadraticCurveTo(0, -56, 17, -14);
  ctx.closePath();
  ctx.fillStyle = GYRO_PALETTE.white;
  ctx.fill();

  // Blue dorsal cockpit accent on right half
  ctx.beginPath();
  ctx.moveTo(0, -45);
  ctx.quadraticCurveTo(11, -30, 14, -15);
  ctx.lineTo(0, -18);
  ctx.closePath();
  ctx.fillStyle = GYRO_PALETTE.blue;
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-17, -14);
  ctx.quadraticCurveTo(0, -56, 17, -14);
  ctx.closePath();
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = GYRO_PALETTE.ink;
  ctx.stroke();

  // Circular hull body housing the reaction wheel
  const outerR = 30;
  ctx.beginPath();
  ctx.arc(0, 0, outerR, 0, Math.PI * 2);
  ctx.fillStyle = GYRO_PALETTE.white;
  ctx.fill();

  // Lower crescent shadow on outer hull
  ctx.beginPath();
  ctx.arc(0, 0, outerR - 2, 0.25, Math.PI - 0.25);
  ctx.lineWidth = 5;
  ctx.strokeStyle = GYRO_PALETTE.lightBlue;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, outerR, 0, Math.PI * 2);
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = GYRO_PALETTE.ink;
  ctx.stroke();

  // Saturation thermal halo ring when rotor nears 90-100%
  if (physics.isSaturated) {
    ctx.beginPath();
    ctx.arc(0, 0, outerR + 4, 0, Math.PI * 2);
    ctx.lineWidth = 3;
    ctx.strokeStyle = GYRO_PALETTE.danger;
    ctx.stroke();
  }

  // Internal Rotor Bay (dark recess)
  const bayR = 21;
  ctx.beginPath();
  ctx.arc(0, 0, bayR, 0, Math.PI * 2);
  ctx.fillStyle = '#242A54';
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = GYRO_PALETTE.ink;
  ctx.stroke();

  // Spinning 4-blade orange/gold Reaction Wheel synced STRICTLY to state.rotorAngle
  ctx.save();
  ctx.rotate((rotorAngleDeg * Math.PI) / 180);
  for (let b = 0; b < 4; b++) {
    const baseA = (b * Math.PI) / 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, bayR - 2.5, baseA - 0.34, baseA + 0.34);
    ctx.closePath();
    ctx.fillStyle = b % 2 === 0 ? GYRO_PALETTE.orange : GYRO_PALETTE.yellow;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = GYRO_PALETTE.ink;
    ctx.stroke();
  }
  // Center bright gold rotor hub
  ctx.beginPath();
  ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
  ctx.fillStyle = GYRO_PALETTE.brightYellow;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = GYRO_PALETTE.ink;
  ctx.stroke();
  ctx.restore();

  ctx.restore();
}

export function renderGyroglideScene(
  ctx: CanvasRenderingContext2D,
  scene: GyroRenderScene,
): void {
  const { width, height, physics, gates, particles, popups, reducedMotion } = scene;

  ctx.save();

  // Screen-shake offset on impact (suppressed if reduced motion)
  if (!reducedMotion && physics.shakeTimer > 0 && physics.shakeIntensity > 0) {
    const sx = (Math.random() - 0.5) * 2 * physics.shakeIntensity;
    const sy = (Math.random() - 0.5) * 2 * physics.shakeIntensity;
    ctx.translate(sx, sy);
  }

  // 1. Deep navy space background gradient
  const bg = ctx.createRadialGradient(
    width * 0.5,
    height * 0.24,
    18,
    width * 0.5,
    height * 0.45,
    Math.max(width, height) * 0.9,
  );
  bg.addColorStop(0, '#1D2C6B');
  bg.addColorStop(0.45, GYRO_PALETTE.deepSpace);
  bg.addColorStop(1, GYRO_PALETTE.navy);
  ctx.fillStyle = bg;
  ctx.fillRect(-16, -16, width + 32, height + 32);

  const vanishX = width * 0.5;
  const vanishY = height * 0.23;

  // 2. Subtle comic tunnel perspective ribs & vanishing radial lines
  ctx.save();
  ctx.strokeStyle = 'rgba(169, 200, 255, 0.08)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 + 0.39;
    ctx.beginPath();
    ctx.moveTo(vanishX + Math.cos(a) * 18, vanishY + Math.sin(a) * 18);
    ctx.lineTo(vanishX + Math.cos(a) * Math.max(width, height), vanishY + Math.sin(a) * Math.max(width, height));
    ctx.stroke();
  }
  ctx.restore();

  // 3. Stars + Tunnel speed streaks radiating from vanishing point
  for (const star of scene.stars) {
    const twinkle = reducedMotion
      ? 0.75
      : 0.45 + 0.55 * Math.sin(physics.elapsed * 3.5 + star.phase);
    ctx.fillStyle = `rgba(255, 255, 255, ${twinkle.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(star.xFrac * width, star.yFrac * height, star.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  if (!reducedMotion) {
    const streakCount = 12;
    const cycle = 220;
    for (let i = 0; i < streakCount; i++) {
      const a = i * 0.53 + 0.2;
      const prog = (((physics.distance * 0.85 + i * 73) % cycle) / cycle);
      const r0 = 26 + prog * prog * Math.max(width, height) * 0.65;
      const len = 14 + prog * 34 * scene.streakIntensity;
      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.18 + prog * 0.45).toFixed(2)})`;
      ctx.lineWidth = 1.2 + prog * 1.4;
      ctx.beginPath();
      ctx.moveTo(vanishX + Math.cos(a) * r0, vanishY + Math.sin(a) * r0);
      ctx.lineTo(vanishX + Math.cos(a) * (r0 + len), vanishY + Math.sin(a) * (r0 + len));
      ctx.stroke();
    }
  }

  // 4. Faceted purple comic asteroids drifting cleanly on flanks
  for (const rock of scene.asteroids) {
    const loop = 780;
    const zPos = ((rock.parallaxPhase - (physics.distance * 0.62) % loop) + loop) % loop;
    const depthScale = 0.28 + (1 - zPos / loop) * 0.95;
    const rx =
      vanishX +
      rock.side * (width * (0.16 + (1 - zPos / loop) * 0.34));
    const ry = vanishY + (rock.offsetYFrac - 0.22) * height * (0.4 + (1 - zPos / loop) * 0.85);
    drawPolygonAsteroid(ctx, rx, ry, rock.size * depthScale, rock.seed);
  }

  // Ship screen placement
  const shipX = width * 0.5;
  const shipY = height * 0.63;
  const maxGateR = Math.min(width * 0.31, height * 0.21);
  const shipScale = Math.max(0.84, Math.min(1.16, Math.min(width / 360, height / 510)));

  // Identify upcoming nearest unresolved gate
  const nextGate = gates.find((g) => !g.resolved && g.z >= physics.distance - 8);

  // 5. Dashed lane centerline & animated path chevrons toward next gate
  ctx.save();
  ctx.strokeStyle = 'rgba(169, 200, 255, 0.28)';
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 9]);
  ctx.beginPath();
  ctx.moveTo(vanishX, vanishY + 12);
  ctx.lineTo(shipX, shipY - 36);
  ctx.stroke();
  ctx.setLineDash([]);

  // Animated bright blue directional chevrons ascending along center corridor
  const chevCount = 4;
  for (let c = 0; c < chevCount; c++) {
    const phase = ((physics.distance * 0.0045 + c * 0.25) % 1);
    const cy = shipY - 46 - phase * (shipY - vanishY - 68);
    const w = 13 * (1 - phase * 0.55);
    const alpha = Math.sin(phase * Math.PI) * 0.72;
    ctx.strokeStyle = `rgba(128, 205, 255, ${alpha.toFixed(2)})`;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(shipX - w, cy + w * 0.55);
    ctx.lineTo(shipX, cy);
    ctx.lineTo(shipX + w, cy + w * 0.55);
    ctx.stroke();
  }
  ctx.restore();

  // 6. Approaching gates sorted back-to-front
  const visibleGates = gates
    .filter((g) => {
      const rel = g.z - physics.distance;
      return rel >= GYRO_PHYSICS.gateCullBehindZ && rel <= GYRO_PHYSICS.gateLookaheadZ;
    })
    .sort((a, b) => b.z - a.z);

  for (const g of visibleGates) {
    const rel = g.z - physics.distance;
    const isBehind = rel < 0;
    // Perspective factor p in [0.1, 1.32]
    const normZ = Math.max(-0.18, Math.min(1, rel / GYRO_PHYSICS.gateLookaheadZ));
    const p = 1 / (1 + Math.max(-0.22, normZ * 4.4));
    const gx = vanishX;
    const gy = vanishY + p * (shipY - vanishY);
    const gr = Math.max(12, maxGateR * p);

    const isNext = nextGate?.id === g.id;
    const errDeg = angularErrorDeg(physics.shipAngleNormalized, g.currentAngle);
    const isAlignedNow = errDeg <= g.cleanTol;
    const isPerfectNow = errDeg <= g.perfectTol;

    if (isBehind) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 + rel / Math.abs(GYRO_PHYSICS.gateCullBehindZ));
      drawGateRing(ctx, gx, gy, gr, g.currentAngle, g, false, false, false);
      ctx.restore();
    } else {
      drawGateRing(ctx, gx, gy, gr, g.currentAngle, g, isNext, isAlignedNow, isPerfectNow);
    }
  }

  // Visual turn-guide ring around the ship showing target dorsal fin & shortest turn arrow
  if (nextGate) {
    const rel = nextGate.z - physics.distance;
    if (rel > 0 && rel < 650) {
      const targetRad = (nextGate.currentAngle * Math.PI) / 180 - Math.PI / 2;
      const shipRad = (physics.shipAngleNormalized * Math.PI) / 180 - Math.PI / 2;
      const signedDiff = signedAngleDiffDeg(physics.shipAngleNormalized, nextGate.currentAngle);
      const errDeg = Math.abs(signedDiff);
      ctx.save();
      ctx.translate(shipX, shipY);
      const orbitR = 54 * shipScale;
      ctx.beginPath();
      ctx.arc(0, 0, orbitR, 0, Math.PI * 2);
      ctx.strokeStyle =
        errDeg <= nextGate.perfectTol
          ? 'rgba(255, 212, 59, 0.72)'
          : errDeg <= nextGate.cleanTol
            ? 'rgba(40, 199, 111, 0.68)'
            : 'rgba(169, 200, 255, 0.24)';
      ctx.lineWidth = errDeg <= nextGate.cleanTol ? 3.5 : 2;
      if (errDeg > nextGate.cleanTol) ctx.setLineDash([5, 5]);
      ctx.stroke();
      ctx.setLineDash([]);

      // Curved turn-direction guide arc from ship nose toward target gate notch
      if (errDeg > nextGate.cleanTol) {
        const dirSign = signedDiff > 0 ? 1 : -1;
        const arcEnd = shipRad + dirSign * Math.min(Math.PI * 0.72, (errDeg * Math.PI) / 180);
        ctx.beginPath();
        ctx.arc(0, 0, orbitR + 6, shipRad, arcEnd, dirSign < 0);
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.strokeStyle = GYRO_PALETTE.brightYellow;
        ctx.stroke();

        // Arrowhead on guide arc
        const ahX = Math.cos(arcEnd) * (orbitR + 6);
        const ahY = Math.sin(arcEnd) * (orbitR + 6);
        const tanA = arcEnd + (dirSign > 0 ? Math.PI / 2 : -Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(ahX + Math.cos(tanA) * 7, ahY + Math.sin(tanA) * 7);
        ctx.lineTo(ahX + Math.cos(tanA + 2.4) * 7, ahY + Math.sin(tanA + 2.4) * 7);
        ctx.lineTo(ahX + Math.cos(tanA - 2.4) * 7, ahY + Math.sin(tanA - 2.4) * 7);
        ctx.closePath();
        ctx.fillStyle = GYRO_PALETTE.brightYellow;
        ctx.fill();
      }

      // Target notch diamond on ring so player sees exact target nose angle
      const tx = Math.cos(targetRad) * (orbitR + 7);
      const ty = Math.sin(targetRad) * (orbitR + 7);
      ctx.save();
      ctx.translate(tx, ty);
      ctx.rotate(targetRad + Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(6, 4);
      ctx.lineTo(-6, 4);
      ctx.closePath();
      ctx.fillStyle = errDeg <= nextGate.cleanTol ? '#28C76F' : GYRO_PALETTE.brightYellow;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = GYRO_PALETTE.ink;
      ctx.stroke();
      ctx.restore();

      ctx.restore();
    }
  }

  // 7. Player Spacecraft + Internal Spinning Rotor
  drawSpacecraft(
    ctx,
    shipX,
    shipY,
    shipScale,
    physics.shipAngleNormalized,
    physics.rotorAngle,
    physics,
    reducedMotion,
  );

  // 8. Burst Particles
  for (const pt of particles) {
    const alpha = Math.max(0, pt.life / pt.maxLife);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 9. Comic Popups (PERFECT!, COMBO xN, NEAR MISS!, HULL -1)
  for (const pop of popups) {
    const progress = 1 - pop.life / pop.maxLife;
    const scalePop = progress < 0.18 ? 0.65 + (progress / 0.18) * 0.45 : 1.1 - progress * 0.15;
    const alpha = pop.life < 0.25 ? Math.max(0, pop.life / 0.25) : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(pop.x, pop.y - progress * 24);
    ctx.scale(scalePop, scalePop);
    ctx.rotate(pop.variant === 'perfect' ? -0.07 : pop.variant === 'combo' ? -0.05 : 0.04);

    if (pop.variant === 'perfect') {
      // Comic yellow starburst badge behind PERFECT!
      const spikes = 12;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const a = (i * Math.PI) / spikes;
        const rx = i % 2 === 0 ? 64 : 49;
        const ry = i % 2 === 0 ? 27 : 18;
        const px = Math.cos(a) * rx;
        const py = Math.sin(a) * ry;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = GYRO_PALETTE.brightYellow;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = GYRO_PALETTE.ink;
      ctx.stroke();
    }

    ctx.font = '900 18px "Archivo Black", "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5.5;
    ctx.strokeStyle = pop.variant === 'combo' ? GYRO_PALETTE.deepViolet : GYRO_PALETTE.ink;
    ctx.strokeText(pop.text, 0, 0);
    ctx.fillStyle =
      pop.variant === 'hit'
        ? '#FF6B86'
        : pop.variant === 'near'
          ? GYRO_PALETTE.orange
          : pop.variant === 'perfect'
            ? GYRO_PALETTE.ink
            : GYRO_PALETTE.brightYellow;
    ctx.fillText(pop.text, 0, 0);
    ctx.restore();
  }

  ctx.restore();
}
