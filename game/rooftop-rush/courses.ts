import { road, rooftops, type Obstacle, type Path, type Segment, type Track } from './track';

export type Theme = 'sunset' | 'harbor' | 'neon';
export type Fork = { start: number; end: number; low: Path; high: Path };
export type Route = Track & { launches: Segment[]; obstacles: Obstacle[] };
type Design = {
  name: string; theme: Theme; difficulty: string; finish: number;
  shared: Path; forks: Fork[]; checkpoints: number[];
};
export type Course = Design & { routes: Route[] };

// One bit per junction. References are shared across route variants, so the
// renderer builds each stretch once and physics never sees the unused road.
function compile(design: Design): Course {
  const routes = Array.from({ length: 1 << design.forks.length }, (_, mask) => {
    const parts = [design.shared, ...design.forks.map((fork, i) => mask & (1 << i) ? fork.high : fork.low)];
    const segments = parts.flatMap(part => part.segments).sort((a,b) => a.start-b.start);
    const obstacles = parts.flatMap(part => part.obstacles ?? []).sort((a,b) => a.x-b.x);
    const launches = segments.filter(s => s.grade > 0.4);
    return {name: design.name, finish: design.finish, segments, obstacles, launches};
  });
  return { ...design, routes };
}

function ramp(lip: number, rise: number, y = 0) {
  return [road(lip-10, lip-7, y, 0.72), road(lip-7, lip, y+0.72, rise-0.72)];
}
function gate(x: number, limit: number): Obstacle {
  return { kind:'gate', x, limit };
}
function cargo(x: number, height: number, bottom = 0): Obstacle {
  return { kind:'cargo', x, height, bottom, width: 1.8 };
}

// Upper decks skip the inspection barrier, but require a longer flight onto
// a raised landing. The grade returns to zero before the routes rejoin.
function skyway(start: number, end: number, gap: number): Path {
  const lip = start+16;
  return {segments:[
    road(start,lip-10), ...ramp(lip,5.25),
    road(lip+gap, end-29,1.35,0,'steel'),
    road(end-29,end-9,1.35,-1.35), road(end-9,end),
  ]};
}

export const courses: Course[] = [
  compile({
    name:rooftops.name, theme:'sunset', difficulty:'Rookie', finish:rooftops.finish,
    shared:rooftops, forks:[], checkpoints:[],
  }),
  compile({
    name:'Harbor Dash', theme:'harbor', difficulty:'Sport', finish:390,
    shared:{
      segments:[
        road(-20,20), ...ramp(30,3.95), road(37,58), road(58,72,0,0,'steel'),
        ...ramp(82,4.4), road(92,114),
        road(205,234), ...ramp(244,4.55), road(254,273), road(273,285,0,0,'paint'),
        road(285,331), ...ramp(341,5.15), road(354,414),
      ],
      obstacles:[cargo(39,1.65), cargo(255.2,1.45), gate(298,46), cargo(355.3,1.4)],
    },
    forks:[{
      start:114, end:205,
      low:{
        segments:[road(114,134,0,0,'paint'), road(134,159), ...ramp(169,4), road(178,205)],
        obstacles:[gate(128,36), cargo(180,1.5)],
      },
      high:skyway(114,205,14),
    }],
    checkpoints:[210],
  }),
  compile({
    name:'Neon Heights', theme:'neon', difficulty:'Expert', finish:632,
    shared:{
      segments:[
        road(-20,20), ...ramp(30,4.55), road(40,58), road(58,72,0,0,'paint'), road(72,104),
        road(201,234), ...ramp(244,5.1), road(255,289), ...ramp(299,5.2),
        road(314,324), road(324,340,0,0,'paint'), road(340,396),
        road(515,529), ...ramp(539,4.75), road(550,582), ...ramp(592,5.23), road(603,656),
      ],
      obstacles:[cargo(41.25,1.65), gate(83,44), cargo(256.2,1.6), gate(352,38),
        cargo(551.3,1.65), cargo(604.23,1.35)],
    },
    forks:[
      {
        start:104, end:201,
        low:{
          segments:[road(104,120), ...ramp(130,4.4), road(140,166), road(166,189,0,0,'paint'), road(189,201)],
          obstacles:[cargo(142,1.85),gate(183,42)],
        },
        high:skyway(104,201,15.5),
      },
      {
        start:396, end:515,
        low:{
          segments:[road(396,428,0,0,'paint'), road(428,452), ...ramp(462,4.8), road(473,515)],
          obstacles:[gate(421,34), cargo(474.3,1.6)],
        },
        high:{
          segments:[
            road(396,402), ...ramp(412,5.25), road(424,458,1.35),
            ...ramp(468,4.38,1.35), road(482,515),
          ],
          obstacles:[cargo(425.2,1.18,1.35), cargo(483.5,1.9)],
        },
      },
    ],
    checkpoints:[206,370,500],
  }),
];
