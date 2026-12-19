export type GlowColor = 'gold' | 'coral' | 'turquoise' | 'white' | 'blue';

export interface GlowAtlas {
  gold: HTMLCanvasElement;
  coral: HTMLCanvasElement;
  turquoise: HTMLCanvasElement;
  white: HTMLCanvasElement;
  blue: HTMLCanvasElement;
}

function makeRadialSprite(inner: string, mid: string, outer: string, size = 64): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const half = size * 0.5;
  const g = ctx.createRadialGradient(half, half, 0, half, half, half);
  g.addColorStop(0, inner);
  g.addColorStop(0.32, mid);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

let cachedAtlas: GlowAtlas | null = null;

/**
 * Shared pre-rendered soft glow sprites (zero per-frame shadowBlur or radial gradients).
 */
export function getGlowAtlas(): GlowAtlas {
  if (cachedAtlas) return cachedAtlas;
  cachedAtlas = {
    gold: makeRadialSprite('rgba(255,240,197,0.95)', 'rgba(255,211,78,0.48)', 'rgba(255,211,78,0)'),
    coral: makeRadialSprite('rgba(255,220,210,0.92)', 'rgba(255,89,102,0.46)', 'rgba(255,89,102,0)'),
    turquoise: makeRadialSprite('rgba(220,255,246,0.92)', 'rgba(54,215,181,0.46)', 'rgba(54,215,181,0)'),
    white: makeRadialSprite('rgba(255,255,255,0.96)', 'rgba(255,240,197,0.42)', 'rgba(255,240,197,0)'),
    blue: makeRadialSprite('rgba(220,245,255,0.92)', 'rgba(78,191,255,0.46)', 'rgba(78,191,255,0)'),
  };
  return cachedAtlas;
}
