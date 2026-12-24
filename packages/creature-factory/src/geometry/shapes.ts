import type { Patch } from './patch.ts';
import { sheet, slab } from './shapes-flat.ts';
import { ball, fluff, lathe, ring } from './shapes-round.ts';
import { loop, tube } from './shapes-swept.ts';

/**
 * Parametric shapes. Every generator takes its JSON spec and a quality factor and returns a Patch in
 * local space. Shapes that "grow" (lathe, tube, sheet) grow along +y or their path; flat shapes
 * (slab, loop) lie in the xy plane and face +z.
 */
type Generator = (spec: never, quality: number) => Patch;

export const SHAPES: Record<string, Generator> = { ball, fluff, lathe, tube, ring, loop, slab, sheet };

export function buildShape(spec: { shape?: string; q?: number }, quality: number): Patch {
  const make = SHAPES[spec.shape ?? ''];
  if (!make) throw new Error(`Unknown shape "${spec.shape}"`);
  return make(spec as never, quality * (spec.q ?? 1));
}
