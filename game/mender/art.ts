import { multiply, pose, type Matrix, type Mesh } from './geometry';
import { finaleObjects } from './finale';
import { groveObjects } from './grove';
import { ruins, type V3, type Crossing } from './level';
import {
  movingOpenAnchor,
  OPEN_BEACONS,
  OPEN_LORE_STONES,
  OPEN_SPARKS,
  openObjects,
} from './openworld';
import type { Instance } from './renderer';
import { seaObjects } from './sea';
import type { Playground } from './simulation';
import { movingStormAnchor, stormObjects } from './storm';
import { worksObjects } from './works';

const limestone = 0xc5b798,
  basalt = 0x626b79,
  moss = 0x93aa58,
  gold = 0xffc447;
function sceneBuilder(parent?: Matrix) {
  const objects: Instance[] = [];
  function put(mesh: Mesh, p: V3, size: V3, color: number, pitch = 0, yaw = 0, roll = 0, glow = 0) {
    const local = pose(p, size, pitch, yaw, roll);
    objects.push({ mesh, model: parent ? multiply(parent, local) : local, color, glow });
  }
  return { objects, put };
}
export function scenery(level: Crossing) {
  const { objects, put } = sceneBuilder();
  let seed = 17311;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
  function tree(x: number, y: number, z: number, s: number, amber: boolean) {
    put('rock', [x, y + 1.35 * s, z], [0.58 * s, 2.8 * s, 0.64 * s], 0x836745, 0, 0, -0.13);
    for (let j = 0; j < 7; j++) {
      const a = j * 2.4,
        r = j ? 0.98 : 0;
      put(
        'round',
        [x + Math.cos(a) * r * s, y + (3.3 + random() * 0.75) * s, z + Math.sin(a) * r * s],
        [(2.1 + random()) * s, 1.5 * s, 2.3 * s],
        (amber ? [0xedab4b, 0xf5bd58, 0xdc8848] : [0x648e72, 0x719a69, 0x8ea45e])[j % 3],
      );
    }
  }
  function arch(x: number, y: number, z: number, s: number) {
    for (const side of [-1, 1])
      for (let j = 0; j < 4; j++)
        put(
          'block',
          [x + side * 1.38 * s, y + (j + 0.5) * 0.65 * s, z],
          [0.55 * s, 0.635 * s, 0.9 * s],
          j === 3 ? moss : limestone,
        );
    for (let j = 0; j < 11; j++) {
      const a = ((j + 0.5) * Math.PI) / 11;
      put(
        'block',
        [x + 1.38 * s * Math.cos(a), y + (2.55 + 1.38 * Math.sin(a)) * s, z],
        [0.59 * s, 0.46 * s, 0.92 * s],
        j % 5 === 0 ? moss : limestone,
        0,
        0,
        a,
      );
    }
  }
  function mill(x: number, y: number, z: number, s: number) {
    put('rock', [x, y + 1.25 * s, z], [2.2 * s, 2.7 * s, 2.2 * s], 0xead5ac);
    put('spire', [x, y + 3.25 * s, z], [2.8 * s, 1.9 * s, 2.8 * s], 0xa56d65);
    put('round', [x, y + 1.7 * s, z + s], [0.63 * s, 0.9 * s, 0.13 * s], 0xffcb73, 0, 0, 0, 0.7);
    for (let j = 0; j < 4; j++) {
      const a = (j * Math.PI) / 2 + 0.38;
      put(
        'block',
        [x - 0.86 * s * Math.sin(a), y + (2.6 + 0.86 * Math.cos(a)) * s, z + 1.18 * s],
        [0.31 * s, 1.7 * s, 0.12 * s],
        0xd7ae7a,
        0,
        0,
        a,
      );
    }
  }
  function island(x: number, y: number, z: number, w: number, d: number, h: number) {
    put('rock', [x, y - h / 2, z], [w, h, d], basalt, 0, 0.21);
    put('round', [x, y - 0.2, z], [w * 0.9, 1.4, d * 0.88], moss);
    for (let j = 0; j < 9; j++) {
      const a = j * 2.4;
      put(
        'rock',
        [x + Math.sin(a) * w * 0.31, y - h * 0.52, z + Math.cos(a) * d * 0.31],
        [w * 0.34, h * (0.7 + random() * 0.55), d * 0.36],
        j % 2 ? 0x778594 : 0x838485,
      );
    }
  }
  // Distant settlements are geometric silhouettes. Placed wide clear of all Open World islands.
  const silhouetteCoords: [number, number, number, number][] =
    level.chapterId === 7
      ? [
          [-56, 3, -42, 1.3],
          [56, 3, -44, 1.45],
          [-54, 5, 42, 1.2],
          [54, 4, 44, 1.35],
          [0, 6, -64, 1.6],
          [0, 5, 62, 1.4],
        ]
      : [
          [-16, 1, -20, 1],
          [17, 1, -27, 1.3],
          [-7, 6, -43, 0.86],
          [1, 5, -58, 1.65],
          [30, 5, -55, 1],
          [-30, 7, -56, 1.5],
        ];
  for (const [x, y, z, s] of silhouetteCoords) {
    island(x, y, z, 11 * s, 8 * s, 9 * s);
    if (x === 17 || x === -7) mill(x, y, z, 1.12 * s);
    else if (x === 1) {
      arch(x, y + 0.15, z, 1.6 * s);
      put('ring', [x, y + 3 * s, z], [2.7 * s, 2.7 * s, 1.2 * s], gold, 0, 0, 0, 0.8);
      put('spire', [x, y + 2.8 * s, z], [0.82 * s, 2 * s, 0.82 * s], 0xffda8c, 0, 0, 0, 0.7);
    } else arch(x, y + 0.15, z, 1.2 * s);
    tree(x - 2.6 * s, y, z + 0.4, s * 0.78, x > 0);
    for (let k = 0; k < 4; k++)
      put(
        'round',
        [x + 0.3 * k, y - 4.6 * s, z + 3.7 * s],
        [0.4 * s, 10 * s, 0.3 * s],
        k % 2 ? 0x9ed5db : 0x86becb,
      );
  }
  for (let j = 0; j < 72; j++) {
    const x = (random() - 0.5) * 150,
      z = 15 - random() * 108,
      y = -10 - random() * 3;
    put(
      'round',
      [x, y, z],
      [7 + random() * 15, 3 + random() * 4, 6 + random() * 8],
      j % 3 ? 0xdbe3e2 : 0xcfd9e3,
      0,
      0,
      0,
      0.78,
    );
  }
  level.solids.forEach((solid, index) => {
    const [x, y, z] = solid.center,
      [w, h, d] = solid.size,
      top = y + h / 2;
    if (solid.material !== 'island') {
      put('block', solid.center, solid.size, solid.material === 'beam' ? 0x805c43 : limestone);
      if (solid.material === 'stone' && h > 2) {
        for (let k = 0; k < 9; k++) {
          put(
            'block',
            [x, y - h / 2 + ((k + 0.5) * h) / 9, z],
            [w + 0.085, h / 9 - 0.025, d + 0.085],
            [0xad9d83, 0xbbae97, 0xc6b99f][k % 3],
            0,
            0.025 * Math.sin(k),
          );
        }
        put('block', [x, y + 0.78, z + d * 0.55], [0.39, 1.45, 0.035], 0x8c597a);
        put(
          'block',
          [x, y + 0.85, z + d * 0.58],
          [0.21, 0.21, 0.04],
          gold,
          0,
          0,
          Math.PI / 4,
          0.55,
        );
      }
      if (solid.material === 'beam')
        for (const t of [-0.42, -0.33, 0.33, 0.42]) {
          const long = w > d;
          put(
            'block',
            [x + (long ? w * t : 0), y, z + (long ? 0 : d * t)],
            [long ? 0.08 : w + 0.04, h + 0.045, long ? d + 0.04 : 0.08],
            0xbc9556,
          );
        }
      return;
    }
    put('block', [x, y - 0.08, z], [w, h - 0.16, d], basalt);
    put('block', [x, top - 0.16, z], [w, 0.32, d], moss);
    for (let j = 0; j < 34; j++) {
      const axis = j % 2,
        side = j % 4 < 2 ? 1 : -1,
        t = random() - 0.5;
      const px = x + (axis ? side * w * 0.485 : t * w),
        pz = z + (axis ? t * d : side * d * 0.485);
      const depth = 2.5 + random() * 3;
      put(
        'rock',
        [px, top - depth / 2 - 0.16, pz],
        [0.9 + random(), depth, 1.1 + random()],
        j % 3 === 0 ? 0x9d9583 : 0x778184,
        0,
        random(),
      );
      put('round', [px, top - 0.17, pz], [0.85, 0.33, 1.1], j % 3 ? moss : 0xb5bc68);
      if (j % 3 === 0)
        for (let k = 0; k < 4; k++)
          put(
            'round',
            [px + 0.16 * Math.sin(k), top - 0.24 - k * 0.35, pz + 0.32],
            [0.27, 0.62, 0.31],
            0x567f57,
            0.1,
            k,
            0.4,
          );
    }
    for (let j = 0; j < 18; j++) {
      const px = x + (random() - 0.5) * 2.5,
        pz = z + (random() - 0.5) * (d - 0.8);
      put(
        'round',
        [px, top + 0.003, pz],
        [0.5 + random() * 0.5, 0.025, 0.36 + random() * 0.25],
        j % 2 ? 0xb3ad87 : 0xa8a787,
        0,
        random(),
      );
    }
    for (let j = 0; j < 70; j++) {
      const px = x + (j % 2 ? 1 : -1) * (1.7 + random() * (w / 2 - 1.75)),
        pz = z + (random() - 0.5) * (d - 0.4);
      put(
        'spire',
        [px, top + 0.12, pz],
        [0.13, 0.28, 0.12],
        j % 2 ? 0x688b50 : 0x83a354,
        0,
        0,
        (random() - 0.5) * 0.7,
      );
      if (j % 3 === 0) {
        const color = j % 2 ? 0xc69ae1 : 0xffe4a0;
        for (let k = 0; k < 4; k++)
          put(
            'round',
            [px + 0.064 * Math.cos(k * 1.57), top + 0.23, pz + 0.064 * Math.sin(k * 1.57)],
            [0.11, 0.07, 0.11],
            color,
          );
      }
    }
    if (index === 1 && level.chapterId !== 7) {
      island(-5.7, -0.6, -13, 5, 4, 5);
      tree(-5.8, -0.4, -13, 0.95, true);
    }
  });
  // Checkpoint pads, swing anchors, bridge socket, and Chapter 1-7 landmarks.
  const isCh2 = level.chapterId === 2;
  const isCh3 = level.chapterId === 3;
  const isCh4 = level.chapterId === 4;
  const isCh5 = level.chapterId === 5;
  const isCh6 = level.chapterId === 6;
  const isCh7 = level.chapterId === 7;
  const cpIndices = isCh7 ? level.checkpoints.map((_, i) => i) : [1, 2, 3];
  for (const idx of cpIndices) {
    const cp = level.checkpoints[idx]?.feet;
    if (cp)
      put(
        'ring',
        [cp[0], cp[1] + 0.025, cp[2]],
        [isCh7 ? 1.45 : 1.7, isCh7 ? 1.45 : 1.7, 0.18],
        isCh7 ? 0xffe49c : isCh6 ? 0xfde047 : isCh5 ? 0x60a5fa : isCh4 ? 0x7dd3fc : isCh3 ? 0x5be7ff : isCh2 ? 0x67e8b5 : gold,
        Math.PI / 2,
        0,
        0,
        0.55,
      );
  }
  const swingAnchors = level.anchors?.length ? level.anchors : [level.anchor, ruins.finalAnchor];
  if (!isCh4) {
    swingAnchors.forEach((a, idx) => {
      if (isCh6 && idx === 0) return; // Rendered dynamically on horizontal sliding Finale Loom rail
      if (isCh7 && idx === openObjects.movingAnchorIndex) return; // Dynamic moving anchor on West gantry
      put('block', [a[0], a[1] + 0.42, a[2]], [0.13, 0.65, 0.13], 0xb18c4f);
      put('ring', a, [0.86, 0.86, 0.9], gold, 0, 0, 0, 0.85);
    });
  }
  if (isCh7) {
    // Central Workshop Cottage roof, glowing window, floor compass inlay & SW sun spire
    put('spire', [-4.1, 2.05, -4.1], [2.85, 1.5, 2.85], 0xa56d65);
    put('block', [-4.1, 0.85, -3.02], [0.55, 0.52, 0.08], 0xffdf78, 0, 0, 0, 0.95);
    put('ring', [0, 0.015, 0], [1.9, 1.9, 0.05], 0xb18c4f, Math.PI / 2, 0, 0, 0.4);
    put('block', [-3.8, 1.15, 3.8], [0.52, 1.1, 0.52], 0xb18c4f);
    // Campfire stones on SE corner of Plaza
    put('round', [3.2, 0.16, 3.2], [0.9, 0.25, 0.9], basalt);
    put('spire', [3.2, 0.48, 3.2], [0.46, 0.56, 0.46], 0xf97316, 0, 0, 0, 0.96);
    // Vine bridge sockets on North Glade (N1 edge z = -23.0)
    const hng = openObjects.hinge;
    const sockZ = openObjects.socketZ;
    for (const side of [-1, 1]) {
      put('block', [side * 2.25, hng[1] + 0.12, hng[2]], [0.3, 0.48, 0.34], 0x5c4638);
      put('block', [side * 1.9, -0.05, sockZ], [0.28, 0.52, 0.28], 0x5c4638);
      put('ring', [side * 1.9, 0.24, sockZ], [0.38, 0.38, 0.24], 0x6ba368, 0, Math.PI / 2, 0, 0.65);
    }
    // North Grove lush living canopy trees + Harbor & Peak sanctuary arches
    tree(-3.8, 0, -21.5, 0.95, false);
    tree(-15.5, 0, -22.5, 1.0, true);
    tree(4.1, 0.15, -34.0, 1.1, false);
    tree(-4.1, 0.15, -40.5, 1.1, true);
    arch(0, 0.15, 40.6, 1.1);
    arch(18.5, 1.2, -20.8, 1.0);
    // Open World Biome Beacons pedestals & Lore Obelisk stone carvings
    for (const b of OPEN_BEACONS) {
      put('block', [b.pos[0], b.pos[1] + 0.95, b.pos[2]], [0.46, 1.1, 0.46], 0xb18c4f);
    }
  } else if (isCh6) {
    // Finale Loom tie-socket posts at z = -16.1
    const hng = finaleObjects.hinge;
    const sockZ = finaleObjects.socketZ;
    for (const side of [-1, 1]) {
      put('block', [side * 2.25, hng[1] + 0.15, hng[2]], [0.3, 0.48, 0.34], 0x805c43);
      put('block', [side * 1.9, -0.05, sockZ], [0.28, 0.52, 0.28], 0xb18c4f);
      put('ring', [side * 1.9, 0.24, sockZ], [0.38, 0.38, 0.24], 0xfde047, 0, Math.PI / 2, 0, 0.65);
    }
    // Overloaded Clamp Frame on Core Terrace & Keeper Trial Islands
    const [ocx, ocy, ocz] = finaleObjects.overloadClamp;
    put('block', [ocx, ocy + 1.25, ocz], [0.38, 0.5, 0.38], 0x76513e);
    const [fx, fy, fz] = finaleObjects.flexRelay;
    put('block', [fx, fy + 1.05, fz], [0.46, 0.9, 0.46], 0xb18c4f);
    const [mx, my, mz] = finaleObjects.memoryStone;
    put('block', [mx, my + 0.85, mz + 0.51], [0.56, 0.56, 0.08], 0xffe49c, 0, 0, Math.PI / 4, 0.9);
    // Representative Heritage Miniatures flanking Restored Home (Grove Trees + Wind Lanterns)
    for (const [hx, hz] of [
      [-6.0, -11.5],
      [6.0, -19.5],
      [-6.0, -48.6],
      [6.0, -48.6],
    ]) {
      island(hx, -0.55, hz, 4.4, 3.6, 4.8);
      tree(hx, -0.35, hz, 0.95, hx < 0);
    }
    // Grand Heart of the Rewoven Loom Sanctuary Arch
    const [shx, shy, shz] = finaleObjects.shrine;
    put('block', [shx, shy + 0.56, shz], [2.4, 0.22, 2.2], limestone);
    for (const side of [-0.9, 0.9])
      put('block', [shx + side, shy + 1.55, shz], [0.4, 2.15, 0.4], 0xb18c4f);
    put('block', [shx, shy + 2.68, shz], [2.4, 0.4, 0.54], limestone);
    put('ring', [shx, shy + 1.65, shz], [1.3, 1.3, 0.36], gold, 0, 0, 0, 0.55);
  } else if (isCh5) {
    // West Memory Bell Gantry & Vault Bridge Sockets at z = -16.1
    const [bx, by, bz] = seaObjects.bellPlinth;
    put('block', [bx, by + 2.65, bz], [0.34, 2.55, 0.34], 0x475569);
    put('block', [bx + 0.62, by + 3.85, bz], [1.55, 0.28, 0.32], 0xb18c4f);
    put('ring', [bx + 1.1, by + 0.18, bz], [0.95, 0.95, 0.2], 0x60a5fa, Math.PI / 2, 0, 0, 0.5);
    const hng = seaObjects.hinge;
    const sockZ = seaObjects.socketZ;
    for (const side of [-1, 1]) {
      put('block', [side * 2.25, hng[1] + 0.15, hng[2]], [0.3, 0.48, 0.34], 0x475569);
      put('block', [side * 1.9, -0.05, sockZ], [0.28, 0.52, 0.28], 0xb18c4f);
      put('ring', [side * 1.9, 0.24, sockZ], [0.38, 0.38, 0.24], 0x60a5fa, 0, Math.PI / 2, 0, 0.6);
    }
    // Floating Lost Lantern Buoys in the Sea of Memories
    for (const [lx, lz] of [
      [-5.6, 2.5],
      [5.8, -5.5],
      [-5.8, -19.5],
      [5.8, -36.5],
    ]) {
      island(lx, -0.7, lz, 3.8, 3.2, 3.8);
      put('block', [lx, 1.25, lz], [0.42, 0.9, 0.42], 0x805c43);
      put('round', [lx, 1.9, lz], [0.42, 0.46, 0.42], 0xffe49c, 0, 0, 0, 0.85);
    }
    // Secret Sunken Lantern Shrine on Lost Lanterns Dock
    const [slx, sly, slz] = seaObjects.secretLantern;
    put('block', [slx, sly + 0.42, slz], [1.1, 0.84, 1.1], 0x475569);
    put('round', [slx, sly + 1.08, slz], [0.42, 0.42, 0.42], 0x93c5fd, 0, 0, 0, 0.82);
    // Keeper Motive Fragment Obelisk & Seal Pedestal
    const [mx, my, mz] = seaObjects.memoryStone;
    put('block', [mx, my + 0.85, mz + 0.51], [0.56, 0.56, 0.08], 0x93c5fd, 0, 0, Math.PI / 4, 0.88);
    const [asx, asy, asz] = seaObjects.archiveSeal;
    put('ring', [asx, asy + 1.15, asz], [0.88, 0.88, 0.24], gold, Math.PI / 2, 0, 0, 0.72);
    // Keeper's Door Sanctuary Outer Arch
    const [shx, shy, shz] = seaObjects.shrine;
    put('block', [shx, shy + 0.56, shz], [2.5, 0.22, 2.1], basalt);
    for (const side of [-0.98, 0.98])
      put('block', [shx + side, shy + 1.65, shz], [0.4, 2.35, 0.45], 0xb18c4f);
    put('block', [shx, shy + 2.86, shz], [2.45, 0.42, 0.56], basalt);
  } else if (isCh4) {
    // Windward skyway mast hinge & tie-socket posts at z = -16.1
    const hng = stormObjects.hinge;
    const sockZ = stormObjects.socketZ;
    for (const side of [-1, 1]) {
      put('block', [side * 2.25, hng[1] + 0.15, hng[2]], [0.3, 0.48, 0.34], 0x475569);
      put('block', [side * 1.9, -0.05, sockZ], [0.28, 0.52, 0.28], 0x475569);
      put('ring', [side * 1.9, 0.24, sockZ], [0.38, 0.38, 0.24], 0x7dd3fc, 0, Math.PI / 2, 0, 0.6);
    }
    // Flanking Lightning Relay Spires around Stormbound Isles
    for (const [lx, lz] of [
      [-6.0, -11.5],
      [6.0, -19.5],
      [-6.0, -29.0],
      [6.0, -48.6],
    ]) {
      island(lx, -0.65, lz, 4.3, 3.5, 4.5);
      put('rock', [lx, 1.5, lz], [0.7, 3.0, 0.7], basalt);
      put('block', [lx, 3.2, lz], [0.28, 1.2, 0.28], 0xb18c4f);
      put('ring', [lx, 3.7, lz], [0.9, 0.9, 0.22], 0x7dd3fc, Math.PI / 2, 0, 0, 0.72);
    }
    // Stranded Travelers Storm Shelter Roof Canopy on Traveler's Roost
    const [tx, ty, tz] = stormObjects.travelerShelter;
    put('rock', [tx, ty + 1.52, tz], [1.75, 0.52, 1.75], 0x475569, 0, 0.2);
    // Old Loom Failure Obelisk sapphire crystal seal
    const [mx, my, mz] = stormObjects.memoryStone;
    put('block', [mx, my + 0.85, mz + 0.51], [0.56, 0.56, 0.08], 0x7dd3fc, 0, 0, Math.PI / 4, 0.88);
    // Eye Beacon Sanctuary Arch
    const [shx, shy, shz] = stormObjects.shrine;
    put('block', [shx, shy + 0.56, shz], [2.3, 0.2, 2.1], 0x475569);
    for (const side of [-0.84, 0.84])
      put('block', [shx + side, shy + 1.5, shz], [0.38, 2.05, 0.38], 0xb18c4f);
    put('block', [shx, shy + 2.55, shz], [2.25, 0.38, 0.52], basalt);
    put('ring', [shx, shy + 1.65, shz], [1.22, 1.22, 0.36], 0x7dd3fc, 0, 0, 0, 0.42);
  } else if (isCh3) {
    // Counterweight gantry arm beside Gear Garden Terrace
    const [cwx, cwy, cwz] = worksObjects.counterweightBase;
    put('block', [cwx, cwy + 2.65, cwz], [0.34, 2.55, 0.34], 0x805c43);
    put('block', [cwx + 0.62, cwy + 3.85, cwz], [1.55, 0.28, 0.32], 0xb18c4f);
    put('ring', [cwx + 1.15, cwy + 0.18, cwz], [0.95, 0.95, 0.2], 0xb18c4f, Math.PI / 2, 0, 0, 0.45);
    // Gear turntable center axle pillar & terrace pawl tie-sockets
    const [px, py, pz] = worksObjects.rotatorPivot;
    put('rock', [px, py - 1.65, pz], [1.35, 3.0, 1.35], basalt);
    for (const side of [-1, 1]) {
      put('block', [side * 1.9, -0.05, -16.1], [0.28, 0.52, 0.28], 0x805c43);
      put('ring', [side * 1.9, 0.24, -16.1], [0.38, 0.38, 0.24], 0x5be7ff, 0, Math.PI / 2, 0, 0.55);
    }
    // Flanking dry aqueduct viaduct arches & Heart-of-Mill machinery islets
    for (const [ax, az] of [
      [-6.2, -11.5],
      [6.2, -19.5],
      [-6.2, -29.2],
      [6.2, -29.2],
    ]) {
      island(ax, -0.65, az, 4.2, 3.4, 4.4);
      put('rock', [ax, 1.2, az], [0.75, 2.4, 0.75], limestone);
      put('block', [ax, 2.4, az], [1.65, 0.28, 1.65], 0x76513e);
    }
    // Keeper First Memory Obelisk diamond crystal
    const [mx, my, mz] = worksObjects.memoryStone;
    put('block', [mx, my + 0.85, mz + 0.51], [0.56, 0.56, 0.08], 0x8ef3ff, 0, 0, Math.PI / 4, 0.85);
    // Aqueduct Power Conduit frame
    const [pcx, pcy, pcz] = worksObjects.powerConduit;
    put('block', [pcx, pcy + 1.05, pcz], [0.46, 0.9, 0.46], 0xb18c4f);
    // Village Cottages flanking Village Basin Sanctuary
    for (const [vx, vz] of [
      [-5.9, -48.6],
      [5.9, -48.6],
    ]) {
      island(vx, -0.55, vz, 4.5, 3.6, 4.8);
      put('block', [vx, 0.95, vz], [1.85, 1.45, 1.85], limestone);
      put('rock', [vx, 2.05, vz], [2.15, 0.95, 2.15], 0xbe5035, 0, 0.35);
    }
    // Village Aqueduct Sluice Shrine Arch
    const [shx, shy, shz] = worksObjects.shrine;
    put('block', [shx, shy + 0.56, shz], [2.3, 0.2, 2.1], limestone);
    for (const side of [-0.84, 0.84])
      put('block', [shx + side, shy + 1.5, shz], [0.38, 2.05, 0.38], 0x805c43);
    put('block', [shx, shy + 2.55, shz], [2.25, 0.38, 0.52], 0xb18c4f);
    put('ring', [shx, shy + 1.65, shz], [1.18, 1.18, 0.36], 0x5be7ff, 0, 0, 0, 0.35);
  } else if (isCh2) {
    // Ancient Grove trunks around islands (blooming golden canopies sprout dynamically on revival!)
    for (const [tx, ty, tz, s] of [
      [-5.6, -0.4, 6, 1.05],
      [6.1, -0.6, -13, 1.1],
      [5.9, -0.5, -28, 1.15],
      [-5.6, -0.4, -47, 1.25],
      [5.6, -0.4, -47, 1.25],
    ]) {
      island(tx, ty - 0.2, tz, 4.4, 3.8, 4.6);
      put('rock', [tx, ty + 1.5 * s, tz], [0.68 * s, 3.4 * s, 0.72 * s], 0x5c4638, 0, 0, -0.08);
    }
    // Bough hinge & Living Bark Tie-Sockets
    const hng = groveObjects.hinge;
    const sockZ = groveObjects.socketZ;
    for (const side of [-1, 1]) {
      put('block', [side * 2.25, hng[1] + 0.15, hng[2]], [0.3, 0.48, 0.34], 0x5c4638);
      put('block', [side * 1.9, -0.05, sockZ], [0.28, 0.52, 0.28], 0x5c4638);
      put('ring', [side * 1.9, 0.24, sockZ], [0.38, 0.38, 0.24], 0x67e8b5, 0, Math.PI / 2, 0, 0.55);
    }
    // Keeper Memory Stone seal
    const [mx, my, mz] = groveObjects.memoryStone;
    put('block', [mx, my + 0.85, mz + 0.51], [0.56, 0.56, 0.08], 0x8ef3ff, 0, 0, Math.PI / 4, 0.85);
    // Seed Cradle Pedestal golden bowl
    const [sx, sy, sz] = groveObjects.seedPedestal;
    put('ring', [sx, sy + 0.92, sz], [0.85, 0.85, 0.22], gold, Math.PI / 2, 0, 0, 0.75);
    // Heart-Tree Shrine ancient twisted arch
    const [shx, shy, shz] = groveObjects.shrine;
    put('block', [shx, shy + 0.56, shz], [2.2, 0.2, 2.0], 0x4b745d);
    for (const side of [-0.84, 0.84])
      put('rock', [shx + side, shy + 1.5, shz], [0.42, 2.1, 0.42], 0x5c4638, 0, 0, side * 0.14);
    put('rock', [shx, shy + 2.55, shz], [2.2, 0.45, 0.52], 0x5c4638);
    put('ring', [shx, shy + 1.65, shz], [1.18, 1.18, 0.36], 0x4b745d, 0, 0, 0, 0.3);
  } else {
    // Bridge hinge & terrace tie-socket posts at z = -15
    for (const side of [-1, 1]) {
      put('block', [side * 2.25, ruins.hinge[1] + 0.15, ruins.hinge[2]], [0.28, 0.45, 0.32], 0x805c43);
      put('block', [side * 1.9, -0.05, -15.05], [0.26, 0.48, 0.26], 0xb18c4f);
      put('ring', [side * 1.9, 0.22, -15.05], [0.34, 0.34, 0.24], gold, 0, Math.PI / 2, 0, 0.45);
    }
    // Pip's cage brass frame around solids[11]
    const [cx, cy, cz] = ruins.cage;
    put('block', [cx, cy + 1.92, cz], [1.46, 0.14, 1.42], 0x76513e);
    for (const sx of [-0.62, 0.62])
      for (const sz of [-0.58, 0.58])
        put('block', [cx + sx, cy + 0.96, cz + sz], [0.1, 1.92, 0.1], 0xb18c4f);
    // Lantern Shrine dais & twin stone pillars
    const [shx, shy, shz] = ruins.shrine;
    put('block', [shx, shy + 0.56, shz], [2.1, 0.18, 2.0], moss);
    for (const side of [-0.72, 0.72])
      put('block', [shx + side, shy + 1.4, shz], [0.32, 1.65, 0.32], limestone);
    put('block', [shx, shy + 2.28, shz], [1.9, 0.24, 0.46], limestone);
    put('ring', [shx, shy + 1.55, shz], [1.05, 1.05, 0.38], 0x9b8e78, 0, 0, 0, 0.2);
  }
  return objects;
}

export function actors(g: Playground, time: number, intro = false): Instance[] {
  const speed = Math.hypot(g.v[0], g.v[2]);
  const stride = g.grounded ? Math.sin(time * 12) * Math.min(speed / 5, 1) : 0;
  const bob = 0.03 * Math.abs(stride) + 0.013 * Math.sin(time * 3);
  const root = pose([g.p[0], g.p[1] - 0.55 + bob, g.p[2]], [1, 1, 1], 0, intro ? -1.85 : g.heading);
  const { put, objects } = sceneBuilder(root);
  const cream = 0xffdfaa,
    hood = 0xcd682e,
    leather = 0x76513e;
  put('round', [0, 0.45, 0], [0.61, 0.7, 0.49], cream);
  put('round', [0, 0.88, 0.005], [0.78, 0.71, 0.66], hood);
  put('round', [0, 0.87, -0.17], [0.65, 0.56, 0.49], cream);
  for (const side of [-1, 1]) {
    put(
      'round',
      [side * 0.24, 1.27, 0.07],
      [0.16, 0.64, 0.15],
      cream,
      0.32 + 0.07 * Math.sin(time * 4),
      0,
      -side * 0.42,
    );
    put('round', [side * 0.245, 1.28, 0], [0.08, 0.42, 0.07], 0xe6a477, 0.32, 0, -side * 0.42);
    put('round', [side * 0.16, 0.93, -0.375], [0.094, 0.135, 0.07], 0x342c30);
    put('round', [side * 0.16 - 0.013, 0.96, -0.408], [0.026, 0.031, 0.015], 0xfff8df);
    put(
      'round',
      [side * 0.17, 0.15, -0.015 + side * stride * 0.1],
      [0.22, 0.28, 0.32],
      leather,
      side * stride * 0.55,
    );
    put(
      'round',
      [side * 0.33, g.rope ? 0.7 : 0.51, g.rope ? -0.15 : 0],
      [0.16, 0.32, 0.17],
      cream,
      g.rope ? -1 : side * stride * 0.5,
      0,
      side * 0.25,
    );
  }
  put('round', [0, 0.63, 0], [0.66, 0.19, 0.55], 0xaf4932);
  put(
    'rock',
    [-0.11, 0.46, 0.27],
    [0.47, 0.54, 0.15],
    0xbe5035,
    -0.25 - 0.15 * Math.sin(time * 5),
    0,
    -0.24,
  );
  put('block', [0.1, 0.44, 0.31], [0.33, 0.29, 0.19], leather, -0.09, 0.08);
  put('block', [0.1, 0.49, 0.415], [0.08, 0.08, 0.025], gold);
  const world = sceneBuilder();
  const ground = g.solids.find(
    (s) =>
      Math.abs(g.p[0] - s.center[0]) < s.size[0] / 2 &&
      Math.abs(g.p[2] - s.center[2]) < s.size[2] / 2 &&
      s.center[1] + s.size[1] / 2 <= g.p[1],
  );
  if (ground)
    world.put(
      'round',
      [g.p[0], ground.center[1] + ground.size[1] / 2 + 0.024, g.p[2]],
      [0.67, 0.016, 0.4],
      0x687947,
    );

  // Movable Fallen Bridge (Ch1), Living Bough (Ch2), Works Counterweight/Gear/Wheel (Ch3), Wind Mast (Ch4), Memory Bell/Vault (Ch5), Finale Loom (Ch6)
  const isCh2 = g.level.chapterId === 2;
  const isCh3 = g.level.chapterId === 3;
  const isCh4 = g.level.chapterId === 4;
  const isCh5 = g.level.chapterId === 5;
  const isCh6 = g.level.chapterId === 6;
  const isCh7 = g.level.chapterId === 7;
  if (isCh7) {
    // 1) Dynamic West Moving Sky-Gantry Anchor (#5) — calms once West Beacon lights
    const westCalmed = g.openBeacons.has('west');
    const a5 = movingOpenAnchor(
      openObjects.anchors[openObjects.movingAnchorIndex],
      openObjects.movingAnchorIndex,
      g.elapsed,
      westCalmed,
    );
    world.put('block', [a5[0], a5[1] + 0.54, a5[2]], [0.44, 0.46, 0.36], 0xb18c4f);
    world.put('block', [a5[0], a5[1] + 0.32, a5[2]], [0.14, 0.45, 0.14], gold, 0, 0, 0, 0.8);
    world.put('ring', a5, [0.88, 0.88, 0.9], westCalmed ? 0x93c5fd : gold, 0, 0, 0, 0.94);

    // 2) Rotating East Cascade Waterwheel (accelerates when East Hydro Beacon is lit!)
    const eastLit = g.openBeacons.has('east');
    const ewRoot = pose([42.0, 0.55, 0], [1, 1, 1], time * (eastLit ? 1.7 : 0.25), 0, 0);
    const ewArt = sceneBuilder(ewRoot);
    ewArt.put('ring', [0, 0, 0], [3.6, 3.6, 0.44], eastLit ? 0x5be7ff : 0xb18c4f, 0, Math.PI / 2, 0, eastLit ? 0.88 : 0.25);
    for (let s = 0; s < 4; s++) {
      ewArt.put('block', [0, 0, 0], [0.22, 3.55, 0.22], 0x805c43, (s * Math.PI) / 4, 0, 0);
    }
    objects.push(...ewArt.objects);

    // 3) Collectible Golden Loom Sparks (10 across the archipelago!)
    for (let i = 0; i < OPEN_SPARKS.length; i++) {
      const sp = OPEN_SPARKS[i];
      if (g.openSparks.has(sp.id)) continue;
      const bob = 0.12 * Math.sin(time * 3.6 + i * 0.9);
      const pos: V3 = [sp.pos[0], sp.pos[1] + bob, sp.pos[2]];
      world.put('block', pos, [0.34, 0.34, 0.34], 0xffdf78, Math.PI / 4, time * 2.2 + i, Math.PI / 4, 0.98);
      world.put('ring', pos, [0.76, 0.76, 0.16], 0x5be7ff, Math.PI / 2, -time * 1.6, 0, 0.9);
    }

    // 4) 4 Open World Biome Beacons + Sky-Beam Filaments uniting with Central Spire
    for (const b of OPEN_BEACONS) {
      const lit = g.openBeacons.has(b.id);
      const orbY = b.pos[1] + 1.85 + 0.08 * Math.sin(time * 3.1);
      world.put('round', [b.pos[0], orbY, b.pos[2]], [0.54, 0.6, 0.54], lit ? b.color : 0x475569, 0, 0, 0, lit ? 0.98 : 0.3);
      world.put('ring', [b.pos[0], orbY, b.pos[2]], [1.05, 1.05, 0.22], lit ? 0xffe8a1 : gold, Math.PI / 2, time * 1.4, 0, lit ? 0.92 : 0.45);
      if (lit) {
        const dx = 0 - b.pos[0],
          dz = 0 - b.pos[2];
        const len = Math.hypot(dx, dz);
        world.put(
          'round',
          [b.pos[0] / 2, 3.85, b.pos[2] / 2],
          [0.11, 0.11, len],
          b.color,
          0,
          Math.atan2(dx, dz),
          0,
          0.92,
        );
      }
    }

    // 5) 4 Story Echo Lore Obelisk Crystals
    for (let i = 0; i < OPEN_LORE_STONES.length; i++) {
      const l = OPEN_LORE_STONES[i];
      const read = g.openLore.has(l.id);
      world.put(
        'block',
        [l.pos[0], l.pos[1] + 1.7 + 0.07 * Math.sin(time * 2.8 + i), l.pos[2]],
        [0.42, 0.42, 0.42],
        read ? 0x8be9c1 : 0xffe49c,
        Math.PI / 4,
        time * 1.1,
        Math.PI / 4,
        read ? 0.55 : 0.94,
      );
    }

    // 6) Friendly Reunited Villager Spirits cheering in South Haven Courtyard
    for (let t = 0; t < 3; t++) {
      const ang = time * 0.75 + t * 2.1;
      world.put(
        'round',
        [Math.cos(ang) * 2.2, 0.85 + 0.09 * Math.sin(time * 4 + t), 36.5 + Math.sin(ang) * 2.0],
        [0.32, 0.38, 0.32],
        0xffe49c,
        0,
        0,
        0,
        0.92,
      );
    }
  }
  if (isCh6 && g.level.anchors?.[0]) {
    const worldRewoven = g.chapter.milestone === 'world_rewoven';
    const a0 = movingStormAnchor(g.level.anchors[0], 0, g.elapsed, worldRewoven);
    world.put('block', [a0[0], a0[1] + 0.54, a0[2]], [0.36, 0.46, 0.46], 0xb18c4f);
    world.put('block', [a0[0], a0[1] + 0.32, a0[2]], [0.14, 0.45, 0.14], gold, 0, 0, 0, 0.8);
    world.put('ring', a0, [0.88, 0.88, 0.9], gold, 0, 0, 0, 0.94);
  }
  if (isCh4) {
    const calm = g.chapter.milestone === 'calm_restored';
    // Moving Brass Storm Anchor Carriages along overhead horizontal gantry beams
    for (let idx = 0; idx < (g.level.anchors?.length ?? 0); idx++) {
      const a = movingStormAnchor(g.level.anchors![idx], idx, g.elapsed, calm);
      world.put('block', [a[0], a[1] + 0.54, a[2]], [0.36, 0.46, 0.46], 0xb18c4f);
      world.put('block', [a[0], a[1] + 0.32, a[2]], [0.14, 0.45, 0.14], gold, 0, 0, 0, 0.7);
      world.put('ring', a, [0.88, 0.88, 0.9], calm ? 0xffe8a1 : gold, 0, 0, 0, 0.9);
    }
    // Dynamic lateral storm gale ribbons across the chasms when storm is active
    if (!calm) {
      const wind = g.windStrength;
      for (let w = 0; w < 6; w++) {
        const wy = 1.1 + (w % 3) * 1.4;
        const wz = -2.2 - w * 7.6;
        const wx = ((time * 5.2 * (wind >= 0 ? 1 : -1) + w * 2.3) % 10) - 5;
        world.put('round', [wx, wy, wz], [2.4, 0.055, 0.055], 0xbae6fd, 0, 0, 0, 0.55);
      }
    }
  }
  if (isCh3) {
    // 1) Hanging Brass Counterweight Block + Cable + Pull Ring
    const cw = g.chapter.counterweight;
    const cwPos: V3 = [worksObjects.counterweightRingX, cw.y, worksObjects.counterweightBase[2]];
    world.put('block', cwPos, [0.76, 0.72, 0.76], 0xb18c4f);
    world.put(
      'ring',
      cwPos,
      [0.86, 0.86, 0.34],
      cw.seated || g.chapter.weighted ? 0xffe8a1 : gold,
      0,
      Math.PI / 2,
      0,
      cw.seated || g.chapter.weighted ? 0.95 : 0.72,
    );
    const cableLen = Math.max(0.2, 3.85 - cw.y);
    world.put('round', [cwPos[0], cw.y + cableLen / 2, cwPos[2]], [0.06, cableLen, 0.06], gold, 0, 0, 0, 0.75);

    // 2) Rotating Gear-Bridge Turntable
    const rotRoot = pose(worksObjects.rotatorPivot, [1, 1, 1], 0, g.chapter.rotator.angle, 0);
    const rotArt = sceneBuilder(rotRoot);
    rotArt.put('block', [0, 0, 0], [4.6, 0.44, worksObjects.rotatorLength], 0x805c43);
    for (const bx of [-1.95, 1.95])
      rotArt.put('block', [bx, 0.04, 0], [0.26, 0.48, worksObjects.rotatorLength], 0xb18c4f);
    // Horizontal brass gear ring & teeth around center pivot
    rotArt.put('ring', [0, 0.28, 0], [3.2, 3.2, 0.28], g.chapter.weighted ? gold : 0x76513e, Math.PI / 2, 0, 0, g.chapter.weighted ? 0.78 : 0.2);
    // Grab ring at north-east/front spoke end (tracks GearRotator.ring)
    rotArt.put('block', [0, 0.36, 3.7], [0.24, 0.42, 0.24], 0xb18c4f);
    rotArt.put(
      'ring',
      [0, 0.78, 3.7],
      [0.74, 0.74, 0.34],
      g.chapter.rotator.seated || g.chapter.tied ? 0xffe8a1 : gold,
      0,
      0,
      0,
      g.chapter.rotator.seated || g.chapter.tied ? 0.95 : 0.7,
    );
    objects.push(...rotArt.objects);

    if (g.chapter.tied) {
      for (const side of [-1.9, 1.9]) {
        world.put('round', [side, 0.16, -16.15], [0.09, 0.09, 0.55], gold, 0, 0, 0, 0.92);
      }
    }

    // 3) Giant Mill Waterwheel (spins dynamically as power and water restore!)
    const routed = g.chapter.milestone === 'routed' || g.chapter.milestone === 'water_restored';
    const restoredWater = g.chapter.milestone === 'water_restored';
    const wheelSpeed = restoredWater ? 1.85 : routed ? 0.55 : g.chapter.tied ? 0.12 : 0;
    const wheelRoot = pose(worksObjects.waterWheel, [1, 1, 1], time * wheelSpeed, 0, 0);
    const wheelArt = sceneBuilder(wheelRoot);
    wheelArt.put('ring', [0, 0, 0], [3.6, 3.6, 0.45], 0xb18c4f, 0, Math.PI / 2, 0, routed ? 0.6 : 0.15);
    for (let s = 0; s < 4; s++) {
      wheelArt.put('block', [0, 0, 0], [0.22, 3.55, 0.24], 0x805c43, (s * Math.PI) / 4, 0, 0);
    }
    objects.push(...wheelArt.objects);

    // 4) Aqueduct Power Conduit Beacon & Loom Flow
    const [pcx, pcy, pcz] = worksObjects.powerConduit;
    world.put(
      'round',
      [pcx, pcy + 1.55, pcz],
      [0.42, 0.46, 0.42],
      routed ? 0x5be7ff : g.chapter.tied ? gold : 0x76513e,
      0,
      0,
      0,
      routed ? 0.96 : g.chapter.tied ? 0.75 : 0.2,
    );
    if (routed) {
      // Glowing power conduit beam from switch up toward millrace anchors
      world.put('round', [-1.3, 3.35, -32.6], [0.08, 0.08, 7.2], gold, -0.45, -0.35, 0, 0.88);
    }
    if (restoredWater) {
      // Village Cottage Warm Windows + Flowing Crystal Water Channels across the Works!
      for (const [vx, vz] of [
        [-5.9, -48.6],
        [5.9, -48.6],
      ]) {
        world.put('block', [vx + (vx < 0 ? 0.94 : -0.94), 0.95, vz], [0.08, 0.46, 0.46], 0xffdf78, 0, 0, 0, 0.95);
      }
      for (const [zA, zB] of [
        [6, -11.5],
        [-11.5, -29.0],
        [-29.0, -51.4],
      ]) {
        const mz = (zA + zB) / 2;
        const len = Math.abs(zA - zB);
        world.put('round', [0, 3.65, mz], [0.14, 0.14, len], 0x5be7ff, 0, 0, 0, 0.94);
      }
      // Flowing village basin shimmering water surface
      world.put('round', [0, -0.02, -48.8], [5.8, 0.06, 6.2], 0x38e4ff, 0, 0, 0, 0.55);
    }
  } else {
    const activeHinge = g.level.hinge ?? ruins.hinge;
    const activeSpan = g.level.span ?? ruins.span;
    const bridgeRoot = pose(activeHinge, [1, 1, 1], -g.chapter.bridge.angle, 0, 0);
    const bridgeArt = sceneBuilder(bridgeRoot);
    bridgeArt.put(
      'block',
      [0, -0.2, activeSpan / 2],
      [4.8, 0.4, activeSpan],
      isCh6 ? 0x6d28d9 : isCh5 ? 0x334155 : isCh4 ? 0x475569 : isCh2 ? 0x5c4638 : 0x805c43,
    );
    for (const bx of [-1.95, 1.95])
      bridgeArt.put(
        'block',
        [bx, -0.18, activeSpan / 2],
        [0.24, 0.46, activeSpan + 0.05],
        isCh6 ? gold : isCh5 ? 0x93c5fd : isCh4 ? 0xb18c4f : isCh2 ? 0x6ba368 : 0xbc9556,
      );
    bridgeArt.put('block', [0, 0.22, activeSpan], [0.24, 0.45, 0.24], 0xb18c4f);
    bridgeArt.put(
      'ring',
      [0, 0.57, activeSpan],
      [0.72, 0.72, 0.35],
      g.chapter.bridge.seated || g.chapter.tied ? 0xffe8a1 : gold,
      0,
      0,
      0,
      g.chapter.bridge.seated || g.chapter.tied ? 0.95 : 0.65,
    );
    objects.push(...bridgeArt.objects);

    // Golden knot strands securing the repaired bridge/bough into sockets
    const sockZ = g.level.socketZ ?? -15.05;
    if (g.chapter.tied) {
      const br = g.chapter.bridge.ring;
      for (const side of [-1.9, 1.9]) {
        const mx = (br[0] + side) / 2,
          my = (br[1] + 0.22) / 2,
          mz = (br[2] + sockZ) / 2;
        const len = Math.hypot(side - br[0], 0.22 - br[1], sockZ - br[2]);
        world.put('round', [mx, my, mz], [0.09, 0.09, len], gold, 0, Math.atan2(side - br[0], sockZ - br[2]), 0, 0.9);
      }
    }
  }

  if (isCh6) {
    const unloaded = g.chapter.unloaded;
    const trialAligned =
      g.chapter.milestone === 'trial_aligned' || g.chapter.milestone === 'world_rewoven';
    const rewoven = g.chapter.milestone === 'world_rewoven';
    // 1) Overloaded Rigid Clamp (trembling crimson-orange core until Milo cuts/releases it!)
    const [ocx, ocy, ocz] = finaleObjects.overloadClamp;
    const jitter = unloaded ? 0 : 0.06 * Math.sin(time * 28);
    world.put(
      'round',
      [ocx + jitter, ocy + 1.7, ocz],
      [0.48, 0.52, 0.48],
      unloaded ? 0xffe49c : 0xf97316,
      0,
      0,
      0,
      unloaded ? 0.55 : 0.96,
    );
    if (!unloaded) {
      world.put('ring', [ocx + jitter, ocy + 1.7, ocz], [0.95, 0.95, 0.24], 0xef4444, Math.PI / 4, time * 5, 0, 0.95);
    }
    // 2) Flexible Loom Network Relay Beacon
    const [fx, fy, fz] = finaleObjects.flexRelay;
    world.put(
      'round',
      [fx, fy + 1.65, fz],
      [0.44, 0.48, 0.44],
      trialAligned ? 0xffe8a1 : g.chapter.tied ? 0x5be7ff : 0x76513e,
      0,
      0,
      0,
      trialAligned ? 0.98 : g.chapter.tied ? 0.8 : 0.25,
    );
    if (trialAligned) {
      world.put('ring', [fx, fy + 1.65, fz], [0.9, 0.9, 0.2], gold, Math.PI / 2, time * 2.2, 0, 0.9);
    }
    // 3) Finale Sanctuary Celebration (Stranded Travelers + Sanctuary Loom Weave)
    const [, , shz] = finaleObjects.shrine;
    for (let t = 0; t < 2; t++) {
      const a = time * (rewoven ? 0.9 : 0.4) + t * Math.PI;
      const rx = rewoven ? Math.cos(a) * 1.9 : t === 0 ? -2.2 : 2.2;
      const rz = shz + (rewoven ? Math.sin(a) * 1.4 : 0.8);
      world.put('round', [rx, 0.95 + 0.08 * Math.sin(time * 4 + t), rz], [0.32, 0.36, 0.32], 0xffe49c, 0, 0, 0, 0.94);
    }
    if (rewoven) {
      // Cathedral Weave of Elastic Golden Loom Threads linking all 4 Finale islands & heritage beacons
      for (const [zA, zB] of [
        [6, -11.5],
        [-11.5, -29.0],
        [-29.0, -51.4],
      ]) {
        const mz = (zA + zB) / 2;
        const len = Math.abs(zA - zB);
        world.put('round', [0, 3.85, mz], [0.12, 0.12, len], 0xffe8a1, 0, 0, 0, 0.96);
        world.put('round', [-1.6, 3.3, mz], [0.07, 0.07, len], 0x5be7ff, 0, 0, 0, 0.72);
        world.put('round', [1.6, 3.3, mz], [0.07, 0.07, len], gold, 0, 0, 0, 0.72);
      }
      // Mini spinning waterwheel tribute beside Restored Home
      const miniWheel = pose([-6.0, 0.4, -48.6], [0.65, 0.65, 0.65], time * 1.5, 0, 0);
      const mw = sceneBuilder(miniWheel);
      mw.put('ring', [0, 0, 0], [3.2, 3.2, 0.4], 0xb18c4f, 0, Math.PI / 2, 0, 0.8);
      objects.push(...mw.objects);
    }
  } else if (isCh5) {
    // 1) Hanging West Memory Bell + Resonance Cord
    const bell = g.chapter.counterweight;
    const bellPos: V3 = [seaObjects.bellRingX, bell.y, seaObjects.bellPlinth[2]];
    world.put('round', bellPos, [0.76, 0.82, 0.76], 0xb18c4f);
    world.put(
      'ring',
      bellPos,
      [0.88, 0.88, 0.32],
      bell.seated || g.chapter.firstLinked ? 0xffe8a1 : gold,
      0,
      Math.PI / 2,
      0,
      bell.seated || g.chapter.firstLinked ? 0.95 : 0.75,
    );
    const cableLen = Math.max(0.2, 3.85 - bell.y);
    world.put('round', [bellPos[0], bell.y + cableLen / 2, bellPos[2]], [0.06, cableLen, 0.06], 0x93c5fd, 0, 0, 0, 0.8);
    if (g.chapter.firstLinked) {
      // Secondary memory resonance link tying West Bell into Vault socket
      world.put('round', [-1.8, 0.38, -13.9], [0.08, 0.08, 4.6], 0x93c5fd, 0, 0, 0, 0.88);
    }
    // 2) Inner Archive Seal Beacon
    const sealedOpen =
      g.chapter.milestone === 'archive_unsealed' || g.chapter.milestone === 'door_opened';
    const [asx, asy, asz] = seaObjects.archiveSeal;
    world.put(
      'round',
      [asx, asy + 1.48 + 0.08 * Math.sin(time * 3.5), asz],
      [0.44, 0.48, 0.44],
      sealedOpen ? 0x93c5fd : g.chapter.tied ? gold : 0x475569,
      0,
      0,
      0,
      sealedOpen ? 0.96 : g.chapter.tied ? 0.78 : 0.25,
    );
    // 3) Twin Massive Keeper's Door Vault Leaves (part smoothly apart when door_opened!)
    const doorOpen = g.chapter.milestone === 'door_opened';
    const [shx, shy, shz] = seaObjects.shrine;
    const doorOffset = doorOpen ? 1.05 : 0.34;
    for (const side of [-1, 1]) {
      world.put('block', [shx + side * doorOffset, shy + 1.55, shz], [0.62, 2.1, 0.24], 0x334155);
      world.put('ring', [shx + side * doorOffset, shy + 1.55, shz + 0.14], [0.46, 0.46, 0.08], doorOpen ? 0xffe49c : 0x60a5fa, 0, 0, 0, doorOpen ? 0.95 : 0.6);
    }
    if (doorOpen) {
      for (const [zA, zB] of [
        [6, -11.5],
        [-11.5, -29.0],
        [-29.0, -51.4],
      ]) {
        const mz = (zA + zB) / 2;
        const len = Math.abs(zA - zB);
        world.put('round', [0, 3.65, mz], [0.1, 0.1, len], 0x93c5fd, 0, 0, 0, 0.92);
      }
    }
  } else if (isCh4) {
    // Stranded Travelers on Traveler's Roost -> liberated & guided to Eye Beacon upon calm restoration
    const freed =
      g.chapter.milestone === 'travelers_freed' || g.chapter.milestone === 'calm_restored';
    const calm = g.chapter.milestone === 'calm_restored';
    const [tx, , tz] = stormObjects.travelerShelter;
    for (let t = 0; t < 2; t++) {
      const bob = 0.09 * Math.sin(time * 4.2 + t * 1.9);
      const pos: V3 = calm
        ? [t === 0 ? -1.45 : 1.45, 1.05 + bob, stormObjects.shrine[2] + 0.5]
        : freed
        ? [tx + (t === 0 ? 1.55 : 2.3), 1.45 + bob, tz - 2.6 - t * 1.4]
        : [tx + (t === 0 ? -0.25 : 0.35), 1.25 + bob, tz + 0.15];
      world.put('round', pos, [0.34, 0.4, 0.34], freed ? 0xffe49c : 0x7dd3fc, 0, 0, 0, freed ? 0.95 : 0.65);
      world.put('ring', pos, [0.54, 0.54, 0.16], calm ? 0xffe8a1 : 0xbae6fd, Math.PI / 2, time * 1.6, 0, 0.8);
    }
    if (calm) {
      // Calm golden-sky Loom stabilization filaments linking all four islands
      for (const [zA, zB] of [
        [6, -11.5],
        [-11.5, -29.0],
        [-29.0, -51.4],
      ]) {
        const mz = (zA + zB) / 2;
        const len = Math.abs(zA - zB);
        world.put('round', [0, 3.65, mz], [0.1, 0.1, len], 0xffe49c, 0, 0, 0, 0.94);
      }
    }
  } else if (isCh3 || isCh7) {
    // Chapter 3 & Open World render their landmarks explicitly above
  } else if (!isCh2) {
    // Pip's cage latch gate & ring (Chapter 1 only)
    const lr = g.chapter.latchRing;
    world.put('block', [lr[0], lr[1] - 0.18, lr[2]], [0.16, 0.75, 0.22], 0xbc9556);
    world.put('ring', lr, [0.58, 0.58, 0.32], gold, 0, Math.PI / 4, 0, g.chapter.rescued ? 0.3 : 0.8);
  } else {
    // Seed of Light glowing orb & aura + Grove transformation on revival
    const sp = g.chapter.seedPos;
    const sbob = 0.09 * Math.sin(time * 3.8);
    const seedPos: V3 = [sp[0], sp[1] + sbob, sp[2]];
    world.put('round', seedPos, [0.44, 0.48, 0.44], 0xffdf78, 0, 0, 0, 0.98);
    world.put('ring', seedPos, [0.7, 0.7, 0.18], 0x64ff9e, Math.PI / 2, time * 1.8, 0, 0.92);

    // Forest Canopy Bloom & Woven Golden Loom Root Filaments when Chapter 2 is revived
    const revived = g.chapter.milestone === 'revived';
    for (const [tx, ty, tz, s] of [
      [-5.6, -0.4, 6, 1.05],
      [6.1, -0.6, -13, 1.1],
      [5.9, -0.5, -28, 1.15],
      [-5.6, -0.4, -47, 1.25],
      [5.6, -0.4, -47, 1.25],
    ]) {
      for (let c = 0; c < 4; c++) {
        const ca = c * 1.57 + (revived ? time * 0.15 : 0);
        world.put(
          'round',
          [tx + Math.cos(ca) * 0.9 * s, ty + 3.4 * s + (c % 2) * 0.45, tz + Math.sin(ca) * 0.9 * s],
          [revived ? 2.4 * s : 1.5 * s, revived ? 1.55 * s : 0.8 * s, revived ? 2.4 * s : 1.5 * s],
          revived ? (c % 2 ? 0x58c97a : 0xffcb57) : 0x455a64,
          0,
          0,
          0,
          revived ? 0.55 : 0,
        );
      }
    }
    if (revived) {
      // Luminous golden Loom threads connecting the revived Grove sanctuaries
      for (const [zA, zB] of [
        [6, -13],
        [-13, -28],
        [-28, -49],
      ]) {
        const mz = (zA + zB) / 2;
        const len = Math.abs(zA - zB);
        world.put('round', [0, 3.6, mz], [0.09, 0.09, len], gold, 0, 0, 0, 0.95);
      }
    }
  }

  // Pip companion spirit (glowing cyan-gold orb + fluttering ear wisps)
  const pip = g.chapter.pip;
  const pipBob = 0.09 * Math.sin(time * 4.6);
  const pipPos: V3 = [pip[0], pip[1] + pipBob, pip[2]];
  world.put('round', pipPos, [0.34, 0.36, 0.34], 0x8ef3ff, 0, 0, 0, 0.96);
  world.put('ring', pipPos, [0.54, 0.54, 0.16], 0xffe49c, Math.PI / 2 + 0.2 * Math.sin(time * 3), time * 1.4, 0, 0.85);
  for (const side of [-1, 1]) {
    world.put(
      'round',
      [pipPos[0] + side * 0.22, pipPos[1] + 0.12, pipPos[2]],
      [0.14, 0.22, 0.08],
      0xc7fbff,
      0.2,
      0,
      -side * (0.55 + 0.18 * Math.sin(time * 9)),
      0.85,
    );
  }

  // Lantern Shrine / Heart-Tree / Village Aqueduct / Eye Beacon / Keeper's Door / Restored Home core
  const [shx, shy, shz] = g.level.shrine ?? ruins.shrine;
  const restored = g.chapter.restoredAny;
  const shrinePulse = restored ? 1 : 0.35 + 0.2 * Math.sin(time * 3.2);
  world.put(
    'round',
    [shx, shy + ((g.level.chapterId ?? 1) >= 2 ? 1.65 : 1.55), shz],
    [restored ? 0.62 : 0.36, restored ? 0.68 : 0.4, restored ? 0.62 : 0.36],
    restored
      ? isCh6
        ? 0xfde047
        : isCh5
        ? 0x93c5fd
        : isCh4
        ? 0xffe8a1
        : isCh3
        ? 0x5be7ff
        : isCh2
        ? 0x8cff9d
        : 0xffe694
      : 0x7aa4b0,
    0,
    0,
    0,
    shrinePulse,
  );
  if (restored) {
    world.put(
      'ring',
      [shx, shy + ((g.level.chapterId ?? 1) >= 2 ? 1.65 : 1.55), shz],
      [1.55, 1.55, 0.22],
      isCh6 ? 0xfde047 : isCh5 ? 0x93c5fd : isCh4 ? 0xffe49c : isCh3 ? 0x5be7ff : 0xffdf80,
      Math.PI / 2,
      time * 1.2,
      0,
      0.95,
    );
    for (const cp of g.level.checkpoints)
      world.put('round', [cp.feet[0], cp.feet[1] + 0.18, cp.feet[2]], [0.36, 0.24, 0.36], 0xffdf80, 0, 0, 0, 0.9);
  }

  // Highlight current active target (swing anchor, bridge ring, or cage latch)
  const a = g.targetPoint;
  if (g.canAttach() || g.attached) {
    const k = 0.96 + 0.05 * Math.sin(time * 4);
    world.put('ring', a, [k, k, 0.34], 0xffe8a1, 0, 0, 0, 1);
  }
  if (g.attached) {
    const h = g.hand,
      sag = g.rope ? Math.min(0.7, Math.max(0, g.rope - g.distance()) * 0.48) : 0.04;
    let last = h;
    for (let i = 1; i <= 16; i++) {
      const t = i / 16,
        p: V3 = [
          h[0] + (a[0] - h[0]) * t,
          h[1] + (a[1] - h[1]) * t - sag * 4 * t * (1 - t),
          h[2] + (a[2] - h[2]) * t,
        ];
      const dx = p[0] - last[0],
        dy = p[1] - last[1],
        dz = p[2] - last[2],
        len = Math.hypot(dx, dy, dz);
      world.put(
        'round',
        [(last[0] + p[0]) / 2, (last[1] + p[1]) / 2, (last[2] + p[2]) / 2],
        [0.058, 0.058, len + 0.045],
        i % 4 ? 0xffce57 : 0xffedab,
        -Math.asin(dy / (len || 1)),
        Math.atan2(dx, dz),
        0,
        1,
      );
      last = p;
    }
  }
  return objects.concat(world.objects);
}
