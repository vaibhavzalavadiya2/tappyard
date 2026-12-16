export type Gear = 'N' | 1 | 2 | 3 | 4 | 5 | 'R';

export type DrivingMode =
  | 'academy'
  | 'hill-start'
  | 'precision'
  | 'eco'
  | 'free-drive'
  | 'master';

export type CameraMode = 'chase' | 'hood' | 'cockpit';

export type GraphicsQuality = 'low' | 'medium' | 'high';

export type AssistLevel = 'assisted' | 'manual';

export type DrivingRank = 'Learner' | 'Driver' | 'Shifter' | 'Hill Specialist' | 'Clutch Master';

export interface TorquePoint {
  rpm: number;
  nm: number;
}

export interface VehicleSpec {
  id: string;
  name: string;
  subtitle: string;
  engineLabel: string;
  massKg: number;
  wheelRadiusM: number;
  wheelBaseM: number;
  dragCoeffArea: number; // Cd * frontal area (m^2)
  rollingCoeff: number;
  idleRpm: number;
  stallRpm: number;
  redlineRpm: number;
  fuelCutRpm: number;
  peakTorqueNm: number;
  engineInertiaKgM2: number;
  maxClutchTorqueNm: number;
  bitePointCenter: number; // pedal travel where bite feels sweetest (0=released..1=pressed)
  biteZoneHigh: number; // pedal travel where friction plates first kiss
  biteZoneLow: number; // pedal travel past which clamp tightens rapidly
  maxBrakeForceN: number;
  parkingBrakeForceN: number;
  drivetrainEfficiency: number;
  finalDrive: number;
  gearRatios: Record<Gear, number>;
  torqueCurve: TorquePoint[];
  bodyColorHex: string;
  trimColorHex: string;
  wheelColorHex: string;
  unlockRequirement?: {
    label: string;
    minChallengesCompleted: number;
    minAcademyLesson: number;
  };
}

export interface EngineState {
  running: boolean;
  cranking: boolean;
  crankTimer: number;
  stalled: boolean;
  rpm: number;
  omega: number; // rad/s
  combustionTorqueNm: number;
  netTorqueNm: number;
  loadFactor: number; // 0..1
  redlineActive: boolean;
  fuelUsedL: number;
  stallCount: number;
  ignitionLockMessage: string;
}

export interface ClutchState {
  pedal: number; // 0 = released (engaged), 1 = fully pressed (disengaged)
  engagement: number; // 0..1 effective friction factor
  inBiteZone: boolean;
  biteProgress: number; // 0..1 centered around bite sweet spot
  slipRpm: number;
  transmittedTorqueNm: number;
  heat: number; // 0..1
  overheated: boolean;
  vibration: number; // 0..1 tactile shudder
}

export interface TransmissionState {
  gear: Gear;
  targetGear: Gear;
  shifting: boolean;
  shiftTimer: number;
  recommendedGear: Gear;
  crunchTimer: number;
  overRevTimer: number;
  shiftCount: number;
}

export interface VehicleState {
  distanceM: number;
  speedMs: number; // forward + / reverse -
  speedKmh: number;
  accelMs2: number;
  lateralOffsetM: number; // -2.8..+2.8 m relative to road centerline
  headingRad: number; // vehicle yaw error vs road tangent
  steerAngleRad: number; // front wheel angle
  wheelRotationRad: number;
  pitchRad: number;
  rollRad: number;
  slopeRad: number;
  slopeGradePct: number;
  brakeLightsOn: boolean;
  reverseLightsOn: boolean;
  parkingBrake: boolean;
  maxRollbackM: number;
}

export interface RoadSample {
  distanceM: number;
  elevationM: number;
  slopeRad: number;
  gradePct: number;
  curvature: number; // 1 / radius (rad per meter)
  worldX: number;
  worldZ: number;
  yawRad: number;
  targetSpeedMinKmh?: number;
  targetSpeedMaxKmh?: number;
  speedZoneLabel?: string;
}

export interface CheckpointDef {
  id: string;
  label: string;
  distanceM: number;
  toleranceM: number;
  targetSpeedMinKmh?: number;
  targetSpeedMaxKmh?: number;
  mustStop?: boolean;
  mustReverse?: boolean;
  stopDurationS?: number;
  lateralMinM?: number;
  lateralMaxM?: number;
}

export interface ChallengeSpec {
  id: string;
  mode: DrivingMode;
  lessonNumber?: number;
  difficulty?: 'easy' | 'medium' | 'hard';
  title: string;
  subtitle: string;
  kidSummary?: string;
  visualSteps?: string[];
  objectiveText: string;
  hintText: string;
  parTimeS: number;
  fuelBudgetL?: number;
  maxAllowedRollbackM?: number;
  startDistanceM: number;
  targetDistanceM: number;
  startInGear?: Gear;
  startEngineRunning?: boolean;
  startParkingBrake?: boolean;
  tutorialDriven?: boolean;
  checkpoints: CheckpointDef[];
  elevationControlPoints: { s: number; gradePct: number }[];
  curvatureControlPoints: { s: number; curvature: number }[];
  speedZones: { fromM: number; toM: number; minKmh: number; maxKmh: number; label: string }[];
  parkingBay?: {
    minDistanceM: number;
    maxDistanceM: number;
    minLateralM: number;
    maxLateralM: number;
  };
}

export interface ControlInputs {
  throttle: number; // 0..1
  brake: number; // 0..1
  clutch: number; // 0..1 (1 = fully pressed / disengaged, 0 = released / engaged)
  steer: number; // -1 (left) .. +1 (right)
  parkingBrake: boolean;
  requestedGear: Gear | null;
  ignitionPulse: boolean;
}

export interface FeedbackEvent {
  id: number;
  kind: 'positive' | 'info' | 'warning' | 'danger';
  label: string;
  points: number;
  ttl: number;
}

export interface ScoreBreakdown {
  clutchControl: number;
  gearShifting: number;
  drivingSmoothness: number;
  efficiency: number;
  finalScore: number;
  grade: 'S' | 'A' | 'B' | 'C' | 'D';
  passed: boolean;
  tip: string;
}

export interface TutorialStepState {
  active: boolean;
  stepIndex: number; // 0..5
  totalSteps: number;
  title: string;
  instruction: string;
  highlightControl: 'ignition' | 'clutch' | 'gear1' | 'throttle' | 'bite' | 'drive' | 'none';
  completed: boolean;
}

export interface AudioSettings {
  masterVolume: number;
  engineVolume: number;
  environmentVolume: number;
  uiVolume: number;
  muted: boolean;
}

export interface GameSettings {
  assistLevel: AssistLevel;
  laneAssist: boolean;
  cameraMode: CameraMode;
  graphicsQuality: GraphicsQuality;
  reducedMotion: boolean;
  pedalSensitivity: number; // 0.6..1.5
  steerSensitivity: number; // 0.6..1.5
  audio: AudioSettings;
}

export interface PersistentProgress {
  completedChallengeIds: string[];
  bestScoresByChallenge: Record<string, number>;
  bestRollbackByChallenge: Record<string, number>;
  highestAcademyLesson: number;
  totalCompletedRuns: number;
  tutorialSkippedOrDone: boolean;
  selectedVehicleId: string;
  rank: DrivingRank;
}

export interface HudSnapshot {
  screen: 'menu' | 'playing' | 'paused' | 'results';
  mode: DrivingMode;
  challengeId: string;
  challengeTitle: string;
  objectiveText: string;
  elapsedS: number;
  remainingDistanceM: number;
  progressRatio: number;
  checkpointLabel: string;
  checkpointsCleared: number;
  checkpointsTotal: number;
  engine: EngineState;
  clutch: ClutchState;
  transmission: TransmissionState;
  vehicle: VehicleState;
  controls: ControlInputs;
  cameraMode: CameraMode;
  assistLevel: AssistLevel;
  laneAssist: boolean;
  selectedVehicleId: string;
  feedbackToast: FeedbackEvent | null;
  livePoints: number;
  streak: number;
  tutorial: TutorialStepState;
  fuelBudgetL?: number;
  currentSpeedZone?: { minKmh: number; maxKmh: number; label: string };
  activeCheckpoint?: {
    mustStop: boolean;
    mustReverse: boolean;
    targetSpeedMinKmh?: number;
    targetSpeedMaxKmh?: number;
    insideZone: boolean;
  };
  results: {
    breakdown: ScoreBreakdown;
    elapsedS: number;
    stalls: number;
    maxRollbackM: number;
    shiftCount: number;
    fuelUsedL: number;
    isNewBest: boolean;
    previousBest: number;
    unlockedVehicleName: string | null;
  } | null;
}
