/** The ground of one chunk: streets, paths, green cushions, water and the flat land in between. */
import type { Detail } from '../types.ts';
import type { Ground } from '../map/ground.ts';
import type { Profile } from '../map/relief.ts';
import type { Colour } from './colour.ts';
import type { Field } from './grid.ts';
import type { Mesh } from './mesh.ts';
import type { Palette } from './palette.ts';
import type { Edge, ReliefOptions } from './relief.ts';
import { ROAD_HALF_M } from '../map/ground.ts';
import { GREEN, RIM_M, SHORE, STREET, STREET_GAP_M, TRAIL, TRAIL_GAP_M, TRAIL_HALF_M, WATER_Z } from '../map/relief.ts';
import { tone } from './colour.ts';
import { Grid, least, shift } from './grid.ts';
import { Noise } from './noise.ts';
import { relief } from './relief.ts';

export interface Layers {
  grid: Grid;
  /** Distance to the edge of the island. */
  rim: Field;
  /** Distance to the kerb, positive on the street. */
  street: Field;
  major: Field;
  trail: Field;
  green: Field;
  water: Field;
  /** Everything that is left. */
  land: Field;
  /** Positive where the darker felt lies. */
  patch: Field;
}

interface Look {
  step: number;
  /** Lines may differ this much from the exact form. */
  tolerance: number;
  street: number;
  major: number;
  trail: number;
}

/** Ways get wider with the distance so that they stay readable. */
const LOOKS: Record<Detail, Look> = {
  0: { step: 2, tolerance: 0.1, street: ROAD_HALF_M.street, major: ROAD_HALF_M.major, trail: TRAIL_HALF_M },
  1: { step: 4, tolerance: 0.35, street: ROAD_HALF_M.street + 0.3, major: ROAD_HALF_M.major + 0.4, trail: 2.3 },
  2: { step: 4, tolerance: 0.9, street: ROAD_HALF_M.street + 1.2, major: ROAD_HALF_M.major + 2, trail: 2.6 },
};

const move = (f: Field, by: number): Field => shift(f, by);
/** Positive outside of an area, at least `by` metres away from it. */
const outside = (f: Field, by = 0): Field => shift(f, -by, -1);

export function layersOf(ground: Ground, x0: number, y0: number, size: number, detail: Detail, seed: number): Layers {
  const look = LOOKS[detail];
  const grid = new Grid(x0, y0, size, look.step);
  const rim = grid.disc(ground.radiusM);
  const round = (f: Field): Field => move(grid.blur(f, detail ? 1 : 3), detail ? 0.1 : 0.25);
  const street = least(round(grid.roads(ground, [look.major, look.street, 0])), move(rim, -RIM_M - 1));
  const major = least(round(grid.roads(ground, [look.major, 0, 0])), move(rim, -RIM_M - 1));
  const trail = least(grid.roads(ground, [0, 0, look.trail]), move(rim, -RIM_M - 1.5), outside(street));
  // a footpath crosses the water on a little dam, a street on a bridge
  const water = least(grid.blur(grid.areas(ground.water), 1), move(rim, -RIM_M - 1), outside(trail, 0.9));
  const green = least(grid.blur(grid.areas(ground.parks), 1), move(rim, -RIM_M), outside(street, STREET_GAP_M), outside(trail, TRAIL_GAP_M), outside(water, 1.4));
  const land = least(move(rim, -1), outside(street, 0.1), outside(trail), outside(green), outside(water, 0.45));
  const patch = grid.make(-3);
  new Noise(seed, 74).addTo(patch, grid.n, grid.x(0), grid.y(0), grid.step, 18);
  new Noise(seed + 1, 31).addTo(patch, grid.n, grid.x(0), grid.y(0), grid.step, 8);
  return { grid, rim, street, major, trail, green, water, land, patch };
}

const edgesOf = (profile: Profile, colours: readonly Colour[]): Edge[] => profile.map(([at, z], i) => ({ at, z, out: colours[Math.min(i, colours.length - 1)]! }));
const flatAt = (at: number, z: number, out: Colour): Edge[] => [{ at, z, out }];

/** Draws everything flat and soft. Every step is a small piece of work, so that the caller can pause in between. */
export function* drawLayers(mesh: Mesh, l: Layers, p: Palette, detail: Detail, seed: number): Generator<void> {
  const { grid } = l;
  const { tolerance } = LOOKS[detail];
  const far = detail === 2;
  const draw = (field: Field, edges: Edge[], more: Partial<ReliefOptions> = {}): void => relief(mesh, grid, field, edges, { tolerance, ...more });

  // the land in two tones, like two pieces of felt; the darker one lies a little under the other
  const { land, patch } = l;
  draw(least(land, outside(patch)), flatAt(0, 0, p.ground));
  yield;
  draw(least(land, move(patch, 0.3)), flatAt(0, -0.03, p.patch));
  yield;

  const { street, major } = l;
  const [, , [kerb, roadZ]] = STREET as unknown as [unknown, unknown, [number, number]];
  if (far) {
    draw(least(street, outside(major, -0.3)), flatAt(0, roadZ, p.street));
    draw(least(major, street), flatAt(0, roadZ, p.major));
    draw(l.trail, flatAt(0, 0.07, p.stone));
  } else {
    // the light border reaches a little under the road, so that no gap can open between them
    draw(street, edgesOf([STREET[0]!, STREET[1]!, [kerb + 0.2, roadZ]], [p.kerbSide, p.kerb, p.kerb]), { hollow: true });
    yield;
    draw(least(street, outside(major, -2 * kerb - 0.4)), flatAt(kerb, roadZ + 0.012, p.street));
    draw(least(major, street), flatAt(kerb, roadZ + 0.024, p.major));
    draw(l.trail, edgesOf(TRAIL, [tone(p.trail, -0.03), p.trail]));
  }
  yield;

  if (far) draw(l.green, flatAt(0, 0.5, p.green));
  else {
    const colours = [p.greenRim, tone(p.greenRim, 0.05), tone(p.green, -0.02), p.green, tone(p.green, 0.02)];
    const sun = new Noise(seed + 2, 26);
    const wanted = GREEN.map((_, i) => i).filter((i) => detail === 0 || i !== 2);
    draw(l.green, wanted.map((i) => ({ at: GREEN[i]![0], z: GREEN[i]![1], out: colours[i]! })), {
      tolerance: tolerance * 1.4,
      tint: (x, y, c) => tone(c, 0.018 * sun.at(x, y)),
    });
  }
  yield;

  if (far) draw(l.water, flatAt(0, WATER_Z, p.deep));
  else {
    draw(l.water, edgesOf(SHORE, [p.shoreIn, p.shoreTop, p.shoreTop, p.shoreIn]), { hollow: true });
    draw(l.water, [{ at: 0.75, z: WATER_Z, out: p.shallow }, { at: 3.4, z: WATER_Z, out: p.deep }]);
  }
}
