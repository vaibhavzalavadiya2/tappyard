// Game configuration constants for Jump Jelly Jump! 3D Runner
export const GAME_CONFIG = {
  // Perspective & Camera
  FOV: 320,
  CAMERA_HEIGHT: 155,
  CAMERA_DISTANCE: 210,
  HORIZON_Y_RATIO: 0.38, // Horizon line relative to canvas height

  // Speeds & Movement (exhilarating, responsive arcade runner feel)
  BASE_SPEED: 500, // Brisk starting pace
  MAX_SPEED: 1060,
  SPEED_ACCELERATION: 1.0,
  BOOST_SPEED: 940,
  BOOST_JUMP_VELOCITY: 460,
  MANUAL_JUMP_VELOCITY: 410, // Snappy hop to clear neon barriers & clutch gaps
  SLAM_VELOCITY: -820, // Instant dive slam on S / Down / Swipe Down
  GRAVITY: 960, // Tight, responsive arcade gravity
  COYOTE_TIME_SEC: 0.14, // Forgiving ledge-lip jump window
  JUMP_BUFFER_SEC: 0.15, // Pre-landing jump buffer

  // Lateral Drag Controls & Magnetic Track Rails
  TRACK_WIDTH_DEFAULT: 320, // Track width (-160 to +160)
  DRAG_SENSITIVITY: 1.35, // Tight responsive touch & mouse drag multiplier
  KEYBOARD_STEER_SPEED: 560, // Responsive A/D & Arrow lateral steering speed
  MAX_LATERAL_OFFSET: 230, // Allows steering off edge when deliberately swiped
  EDGE_RESISTANCE_ZONE: 22, // Soft bumper zone near edges
  EDGE_FALL_THRESHOLD: 18, // Beyond halfW + 18, cube plummets into void

  // Jelly Character
  JELLY_SIZE: 38, // Cube dimension
  JELLY_SHADOW_ALPHA: 0.35,

  // Collectibles, Magnets & Booster Pads
  CHEVRON_PAD_LENGTH: 90,
  BOOSTER_HALF_WIDTH_EARLY: 48, // Early pads still fair but demand active steering
  BOOSTER_HALF_WIDTH_LATE: 38, // Precision pads later in run
  PERFECT_BOOST_RADIUS: 20, // Center bullseye radius for PERFECT BOOST bonus
  MAGNET_RADIUS: 145, // Diamond magnet pull radius during Fever Mode
  NEAR_MISS_MARGIN: 24, // Horizontal/vertical skim radius for Close Call bonus
  DIAMOND_SIZE: 20,
  DIAMOND_VALUE: 1,

  // World Generation
  WARMUP_RUNWAY_LENGTH: 1000, // Fast ~2.2s intro before chasms & hazards engage
  SEGMENT_LENGTH_MIN: 780,
  SEGMENT_LENGTH_MAX: 1320,
  GAP_LENGTH_MIN: 220, // Clear chasms (clutch-jumpable at speed, effortless on pads)
  GAP_LENGTH_MAX: 370,
  VISIBLE_DISTANCE: 2400, // Far viewing distance for sense of depth

  // Environmental Color Themes (dynamic shifts based on distance in meters)
  THEMES: [
    {
      name: 'Teal Canyon',
      distanceMin: 0,
      skyTop: 0x081720,
      skyBottom: 0x0e2f3d,
      fogColor: 0x0c2531,
      trackColor: 0x1d3d4b,
      trackEdgeColor: 0x00f0ff,
      pillarColor: 0x112732,
      boosterColor: 0x00ffff,
    },
    {
      name: 'Golden Desert',
      distanceMin: 400,
      skyTop: 0x24111d,
      skyBottom: 0x481e30,
      fogColor: 0x361625,
      trackColor: 0xd4a034,
      trackEdgeColor: 0xfff076,
      pillarColor: 0x5c1c2e,
      boosterColor: 0xffe600,
    },
    {
      name: 'Crimson Gorge',
      distanceMin: 900,
      skyTop: 0x1a0614,
      skyBottom: 0x3d0b21,
      fogColor: 0x2c0717,
      trackColor: 0xd93856,
      trackEdgeColor: 0xff6b8b,
      pillarColor: 0x4c0f28,
      boosterColor: 0xff3366,
    },
    {
      name: 'Cyber Horizon',
      distanceMin: 1500,
      skyTop: 0x070617,
      skyBottom: 0x19143d,
      fogColor: 0x130e2f,
      trackColor: 0x6c5ce7,
      trackEdgeColor: 0x00ffff,
      pillarColor: 0x281958,
      boosterColor: 0x00e5ff,
    },
  ],

  // Jelly Skins
  JELLY_SKINS: [
    {
      id: 'bubblegum',
      name: 'Bubblegum',
      color: 0xff4d88,
      sideColor: 0xcc2960,
      topColor: 0xff7aa8,
      eyeColor: 0x220516,
      unlockCost: 0, // Free / default
    },
    {
      id: 'cyan-droplet',
      name: 'Cyan Drop',
      color: 0x00d2d3,
      sideColor: 0x01a3a4,
      topColor: 0x54e4e5,
      eyeColor: 0x0a2828,
      unlockCost: 30,
    },
    {
      id: 'lemon-cube',
      name: 'Lemon Cube',
      color: 0xfeca57,
      sideColor: 0xe19a16,
      topColor: 0xffdd77,
      eyeColor: 0x382200,
      unlockCost: 75,
    },
    {
      id: 'grape-cube',
      name: 'Grape Candy',
      color: 0x9b59b6,
      sideColor: 0x76388f,
      topColor: 0xba7fd3,
      eyeColor: 0x240833,
      unlockCost: 150,
    },
    {
      id: 'mint-cube',
      name: 'Emerald Mint',
      color: 0x1dd1a1,
      sideColor: 0x10ac84,
      topColor: 0x55e5c0,
      eyeColor: 0x062d22,
      unlockCost: 250,
    },
    {
      id: 'rainbow-cube',
      name: 'Rainbow Aura',
      color: 0xff6b6b,
      sideColor: 0xee5253,
      topColor: 0xff9f43,
      eyeColor: 0x1e152a,
      unlockCost: 400,
    },
    {
      id: 'golden-comet',
      name: 'Golden Comet',
      color: 0xf1c40f,
      sideColor: 0xd4ac0d,
      topColor: 0xf9e79f,
      eyeColor: 0x3d2b05,
      unlockCost: 600,
    },
    {
      id: 'void-phantom',
      name: 'Void Phantom',
      color: 0x8e44ad,
      sideColor: 0x2c0c3e,
      topColor: 0xa569bd,
      eyeColor: 0x07010d,
      unlockCost: 1000,
    },
  ],
} as const;

export type JellySkin = typeof GAME_CONFIG.JELLY_SKINS[number];
export type EnvironmentTheme = typeof GAME_CONFIG.THEMES[number];

