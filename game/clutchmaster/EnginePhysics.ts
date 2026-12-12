import { clamp, lerp, RAD_S_TO_RPM, RPM_TO_RAD_S } from './config';
import type { EngineState, VehicleSpec } from './types';

export function createInitialEngineState(
  spec: VehicleSpec,
  running = true
): EngineState {
  const rpm = running ? spec.idleRpm : 0;
  return {
    running,
    cranking: false,
    crankTimer: 0,
    stalled: false,
    rpm,
    omega: rpm * RPM_TO_RAD_S,
    combustionTorqueNm: 0,
    netTorqueNm: 0,
    loadFactor: 0,
    redlineActive: false,
    fuelUsedL: 0,
    stallCount: 0,
    ignitionLockMessage: '',
  };
}

export function sampleTorqueCurve(spec: VehicleSpec, rpm: number): number {
  const curve = spec.torqueCurve;
  if (rpm <= curve[0].rpm) return curve[0].nm;
  for (let i = 1; i < curve.length; i++) {
    const a = curve[i - 1];
    const b = curve[i];
    if (rpm <= b.rpm) {
      const t = (rpm - a.rpm) / Math.max(1, b.rpm - a.rpm);
      return lerp(a.nm, b.nm, t);
    }
  }
  return curve[curve.length - 1].nm;
}

export function triggerIgnition(
  engine: EngineState,
  isNeutral: boolean,
  clutchPedal: number
): { startedCrank: boolean; stoppedEngine: boolean; blocked: boolean } {
  engine.ignitionLockMessage = '';
  if (engine.running) {
    engine.running = false;
    engine.cranking = false;
    engine.stalled = false;
    return { startedCrank: false, stoppedEngine: true, blocked: false };
  }

  // Must be in Neutral OR have clutch pressed beyond kiss point to start safely
  if (!isNeutral && clutchPedal < 0.72) {
    engine.ignitionLockMessage = 'Hold Clutch (C) or shift to Neutral (N) to start!';
    return { startedCrank: false, stoppedEngine: false, blocked: true };
  }

  engine.cranking = true;
  engine.crankTimer = 0.44;
  engine.stalled = false;
  return { startedCrank: true, stoppedEngine: false, blocked: false };
}

/**
 * Evaluates combustion, idle air control, engine friction/braking, and fuel consumption.
 * Drivetrain load torque (from the clutch) is subtracted externally during coupled integration.
 */
export function computeEngineFreeTorque(
  engine: EngineState,
  spec: VehicleSpec,
  throttleInput: number,
  isGearEngagedWithCarMoving: boolean,
  dt: number
): { combustionNm: number; pumpingFrictionNm: number } {
  const throttle = clamp(throttleInput, 0, 1);

  if (engine.cranking) {
    engine.crankTimer -= dt;
    // Starter pulls engine smoothly up past firing speed (~280-460 RPM)
    const crankTorque = 58 - engine.rpm * 0.04;
    if (engine.crankTimer <= 0) {
      engine.cranking = false;
      engine.running = true;
      engine.stalled = false;
      engine.rpm = Math.max(engine.rpm, spec.idleRpm + 260);
      engine.omega = engine.rpm * RPM_TO_RAD_S;
    }
    return { combustionNm: crankTorque, pumpingFrictionNm: 6 };
  }

  if (!engine.running) {
    // Unpowered compression drag slows stopped engine quickly to 0 RPM
    return { combustionNm: 0, pumpingFrictionNm: 18 + engine.rpm * 0.018 };
  }

  // Soft fuel-cut rev limiter
  if (engine.rpm >= spec.fuelCutRpm) {
    engine.redlineActive = true;
  } else if (engine.rpm < spec.redlineRpm - 140) {
    engine.redlineActive = false;
  }

  // Closed-loop Idle Air Control (IAC): maintains smooth ~820 RPM idle and gentle creep recovery,
  // while sudden high clutch loads still overwhelm idle torque and stall cleanly.
  const rpmError = spec.idleRpm + 145 - engine.rpm;
  const idleBypassThrottle =
    engine.rpm < spec.idleRpm + 200 ? clamp(rpmError / 420, 0, 0.36) : 0;

  const effectiveThrottle = engine.redlineActive ? 0 : Math.max(throttle, idleBypassThrottle);
  const fullLoadTorque = sampleTorqueCurve(spec, engine.rpm);

  // Part-throttle manifold filling curve: low RPM fills cylinders at smaller butterfly angles
  const rpmRatio = clamp(engine.rpm / spec.redlineRpm, 0, 1);
  const throttleExp = lerp(0.52, 0.94, rpmRatio);
  const dfcoActive = isGearEngagedWithCarMoving && throttle < 0.02 && engine.rpm > 1450;
  const combustionNm = dfcoActive ? 0 : fullLoadTorque * Math.pow(effectiveThrottle, throttleExp);

  // Mechanical bearing friction (FMEP) stays low (~8-24 Nm), while closed-throttle vacuum pumping (PMEP)
  // gives strong engine braking & crisp neutral rev decay when off the gas pedal.
  const closedThrottleFactor = clamp(1 - throttle / 0.14, 0, 1);
  const pumpingFrictionNm =
    8 + rpmRatio * 18 + closedThrottleFactor * (6 + rpmRatio * 74);

  // Instantaneous fuel burn (liters/sec scaled nicely for observable Eco challenge)
  if (!dfcoActive) {
    const idleBurnLs = 0.00028; // ~1.0 L/h idle
    const loadBurnLs = 0.0048 * Math.pow(effectiveThrottle, 1.1) * (0.45 + 0.55 * (engine.rpm / spec.redlineRpm));
    engine.fuelUsedL += (idleBurnLs + loadBurnLs) * dt;
  }

  engine.combustionTorqueNm = combustionNm;
  engine.loadFactor = clamp(combustionNm / Math.max(1, spec.peakTorqueNm), 0, 1);

  return { combustionNm, pumpingFrictionNm };
}

export function finalizeEngineStep(
  engine: EngineState,
  spec: VehicleSpec,
  clutchEngagement: number,
  netEngineTorqueNm: number,
  dt: number
): boolean {
  let didStall = false;
  engine.netTorqueNm = netEngineTorqueNm;
  engine.omega = Math.max(0, engine.omega + (netEngineTorqueNm / spec.engineInertiaKgM2) * dt);
  engine.rpm = engine.omega * RAD_S_TO_RPM;

  if (engine.running && !engine.cranking && engine.rpm < spec.stallRpm) {
    // Only stall when flywheel actually falls below stall threshold under load or low crank energy
    engine.running = false;
    engine.stalled = true;
    engine.stallCount += 1;
    didStall = true;
    // Allow brief kinetic decay below stall
    if (clutchEngagement < 0.05) {
      engine.omega = Math.max(0, engine.omega * 0.85);
    }
  }

  return didStall;
}
