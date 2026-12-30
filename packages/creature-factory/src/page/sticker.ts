import type { LoadedModel } from './model.ts';
import { cropped, photograph, type Shot } from './portrait.ts';
import type { Studio } from './studio.ts';

/** Drawn larger than needed, for smooth edges and because the border is cut away. */
const LARGER = 2.5;
const FARTHEST = 2;

/** The distance is measured on the standing figure, but a waving arm or a long ear may need more. */
function reachesOut(drawn: HTMLCanvasElement): boolean {
  const { width, height } = drawn;
  const copy = document.createElement('canvas');
  copy.width = width;
  copy.height = height;
  const c = copy.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  c.drawImage(drawn, 0, 0);
  const seen = (x: number, y: number, w: number, h: number) =>
    c.getImageData(x, y, w, h).data.some((value, i) => i % 4 === 3 && value > 12);
  // there is always enough room below: everybody stands on the ground
  return seen(0, 0, width, 1) || seen(0, 0, 1, height) || seen(width - 1, 0, 1, height);
}

/** The cut-out picture for the album. The camera steps back until the whole figure is in it. */
export function stickerOf(studio: Studio, model: LoadedModel, shot: Shot): HTMLCanvasElement {
  const large = { ...shot, size: Math.round(shot.size * LARGER) };
  let room = shot.room ?? 1;
  let drawn = photograph(studio, model, large);
  while (room < FARTHEST && reachesOut(drawn)) {
    room *= 1.15;
    drawn = photograph(studio, model, { ...large, room });
  }
  return cropped(drawn, shot.size);
}
