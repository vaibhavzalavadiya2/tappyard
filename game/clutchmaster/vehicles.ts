import type { DrivingRank, PersistentProgress, VehicleSpec } from './types';

export const VEHICLES: VehicleSpec[] = [
  {
    id: 'corsa-hatch',
    name: 'Corsa 1.6L Hatch',
    subtitle: '1.6L NA Petrol · 5-Speed Manual · FWD',
    engineLabel: '1.6L 16V Petrol (152 Nm)',
    massKg: 1150,
    wheelRadiusM: 0.305,
    wheelBaseM: 2.58,
    dragCoeffArea: 0.66,
    rollingCoeff: 0.013,
    idleRpm: 820,
    stallRpm: 420,
    redlineRpm: 6500,
    fuelCutRpm: 6850,
    peakTorqueNm: 162,
    engineInertiaKgM2: 0.16,
    maxClutchTorqueNm: 260,
    bitePointCenter: 0.50,
    biteZoneHigh: 0.72,
    biteZoneLow: 0.30,
    maxBrakeForceN: 11200,
    parkingBrakeForceN: 8400,
    drivetrainEfficiency: 0.92,
    finalDrive: 4.18,
    gearRatios: {
      1: 3.62,
      2: 2.02,
      3: 1.38,
      4: 0.99,
      5: 0.77,
      R: -3.40,
      N: 0,
    },
    torqueCurve: [
      { rpm: 0, nm: 0 },
      { rpm: 320, nm: 42 },
      { rpm: 650, nm: 84 },
      { rpm: 820, nm: 102 },
      { rpm: 1400, nm: 126 },
      { rpm: 2200, nm: 142 },
      { rpm: 3200, nm: 154 },
      { rpm: 4400, nm: 162 },
      { rpm: 5600, nm: 148 },
      { rpm: 6500, nm: 122 },
      { rpm: 7000, nm: 40 },
    ],
    bodyColorHex: '#c8232c',
    trimColorHex: '#1d2430',
    wheelColorHex: '#cfd7e3',
  },
  {
    id: 'summit-diesel',
    name: 'Summit 2.2D Crossover',
    subtitle: '2.2L Turbo Diesel · High Low-End Torque · 1780 kg',
    engineLabel: '2.2L CRDi Diesel (310 Nm)',
    massKg: 1780,
    wheelRadiusM: 0.355,
    wheelBaseM: 2.74,
    dragCoeffArea: 0.86,
    rollingCoeff: 0.015,
    idleRpm: 740,
    stallRpm: 390,
    redlineRpm: 4800,
    fuelCutRpm: 5150,
    peakTorqueNm: 310,
    engineInertiaKgM2: 0.26,
    maxClutchTorqueNm: 410,
    bitePointCenter: 0.54,
    biteZoneHigh: 0.74,
    biteZoneLow: 0.34,
    maxBrakeForceN: 14200,
    parkingBrakeForceN: 11500,
    drivetrainEfficiency: 0.89,
    finalDrive: 3.72,
    gearRatios: {
      1: 3.82,
      2: 2.08,
      3: 1.38,
      4: 0.96,
      5: 0.74,
      R: -3.55,
      N: 0,
    },
    torqueCurve: [
      { rpm: 0, nm: 0 },
      { rpm: 300, nm: 68 },
      { rpm: 740, nm: 145 },
      { rpm: 1400, nm: 245 },
      { rpm: 2000, nm: 310 },
      { rpm: 3200, nm: 280 },
      { rpm: 4200, nm: 215 },
      { rpm: 4800, nm: 150 },
      { rpm: 5300, nm: 30 },
    ],
    bodyColorHex: '#2e4f6e',
    trimColorHex: '#151b24',
    wheelColorHex: '#d5dce4',
    unlockRequirement: {
      label: 'Complete 4 Driving Academy lessons to unlock',
      minChallengesCompleted: 4,
      minAcademyLesson: 4,
    },
  },
  {
    id: 'apex-coupe',
    name: 'Apex 2.4S GT Coupe',
    subtitle: '2.4L Twin-Cam · Short Ratios & Crisp Clutch Bite',
    engineLabel: '2.4L DOHC Petrol (232 Nm)',
    massKg: 1240,
    wheelRadiusM: 0.315,
    wheelBaseM: 2.54,
    dragCoeffArea: 0.58,
    rollingCoeff: 0.013,
    idleRpm: 900,
    stallRpm: 480,
    redlineRpm: 7600,
    fuelCutRpm: 7950,
    peakTorqueNm: 232,
    engineInertiaKgM2: 0.13,
    maxClutchTorqueNm: 330,
    bitePointCenter: 0.44,
    biteZoneHigh: 0.62,
    biteZoneLow: 0.28,
    maxBrakeForceN: 12800,
    parkingBrakeForceN: 8800,
    drivetrainEfficiency: 0.92,
    finalDrive: 4.30,
    gearRatios: {
      1: 3.32,
      2: 2.02,
      3: 1.44,
      4: 1.08,
      5: 0.84,
      R: -3.22,
      N: 0,
    },
    torqueCurve: [
      { rpm: 0, nm: 0 },
      { rpm: 350, nm: 32 },
      { rpm: 900, nm: 94 },
      { rpm: 2000, nm: 152 },
      { rpm: 3600, nm: 196 },
      { rpm: 5400, nm: 232 },
      { rpm: 6800, nm: 222 },
      { rpm: 7600, nm: 195 },
      { rpm: 8100, nm: 35 },
    ],
    bodyColorHex: '#d97706',
    trimColorHex: '#151922',
    wheelColorHex: '#e2e8f0',
    unlockRequirement: {
      label: 'Complete 10 challenges or Hill Start Challenge',
      minChallengesCompleted: 10,
      minAcademyLesson: 9,
    },
  },
];

export function getVehicleById(id: string): VehicleSpec {
  return VEHICLES.find((v) => v.id === id) || VEHICLES[0];
}

export function isVehicleUnlocked(vehicle: VehicleSpec, progress: PersistentProgress): boolean {
  if (!vehicle.unlockRequirement) return true;
  return (
    progress.completedChallengeIds.length >= vehicle.unlockRequirement.minChallengesCompleted ||
    progress.highestAcademyLesson >= vehicle.unlockRequirement.minAcademyLesson
  );
}

export function computeDrivingRank(progress: PersistentProgress): DrivingRank {
  const count = progress.completedChallengeIds.length;
  if (count >= 13) return 'Clutch Master';
  if (count >= 10) return 'Hill Specialist';
  if (count >= 6) return 'Shifter';
  if (count >= 2) return 'Driver';
  return 'Learner';
}
