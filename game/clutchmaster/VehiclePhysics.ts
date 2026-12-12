import {
  AIR_DENSITY_KG_M3,
  clamp,
  GRAVITY_MS2,
  RAD_S_TO_RPM,
} from './config';
import type { RoadProfile } from './RoadPhysics';
import type {
  EngineState,
  VehicleSpec,
  VehicleState,
} from './types';

export function createInitialVehicleState(
  startDistanceM: number,
  parkingBrake: boolean,
  road: RoadProfile
): VehicleState {
  const sample = road.sampleAt(startDistanceM);
  return {
    distanceM: startDistanceM,
    speedMs: 0,
    speedKmh: 0,
    accelMs2: 0,
    lateralOffsetM: 0,
    headingRad: 0,
    steerAngleRad: 0,
    wheelRotationRad: 0,
    pitchRad: 0,
    rollRad: 0,
    slopeRad: sample.slopeRad,
    slopeGradePct: sample.gradePct,
    brakeLightsOn: parkingBrake,
    reverseLightsOn: false,
    parkingBrake,
    maxRollbackM: 0,
  };
}

export interface CoupledStepResult {
  transmittedClutchTorqueNm: number;
  slipRpm: number;
  wheelOmega: number;
  netEngineTorqueNm: number;
}

/**
 * Solves coupled Engine + Clutch + Gearbox + Vehicle longitudinal dynamics for one 120Hz substep
 * using semi-implicit Coulomb torque transfer with reduced inertia locking (zero chatter at lockup).
 */
export function stepCoupledPowertrainAndVehicle(
  engine: EngineState,
  vehicle: VehicleState,
  spec: VehicleSpec,
  road: RoadProfile,
  opts: {
    combustionNm: number;
    pumpingFrictionNm: number;
    clutchEngagement: number;
    clutchHeat: number;
    gearRatioTotal: number; // gearRatio * finalDrive (0 in Neutral/shifting)
    brakeInput: number;
    parkingBrake: boolean;
    steerInput: number;
    laneAssist: boolean;
    peakForwardMRef: { value: number };
    dt: number;
  }
): CoupledStepResult {
  const { dt } = opts;
  const roadSample = road.sampleAt(vehicle.distanceM);
  vehicle.slopeRad = roadSample.slopeRad;
  vehicle.slopeGradePct = roadSample.gradePct;

  const normalForce = spec.massKg * GRAVITY_MS2 * Math.cos(roadSample.slopeRad);
  const slopeForce = spec.massKg * GRAVITY_MS2 * Math.sin(roadSample.slopeRad);
  const aeroDrag = 0.5 * AIR_DENSITY_KG_M3 * spec.dragCoeffArea * vehicle.speedMs * Math.abs(vehicle.speedMs);
  const rollingMax = spec.rollingCoeff * normalForce;

  const brakeForceCap =
    clamp(opts.brakeInput, 0, 1) * spec.maxBrakeForceN +
    (opts.parkingBrake ? spec.parkingBrakeForceN : 0);

  const freeEngineTorque = opts.combustionNm - opts.pumpingFrictionNm;
  const wheelOmega = vehicle.speedMs / spec.wheelRadiusM;
  const ratio = opts.gearRatioTotal;

  let transmittedClutchTorqueNm = 0;
  let slipRpm = 0;
  let drivingWheelForce = 0;
  let netEngineTorqueNm = freeEngineTorque;

  if (Math.abs(ratio) > 0.01 && opts.clutchEngagement > 0.0005) {
    const heatFade = opts.clutchHeat > 0.78 ? clamp(1 - (opts.clutchHeat - 0.78) * 1.15, 0.7, 1) : 1;
    const clutchCapNm = spec.maxClutchTorqueNm * opts.clutchEngagement * heatFade;

    const omegaShaft = wheelOmega * ratio;
    const dOmega = engine.omega - omegaShaft;
    slipRpm = Math.abs(dOmega) * RAD_S_TO_RPM;

    // Effective reflected vehicle inertia; if stationary brakes keep wheels pinned, shaft resists with stiff chassis hold
    const staticHoldExpected =
      Math.abs(vehicle.speedMs) < 0.05 &&
      brakeForceCap + rollingMax >
        Math.abs((clutchCapNm * ratio * spec.drivetrainEfficiency) / spec.wheelRadiusM - slopeForce) + 40;

    const reflectedVehicleInertia = staticHoldExpected
      ? 1e5
      : (spec.massKg * spec.wheelRadiusM * spec.wheelRadiusM) / (ratio * ratio * spec.drivetrainEfficiency);
    const reducedInertia = (spec.engineInertiaKgM2 * reflectedVehicleInertia) / (spec.engineInertiaKgM2 + reflectedVehicleInertia);

    // Free next-step delta across clutch plates if unconstrained
    const externalResistiveForce = slopeForce + aeroDrag + Math.sign(vehicle.speedMs) * rollingMax;
    const freeShaftAccel = staticHoldExpected
      ? 0
      : (-externalResistiveForce / spec.massKg) * (ratio / spec.wheelRadiusM);
    const freeEngineOmega = engine.omega + (freeEngineTorque / spec.engineInertiaKgM2) * dt;
    const freeShaftOmega = staticHoldExpected ? 0 : omegaShaft + freeShaftAccel * dt;

    // Exact torque needed to synchronize flywheel & gearbox shaft over dt
    const syncTorque = ((freeEngineOmega - freeShaftOmega) * reducedInertia) / dt;
    transmittedClutchTorqueNm = clamp(syncTorque, -clutchCapNm, clutchCapNm);

    netEngineTorqueNm = freeEngineTorque - transmittedClutchTorqueNm;
    drivingWheelForce = (transmittedClutchTorqueNm * ratio * spec.drivetrainEfficiency) / spec.wheelRadiusM;
  } else {
    slipRpm = Math.abs(engine.omega) * RAD_S_TO_RPM;
  }

  // Longitudinal vehicle integration with static brake & rolling friction capture
  const tractionLimit = spec.massKg * GRAVITY_MS2 * 0.92;
  const clampedDrivingForce = clamp(drivingWheelForce, -tractionLimit, tractionLimit);

  // Rolling + brake always oppose current velocity (or resist imminent gravity/drive creep at v ~ 0)
  const nonBrakeNetForce = clampedDrivingForce - slopeForce - aeroDrag;
  const totalHoldCapacity = brakeForceCap + rollingMax;

  let nextSpeedMs = vehicle.speedMs;
  if (Math.abs(vehicle.speedMs) < 0.06 && Math.abs(nonBrakeNetForce) <= totalHoldCapacity) {
    // Static Coulomb hold: car stays rock steady at 0.0 km/h on hills without numeric bounce
    nextSpeedMs = 0;
  } else {
    const dir = Math.abs(vehicle.speedMs) > 0.02 ? Math.sign(vehicle.speedMs) : Math.sign(nonBrakeNetForce);
    const brakingAndRolling = -dir * totalHoldCapacity;
    const netForce = nonBrakeNetForce + brakingAndRolling;
    const accel = netForce / spec.massKg;
    nextSpeedMs = vehicle.speedMs + accel * dt;

    // Zero-crossing static stop latch when brake/rolling oppose reversal
    if (
      vehicle.speedMs !== 0 &&
      Math.sign(nextSpeedMs) !== Math.sign(vehicle.speedMs) &&
      Math.abs(nonBrakeNetForce) <= totalHoldCapacity
    ) {
      nextSpeedMs = 0;
    }
  }

  // Prevent runaway speed in either direction
  nextSpeedMs = clamp(nextSpeedMs, -18, 62);
  vehicle.accelMs2 = (nextSpeedMs - vehicle.speedMs) / dt;
  vehicle.speedMs = nextSpeedMs;
  vehicle.speedKmh = vehicle.speedMs * 3.6;

  // Longitudinal travel & hill rollback telemetry
  vehicle.distanceM += vehicle.speedMs * dt;
  if (vehicle.distanceM > opts.peakForwardMRef.value) {
    opts.peakForwardMRef.value = vehicle.distanceM;
  }
  const currentRollback = Math.max(0, opts.peakForwardMRef.value - vehicle.distanceM);
  if (currentRollback > vehicle.maxRollbackM) {
    vehicle.maxRollbackM = currentRollback;
  }

  // Lateral steering + road curvature drift response
  const targetSteerAngle = clamp(opts.steerInput, -1, 1) * 0.44;
  vehicle.steerAngleRad += (targetSteerAngle - vehicle.steerAngleRad) * clamp(dt * 14, 0, 1);

  const absV = Math.abs(vehicle.speedMs);
  if (absV > 0.05) {
    const reverseSign = vehicle.speedMs >= 0 ? 1 : -1;
    // Responsive manual lane steering plus subtle cornering feel when Free Steer is active
    const lateralVel = reverseSign * vehicle.steerAngleRad * Math.min(absV, 22) * 0.68;
    const cornerDrift = opts.laneAssist ? 0 : -roadSample.curvature * vehicle.speedMs * absV * 0.18;
    vehicle.lateralOffsetM += (lateralVel + cornerDrift) * dt;

    if (opts.laneAssist && Math.abs(opts.steerInput) < 0.06) {
      vehicle.lateralOffsetM += -vehicle.lateralOffsetM * clamp(dt * 0.72, 0, 1);
    }

    // Smooth guardrail edge buffer (-2.55m .. +2.55m corridor matching scenic two-lane highway)
    if (Math.abs(vehicle.lateralOffsetM) > 2.55) {
      vehicle.lateralOffsetM = Math.sign(vehicle.lateralOffsetM) * 2.55;
      vehicle.speedMs *= 0.99;
    }
  }

  vehicle.headingRad = clamp(
    -vehicle.steerAngleRad * 0.28 * clamp(absV / 6, 0, 1) - vehicle.lateralOffsetM * 0.025,
    -0.42,
    0.42
  );

  // Spin wheels physically proportionally to speed
  vehicle.wheelRotationRad += (vehicle.speedMs / spec.wheelRadiusM) * dt;

  // Weight-transfer body pitch (squat on launch, dive on braking) & cornering body roll
  const targetPitch = clamp(-vehicle.accelMs2 * 0.0115, -0.065, 0.065);
  vehicle.pitchRad += (targetPitch - vehicle.pitchRad) * clamp(dt * 11, 0, 1);
  const lateralAccelApprox = (vehicle.speedMs * Math.min(absV, 22) * (vehicle.steerAngleRad + roadSample.curvature * 14)) * 0.17;
  const targetRoll = clamp(lateralAccelApprox * 0.0075, -0.055, 0.055);
  vehicle.rollRad += (targetRoll - vehicle.rollRad) * clamp(dt * 11, 0, 1);

  vehicle.brakeLightsOn = opts.brakeInput > 0.05 || opts.parkingBrake;
  vehicle.parkingBrake = opts.parkingBrake;

  return {
    transmittedClutchTorqueNm,
    slipRpm,
    wheelOmega: vehicle.speedMs / spec.wheelRadiusM,
    netEngineTorqueNm,
  };
}
