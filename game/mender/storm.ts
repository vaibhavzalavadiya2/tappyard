import type { Crossing, Solid, V3 } from './level';

/**
 * Chapter 4: The Stormbound Isles
 * Mechanics from Master GDD Section 2 (Chapter 4):
 *   1. Windward Cliffs -> Time jump & Moving Storm Anchor across gale chasm to Lightning Relay
 *   2. Lightning Relay -> Pull & Tie Wind-Tilted Skyway Mast to stabilize span onto Traveler's Roost
 *   3. Traveler's Roost -> Discover Old Loom Memory II + Free Stranded Travelers -> Dual Moving Anchors -> Eye Beacon
 */
export const stormObjects = {
  hinge: [0, -0.15, -24.2] as V3,
  span: 8.2,
  socketZ: -16.1,
  skyDeck: { center: [0, -0.22, -20.2], size: [4.6, 0.44, 8.4], material: 'beam' } satisfies Solid,
  travelerShelter: [-2.6, 0, -29.2] as V3,
  memoryStone: [2.75, 0, -28.8] as V3,
  shrine: [0, -0.15, -51.4] as V3,
  anchors: [
    [0, 5.15, -2.1] as V3,
    [0, 5.15, -36.1] as V3,
    [0, 5.2, -40.5] as V3,
  ],
};

export function movingStormAnchor(base: V3, index: number, elapsed: number, calm = false): V3 {
  if (calm) return base;
  const dir = index % 2 === 0 ? 1 : -1;
  const amp = index === 0 ? 1.15 : 1.1;
  return [base[0] + dir * amp * Math.sin(elapsed * 1.45), base[1], base[2]];
}

export const stormboundIsles: Crossing = {
  id: 'stormbound-isles/slice',
  chapterId: 4,
  solids: [
    // 0: Windward Cliffs (spawn)
    { center: [0, -1.5, 6], size: [8.8, 3, 9.2], material: 'island' },
    // 1: Lightning Relay Terrace
    { center: [0, -1.5, -11.5], size: [9.2, 3, 9.6], material: 'island' },
    // 2-4: Windward Crossing Horizontal Gantry Rail (left pylon, right pylon, wide beam)
    { center: [-3.4, 2.9, -2.1], size: [0.66, 6.2, 0.8], material: 'stone' },
    { center: [3.4, 2.9, -2.1], size: [0.66, 6.2, 0.8], material: 'stone' },
    { center: [0, 5.85, -2.1], size: [7.4, 0.42, 0.48], material: 'beam' },
    // 5: Traveler's Roost Island
    { center: [0, -1.5, -29.0], size: [9.4, 3, 9.6], material: 'island' },
    // 6: Stranded Travelers Storm Shelter Plinth (left on Traveler's Roost)
    { center: [-2.6, 0.5, -29.2], size: [1.4, 1.0, 1.4], material: 'stone' },
    // 7: Old Loom Failure Memory Obelisk (right on Traveler's Roost)
    { center: [2.75, 0.72, -28.8], size: [1.1, 1.44, 0.95], material: 'stone' },
    // 8-10: Eye Gorge Moving Gantry Rail 1
    { center: [-3.35, 2.9, -36.1], size: [0.66, 6.2, 0.8], material: 'stone' },
    { center: [3.35, 2.9, -36.1], size: [0.66, 6.2, 0.8], material: 'stone' },
    { center: [0, 5.85, -36.1], size: [7.2, 0.42, 0.48], material: 'beam' },
    // 11-13: Eye Gorge Moving Gantry Rail 2
    { center: [-3.35, 2.9, -40.5], size: [0.66, 6.2, 0.8], material: 'stone' },
    { center: [3.35, 2.9, -40.5], size: [0.66, 6.2, 0.8], material: 'stone' },
    { center: [0, 5.9, -40.5], size: [7.2, 0.42, 0.48], material: 'beam' },
    // 14: Eye of the Storm Sanctuary Island
    { center: [0, -1.65, -49.2], size: [10.4, 3, 12.6], material: 'island' },
    // 15: Eye Storm Beacon Shrine Altar
    { center: [0, 0.25, -51.8], size: [2.3, 0.8, 2.0], material: 'stone' },
  ],
  anchor: stormObjects.anchors[0],
  anchors: stormObjects.anchors,
  hinge: stormObjects.hinge,
  span: stormObjects.span,
  socketZ: stormObjects.socketZ,
  deck: stormObjects.skyDeck,
  shrine: stormObjects.shrine,
  memoryStone: stormObjects.memoryStone,
  travelerShelter: stormObjects.travelerShelter,
  checkpoints: [
    { id: 'windward-cliffs', feet: [0, 0, 5.4], platform: 0 },
    { id: 'lightning-relay', feet: [0, 0, -9.2], platform: 1 },
    { id: 'traveler-roost', feet: [0, 0, -26.2], platform: 5 },
    { id: 'eye-of-the-storm', feet: [0, -0.15, -45.6], platform: 14 },
  ],
};
