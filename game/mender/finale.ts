import type { Crossing, Solid, V3 } from './level';

/**
 * Chapter 6: The Last Thread (Finale)
 * Mechanics from Master GDD Section 2 (Chapter 6) & Section 3 (Release/Cut overloaded links):
 *   1. Fractured Loom -> Swing on swaying Loom Fragment Anchor to Overloaded Core
 *   2. Overloaded Core -> Release/Cut Overloaded Rigid Clamp -> Pull & Tie Flexible Loom Bridge onto Keeper's Trial
 *   3. The Keeper's Trial -> Keeper's Heart Wisdom + Weave Flexible Network -> Final Chain Swing -> A World Rewoven
 */
export const finaleObjects = {
  overloadClamp: [-2.5, 0, -12.6] as V3,
  hinge: [0, -0.15, -24.2] as V3,
  span: 8.2,
  socketZ: -16.1,
  loomDeck: { center: [0, -0.22, -20.2], size: [4.6, 0.44, 8.4], material: 'beam' } satisfies Solid,
  memoryStone: [2.75, 0, -28.8] as V3,
  flexRelay: [-2.6, 0, -29.2] as V3,
  shrine: [0, -0.15, -51.4] as V3,
  anchors: [
    [0, 5.15, -2.1] as V3,
    [0, 5.15, -36.1] as V3,
    [0, 5.2, -40.5] as V3,
  ],
};

export const lastThreadFinale: Crossing = {
  id: 'last-thread/finale',
  chapterId: 6,
  solids: [
    // 0: Fractured Loom Threshold
    { center: [0, -1.5, 6], size: [9.0, 3, 9.2], material: 'island' },
    // 1: Overloaded Core Terrace
    { center: [0, -1.5, -11.5], size: [9.4, 3, 9.8], material: 'island' },
    // 2-4: Horizontal Fractured Loom Gantry Rail
    { center: [-3.4, 2.9, -2.1], size: [0.66, 6.2, 0.8], material: 'stone' },
    { center: [3.4, 2.9, -2.1], size: [0.66, 6.2, 0.8], material: 'stone' },
    { center: [0, 5.85, -2.1], size: [7.4, 0.42, 0.48], material: 'beam' },
    // 5: Overloaded Rigid Clamp Pedestal (left on Core Terrace)
    { center: [-2.5, 0.56, -12.6], size: [1.35, 1.12, 1.35], material: 'stone' },
    // 6: The Keeper's Trial Sanctuary
    { center: [0, -1.5, -29.0], size: [9.8, 3, 10.0], material: 'island' },
    // 7: Keeper's Heart Memory Stone (right)
    { center: [2.75, 0.72, -28.8], size: [1.1, 1.44, 0.95], material: 'stone' },
    // 8: Flexible Network Loom Relay (left)
    { center: [-2.6, 0.5, -29.2], size: [1.35, 1.0, 1.35], material: 'stone' },
    // 9: Final Golden Loom Crossing Arch 1
    { center: [3.3, 2.9, -36.1], size: [0.68, 6.2, 0.8], material: 'stone' },
    { center: [1.65, 5.85, -36.1], size: [3.8, 0.42, 0.45], material: 'beam' },
    // 11: Final Golden Loom Crossing Arch 2
    { center: [-3.3, 2.9, -40.5], size: [0.68, 6.2, 0.8], material: 'stone' },
    { center: [-1.65, 5.9, -40.5], size: [3.8, 0.42, 0.45], material: 'beam' },
    // 13: Restored Home — A World Rewoven Island
    { center: [0, -1.65, -49.2], size: [10.8, 3, 13.0], material: 'island' },
    // 14: Heart of the Rewoven Loom Shrine
    { center: [0, 0.25, -51.8], size: [2.4, 0.8, 2.1], material: 'stone' },
  ],
  anchor: finaleObjects.anchors[0],
  anchors: finaleObjects.anchors,
  hinge: finaleObjects.hinge,
  span: finaleObjects.span,
  socketZ: finaleObjects.socketZ,
  deck: finaleObjects.loomDeck,
  shrine: finaleObjects.shrine,
  memoryStone: finaleObjects.memoryStone,
  overloadClamp: finaleObjects.overloadClamp,
  flexRelay: finaleObjects.flexRelay,
  checkpoints: [
    { id: 'fractured-loom', feet: [0, 0, 5.4], platform: 0 },
    { id: 'overloaded-core', feet: [0, 0, -9.2], platform: 1 },
    { id: 'keepers-trial', feet: [0, 0, -26.2], platform: 6 },
    { id: 'world-rewoven', feet: [0, -0.15, -45.6], platform: 13 },
  ],
};
