import { clamp, lerp } from './config';
import type { ChallengeSpec, RoadSample } from './types';

function smoothStep(t: number): number {
  const c = clamp(t, 0, 1);
  return c * c * (3 - 2 * c);
}

function sampleControlProfile(
  points: { s: number; val: number }[],
  s: number
): number {
  if (points.length === 0) return 0;
  if (s <= points[0].s) return points[0].val;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (s <= b.s) {
      const span = Math.max(0.001, b.s - a.s);
      return lerp(a.val, b.val, smoothStep((s - a.s) / span));
    }
  }
  return points[points.length - 1].val;
}

export class RoadProfile {
  public readonly stepM = 2;
  public readonly minDistanceM = -60;
  public readonly maxDistanceM: number;
  public readonly samples: RoadSample[] = [];
  private readonly spec: ChallengeSpec;

  constructor(spec: ChallengeSpec) {
    this.spec = spec;
    this.maxDistanceM = Math.max(spec.targetDistanceM + 260, 460);

    const elevPts = spec.elevationControlPoints.map((p) => ({ s: p.s, val: p.gradePct }));
    const curvePts = spec.curvatureControlPoints.map((p) => ({ s: p.s, val: p.curvature }));

    const count = Math.ceil((this.maxDistanceM - this.minDistanceM) / this.stepM) + 1;
    let x = 0;
    let y = 0;
    let z = 0;
    let yaw = 0;

    // Pre-integrate backward from s=0 so s=0 sits precisely at world origin (0, 0, 0)
    const zeroIdx = Math.round((0 - this.minDistanceM) / this.stepM);

    const temp: RoadSample[] = new Array(count);
    for (let i = 0; i < count; i++) {
      const s = this.minDistanceM + i * this.stepM;
      const gradePct = sampleControlProfile(elevPts, s);
      const slopeRad = Math.atan(gradePct / 100);
      const curvature = sampleControlProfile(curvePts, s);
      const zone = this.findSpeedZone(s);
      temp[i] = {
        distanceM: s,
        elevationM: y,
        slopeRad,
        gradePct,
        curvature,
        worldX: x,
        worldZ: z,
        yawRad: yaw,
        targetSpeedMinKmh: zone?.minKmh,
        targetSpeedMaxKmh: zone?.maxKmh,
        speedZoneLabel: zone?.label,
      };

      const horizStep = Math.cos(slopeRad) * this.stepM;
      const vertStep = Math.sin(slopeRad) * this.stepM;
      yaw += curvature * this.stepM;
      x += Math.sin(yaw) * horizStep;
      z -= Math.cos(yaw) * horizStep;
      y += vertStep;
    }

    const origin = temp[zeroIdx] || temp[0];
    const ox = origin.worldX;
    const oy = origin.elevationM;
    const oz = origin.worldZ;
    const oyaw = origin.yawRad;

    const cosO = Math.cos(-oyaw);
    const sinO = Math.sin(-oyaw);

    for (const s of temp) {
      const dx = s.worldX - ox;
      const dz = s.worldZ - oz;
      this.samples.push({
        ...s,
        elevationM: s.elevationM - oy,
        yawRad: s.yawRad - oyaw,
        worldX: dx * cosO - dz * sinO,
        worldZ: dx * sinO + dz * cosO,
      });
    }
  }

  public findSpeedZone(s: number) {
    return this.spec.speedZones.find((z) => s >= z.fromM && s <= z.toM);
  }

  public sampleAt(distanceM: number): RoadSample {
    const clampedS = clamp(distanceM, this.minDistanceM, this.maxDistanceM);
    const fIdx = (clampedS - this.minDistanceM) / this.stepM;
    const i0 = Math.floor(fIdx);
    const i1 = Math.min(this.samples.length - 1, i0 + 1);
    const t = fIdx - i0;
    const a = this.samples[i0];
    const b = this.samples[i1];
    const zone = this.findSpeedZone(clampedS);

    return {
      distanceM: clampedS,
      elevationM: lerp(a.elevationM, b.elevationM, t),
      slopeRad: lerp(a.slopeRad, b.slopeRad, t),
      gradePct: lerp(a.gradePct, b.gradePct, t),
      curvature: lerp(a.curvature, b.curvature, t),
      worldX: lerp(a.worldX, b.worldX, t),
      worldZ: lerp(a.worldZ, b.worldZ, t),
      yawRad: lerp(a.yawRad, b.yawRad, t),
      targetSpeedMinKmh: zone?.minKmh,
      targetSpeedMaxKmh: zone?.maxKmh,
      speedZoneLabel: zone?.label,
    };
  }
}
