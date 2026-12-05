import type { Crossing, Solid, V3 } from './level';

/**
 * Chapter 2: The Whispering Grove
 * Mechanics from Master GDD Section 2 & Phase 4:
 *   1. Hollow Roots -> Two-anchor Chain Swing onto Bramble Terrace
 *   2. Bramble Terrace -> Keeper Memory Stone + pull & tie Living Bough across chasm to Hollow Heart
 *   3. Hollow Heart -> Bond Seed of Light -> Final Canopy Chain Swing -> Plant at Heart-Tree Sanctuary
 */
export const groveObjects = {
  hinge: [0, -0.1, -23.5] as V3,
  span: 6.2,
  socketZ: -17.3,
  boughDeck: { center: [0, -0.22, -20.4], size: [4.8, 0.44, 6.4], material: 'beam' } satisfies Solid,
  memoryStone: [-2.75, 0, -12.6] as V3,
  seedPedestal: [-2.25, 0, -27.8] as V3,
  shrine: [0, -0.15, -50.5] as V3,
  anchors: [
    [0, 5.1, -1.1] as V3,
    [0, 5.15, -6.0] as V3,
    [0, 5.1, -34.8] as V3,
    [0, 5.15, -39.2] as V3,
  ],
};

export const whisperingGrove: Crossing = {
  id: 'whispering-grove/slice',
  chapterId: 2,
  solids: [
    // 0: Hollow Roots Ledge
    { center: [0, -1.5, 6], size: [8.2, 3, 9], material: 'island' },
    // 1: Bramble Terrace
    { center: [0, -1.5, -13], size: [8.4, 3, 9], material: 'island' },
    // 2: Hollow Roots Anchor Arch 1 (pillar right + overhead crossbeam clear above swing arc)
    { center: [3.2, 2.9, -1.1], size: [0.68, 6.2, 0.8], material: 'stone' },
    { center: [1.6, 5.8, -1.1], size: [3.8, 0.42, 0.45], material: 'beam' },
    // 4: Root Gorge Anchor Arch 2
    { center: [-3.2, 2.9, -6.0], size: [0.68, 6.2, 0.8], material: 'stone' },
    { center: [-1.6, 5.85, -6.0], size: [3.8, 0.42, 0.45], material: 'beam' },
    // 6: Keeper Memory Obelisk on Bramble Terrace
    { center: [-2.75, 0.72, -12.6], size: [1.1, 1.44, 0.95], material: 'stone' },
    // 7: Hollow Heart Island
    { center: [0, -1.5, -28], size: [8.6, 3, 9], material: 'island' },
    // 8: Seed of Light Pedestal plinth
    { center: [-2.25, 0.42, -27.8], size: [1.35, 0.84, 1.35], material: 'stone' },
    // 9: Canopy Crossing Anchor Arch 3
    { center: [3.3, 2.9, -34.8], size: [0.68, 6.2, 0.8], material: 'stone' },
    { center: [1.65, 5.8, -34.8], size: [3.8, 0.42, 0.45], material: 'beam' },
    // 11: Canopy Crossing Anchor Arch 4
    { center: [-3.3, 2.9, -39.2], size: [0.68, 6.2, 0.8], material: 'stone' },
    { center: [-1.65, 5.85, -39.2], size: [3.8, 0.42, 0.45], material: 'beam' },
    // 13: Heart-Tree Sanctuary Island
    { center: [0, -1.65, -47.5], size: [9.4, 3, 11], material: 'island' },
    // 14: Withered Heart-Tree Shrine Altar
    { center: [0, 0.25, -51.0], size: [2.1, 0.8, 1.9], material: 'stone' },
  ],
  anchor: groveObjects.anchors[0],
  anchors: groveObjects.anchors,
  hinge: groveObjects.hinge,
  span: groveObjects.span,
  socketZ: groveObjects.socketZ,
  deck: groveObjects.boughDeck,
  shrine: groveObjects.shrine,
  memoryStone: groveObjects.memoryStone,
  seedPedestal: groveObjects.seedPedestal,
  checkpoints: [
    { id: 'hollow-roots', feet: [0, 0, 5.4], platform: 0 },
    { id: 'bramble-terrace', feet: [0, 0, -10.8], platform: 1 },
    { id: 'hollow-heart', feet: [0, 0, -25.8], platform: 7 },
    { id: 'heart-tree', feet: [0, -0.15, -45.2], platform: 13 },
  ],
};
