import { type Arguments, type Values, withDefaults } from '../look/arguments.ts';
import type { PartSpec, Placement } from '../look/types.ts';
import type { Fit } from './fit.ts';

/** A ready-made accessory: a pure function from a few numbers and colours to plain parts. */
export interface KitPart {
  about: string;
  /** Placement that is used when the recipe does not say otherwise. */
  place?: Placement;
  args: Arguments;
  /** It sticks out to the viewer. +y points to the sky, so a recipe that gives it a place has to turn it as well. */
  ahead?: boolean;
  /** Arguments of a pretty example, for the README and the tests. */
  example: Record<string, unknown>;
  build(given: PartSpec, fit: Fit): PartSpec;
}

const PLACEMENT = [
  'id',
  'on',
  'at',
  'rot',
  'scale',
  'mirror',
  'bone',
  'move',
  'joint',
  'pivot',
  'cheer',
  'droop',
  'loose',
] as const satisfies readonly (keyof Placement)[];

/** What the recipe says about the place; free: it says nothing, so the part finds its own on the figure. */
type Given = Placement & { free: boolean };

/**
 * `make` returns the parts in the frame of the accessory (+y away from the skin, +z to the viewer), or one
 * complete node when the placement depends on the arguments or on the figure. What the recipe says always wins.
 */
export function definePart<A extends Arguments>(definition: {
  about: string;
  place?: Placement;
  /** For things that hang down from a socket: their distance from the skin. */
  hangs?: number;
  ahead?: boolean;
  args: A;
  example?: Record<string, unknown>;
  make(args: Values<A> & Given, fit: Fit): PartSpec | PartSpec[];
}): KitPart {
  const { about, place = {}, hangs, ahead, args, example = {}, make } = definition;
  return {
    about,
    place,
    ahead,
    args,
    example,
    build(given, fit) {
      const free = !given.at && !given.on;
      const made = make({ ...withDefaults(args, given), free } as Values<A> & Given, fit);
      const node: PartSpec = { ...place, ...(Array.isArray(made) ? { parts: made } : made) };
      for (const key of PLACEMENT) {
        if (given[key] !== undefined) (node as Record<string, unknown>)[key] = given[key];
      }
      // a place in the recipe replaces the whole default place, not half of it
      if (!free) {
        const on = typeof given.on === 'string' ? { at: given.on } : given.on;
        node.on = on && hangs !== undefined ? { upright: 1, out: hangs, ...on } : on;
        node.at = given.at;
      }
      return node;
    },
  };
}
