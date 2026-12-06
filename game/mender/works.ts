import type { Crossing, Solid, V3 } from './level';

/**
 * Chapter 3: The Forgotten Works
 * Mechanics from Master GDD Section 2 (Chapter 3):
 *   1. Silent Mill -> Swing across dry millrace chasm to Gear Garden Terrace
 *   2. Gear Garden -> Pull & Lock Counterweight -> Torque-Rotate Gear Bridge 90deg -> Cross to Heart of the Mill
 *   3. Heart of the Mill -> Keeper Memory I + Redirect Aqueduct Power -> Chain-Swing to Village Basin -> Restore Water
 */
export const worksObjects = {
  counterweightBase: [-2.8, 0, -11.6] as V3,
  counterweightRingX: -1.65,
  rotatorPivot: [0, -0.22, -20.3] as V3,
  rotatorLength: 8.2,
  rotatorDeck: { center: [0, -0.22, -20.3], size: [4.6, 0.44, 8.4], material: 'beam' } satisfies Solid,
  powerConduit: [-2.6, 0, -29.2] as V3,
  memoryStone: [2.75, 0, -28.8] as V3,
  waterWheel: [-5.8, 0.15, -11.5] as V3,
  shrine: [0, -0.15, -51.4] as V3,
  anchors: [
    [0, 5.15, -2.1] as V3,
    [0, 5.15, -36.1] as V3,
    [0, 5.2, -40.5] as V3,
  ],
};

export const forgottenWorks: Crossing = {
  id: 'forgotten-works/slice',
  chapterId: 3,
  solids: [
    // 0: Silent Mill Island (spawn)
    { center: [0, -1.5, 6], size: [8.6, 3, 9.2], material: 'island' },
    // 1: Gear Garden Terrace
    { center: [0, -1.5, -11.5], size: [9.0, 3, 9.6], material: 'island' },
    // 2: Silent Mill Anchor Arch 0 (pillar right + overhead crossbeam)
    { center: [3.3, 2.9, -2.1], size: [0.68, 6.2, 0.8], material: 'stone' },
    { center: [1.65, 5.85, -2.1], size: [3.8, 0.42, 0.45], material: 'beam' },
    // 4: Jammed Counterweight Tower Plinth (left side of Gear Garden)
    { center: [-2.8, 0.72, -11.6], size: [1.3, 1.44, 1.3], material: 'stone' },
    // 5: Heart of the Mill Island
    { center: [0, -1.5, -29.0], size: [9.2, 3, 9.4], material: 'island' },
    // 6: Aqueduct Power Conduit Switch Pedestal (left on Heart of the Mill)
    { center: [-2.6, 0.5, -29.2], size: [1.3, 1.0, 1.3], material: 'stone' },
    // 7: Keeper Memory Obelisk (right on Heart of the Mill)
    { center: [2.75, 0.72, -28.8], size: [1.1, 1.44, 0.95], material: 'stone' },
    // 8: Millrace Anchor Arch 1
    { center: [3.3, 2.9, -36.1], size: [0.68, 6.2, 0.8], material: 'stone' },
    { center: [1.65, 5.85, -36.1], size: [3.8, 0.42, 0.45], material: 'beam' },
    // 10: Millrace Anchor Arch 2
    { center: [-3.3, 2.9, -40.5], size: [0.68, 6.2, 0.8], material: 'stone' },
    { center: [-1.65, 5.9, -40.5], size: [3.8, 0.42, 0.45], material: 'beam' },
    // 12: Village Basin Island
    { center: [0, -1.65, -49.2], size: [10.4, 3, 12.6], material: 'island' },
    // 13: Village Aqueduct Sluice Shrine Altar
    { center: [0, 0.25, -51.8], size: [2.2, 0.8, 2.0], material: 'stone' },
  ],
  anchor: worksObjects.anchors[0],
  anchors: worksObjects.anchors,
  deck: worksObjects.rotatorDeck,
  shrine: worksObjects.shrine,
  memoryStone: worksObjects.memoryStone,
  powerConduit: worksObjects.powerConduit,
  checkpoints: [
    { id: 'silent-mill', feet: [0, 0, 5.4], platform: 0 },
    { id: 'gear-garden', feet: [0, 0, -9.2], platform: 1 },
    { id: 'heart-of-the-mill', feet: [0, 0, -26.2], platform: 5 },
    { id: 'village-basin', feet: [0, -0.15, -45.6], platform: 12 },
  ],
};
