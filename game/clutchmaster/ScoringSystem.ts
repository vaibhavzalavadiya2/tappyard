import { clamp } from './config';
import type { FeedbackEvent, ScoreBreakdown } from './types';

export class ScoringTracker {
  private clutchScore = 96;
  private shiftScore = 95;
  private smoothScore = 96;
  private efficiencyScore = 95;

  public smoothLaunches = 0;
  public cleanShifts = 0;
  public revMatches = 0;
  public roughShifts = 0;
  public crunches = 0;
  public overRevs = 0;
  public stalls = 0;
  public overheatEvents = 0;
  public speedViolations = 0;
  public checkpointsHit = 0;
  public jerkAccum = 0;
  public livePoints = 0;
  public streak = 1;
  private prevAccel = 0;
  private eventSeq = 1;
  private lastToast: FeedbackEvent | null = null;

  public reset(): void {
    this.clutchScore = 96;
    this.shiftScore = 95;
    this.smoothScore = 96;
    this.efficiencyScore = 95;
    this.smoothLaunches = 0;
    this.cleanShifts = 0;
    this.revMatches = 0;
    this.roughShifts = 0;
    this.crunches = 0;
    this.overRevs = 0;
    this.stalls = 0;
    this.overheatEvents = 0;
    this.speedViolations = 0;
    this.checkpointsHit = 0;
    this.jerkAccum = 0;
    this.livePoints = 0;
    this.streak = 1;
    this.prevAccel = 0;
    this.lastToast = null;
  }

  public emit(kind: FeedbackEvent['kind'], label: string, points = 0): void {
    this.lastToast = {
      id: ++this.eventSeq,
      kind,
      label,
      points,
      ttl: 2.3,
    };
  }

  public step(accelMs2: number, rpm: number, redlineRpm: number, throttle: number, speedKmh: number, dt: number): void {
    if (this.lastToast) {
      this.lastToast.ttl -= dt;
      if (this.lastToast.ttl <= 0) this.lastToast = null;
    }

    const jerk = Math.abs(accelMs2 - this.prevAccel) / Math.max(dt, 0.001);
    this.prevAccel = accelMs2;
    if (jerk > 22 && Math.abs(speedKmh) > 1) {
      this.jerkAccum += (jerk - 22) * dt;
      this.smoothScore = clamp(this.smoothScore - (jerk - 22) * 0.14 * dt, 25, 100);
    }

    // Penalize gratuitous high-RPM cruising
    if (rpm > redlineRpm * 0.88 && throttle > 0.75) {
      this.efficiencyScore = clamp(this.efficiencyScore - 4.5 * dt, 25, 100);
    }
  }

  public recordSmoothLaunch(slopePct: number): void {
    this.smoothLaunches += 1;
    this.streak = Math.min(5, this.streak + 1);
    const pts = (slopePct > 5 ? 200 : 150) * this.streak;
    this.livePoints += pts;
    this.clutchScore = clamp(this.clutchScore + 3.5, 0, 100);
    const label = slopePct > 5 ? 'CLEAN HILL LAUNCH' : 'SMOOTH LAUNCH';
    this.emit('positive', this.streak > 1 ? `${label} x${this.streak}` : label, pts);
  }

  public recordCleanShift(revMatch = false, sweetBand = false): void {
    this.streak = Math.min(5, this.streak + 1);
    if (revMatch) {
      this.revMatches += 1;
      const pts = 180 * this.streak;
      this.livePoints += pts;
      this.shiftScore = clamp(this.shiftScore + 4, 0, 100);
      this.emit('positive', `REV-MATCHED SHIFT x${this.streak}`, pts);
    } else if (sweetBand) {
      this.cleanShifts += 1;
      const pts = 150 * this.streak;
      this.livePoints += pts;
      this.shiftScore = clamp(this.shiftScore + 3, 0, 100);
      this.emit('positive', `PERFECT SHIFT x${this.streak}`, pts);
    } else {
      this.cleanShifts += 1;
      const pts = 100 * this.streak;
      this.livePoints += pts;
      this.shiftScore = clamp(this.shiftScore + 2, 0, 100);
      this.emit('positive', this.streak > 1 ? `SMOOTH SHIFT x${this.streak}` : 'SMOOTH SHIFT', pts);
    }
  }

  public recordRoughShift(): void {
    this.roughShifts += 1;
    this.streak = 1;
    this.shiftScore = clamp(this.shiftScore - 7, 25, 100);
    this.smoothScore = clamp(this.smoothScore - 5, 25, 100);
    this.emit('warning', 'ROUGH CLUTCH RELEASE', 0);
  }

  public recordGearCrunch(reason = 'GEAR CRUNCH — USE CLUTCH'): void {
    this.crunches += 1;
    this.streak = 1;
    this.shiftScore = clamp(this.shiftScore - 9, 20, 100);
    this.emit('danger', reason, 0);
  }

  public recordOverRev(): void {
    this.overRevs += 1;
    this.streak = 1;
    this.efficiencyScore = clamp(this.efficiencyScore - 8, 20, 100);
    this.shiftScore = clamp(this.shiftScore - 5, 20, 100);
    this.emit('warning', 'HIGH RPM DOWNSHIFT', 0);
  }

  public recordStall(): void {
    this.stalls += 1;
    this.streak = 1;
    this.clutchScore = clamp(this.clutchScore - 16, 15, 100);
    this.smoothScore = clamp(this.smoothScore - 10, 15, 100);
    this.emit('danger', 'ENGINE STALLED — RESTART', 0);
  }

  public recordClutchOverheat(): void {
    this.overheatEvents += 1;
    this.clutchScore = clamp(this.clutchScore - 8, 20, 100);
    this.emit('warning', 'CLUTCH SLIP HOT', 0);
  }

  public recordCheckpoint(bonusLabel = 'CHECKPOINT CLEARED'): void {
    this.checkpointsHit += 1;
    this.streak = Math.min(5, this.streak + 1);
    const pts = 200 * this.streak;
    this.livePoints += pts;
    this.emit('positive', this.streak > 1 ? `${bonusLabel} · x${this.streak}` : bonusLabel, pts);
  }

  public recordSpeedPenalty(label: string): void {
    this.speedViolations += 1;
    this.smoothScore = clamp(this.smoothScore - 6, 20, 100);
    this.efficiencyScore = clamp(this.efficiencyScore - 5, 20, 100);
    this.emit('warning', label, 0);
  }

  public getCurrentToast(): FeedbackEvent | null {
    return this.lastToast;
  }

  public buildFinalBreakdown(opts: {
    passed: boolean;
    maxRollbackM: number;
    fuelUsedL: number;
    fuelBudgetL?: number;
    elapsedS: number;
    parTimeS: number;
  }): ScoreBreakdown {
    let rollbackPenalty = 0;
    if (opts.maxRollbackM > 0.35) {
      rollbackPenalty = clamp((opts.maxRollbackM - 0.35) * 14, 0, 28);
    }

    let fuelPenalty = 0;
    if (opts.fuelBudgetL && opts.fuelUsedL > opts.fuelBudgetL) {
      fuelPenalty = clamp(((opts.fuelUsedL - opts.fuelBudgetL) / opts.fuelBudgetL) * 40, 0, 35);
    }

    const clutchControl = Math.round(clamp(this.clutchScore - rollbackPenalty, 20, 100));
    const gearShifting = Math.round(clamp(this.shiftScore, 20, 100));
    const drivingSmoothness = Math.round(clamp(this.smoothScore, 20, 100));
    const efficiency = Math.round(clamp(this.efficiencyScore - fuelPenalty, 20, 100));

    const weighted = Math.round(
      clutchControl * 0.34 + gearShifting * 0.24 + drivingSmoothness * 0.24 + efficiency * 0.18
    );
    const finalScore = opts.passed ? clamp(weighted, 40, 100) : Math.min(weighted, 55);

    let grade: ScoreBreakdown['grade'] = 'D';
    if (finalScore >= 94) grade = 'S';
    else if (finalScore >= 85) grade = 'A';
    else if (finalScore >= 72) grade = 'B';
    else if (finalScore >= 58) grade = 'C';

    let tip = 'Balanced clutch modulation and gear timing across every section.';
    if (this.stalls > 0) {
      tip = `You stalled ${this.stalls} time${this.stalls > 1 ? 's' : ''}. Add ~1,500 RPM of throttle and pause briefly at the clutch bite point before full release.`;
    } else if (rollbackPenalty > 6) {
      tip = `Max hill rollback reached ${opts.maxRollbackM.toFixed(2)}m. Hold the brake until you feel the clutch bite dip RPM, then swap cleanly to gas.`;
    } else if (this.crunches > 0) {
      tip = 'Press the clutch pedal fully before moving the H-shifter into gear to eliminate synchro crunch.';
    } else if (this.roughShifts > 1) {
      tip = 'Your upshifts caused mild drivetrain jerk. Ease the clutch out progressively through the friction zone on 1st-to-2nd and 2nd-to-3rd shifts.';
    } else if (this.overRevs > 0) {
      tip = 'Brake first to trim wheel speed or blip throttle slightly before selecting a lower gear to protect engine RPM.';
    } else if (fuelPenalty > 5) {
      tip = 'Short-shift near 2,200 RPM and coast with zero throttle on descents to conserve fuel.';
    } else if (this.speedViolations > 0) {
      tip = 'Anticipate target speed corridors earlier and modulate gas gently instead of late braking.';
    }

    return {
      clutchControl,
      gearShifting,
      drivingSmoothness,
      efficiency,
      finalScore,
      grade,
      passed: opts.passed,
      tip,
    };
  }
}
