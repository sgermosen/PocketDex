import type { Kind } from './look/types.ts';

export interface Budget {
  /** Triangles of the body. Writers never count them: a busy design is built a little coarser until it fits. */
  triangles: number;
  /** Largest width and height of the painted skin in pixels. */
  skin: readonly [width: number, height: number];
  /** Largest side of the texture with eyes, mouths and stickers. */
  face: number;
}

/** What a finished model may cost. */
export const BUDGET: Readonly<Record<Kind, Budget>> = {
  creatures: { triangles: 7000, skin: [1024, 1024], face: 512 },
  props: { triangles: 3600, skin: [1024, 512], face: 256 },
  avatar: { triangles: 2200, skin: [512, 512], face: 256 },
};

/** Every further face brings eight expressions of its own, so the body has to leave room for them. */
export const TRIANGLES_OF_A_FACE = 1000;
/** Nobody gets more than this, with all expressions. */
export const MOST_TRIANGLES = 12_000;
export const MOST_BYTES = 500_000;
