/** How the small things of the little world move, in seconds and in radii of the glass. Pure. */
import { CHIMNEY } from '../clay/little-world.ts';
import type { Layer, Recipe } from '../effects/recipes.ts';
import type { Drift } from '../look/Air.tsx';
import type { V3 } from '../math.ts';
import { mix, smooth } from '../math.ts';

const SWELLS_S = 0.6;
/** After a touch the light in the windows swells and calms down again: 0 to 1 and back. */
export const swellAt = (seconds: number): number => smooth(0, SWELLS_S, seconds) * smooth(3, 1, seconds);

/** The last two touches: the light of the first one goes on until the second one is brighter. A touch that comes while the light still swells changes nothing. */
export const touchedAt = (touches: readonly number[], now: number): readonly number[] =>
  now - (touches.at(-1) ?? Number.NEGATIVE_INFINITY) < SWELLS_S ? touches : [...touches.slice(-1), now];
/** How far the light has swollen, 0 to 1. It never flickers, however wildly somebody drums on the glass. */
export const swellOf = (touches: readonly number[], now: number): number =>
  touches.reduce((most, touch) => Math.max(most, swellAt(now - touch)), 0);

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

/** The specks of this globe, thrown up from the ground: high in the middle, lower all around. They come down again before they are gone. */
export function whirlOf(drift: Drift, colors: readonly [string, string] | undefined): Recipe {
  const width = SPECK * drift.size * 1.35;
  const layer = (
    many: number,
    aside: number,
    up: [slow: number, fast: number],
    fall: number,
    seconds: number,
  ): Layer => ({
    sprite: drift.sprite,
    colors: colors ? [...colors] : drift.colors,
    count: Math.round(many * drift.many),
    over: 0.7,
    life: [seconds - 0.8, seconds + 0.8],
    size: [width, width],
    // even the last corner of them stays under the glass
    room: [aside, 0.05, aside],
    height: 0.1,
    speed: [
      [-0.03, up[0], -0.03],
      [0.03, up[1], 0.03],
    ],
    fall,
    spin: drift.spin,
    shine: drift.shine,
  });
  return [layer(100, 0.32, [0.22, 0.4], 0.125, 6.4), layer(110, 0.52, [0.12, 0.22], 0.08, 5.2)];
}

/** Seconds until the last flake of a cloud lies still. */
const SETTLES_S = 8;
/** As many clouds are in the air at once, however wildly somebody drums on the glass. */
const CLOUDS = 3;

/** Flakes that one push has whirled up. */
export interface Cloud {
  id: number;
  /** Seconds. */
  since: number;
}
/** One more push. What is in the air already goes on falling, and a new cloud comes when there is room for it. */
export function pushed(clouds: readonly Cloud[], now: number): readonly Cloud[] {
  const last = clouds.at(-1);
  if (last && now - last.since < SETTLES_S / CLOUDS) return clouds;
  return [...clouds, { id: (last?.id ?? 0) + 1, since: now }];
}
/** Without those whose flakes lie on the ground. The same list as long as nothing has changed. */
export function inTheAir(clouds: readonly Cloud[], now: number): readonly Cloud[] {
  return clouds.some(({ since }) => now - since > SETTLES_S)
    ? clouds.filter(({ since }) => now - since <= SETTLES_S)
    : clouds;
}

const RAD = Math.PI / 180;
/** A place of the little world in the room, when the globe is turned by so many degrees and a unit measures so many metres there. */
export function turnedBy(degrees: number, [x, y, z]: V3, unit: number): V3 {
  const [sin, cos] = [Math.sin(degrees * RAD), Math.cos(degrees * RAD)];
  return [(x * cos + z * sin) * unit, y * unit, (z * cos - x * sin) * unit];
}
