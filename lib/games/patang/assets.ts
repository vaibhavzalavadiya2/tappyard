// Optional hand-drawn image loader for Patang [HUMAN] assets.
// Only requests files discovered on disk by the Server Component manifest so missing files
// fall back cleanly to procedural art with ZERO 404 console errors.

import type { PatangAvailableAssets } from './types';

export class PatangAssetBank {
  private images = new Map<string, HTMLImageElement>();
  private ready = new Set<string>();

  public loadFromManifest(assets?: PatangAvailableAssets): void {
    if (typeof window === 'undefined' || !assets) return;
    for (const file of assets.sprites) {
      if (this.images.has(file)) continue;
      const img = new Image();
      img.onload = () => {
        if (img.naturalWidth > 0) this.ready.add(file);
      };
      img.onerror = () => {
        // Ignore gracefully and stay on procedural fallback
      };
      img.src = `/games/patang/${file}`;
      this.images.set(file, img);
    }
  }

  public get(file: string): HTMLImageElement | null {
    if (!this.ready.has(file)) return null;
    return this.images.get(file) ?? null;
  }
}

export const patangAssets = new PatangAssetBank();
