// BENDROOM — Pure Deterministic Elastic Wall, Energy Pulse & Marble Physics Engine
// Zero DOM / Canvas dependencies so client rendering and Node automated verification share 100% identical physics.

import { BENDROOM_CONFIG } from './config';
import type {
  BendroomLevelDef,
  BendroomMode,
  CrystalShape,
  MarbleState,
  ObstacleDef,
  ObstacleKind,
  PhysicsWorldState,
  SimulationStepEvents,
  WallSidePoint,
} from './types';

function clamp(val: number, min: number, max: number): number {
  return val < min ? min : val > max ? max : val;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Generates closed perimeter control points around the resting rounded-rectangle chamber.
 */
export function buildChamberBoundaryNodes(): {
  nodes: WallSidePoint[];
  perimeterLength: number;
} {
  const W = BENDROOM_CONFIG.WORLD.width;
  const H = BENDROOM_CONFIG.WORLD.height;
  const R = BENDROOM_CONFIG.WORLD.cornerRadius;
  const N = BENDROOM_CONFIG.WORLD.boundaryNodeCount;

  const topSpan = W - 2 * R;
  const rightSpan = H - 2 * R;
  const bottomSpan = W - 2 * R;
  const leftSpan = H - 2 * R;
  const arcLen = (Math.PI * R) / 2;

  const segs = [
    { type: 'line', side: 'top' as const, x1: R, y1: 0, x2: W - R, y2: 0, nx: 0, ny: -1, len: topSpan },
    { type: 'arc', side: 'corner' as const, cx: W - R, cy: R, a0: -Math.PI / 2, a1: 0, len: arcLen },
    { type: 'line', side: 'right' as const, x1: W, y1: R, x2: W, y2: H - R, nx: 1, ny: 0, len: rightSpan },
    { type: 'arc', side: 'corner' as const, cx: W - R, cy: H - R, a0: 0, a1: Math.PI / 2, len: arcLen },
    { type: 'line', side: 'bottom' as const, x1: W - R, y1: H, x2: R, y2: H, nx: 0, ny: 1, len: bottomSpan },
    { type: 'arc', side: 'corner' as const, cx: R, cy: H - R, a0: Math.PI / 2, a1: Math.PI, len: arcLen },
    { type: 'line', side: 'left' as const, x1: 0, y1: H - R, x2: 0, y2: R, nx: -1, ny: 0, len: leftSpan },
    { type: 'arc', side: 'corner' as const, cx: R, cy: R, a0: Math.PI, a1: (3 * Math.PI) / 2, len: arcLen },
  ];

  const perimeterLength = segs.reduce((acc, s) => acc + s.len, 0);
  const nodes: WallSidePoint[] = [];

  for (let i = 0; i < N; i++) {
    const targetS = (i / N) * perimeterLength;
    let cursor = 0;
    let chosen = segs[0];
    let localS = 0;

    for (const seg of segs) {
      if (targetS <= cursor + seg.len + 1e-6) {
        chosen = seg;
        localS = clamp(targetS - cursor, 0, seg.len);
        break;
      }
      cursor += seg.len;
    }

    const frac = chosen.len > 0 ? localS / chosen.len : 0;
    let x = 0;
    let y = 0;
    let nx = 0;
    let ny = -1;
    let anchorWeight: number = BENDROOM_CONFIG.ELASTIC.cornerAnchorMinWeight;

    if (chosen.type === 'line') {
      const lineSeg = chosen as typeof segs[0] & { x1: number; y1: number; x2: number; y2: number; nx: number; ny: number };
      x = lineSeg.x1 + (lineSeg.x2 - lineSeg.x1) * frac;
      y = lineSeg.y1 + (lineSeg.y2 - lineSeg.y1) * frac;
      nx = lineSeg.nx;
      ny = lineSeg.ny;
      // Smoothly unlock full stretch inward from straight edge ends so corners never tear
      const distFromCornerEnd = Math.min(localS, chosen.len - localS);
      anchorWeight =
        BENDROOM_CONFIG.ELASTIC.cornerAnchorMinWeight +
        (1 - BENDROOM_CONFIG.ELASTIC.cornerAnchorMinWeight) * smoothstep(0, 36, distFromCornerEnd);
    } else {
      const arcSeg = chosen as typeof segs[1] & { cx: number; cy: number; a0: number; a1: number };
      const ang = arcSeg.a0 + (arcSeg.a1 - arcSeg.a0) * frac;
      nx = Math.cos(ang);
      ny = Math.sin(ang);
      x = arcSeg.cx + R * nx;
      y = arcSeg.cy + R * ny;
      anchorWeight = BENDROOM_CONFIG.ELASTIC.cornerAnchorMinWeight;
    }

    nodes.push({
      restX: x,
      restY: y,
      nx,
      ny,
      x,
      y,
      u: 0,
      v: 0,
      arcPos: targetS,
      anchorWeight,
      side: chosen.side,
    });
  }

  return { nodes, perimeterLength };
}

const CRYSTAL_CYCLE: CrystalShape[] = ['diamond', 'hex', 'star'];

export function createPhysicsWorld(
  level: BendroomLevelDef,
  mode: BendroomMode
): PhysicsWorldState {
  const { nodes, perimeterLength } = buildChamberBoundaryNodes();

  const marble: MarbleState = {
    x: level.marbleStart.x,
    y: level.marbleStart.y,
    vx: 0,
    vy: 0,
    radius: BENDROOM_CONFIG.MARBLE.radius,
    mass: BENDROOM_CONFIG.MARBLE.mass,
    squashX: 1,
    squashY: 1,
    squashAngle: 0,
    trail: [{ x: level.marbleStart.x, y: level.marbleStart.y }],
    spikeCooldownSec: 0,
  };

  const crystals = level.crystals.map((c, idx) => ({
    id: idx,
    x: c.x,
    y: c.y,
    shape: c.shape || CRYSTAL_CYCLE[idx % CRYSTAL_CYCLE.length],
    collected: false,
    collectAnim: 0,
    phase: idx * 1.4,
  }));

  return {
    mode,
    level,
    nodes,
    perimeterLength,
    marble,
    crystals,
    portal: {
      x: level.portal.x,
      y: level.portal.y,
      radius: BENDROOM_CONFIG.OBJECTIVES.portalRadius,
      unlocked: crystals.length === 0,
      unlockAnim: crystals.length === 0 ? 1 : 0,
    },
    pulses: [],
    particles: [],
    floatingTags: [],
    drag: {
      active: false,
      pointerId: null,
      anchorNodeIdx: -1,
      anchorArcPos: 0,
      startX: 0,
      startY: 0,
      pullPx: 0,
      originX: 0,
      originY: 0,
      inwardX: 0,
      inwardY: 0,
    },
    moves: 0,
    crystalsCollected: 0,
    timeSec: 0,
    completed: false,
    nextPulseId: 1,
    spikePenaltyFlash: 0,
    portalEnterAnim: 0,
    hoverNodeIdx: null,
  };
}

/**
 * Shortest wrapped perimeter distance between two arc lengths.
 */
function wrappedArcDist(a: number, b: number, total: number): number {
  const d = Math.abs(a - b);
  return Math.min(d, total - d);
}

/**
 * Finds the best draggable wall node near (wx, wy).
 * Strictly prefers straight/flexible wall spans so corners stay anchored nicely.
 */
export function findClosestDraggableWallNode(
  world: PhysicsWorldState,
  wx: number,
  wy: number,
  maxDistPx: number = BENDROOM_CONFIG.ELASTIC.grabRadiusPx
): { nodeIdx: number; dist: number } | null {
  let bestIdx = -1;
  let bestScoreDist = Infinity;
  let bestRawDist = Infinity;

  for (let i = 0; i < world.nodes.length; i++) {
    const node = world.nodes[i];
    if (node.anchorWeight < 0.25) continue;
    const dx = wx - node.x;
    const dy = wy - node.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= maxDistPx) {
      // Slight preference toward higher anchorWeight wall mid-points over near-corner edges
      const weightedDist = dist / (0.65 + 0.35 * node.anchorWeight);
      if (weightedDist < bestScoreDist) {
        bestScoreDist = weightedDist;
        bestRawDist = dist;
        bestIdx = i;
      }
    }
  }

  if (bestIdx === -1) return null;
  return { nodeIdx: bestIdx, dist: bestRawDist };
}

export function beginWallDrag(
  world: PhysicsWorldState,
  nodeIdx: number,
  pointerId: number | null,
  pointerX: number,
  pointerY: number
): boolean {
  const node = world.nodes[nodeIdx];
  if (!node || node.anchorWeight < 0.2) return false;

  world.drag = {
    active: true,
    pointerId,
    anchorNodeIdx: nodeIdx,
    anchorArcPos: node.arcPos,
    startX: node.restX,
    startY: node.restY,
    pullPx: 0,
    originX: node.x,
    originY: node.y,
    inwardX: -node.nx,
    inwardY: -node.ny,
  };
  updateWallDrag(world, pointerX, pointerY);
  return true;
}

export function updateWallDrag(
  world: PhysicsWorldState,
  pointerX: number,
  pointerY: number
): void {
  if (!world.drag.active || world.drag.anchorNodeIdx < 0) return;
  const anchor = world.nodes[world.drag.anchorNodeIdx];
  if (!anchor) return;

  // Measure pointer vector relative to the resting wall anchor, projected outward!
  const dx = pointerX - anchor.restX;
  const dy = pointerY - anchor.restY;
  const outwardProj = dx * anchor.nx + dy * anchor.ny;

  // Also allow lateral micro-sliding along the current wall edge if dragging perpendicular slightly
  const pullPx = clamp(outwardProj, 0, BENDROOM_CONFIG.ELASTIC.maxDisplacementPx);

  world.drag.pullPx = pullPx;
  world.drag.originX = anchor.restX + anchor.nx * pullPx;
  world.drag.originY = anchor.restY + anchor.ny * pullPx;
  world.drag.inwardX = -anchor.nx;
  world.drag.inwardY = -anchor.ny;
}

/**
 * Releases an active drag, firing an inward energy pulse + counting 1 move if pull >= MIN_PULL.
 * Exported explicitly so both UI release events and Node tests/AI solver call identical logic.
 */
export function releaseWallDrag(
  world: PhysicsWorldState
): { fired: boolean; pullPx: number; pulseId: number | null } {
  if (!world.drag.active) {
    return { fired: false, pullPx: 0, pulseId: null };
  }

  const { pullPx, anchorNodeIdx, originX, originY, inwardX, inwardY } = world.drag;
  world.drag.active = false;
  world.drag.pointerId = null;

  if (pullPx < BENDROOM_CONFIG.ELASTIC.minMeaningfulPullPx || anchorNodeIdx < 0) {
    return { fired: false, pullPx, pulseId: null };
  }

  // Enforce bounded number of concurrent active energy waves cleanly
  while (world.pulses.length >= BENDROOM_CONFIG.PULSE.maxActivePulses) {
    world.pulses.shift();
  }

  const stretchRatio = clamp(
    (pullPx - BENDROOM_CONFIG.ELASTIC.minMeaningfulPullPx) /
      (BENDROOM_CONFIG.ELASTIC.maxDisplacementPx - BENDROOM_CONFIG.ELASTIC.minMeaningfulPullPx),
    0.15,
    1
  );

  // Give walls an authentic initial inward kick right as finger lets go
  const sigma = BENDROOM_CONFIG.ELASTIC.influenceSigmaPx;
  for (let i = 0; i < world.nodes.length; i++) {
    const n = world.nodes[i];
    const arcD = wrappedArcDist(n.arcPos, world.nodes[anchorNodeIdx].arcPos, world.perimeterLength);
    const gauss = Math.exp(-(arcD * arcD) / (2 * sigma * sigma)) * n.anchorWeight;
    n.v -= 160 * stretchRatio * gauss;
  }

  const pulseId = world.nextPulseId++;
  world.pulses.push({
    id: pulseId,
    originX,
    originY,
    dirX: inwardX,
    dirY: inwardY,
    radius: 8,
    maxRadius: BENDROOM_CONFIG.PULSE.maxRadiusPx,
    speed: BENDROOM_CONFIG.PULSE.speedPxPerSec,
    strength:
      BENDROOM_CONFIG.PULSE.baseImpulse +
      (BENDROOM_CONFIG.PULSE.maxImpulse - BENDROOM_CONFIG.PULSE.baseImpulse) * stretchRatio,
    stretchRatio,
    hitMarble: false,
    alpha: 1,
  });

  if (world.mode !== 'practice') {
    world.moves += 1;
  }

  return { fired: true, pullPx, pulseId };
}

/**
 * Convenience deterministic trigger for Keyboard & Automated Level Solver tests.
 */
export function triggerSyntheticWallShot(
  world: PhysicsWorldState,
  nodeIdx: number,
  pullPx: number
): { fired: boolean; pulseId: number | null } {
  const node = world.nodes[nodeIdx];
  if (!node) return { fired: false, pulseId: null };
  const clampedPull = clamp(pullPx, 0, BENDROOM_CONFIG.ELASTIC.maxDisplacementPx);
  beginWallDrag(
    world,
    nodeIdx,
    null,
    node.restX + node.nx * clampedPull,
    node.restY + node.ny * clampedPull
  );
  // Pre-stretch boundary smoothly so synthetic shots match live player release shape
  applyTargetDragDisplacement(world, 0.08);
  const res = releaseWallDrag(world);
  return { fired: res.fired, pulseId: res.pulseId };
}

function applyTargetDragDisplacement(world: PhysicsWorldState, dt: number): void {
  if (!world.drag.active || world.drag.anchorNodeIdx < 0) return;

  const sigma = BENDROOM_CONFIG.ELASTIC.influenceSigmaPx;
  const followAlpha = Math.min(1, dt * BENDROOM_CONFIG.ELASTIC.dragFollowRate);

  for (let i = 0; i < world.nodes.length; i++) {
    const n = world.nodes[i];
    const arcD = wrappedArcDist(n.arcPos, world.drag.anchorArcPos, world.perimeterLength);
    const targetU =
      world.drag.pullPx * Math.exp(-(arcD * arcD) / (2 * sigma * sigma)) * n.anchorWeight;
    // Pull affected points cleanly toward target deformation
    if (arcD < sigma * 2.6) {
      const prevU = n.u;
      n.u = n.u + (targetU - n.u) * followAlpha;
      n.v = dt > 1e-5 ? (n.u - prevU) / dt * 0.25 : 0;
    }
  }
}

function stepBoundarySprings(world: PhysicsWorldState, dt: number): void {
  const { nodes } = world;
  const N = nodes.length;
  const kRest = BENDROOM_CONFIG.ELASTIC.restStiffness;
  const kNeigh = BENDROOM_CONFIG.ELASTIC.neighborCoupling;
  const damping = BENDROOM_CONFIG.ELASTIC.springDamping;
  const maxOut = BENDROOM_CONFIG.ELASTIC.maxDisplacementPx;
  const minIn = -BENDROOM_CONFIG.ELASTIC.maxInwardRecoilPx;

  if (world.drag.active) {
    applyTargetDragDisplacement(world, dt);
  }

  for (let i = 0; i < N; i++) {
    const n = nodes[i];
    if (world.drag.active) {
      const arcD = wrappedArcDist(n.arcPos, world.drag.anchorArcPos, world.perimeterLength);
      if (arcD < BENDROOM_CONFIG.ELASTIC.influenceSigmaPx * 1.9) {
        n.u = clamp(n.u, minIn, maxOut);
        n.x = n.restX + n.nx * n.u;
        n.y = n.restY + n.ny * n.u;
        continue;
      }
    }

    const prev = nodes[(i - 1 + N) % N];
    const next = nodes[(i + 1) % N];

    const accel =
      -kRest * n.u + kNeigh * ((prev.u - n.u) + (next.u - n.u)) - damping * n.v;

    n.v = clamp(
      n.v + accel * dt,
      -BENDROOM_CONFIG.ELASTIC.maxWallSpeedPx,
      BENDROOM_CONFIG.ELASTIC.maxWallSpeedPx
    );
    n.u = clamp(n.u + n.v * dt, minIn, maxOut);

    if (Math.abs(n.u) < 0.02 && Math.abs(n.v) < 0.2) {
      n.u = 0;
      n.v = 0;
    }

    n.x = n.restX + n.nx * n.u;
    n.y = n.restY + n.ny * n.u;
  }
}

function stepEnergyPulses(
  world: PhysicsWorldState,
  dt: number,
  events: SimulationStepEvents
): void {
  const m = world.marble;

  for (let i = world.pulses.length - 1; i >= 0; i--) {
    const p = world.pulses[i];
    const prevR = p.radius;
    p.radius += p.speed * dt;
    p.alpha = clamp(1 - p.radius / p.maxRadius, 0, 1);

    if (!p.hitMarble) {
      const dx = m.x - p.originX;
      const dy = m.y - p.originY;
      const dist = Math.hypot(dx, dy);

      if (dist <= p.radius + m.radius && prevR - BENDROOM_CONFIG.PULSE.ringWidthPx <= dist) {
        // Compute inward radial direction away from the pulled wall origin toward marble
        const radX = dist > 0.001 ? dx / dist : p.dirX;
        const radY = dist > 0.001 ? dy / dist : p.dirY;
        const align = clamp(radX * p.dirX + radY * p.dirY, -0.2, 1);

        // Ensure wave mainly fires inward into the arena
        if (align > -0.15) {
          const blend = BENDROOM_CONFIG.PULSE.radialAimBlend;
          let pushX = radX * blend + p.dirX * (1 - blend);
          let pushY = radY * blend + p.dirY * (1 - blend);
          const len = Math.hypot(pushX, pushY) || 1;
          pushX /= len;
          pushY /= len;

          // Distance + cone attenuation keeps short-range shots crisp while still reaching across chamber
          const distAtten = clamp(1 - dist / (p.maxRadius * 1.15), 0.35, 1);
          const coneAtten =
            BENDROOM_CONFIG.PULSE.offAxisAttenuationFloor +
            (1 - BENDROOM_CONFIG.PULSE.offAxisAttenuationFloor) * Math.max(0, align);

          const dv = (p.strength * distAtten * coneAtten) / m.mass;
          m.vx += pushX * dv;
          m.vy += pushY * dv;

          // Clamp velocity strictly inside maxSpeed
          const spd = Math.hypot(m.vx, m.vy);
          if (spd > BENDROOM_CONFIG.MARBLE.maxSpeedPxPerSec) {
            const scale = BENDROOM_CONFIG.MARBLE.maxSpeedPxPerSec / spd;
            m.vx *= scale;
            m.vy *= scale;
          }

          m.squashX = 1.24;
          m.squashY = 0.78;
          m.squashAngle = Math.atan2(pushY, pushX);
          p.hitMarble = true;
          events.pulseHitMarble = true;
        }
      }
    }

    if (p.radius >= p.maxRadius || p.alpha <= 0.02) {
      world.pulses.splice(i, 1);
    }
  }
}

export function getObstaclePose(
  obs: ObstacleDef,
  timeSec: number
): { x: number; y: number; vx: number; vy: number; angle: number; open: boolean } {
  if (obs.kind === 'moving_block') {
    const speed = obs.moveSpeed ?? 1.8;
    const phase = obs.movePhase ?? 0;
    const dx = obs.moveDx ?? 60;
    const dy = obs.moveDy ?? 0;
    const arg = timeSec * speed + phase;
    const s = Math.sin(arg);
    const ds = Math.cos(arg) * speed;
    return {
      x: obs.x + dx * s,
      y: obs.y + dy * s,
      vx: dx * ds,
      vy: dy * ds,
      angle: 0,
      open: false,
    };
  }

  if (obs.kind === 'spinner') {
    const spin = obs.spinSpeed ?? 1.6;
    const a0 = obs.initialAngle ?? 0;
    return { x: obs.x, y: obs.y, vx: 0, vy: 0, angle: a0 + timeSec * spin, open: false };
  }

  if (obs.kind === 'gate') {
    const openSec = obs.openSec ?? 1.8;
    const closedSec = obs.closedSec ?? 1.8;
    const period = openSec + closedSec;
    const cycleT = ((timeSec + (obs.gatePhase ?? 0)) % period + period) % period;
    return {
      x: obs.x,
      y: obs.y,
      vx: 0,
      vy: 0,
      angle: 0,
      open: cycleT < openSec,
    };
  }

  return { x: obs.x, y: obs.y, vx: 0, vy: 0, angle: 0, open: false };
}

function collideMarbleWithCircle(
  m: MarbleState,
  cx: number,
  cy: number,
  radius: number,
  restitution: number,
  boostMult = 1
): boolean {
  const dx = m.x - cx;
  const dy = m.y - cy;
  const distSq = dx * dx + dy * dy;
  const minD = m.radius + radius;
  if (distSq >= minD * minD) return false;

  const dist = Math.sqrt(distSq) || 0.001;
  const nx = dx / dist;
  const ny = dy / dist;
  const overlap = minD - dist;
  m.x += nx * overlap;
  m.y += ny * overlap;

  const vn = m.vx * nx + m.vy * ny;
  if (vn < 0) {
    const bounceImpulse = -(1 + restitution) * vn;
    m.vx += bounceImpulse * nx;
    m.vy += bounceImpulse * ny;

    if (boostMult > 1) {
      const minOutSpeed = 300;
      m.vx *= boostMult;
      m.vy *= boostMult;
      const spd = Math.hypot(m.vx, m.vy);
      if (spd < minOutSpeed) {
        m.vx = nx * minOutSpeed;
        m.vy = ny * minOutSpeed;
      }
    }

    m.squashX = 0.78;
    m.squashY = 1.24;
    m.squashAngle = Math.atan2(ny, nx);
    return true;
  }

  return false;
}

function collideMarbleWithAABB(
  m: MarbleState,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  obsVx: number,
  obsVy: number,
  restitution: number
): boolean {
  const halfW = rw * 0.5;
  const halfH = rh * 0.5;
  const closestX = clamp(m.x, rx - halfW, rx + halfW);
  const closestY = clamp(m.y, ry - halfH, ry + halfH);

  let dx = m.x - closestX;
  let dy = m.y - closestY;
  const distSq = dx * dx + dy * dy;

  if (distSq >= m.radius * m.radius) return false;

  let nx = 0;
  let ny = 0;
  let overlap = 0;

  if (distSq < 1e-6) {
    // Center penetrated rect: push cleanly out along shallowest axis
    const leftPen = Math.abs(m.x - (rx - halfW));
    const rightPen = Math.abs(rx + halfW - m.x);
    const topPen = Math.abs(m.y - (ry - halfH));
    const botPen = Math.abs(ry + halfH - m.y);
    const minPen = Math.min(leftPen, rightPen, topPen, botPen);
    if (minPen === leftPen) nx = -1;
    else if (minPen === rightPen) nx = 1;
    else if (minPen === topPen) ny = -1;
    else ny = 1;
    overlap = m.radius + minPen;
  } else {
    const dist = Math.sqrt(distSq);
    nx = dx / dist;
    ny = dy / dist;
    overlap = m.radius - dist;
  }

  m.x += nx * overlap;
  m.y += ny * overlap;

  const relVx = m.vx - obsVx;
  const relVy = m.vy - obsVy;
  const relVn = relVx * nx + relVy * ny;
  if (relVn < 0) {
    const impulse = -(1 + restitution) * relVn;
    m.vx += impulse * nx;
    m.vy += impulse * ny;
    m.squashX = 0.8;
    m.squashY = 1.22;
    m.squashAngle = Math.atan2(ny, nx);
    return true;
  }
  return false;
}

function collideMarbleWithCapsuleSegment(
  m: MarbleState,
  ax: number,
  ay: number,
  bx: number,
  by: number,
  thicknessRadius: number,
  restitution: number
): boolean {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  const t = lenSq > 1e-6 ? clamp(((m.x - ax) * abx + (m.y - ay) * aby) / lenSq, 0, 1) : 0;
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  return collideMarbleWithCircle(m, cx, cy, thicknessRadius, restitution);
}

function collideMarbleWithTriangle(
  m: MarbleState,
  pts: [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }],
  restitution: number
): boolean {
  let hit = false;
  for (let i = 0; i < 3; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % 3];
    if (collideMarbleWithCapsuleSegment(m, a.x, a.y, b.x, b.y, 2.5, restitution)) {
      hit = true;
    }
  }
  return hit;
}

function stepObstacles(
  world: PhysicsWorldState,
  subDt: number,
  events: SimulationStepEvents
): void {
  const m = world.marble;

  for (const obs of world.level.obstacles) {
    const pose = getObstaclePose(obs, world.timeSec);

    if (obs.kind === 'magnet') {
      const zoneR = obs.radius ?? 76;
      const dx = pose.x - m.x;
      const dy = pose.y - m.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 4 && dist < zoneR) {
        const strength = (obs.magnetForce ?? 440) * (1 - dist / (zoneR * 1.15));
        const sign = obs.magnetMode === 'repel' ? -1 : 1;
        m.vx += (dx / dist) * strength * sign * subDt;
        m.vy += (dy / dist) * strength * sign * subDt;
      }
      continue;
    }

    if (obs.kind === 'gate') {
      if (pose.open) continue;
      if (
        collideMarbleWithAABB(
          m,
          pose.x,
          pose.y,
          obs.w ?? 86,
          obs.h ?? 14,
          0,
          0,
          BENDROOM_CONFIG.MARBLE.blockRestitution
        )
      ) {
        events.marbleBouncedObstacle = 'gate';
      }
      continue;
    }

    if (obs.kind === 'block' || obs.kind === 'moving_block') {
      if (
        collideMarbleWithAABB(
          m,
          pose.x,
          pose.y,
          obs.w ?? 46,
          obs.h ?? 46,
          pose.vx,
          pose.vy,
          BENDROOM_CONFIG.MARBLE.blockRestitution
        )
      ) {
        events.marbleBouncedObstacle = obs.kind;
      }
      continue;
    }

    if (obs.kind === 'bumper') {
      if (
        collideMarbleWithCircle(
          m,
          pose.x,
          pose.y,
          obs.radius ?? 20,
          BENDROOM_CONFIG.MARBLE.bumperRestitution
        )
      ) {
        events.marbleBouncedObstacle = 'bumper';
      }
      continue;
    }

    if (obs.kind === 'spring_bumper') {
      if (
        collideMarbleWithCircle(
          m,
          pose.x,
          pose.y,
          obs.radius ?? 22,
          BENDROOM_CONFIG.MARBLE.bumperRestitution,
          BENDROOM_CONFIG.MARBLE.springBumperBoost
        )
      ) {
        events.marbleBouncedObstacle = 'spring_bumper';
      }
      continue;
    }

    if (obs.kind === 'spike') {
      const r = obs.radius ?? 18;
      const dx = m.x - pose.x;
      const dy = m.y - pose.y;
      const dist = Math.hypot(dx, dy);
      if (dist < m.radius + r) {
        const nx = dist > 0.001 ? dx / dist : 0;
        const ny = dist > 0.001 ? dy / dist : -1;
        m.x = pose.x + nx * (m.radius + r + 1.5);
        m.y = pose.y + ny * (m.radius + r + 1.5);
        m.vx = nx * BENDROOM_CONFIG.MARBLE.spikeKnockbackSpeed;
        m.vy = ny * BENDROOM_CONFIG.MARBLE.spikeKnockbackSpeed;
        m.squashX = 0.72;
        m.squashY = 1.3;
        m.squashAngle = Math.atan2(ny, nx);

        if (m.spikeCooldownSec <= 0) {
          if (world.mode !== 'practice') {
            world.moves += 1;
          }
          m.spikeCooldownSec = BENDROOM_CONFIG.MARBLE.spikeCooldownSec;
          world.spikePenaltyFlash = 1;
          events.spikeHit = true;
        }
        events.marbleBouncedObstacle = 'spike';
      }
      continue;
    }

    if (obs.kind === 'triangle' && obs.points) {
      if (
        collideMarbleWithTriangle(m, obs.points, BENDROOM_CONFIG.MARBLE.blockRestitution)
      ) {
        events.marbleBouncedObstacle = 'triangle';
      }
      continue;
    }

    if (obs.kind === 'spinner') {
      const halfL = (obs.armLength ?? 96) * 0.5;
      const thickR = (obs.armThickness ?? 12) * 0.5;
      const cos = Math.cos(pose.angle);
      const sin = Math.sin(pose.angle);
      const ax = pose.x - cos * halfL;
      const ay = pose.y - sin * halfL;
      const bx = pose.x + cos * halfL;
      const by = pose.y + sin * halfL;
      if (
        collideMarbleWithCapsuleSegment(
          m,
          ax,
          ay,
          bx,
          by,
          thickR,
          BENDROOM_CONFIG.MARBLE.bumperRestitution
        )
      ) {
        events.marbleBouncedObstacle = 'spinner';
      }
    }
  }
}

function collideMarbleWithBoundary(
  world: PhysicsWorldState,
  events: SimulationStepEvents
): void {
  const m = world.marble;
  const { nodes } = world;
  const N = nodes.length;

  for (let i = 0; i < N; i++) {
    const a = nodes[i];
    const b = nodes[(i + 1) % N];

    const abx = b.x - a.x;
    const aby = b.y - a.y;
    const lenSq = abx * abx + aby * aby;
    if (lenSq < 1e-6) continue;

    // Outward normal of segment (nodes go clockwise around rectangle: Top -> Right -> Bottom -> Left)
    // With screen Y downward, tangent (abx, aby) clockwise gives outward = (aby, -abx).
    const segLen = Math.sqrt(lenSq);
    const outX = aby / segLen;
    const outY = -abx / segLen;
    const inX = -outX;
    const inY = -outY;

    const t = clamp(((m.x - a.x) * abx + (m.y - a.y) * aby) / lenSq, 0, 1);
    const closestX = a.x + abx * t;
    const closestY = a.y + aby * t;

    const relX = m.x - closestX;
    const relY = m.y - closestY;
    const signedInDist = relX * inX + relY * inY;
    const dist = Math.hypot(relX, relY);

    // Check if marble touches inner surface or barely overshot outward
    if (signedInDist < m.radius && dist <= m.radius + 16 && signedInDist > -18) {
      // Wall segment normal inward speed (positive when wall is recoiling inward!)
      const segVelOut = a.v * (1 - t) + b.v * t;
      const segVelIn = -segVelOut;

      m.x = closestX + inX * m.radius;
      m.y = closestY + inY * m.radius;

      const marbleVnIn = m.vx * inX + m.vy * inY;
      const relVnIn = marbleVnIn - segVelIn;
      if (relVnIn < 0) {
        const restitution = BENDROOM_CONFIG.MARBLE.wallRestitution;
        const deltaV = -(1 + restitution) * relVnIn;
        m.vx += deltaV * inX;
        m.vy += deltaV * inY;

        if (Math.abs(relVnIn) > 45) {
          events.marbleBouncedWall = true;
          m.squashX = 0.82;
          m.squashY = 1.2;
          m.squashAngle = Math.atan2(inY, inX);
        }
      }
    }
  }

  // Final hard containment guard against extreme stretch corners or simultaneous obstacle pinch
  const W = BENDROOM_CONFIG.WORLD.width;
  const H = BENDROOM_CONFIG.WORLD.height;
  const maxOut = BENDROOM_CONFIG.ELASTIC.maxDisplacementPx;
  m.x = clamp(m.x, -maxOut + m.radius, W + maxOut - m.radius);
  m.y = clamp(m.y, -maxOut + m.radius, H + maxOut - m.radius);
}

/**
 * Steps physics deterministically by `dtSec`.
 * Used equally by React/Canvas frame loop and Node solver/verification tests!
 */
export function stepBendroomSimulation(
  world: PhysicsWorldState,
  dtSec: number
): SimulationStepEvents {
  const events: SimulationStepEvents = {
    crystalsGained: 0,
    portalJustUnlocked: false,
    levelCompleted: false,
    marbleBouncedWall: false,
    marbleBouncedObstacle: null,
    pulseHitMarble: false,
    spikeHit: false,
  };

  if (world.completed) return events;

  const dt = Math.min(dtSec, BENDROOM_CONFIG.FX.maxFrameDtSec);
  if (dt <= 0) return events;

  const substeps = BENDROOM_CONFIG.FX.physicsSubsteps;
  const subDt = dt / substeps;
  const m = world.marble;

  if (m.spikeCooldownSec > 0) {
    m.spikeCooldownSec = Math.max(0, m.spikeCooldownSec - dt);
  }
  if (world.spikePenaltyFlash > 0) {
    world.spikePenaltyFlash = Math.max(0, world.spikePenaltyFlash - dt * 2.5);
  }

  for (let s = 0; s < substeps; s++) {
    world.timeSec += subDt;

    stepBoundarySprings(world, subDt);
    stepEnergyPulses(world, subDt, events);

    // Move marble with linear damping
    m.x += m.vx * subDt;
    m.y += m.vy * subDt;

    const dampFactor = Math.exp(-BENDROOM_CONFIG.MARBLE.linearDampingPerSec * subDt);
    m.vx *= dampFactor;
    m.vy *= dampFactor;

    const spd = Math.hypot(m.vx, m.vy);
    if (spd > BENDROOM_CONFIG.MARBLE.maxSpeedPxPerSec) {
      const cap = BENDROOM_CONFIG.MARBLE.maxSpeedPxPerSec / spd;
      m.vx *= cap;
      m.vy *= cap;
    } else if (spd < BENDROOM_CONFIG.MARBLE.stopThresholdPxPerSec && world.pulses.length === 0) {
      m.vx = 0;
      m.vy = 0;
    }

    stepObstacles(world, subDt, events);
    collideMarbleWithBoundary(world, events);

    // Collect crystals
    for (const c of world.crystals) {
      if (c.collected) continue;
      const dist = Math.hypot(m.x - c.x, m.y - c.y);
      if (dist <= BENDROOM_CONFIG.OBJECTIVES.crystalCollectDist) {
        c.collected = true;
        c.collectAnim = 0.01;
        world.crystalsCollected += 1;
        events.crystalsGained += 1;

        if (
          !world.portal.unlocked &&
          world.crystalsCollected >= world.crystals.length
        ) {
          world.portal.unlocked = true;
          events.portalJustUnlocked = true;
        }
      }
    }

    // Check unlocked portal completion
    if (world.portal.unlocked) {
      const pDist = Math.hypot(m.x - world.portal.x, m.y - world.portal.y);
      if (pDist <= BENDROOM_CONFIG.OBJECTIVES.portalCaptureDist) {
        world.completed = true;
        m.x = world.portal.x;
        m.y = world.portal.y;
        m.vx = 0;
        m.vy = 0;
        events.levelCompleted = true;
        break;
      }
    }
  }

  // Smoothly recover marble squash/stretch & update motion trail once per frame
  m.squashX += (1 - m.squashX) * Math.min(1, dt * 12);
  m.squashY += (1 - m.squashY) * Math.min(1, dt * 12);

  if (world.portal.unlocked && world.portal.unlockAnim < 1) {
    world.portal.unlockAnim = Math.min(1, world.portal.unlockAnim + dt * 2.5);
  }

  for (const c of world.crystals) {
    if (c.collected && c.collectAnim > 0 && c.collectAnim < 1) {
      c.collectAnim = Math.min(1, c.collectAnim + dt * 4.5);
    }
  }

  const lastPt = m.trail[m.trail.length - 1];
  if (!lastPt || Math.hypot(m.x - lastPt.x, m.y - lastPt.y) >= 3.5) {
    m.trail.push({ x: m.x, y: m.y });
    if (m.trail.length > BENDROOM_CONFIG.MARBLE.trailMaxPoints) {
      m.trail.shift();
    }
  }

  return events;
}

export function computeLevelStars(moves: number, parMoves: number): 1 | 2 | 3 {
  if (moves <= parMoves) return 3;
  if (moves <= parMoves + 2) return 2;
  return 1;
}

export function isPointInsideChamberBounds(x: number, y: number, margin = 18): boolean {
  return (
    x >= margin &&
    x <= BENDROOM_CONFIG.WORLD.width - margin &&
    y >= margin &&
    y <= BENDROOM_CONFIG.WORLD.height - margin
  );
}
