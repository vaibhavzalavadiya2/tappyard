import { GYRO_TOLERANCES } from './config';
import { normalizeAngleDeg, wrapAngleDelta } from './controls';
import type { GateSpec, GateType, GyroLevel } from './types';

function makeSeededPrng(seedText: string): () => number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedText.length; i++) {
    h ^= seedText.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildGate(
  id: number,
  z: number,
  targetAngle: number,
  type: GateType = 'static',
  extra: Partial<GateSpec> = {},
): GateSpec {
  const scale = type === 'narrow' ? GYRO_TOLERANCES.narrowScale : 1;
  return {
    id,
    z: Math.round(z),
    targetAngle: normalizeAngleDeg(targetAngle),
    type,
    perfectTol: Number((GYRO_TOLERANCES.perfectDeg * scale).toFixed(2)),
    cleanTol: Number((GYRO_TOLERANCES.cleanDeg * scale).toFixed(2)),
    nearMissTol: Number((GYRO_TOLERANCES.nearMissDeg * scale).toFixed(2)),
    ...extra,
  };
}

interface PatternBlueprint {
  name: string;
  subtitle: string;
  angles: number[];
  types?: GateType[];
  baseGapSec?: number;
  hints?: Record<number, string>;
}

const TIER_BLUEPRINTS: Array<{
  tier: 1 | 2 | 3 | 4 | 5 | 6;
  levels: PatternBlueprint[];
}> = [
  {
    // Tier 1: Levels 1 - 8 (Onboarding & Fundamentals)
    tier: 1,
    levels: [
      {
        name: 'First Spin',
        subtitle: 'Line up inside the green keyhole glow',
        angles: [0, -30, 30, -40, 0],
        baseGapSec: 2.55,
        hints: {
          0: 'KEEP STRAIGHT FOR GATE 1',
          1: 'USE ↺ LEFT OR SPIN WHEEL',
          2: 'NOW SWING RIGHT ↻ TO MATCH',
        },
      },
      {
        name: 'Counter Turn',
        subtitle: 'Alternate smooth left & right tilts',
        angles: [35, -35, 45, -45, 0],
        baseGapSec: 2.35,
      },
      {
        name: 'Quarter Roll',
        subtitle: 'Match 90° vertical wing slots',
        angles: [0, 90, -90, 45, -45, 0],
        baseGapSec: 2.2,
      },
      {
        name: 'Coast & Settle',
        subtitle: 'Let reaction inertia carry cleanly',
        angles: [60, 0, -75, 0, 90, 0],
        baseGapSec: 1.85,
      },
      {
        name: 'Twin Switch',
        subtitle: 'Quick reversal between gates',
        angles: [-45, 45, -75, 75, -30, 30],
        baseGapSec: 1.8,
      },
      {
        name: 'Invert Entry',
        subtitle: 'Deep 135° & 180° barrel roll',
        angles: [45, 135, 180, -135, -45, 0],
        baseGapSec: 1.9,
      },
      {
        name: 'Sweep Arc',
        subtitle: 'Full circle continuous spin',
        angles: [0, 45, 90, 140, -165, -95, 0],
        baseGapSec: 1.8,
      },
      {
        name: 'Sector One Finale',
        subtitle: 'Tier 1 graduation tunnel',
        angles: [0, -60, 75, 150, -150, -45, 90, 0],
        baseGapSec: 1.75,
      },
    ],
  },
  {
    // Tier 2: Levels 9 - 18 (Momentum & Precision)
    tier: 2,
    levels: [
      {
        name: 'Pulse Corridor',
        subtitle: 'Watch moving oscillating gates',
        angles: [0, 45, -45, 90, -90, 0],
        types: ['static', 'static', 'oscillating', 'static', 'oscillating', 'static'],
        baseGapSec: 1.75,
      },
      {
        name: 'Needle Eye',
        subtitle: 'First narrow precision gate',
        angles: [30, -30, 0, 75, -75, 0, 45],
        types: ['static', 'static', 'narrow', 'static', 'static', 'narrow', 'static'],
        baseGapSec: 1.7,
      },
      {
        name: 'Brake Check',
        subtitle: 'Hold then reverse rotor spin fast',
        angles: [-80, 80, -110, 110, 0, -45, 45],
        baseGapSec: 1.75,
      },
      {
        name: 'Orbital Sway',
        subtitle: 'Match slow swaying targets',
        angles: [0, 60, -60, 120, -120, 30, 0],
        types: ['static', 'oscillating', 'oscillating', 'static', 'oscillating', 'narrow', 'static'],
        baseGapSec: 1.75,
      },
      {
        name: 'Crosswind Spin',
        subtitle: 'Stepped diagonal rolls',
        angles: [40, 110, -140, -60, 25, 125, -45, 0],
        baseGapSec: 1.7,
      },
      {
        name: 'Tight Slotted',
        subtitle: 'Stay dead center under speed',
        angles: [-35, 35, -90, 0, 90, -135, 135, 0],
        types: ['static', 'static', 'narrow', 'narrow', 'static', 'static', 'narrow', 'static'],
        baseGapSec: 1.7,
      },
      {
        name: 'Pendulum Arc',
        subtitle: 'Timed passes on dual oscillators',
        angles: [55, -55, 100, -100, 180, -90, 45, 0],
        types: ['static', 'oscillating', 'static', 'oscillating', 'static', 'oscillating', 'narrow', 'static'],
        baseGapSec: 1.7,
      },
      {
        name: 'Split Impulse',
        subtitle: 'Commit cleanly without over-spinning',
        angles: [0, 95, -25, -135, 135, 30, -75, 0],
        types: ['static', 'narrow', 'static', 'static', 'narrow', 'static', 'static', 'narrow'],
        baseGapSec: 1.65,
      },
      {
        name: 'Halo Shift',
        subtitle: 'Fast switches across 180° flips',
        angles: [-60, 90, -170, 90, -60, 15, -120, 0],
        types: ['static', 'oscillating', 'static', 'narrow', 'oscillating', 'static', 'narrow', 'static'],
        baseGapSec: 1.68,
      },
      {
        name: 'Sector Two Core',
        subtitle: 'Precision & momentum test',
        angles: [35, -85, 135, -155, -35, 70, 180, -60, 0],
        types: ['static', 'static', 'narrow', 'oscillating', 'static', 'narrow', 'static', 'oscillating', 'narrow'],
        baseGapSec: 1.65,
      },
    ],
  },
  {
    // Tier 3: Levels 19 - 28 (Dynamic Gates & Double Sequences)
    tier: 3,
    levels: [
      {
        name: 'Gyro Vortex',
        subtitle: 'Introducing rotating gates',
        angles: [0, 45, -45, 90, -120, 60, 0, -45],
        types: ['static', 'rotating', 'static', 'oscillating', 'static', 'rotating', 'narrow', 'static'],
        baseGapSec: 1.65,
      },
      {
        name: 'Twin Ring',
        subtitle: 'Back-to-back double gate pairs',
        angles: [30, 50, -70, -100, 80, 120, -45, 0],
        types: ['double', 'double', 'static', 'double', 'double', 'oscillating', 'narrow', 'static'],
        baseGapSec: 1.58,
      },
      {
        name: 'Rotor Storm',
        subtitle: 'Follow rotating rings smoothly',
        angles: [-45, 85, -130, 160, -80, 30, 120, -35, 0],
        types: ['static', 'rotating', 'static', 'oscillating', 'narrow', 'rotating', 'static', 'narrow', 'static'],
        baseGapSec: 1.6,
      },
      {
        name: 'Drift Lock',
        subtitle: 'Match constant rotational speed',
        angles: [0, -90, 90, -180, -60, 60, -120, 120, 0],
        types: ['rotating', 'static', 'narrow', 'rotating', 'oscillating', 'static', 'double', 'double', 'narrow'],
        baseGapSec: 1.6,
      },
      {
        name: 'Slipstream Pair',
        subtitle: 'Tight chained turns under torque',
        angles: [45, 80, -60, -110, 135, 175, -90, -25, 45],
        types: ['double', 'double', 'oscillating', 'static', 'double', 'double', 'rotating', 'narrow', 'static'],
        baseGapSec: 1.55,
      },
      {
        name: 'Kinetic Drift',
        subtitle: 'Anticipate moving gate openings',
        angles: [-70, 70, 180, -90, 45, -145, 90, -35, 0],
        types: ['oscillating', 'rotating', 'static', 'narrow', 'oscillating', 'rotating', 'double', 'double', 'narrow'],
        baseGapSec: 1.55,
      },
      {
        name: 'Snap Vector',
        subtitle: 'Reverse spin cleanly at mid-course',
        angles: [0, 110, -110, 45, -140, 140, -60, 75, -30, 0],
        types: ['static', 'reverse', 'reverse', 'narrow', 'rotating', 'static', 'oscillating', 'double', 'double', 'narrow'],
        baseGapSec: 1.55,
      },
      {
        name: 'Turbulence',
        subtitle: 'Multiple moving rings ahead',
        angles: [-50, 95, -135, 50, 170, -110, 20, -90, 65, 0],
        types: ['oscillating', 'rotating', 'narrow', 'double', 'double', 'oscillating', 'static', 'rotating', 'narrow', 'static'],
        baseGapSec: 1.52,
      },
      {
        name: 'Cyan Chute',
        subtitle: 'Precision narrow streak corridor',
        angles: [25, -45, 95, -135, 145, -80, 40, -110, 85, 0],
        types: ['narrow', 'static', 'double', 'double', 'rotating', 'narrow', 'oscillating', 'reverse', 'narrow', 'static'],
        baseGapSec: 1.52,
      },
      {
        name: 'Sector Three Gate',
        subtitle: 'Dynamic mastery exam',
        angles: [0, 90, -90, 170, -120, 45, -140, 80, -40, 0],
        types: ['static', 'rotating', 'double', 'double', 'oscillating', 'narrow', 'reverse', 'rotating', 'narrow', 'static'],
        baseGapSec: 1.5,
      },
    ],
  },
  {
    // Tier 4: Levels 29 - 38 (Complex Corridors & Reversals)
    tier: 4,
    levels: [
      {
        name: 'Counter-Current',
        subtitle: 'Sudden 180° reverse checks',
        angles: [0, 130, -130, 75, -150, 120, -60, 90, -45, 0],
        types: ['static', 'reverse', 'static', 'oscillating', 'reverse', 'rotating', 'narrow', 'double', 'double', 'narrow'],
        baseGapSec: 1.5,
      },
      {
        name: 'Helix Lane',
        subtitle: 'Continuous climbing spiral angles',
        angles: [45, 110, 175, -120, -55, 10, 85, 160, -110, -25],
        types: ['rotating', 'static', 'narrow', 'oscillating', 'double', 'double', 'rotating', 'narrow', 'reverse', 'static'],
        baseGapSec: 1.48,
      },
      {
        name: 'Torque Reflex',
        subtitle: 'Beat RPM saturation with timely flips',
        angles: [-80, 85, -95, 105, -125, 135, -75, 65, -40, 0],
        types: ['reverse', 'narrow', 'reverse', 'oscillating', 'rotating', 'reverse', 'double', 'double', 'narrow', 'static'],
        baseGapSec: 1.48,
      },
      {
        name: 'Starlight Shear',
        subtitle: 'Tight rotating arches at high speed',
        angles: [35, -100, 140, -145, 75, -45, 120, -160, 70, 0],
        types: ['oscillating', 'rotating', 'narrow', 'double', 'double', 'reverse', 'rotating', 'narrow', 'oscillating', 'narrow'],
        baseGapSec: 1.46,
      },
      {
        name: 'Split Horizon',
        subtitle: 'Alternating wide-angle gates',
        angles: [-90, 90, -150, 145, -75, 115, -165, 60, -55, 0],
        types: ['static', 'reverse', 'oscillating', 'narrow', 'rotating', 'double', 'double', 'narrow', 'reverse', 'static'],
        baseGapSec: 1.46,
      },
      {
        name: 'Zero Margin',
        subtitle: 'Consecutive narrow targets',
        angles: [20, -55, 85, -125, 165, -95, 50, -70, 110, 0],
        types: ['narrow', 'narrow', 'oscillating', 'double', 'double', 'rotating', 'narrow', 'reverse', 'narrow', 'narrow'],
        baseGapSec: 1.45,
      },
      {
        name: 'Pendulum Surge',
        subtitle: 'Synchronized multi-oscillator gauntlet',
        angles: [-65, 110, -155, 75, -80, 145, -130, 55, -75, 0],
        types: ['oscillating', 'reverse', 'oscillating', 'rotating', 'double', 'double', 'narrow', 'oscillating', 'rotating', 'narrow'],
        baseGapSec: 1.44,
      },
      {
        name: 'Vector Cascade',
        subtitle: 'Chain 11 fast tunnel bends',
        angles: [40, 125, -145, -45, 95, -170, 85, -60, 130, -55, 0],
        types: ['static', 'rotating', 'double', 'double', 'narrow', 'reverse', 'oscillating', 'rotating', 'narrow', 'double', 'double'],
        baseGapSec: 1.44,
      },
      {
        name: 'Cobalt Spire',
        subtitle: 'High-inertia precision run',
        angles: [-45, 95, -135, 165, -70, 115, -160, 80, -110, 45, 0],
        types: ['narrow', 'oscillating', 'reverse', 'rotating', 'narrow', 'double', 'double', 'oscillating', 'reverse', 'narrow', 'static'],
        baseGapSec: 1.42,
      },
      {
        name: 'Sector Four Nexus',
        subtitle: 'Tier 4 culmination tunnel',
        angles: [0, -115, 115, -175, 95, -85, 155, -120, 65, -55, 0],
        types: ['rotating', 'reverse', 'narrow', 'oscillating', 'double', 'double', 'rotating', 'reverse', 'narrow', 'oscillating', 'narrow'],
        baseGapSec: 1.42,
      },
    ],
  },
  {
    // Tier 5: Levels 39 - 45 (Master Trials)
    tier: 5,
    levels: [
      {
        name: 'Spin Overdrive',
        subtitle: 'High velocity & tight apertures',
        angles: [45, -95, 150, -140, 75, -125, 170, -85, 65, -45, 0],
        types: ['rotating', 'reverse', 'narrow', 'double', 'double', 'oscillating', 'rotating', 'narrow', 'reverse', 'oscillating', 'narrow'],
        baseGapSec: 1.4,
      },
      {
        name: 'Phase Lock',
        subtitle: 'Match rapid rotating portals',
        angles: [-60, 120, -165, 80, -90, 145, -135, 70, -115, 50, -35, 0],
        types: ['oscillating', 'rotating', 'narrow', 'reverse', 'double', 'double', 'rotating', 'narrow', 'oscillating', 'reverse', 'narrow', 'static'],
        baseGapSec: 1.4,
      },
      {
        name: 'Angular Gauntlet',
        subtitle: 'Zero room for excess spin',
        angles: [35, -110, 160, -100, 85, -155, 125, -75, 105, -140, 60, 0],
        types: ['narrow', 'reverse', 'rotating', 'narrow', 'oscillating', 'double', 'double', 'rotating', 'reverse', 'narrow', 'oscillating', 'narrow'],
        baseGapSec: 1.38,
      },
      {
        name: 'Quantum Twist',
        subtitle: 'Alternating double pairs & swaps',
        angles: [-75, 105, 165, -120, 60, -150, 95, -80, 145, -110, 45, 0],
        types: ['double', 'double', 'reverse', 'oscillating', 'narrow', 'rotating', 'double', 'double', 'reverse', 'narrow', 'rotating', 'narrow'],
        baseGapSec: 1.38,
      },
      {
        name: 'Apogee Drift',
        subtitle: 'Twelve-gate endurance run',
        angles: [55, -125, 155, -160, 90, -70, 140, -145, 65, -105, 80, 0],
        types: ['rotating', 'narrow', 'reverse', 'oscillating', 'double', 'double', 'rotating', 'narrow', 'reverse', 'oscillating', 'narrow', 'static'],
        baseGapSec: 1.36,
      },
      {
        name: 'Void Harmonics',
        subtitle: 'Synchronized twin rotations',
        angles: [-50, 115, -155, 100, -135, 175, -90, 75, -145, 95, -55, 0],
        types: ['oscillating', 'double', 'double', 'rotating', 'reverse', 'narrow', 'oscillating', 'rotating', 'narrow', 'reverse', 'double', 'double'],
        baseGapSec: 1.36,
      },
      {
        name: 'Sector Five Apex',
        subtitle: 'Elite reaction-wheel challenge',
        angles: [0, 125, -135, 175, -95, 115, -165, 85, -125, 150, -70, 0],
        types: ['narrow', 'reverse', 'rotating', 'double', 'double', 'oscillating', 'reverse', 'narrow', 'rotating', 'oscillating', 'narrow', 'narrow'],
        baseGapSec: 1.35,
      },
    ],
  },
  {
    // Tier 6: Levels 46 - 50 (Championship Ascent)
    tier: 6,
    levels: [
      {
        name: 'Hyperion',
        subtitle: 'Championship Tier: rapid precision',
        angles: [-65, 115, -165, 95, -145, 170, -110, 80, -135, 105, -60, 0],
        types: ['rotating', 'reverse', 'narrow', 'oscillating', 'double', 'double', 'rotating', 'reverse', 'narrow', 'oscillating', 'narrow', 'narrow'],
        baseGapSec: 1.34,
      },
      {
        name: 'Singularity',
        subtitle: 'Fast flips across tight cyan rings',
        angles: [50, -130, 145, -160, 100, -90, 165, -125, 85, -145, 70, 0],
        types: ['narrow', 'rotating', 'reverse', 'double', 'double', 'oscillating', 'narrow', 'rotating', 'reverse', 'narrow', 'oscillating', 'narrow'],
        baseGapSec: 1.33,
      },
      {
        name: 'Eclipse Chute',
        subtitle: 'No wasted motion allowed',
        angles: [-75, 135, -155, 110, -140, 175, -100, 95, -160, 115, -65, 0],
        types: ['oscillating', 'reverse', 'narrow', 'rotating', 'double', 'double', 'reverse', 'narrow', 'oscillating', 'rotating', 'narrow', 'narrow'],
        baseGapSec: 1.32,
      },
      {
        name: 'Nova Surge',
        subtitle: 'Thirteen gates of pure momentum',
        angles: [45, -125, 160, -140, 105, -170, 90, -115, 155, -135, 80, -55, 0],
        types: ['rotating', 'narrow', 'reverse', 'oscillating', 'double', 'double', 'rotating', 'narrow', 'reverse', 'oscillating', 'double', 'double', 'narrow'],
        baseGapSec: 1.32,
      },
      {
        name: 'Core Ascendant',
        subtitle: 'Final Championship Vault',
        angles: [0, 120, -135, 175, -110, 130, -170, 95, -145, 165, -90, 75, -45, 0],
        types: ['narrow', 'reverse', 'rotating', 'oscillating', 'double', 'double', 'reverse', 'narrow', 'rotating', 'oscillating', 'double', 'double', 'narrow', 'narrow'],
        baseGapSec: 1.3,
      },
    ],
  },
];

function computeGapSeconds(
  prevAngle: number,
  nextAngle: number,
  type: GateType,
  prevType: GateType | undefined,
  baseGapSec: number,
): number {
  const angleDelta = Math.abs(wrapAngleDelta(prevAngle, nextAngle));
  // Paired second gate in a double sequence gets shorter spacing when angle diff is modest
  if (type === 'double' && prevType === 'double' && angleDelta <= 75) {
    return Math.max(0.88, baseGapSec * 0.68);
  }
  const spinAllowance = (angleDelta / 180) * 0.62;
  const dynamicExtra = type === 'rotating' || type === 'oscillating' ? 0.12 : 0;
  return Math.max(1.05, baseGapSec + spinAllowance + dynamicExtra);
}

function buildCampaignLevels(): GyroLevel[] {
  const out: GyroLevel[] = [];
  let levelId = 1;

  for (const tierGroup of TIER_BLUEPRINTS) {
    for (const bp of tierGroup.levels) {
      // Smoothly ease new players at slower speed on Levels 1-4 before ramping cleanly to 345 u/s
      const speedCurve =
        levelId === 1
          ? 122
          : levelId === 2
            ? 134
            : levelId === 3
              ? 146
              : levelId === 4
                ? 158
                : Math.round(152 + (levelId - 1) * 3.9);
      const tunnelSpeed = speedCurve;
      const baseGap = bp.baseGapSec ?? 1.6;

      let cursorZ = Math.round(tunnelSpeed * (levelId <= 2 ? 2.5 : 1.9));
      let prevAngle = 0;
      let prevType: GateType | undefined;

      const gates: GateSpec[] = bp.angles.map((angle, idx) => {
        const gType: GateType = bp.types?.[idx] ?? 'static';
        if (idx > 0) {
          const gapSec = computeGapSeconds(prevAngle, angle, gType, prevType, baseGap);
          cursorZ += Math.round(tunnelSpeed * gapSec);
        }

        const extra: Partial<GateSpec> = {};
        if (gType === 'oscillating') {
          extra.oscAmp = 14 + tierGroup.tier * 2.5;
          extra.oscFreq = 1.2 + tierGroup.tier * 0.16;
          extra.oscPhase = (idx * 1.1 + levelId * 0.4) % (Math.PI * 2);
        } else if (gType === 'rotating') {
          const dir = idx % 2 === 0 ? 1 : -1;
          extra.rotSpeed = dir * (22 + tierGroup.tier * 4.5);
        }
        if (bp.hints?.[idx]) {
          extra.hint = bp.hints[idx];
        } else if (gType === 'reverse' && tierGroup.tier <= 4) {
          extra.hint = 'REVERSE SPIN';
        }

        const spec = buildGate(idx + 1, cursorZ, angle, gType, extra);
        prevAngle = angle;
        prevType = gType;
        return spec;
      });

      const finishDistance = cursorZ + Math.round(tunnelSpeed * 0.6);
      const parTime = Number((finishDistance / tunnelSpeed).toFixed(1));

      out.push({
        id: levelId,
        tier: tierGroup.tier,
        name: bp.name,
        subtitle: bp.subtitle,
        tunnelSpeed,
        hullPoints: 3,
        parTime,
        gates,
      });

      levelId += 1;
    }
  }

  return out;
}

export const CAMPAIGN_LEVELS: GyroLevel[] = buildCampaignLevels();

export function getCampaignLevel(levelId: number): GyroLevel {
  const clamped = Math.max(1, Math.min(CAMPAIGN_LEVELS.length, levelId));
  return CAMPAIGN_LEVELS[clamped - 1];
}

/**
 * Deterministic Daily Challenge course keyed by YYYY-MM-DD local date.
 */
export function generateDailyLevel(dateStr: string): GyroLevel {
  const rand = makeSeededPrng(`gyroglide-daily-${dateStr}`);
  const tunnelSpeed = 245 + Math.floor(rand() * 35);
  const gateCount = 10;
  const typesPool: GateType[] = ['static', 'static', 'oscillating', 'narrow', 'rotating', 'reverse'];

  const gates: GateSpec[] = [];
  let cursorZ = Math.round(tunnelSpeed * 1.9);
  let prevAngle = 0;
  let prevType: GateType | undefined;

  for (let i = 0; i < gateCount; i++) {
    const type: GateType =
      i === 0 ? 'static' : typesPool[Math.floor(rand() * typesPool.length)];
    // Fair deterministic angular target inside [-160, 160]
    const rawStep = (rand() > 0.5 ? 1 : -1) * (40 + Math.floor(rand() * 95));
    const angle = normalizeAngleDeg(prevAngle + rawStep);

    if (i > 0) {
      const gapSec = computeGapSeconds(prevAngle, angle, type, prevType, 1.56);
      cursorZ += Math.round(tunnelSpeed * gapSec);
    }

    const extra: Partial<GateSpec> = {};
    if (type === 'oscillating') {
      extra.oscAmp = 18 + Math.floor(rand() * 10);
      extra.oscFreq = 1.45 + rand() * 0.65;
      extra.oscPhase = rand() * Math.PI * 2;
    } else if (type === 'rotating') {
      extra.rotSpeed = (rand() > 0.5 ? 1 : -1) * (28 + Math.floor(rand() * 14));
    }

    gates.push(buildGate(i + 1, cursorZ, angle, type, extra));
    prevAngle = angle;
    prevType = type;
  }

  return {
    id: 0,
    tier: 3,
    name: `Daily Run (${dateStr})`,
    subtitle: 'Same seed worldwide — chain perfect passes',
    tunnelSpeed,
    hullPoints: 3,
    parTime: Number(((cursorZ + tunnelSpeed * 0.6) / tunnelSpeed).toFixed(1)),
    gates,
  };
}

/**
 * Generate a wave of progressive Endless Run gates starting after `startZ`.
 */
export function generateEndlessWave(
  waveIndex: number,
  startZ: number,
  startId: number,
  startPrevAngle: number,
  tunnelSpeed: number,
): { gates: GateSpec[]; nextZ: number; lastAngle: number; nextSpeed: number } {
  const rand = makeSeededPrng(`gyroglide-endless-w${waveIndex}`);
  const count = 6;
  const gates: GateSpec[] = [];
  let cursorZ = startZ;
  let prevAngle = startPrevAngle;
  let prevType: GateType | undefined;

  const baseGap = Math.max(1.26, 1.62 - waveIndex * 0.03);
  const pool: GateType[] =
    waveIndex < 2
      ? ['static', 'static', 'oscillating']
      : waveIndex < 5
        ? ['static', 'oscillating', 'narrow', 'rotating']
        : ['static', 'oscillating', 'narrow', 'rotating', 'reverse'];

  for (let i = 0; i < count; i++) {
    const type = pool[Math.floor(rand() * pool.length)];
    const step = (rand() > 0.5 ? 1 : -1) * (45 + Math.floor(rand() * 105));
    const angle = normalizeAngleDeg(prevAngle + step);

    const gapSec = computeGapSeconds(prevAngle, angle, type, prevType, baseGap);
    cursorZ += Math.round(tunnelSpeed * gapSec);

    const extra: Partial<GateSpec> = {};
    if (type === 'oscillating') {
      extra.oscAmp = 18 + Math.min(14, waveIndex * 1.5);
      extra.oscFreq = 1.5 + Math.min(0.9, waveIndex * 0.06);
      extra.oscPhase = rand() * Math.PI * 2;
    } else if (type === 'rotating') {
      extra.rotSpeed = (rand() > 0.5 ? 1 : -1) * (28 + Math.min(22, waveIndex * 2.5));
    }

    gates.push(buildGate(startId + i, cursorZ, angle, type, extra));
    prevAngle = angle;
    prevType = type;
  }

  return {
    gates,
    nextZ: cursorZ,
    lastAngle: prevAngle,
    nextSpeed: Math.min(370, tunnelSpeed + 12),
  };
}

export function buildPracticeVersion(base: GyroLevel): GyroLevel {
  return {
    ...base,
    name: `${base.name} (Practice)`,
    subtitle: 'Slowed tunnel & invincible hull for mastering spin',
    tunnelSpeed: Math.round(base.tunnelSpeed * 0.72),
    hullPoints: 99,
  };
}
