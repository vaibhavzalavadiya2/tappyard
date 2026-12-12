import { clamp } from './config';
import type { ClutchState, VehicleSpec } from './types';

export function createInitialClutchState(): ClutchState {
  return {
    pedal: 1.0, // start safely depressed on the floor
    engagement: 0.0,
    inBiteZone: false,
    biteProgress: 0.0,
    slipRpm: 0,
    transmittedTorqueNm: 0,
    heat: 0,
    overheated: false,
    vibration: 0,
  };
}

/**
 * Maps clutch pedal position (`1` = floor / disengaged, `0` = released / locked)
 * to non-linear friction plate engagement factor (`0..1`) with realistic free-play
 * at bottom and distinct progressive friction bite zone.
 */
export function evaluateClutchCurve(pedal: number, spec: VehicleSpec): {
  engagement: number;
  inBiteZone: boolean;
  biteProgress: number;
} {
  const p = clamp(pedal, 0, 1);
  if (p >= spec.biteZoneHigh) {
    return { engagement: 0, inBiteZone: false, biteProgress: 0 };
  }

  // Free travel clearance below biteZoneHigh mapped progressively across friction + clamp ramp
  const norm = clamp((spec.biteZoneHigh - p) / spec.biteZoneHigh, 0, 1);
  // Smooth progressive bite curve: controllable initial kiss in Bite Zone rising firmly to lockup
  const smoothBite = 0.08 * norm + 0.92 * Math.pow(norm, 1.8);

  const inBiteZone = p <= spec.biteZoneHigh && p >= spec.biteZoneLow;
  const biteCenterDist = Math.abs(p - spec.bitePointCenter) / Math.max(0.05, (spec.biteZoneHigh - spec.biteZoneLow) * 0.55);
  const biteProgress = clamp(1 - biteCenterDist, 0, 1);

  return { engagement: clamp(smoothBite, 0, 1), inBiteZone, biteProgress };
}

/**
 * Updates clutch engagement state, thermal accumulation under heavy slip,
 * and bite-point tactile shimmer cues.
 */
export function updateClutchTelemetry(
  clutch: ClutchState,
  spec: VehicleSpec,
  pedal: number,
  slipRpm: number,
  transmittedTorqueNm: number,
  engineRunning: boolean,
  gearEngaged: boolean,
  dt: number
): void {
  clutch.pedal = clamp(pedal, 0, 1);
  const { engagement, inBiteZone, biteProgress } = evaluateClutchCurve(clutch.pedal, spec);
  clutch.engagement = engagement;
  clutch.inBiteZone = engineRunning && inBiteZone;
  clutch.biteProgress = engineRunning ? biteProgress : 0;
  clutch.slipRpm = slipRpm;
  clutch.transmittedTorqueNm = transmittedTorqueNm;

  // Slip power heats clutch plates gradually; typical gentle launch warms plates 8-15% without false alarm
  const dOmega = slipRpm * ((2 * Math.PI) / 60);
  const slipPowerW = Math.abs(transmittedTorqueNm) * dOmega;
  const heatGain = (slipPowerW / 480000) * dt;
  const coolingRate = (clutch.engagement > 0.9 || clutch.engagement < 0.02 ? 0.095 : 0.03) * dt;
  clutch.heat = clamp(clutch.heat + heatGain - coolingRate, 0, 1);
  clutch.overheated = clutch.heat > 0.85;

  // Tactile vibration rises in the bite point under partial slip + torque load
  const slipFactor = clamp(slipRpm / 1600, 0, 1);
  const torqueLoad = clamp(Math.abs(transmittedTorqueNm) / 140, 0, 1);
  const targetVib =
    engineRunning && gearEngaged && engagement > 0.02 && engagement < 0.88
      ? clamp(0.25 * biteProgress + 0.75 * slipFactor * torqueLoad, 0, 1)
      : 0;
  clutch.vibration += (targetVib - clutch.vibration) * clamp(dt * 18, 0, 1);
}
