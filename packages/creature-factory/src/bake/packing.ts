/** Places painted cells on one texture. */
export interface Box {
  w: number;
  h: number;
}
export interface Placed {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Packing {
  width: number;
  height: number;
  /** All boxes were shrunk by this factor to fit. */
  scale: number;
  places: Placed[];
}

/** Cells start and end on JPEG blocks, so that neighbours never bleed into each other. */
const BLOCK = 8;
export const PADDING = 4;

function shelves(boxes: readonly Box[], order: readonly number[], scale: number, width: number, height: number) {
  const places: Placed[] = [];
  let x = 0;
  let y = 0;
  let shelf = 0;
  for (const i of order) {
    const w = Math.max(4, Math.round(boxes[i].w * scale));
    const h = Math.max(4, Math.round(boxes[i].h * scale));
    const outerW = Math.ceil((w + PADDING * 2) / BLOCK) * BLOCK;
    const outerH = Math.ceil((h + PADDING * 2) / BLOCK) * BLOCK;
    if (x + outerW > width) {
      x = 0;
      y += shelf;
      shelf = 0;
    }
    if (outerW > width || y + outerH > height) return null;
    places[i] = { x: x + PADDING, y: y + PADDING, w: outerW - PADDING * 2, h: outerH - PADDING * 2 };
    x += outerW;
    shelf = Math.max(shelf, outerH);
  }
  return places;
}

/** Smallest texture (sides are powers of two) that holds all boxes; shrinks them when the largest is too small. */
export function pack(boxes: readonly Box[], [widest, highest]: readonly [number, number]): Packing {
  const order = boxes.map((_, i) => i).sort((a, b) => boxes[b].h - boxes[a].h || boxes[b].w - boxes[a].w || a - b);
  for (let scale = 1; scale > 0.05; scale *= 0.94) {
    for (let side = 64; side <= widest; side *= 2) {
      for (const height of [side / 2, side]) {
        const width = side;
        if (height > highest) continue;
        const places = shelves(boxes, order, scale, width, height);
        if (places) return { width, height, scale, places };
      }
    }
  }
  throw new Error('Too many painted parts for one texture');
}
