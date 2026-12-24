import type { GameStatId } from '@/lib/highScores';

export interface GameUiMeta {
  id: GameStatId;
  tagline: string;
  heroTag: string;
  controlsShort: string;
  controlsLines: string[];
  sessionInfo: string;
  hasDailyMode: boolean;
  scoreUnit: 'm' | 'pts' | 'stars';
  nextGameId: GameStatId;
}

export const GAME_UI_META: Record<GameStatId, GameUiMeta> = {
  wildhatch: {
    id: 'wildhatch', tagline: 'Your enemy creates your next monster.', heroTag: 'EVOLUTION STRATEGY',
    controlsShort: 'Card + lane · Catch with egg',
    controlsLines: ['Select a beast and a lane.', 'Arm the egg before a marked attack arrives.', 'Use the hatchling command.'],
    sessionInfo: '90 seconds · 30 stages', hasDailyMode: false, scoreUnit: 'stars', nextGameId: 'patang',
  },
  'wheelie-bloom': {
    id: 'wheelie-bloom',
    tagline: 'Clear the gaps. Stick the landing.',
    heroTag: 'NEW MOTORCYCLE ARCADE',
    controlsShort: 'D / → Gas · A / ← Brake · Release to land',
    controlsLines: [
      'Hold Gas (D or →) to accelerate. Brake (A or ←) slows the bike.',
      'Tap Nitro (N or Space) on the ground. Stunts refill your two charges.',
      'Link three stunts to activate Bloom for six seconds of double points and free nitro.',
      'In the air, Gas spins backward and Brake spins forward. Release both to level out.',
      'Before a fork, tap Skyway (W or ↑) or Low road (S or ↓). The skyway has longer jumps.',
      'Hold gas to the arrows to clear cargo. Slow to the posted speed to open red gates.',
      'After a crash, press R to retry from the last checkpoint. Press P or Escape to pause.',
      'In Classic, hold the screen, Space, W or ↑ to wheelie. Release to launch fireworks.',
    ],
    sessionInfo: 'Rooftop Rush · 60s Classic · Daily ride',
    hasDailyMode: true,
    scoreUnit: 'pts',
    nextGameId: 'clutch-master',
  },
  'clutch-master': {
    id: 'clutch-master',
    tagline: 'Feel the engine. Find the bite.',
    heroTag: 'NEW 3D DRIVING SIM',
    controlsShort: 'C Clutch · 1-5/N/R Gears · W/S',
    controlsLines: [
      'Hold C or slide CLUTCH down to disconnect the gearbox, shift cleanly into 1-5 / N / R, then ease smoothly through the amber Bite Zone',
      'Feather W / ArrowUp throttle (or drag GAS) around 1,500-2,000 RPM on launches and steep hill starts without stalling',
      'Press Space for Parking Brake, E for Engine Ignition, V to switch Chase / Hood / Cockpit cameras, and Escape to pause',
    ],
    sessionInfo: 'Academy, Hill Starts, Eco & Free Drive · 3D',
    hasDailyMode: false,
    scoreUnit: 'pts',
    nextGameId: 'slip-shatter',
  },
  'pop-cascade': {
    id: 'pop-cascade',
    tagline: 'Drop. Light Pegs. Tap to POP!',
    heroTag: 'NEW PACHINKO ROGUELIKE',
    controlsShort: 'Drag/Move to Aim · Tap/Space to POP',
    controlsLines: [
      'Mobile: Drag horizontally anywhere to aim, lift finger to drop, then tap the board mid-flight after 3+ pegs light up to POP',
      'Desktop: Move mouse and click to drop (or A/D / Arrows + Space), then click anywhere or press Space to detonate nearby lit pegs',
      'Reach the quota across 8 escalating rounds and draft stackable Relics between clears',
    ],
    sessionInfo: '8-Round Roguelike · Relics',
    hasDailyMode: false,
    scoreUnit: 'pts',
    nextGameId: 'neon-ricochet',
  },
  'slip-shatter': {
    id: 'slip-shatter',
    tagline: 'Slip the Seam. Shatter Both.',
    heroTag: 'NEW 3D CHAIN ARCADE',
    controlsShort: 'Mouse / WASD / Touch Drag',
    controlsLines: [
      'Move cleanly in any direction with mouse steering, WASD / Arrow keys, or relative touch drag',
      'Dive cleanly through the cyan seam between two red-orange spheres without touching either shell',
      'Narrower seams score Close & Perfect Snaps and blast flying shards to spark huge chain reactions',
    ],
    sessionInfo: 'Endless Survival · Instant WebGL2 3D',
    hasDailyMode: false,
    scoreUnit: 'pts',
    nextGameId: 'project-mender',
  },
  'project-mender': {
    id: 'project-mender',
    tagline: '3D Golden-Thread Adventure',
    heroTag: 'NEW 3D ADVENTURE',
    controlsShort: 'WASD / E Thread / F Pull',
    controlsLines: [
      'Move with WASD or Arrow keys (mobile left thumbstick) and jump with Space',
      'Press E (or tap the golden ring) to cast & release your elastic swinging thread',
      'Hold F to pull bridges or cage latches, Q to tie knots, and Enter to interact',
    ],
    sessionInfo: '2 Chapters · 3D WebGL Physics',
    hasDailyMode: false,
    scoreUnit: 'stars',
    nextGameId: 'gyroglide',
  },
  gyroglide: {
    id: 'gyroglide',
    tagline: 'Spin the Core. Rotate the Ship.',
    heroTag: 'NEW REACTION ARCADE',
    controlsShort: 'Drag Rotor / Arrows',
    controlsLines: [
      'Touch & Mouse: Drag the circular internal rotor CW to swing ship CCW (opposite torque)',
      'Keyboard: Press Arrow Left/A or Right/D to steer smoothly; P or Esc pauses anytime',
      'Goal: Align wings & dorsal fin with cyan tunnel gates across 50 levels, Daily & Endless runs',
    ],
    sessionInfo: '50 Levels · Daily + Endless',
    hasDailyMode: true,
    scoreUnit: 'stars',
    nextGameId: 'patang',
  },
  patang: {
    id: 'patang',
    tagline: 'Indian Kite Fighting Game',
    heroTag: 'UTTARAYAN',
    controlsShort: 'Drag to steer · E / Space',
    controlsLines: [
      'Drag on the sky or use WASD or arrows to turn and cross strings.',
      'Tap Kheench (Space) when the strings spark. Release between pulls.',
      'Hold Dheel (E) to slip a rival attack, then chase a falling kite to repair your string.',
    ],
    sessionInfo: 'Festival & Free Flight · Touch & Keys',
    hasDailyMode: false,
    scoreUnit: 'pts',
    nextGameId: 'tension',
  },
  tension: {
    id: 'tension',
    tagline: 'Catch. Stretch. Snap.',
    heroTag: 'NEW PHYSICS ARCADE',
    controlsShort: 'Catch & Pull Ribbon',
    controlsLines: [
      'Glide horizontally to position the elastic ribbon under falling balls',
      'Pull downward and sideways to stretch tension and preview your arc',
      'Release to snap into target rings, score bank shots & save missed balls',
    ],
    sessionInfo: '60s Precision · 3 Lives',
    hasDailyMode: false,
    scoreUnit: 'pts',
    nextGameId: 'jam-out',
  },
  'jam-out': {
    id: 'jam-out',
    tagline: 'Slide Block Arrow Puzzle',
    heroTag: 'NEW SLIDE PUZZLE',
    controlsShort: 'Tap Free Pieces / H Hint',
    controlsLines: [
      'Tap or Click any piece to slide it out in its arrow direction',
      'Chain clears within 1.3s to stack Combos (up to x5 multiplier)',
      'Press H for a free-piece hint, P / Esc to pause, M to mute',
    ],
    sessionInfo: 'Daily 9x12 + Quick Play',
    hasDailyMode: true,
    scoreUnit: 'pts',
    nextGameId: 'bendroom',
  },
  bendroom: {
    id: 'bendroom',
    tagline: 'Elastic Wall Physics Puzzle',
    heroTag: 'NEW PHYSICS PUZZLE',
    controlsShort: 'Drag Walls / Keys',
    controlsLines: [
      'Touch & Mouse: Drag any glowing chamber wall outward & release',
      'Keyboard: Arrow Keys / WASD pick wall, hold Space / Enter to fire',
      'Goal: Grab all 3 crystals to unlock & reach the portal under Par',
    ],
    sessionInfo: '50 Levels + Daily',
    hasDailyMode: true,
    scoreUnit: 'stars',
    nextGameId: 'void-feast',
  },
  'void-feast': {
    id: 'void-feast',
    tagline: 'Black Hole City Eater',
    heroTag: 'NEW CITY EATER',
    controlsShort: 'Touch / WASD',
    controlsLines: [
      'Desktop: Move mouse or use Arrow Keys / WASD',
      'Mobile: Drag thumb cleanly (hole shifts above finger)',
      'Goal: Swallow smaller objects, dodge red-core bombs',
    ],
    sessionInfo: '60s Daily + Free',
    hasDailyMode: true,
    scoreUnit: 'pts',
    nextGameId: 'neon-ricochet',
  },
  'neon-ricochet': {
    id: 'neon-ricochet',
    tagline: 'Brick Breaker & Ballz',
    heroTag: 'ARCADE SHOOTER',
    controlsShort: 'Drag & Release',
    controlsLines: [
      'Desktop & Mobile: Drag down or back to aim trajectory',
      'Bank orbs off walls & triangles for chained hits',
      'Speed toggle: Switch 1x / 2x / 3x mid-volley',
    ],
    sessionInfo: '20-Wave Daily + Endless',
    hasDailyMode: true,
    scoreUnit: 'pts',
    nextGameId: 'belt-sort',
  },
  'belt-sort': {
    id: 'belt-sort',
    tagline: 'Fast Shape Sorter',
    heroTag: 'REFLEX FACTORY',
    controlsShort: 'Tap / 1-4 Keys',
    controlsLines: [
      'Mobile: Tap the matching colored shape bin at bottom',
      'Desktop: Press keys 1–4 or A / S / D / F',
      'Golden shapes go anywhere; ice stars trigger Slow-Mo',
    ],
    sessionInfo: 'Daily Run + Endless',
    hasDailyMode: true,
    scoreUnit: 'pts',
    nextGameId: 'jelly-bounce',
  },
  'jelly-bounce': {
    id: 'jelly-bounce',
    tagline: '3D Endless Runner',
    heroTag: '3D RUNNER HIT',
    controlsShort: 'Swipe / Arrows',
    controlsLines: [
      'Desktop: Left / Right Arrow Keys or A / D, Space to Jump',
      'Mobile: Swipe Left / Right between runway lanes',
      'Hit cyan chevron speed pads & grab floating diamonds',
    ],
    sessionInfo: 'Endless 3D Run',
    hasDailyMode: false,
    scoreUnit: 'm',
    nextGameId: 'quick-tap',
  },
  'cupcake-2048': {
    id: 'cupcake-2048',
    tagline: '2048 Dessert Merge',
    heroTag: 'SWEET MERGE PUZZLE',
    controlsShort: 'Swipe / Arrows',
    controlsLines: [
      'Desktop: Arrow Keys, WASD, or mouse drag to slide board',
      'Mobile: Swipe up, down, left, or right anywhere',
      'Tip: Press Z / U or tap Undo using collected diamonds',
    ],
    sessionInfo: 'Endless Strategy',
    hasDailyMode: false,
    scoreUnit: 'pts',
    nextGameId: '2048-puzzle',
  },
  '2048-puzzle': {
    id: '2048-puzzle',
    tagline: 'Classic Number Merge',
    heroTag: 'CLASSIC STRATEGY',
    controlsShort: 'Swipe / Arrows',
    controlsLines: [
      'Desktop: Arrow Keys, WASD, or click-drag tiles',
      'Mobile: Swipe any direction across the 4x4 grid',
      'Reach the 2048 Fusion tile & spend diamonds on Undo',
    ],
    sessionInfo: 'Endless Strategy',
    hasDailyMode: false,
    scoreUnit: 'pts',
    nextGameId: 'color-zen',
  },
  'color-zen': {
    id: 'color-zen',
    tagline: '10x10 Block Puzzle',
    heroTag: 'NO-TIMER RELAXING',
    controlsShort: 'Drag & Drop',
    controlsLines: [
      'Desktop & Mobile: Drag blocks cleanly onto the 10x10 board',
      'Clear full rows or columns for multi-line combos',
      'Zero timer pressure — use Reroll when hands get tight',
    ],
    sessionInfo: 'Untimed Zen',
    hasDailyMode: false,
    scoreUnit: 'pts',
    nextGameId: 'cupcake-2048',
  },
  'quick-tap': {
    id: 'quick-tap',
    tagline: '1-Tap Rhythm Flyer',
    heroTag: '1-TAP REFLEX',
    controlsShort: 'Tap / Space',
    controlsLines: [
      'Desktop: Click mouse, Spacebar, or Up Arrow to pulse upward',
      'Mobile: Tap anywhere on screen for smooth thrust',
      'Thread neon gates closely for near-miss diamond combos',
    ],
    sessionInfo: 'Endless Arcade',
    hasDailyMode: false,
    scoreUnit: 'pts',
    nextGameId: 'void-feast',
  },
};

export function getGameUiMeta(gameId: string): GameUiMeta | undefined {
  return GAME_UI_META[gameId as GameStatId];
}

// Games that persist level, chapter, or lesson progression and can genuinely resume where left off
const RESUME_CAPABLE_GAME_IDS = new Set<string>([
  'wildhatch',
  'project-mender',
  'bendroom',
  'gyroglide',
  'patang',
  'clutch-master',
]);

export function supportsProgressResume(gameId: string): boolean {
  return RESUME_CAPABLE_GAME_IDS.has(gameId);
}
