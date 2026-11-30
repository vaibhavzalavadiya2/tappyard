import { RICOCHET_CONFIG } from './config';

export type BlockShape = 'square' | 'tri-tl' | 'tri-tr' | 'tri-bl' | 'tri-br' | 'bomb';
export type PickupKind = 'plusBall' | 'laserH' | 'laserV' | 'diamond';

export interface GridBlock {
  id: number;
  col: number;
  row: number;
  hp: number;
  maxHp: number;
  shape: BlockShape;
  hitFlash: number; // 0..1 flash timer on hit
}

export interface GridPickup {
  id: number;
  col: number;
  row: number;
  kind: PickupKind;
  triggered: boolean;
  hitFlash: number;
}

export interface ActiveBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  returned: boolean;
  horizontalBounces: number;
  triggeredPickups: Set<number>;
}

export interface RicochetParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
}

export interface BeamFlash {
  axis: 'h' | 'v';
  x: number;
  y: number;
  alpha: number;
  color: string;
}

export interface ShockwaveFx {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

export interface FloatingCallout {
  x: number;
  y: number;
  text: string;
  color: string;
  alpha: number;
  vy: number;
}

export interface StepTurnEvents {
  hits: number;
  shatters: number;
  ballsCollected: number;
  diamondsCollected: number;
  lasersFired: number;
  bombsDetonated: number;
  firstLandingX: number | null;
}

export function getCellBounds(col: number, row: number) {
  const gap = RICOCHET_CONFIG.CELL_GAP;
  const size = RICOCHET_CONFIG.CELL_SIZE;
  const x = RICOCHET_CONFIG.GRID_LEFT + col * size + gap * 0.5;
  const y = RICOCHET_CONFIG.GRID_TOP + row * size + gap * 0.5;
  const w = size - gap;
  return { x, y, w, h: w, cx: x + w * 0.5, cy: y + w * 0.5 };
}

/**
 * Clamps launch angle between MIN_LAUNCH_ANGLE_DEG and 180 - MIN_LAUNCH_ANGLE_DEG upward.
 * Returns normalized direction vector (dx, dy with dy < 0).
 */
export function normalizeAimDirection(
  originX: number,
  originY: number,
  pointerX: number,
  pointerY: number,
  invertFromDrag = false
): { dx: number; dy: number; valid: boolean } {
  let vx = invertFromDrag ? originX - pointerX : pointerX - originX;
  let vy = invertFromDrag ? originY - pointerY : pointerY - originY;

  if (vy >= -6) {
    // Allow small upward fallback if user drags horizontally above threshold, or mark invalid if pointing down
    if (!invertFromDrag && pointerY > originY + 18) {
      return { dx: 0, dy: -1, valid: false };
    }
    vy = -Math.max(Math.abs(vx) * 0.25, 24);
  }

  const len = Math.hypot(vx, vy);
  if (len < 12) {
    return { dx: 0, dy: -1, valid: false };
  }

  let angle = Math.atan2(vy, vx); // Negative radians (-PI .. 0)
  const minRad = (RICOCHET_CONFIG.MIN_LAUNCH_ANGLE_DEG * Math.PI) / 180;
  if (angle > -minRad) angle = -minRad;
  if (angle < -Math.PI + minRad) angle = -Math.PI + minRad;

  return {
    dx: Math.cos(angle),
    dy: Math.sin(angle),
    valid: true,
  };
}

function closestPointOnSegment(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): { x: number; y: number; distSq: number } {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 1e-6) {
    const dx = px - ax;
    const dy = py - ay;
    return { x: ax, y: ay, distSq: dx * dx + dy * dy };
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / lenSq));
  const cx = ax + t * abx;
  const cy = ay + t * aby;
  const dx = px - cx;
  const dy = py - cy;
  return { x: cx, y: cy, distSq: dx * dx + dy * dy };
}

function getTriangleVertices(shape: BlockShape, x: number, y: number, w: number, h: number): [number, number][] {
  switch (shape) {
    case 'tri-tl':
      return [
        [x, y],
        [x + w, y],
        [x, y + h],
      ];
    case 'tri-tr':
      return [
        [x, y],
        [x + w, y],
        [x + w, y + h],
      ];
    case 'tri-bl':
      return [
        [x, y],
        [x + w, y + h],
        [x, y + h],
      ];
    case 'tri-br':
    default:
      return [
        [x + w, y],
        [x + w, y + h],
        [x, y + h],
      ];
  }
}

function pointInTriangle(px: number, py: number, v: [number, number][]): boolean {
  const [a, b, c] = v;
  const d1 = (px - b[0]) * (a[1] - b[1]) - (a[0] - b[0]) * (py - b[1]);
  const d2 = (px - c[0]) * (b[1] - c[1]) - (b[0] - c[0]) * (py - c[1]);
  const d3 = (px - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (py - a[1]);
  const hasNeg = d1 < 0 || d2 < 0 || d3 < 0;
  const hasPos = d1 > 0 || d2 > 0 || d3 > 0;
  return !(hasNeg && hasPos);
}

/**
 * Exact Circle-vs-Block collision returning surface normal and push-out distance if overlapping.
 */
export function testCircleBlockCollision(
  bx: number,
  by: number,
  radius: number,
  block: GridBlock
): { nx: number; ny: number; overlap: number } | null {
  const rect = getCellBounds(block.col, block.row);

  if (block.shape === 'square' || block.shape === 'bomb') {
    const closestX = Math.max(rect.x, Math.min(bx, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(by, rect.y + rect.h));
    const dx = bx - closestX;
    const dy = by - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq >= radius * radius) return null;

    if (distSq > 1e-6) {
      const dist = Math.sqrt(distSq);
      return { nx: dx / dist, ny: dy / dist, overlap: radius - dist };
    }

    // Center inside rect fallback: push out nearest face
    const dLeft = bx - rect.x;
    const dRight = rect.x + rect.w - bx;
    const dTop = by - rect.y;
    const dBottom = rect.y + rect.h - by;
    const m = Math.min(dLeft, dRight, dTop, dBottom);
    if (m === dLeft) return { nx: -1, ny: 0, overlap: radius + dLeft };
    if (m === dRight) return { nx: 1, ny: 0, overlap: radius + dRight };
    if (m === dTop) return { nx: 0, ny: -1, overlap: radius + dTop };
    return { nx: 0, ny: 1, overlap: radius + dBottom };
  }

  // Angled 45-degree corner triangle block
  const verts = getTriangleVertices(block.shape, rect.x, rect.y, rect.w, rect.h);
  let best: { x: number; y: number; distSq: number } | null = null;
  for (let i = 0; i < 3; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % 3];
    const cand = closestPointOnSegment(bx, by, a[0], a[1], b[0], b[1]);
    if (!best || cand.distSq < best.distSq) {
      best = cand;
    }
  }
  if (!best) return null;

  const inside = pointInTriangle(bx, by, verts);
  if (!inside && best.distSq >= radius * radius) return null;

  const dist = Math.sqrt(best.distSq);
  if (dist > 1e-5) {
    const sign = inside ? -1 : 1;
    const nx = ((bx - best.x) / dist) * sign;
    const ny = ((by - best.y) / dist) * sign;
    const overlap = inside ? radius + dist : radius - dist;
    return { nx, ny, overlap };
  }

  // Fallback normal along hypotenuse away from corner
  const invSqrt2 = Math.SQRT1_2;
  if (block.shape === 'tri-tl') return { nx: invSqrt2, ny: invSqrt2, overlap: radius };
  if (block.shape === 'tri-tr') return { nx: -invSqrt2, ny: invSqrt2, overlap: radius };
  if (block.shape === 'tri-bl') return { nx: invSqrt2, ny: -invSqrt2, overlap: radius };
  return { nx: -invSqrt2, ny: -invSqrt2, overlap: radius };
}

/**
 * Computes trajectory preview points for either standard short guide or multi-bounce Laser Sight.
 */
export function computeAimPreview(
  startX: number,
  startY: number,
  dx: number,
  dy: number,
  blocks: GridBlock[],
  maxBounces: number,
  maxTotalDist: number
): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [{ x: startX, y: startY }];
  const r = RICOCHET_CONFIG.BALL_RADIUS;
  const leftWall = r + 3;
  const rightWall = RICOCHET_CONFIG.ARENA_W - r - 3;
  const topWall = r + 4;
  const step = 6;

  let x = startX;
  let y = startY;
  let vx = dx;
  let vy = dy;
  let bounces = 0;
  let traveled = 0;

  while (traveled < maxTotalDist) {
    x += vx * step;
    y += vy * step;
    traveled += step;

    if (y >= RICOCHET_CONFIG.FLOOR_Y) {
      pts.push({ x, y: RICOCHET_CONFIG.FLOOR_Y });
      break;
    }

    let bounced = false;
    if (x <= leftWall) {
      x = leftWall;
      vx = Math.abs(vx);
      bounced = true;
    } else if (x >= rightWall) {
      x = rightWall;
      vx = -Math.abs(vx);
      bounced = true;
    }
    if (y <= topWall) {
      y = topWall;
      vy = Math.abs(vy);
      bounced = true;
    }

    if (bounced) {
      pts.push({ x, y });
      bounces += 1;
      if (bounces > maxBounces) break;
      continue;
    }

    for (const block of blocks) {
      if (block.hp <= 0) continue;
      const hit = testCircleBlockCollision(x, y, r, block);
      if (hit) {
        x += hit.nx * hit.overlap;
        y += hit.ny * hit.overlap;
        pts.push({ x, y });
        const dot = vx * hit.nx + vy * hit.ny;
        if (dot < 0) {
          vx -= 2 * dot * hit.nx;
          vy -= 2 * dot * hit.ny;
        }
        bounces += 1;
        if (bounces > maxBounces) {
          return pts;
        }
        break;
      }
    }
  }

  const last = pts[pts.length - 1];
  if (Math.hypot(x - last.x, y - last.y) > 4) {
    pts.push({ x, y });
  }
  return pts;
}

export interface StepWorldContext {
  balls: ActiveBall[];
  blocks: GridBlock[];
  pickups: GridPickup[];
  particles: RicochetParticle[];
  beams: BeamFlash[];
  shockwaves: ShockwaveFx[];
  callouts: FloatingCallout[];
  firstLandingX: number | null;
  turnHits: number;
}

function spawnBlockShards(
  particles: RicochetParticle[],
  cx: number,
  cy: number,
  color: string,
  count = 10
) {
  for (let i = 0; i < count; i++) {
    const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
    const spd = 70 + Math.random() * 170;
    const life = 0.28 + Math.random() * 0.28;
    particles.push({
      x: cx,
      y: cy,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - 20,
      radius: 2.2 + Math.random() * 2.5,
      color,
      alpha: 1,
      life,
      maxLife: life,
    });
  }
}

export function damageBlockAndHandleExplosion(
  block: GridBlock,
  damage: number,
  ctx: StepWorldContext,
  events: StepTurnEvents,
  visitedIds = new Set<number>()
) {
  if (block.hp <= 0 || visitedIds.has(block.id)) return;
  visitedIds.add(block.id);

  block.hp = Math.max(0, block.hp - damage);
  block.hitFlash = 1;
  events.hits += 1;
  ctx.turnHits += 1;

  if (block.hp <= 0) {
    events.shatters += 1;
    const bounds = getCellBounds(block.col, block.row);
    spawnBlockShards(
      ctx.particles,
      bounds.cx,
      bounds.cy,
      block.shape === 'bomb' ? '#fb923c' : '#38bdf8',
      block.shape === 'bomb' ? 18 : 10
    );

    if (block.shape === 'bomb') {
      events.bombsDetonated += 1;
      ctx.shockwaves.push({
        x: bounds.cx,
        y: bounds.cy,
        radius: 10,
        maxRadius: RICOCHET_CONFIG.CELL_SIZE * 1.9,
        alpha: 1,
        color: '#fb923c',
      });
      ctx.callouts.push({
        x: bounds.cx,
        y: bounds.cy - 10,
        text: 'NOVA BLAST!',
        color: '#fed7aa',
        alpha: 1,
        vy: -42,
      });

      const blastDmg = Math.max(block.maxHp, 10);
      for (const neighbor of ctx.blocks) {
        if (
          neighbor.hp > 0 &&
          neighbor.id !== block.id &&
          Math.abs(neighbor.col - block.col) <= 1 &&
          Math.abs(neighbor.row - block.row) <= 1
        ) {
          damageBlockAndHandleExplosion(neighbor, blastDmg, ctx, events, visitedIds);
        }
      }
    }
  }
}

/**
 * Advances active balls across `dt` using distance-adaptive substeps to prevent high-speed tunneling.
 */
export function stepRicochetPhysics(ctx: StepWorldContext, dt: number): StepTurnEvents {
  const events: StepTurnEvents = {
    hits: 0,
    shatters: 0,
    ballsCollected: 0,
    diamondsCollected: 0,
    lasersFired: 0,
    bombsDetonated: 0,
    firstLandingX: ctx.firstLandingX,
  };

  const r = RICOCHET_CONFIG.BALL_RADIUS;
  const leftWall = r + 3;
  const rightWall = RICOCHET_CONFIG.ARENA_W - r - 3;
  const topWall = r + 4;
  const floorY = RICOCHET_CONFIG.FLOOR_Y;

  for (const ball of ctx.balls) {
    if (ball.returned) continue;

    const frameDist = Math.hypot(ball.vx, ball.vy) * dt;
    const substeps = Math.max(1, Math.min(12, Math.ceil(frameDist / (r * 0.65))));
    const subDt = dt / substeps;

    for (let s = 0; s < substeps; s++) {
      if (ball.returned) break;

      ball.x += ball.vx * subDt;
      ball.y += ball.vy * subDt;

      // Wall reflections
      if (ball.x <= leftWall) {
        ball.x = leftWall;
        ball.vx = Math.abs(ball.vx);
        ball.horizontalBounces += 1;
      } else if (ball.x >= rightWall) {
        ball.x = rightWall;
        ball.vx = -Math.abs(ball.vx);
        ball.horizontalBounces += 1;
      }

      if (ball.y <= topWall) {
        ball.y = topWall;
        ball.vy = Math.abs(ball.vy);
        ball.horizontalBounces = 0;
      }

      // Anti-horizontal lock safety: gently tilt downward if bouncing horizontally > 4 walls in a row
      if (ball.horizontalBounces >= 4 && Math.abs(ball.vy) < 95) {
        const speed = Math.hypot(ball.vx, ball.vy) || RICOCHET_CONFIG.BALL_SPEED;
        const signX = ball.vx >= 0 ? 1 : -1;
        ball.vy = Math.max(Math.abs(ball.vy) + 95, 130);
        const newVx = Math.sqrt(Math.max(100, speed * speed - ball.vy * ball.vy));
        ball.vx = signX * newVx;
        ball.horizontalBounces = 0;
      }

      // Floor landing check
      if (ball.y >= floorY && ball.vy > 0) {
        ball.y = floorY;
        ball.vx = 0;
        ball.vy = 0;
        ball.returned = true;
        const clampedX = Math.max(r + 18, Math.min(RICOCHET_CONFIG.ARENA_W - r - 18, ball.x));
        ball.x = clampedX;
        if (ctx.firstLandingX === null) {
          ctx.firstLandingX = clampedX;
          events.firstLandingX = clampedX;
        }
        break;
      }

      // Block collisions
      for (const block of ctx.blocks) {
        if (block.hp <= 0) continue;
        const hit = testCircleBlockCollision(ball.x, ball.y, r, block);
        if (!hit) continue;

        ball.x += hit.nx * hit.overlap;
        ball.y += hit.ny * hit.overlap;

        const dot = ball.vx * hit.nx + ball.vy * hit.ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * hit.nx;
          ball.vy -= 2 * dot * hit.ny;
        }
        if (Math.abs(hit.ny) > 0.35) {
          ball.horizontalBounces = 0;
        }

        damageBlockAndHandleExplosion(block, 1, ctx, events);
        break;
      }

      // Pickup & Laser triggers
      for (const pickup of ctx.pickups) {
        if (
          (pickup.kind === 'plusBall' || pickup.kind === 'diamond') &&
          pickup.triggered
        ) {
          continue;
        }
        if (ball.triggeredPickups.has(pickup.id)) continue;

        const pBounds = getCellBounds(pickup.col, pickup.row);
        const hitRadius = r + 13;
        const dx = ball.x - pBounds.cx;
        const dy = ball.y - pBounds.cy;
        if (dx * dx + dy * dy <= hitRadius * hitRadius) {
          ball.triggeredPickups.add(pickup.id);
          pickup.hitFlash = 1;

          if (pickup.kind === 'plusBall') {
            pickup.triggered = true;
            events.ballsCollected += 1;
            spawnBlockShards(ctx.particles, pBounds.cx, pBounds.cy, '#34d399', 8);
            ctx.callouts.push({
              x: pBounds.cx,
              y: pBounds.cy - 6,
              text: '+1 BALL',
              color: '#6ee7b7',
              alpha: 1,
              vy: -36,
            });
          } else if (pickup.kind === 'diamond') {
            pickup.triggered = true;
            events.diamondsCollected += 1;
            spawnBlockShards(ctx.particles, pBounds.cx, pBounds.cy, '#22d3ee', 12);
            ctx.callouts.push({
              x: pBounds.cx,
              y: pBounds.cy - 6,
              text: '+1 💎',
              color: '#67e8f9',
              alpha: 1,
              vy: -38,
            });
          } else if (pickup.kind === 'laserH' || pickup.kind === 'laserV') {
            pickup.triggered = true; // Marked used so cleared at end of turn
            events.lasersFired += 1;
            const axis = pickup.kind === 'laserH' ? 'h' : 'v';
            ctx.beams.push({
              axis,
              x: pBounds.cx,
              y: pBounds.cy,
              alpha: 0.95,
              color: axis === 'h' ? '#22d3ee' : '#f472b6',
            });
            for (const target of ctx.blocks) {
              if (target.hp <= 0) continue;
              if (
                (axis === 'h' && target.row === pickup.row) ||
                (axis === 'v' && target.col === pickup.col)
              ) {
                damageBlockAndHandleExplosion(target, 1, ctx, events);
              }
            }
          }
        }
      }
    }
  }

  // Prune shattered blocks so particles stay smooth
  ctx.blocks = ctx.blocks.filter((b) => b.hp > 0);
  ctx.pickups = ctx.pickups.filter(
    (p) => !((p.kind === 'plusBall' || p.kind === 'diamond') && p.triggered)
  );

  return events;
}
