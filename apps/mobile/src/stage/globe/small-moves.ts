/** How the small things of the little world move, in seconds and in radii of the glass. Pure. */
import { CHIMNEY } from '../clay/little-world.ts';
import type { Layer } from '../effects/recipes.ts';
import type { Drift } from '../look/Air.tsx';
import type { V3 } from '../math.ts';
import { mix, smooth } from '../math.ts';

/** After a touch the light in the windows swells and calms down again: 0 to 1 and back. */
export const swellAt = (seconds: number): number => smooth(0, 0.6, seconds) * smooth(3, 1, seconds);

/** Where a ball of wool is on its way out of the chimney, 0 to 1. `inward` = 1 or -1, towards the middle of the glass. Unit: the height of the house. */
export function puffAt(way: number, inward: number): { at: V3; width: number } {
  const [x, y, z] = CHIMNEY;
  return {
    at: [x + inward * (0.2 * way + 0.05 * Math.sin(way * 7)), y + 0.56 * way, z + 0.03 * Math.sin(way * 5)],
    width: mix(0.06, 0.15, smooth(0, 0.7, way)) * smooth(0, 0.12, way) * smooth(1, 0.8, way),
  };
}

/** Usual width of what floats under the glass. */
export const SPECK = 0.02;

/** The specks of this globe, thrown up from the ground. They come down again before they are gone. */
export function whirlOf(drift: Drift, colors: readonly [string, string] | undefined): Layer {
  const width = SPECK * drift.size;
  return {
    sprite: drift.sprite,
    colors: colors ? [...colors] : drift.colors,
    count: Math.round(70 * drift.many),
    over: 0.7,
    life: [5.2, 7],
    size: [width, width],
    // even the last corner of them stays under the glass
    room: [0.35, 0.05, 0.35],
    height: 0.1,
    speed: [
      [-0.03, 0.2, -0.03],
      [0.03, 0.34, 0.03],
    ],
    fall: 0.11,
    spin: drift.spin,
    shine: drift.shine,
  };
}

const RAD = Math.PI / 180;
/** A place of the little world in the room, when the globe is turned by so many degrees and a unit measures so many metres there. */
export function turnedBy(degrees: number, [x, y, z]: V3, unit: number): V3 {
  const [sin, cos] = [Math.sin(degrees * RAD), Math.cos(degrees * RAD)];
  return [(x * cos + z * sin) * unit, y * unit, (z * cos - x * sin) * unit];
}
