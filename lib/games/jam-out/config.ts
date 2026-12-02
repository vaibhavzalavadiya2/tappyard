// Jam Out — Centralized Constants, Palette Tokens & Gameplay Tuning

export const JAM_OUT_CONFIG = {
  SLUG: 'jam-out',
  TITLE: 'Jam Out',
  TAGLINE: 'Clear the board. Tap, slide, jam out!',
  CANONICAL_URL: 'https://tappyard.com/games/jam-out',
  STORAGE_KEY: 'jo.v1',

  CANVAS: {
    logicalWidth: 360,
    logicalHeight: 440,
    topReservePx: 44,
    maxBoardWidth: 332,
    maxBoardHeight: 372,
    minCellPx: 26,
    maxCellPx: 50,
    hitExpandRatio: 0.12,
    maxDpr: 2,
    maxDtSec: 0.05,
    gridSpacingPx: 28,
  },

  TIMING: {
    pullDurationSec: 0.08,
    pullDistanceRatio: 0.22,
    slideDurationSec: 0.42,
    bumpDurationSec: 0.28,
    comboWindowSec: 1.3,
    unlockPulseDurationSec: 0.4,
    spawnStaggerSec: 0.022,
    spawnItemDurationSec: 0.28,
    lockAfterQuickClearSec: 1.0,
    lockAfterDailyClearSec: 1.4,
    dailyBumpPenaltySec: 3,
    dailyHintPenaltySec: 5,
    bannerDurationSec: 0.85,
    blockerFlashDurationSec: 0.34,
    boardBounceDurationSec: 0.32,
    scorePunchDurationSec: 0.26,
    scoreCountupMs: 700,
    resultStarStaggerSec: 0.18,
  },

  GAMEPLAY: {
    quickStartingHearts: 3,
    hintsPerRun: 1,
    quickClearBasePoints: 10,
    maxComboMultiplier: 5,
    confettiRatePerSec: 170,
  },

  PALETTE: {
    ground: '#dfe7ff',
    gridInk: 'rgba(17, 17, 17, 0.07)',
    ink: '#111111',
    paper: '#ffffff',
    yellow: '#ffd23f',
    violet: '#7b6cff',
    coral: '#ff5a5f',
    teal: '#2ec4b6',
    sky: '#4dabf7',
    pieces: ['#ffd23f', '#7b6cff', '#ff5a5f', '#2ec4b6', '#4dabf7'] as const,
  },

  DIAMONDS: {
    quickLevelClear: 2,
    quickMilestoneEveryLevels: 5,
    quickMilestoneBonus: 5,
    dailyFirstClear: 6,
    dailyThreeStarBonus: 4,
  },
} as const;
