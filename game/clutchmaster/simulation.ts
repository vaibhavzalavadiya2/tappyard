import {
  createInitialClutchState,
  updateClutchTelemetry,
} from './Clutch';
import {
  clamp,
  DEFAULT_PROGRESS,
  DEFAULT_SETTINGS,
  FIXED_DT,
  RAD_S_TO_RPM,
} from './config';
import {
  computeEngineFreeTorque,
  createInitialEngineState,
  finalizeEngineStep,
  triggerIgnition,
} from './EnginePhysics';
import { RoadProfile } from './RoadPhysics';
import { ScoringTracker } from './ScoringSystem';
import {
  createInitialTransmissionState,
  getActiveGearRatio,
  requestGearShift,
  stepTransmission,
} from './Transmission';
import { stepCoupledPowertrainAndVehicle, createInitialVehicleState } from './VehiclePhysics';
import { computeDrivingRank, getVehicleById, isVehicleUnlocked, VEHICLES } from './vehicles';
import type {
  CameraMode,
  ChallengeSpec,
  ClutchState,
  ControlInputs,
  EngineState,
  GameSettings,
  Gear,
  HudSnapshot,
  PersistentProgress,
  TransmissionState,
  TutorialStepState,
  VehicleSpec,
  VehicleState,
} from './types';
import { CHALLENGES, getChallengeById } from './challenges';

export interface SimSoundEvent {
  type: 'ignition' | 'stall' | 'shift-ok' | 'shift-crunch' | 'handbrake' | 'checkpoint' | 'complete';
  streak?: number;
}

export class ClutchMasterSimulation {
  public screen: HudSnapshot['screen'] = 'menu';
  public challenge: ChallengeSpec = CHALLENGES[0];
  public road: RoadProfile = new RoadProfile(CHALLENGES[0]);
  public spec: VehicleSpec = VEHICLES[0];
  public engine: EngineState = createInitialEngineState(VEHICLES[0], true);
  public clutch: ClutchState = createInitialClutchState();
  public tx: TransmissionState = createInitialTransmissionState('N');
  public vehicle: VehicleState = createInitialVehicleState(0, false, this.road);
  public settings: GameSettings = { ...DEFAULT_SETTINGS, audio: { ...DEFAULT_SETTINGS.audio } };
  public progress: PersistentProgress = { ...DEFAULT_PROGRESS };

  public scoring = new ScoringTracker();
  public inputs: ControlInputs = {
    throttle: 0,
    brake: 0,
    clutch: 0,
    steer: 0,
    parkingBrake: false,
    requestedGear: null,
    ignitionPulse: false,
  };

  public elapsedS = 0;
  public accumulatorS = 0;
  public checkpointIndex = 0;
  private checkpointStopHoldS = 0;
  private peakForwardMRef = { value: 0 };
  private smoothLaunchAwarded = false;
  private launchSlipPeak = 0;
  private overheatWarnCooldown = 0;
  private speedZoneCooldown = 0;
  private shiftMonitorGear: Gear = 'N';
  private shiftCompletedAtS = -10;
  private shiftSettled = true;
  private speedAtShift = 0;
  private tutorialStepIdx = 0;
  private tutorialActive = false;
  private tutorialBiteHoldS = 0;
  private lastResults: HudSnapshot['results'] = null;
  public pendingSoundEvents: SimSoundEvent[] = [];
  public exhaustFlashPending = false;

  constructor(initialSettings?: Partial<GameSettings>, initialProgress?: Partial<PersistentProgress>) {
    if (initialSettings) {
      this.settings = {
        ...DEFAULT_SETTINGS,
        ...initialSettings,
        audio: { ...DEFAULT_SETTINGS.audio, ...(initialSettings.audio || {}) },
      };
    }
    if (initialProgress) {
      this.progress = { ...DEFAULT_PROGRESS, ...initialProgress };
      this.spec = getVehicleById(this.progress.selectedVehicleId);
    }
    this.setupMenuPreview();
  }

  public setupMenuPreview(): void {
    this.screen = 'menu';
    this.challenge = getChallengeById('free-drive-1');
    this.road = new RoadProfile(this.challenge);
    this.spec = getVehicleById(this.progress.selectedVehicleId);
    this.engine = createInitialEngineState(this.spec, true);
    this.clutch = createInitialClutchState();
    this.clutch.pedal = 0;
    this.tx = createInitialTransmissionState('N');
    this.vehicle = createInitialVehicleState(28, true, this.road);
    this.inputs = {
      throttle: 0,
      brake: 0,
      clutch: 0,
      steer: 0,
      parkingBrake: true,
      requestedGear: null,
      ignitionPulse: false,
    };
    this.lastResults = null;
  }

  public startChallenge(challengeId: string, skipTutorial = false): void {
    const ch = getChallengeById(challengeId);
    this.challenge = ch;
    this.road = new RoadProfile(ch);
    this.spec = getVehicleById(this.progress.selectedVehicleId);
    this.screen = 'playing';

    const startRunning = ch.startEngineRunning ?? true;
    const startGear = ch.startInGear ?? 'N';
    const startHandbrake = ch.startParkingBrake ?? false;

    this.engine = createInitialEngineState(this.spec, startRunning);
    this.clutch = createInitialClutchState();
    this.clutch.pedal = startGear === 'N' ? 0 : 1;
    this.tx = createInitialTransmissionState(startGear);
    this.vehicle = createInitialVehicleState(ch.startDistanceM, startHandbrake, this.road);
    this.inputs = {
      throttle: 0,
      brake: 0,
      clutch: this.clutch.pedal,
      steer: 0,
      parkingBrake: startHandbrake,
      requestedGear: null,
      ignitionPulse: false,
    };

    this.scoring.reset();
    this.elapsedS = 0;
    this.accumulatorS = 0;
    this.checkpointIndex = 0;
    this.checkpointStopHoldS = 0;
    this.peakForwardMRef.value = ch.startDistanceM;
    this.smoothLaunchAwarded = false;
    this.launchSlipPeak = 0;
    this.overheatWarnCooldown = 0;
    this.speedZoneCooldown = 0;
    this.shiftMonitorGear = startGear;
    this.shiftCompletedAtS = -10;
    this.shiftSettled = true;
    this.lastResults = null;

    const showTut = Boolean(ch.tutorialDriven) && !skipTutorial && !this.progress.tutorialSkippedOrDone;
    this.tutorialActive = showTut;
    this.tutorialStepIdx = 0;
    this.tutorialBiteHoldS = 0;
  }

  /**
   * Transitions seamlessly from a completed Challenge/Academy run right into continuous
   * Free Drive exploration along the open highway without interrupting momentum or resetting position.
   */
  public continueInFreeDrive(): void {
    const free = getChallengeById('free-drive-1');
    this.challenge = free;
    this.road = new RoadProfile(free);
    this.screen = 'playing';
    this.checkpointIndex = 0;
    this.checkpointStopHoldS = 0;
    this.vehicle.distanceM = Math.min(280, Math.max(20, this.vehicle.distanceM % 3200));
    this.peakForwardMRef.value = this.vehicle.distanceM;
    this.lastResults = null;
    this.tutorialActive = false;
    this.scoring.emit('info', 'FREE DRIVE ACTIVE — ENJOY THE ROAD');
  }

  public skipTutorial(): void {
    this.tutorialActive = false;
    this.progress.tutorialSkippedOrDone = true;
  }

  public restartChallenge(): void {
    this.startChallenge(this.challenge.id, !this.tutorialActive);
  }

  public togglePause(): void {
    if (this.screen === 'playing') this.screen = 'paused';
    else if (this.screen === 'paused') this.screen = 'playing';
  }

  public cycleCamera(): CameraMode {
    const order: CameraMode[] = ['chase', 'hood', 'cockpit'];
    const next = order[(order.indexOf(this.settings.cameraMode) + 1) % order.length];
    this.settings.cameraMode = next;
    return next;
  }

  public setInputs(next: Partial<ControlInputs>): void {
    if (next.throttle !== undefined) this.inputs.throttle = clamp(next.throttle, 0, 1);
    if (next.brake !== undefined) this.inputs.brake = clamp(next.brake, 0, 1);
    if (next.clutch !== undefined) this.inputs.clutch = clamp(next.clutch, 0, 1);
    if (next.steer !== undefined) this.inputs.steer = clamp(next.steer, -1, 1);
    if (next.parkingBrake !== undefined && next.parkingBrake !== this.inputs.parkingBrake) {
      this.inputs.parkingBrake = next.parkingBrake;
      this.pendingSoundEvents.push({ type: 'handbrake' });
    }
    if (next.requestedGear !== undefined) this.inputs.requestedGear = next.requestedGear;
    if (next.ignitionPulse) this.inputs.ignitionPulse = true;
  }

  public finishCurrentRun(passed = true): HudSnapshot['results'] {
    if (this.screen === 'results' && this.lastResults) return this.lastResults;

    const breakdown = this.scoring.buildFinalBreakdown({
      passed,
      maxRollbackM: this.vehicle.maxRollbackM,
      fuelUsedL: this.engine.fuelUsedL,
      fuelBudgetL: this.challenge.fuelBudgetL,
      elapsedS: this.elapsedS,
      parTimeS: this.challenge.parTimeS,
    });

    const prevBest = this.progress.bestScoresByChallenge[this.challenge.id] || 0;
    const isNewBest = passed && breakdown.finalScore > prevBest;

    // Update progression & unlocks purely on skill completion
    const unlockedBefore = new Set(
      VEHICLES.filter((v) => isVehicleUnlocked(v, this.progress)).map((v) => v.id)
    );

    if (passed) {
      if (!this.progress.completedChallengeIds.includes(this.challenge.id)) {
        this.progress.completedChallengeIds = [...this.progress.completedChallengeIds, this.challenge.id];
      }
      if (isNewBest) {
        this.progress.bestScoresByChallenge = {
          ...this.progress.bestScoresByChallenge,
          [this.challenge.id]: breakdown.finalScore,
        };
      }
      const prevRb = this.progress.bestRollbackByChallenge[this.challenge.id];
      if (prevRb === undefined || this.vehicle.maxRollbackM < prevRb) {
        this.progress.bestRollbackByChallenge = {
          ...this.progress.bestRollbackByChallenge,
          [this.challenge.id]: Number(this.vehicle.maxRollbackM.toFixed(2)),
        };
      }
      if (this.challenge.lessonNumber) {
        this.progress.highestAcademyLesson = Math.max(
          this.progress.highestAcademyLesson,
          Math.min(10, this.challenge.lessonNumber + 1)
        );
      }
      if (this.challenge.id === 'academy-1') {
        this.progress.tutorialSkippedOrDone = true;
      }
    }

    this.progress.totalCompletedRuns += 1;
    this.progress.rank = computeDrivingRank(this.progress);

    const newlyUnlocked = VEHICLES.find(
      (v) => !unlockedBefore.has(v.id) && isVehicleUnlocked(v, this.progress)
    );

    this.lastResults = {
      breakdown,
      elapsedS: this.elapsedS,
      stalls: this.engine.stallCount,
      maxRollbackM: this.vehicle.maxRollbackM,
      shiftCount: this.tx.shiftCount,
      fuelUsedL: this.engine.fuelUsedL,
      isNewBest,
      previousBest: prevBest,
      unlockedVehicleName: newlyUnlocked ? newlyUnlocked.name : null,
    };

    this.screen = 'results';
    this.pendingSoundEvents.push({ type: 'complete' });
    return this.lastResults;
  }

  public stepFrame(frameDt: number): void {
    const dt = clamp(frameDt, 0, 0.05);
    if (this.screen === 'menu') {
      // Gentle menu idle RPM pulse only
      this.accumulatorS += dt;
      while (this.accumulatorS >= FIXED_DT) {
        this.accumulatorS -= FIXED_DT;
        const { combustionNm, pumpingFrictionNm } = computeEngineFreeTorque(
          this.engine,
          this.spec,
          0,
          false,
          FIXED_DT
        );
        finalizeEngineStep(this.engine, this.spec, 0, combustionNm - pumpingFrictionNm, FIXED_DT);
      }
      return;
    }

    if (this.screen !== 'playing') return;

    this.accumulatorS += dt;
    while (this.accumulatorS >= FIXED_DT) {
      this.accumulatorS -= FIXED_DT;
      this.stepFixed(FIXED_DT);
      if (this.screen !== 'playing') break;
    }
  }

  public stepFixed(dt: number): void {
    this.elapsedS += dt;

    // 1. Handle ignition switch press
    if (this.inputs.ignitionPulse) {
      this.inputs.ignitionPulse = false;
      const res = triggerIgnition(this.engine, this.tx.gear === 'N', this.inputs.clutch);
      if (res.startedCrank) {
        this.pendingSoundEvents.push({ type: 'ignition' });
        this.scoring.emit('info', 'ENGINE CRANKING...');
      } else if (res.blocked) {
        this.scoring.emit('warning', this.engine.ignitionLockMessage);
      }
    }

    // 2. Handle gear selector request
    if (this.inputs.requestedGear !== null) {
      const nextG = this.inputs.requestedGear;
      this.inputs.requestedGear = null;
      const wheelOmega = this.vehicle.speedMs / this.spec.wheelRadiusM;
      const shiftRes = requestGearShift(
        this.tx,
        this.spec,
        nextG,
        this.inputs.clutch,
        this.engine.rpm,
        wheelOmega,
        this.vehicle.speedKmh,
        this.settings.assistLevel
      );
      if (shiftRes.outcome === 'crunch' || shiftRes.outcome === 'reverse-locked') {
        this.scoring.recordGearCrunch(shiftRes.reason);
        this.pendingSoundEvents.push({ type: 'shift-crunch' });
      } else if (shiftRes.outcome === 'initiated') {
        this.pendingSoundEvents.push({ type: 'shift-ok', streak: this.scoring.streak });
        this.speedAtShift = this.vehicle.speedKmh;
        if (this.engine.rpm >= 2600 && typeof nextG === 'number') {
          this.exhaustFlashPending = true;
        }
      }
    }

    // 3. Step transmission synchro & over-rev warning
    const { completedGear, triggeredOverRev } = stepTransmission(
      this.tx,
      this.spec,
      this.vehicle.speedKmh,
      this.engine.rpm,
      dt
    );
    if (completedGear !== null) {
      this.shiftMonitorGear = completedGear;
      this.shiftCompletedAtS = this.elapsedS;
      this.shiftSettled = false;
    }
    if (triggeredOverRev) {
      this.scoring.recordOverRev();
    }

    this.vehicle.reverseLightsOn = this.tx.gear === 'R';

    // 4. Engine combustion, idle governor, pumping friction
    const isGearEngagedMoving =
      this.tx.gear !== 'N' && !this.tx.shifting && this.clutch.engagement > 0.7 && Math.abs(this.vehicle.speedMs) > 2;
    const { combustionNm, pumpingFrictionNm } = computeEngineFreeTorque(
      this.engine,
      this.spec,
      this.inputs.throttle,
      isGearEngagedMoving,
      dt
    );

    // 5. Coupled Engine-Clutch-Gearbox-Chassis step
    const activeRatio = getActiveGearRatio(this.spec, this.tx);
    const { engagement } = { engagement: this.clutch.engagement };

    const coupled = stepCoupledPowertrainAndVehicle(
      this.engine,
      this.vehicle,
      this.spec,
      this.road,
      {
        combustionNm,
        pumpingFrictionNm,
        clutchEngagement: engagement,
        clutchHeat: this.clutch.heat,
        gearRatioTotal: activeRatio,
        brakeInput: this.inputs.brake,
        parkingBrake: this.inputs.parkingBrake,
        steerInput: this.inputs.steer,
        laneAssist: this.settings.laneAssist,
        peakForwardMRef: this.peakForwardMRef,
        dt,
      }
    );

    // 6. Finalize clutch telemetry & engine RPM
    updateClutchTelemetry(
      this.clutch,
      this.spec,
      this.inputs.clutch,
      coupled.slipRpm,
      coupled.transmittedClutchTorqueNm,
      this.engine.running,
      activeRatio !== 0,
      dt
    );

    const didStall = finalizeEngineStep(
      this.engine,
      this.spec,
      this.clutch.engagement,
      coupled.netEngineTorqueNm,
      dt
    );
    if (didStall) {
      this.scoring.recordStall();
      this.pendingSoundEvents.push({ type: 'stall' });
    }

    // 7. Evaluate shift & launch smoothness feedback
    this.scoring.step(
      this.vehicle.accelMs2,
      this.engine.rpm,
      this.spec.redlineRpm,
      this.inputs.throttle,
      this.vehicle.speedKmh,
      dt
    );

    if (this.clutch.overheated && this.overheatWarnCooldown <= 0) {
      this.scoring.recordClutchOverheat();
      this.overheatWarnCooldown = 3.2;
    }
    if (this.overheatWarnCooldown > 0) this.overheatWarnCooldown -= dt;

    // Detect clean smooth launch in 1st gear
    if (
      !this.smoothLaunchAwarded &&
      this.engine.running &&
      this.tx.gear === 1 &&
      this.vehicle.speedKmh > 12 &&
      this.clutch.engagement > 0.85
    ) {
      this.smoothLaunchAwarded = true;
      this.scoring.recordSmoothLaunch(this.vehicle.slopeGradePct);
    }

    // Detect shift release quality (1->2, 2->3, downshifts, etc.)
    if (
      !this.shiftSettled &&
      this.elapsedS - this.shiftCompletedAtS > 0.12 &&
      this.clutch.engagement > 0.85
    ) {
      this.shiftSettled = true;
      if (typeof this.shiftMonitorGear === 'number' && this.shiftMonitorGear >= 2) {
        const expectedRpm = Math.abs(coupled.wheelOmega * activeRatio) * RAD_S_TO_RPM;
        if (Math.abs(this.vehicle.accelMs2) > 9.2 && this.launchSlipPeak > 1900) {
          this.scoring.recordRoughShift();
        } else {
          const isRevMatchedDownshift =
            this.speedAtShift > 18 &&
            typeof this.tx.gear === 'number' &&
            this.tx.gear < 5 &&
            coupled.slipRpm < 380 &&
            expectedRpm > 1700;
          const isSweetBand =
            !isRevMatchedDownshift &&
            typeof this.tx.gear === 'number' &&
            this.tx.gear >= 2 &&
            coupled.slipRpm < 520;
          this.scoring.recordCleanShift(isRevMatchedDownshift, isSweetBand);
        }
      }
      this.launchSlipPeak = 0;
    } else if (!this.shiftSettled) {
      this.launchSlipPeak = Math.max(this.launchSlipPeak, coupled.slipRpm);
    }

    // Check speed zone violations
    if (this.speedZoneCooldown > 0) this.speedZoneCooldown -= dt;
    const zone = this.road.findSpeedZone(this.vehicle.distanceM);
    if (zone && this.speedZoneCooldown <= 0) {
      if (this.vehicle.speedKmh > zone.maxKmh + 8) {
        this.scoring.recordSpeedPenalty(`SLOW DOWN (${zone.label})`);
        this.speedZoneCooldown = 3.0;
      }
    }

    // 8. Interactive tutorial progression
    if (this.tutorialActive) {
      this.updateTutorialStep(dt);
    }

    // 9. Challenge checkpoint evaluation
    this.updateCheckpoints(dt);
  }

  private updateTutorialStep(dt: number): void {
    switch (this.tutorialStepIdx) {
      case 0: // Start Engine
        if (this.engine.running && !this.engine.cranking) {
          this.tutorialStepIdx = 1;
          this.scoring.emit('positive', 'ENGINE STARTED!', 50);
        }
        break;
      case 1: // Press Clutch
        if (this.inputs.clutch >= 0.72) {
          this.tutorialStepIdx = 2;
          this.scoring.emit('info', 'CLUTCH DOWN — SHIFT TO 1ST');
        }
        break;
      case 2: // Select 1st Gear
        if (this.tx.gear === 1) {
          this.tutorialStepIdx = 3;
          this.scoring.emit('info', 'APPLY GENTLE GAS');
        }
        break;
      case 3: // Apply tiny throttle
        if (this.inputs.throttle >= 0.14 || this.engine.rpm >= 1150) {
          this.tutorialStepIdx = 4;
          this.scoring.emit('info', 'EASE CLUTCH TO BITE POINT');
        }
        break;
      case 4: // Reach Bite Zone & begin moving
        if (this.clutch.inBiteZone || this.vehicle.speedKmh > 2.0) {
          this.tutorialBiteHoldS += dt;
          if (this.tutorialBiteHoldS >= 0.25 && this.vehicle.speedKmh >= 2.2) {
            this.tutorialStepIdx = 5;
            this.scoring.emit('positive', 'FOUND THE BITE POINT!', 100);
          }
        }
        break;
      case 5: // Clear Launch Gate
        if (this.vehicle.distanceM >= 25) {
          this.tutorialActive = false;
        }
        break;
    }
  }

  private updateCheckpoints(dt: number): void {
    const cps = this.challenge.checkpoints;
    if (this.challenge.mode === 'free-drive' && this.vehicle.distanceM >= this.challenge.targetDistanceM) {
      this.vehicle.distanceM -= this.challenge.targetDistanceM;
      this.peakForwardMRef.value = this.vehicle.distanceM;
      this.checkpointIndex = 0;
      this.scoring.recordCheckpoint('LAP COMPLETE');
      this.pendingSoundEvents.push({ type: 'checkpoint', streak: this.scoring.streak });
      return;
    }

    if (cps.length === 0) {
      return;
    }

    const cp = cps[this.checkpointIndex];
    if (!cp) return;

    const inDist = Math.abs(this.vehicle.distanceM - cp.distanceM) <= cp.toleranceM;
    if (!inDist) {
      this.checkpointStopHoldS = 0;
      return;
    }

    if (cp.mustReverse && this.tx.gear !== 'R' && this.vehicle.speedKmh > -0.2 && !cp.mustStop) {
      return;
    }

    if (cp.mustStop) {
      const stopped = Math.abs(this.vehicle.speedKmh) < 0.9;
      if (stopped) {
        this.checkpointStopHoldS += dt;
        const reqStopS = cp.stopDurationS ?? 0.6;
        if (this.checkpointStopHoldS >= reqStopS) {
          this.advanceCheckpoint(cp.label);
        }
      } else {
        this.checkpointStopHoldS = 0;
      }
      return;
    }

    // Passing speed corridor checkpoint
    if (
      (cp.targetSpeedMinKmh !== undefined && this.vehicle.speedKmh < cp.targetSpeedMinKmh) ||
      (cp.targetSpeedMaxKmh !== undefined && this.vehicle.speedKmh > cp.targetSpeedMaxKmh)
    ) {
      if (this.speedZoneCooldown <= 0) {
        this.scoring.recordSpeedPenalty(
          this.vehicle.speedKmh < (cp.targetSpeedMinKmh ?? 0) ? 'TOO SLOW AT GATE' : 'OVER TARGET SPEED'
        );
        this.speedZoneCooldown = 2.0;
      }
    }

    this.advanceCheckpoint(cp.label);
  }

  private advanceCheckpoint(label: string): void {
    this.checkpointStopHoldS = 0;
    this.checkpointIndex += 1;
    // Reset forward tracker on mid-hill stop checkpoints so second hill start measures its own rollback!
    this.peakForwardMRef.value = this.vehicle.distanceM;
    this.scoring.recordCheckpoint(label);
    this.pendingSoundEvents.push({ type: 'checkpoint', streak: this.scoring.streak });

    if (this.challenge.mode !== 'free-drive' && this.checkpointIndex >= this.challenge.checkpoints.length) {
      const rollbackOk =
        this.challenge.maxAllowedRollbackM === undefined ||
        this.vehicle.maxRollbackM <= this.challenge.maxAllowedRollbackM;
      this.finishCurrentRun(rollbackOk || this.vehicle.maxRollbackM <= (this.challenge.maxAllowedRollbackM ?? 99) + 0.5);
    }
  }

  private buildTutorialSnapshot(): TutorialStepState {
    if (!this.tutorialActive) {
      return {
        active: false,
        stepIndex: 5,
        totalSteps: 6,
        title: '',
        instruction: '',
        highlightControl: 'none',
        completed: true,
      };
    }

    const steps: Omit<TutorialStepState, 'active' | 'totalSteps' | 'completed'>[] = [
      {
        stepIndex: 0,
        title: 'Step 1/6 · Start the Engine',
        instruction: 'Press E or tap ENGINE START to fire up the 1.6L petrol engine.',
        highlightControl: 'ignition',
      },
      {
        stepIndex: 1,
        title: 'Step 2/6 · Press Clutch to Floor',
        instruction: 'Hold C or drag/hold CLUTCH down to disconnect the gearbox.',
        highlightControl: 'clutch',
      },
      {
        stepIndex: 2,
        title: 'Step 3/6 · Engage 1st Gear',
        instruction: 'Press 1 or slide the H-shifter into slot 1 while holding clutch.',
        highlightControl: 'gear1',
      },
      {
        stepIndex: 3,
        title: 'Step 4/6 · Add Light Throttle',
        instruction: 'Feather W (or GAS pedal) gently up toward ~1,500-2,000 RPM.',
        highlightControl: 'throttle',
      },
      {
        stepIndex: 4,
        title: 'Step 5/6 · Find the Bite Point',
        instruction: 'Slowly release the CLUTCH through the amber Bite Zone until the car pulls smoothly.',
        highlightControl: 'bite',
      },
      {
        stepIndex: 5,
        title: 'Step 6/6 · Smooth Launch!',
        instruction: 'Keep steady throttle and drive cleanly through the Launch Gate ahead.',
        highlightControl: 'drive',
      },
    ];

    const s = steps[this.tutorialStepIdx] || steps[5];
    return { ...s, active: true, totalSteps: 6, completed: false };
  }

  public getHudSnapshot(): HudSnapshot {
    const cps = this.challenge.checkpoints;
    const activeCp = cps[this.checkpointIndex];
    const remaining = activeCp
      ? Math.max(0, Math.abs(activeCp.distanceM - this.vehicle.distanceM))
      : Math.max(0, Math.abs(this.challenge.targetDistanceM - this.vehicle.distanceM));

    const span = Math.max(1, Math.abs(this.challenge.targetDistanceM - this.challenge.startDistanceM));
    const progressRatio = clamp(Math.abs(this.vehicle.distanceM - this.challenge.startDistanceM) / span, 0, 1);

    const sample = this.road.sampleAt(this.vehicle.distanceM);

    return {
      screen: this.screen,
      mode: this.challenge.mode,
      challengeId: this.challenge.id,
      challengeTitle: this.challenge.title,
      objectiveText: this.challenge.objectiveText,
      elapsedS: this.elapsedS,
      remainingDistanceM: remaining,
      progressRatio,
      checkpointLabel: activeCp ? activeCp.label : 'Open Countryside Pass',
      checkpointsCleared: this.checkpointIndex,
      checkpointsTotal: cps.length,
      engine: { ...this.engine },
      clutch: { ...this.clutch },
      transmission: { ...this.tx },
      vehicle: { ...this.vehicle },
      controls: { ...this.inputs },
      cameraMode: this.settings.cameraMode,
      assistLevel: this.settings.assistLevel,
      laneAssist: this.settings.laneAssist,
      selectedVehicleId: this.spec.id,
      feedbackToast: this.scoring.getCurrentToast(),
      livePoints: this.scoring.livePoints,
      streak: this.scoring.streak,
      tutorial: this.buildTutorialSnapshot(),
      fuelBudgetL: this.challenge.fuelBudgetL,
      currentSpeedZone:
        sample.targetSpeedMinKmh !== undefined && sample.targetSpeedMaxKmh !== undefined && sample.speedZoneLabel
          ? { minKmh: sample.targetSpeedMinKmh, maxKmh: sample.targetSpeedMaxKmh, label: sample.speedZoneLabel }
          : undefined,
      activeCheckpoint: activeCp
        ? {
            mustStop: Boolean(activeCp.mustStop),
            mustReverse: Boolean(activeCp.mustReverse),
            targetSpeedMinKmh: activeCp.targetSpeedMinKmh,
            targetSpeedMaxKmh: activeCp.targetSpeedMaxKmh,
            insideZone: Math.abs(this.vehicle.distanceM - activeCp.distanceM) <= activeCp.toleranceM,
          }
        : undefined,
      results: this.lastResults,
    };
  }
}
