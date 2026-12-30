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
/** Four lines. On the smallest phone, under everything that the shell can show, 90 points are left for the picture. */
const LEAST_PANEL = 128;
/** Border of the paper and the gap below it. */
const PANEL_EDGE = 15;
const inSteps = (points: number): number => Math.ceil(points / STEP) * STEP;

export interface Size {
  width: number;
  height: number;
}
/** Around a drawing. */
const AIR = 8;
/** As small as a button it says nothing any more, and with no room at all it would lie behind the words. */
const LEAST_DRAWING = 0.2;

/**
 * Where a drawing stands when there is no 3D picture: in the middle, smaller when the middle is low, and as far to the side as the round
 * buttons need. beside = points that they take, counted from their edge of the screen. shift = points away from them. scale 0 = not at all.
 */
export function drawingOf({ room, own, beside }: { room: Size; own: Size; beside: number }): {
  scale: number;
  shift: number;
} {
  const free = room.width - beside;
  const low = (room.height - 2 * AIR) / own.height;
  const narrow = beside > 0 ? (free - 2 * AIR) / own.width : 1;
  const scale = Math.min(1, low, narrow);
  if (scale < LEAST_DRAWING) return { scale: 0, shift: 0 };
  return { scale, shift: Math.max(0, (room.width + own.width * scale) / 2 + AIR - free) };
}

/** One column of round buttons lies beside the subject, two would lie on it. */
const ONE_COLUMN = 100;
/** Where a low middle needs a second column of round buttons, the camera makes room for them. beside = as in drawingOf. */
export const coveredBeside = (beside: number, leftHanded: boolean): { left?: number; right?: number } =>
  beside <= ONE_COLUMN ? {} : { [leftHanded ? 'left' : 'right']: beside };

/** panelMost = text on the panel; at least half of what is free belongs to the picture, longer texts scroll. covers = what the camera has to avoid. */
export function frameOf({ height, top, bottom, head, panel, foot }: Measures): {
  panelMost: number;
  covers: { top: number; bottom: number };
} {
  return {
    panelMost: Math.max(LEAST_PANEL, Math.round((height - top - head - bottom - foot) / 2) - PANEL_EDGE),
    // where nobody talks nothing can grow at the top, and a low phone needs every point: somebody would stand behind the panel
    covers: { top: head ? inSteps(top + head) : top, bottom: inSteps(bottom + panel + foot) },
  };
}
