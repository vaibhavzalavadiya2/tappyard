import { WHEELIE_CONFIG, clamp } from '@/lib/games/wheelie-bloom/config';

export interface CameraMetrics {
  width: number;
  height: number;
  dpr: number;
  /** Screen pixels per world unit. */
  scale: number;
  /** Screen Y pixel of the asphalt tire-contact surface. */
  roadY: number;
  /** Screen X pixel of the motorcycle rear wheel axle. */
  bikeScreenX: number;
  /** Horizontal world X visible at the left edge. */
  leftWorldX: number;
  /** Horizontal world X visible at the right edge. */
  rightWorldX: number;
  /** Distance from right edge of front tire to right screen edge (world units). */
  lookaheadUnits: number;
  /** True when viewport is portrait mobile/tablet. */
  isPortrait: boolean;
  /** True when viewport is short landscape phone. */
  isCompactLandscape: boolean;
}

/**
 * Responsive normalized camera mapping world (wx, alt) coordinates onto any screen aspect ratio.
 * Keeps bike substantial (25-31% width on portrait phones, 15-22% on landscape/desktop),
 * reserves 70-78% open midnight sky, and guarantees fair lookahead across all devices.
 */
export function computeCamera(
  cssWidth: number,
  cssHeight: number,
  devicePixelRatio: number,
  bikeWorldX: number,
  qualityCapDpr: number,
): CameraMetrics {
  const width = Math.max(280, cssWidth);
  const height = Math.max(260, cssHeight);
  const dpr = Math.min(Math.max(1, devicePixelRatio || 1), qualityCapDpr);
  const aspect = width / height;
  const isPortrait = aspect < 0.85;
  const isCompactLandscape = height < 460 && aspect >= 1.25;

  // Road line leaves ~14-18% dark asphalt strip at bottom for grounded feel + safe areas
  const roadRatio = isCompactLandscape ? 0.85 : isPortrait ? 0.83 : 0.84;
  const roadY = Math.round(height * roadRatio);

  // Reserve clean headroom under top HUD so highest fireworks never clip
  const topHudReserve = isCompactLandscape ? 42 : isPortrait ? 64 : 58;
  const usableSkyPx = Math.max(180, roadY - topHudReserve);

  const heightScale = usableSkyPx / WHEELIE_CONFIG.WORLD.skyBandUnits;
  const desiredBikeFraction = isPortrait ? 0.305 : isCompactLandscape ? 0.195 : 0.175;
  const bikeWidthScale = (width * desiredBikeFraction) / WHEELIE_CONFIG.WORLD.bikeSpanUnits;

  // Ensure both sky band fits AND portrait phone has generous horizontal lookahead (>= 270u ahead)
  let scale = Math.min(heightScale, bikeWidthScale * 1.12);
  if (isPortrait) {
    scale = Math.min(heightScale, (width * 0.305) / WHEELIE_CONFIG.WORLD.bikeSpanUnits);
  }
  scale = clamp(scale, 0.52, 2.2);

  // Position rear wheel slightly left-of-center for spacious forward sightline
  const bikeScreenX = Math.round(width * (isPortrait ? 0.21 : isCompactLandscape ? 0.24 : 0.26));

  const leftWorldX = bikeWorldX - bikeScreenX / scale;
  const rightWorldX = bikeWorldX + (width - bikeScreenX) / scale;
  const lookaheadUnits = rightWorldX - (bikeWorldX + WHEELIE_CONFIG.BIKE.wheelbase);

  return {
    width,
    height,
    dpr,
    scale,
    roadY,
    bikeScreenX,
    leftWorldX,
    rightWorldX,
    lookaheadUnits,
    isPortrait,
    isCompactLandscape,
  };
}

export function worldToScreenX(cam: CameraMetrics, wx: number, bikeWorldX: number): number {
  return cam.bikeScreenX + (wx - bikeWorldX) * cam.scale;
}

export function worldToScreenY(cam: CameraMetrics, alt: number): number {
  return cam.roadY - alt * cam.scale;
}
