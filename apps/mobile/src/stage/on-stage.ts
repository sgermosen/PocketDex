/** How a screen shares its place with the 3D picture. Points of the screen, no React. */

export interface Measures {
  height: number;
  /** Edges that belong to the phone and the shell: safe areas, HUD, tab bar. */
  top: number;
  bottom: number;
  /** What the screen itself has laid there, as measured. 0 = nothing. */
  head: number;
  panel: number;
  foot: number;
}
/** A bubble with one more line must not move the camera. */
const STEP = 40;
const LEAST_PANEL = 140;
const inSteps = (points: number): number => Math.ceil(points / STEP) * STEP;

/** panelMost = at least half of what is free belongs to the picture, a longer panel scrolls. covers = what the camera has to avoid. */
export function frameOf({ height, top, bottom, head, panel, foot }: Measures): {
  panelMost: number;
  covers: { top: number; bottom: number };
} {
  return {
    panelMost: Math.max(LEAST_PANEL, Math.round((height - top - head - bottom - foot) / 2)),
    covers: { top: inSteps(top + head), bottom: inSteps(bottom + panel + foot) },
  };
}
