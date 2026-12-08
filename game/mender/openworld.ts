import type { Crossing, Solid, V3 } from './level';

export interface OpenSparkSpec {
  id: string;
  label: string;
  pos: V3;
  wing: 'hub' | 'north' | 'east' | 'west' | 'south' | 'peak';
}

export interface OpenBeaconSpec {
  id: 'north' | 'east' | 'west' | 'south';
  name: string;
  wingName: string;
  pos: V3;
  color: number;
  message: string;
}

export interface OpenLoreSpec {
  id: 'botanist' | 'waterkeeper' | 'astronomer' | 'villagers';
  title: string;
  pos: V3;
  quote: string;
}

const solids: Solid[] = [];
const pushSolid = (s: Solid): number => {
  solids.push(s);
  return solids.length - 1;
};

// 0: Central Workshop Plaza
const HUB_IDX = pushSolid({ center: [0, -1.5, 0], size: [12.0, 3.0, 12.0], material: 'island' });
pushSolid({ center: [-4.1, 0.75, -4.1], size: [2.1, 1.5, 2.1], material: 'stone' }); // Workshop cottage
pushSolid({ center: [-3.8, 0.35, 3.8], size: [1.7, 0.7, 1.7], material: 'stone' }); // Sun Loom Compass Plinth (SW Plaza)

// North Wing (-Z): Whispering Glade -> Mossy Sanctuary Branch & Seed Conservatory
const N1_IDX = pushSolid({ center: [0, -1.5, -18.5], size: [9.2, 3.0, 9.0], material: 'island' });
const NW_IDX = pushSolid({ center: [-13.5, -1.5, -21.0], size: [6.8, 3.0, 6.8], material: 'island' });
const N2_IDX = pushSolid({ center: [0, -1.5, -37.0], size: [10.0, 3.0, 10.0], material: 'island' });
pushSolid({ center: [3.4, 2.9, -10.0], size: [0.66, 6.2, 0.76], material: 'stone' });
pushSolid({ center: [1.7, 5.85, -10.0], size: [3.9, 0.4, 0.44], material: 'beam' });
pushSolid({ center: [3.4, 2.9, -27.5], size: [0.66, 6.2, 0.76], material: 'stone' });
pushSolid({ center: [1.7, 5.95, -27.5], size: [3.9, 0.4, 0.44], material: 'beam' });
pushSolid({ center: [-7.5, 2.9, -16.2], size: [0.64, 6.2, 0.74], material: 'stone' });
pushSolid({ center: [-7.5, 5.85, -17.85], size: [0.44, 0.4, 3.8], material: 'beam' });
pushSolid({ center: [-3.2, 0.7, -36.5], size: [1.05, 1.4, 0.95], material: 'stone' }); // North Lore Obelisk
pushSolid({ center: [0, 0.5, -39.2], size: [1.6, 1.0, 1.6], material: 'stone' }); // North Beacon Plinth

// East Wing (+X): Mill Turbine Deck -> Cascade Aqueduct Plaza
const E1_IDX = pushSolid({ center: [18.5, -1.5, 0], size: [9.0, 3.0, 9.2], material: 'island' });
const E2_IDX = pushSolid({ center: [36.5, -1.35, 0], size: [10.0, 3.0, 10.2], material: 'island' });
pushSolid({ center: [10.0, 2.9, -3.4], size: [0.76, 6.2, 0.66], material: 'stone' });
pushSolid({ center: [10.0, 5.85, -1.7], size: [0.44, 0.4, 3.9], material: 'beam' });
pushSolid({ center: [27.25, 2.9, -3.4], size: [0.76, 6.2, 0.66], material: 'stone' });
pushSolid({ center: [27.25, 5.95, -1.7], size: [0.44, 0.4, 3.9], material: 'beam' });
pushSolid({ center: [36.0, 0.85, 3.4], size: [1.05, 1.4, 0.95], material: 'stone' }); // East Lore Obelisk
pushSolid({ center: [39.0, 0.65, 0], size: [1.6, 1.0, 1.6], material: 'stone' }); // East Beacon Plinth

// West Wing (-X): Lantern Shoal -> Astronomer's Watchtower
const W1_IDX = pushSolid({ center: [-18.5, -1.5, 0], size: [9.0, 3.0, 9.2], material: 'island' });
const W2_IDX = pushSolid({ center: [-36.5, -1.2, 0], size: [10.0, 3.0, 10.2], material: 'island' });
pushSolid({ center: [-36.5, 0.7, 3.3], size: [3.4, 0.8, 3.4], material: 'stone' }); // Stepped Lookout Tower (+1.1m Y)
pushSolid({ center: [-10.0, 2.9, -3.4], size: [0.66, 6.2, 0.72], material: 'stone' });
pushSolid({ center: [-10.0, 2.9, 3.4], size: [0.66, 6.2, 0.72], material: 'stone' });
pushSolid({ center: [-10.0, 5.85, 0], size: [0.48, 0.42, 7.2], material: 'beam' }); // Horizontal Moving Gantry Track
pushSolid({ center: [-27.25, 2.9, -3.4], size: [0.76, 6.2, 0.66], material: 'stone' });
pushSolid({ center: [-27.25, 6.05, -1.7], size: [0.44, 0.4, 3.9], material: 'beam' });
pushSolid({ center: [-36.5, 1.0, -3.4], size: [1.05, 1.4, 0.95], material: 'stone' }); // West Lore Obelisk
pushSolid({ center: [-39.0, 0.8, 0], size: [1.6, 1.0, 1.6], material: 'stone' }); // West Beacon Plinth

// South Wing (+Z): Sunlit Harbor Pier -> Haven Courtyard
const S1_IDX = pushSolid({ center: [0, -1.5, 18.5], size: [9.2, 3.0, 9.0], material: 'island' });
const S2_IDX = pushSolid({ center: [0, -1.35, 36.5], size: [10.4, 3.0, 10.0], material: 'island' });
pushSolid({ center: [3.4, 2.9, 10.0], size: [0.66, 6.2, 0.76], material: 'stone' });
pushSolid({ center: [1.7, 5.85, 10.0], size: [3.9, 0.4, 0.44], material: 'beam' });
pushSolid({ center: [3.4, 2.9, 27.25], size: [0.66, 6.2, 0.76], material: 'stone' });
pushSolid({ center: [1.7, 5.95, 27.25], size: [3.9, 0.4, 0.44], material: 'beam' });
pushSolid({ center: [3.4, 0.85, 36.0], size: [1.05, 1.4, 0.95], material: 'stone' }); // South Lore Obelisk
pushSolid({ center: [0, 0.65, 39.0], size: [1.6, 1.0, 1.6], material: 'stone' }); // South Beacon Plinth

// High Secret: Sun Spire Crown (NE Diagonal High Plateau, top Y = +1.2)
const PEAK_IDX = pushSolid({ center: [18.5, -0.3, -18.5], size: [8.4, 3.0, 8.4], material: 'island' });
pushSolid({ center: [10.0, 3.2, -21.8], size: [0.7, 6.6, 0.66], material: 'stone' });
pushSolid({ center: [10.0, 6.4, -20.15], size: [0.44, 0.4, 3.8], material: 'beam' });
pushSolid({ center: [21.8, 3.2, -10.0], size: [0.66, 6.6, 0.7], material: 'stone' });
pushSolid({ center: [20.15, 6.4, -10.0], size: [3.8, 0.4, 0.44], material: 'beam' });

export const OPEN_SPARKS: OpenSparkSpec[] = [
  { id: 'spark-hub', label: 'Workshop Overlook Spark', pos: [4.2, 0.65, -4.2], wing: 'hub' },
  { id: 'spark-n1', label: 'Glade Canopy Spark', pos: [-3.1, 0.65, -20.5], wing: 'north' },
  { id: 'spark-nw', label: 'Mossy Bough Spark', pos: [-13.5, 0.65, -21.0], wing: 'north' },
  { id: 'spark-n2', label: 'Conservatory Bloom Spark', pos: [3.6, 0.65, -38.5], wing: 'north' },
  { id: 'spark-e1', label: 'Turbine Crest Spark', pos: [18.5, 0.65, 3.4], wing: 'east' },
  { id: 'spark-e2', label: 'Aqueduct Mist Spark', pos: [40.0, 0.8, -3.8], wing: 'east' },
  { id: 'spark-w1', label: 'Shoal Lantern Spark', pos: [-18.5, 0.65, -3.3], wing: 'west' },
  { id: 'spark-w2', label: 'Astronomer Tower Spark', pos: [-36.5, 1.75, 3.3], wing: 'west' },
  { id: 'spark-s1', label: 'Sunlit Pier Spark', pos: [-3.2, 0.65, 18.5], wing: 'south' },
  { id: 'spark-peak', label: 'Crown of Aeral Spark', pos: [18.5, 1.85, -18.5], wing: 'peak' },
];

export const OPEN_BEACONS: OpenBeaconSpec[] = [
  {
    id: 'north',
    name: 'Verdant Grove Beacon',
    wingName: 'North Grove',
    pos: [0, 0, -39.2],
    color: 0x6ba368,
    message: 'Verdant Grove Beacon woven! Roots & sunlit vines arch toward the Workshop Spire.',
  },
  {
    id: 'east',
    name: 'Cascade Mill Beacon',
    wingName: 'East Millworks',
    pos: [39.0, 0.15, 0],
    color: 0x5be7ff,
    message: 'Cascade Mill Beacon awakened! Fresh aqueduct spray chimes across the eastern sky.',
  },
  {
    id: 'west',
    name: 'Skywind Watchtower Beacon',
    wingName: 'West Watchtower',
    pos: [-39.0, 0.3, 0],
    color: 0x93c5fd,
    message: 'Skywind Beacon harmonized! The swaying West gantry calms into gentle stillness.',
  },
  {
    id: 'south',
    name: 'Haven Harbor Beacon',
    wingName: 'South Haven',
    pos: [0, 0.15, 39.0],
    color: 0xfbbf24,
    message: 'Haven Harbor Beacon lit! Lantern songs ring out across every restored island.',
  },
];

export const OPEN_LORE_STONES: OpenLoreSpec[] = [
  {
    id: 'botanist',
    title: "Botanist's Note",
    pos: [-3.2, 0, -36.5],
    quote: 'Seedkeeper Lira: "The new threads bend with every trade wind—shoots from the Heart-Tree are blooming on every porch!"',
  },
  {
    id: 'waterkeeper',
    title: "Waterkeeper's Log",
    pos: [36.0, 0.15, 3.4],
    quote: 'Master Miller Orin: "No locked gates anymore. When east rains swell, excess aqueduct pressure flows west instead of snapping!"',
  },
  {
    id: 'astronomer',
    title: "Keeper's New Promise",
    pos: [-36.5, 0.3, -3.4],
    quote: 'The Keeper: "For ages I feared distance. Watching your islands sway together taught me that flexibility is truer closeness."',
  },
  {
    id: 'villagers',
    title: 'Harbor Reunion Toast',
    pos: [3.4, 0.15, 36.0],
    quote: 'Pip & the Harbor Chorus: "Lanterns lit from cliff to spire—no one across Aeral travels alone anymore!"',
  },
];

export const openObjects = {
  hubHeart: [-3.8, 0.35, 3.8] as V3,
  hinge: [0, 0, -32.0] as V3,
  span: 9.0,
  socketZ: -23.0,
  vineDeck: { center: [0, -0.22, -27.5], size: [4.6, 0.44, 9.2], material: 'beam' } satisfies Solid,
  movingAnchorIndex: 5,
  anchors: [
    [0, 5.25, -10.0] as V3, // 0: Hub <-> N1
    [0, 5.35, -27.5] as V3, // 1: N1 <-> N2
    [-7.5, 5.25, -19.5] as V3, // 2: N1 <-> NW Branch
    [10.0, 5.25, 0] as V3, // 3: Hub <-> E1
    [27.25, 5.35, 0] as V3, // 4: E1 <-> E2
    [-10.0, 5.25, 0] as V3, // 5: Hub <-> W1 (moving until West beacon lit)
    [-27.25, 5.45, 0] as V3, // 6: W1 <-> W2
    [0, 5.25, 10.0] as V3, // 7: Hub <-> S1
    [0, 5.35, 27.25] as V3, // 8: S1 <-> S2
    [10.0, 5.75, -18.5] as V3, // 9: N1 <-> Sun Spire Peak
    [18.5, 5.75, -10.0] as V3, // 10: E1 <-> Sun Spire Peak
  ],
};

export function movingOpenAnchor(base: V3, index: number, elapsed: number, westCalmed: boolean): V3 {
  if (index !== openObjects.movingAnchorIndex || westCalmed) return base;
  return [base[0], base[1], base[2] + 1.15 * Math.sin(elapsed * 1.4)];
}

export const aeralArchipelago: Crossing = {
  id: 'aeral-archipelago/open-world',
  chapterId: 7,
  solids,
  anchor: openObjects.anchors[0],
  anchors: openObjects.anchors,
  hinge: openObjects.hinge,
  span: openObjects.span,
  socketZ: openObjects.socketZ,
  deck: openObjects.vineDeck,
  shrine: openObjects.hubHeart,
  checkpoints: [
    { id: 'workshop-hub', feet: [0, 0, 3.2], platform: HUB_IDX },
    { id: 'whispering-glade', feet: [0, 0, -16.5], platform: N1_IDX },
    { id: 'mossy-bough', feet: [-13.5, 0, -21.0], platform: NW_IDX },
    { id: 'seed-conservatory', feet: [0, 0, -34.2], platform: N2_IDX },
    { id: 'turbine-deck', feet: [16.5, 0, 0], platform: E1_IDX },
    { id: 'cascade-mill', feet: [34.0, 0.15, 0], platform: E2_IDX },
    { id: 'lantern-shoal', feet: [-16.5, 0, 0], platform: W1_IDX },
    { id: 'watchtower', feet: [-34.0, 0.3, 0], platform: W2_IDX },
    { id: 'sunlit-pier', feet: [0, 0, 16.5], platform: S1_IDX },
    { id: 'haven-courtyard', feet: [0, 0.15, 34.0], platform: S2_IDX },
    { id: 'sun-spire-peak', feet: [18.5, 1.2, -18.5], platform: PEAK_IDX },
  ],
};
