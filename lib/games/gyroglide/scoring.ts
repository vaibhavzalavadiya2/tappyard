import { GYRO_SCORING } from './config';
import type { GateGrade, GyroRunSummary } from './types';

export interface ScoreTracker {
  score: number;
  combo: number;
  maxCombo: number;
  perfectPasses: number;
  cleanPasses: number;
  nearMisses: number;
  collisions: number;
  gatesPassed: number;
}

export function createScoreTracker(): ScoreTracker {
  return {
    score: 0,
    combo: 0,
    maxCombo: 0,
    perfectPasses: 0,
    cleanPasses: 0,
    nearMisses: 0,
    collisions: 0,
    gatesPassed: 0,
  };
}

/**
 * Apply a resolved gate grade to the score tracker and return awarded points + whether combo grew.
 */
export function applyGateOutcome(
  tracker: ScoreTracker,
  grade: GateGrade,
): { pointsAwarded: number; multiplier: number; milestoneWord: string | null } {
  if (grade === 'hit') {
    tracker.combo = 0;
    tracker.collisions += 1;
    return { pointsAwarded: 0, multiplier: 1, milestoneWord: null };
  }

  tracker.gatesPassed += 1;
  tracker.combo += 1;
  if (tracker.combo > tracker.maxCombo) {
    tracker.maxCombo = tracker.combo;
  }

  const multiplier = Math.min(GYRO_SCORING.maxComboMultiplier, Math.max(1, tracker.combo));

  let base: number = GYRO_SCORING.cleanPoints;
  if (grade === 'perfect') {
    base = GYRO_SCORING.perfectPoints;
    tracker.perfectPasses += 1;
  } else if (grade === 'near') {
    base = GYRO_SCORING.nearMissPoints;
    tracker.nearMisses += 1;
  } else {
    tracker.cleanPasses += 1;
  }

  const pointsAwarded = base * multiplier;
  tracker.score += pointsAwarded;

  let milestoneWord: string | null = null;
  if (tracker.combo === 3) milestoneWord = 'NICE!';
  else if (tracker.combo === 5) milestoneWord = 'LOCKED IN!';
  else if (tracker.combo === 8) milestoneWord = 'GYRO MASTER!';
  else if (tracker.combo >= 12 && tracker.combo % 4 === 0) milestoneWord = 'UNSTOPPABLE!';

  return { pointsAwarded, multiplier, milestoneWord };
}

/**
 * Calculate clean accuracy percentage [0, 100].
 * Perfect = 100% weight, Clean = 85% weight, Near Miss = 60% weight, Hit = 0%.
 */
export function computeAccuracyPct(tracker: ScoreTracker, totalGates: number): number {
  if (totalGates <= 0) return 0;
  const weighted =
    tracker.perfectPasses * 100 +
    tracker.cleanPasses * 85 +
    tracker.nearMisses * 60;
  return Math.max(0, Math.min(100, Math.round(weighted / totalGates)));
}

/**
 * Campaign star calculation:
 *   1 star: Finish level (gatesPassed > 0 / reached end with hull > 0)
 *   2 stars: Accuracy >= 70%
 *   3 stars: Accuracy >= 90% and zero gate collisions
 */
export function computeCampaignStars(
  won: boolean,
  accuracyPct: number,
  collisions: number,
): 0 | 1 | 2 | 3 {
  if (!won) return 0;
  if (accuracyPct >= GYRO_SCORING.starThreePct && collisions === 0) return 3;
  if (accuracyPct >= GYRO_SCORING.starTwoPct) return 2;
  return 1;
}

export function formatRunTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const rem = safe - mins * 60;
  const secs = Math.floor(rem);
  const tenths = Math.floor((rem - secs) * 10 + 1e-6);
  const sStr = secs < 10 ? `0${secs}` : `${secs}`;
  return `${mins}:${sStr}.${tenths}`;
}

export function buildGyroShareText(summary: GyroRunSummary): string {
  const starsText = '★'.repeat(summary.stars) + '☆'.repeat(Math.max(0, 3 - summary.stars));
  if (summary.mode === 'daily') {
    return `GYROGLIDE Daily (${summary.dailyDate ?? 'Today'}) ${starsText}\nTime: ${formatRunTime(summary.elapsed)} | Score: ${summary.score.toLocaleString()} | Perfect: ${summary.perfectPasses}/${summary.totalGates}\nPlay at https://www.tappyard.app/games/gyroglide`;
  }
  if (summary.mode === 'endless') {
    return `GYROGLIDE Endless Run\nGates Cleared: ${summary.gatesPassed} | Max Combo: x${summary.maxCombo} | Score: ${summary.score.toLocaleString()}\nPlay at https://www.tappyard.app/games/gyroglide`;
  }
  return `GYROGLIDE Level ${summary.levelId} (${summary.levelName}) ${starsText}\nTime: ${formatRunTime(summary.elapsed)} | Perfect: ${summary.perfectPasses} | Max Combo: x${summary.maxCombo}\nPlay at https://www.tappyard.app/games/gyroglide`;
}
