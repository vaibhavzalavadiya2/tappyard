import type { ChapterId, Milestone } from './chapter';
export type V3 = [number, number, number];
export interface Solid {
  center: V3;
  size: V3;
  material: 'island' | 'stone' | 'beam';
}
export interface Crossing {
  id: string;
  chapterId?: ChapterId;
  solids: Solid[];
  anchor: V3;
  anchors?: V3[];
  hinge?: V3;
  span?: number;
  socketZ?: number;
  deck?: Solid;
  shrine?: V3;
  memoryStone?: V3;
  seedPedestal?: V3;
  powerConduit?: V3;
  checkpoints: { id: string; feet: V3; platform: number }[];
}

// Metres, Y up. North (-Z) leads from the workshop to the lantern terrace.
export const crossing: Crossing = {
  id: 'broken-path/playground',
  solids: [
    { center: [0, -1.5, 6], size: [7.6, 3, 9], material: 'island' },
    { center: [0, -1.65, -11], size: [8, 3, 8], material: 'island' },
    { center: [-2.7, 0.28, 4.8], size: [1.5, 0.56, 1.5], material: 'stone' },
    { center: [3.1, 2.8, -8.4], size: [0.65, 5.9, 0.8], material: 'stone' },
    { center: [3.1, 5.9, -5.7], size: [0.46, 0.42, 6.4], material: 'beam' },
    { center: [1.45, 5.9, -2.65], size: [3.8, 0.42, 0.42], material: 'beam' },
    { center: [0, -1.65, -25.5], size: [8, 3, 9], material: 'island' },
    { center: [0, -1.8, -42.5], size: [9, 3, 8], material: 'island' },
    { center: [3.3, 2.6, -39.7], size: [.7, 5.8, .8], material: 'stone' },
    { center: [3.3, 5.5, -36.9], size: [.45, .4, 6], material: 'beam' },
    { center: [1.65, 5.5, -34.15], size: [3.7, .4, .45], material: 'beam' },
    { center: [-2.55, .85, -24.5], size: [1.4,2,1.35], material: 'stone' },
    { center: [0, .18, -43], size: [1.9,.96,1.8], material: 'stone' },
  ],
  anchor: [0, 5.3, -2.65],
  checkpoints: [
    { id: 'workshop', feet: [0, 0, 5.4], platform: 0 },
    { id: 'terrace', feet: [0, -0.15, -9.4], platform: 1 },
    { id: 'lantern-house', feet: [0, -.15, -26.1], platform: 6 },
    { id: 'shrine', feet: [0, -.30, -40.8], platform: 7 },
  ],
};

export const ruins = {
  hinge: [0,-.15,-21] as V3,
  span: 6,
  deck: {center: [0,-.35,-18], size: [4.8,.4,6], material: 'beam'} satisfies Solid,
  cage: [-2.55,-.15,-24.5] as V3,
  finalAnchor: [0,5.05,-34.15] as V3,
  shrine: [0,-.30,-43] as V3,
};

export const SAVE_KEY = 'tappyard:mender:checkpoint:v1';
export interface Progress {checkpoint:number; milestone: Milestone;}
export function decodeProgress(raw: string | null, level: Crossing):Progress {
  const start:Progress={checkpoint:0,milestone:'broken'};
  try {
    const data = JSON.parse(raw ?? 'null');
    if(data?.level!==level.id)return start;
    const checkpoint=level.checkpoints.findIndex(cp=>cp.id===data.checkpoint);
    if(checkpoint<0)return start;
    if(data.version===1)return checkpoint<=1 ? {checkpoint,milestone:'broken'} : start;
    if(data.version!==2)return start;
    const milestone=data.milestone;
    if((milestone==='broken' && checkpoint<=1) || (milestone==='tied' && (checkpoint===1 || checkpoint===2)) ||
       (milestone==='rescued' && checkpoint>=2) || (milestone==='restored' && checkpoint===3))return {checkpoint,milestone};
    return start;
  } catch {
    return start;
  }
}
export function encodeProgress(checkpoint:number,milestone:Milestone,level:Crossing) {
  return JSON.stringify({version:2,level:level.id,checkpoint:level.checkpoints[checkpoint].id,milestone});
}

export const CAMPAIGN_KEY = 'tappyard:mender:campaign:v1';

export interface CampaignSave {
  version: 1;
  activeChapter: ChapterId;
  unlockedChapter: ChapterId;
  ch2Checkpoint: number;
  ch2Milestone: Milestone;
  ch2MemoryRead: boolean;
  ch3Checkpoint: number;
  ch3Milestone: Milestone;
  ch3MemoryRead: boolean;
}

export function defaultCampaign(): CampaignSave {
  return {
    version: 1,
    activeChapter: 1,
    unlockedChapter: 1,
    ch2Checkpoint: 0,
    ch2Milestone: 'dormant',
    ch2MemoryRead: false,
    ch3Checkpoint: 0,
    ch3Milestone: 'stopped',
    ch3MemoryRead: false,
  };
}

export function decodeCampaign(
  raw: string | null,
  maxCh2Checkpoints = 4,
  maxCh3Checkpoints = 4,
): CampaignSave {
  const base = defaultCampaign();
  try {
    const d = JSON.parse(raw ?? 'null');
    if (d?.version !== 1) return base;
    const activeChapter: ChapterId = d.activeChapter === 3 ? 3 : d.activeChapter === 2 ? 2 : 1;
    const rawUnlocked = d.unlockedChapter === 3 ? 3 : d.unlockedChapter === 2 ? 2 : 1;
    const unlockedChapter: ChapterId =
      rawUnlocked >= activeChapter ? (rawUnlocked as ChapterId) : activeChapter;
    const cp2 =
      typeof d.ch2Checkpoint === 'number' && d.ch2Checkpoint >= 0 && d.ch2Checkpoint < maxCh2Checkpoints
        ? Math.floor(d.ch2Checkpoint)
        : 0;
    const m2 = d.ch2Milestone;
    const validCh2 =
      (m2 === 'dormant' && cp2 <= 1) ||
      (m2 === 'bridged' && (cp2 === 1 || cp2 === 2)) ||
      (m2 === 'carrying' && cp2 >= 2) ||
      (m2 === 'revived' && cp2 === 3);

    const cp3 =
      typeof d.ch3Checkpoint === 'number' && d.ch3Checkpoint >= 0 && d.ch3Checkpoint < maxCh3Checkpoints
        ? Math.floor(d.ch3Checkpoint)
        : 0;
    const m3 = d.ch3Milestone;
    const validCh3 =
      (m3 === 'stopped' && cp3 <= 1) ||
      (m3 === 'weighted' && cp3 === 1) ||
      (m3 === 'rotated' && (cp3 === 1 || cp3 === 2)) ||
      (m3 === 'routed' && cp3 >= 2) ||
      (m3 === 'water_restored' && cp3 === 3);

    return {
      version: 1,
      activeChapter,
      unlockedChapter,
      ch2Checkpoint: validCh2 ? cp2 : 0,
      ch2Milestone: validCh2 ? m2 : 'dormant',
      ch2MemoryRead: Boolean(d.ch2MemoryRead),
      ch3Checkpoint: validCh3 ? cp3 : 0,
      ch3Milestone: validCh3 ? m3 : 'stopped',
      ch3MemoryRead: Boolean(d.ch3MemoryRead),
    };
  } catch {
    return base;
  }
}

export function encodeCampaign(save: CampaignSave): string {
  return JSON.stringify(save);
}
