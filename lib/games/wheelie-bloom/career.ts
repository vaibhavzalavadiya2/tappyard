import { WHEELIE_CONFIG } from './config';
import type { WheelieBloomHudSnapshot } from './types';

function paint(name: string, xp: number, red: string, dark: string, light: string) {
  return { name, xp, colors: { ...WHEELIE_CONFIG.COLORS, bikeRed: red, bikeRedDark: dark, bikeRedLight: light } };
}
export const bikes = [
  paint('Classic Red', 0, '#f04432', '#b8291e', '#ff6b57'),
  paint('Midnight Black', 150, '#252f46', '#090e22', '#adc5ed'),
  paint('Neon Rider', 500, '#25f2cc', '#068dac', '#ceffff'),
  paint('Golden Racer', 1100, '#ffb81b', '#c4710f', '#fff1ab'),
  paint('Cyber Phantom', 2000, '#ac6bff', '#6322dd', '#fb91fa'),
  paint('Rainbow Legend', 3400, '#ff57a6', '#623cc8', '#6dfffc'),
];
export type Paint = typeof bikes[number]['colors'];

export const routes = [
  { name: 'Sunset City', xp: 0, sky: '#050F2B', horizon: '#101F47', light: '#f7796a' },
  { name: 'Tokyo Neon', xp: 300, sky: '#170d36', horizon: '#612472', light: '#ff49ae' },
  { name: 'Desert Highway', xp: 780, sky: '#241537', horizon: '#a04646', light: '#ffb050' },
  { name: 'Winter Festival', xp: 1500, sky: '#061f38', horizon: '#387796', light: '#bcefff' },
  { name: 'Tropical Coast', xp: 2600, sky: '#07163a', horizon: '#15747f', light: '#68ffe2' },
  { name: 'Space Highway', xp: 4200, sky: '#060720', horizon: '#392566', light: '#997bff' },
];
export type GarageTab = 'bike' | 'route';
export const unlocks = [...bikes, ...routes].sort((a,b) => a.xp - b.xp);

export interface Career {
  xp: number;
  bike: number;
  route: number;
  day: string;
  completed: string[];
}

export function utcDay(): string {
  return new Date().toISOString().slice(0, 10);
}

export function loadCareer(raw?: Partial<Career>): Career {
  const xp = Number.isSafeInteger(raw?.xp) ? Math.max(0, raw!.xp!) : 0;
  const pick = (catalog: { xp: number }[], index = 0) =>
    Number.isInteger(index) && catalog[index]?.xp <= xp ? index : 0;
  return {
    xp, bike: pick(bikes, raw?.bike), route: pick(routes, raw?.route),
    day: typeof raw?.day === 'string' ? raw.day : '',
    completed: Array.isArray(raw?.completed) ? raw.completed.filter(key => typeof key === 'string') : [],
  };
}

const ranks = [
  { name: 'Bronze', points: 0 }, { name: 'Silver', points: 6000 },
  { name: 'Gold', points: 12000 }, { name: 'Platinum', points: 22000 },
  { name: 'Legend', points: 40000 },
];

export function rankFor(score: number) {
  const next = ranks.find(r => score < r.points);
  const index = next ? ranks.indexOf(next) - 1 : ranks.length - 1;
  return { current: ranks[index], next };
}

type Results = Pick<WheelieBloomHudSnapshot, 'score' | 'hits' | 'bestChain' | 'diamonds' | 'perfectHits' | 'accuracy' | 'fevers'>;
const missions = [
  { key: 'chain', text: 'Link 10 stars in one shot', done: (s: Results) => s.bestChain >= 10 },
  { key: 'aim', text: 'Land 5 perfect hits', done: (s: Results) => s.perfectHits >= 5 },
  { key: 'score', text: 'Score 10,000 points', done: (s: Results) => s.score >= 10000 },
  { key: 'fever', text: 'Start Bloom Fever twice', done: (s: Results) => s.fevers >= 2 },
  { key: 'accuracy', text: 'Reach 70% accuracy with 10+ hits', done: (s: Results) => s.hits >= 10 && s.accuracy >= 70 },
];

export function missionsFor(day: string) {
  const start = Math.floor(Date.parse(day) / 86400000) || 0;
  return [0, 1, 2].map(i => missions[(start + i) % missions.length]);
}

export function completeRide(career: Career, stats: Results, day: string): Career {
  const completed = day === career.day ? [...career.completed] : [];
  const before = completed.length;
  for (const goal of missionsFor(day)) {
    if (!completed.includes(goal.key) && goal.done(stats)) completed.push(goal.key);
  }
  const earned = 50 + Math.min(100, stats.hits * 4) + stats.diamonds * 25 + (completed.length - before) * 75;
  return { ...career, completed, day, xp: career.xp + earned };
}
