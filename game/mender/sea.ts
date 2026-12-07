import type { Crossing, Solid, V3 } from './level';

/**
 * Chapter 5: The Sea of Memories
 * Mechanics from Master GDD Section 2 (Chapter 5):
 *   1. Lost Lanterns -> Swing across luminous lantern sea onto Echo Vault Terrace
 *   2. Echo Vault -> Combine dual connections (West Memory Bell + Vault Draw-Bridge) -> Cross to Inner Archive
 *   3. Inner Archive -> Keeper Fragment Memory III + Attune Archive Seals -> Chain Swing -> Open The Keeper's Door
 */
export const seaObjects = {
  bellPlinth: [-2.75, 0, -11.6] as V3,
  bellRingX: -1.65,
  hinge: [0, -0.15, -24.2] as V3,
  span: 8.2,
  socketZ: -16.1,
  vaultDeck: { center: [0, -0.22, -20.2], size: [4.6, 0.44, 8.4], material: 'beam' } satisfies Solid,
  memoryStone: [-2.75, 0, -28.8] as V3,
  archiveSeal: [2.75, 0, -29.0] as V3,
  secretLantern: [-3.0, 0, 6.2] as V3,
  shrine: [0, -0.15, -51.4] as V3,
  anchors: [
    [0, 5.15, -2.1] as V3,
    [0, 5.15, -36.1] as V3,
    [0, 5.2, -40.5] as V3,
  ],
};

export const seaOfMemories: Crossing = {
  id: 'sea-of-memories/slice',
  chapterId: 5,
  solids: [
    // 0: Lost Lanterns Dock
    { center: [0, -1.5, 6], size: [8.8, 3, 9.2], material: 'island' },
    // 1: Echo Vault Terrace
    { center: [0, -1.5, -11.5], size: [9.4, 3, 9.8], material: 'island' },
    // 2: Lost Lanterns Anchor Arch
    { center: [3.3, 2.9, -2.1], size: [0.68, 6.2, 0.8], material: 'stone' },
    { center: [1.65, 5.85, -2.1], size: [3.8, 0.42, 0.45], material: 'beam' },
    // 4: West Memory Bell Tower Plinth
    { center: [-2.75, 0.72, -11.6], size: [1.3, 1.44, 1.3], material: 'stone' },
    // 5: Inner Archive Island
    { center: [0, -1.5, -29.0], size: [9.6, 3, 9.8], material: 'island' },
    // 6: Keeper Motive Memory Obelisk (left)
    { center: [-2.75, 0.72, -28.8], size: [1.1, 1.44, 0.95], material: 'stone' },
    // 7: Archive Seal Lock Pedestal (right)
    { center: [2.75, 0.5, -29.0], size: [1.3, 1.0, 1.3], material: 'stone' },
    // 8: Vault Chasm Anchor Arch 1
    { center: [3.3, 2.9, -36.1], size: [0.68, 6.2, 0.8], material: 'stone' },
    { center: [1.65, 5.85, -36.1], size: [3.8, 0.42, 0.45], material: 'beam' },
    // 10: Vault Chasm Anchor Arch 2
    { center: [-3.3, 2.9, -40.5], size: [0.68, 6.2, 0.8], material: 'stone' },
    { center: [-1.65, 5.9, -40.5], size: [3.8, 0.42, 0.45], material: 'beam' },
    // 12: Keeper's Door Sanctuary Island
    { center: [0, -1.65, -49.2], size: [10.4, 3, 12.6], material: 'island' },
    // 13: The Keeper's Door Monolith Altar
    { center: [0, 0.25, -51.8], size: [2.4, 0.8, 2.0], material: 'stone' },
  ],
  anchor: seaObjects.anchors[0],
  anchors: seaObjects.anchors,
  hinge: seaObjects.hinge,
  span: seaObjects.span,
  socketZ: seaObjects.socketZ,
  deck: seaObjects.vaultDeck,
  shrine: seaObjects.shrine,
  memoryStone: seaObjects.memoryStone,
  archiveSeal: seaObjects.archiveSeal,
  checkpoints: [
    { id: 'lost-lanterns', feet: [0, 0, 5.4], platform: 0 },
    { id: 'echo-vault', feet: [0, 0, -9.2], platform: 1 },
    { id: 'inner-archive', feet: [0, 0, -26.2], platform: 5 },
    { id: 'keepers-door', feet: [0, -0.15, -45.6], platform: 12 },
  ],
};
