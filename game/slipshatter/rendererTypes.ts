import type { SlipShatterSimulation } from './simulation';

export interface TouchIndicatorState {
  visible: boolean;
  worldTargetX: number;
  worldTargetY: number;
  anchorX: number; // CSS px under finger
  anchorY: number;
}

export interface GameRenderer {
  readonly isWebGL: boolean;
  resize(cssWidth: number, cssHeight: number, dpr: number): void;
  render(sim: SlipShatterSimulation, timeSec: number, touchHint: TouchIndicatorState): void;
  screenToWorld(cssX: number, cssY: number): { x: number; y: number };
  dispose(): void;
}
