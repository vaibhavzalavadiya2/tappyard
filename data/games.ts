export type GameCategory = 'Arcade' | 'Puzzle' | 'Relaxing' | 'Casual';

export type GameSourceType = 'owned' | 'embed' | 'external';

export interface GameItem {
  id: string;
  title: string;
  description: string;
  category: GameCategory;
  secondaryCategories?: GameCategory[];
  thumbnail: string;
  route: string;
  sourceType: GameSourceType;
  embedUrl?: string;
  externalUrl?: string;
  featured?: boolean;
  tags: string[];
  badge?: string;
  accentColor?: string;
  updatedAt: string; // ISO date string used for real sitemap lastmod
  guidesHref?: string;
  gamesLikeHref?: string;
  noindex?: boolean;
}

export const GAME_CATEGORIES: GameCategory[] = ['Arcade', 'Puzzle', 'Relaxing', 'Casual'];

export const GAMES_CATALOGUE: GameItem[] = [
  {
    id: 'wildhatch', title: 'WILDHATCH', category: 'Arcade',
    description: 'Catch an enemy attack to hatch a permanent hybrid. Fight across three lanes, collect 36 evolutions and challenge five bosses in WILDHATCH.',
    thumbnail: 'wildhatch', route: '/games/wildhatch', sourceType: 'owned',
    tags: ['Strategy', 'Evolution', 'Monsters', 'Lane battles'], accentColor: '#ffc247',
    updatedAt: '2026-12-23T19:00:00+05:30',
  },
  {
    id: 'jelly-bounce',
    title: 'Jump Jelly Jump!',
    description:
      'Play Jump Jelly Jump! free in your browser. Sprint along suspended runways, collect cyan diamonds, and hit chevron speed pads to leap endless chasms.',
    category: 'Arcade',
    thumbnail: 'jelly-bounce',
    route: '/games/jelly-bounce',
    sourceType: 'owned',
    featured: true,
    tags: ['3D Runner', 'Arcade', 'Endless Runner', 'Speed Pads'],
    badge: 'Original',
    accentColor: '#00f0ff',
    updatedAt: '2026-11-22T11:49:04+05:30',
    gamesLikeHref: '/games-like/3d-runner-games',
  },
  {
    id: 'belt-sort',
    title: 'Conveyor Sort Rush',
    description:
      'Play one of the fastest free color sorting games and goods sorting puzzles online! Sort moving shapes into bins, chain x2 Perfect Zones & beat Daily Runs.',
    category: 'Casual',
    thumbnail: 'belt-sort',
    route: '/games/belt-sort',
    sourceType: 'owned',
    featured: true,
    tags: ['Sorting Games', 'Color Sorting Game', 'Goods Sorting', 'Sort Games', 'Daily Challenge'],
    badge: 'Original',
    accentColor: '#2f6bff',
    updatedAt: '2026-12-01T20:30:00+05:30',
    guidesHref: '/guides/conveyor-sort-tips',
    gamesLikeHref: '/games-like/conveyor-sort',
  },
  {
    id: '2048-puzzle',
    title: '2048 Neon Fusion',
    description:
      'Play 2048 Neon Fusion free online. Slide glowing number tiles across a 4x4 grid, trigger harmonic merge chimes, use diamond undos, and reach 2048.',
    category: 'Puzzle',
    thumbnail: '2048-puzzle',
    route: '/games/2048-puzzle',
    sourceType: 'owned',
    featured: true,
    tags: ['2048 Game', 'Puzzle', 'Math Strategy', 'Sliding Tiles'],
    badge: 'Original',
    accentColor: '#f59e0b',
    updatedAt: '2026-11-22T11:40:02+05:30',
    guidesHref: '/guides/2048-strategy',
    gamesLikeHref: '/games-like/2048',
  },
  {
    id: 'color-zen',
    title: 'Block Grid Zen',
    description:
      'Play Block Grid Zen free in your browser. Drag geometric polyomino blocks onto a calming 10x10 grid, clear full rows and columns, and relax without timers.',
    category: 'Relaxing',
    thumbnail: 'color-zen',
    route: '/games/color-zen',
    sourceType: 'owned',
    featured: true,
    tags: ['Block Puzzle', '10x10 Grid', 'Relaxing Games', 'Spatial Puzzle'],
    badge: 'Original',
    accentColor: '#14b8a6',
    updatedAt: '2026-11-22T09:40:23+05:30',
    gamesLikeHref: '/games-like/block-blast',
  },
  {
    id: 'quick-tap',
    title: 'Cyber Dash',
    description:
      'Play Cyber Dash free online. Tap to pilot a neon flyer through pulsing laser gates, graze edges for bonus diamonds, and activate plasma revive shields.',
    category: 'Casual',
    thumbnail: 'quick-tap',
    route: '/games/quick-tap',
    sourceType: 'owned',
    featured: true,
    tags: ['1-Tap Game', 'Neon Runner', 'Reflex Game', 'Rhythm Flight'],
    badge: 'Original',
    accentColor: '#a855f7',
    updatedAt: '2026-11-21T12:40:50+05:30',
    gamesLikeHref: '/games-like/flappy-bird',
  },
  {
    id: 'cupcake-2048',
    title: 'Cupcake 2048',
    description:
      'Play Cupcake 2048 free online in your browser. Merge sweet dessert tiles to reach the 2048 Diamond Crown Cupcake with diamond undo support.',
    category: 'Puzzle',
    thumbnail: 'cupcake-2048',
    route: '/games/cupcake-2048',
    sourceType: 'owned',
    featured: true,
    tags: ['Cupcake 2048', '2048 Cupcakes', 'Puzzle', 'Merge Game'],
    accentColor: '#ec4899',
    updatedAt: '2026-12-11T18:55:00+05:30',
    guidesHref: '/guides/cupcake-2048-strategy',
    gamesLikeHref: '/games-like/2048',
  },
  {
    id: 'neon-ricochet',
    title: 'Neon Ricochet',
    description:
      'Play brick breaker online! Aim Ballz orb cascades off walls & 45-degree triangles, blast 3x3 bombs & lasers, and clear 20-wave Daily Runs.',
    category: 'Arcade',
    thumbnail: 'neon-ricochet',
    route: '/games/neon-ricochet',
    sourceType: 'owned',
    featured: true,
    tags: ['Brick Breaker Online', 'Ballz Online', 'Arcade Game Shooter', 'Daily Challenge'],
    accentColor: '#22d3ee',
    updatedAt: '2026-12-01T20:30:00+05:30',
    guidesHref: '/guides/brick-breaker-tips',
    gamesLikeHref: '/games-like/brick-breaker',
  },
  {
    id: 'void-feast',
    title: 'Void Feast',
    description:
      'Play a fast black hole game online! Steer your growing sinkhole simulator, swallow gems, houses & towers, build x5 chains, and dodge bombs in Daily Runs.',
    category: 'Arcade',
    thumbnail: 'void-feast',
    route: '/games/void-feast',
    sourceType: 'owned',
    featured: true,
    tags: ['Black Hole Game', 'Hole Simulator', 'Hole Game Online', 'Daily Challenge'],
    badge: 'Original',
    accentColor: '#38bdf8',
    updatedAt: '2026-12-01T20:30:00+05:30',
    guidesHref: '/games-like/hole-io',
    gamesLikeHref: '/games-like/hole-io',
  },
  {
    id: 'bendroom',
    title: 'BENDROOM',
    description:
      "Free physics games & marble ball bounce puzzle online! Stretch glowing elastic walls to launch waves, grab 3 crystals & beat 50 handcrafted levels.",
    category: 'Puzzle',
    thumbnail: 'bendroom',
    route: '/games/bendroom',
    sourceType: 'owned',
    featured: true,
    tags: ['Physics Games', 'Ball Bounce Game', 'Marble Game', 'Physics Puzzle Games'],
    badge: 'NEW',
    accentColor: '#30DDF4',
    updatedAt: '2026-12-01T20:30:00+05:30',
  },
  {
    id: 'jam-out',
    title: 'Jam Out',
    description:
      'Tap sliding arrow blocks in clear order! Play a snappy free slide puzzle game online with 9x12 Daily Puzzles, 1.3s combo chains & endless Quick Play.',
    category: 'Puzzle',
    secondaryCategories: ['Arcade'],
    thumbnail: 'jam-out',
    route: '/games/jam-out',
    sourceType: 'owned',
    featured: true,
    tags: ['Slide Puzzle Game', 'Slide Puzzle Online', 'Block Slide', 'Sliding Puzzle Game', 'Arcade', 'Daily Challenge'],
    badge: 'NEW',
    accentColor: '#ffd23f',
    updatedAt: '2026-12-02T19:00:00+05:30',
    guidesHref: '/guides/jam-out-tips',
  },
  {
    id: 'tension',
    title: 'TENSION',
    description:
      'Play a free ball bounce game & slingshot physics game online! Catch falling balls on an elastic ribbon, stretch to aim arcs & hit moving target rings.',
    category: 'Arcade',
    secondaryCategories: ['Puzzle'],
    thumbnail: 'tension',
    route: '/games/tension',
    sourceType: 'owned',
    featured: true,
    tags: ['Physics Games', 'Ball Bounce Game', 'Slingshot Games', 'Puzzle Physics Games', 'Bounce Ball Game'],
    badge: 'NEW',
    accentColor: '#A78BFA',
    updatedAt: '2026-12-04T19:00:00+05:30',
  },
  {
    id: 'patang',
    title: 'Patang',
    description:
      'Play Patang, a free Indian kite fighting game online. Cross strings over Ahmedabad, cut rival kites in Festival or practice turns in Free Flight.',
    category: 'Arcade',
    secondaryCategories: ['Casual'],
    thumbnail: 'patang',
    route: '/games/patang',
    sourceType: 'owned',
    featured: true,
    tags: [
      'Patang Game',
      'Kite Fighting Game',
      'Indian Kite Flying Game',
      'Uttarayan Game',
      'Kai Po Che',
    ],
    badge: 'NEW',
    accentColor: '#e4572e',
    updatedAt: '2026-12-05T09:30:00+05:30',
    guidesHref: '/guides/patang-kite-fighting-tips',
  },
  {
    id: 'gyroglide',
    title: 'GYROGLIDE',
    description:
      'Play GYROGLIDE free in your browser! Spin the spacecraft internal rotor to rotate in opposite torque, thread cyan space tunnel gates & beat 50 levels.',
    category: 'Arcade',
    secondaryCategories: ['Casual'],
    thumbnail: 'gyroglide',
    route: '/games/gyroglide',
    sourceType: 'owned',
    featured: true,
    tags: [
      'Space Tunnel Game',
      'Rotation Arcade Game',
      'Reaction Wheel Physics',
      'Skill Arcade',
      'Daily Challenge',
    ],
    badge: 'NEW',
    accentColor: '#32C7F4',
    updatedAt: '2026-12-05T14:00:00+05:30',
  },
  {
    id: 'project-mender',
    title: 'Project Mender',
    description:
      'Play Project Mender: The Last Thread free online! Swing across 3D floating islands with a golden elastic thread, mend bridges & revive the grove.',
    category: 'Arcade',
    secondaryCategories: ['Puzzle'],
    thumbnail: 'project-mender',
    route: '/games/project-mender',
    sourceType: 'owned',
    featured: true,
    tags: [
      '3D Adventure',
      'Rope Swing Physics',
      'Puzzle Platformer',
      'Browser 3D Game',
      'Story Chapters',
    ],
    badge: 'NEW',
    accentColor: '#efbb66',
    updatedAt: '2026-12-05T13:15:00+05:30',
  },
  {
    id: 'slip-shatter',
    title: 'Slip Shatter',
    description:
      'Play Slip Shatter free in your browser! Thread tight gaps between glowing red-orange spheres, shatter 3D glass hazards & ignite explosive chain reactions.',
    category: 'Arcade',
    secondaryCategories: ['Casual'],
    thumbnail: 'slip-shatter',
    route: '/games/slip-shatter',
    sourceType: 'owned',
    featured: true,
    tags: [
      'Chain Reaction Game',
      'Precision Arcade',
      'Dodge Arena',
      '3D Glass Shatter',
      'Skill Survival',
    ],
    badge: 'NEW',
    accentColor: '#5bff38',
    updatedAt: '2026-12-08T19:30:00+05:30',
  },
  {
    id: 'clutch-master',
    title: 'Clutch Master',
    description:
      'Play Clutch Master free online! Master realistic manual clutch bite points, H-pattern shifting, rev matching & steep hill starts in 3D.',
    category: 'Arcade',
    secondaryCategories: ['Casual'],
    thumbnail: 'clutch-master',
    route: '/games/clutch-master',
    sourceType: 'owned',
    featured: true,
    tags: [
      'Manual Car Driving Simulator',
      'Clutch Control',
      'Gear Shifting Game',
      'Hill Start Simulator',
      '3D Driving Sim',
    ],
    badge: 'NEW',
    accentColor: '#ffb547',
    updatedAt: '2026-12-12T08:30:00+05:30',
  },
  {
    id: 'pop-cascade',
    title: 'Pop Cascade',
    description:
      'Play Pop Cascade free online! Drop glowing gumballs, light pegs, tap mid-flight to trigger chain pops & draft stackable relics across 8 rounds.',
    category: 'Arcade',
    secondaryCategories: ['Puzzle'],
    thumbnail: 'pop-cascade',
    route: '/games/pop-cascade',
    sourceType: 'owned',
    featured: true,
    tags: [
      'Pachinko Roguelike',
      'Chain Reaction',
      'Pinball Peg Game',
      'Combo Strategy',
      'Arcade Browser Game',
    ],
    badge: 'NEW',
    accentColor: '#ff5fc8',
    updatedAt: '2026-12-17T18:30:00+05:30',
  },
  {
    id: 'wheelie-bloom',
    title: 'Wheelie Bloom',
    description:
      'Perform motorcycle wheelies, launch colorful fireworks and trigger huge star chain reactions in this free online arcade bike game—no download.',
    category: 'Arcade',
    secondaryCategories: ['Casual'],
    thumbnail: 'wheelie-bloom',
    route: '/games/wheelie-bloom',
    sourceType: 'owned',
    featured: true,
    tags: [
      'Motorcycle Game',
      'Wheelie Stunt',
      'Fireworks Chain Reaction',
      'Precision Timing',
      'Arcade Browser Game',
    ],
    badge: 'NEW',
    accentColor: '#ffd34e',
    updatedAt: '2026-12-19T10:30:00+05:30',
  },
];

export function getFeaturedGames(): GameItem[] {
  return GAMES_CATALOGUE.filter((g) => g.featured);
}

export function getGameById(id: string): GameItem | undefined {
  return GAMES_CATALOGUE.find((g) => g.id === id);
}

export function getGamesByCategory(category: GameCategory | 'All'): GameItem[] {
  if (category === 'All') return GAMES_CATALOGUE;
  return GAMES_CATALOGUE.filter(
    (g) => g.category === category || Boolean(g.secondaryCategories?.includes(category))
  );
}

export function searchGames(query: string, category: GameCategory | 'All' = 'All'): GameItem[] {
  const q = query.trim().toLowerCase();
  const list = getGamesByCategory(category);

  if (!q) return list;

  return list.filter(
    (g) =>
      g.title.toLowerCase().includes(q) ||
      g.description.toLowerCase().includes(q) ||
      g.category.toLowerCase().includes(q) ||
      g.tags.some((t) => t.toLowerCase().includes(q))
  );
}
