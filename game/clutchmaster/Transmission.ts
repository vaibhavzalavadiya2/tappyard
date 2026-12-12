import { clamp, RAD_S_TO_RPM } from './config';
import type { AssistLevel, Gear, TransmissionState, VehicleSpec } from './types';

export function createInitialTransmissionState(initialGear: Gear = 'N'): TransmissionState {
  return {
    gear: initialGear,
    targetGear: initialGear,
    shifting: false,
    shiftTimer: 0,
    recommendedGear: initialGear === 'R' ? 'R' : 1,
    crunchTimer: 0,
    overRevTimer: 0,
    shiftCount: 0,
  };
}

export function getOverallRatio(spec: VehicleSpec, gear: Gear): number {
  const gRatio = spec.gearRatios[gear] || 0;
  return gRatio === 0 ? 0 : gRatio * spec.finalDrive;
}

export function getRecommendedGear(speedKmh: number, currentGear: Gear): Gear {
  if (currentGear === 'R' || speedKmh < -1) return 'R';
  const absSpeed = Math.abs(speedKmh);
  if (absSpeed < 16) return 1;
  if (absSpeed < 34) return 2;
  if (absSpeed < 56) return 3;
  if (absSpeed < 82) return 4;
  return 5;
}

export interface ShiftRequestResult {
  outcome: 'none' | 'initiated' | 'crunch' | 'reverse-locked';
  reason?: string;
}

/**
 * Validates H-pattern gear changes:
 * - Moving directly into 'R' above 5 km/h is mechanically gated.
 * - Shifting into forward/reverse gears requires pressing clutch (pedal >= 0.55)
 *   in manual mode, or crisp rev-matching within +-350 RPM (plus Neutral drop anytime).
 */
export function requestGearShift(
  tx: TransmissionState,
  spec: VehicleSpec,
  nextGear: Gear,
  clutchPedal: number,
  engineRpm: number,
  wheelOmega: number,
  speedKmh: number,
  assistLevel: AssistLevel
): ShiftRequestResult {
  if (nextGear === tx.targetGear && !tx.shifting) {
    return { outcome: 'none' };
  }

  // Prevent slamming Reverse while rolling forward > 5 km/h
  if (nextGear === 'R' && speedKmh > 5) {
    tx.crunchTimer = 0.55;
    return { outcome: 'reverse-locked', reason: 'Stop before engaging Reverse!' };
  }

  // Shifting to Neutral can always glide cleanly when off high load
  const clutchDisengagedEnough = clutchPedal >= (assistLevel === 'assisted' ? 0.48 : 0.58);
  const ratio = getOverallRatio(spec, nextGear);
  const expectedRpm = Math.abs(wheelOmega * ratio) * RAD_S_TO_RPM;
  const revMatched = nextGear !== 'N' && Math.abs(speedKmh) > 8 && Math.abs(engineRpm - expectedRpm) <= 360;

  if (nextGear !== 'N' && !clutchDisengagedEnough && !revMatched) {
    tx.crunchTimer = 0.5;
    return {
      outcome: 'crunch',
      reason: 'Press Clutch before shifting gears!',
    };
  }

  tx.targetGear = nextGear;
  tx.shifting = true;
  // Crisp sporty synchromesh actuation (~0.07s Neutral, ~0.12s forward/reverse gate)
  tx.shiftTimer = nextGear === 'N' ? 0.07 : 0.12;
  return { outcome: 'initiated' };
}

export function stepTransmission(
  tx: TransmissionState,
  spec: VehicleSpec,
  speedKmh: number,
  engineRpm: number,
  dt: number
): { completedGear: Gear | null; triggeredOverRev: boolean } {
  let completedGear: Gear | null = null;
  let triggeredOverRev = false;

  if (tx.crunchTimer > 0) tx.crunchTimer = Math.max(0, tx.crunchTimer - dt);
  if (tx.overRevTimer > 0) tx.overRevTimer = Math.max(0, tx.overRevTimer - dt);

  if (tx.shifting) {
    tx.shiftTimer -= dt;
    if (tx.shiftTimer <= 0) {
      tx.shifting = false;
      tx.shiftTimer = 0;
      const prev = tx.gear;
      tx.gear = tx.targetGear;
      if (tx.gear !== prev && tx.gear !== 'N') {
        tx.shiftCount += 1;
        completedGear = tx.gear;
      }
    }
  }

  tx.recommendedGear = getRecommendedGear(speedKmh, tx.gear);

  if (tx.gear !== 'N' && engineRpm > spec.redlineRpm + 260) {
    if (tx.overRevTimer <= 0) triggeredOverRev = true;
    tx.overRevTimer = 0.45;
  }

  return { completedGear, triggeredOverRev };
}

export function getActiveGearRatio(spec: VehicleSpec, tx: TransmissionState): number {
  if (tx.shifting) return 0; // synchro disengagement during shift transition
  return clamp(getOverallRatio(spec, tx.gear), -20, 20);
}
