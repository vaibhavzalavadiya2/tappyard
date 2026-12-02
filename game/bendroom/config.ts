// BENDROOM — Centralized Tuning, Physics Constants, Color Tokens & Storage Keys
// All tunable gameplay constants live here cleanly so balance never scatters across engine files.

export const BENDROOM_CONFIG = {
  GAME_SLUG: 'bendroom',
  GAME_TITLE: 'BENDROOM',
  TAGLINE: "Don't move the marble. Move the world.",
  CANONICAL_URL: 'https://tappyard.com/games/bendroom',

  STORAGE_KEYS: {
    PROGRESS: 'tappyard-bendroom-progress-v1',
    BEST_STARS: 'tappyard-bendroom-best', // Total stars earned across campaign (0..150) for TAPPYARD unified profile
    PLAY_COUNT_PREFIX: 'tappyard-bendroom-plays',
    MUTED: 'tappyard-bendroom-muted',
  },

  // Playable interior chamber (360 x 520 portrait arena) with 110px outer bleed inside 580 x 740 logical canvas
  // so walls can stretch up to 75px outward plus grab ring & neon glow without clipping off the canvas edge!
  WORLD: {
    width: 360,
    height: 520,
    bleedX: 110,
    bleedY: 110,
    canvasWidth: 580,
    canvasHeight: 740,
    cornerRadius: 36,
    boundaryNodeCount: 64,
  },

  // Elastic wall deformation & spring dynamics
  ELASTIC: {
    maxDisplacementPx: 75,
    minMeaningfulPullPx: 20,
    maxInwardRecoilPx: 14,
    influenceSigmaPx: 84, // Smooth Gaussian spread (70–100px spec)
    grabRadiusPx: 66,
    cornerAnchorMinWeight: 0.06,
    restStiffness: 185,
    neighborCoupling: 115,
    springDamping: 13.5,
    dragFollowRate: 28,
    maxWallSpeedPx: 680,
  },

  // Travelling energy waves launched on release
  PULSE: {
    maxActivePulses: 2,
    speedPxPerSec: 690,
    ringWidthPx: 26,
    maxRadiusPx: 540,
    baseImpulse: 390,
    maxImpulse: 620,
    radialAimBlend: 0.56, // Blends wall-normal vs origin->marble aiming so corner/offset grabs steer accurately
    offAxisAttenuationFloor: 0.42,
  },

  // Marble body & top-down inertia
  MARBLE: {
    radius: 13,
    mass: 1,
    linearDampingPerSec: 0.88, // Smooth velocity decay so marbles glide crisply then settle
    stopThresholdPxPerSec: 4,
    maxSpeedPxPerSec: 640,
    wallRestitution: 0.78,
    blockRestitution: 0.82,
    bumperRestitution: 0.94,
    springBumperBoost: 1.48,
    spikeKnockbackSpeed: 310,
    spikeCooldownSec: 0.55,
    trailMaxPoints: 14,
  },

  // Collectibles, Portal & Scoring
  OBJECTIVES: {
    crystalRadius: 13,
    crystalCollectDist: 25,
    portalRadius: 23,
    portalCaptureDist: 23,
    requiredCrystals: 3,
    totalCampaignLevels: 50,
    levelsPerPage: 15,
  },

  // Shared TAPPYARD Diamond Rewards (consistent with BeltSort & VoidFeast economies)
  DIAMONDS: {
    firstClear3Star: 4,
    firstClear2Star: 3,
    firstClear1Star: 2,
    replay3StarBonus: 1,
    dailyFirstClear: 6,
  },

  // Performance & Animation Caps
  FX: {
    maxParticles: 90,
    crystalBurstCount: 14,
    releaseSparkCount: 10,
    wallHitSparkCount: 6,
    reducedMotionParticleScale: 0.3,
    physicsSubsteps: 4,
    maxFrameDtSec: 0.05,
  },

  // Colour Design System (matching BENDROOM visual reference + TAPPYARD dark glass)
  COLORS: {
    navyBg: '#070B24',
    deepPanel: '#101A43',
    panelBorder: '#398BFF',
    gridLine: 'rgba(57, 139, 255, 0.09)',
    cyan: '#30DDF4',
    electricBlue: '#398BFF',
    violet: '#9B68FF',
    magenta: '#EC62DE',
    gold: '#FFD45C',
    goldDark: '#F59E0B',
    white: '#F6FAFF',
    mutedText: '#A9B9DE',
    hazardRed: '#FF4557',
    crystalPink: '#FF6BD6',
    crystalPinkLight: '#FFC2F0',
    crystalCyan: '#30DDF4',
    crystalGold: '#FFD45C',
  },
} as const;
