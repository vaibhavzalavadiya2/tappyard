import { GYRO_PHYSICS } from './config';
import { normalizeAngleDeg } from './controls';
import type { ActiveGate, GateGrade, GyroPhysicsState } from './types';

/**
 * Create initial deterministic spacecraft + reaction wheel state.
 */
export function createInitialPhysicsState(initialShipAngle = 0): GyroPhysicsState {
  const norm = normalizeAngleDeg(initialShipAngle);
  return {
    shipAngle: initialShipAngle,
    shipAngleNormalized: norm,
    shipOmega: 0,
    rotorAngle: 0,
    rotorOmega: 0,
    rotorRpmPct: 0,
    rotorSignedPct: 0,
    isSaturated: false,
    lastTorqueSign: 0,
    commandTorque: 0,
    effectiveTorque: 0,
    isReversing: false,
    distance: 0,
    elapsed: 0,
    invulnTimer: 0,
    shakeTimer: 0,
    shakeIntensity: 0,
    pulseTimer: 0,
  };
}

/**
 * Shortest unsigned angular separation between ship orientation and gate target orientation [0, 180].
 */
export function angularErrorDeg(shipAngleDeg: number, gateAngleDeg: number): number {
  return Math.abs(normalizeAngleDeg(shipAngleDeg - gateAngleDeg));
}

/**
 * Signed shortest rotation needed to align `fromAngleDeg` -> `toAngleDeg` in (-180, 180].
 */
export function signedAngleDiffDeg(fromAngleDeg: number, toAngleDeg: number): number {
  return normalizeAngleDeg(toAngleDeg - fromAngleDeg);
}

/**
 * Core reaction-wheel physics step executed at fixed sub-steps (default 120 Hz).
 *
 * Physical conservation principle:
 *   Applying motor torque `τ` to the internal rotor gives `α_rotor = +τ / I_rotor`.
 *   By Newton's Third Law, the spacecraft body experiences exact opposite torque `-τ`,
 *   yielding `α_body = -τ / I_body`.
 *
 * When rotor angular velocity hits its ceiling (saturation), motor torque in the same
 * direction diminishes to zero, requiring the player to brake / reverse spin or plan ahead.
 */
export function stepReactionWheelFixed(
  state: GyroPhysicsState,
  rawCommand: number,
  tunnelSpeed: number,
  dt: number,
  stabilizationAssist: boolean,
): void {
  const cmd = Math.max(-1, Math.min(1, rawCommand));
  state.commandTorque = cmd;

  const nominalTorque = cmd * GYRO_PHYSICS.motorTorque;

  // Check whether motor is pushing the rotor further into its current spin direction
  const sameDirection =
    cmd !== 0 &&
    state.rotorOmega !== 0 &&
    Math.sign(cmd) === Math.sign(state.rotorOmega);

  const rpmRatio = Math.abs(state.rotorOmega) / GYRO_PHYSICS.maxRotorOmega;
  const saturationOnset = GYRO_PHYSICS.saturationOnsetPct / 100;

  let saturationFactor = 1;
  if (sameDirection && rpmRatio > saturationOnset) {
    const span = Math.max(0.01, 1 - saturationOnset);
    saturationFactor = Math.max(0, 1 - (rpmRatio - saturationOnset) / span);
  }

  // Reversing against high rotor momentum feels extra decisive because motor fights rotor spin
  const isReversing =
    Math.abs(cmd) > 0.08 &&
    Math.abs(state.rotorOmega) > 90 &&
    Math.sign(cmd) !== Math.sign(state.rotorOmega);
  state.isReversing = isReversing;

  const reversalBoost = isReversing ? 1.45 : 1.0;
  const effectiveTorque = nominalTorque * saturationFactor * reversalBoost;
  state.effectiveTorque = effectiveTorque;

  if (Math.abs(cmd) > 0.05) {
    state.lastTorqueSign = Math.sign(cmd) as -1 | 1;
  }

  // Reaction torque applied to internal rotor (+τ) and ship body (-τ)
  const rotorAlpha =
    effectiveTorque / GYRO_PHYSICS.rotorInertia -
    GYRO_PHYSICS.rotorDamping * state.rotorOmega;

  const extraAssistDamp =
    stabilizationAssist && Math.abs(cmd) < 0.04 ? GYRO_PHYSICS.assistBodyDamping : 0;

  const bodyAlpha =
    -effectiveTorque / GYRO_PHYSICS.bodyInertia -
    (GYRO_PHYSICS.bodyDamping + extraAssistDamp) * state.shipOmega;

  // Semi-implicit Euler integration
  state.rotorOmega += rotorAlpha * dt;
  state.rotorOmega = Math.max(
    -GYRO_PHYSICS.maxRotorOmega,
    Math.min(GYRO_PHYSICS.maxRotorOmega, state.rotorOmega),
  );
  state.rotorAngle += state.rotorOmega * dt;

  state.shipOmega += bodyAlpha * dt;
  state.shipOmega = Math.max(
    -GYRO_PHYSICS.maxBodyOmega,
    Math.min(GYRO_PHYSICS.maxBodyOmega, state.shipOmega),
  );
  state.shipAngle += state.shipOmega * dt;
  state.shipAngleNormalized = normalizeAngleDeg(state.shipAngle);

  const signedPct = Math.max(
    -1,
    Math.min(1, state.rotorOmega / GYRO_PHYSICS.maxRotorOmega),
  );
  state.rotorSignedPct = signedPct;
  state.rotorRpmPct = Math.round(Math.abs(signedPct) * 100);
  state.isSaturated = state.rotorRpmPct >= GYRO_PHYSICS.saturationWarningPct;

  state.distance += tunnelSpeed * dt;
  state.elapsed += dt;

  if (state.invulnTimer > 0) {
    state.invulnTimer = Math.max(0, state.invulnTimer - dt);
  }
  if (state.shakeTimer > 0) {
    state.shakeTimer = Math.max(0, state.shakeTimer - dt);
  }
  if (state.pulseTimer > 0) {
    state.pulseTimer = Math.max(0, state.pulseTimer - dt);
  }
}

/**
 * Advance reaction-wheel physics across a variable render frame using 120 Hz sub-stepping.
 */
export function advancePhysicsFrame(
  state: GyroPhysicsState,
  rawCommand: number,
  tunnelSpeed: number,
  frameDt: number,
  stabilizationAssist: boolean,
): void {
  const clampedDt = Math.max(0, Math.min(GYRO_PHYSICS.maxFrameDt, frameDt));
  let remaining = clampedDt;
  const h = GYRO_PHYSICS.fixedDt;

  while (remaining > 1e-6) {
    const step = remaining > h ? h : remaining;
    stepReactionWheelFixed(state, rawCommand, tunnelSpeed, step, stabilizationAssist);
    remaining -= step;
  }
}

/**
 * Compute dynamic angle of a gate at elapsed time `t`.
 */
export function computeGateAngleAtTime(gate: ActiveGate, elapsed: number): number {
  if (gate.type === 'oscillating') {
    const amp = gate.oscAmp ?? 24;
    const freq = gate.oscFreq ?? 1.8;
    const phase = gate.oscPhase ?? 0;
    return normalizeAngleDeg(gate.targetAngle + Math.sin(elapsed * freq + phase) * amp);
  }
  if (gate.type === 'rotating') {
    const rotSpeed = gate.rotSpeed ?? 36;
    return normalizeAngleDeg(gate.targetAngle + elapsed * rotSpeed);
  }
  return normalizeAngleDeg(gate.targetAngle);
}

/**
 * Classify how cleanly the ship cleared a gate at crossing time.
 */
export function evaluateGateCrossing(shipAngleDeg: number, gate: ActiveGate): GateGrade {
  const err = angularErrorDeg(shipAngleDeg, gate.currentAngle);
  if (err <= gate.perfectTol) return 'perfect';
  if (err <= gate.cleanTol) return 'clean';
  if (err <= gate.nearMissTol) return 'near';
  return 'hit';
}

/**
 * Automated physics controller used to validate level solvability with real reaction-wheel inertia.
 * Attempts to fly the entire course under full 120 Hz dynamics and checks if every gate passes cleanly.
 */
export function simulateLevelSolvability(
  level: {
    tunnelSpeed: number;
    gates: Array<{
      id: number;
      z: number;
      targetAngle: number;
      type: ActiveGate['type'];
      perfectTol: number;
      cleanTol: number;
      nearMissTol: number;
      oscAmp?: number;
      oscFreq?: number;
      oscPhase?: number;
      rotSpeed?: number;
    }>;
  },
  options: { stabilizationAssist?: boolean; maxShipErrorAllowed?: number } = {},
): {
  solvable: boolean;
  worstErrorDeg: number;
  grades: GateGrade[];
  elapsed: number;
} {
  const assist = options.stabilizationAssist ?? false;
  const state = createInitialPhysicsState(0);
  const gates: ActiveGate[] = level.gates.map((g) => ({
    ...g,
    currentAngle: normalizeAngleDeg(g.targetAngle),
    resolved: false,
  }));

  const grades: GateGrade[] = [];
  let worstErrorDeg = 0;
  const dt = GYRO_PHYSICS.fixedDt;
  const maxSteps = Math.ceil((gates[gates.length - 1].z / level.tunnelSpeed + 4) / dt);

  for (let i = 0; i < maxSteps; i++) {
    // Look ahead to next unresolved gate
    const nextGate = gates.find((g) => !g.resolved);
    if (!nextGate) break;

    for (const g of gates) {
      if (!g.resolved) {
        g.currentAngle = computeGateAngleAtTime(g, state.elapsed);
      }
    }

    // PD reaction-wheel controller aiming ship toward next gate's predicted angle at arrival
    const distToGate = Math.max(0, nextGate.z - state.distance);
    const tti = distToGate / Math.max(60, level.tunnelSpeed);
    const predictedGate: ActiveGate = { ...nextGate };
    const predictedTarget = computeGateAngleAtTime(predictedGate, state.elapsed + Math.min(0.45, tti));

    const err = signedAngleDiffDeg(state.shipAngleNormalized, predictedTarget);
    // Remember: positive motor torque accelerates ship NEGATIVELY (CCW), negative torque accelerates POSITIVELY (CW)!
    const desiredTorque = Math.max(-1, Math.min(1, -(err * 0.055 - state.shipOmega * 0.011)));

    stepReactionWheelFixed(state, desiredTorque, level.tunnelSpeed, dt, assist);

    for (const g of gates) {
      if (!g.resolved && state.distance >= g.z) {
        g.currentAngle = computeGateAngleAtTime(g, state.elapsed);
        const absErr = angularErrorDeg(state.shipAngleNormalized, g.currentAngle);
        worstErrorDeg = Math.max(worstErrorDeg, absErr);
        const grade = evaluateGateCrossing(state.shipAngleNormalized, g);
        g.resolved = true;
        g.grade = grade;
        grades.push(grade);
      }
    }
  }

  const maxAllowed = options.maxShipErrorAllowed ?? 18;
  const allCleared =
    grades.length === gates.length &&
    grades.every((g) => g !== 'hit') &&
    worstErrorDeg <= maxAllowed;

  return {
    solvable: allCleared,
    worstErrorDeg,
    grades,
    elapsed: state.elapsed,
  };
}
