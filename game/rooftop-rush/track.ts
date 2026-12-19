export type Surface = 'asphalt' | 'steel' | 'paint';
export type Segment = { start: number; end: number; y: number; grade: number; surface: Surface };
export type Obstacle =
  | { kind: 'cargo'; x: number; bottom: number; width: number; height: number }
  | { kind: 'gate'; x: number; limit: number };
export type Path = { segments: Segment[]; obstacles?: Obstacle[] };
export type Track = Path & { name: string; finish: number };
export const GATE_RANGE = 32;

export function road(start: number, end: number, y = 0, rise = 0, surface: Surface = 'asphalt'): Segment {
  return { start, end, y, grade: rise / (end - start), surface };
}

export const practice: Track = {
  name: 'Test strip', finish: 182,
  segments: [
    road(-20, 26), road(26, 35, 0, 0.7), road(35, 45, 0.7),
    road(45, 56, 0.7, -0.7), road(56, 82), road(82, 112, 0, 0, 'paint'),
    road(112, 134), road(134, 159, 0, 0, 'steel'), road(159, 220),
  ],
};

// Gentle entries let the suspension extend before each lip. Empty intervals
// have no collision surface. The first jump has a continuous safety deck.
export const rooftops: Track = {
  name: 'Sunset Run', finish: 205,
  segments: [
    road(-20, 17), road(17, 20, 0, 0.55), road(20, 26, 0.55, 2.7),
    road(26, 48), road(48, 57, 0, 0, 'steel'), road(57, 64),
    road(64, 67, 0, 0.7), road(67, 73, 0.7, 3.25),
    road(80, 100), road(100, 109, 0, 0, 'paint'), road(109, 112),
    road(112, 115, 0, 0.75), road(115, 122, 0.75, 4.15),
    road(133, 162), road(162, 165, 0, 0.8), road(165, 172, 0.8, 4.55),
    road(186, 235),
  ],
};

export function sample(track: Track, x: number) {
  return track.segments.find(s => x >= s.start && x < s.end);
}

export function height(s: Segment, x: number) {
  return s.y + s.grade * (x - s.start);
}

