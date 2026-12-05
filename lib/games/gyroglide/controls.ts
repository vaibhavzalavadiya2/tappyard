import { GYRO_PHYSICS } from './config';
import type { RotorDragTracker } from './types';

/**
 * Wrap any angle into [-180, 180) without losing continuous quadrant continuity.
 */
export function normalizeAngleDeg(angle: number): number {
  let a = ((angle + 180) % 360 + 360) % 360 - 180;
  if (a === -180) a = 180;
  return a;
}

/**
 * Shortest signed angular delta from `prevDeg` to `nextDeg` in (-180, 180].
 * Prevents spikes across the -180/+180 wrap seam when dragging continuously around a circle.
 */
export function wrapAngleDelta(prevDeg: number, nextDeg: number): number {
  let delta = nextDeg - prevDeg;
  while (delta > 180) delta -= 360;
  while (delta < -180) delta += 360;
  return delta;
}

/**
 * Compute polar angle in degrees [0, 360) from wheel center to pointer position.
 */
export function pointerAngleDeg(
  centerX: number,
  centerY: number,
  clientX: number,
  clientY: number,
): number {
  const rad = Math.atan2(clientY - centerY, clientX - centerX);
  return (rad * 180) / Math.PI;
}

export function createRotorDragTracker(): RotorDragTracker {
  return {
    active: false,
    pointerId: null,
    lastPointerAngleDeg: null,
    angularVelocityDegPerSec: 0,
    smoothedCommand: 0,
  };
}

export function beginRotorDrag(
  tracker: RotorDragTracker,
  pointerId: number,
  centerX: number,
  centerY: number,
  clientX: number,
  clientY: number,
  deadzoneRadiusPx = 6,
): boolean {
  const dx = clientX - centerX;
  const dy = clientY - centerY;
  const dist = Math.hypot(dx, dy);
  tracker.active = true;
  tracker.pointerId = pointerId;
  tracker.lastPointerAngleDeg =
    dist >= deadzoneRadiusPx ? pointerAngleDeg(centerX, centerY, clientX, clientY) : null;
  return true;
}

/**
 * Update continuous circular drag and compute instantaneous normalized rotor torque command [-1, 1].
 * Positive delta = clockwise pointer motion -> positive rotor torque -> counter-clockwise ship rotation.
 */
export function moveRotorDrag(
  tracker: RotorDragTracker,
  centerX: number,
  centerY: number,
  clientX: number,
  clientY: number,
  dt: number,
  sensitivity = 1.0,
  deadzoneRadiusPx = 8,
): number {
  if (!tracker.active) return 0;
  const dx = clientX - centerX;
  const dy = clientY - centerY;
  const dist = Math.hypot(dx, dy);
  if (dist < deadzoneRadiusPx) {
    return tracker.smoothedCommand;
  }

  const nextAngle = pointerAngleDeg(centerX, centerY, clientX, clientY);
  if (tracker.lastPointerAngleDeg === null) {
    tracker.lastPointerAngleDeg = nextAngle;
    return 0;
  }

  const deltaDeg = wrapAngleDelta(tracker.lastPointerAngleDeg, nextAngle);
  tracker.lastPointerAngleDeg = nextAngle;

  const safeDt = Math.max(1 / 240, Math.min(0.08, dt));
  const rawOmega = Math.max(
    -GYRO_PHYSICS.maxInputOmegaDegPerSec,
    Math.min(GYRO_PHYSICS.maxInputOmegaDegPerSec, deltaDeg / safeDt),
  );
  tracker.angularVelocityDegPerSec = rawOmega;

  const normalized = (rawOmega * sensitivity) / GYRO_PHYSICS.dragOmegaForFullTorque;
  return Math.max(-1, Math.min(1, normalized));
}

export function endRotorDrag(tracker: RotorDragTracker): void {
  tracker.active = false;
  tracker.pointerId = null;
  tracker.lastPointerAngleDeg = null;
  tracker.angularVelocityDegPerSec = 0;
}

/**
 * Decay drag velocity cleanly between pointermove frames so holding a finger stationary
 * does not apply phantom infinite torque while fast circular spins keep smooth drive.
 */
export function decayDragCommand(
  tracker: RotorDragTracker,
  instantCommand: number,
  dt: number,
): number {
  const alpha = Math.min(1, dt * GYRO_PHYSICS.dragSmoothHz);
  tracker.smoothedCommand += (instantCommand - tracker.smoothedCommand) * alpha;
  if (!tracker.active && Math.abs(tracker.smoothedCommand) < 0.01) {
    tracker.smoothedCommand = 0;
  }
  return Math.max(-1, Math.min(1, tracker.smoothedCommand));
}

/**
 * Combine circular drag torque, discrete button / keyboard steering, into unified command [-1, 1].
 */
export function combineControlInputs(
  dragCommand: number,
  discreteDir: -1 | 0 | 1,
  sensitivity: number,
): number {
  const scaledDiscrete = discreteDir * Math.max(0.65, Math.min(1.25, sensitivity));
  const combined =
    Math.abs(dragCommand) > 0.04
      ? dragCommand
      : scaledDiscrete;
  return Math.max(-1, Math.min(1, combined));
}
