import type { Piece } from '../assemble.ts';
import { clamp } from '../geometry/math.ts';
import type { ColorSpec } from '../look/types.ts';
import { type Airbrush, touches } from './airbrush.ts';
import { type Box, PADDING, pack } from './packing.ts';

/**
 * How the skin of a creature is cut into pictures. Plain parts share a few pixels of their colour, airbrushed and banded
 * parts get a narrow strip, painted and knitted ones a picture of their own. The same layout is used by the
 * metallic-roughness, the normal and the glow texture.
 */
export interface Cell extends Box {
  kind: 'plain' | 'strip' | 'picture';
  piece: Piece;
  girth: number;
  length: number;
  /** Soft paint that lies on this part. */
  sprays: Airbrush[];
  /** Flat parts show the same picture on both sides, unless the front has a blush: then there are two pictures. */
  split: boolean;
  /** Flat parts may have an edge in another colour: a narrow strip beside the picture. */
  edge: boolean;
}

const PIXELS_PER_UNIT = 230;
/** Enough for a soft blush on an otherwise plain part. */
const SPRAYED_PIXELS_PER_UNIT = 112;
const STRIP = 64;
export const EDGE = 8;

export const isFade = (c: ColorSpec): c is [string, string, number?, number?] => Array.isArray(c);
export const roughnessOf = (p: Piece): number => clamp(p.spec.rough ?? p.finish.rough);
export const glowOf = (p: Piece): number => clamp(p.spec.glow ?? p.finish.glow ?? 0);
export const hasRelief = (p: Piece): boolean => !!p.finish.relief && (p.spec.relief ?? 1) > 0;

/** Two parts with the same key look the same and share their pixels. */
function keyOf(p: Piece): string {
  const { c, bands, side, paint, relief } = p.spec;
  const surface = [roughnessOf(p), p.finish.metal ?? 0, glowOf(p), p.spec.glowAt, hasRelief(p) && p.finish.relief];
  const own = paint || hasRelief(p) ? { ...p.spec, id: 0, on: 0, at: 0, rot: 0, bone: 0, move: 0 } : 0;
  return JSON.stringify([c ?? 'a', bands, side, relief, surface, own]);
}

function cellOf(piece: Piece, sprays: Airbrush[]): Cell {
  const { spec, patch } = piece;
  const drawn = spec.paint || hasRelief(piece);
  const edge = spec.side !== undefined && patch.edge !== undefined;
  const extra = edge ? EDGE + PADDING * 2 : 0;
  if (!drawn && !sprays.length) {
    const strip = isFade(spec.c ?? 'a') || spec.bands || spec.glowAt;
    const h = strip ? STRIP : 8;
    return { kind: strip ? 'strip' : 'plain', w: 8 + extra, h, piece, girth: 1, length: 1, sprays, split: false, edge };
  }
  const { girth, length } = patch.size();
  const density = (spec.density ?? 1) * (drawn ? PIXELS_PER_UNIT : SPRAYED_PIXELS_PER_UNIT);
  const fit = (size: number, most: number) => clamp(Math.round(size * density), 40, most);
  const split = sprays.length > 0 && patch.backFrom !== undefined;
  const w = fit(girth, 720);
  const width = (split ? w * 2 + PADDING * 2 : w) + extra;
  return { kind: 'picture', w: width, h: fit(length, 560), piece, girth, length, sprays, split, edge };
}

/** All pictures of a skin, and which of them belongs to a piece. */
export function cellsOf(
  pieces: readonly Piece[],
  brushes: readonly Airbrush[],
): { cells: Cell[]; of: Map<Piece, number> } {
  const cells: Cell[] = [];
  const of = new Map<Piece, number>();
  const known = new Map<string, number>();
  for (const [i, piece] of pieces.entries()) {
    const sprays = brushes.filter((brush) => touches(piece, brush));
    const key = sprays.length ? `sprayed ${i}` : keyOf(piece);
    let index = known.get(key);
    if (index === undefined) {
      index = cells.length;
      known.set(key, index);
      cells.push(cellOf(piece, sprays));
    }
    of.set(piece, index);
  }
  return { cells, of };
}

/** How sharp the pictures are when all of them fit on one texture, 1 = as sharp as they should be, and which are the largest. */
export function sharpnessOf(
  pieces: readonly Piece[],
  brushes: readonly Airbrush[],
  largest: readonly [width: number, height: number],
): { sharp: number; largest: Piece[] } {
  const { cells } = cellsOf(pieces, brushes);
  const { scale } = pack(cells, largest);
  return { sharp: scale, largest: cells.sort((a, b) => b.w * b.h - a.w * a.h).map(({ piece }) => piece) };
}
