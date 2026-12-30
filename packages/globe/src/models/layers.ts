/** The ground of one chunk: streets, paths, green cushions, water and the flat land in between. */

import type { Ground } from '../map/ground.ts';
import { ROAD_HALF_M } from '../map/ground.ts';
import type { Profile } from '../map/relief.ts';
import {
  GREEN,
  RIM_M,
  SHORE,
  STREET,
  STREET_GAP_M,
  TRAIL,
  TRAIL_GAP_M,
  TRAIL_HALF_M,
  WATER_GAP_M,
  WATER_Z,
  WELL_PLAZA_M,
} from '../map/relief.ts';
import type { Detail } from '../types.ts';
import type { Colour } from './colour.ts';
import { tone } from './colour.ts';
import type { Field } from './grid.ts';
import { Grid, least, shift } from './grid.ts';
import type { Mesh } from './mesh.ts';
import { Noise } from './noise.ts';
import type { Palette } from './palette.ts';
import type { Pattern } from './pattern.ts';
import type { Cloth, Edge, ReliefOptions } from './relief.ts';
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
  /** What the pattern covers: the land, and on below streets, paths and the edges of parks. A piece that ended beside a way would show its cut corner. */
  floor: Field;
  pattern: Pattern;
  /** The pieces of the pattern on the land, positive where one lies. */
  pieces: Field[];
}

interface Look {
  step: number;
  /** Lines may differ this much from the exact form. */
  tolerance: number;
  /** Half widths. Ways get wider with the distance so that they stay readable. */
  street: number;
  major: number;
  trail: number;
  /** Weight of the neighbours when the borders of parks and water are rounded. */
  side: number;
}

/** How far from a junction the borders of two streets or paths begin to melt together. */
const SOFT_STREET_M = 7;
const SOFT_PATH_M = 3;

const LOOKS: Record<Detail, Look> = {
  0: {
    step: 2,
    tolerance: 0.13,
    street: ROAD_HALF_M.street,
    major: ROAD_HALF_M.major,
    trail: TRAIL_HALF_M,
    side: 1 / 3,
  },
  1: {
    step: 4,
    tolerance: 0.4,
    street: ROAD_HALF_M.street + 0.3,
    major: ROAD_HALF_M.major + 0.4,
    trail: 2.4,
    side: 0.12,
  },
  2: {
    step: 4,
    tolerance: 1.3,
    street: ROAD_HALF_M.street + 0.8,
    major: ROAD_HALF_M.major + 1.4,
    trail: 0,
    side: 0.12,
  },
};

/** So far the slopes of streets, paths, cushions and shores are higher than the land beside them. */
const HEM_M = 0.35;

/** Where several ways meet, a piece of ground between them that is no longer than this becomes way. */
const HOLE_M = 8;

/** So far the pattern goes on below the edge of a park. */
const UNDER_M = 1;

const move = (f: Field, by: number): Field => shift(f, by);
/** Positive outside of an area, at least `by` metres away from it. */
const outside = (f: Field, by = 0): Field => shift(f, -by, -1);

/** Every step is a small piece of work, so that the caller can pause in between. */
export function* layersOf(
  ground: Ground,
  x0: number,
  y0: number,
  size: number,
  detail: Detail,
  pattern: Pattern,
): Generator<void, Layers> {
  const look = LOOKS[detail];
  const grid = new Grid(x0, y0, size, look.step);
  const rim = grid.disc(ground.radiusM);
  const soft = (f: Field): Field => grid.blur(f, 1, look.side);
  const street = least(grid.roads(ground, [look.major, look.street, 0], SOFT_STREET_M), move(rim, -RIM_M - 1));
  yield;
  const major = least(grid.roads(ground, [look.major, 0, 0], SOFT_STREET_M), move(rim, -RIM_M - 1));
  yield;
  const ways = grid.roads(ground, [0, 0, look.trail], SOFT_PATH_M);
  if (detail < 2) grid.addDiscs(ways, ground.wells, WELL_PLAZA_M);
  const trail = grid.dropScraps(least(grid.closeHoles(ways, HOLE_M), move(rim, -RIM_M - 1.5), outside(street)));
  yield;
  // a footpath crosses the water on a little dam, a street on a bridge
  const water = least(soft(grid.areas(ground.water)), move(rim, -RIM_M - 1), outside(trail, 0.9));
  yield;
  const free = least(
    move(rim, -RIM_M),
    outside(street, STREET_GAP_M),
    outside(trail, TRAIL_GAP_M),
    outside(water, WATER_GAP_M),
  );
  const cushions = least(soft(grid.areas(ground.parks)), free);
  // pointed ends between two paths become round; the paths keep their width
  const green = grid.dropScraps(detail ? cushions : least(grid.blur(cushions, 1), free));
  yield;
  const land = least(move(rim, -1), outside(street, 0.1), outside(trail), outside(green), outside(water, 0.45));
  const floor = least(move(rim, -1), outside(green, -UNDER_M), outside(water, 0.45));
  const pieces: Field[] = [];
  for (const piece of detail === 0 ? pattern.pieces : detail === 1 ? pattern.pieces.slice(0, pattern.far) : []) {
    yield;
    pieces.push(grid.fill(piece));
  }
  return { grid, rim, street, major, trail, green, water, land, floor, pattern, pieces };
}

const edgesOf = (profile: Profile, colours: readonly Colour[]): Edge[] =>
  profile.map(([at, z], i) => ({ at, z, out: colours[Math.min(i, colours.length - 1)]! }));
const flatAt = (at: number, z: number, out: Colour): Edge[] => [{ at, z, out }];

/** Colour of a cushion where it is flat, with slow changes of light. */
export function greenShade(p: Palette, seed: number): (x: number, y: number, c?: Colour) => Colour {
  const sun = new Noise(seed + 2, 26);
  const top = tone(p.green, 0.02);
  return (x, y, c = top) => tone(c, 0.018 * sun.at(x, y));
}

/** The seams between the pieces of a pattern lie a little lower than the pieces. */
const SEAM_Z = -0.03;

/** Colour of the flat land at a point. */
export const soilAt = (p: Palette, { pattern }: Layers, x: number, y: number): Colour =>
  p.floor[pattern.colourAt(x, y)] ?? p.ground;

/** In a dense town most of a piece lies under houses: then its corners are cut, and the houses get the triangles. */
const ROUGH_M = 0.6;

/** Everything flat and soft for the chunks near the player and in the middle distance. `fine`: there are triangles for round corners. */
export function* drawLayers(
  mesh: Mesh,
  l: Layers,
  p: Palette,
  detail: 0 | 1,
  seed: number,
  fine = true,
): Generator<void> {
  const { grid, floor, street, major, pattern } = l;
  const { tolerance } = LOOKS[detail];
  const draw = (field: Field, edges: Edge[], more: Partial<ReliefOptions> = {}): void =>
    relief(mesh, grid, field, edges, { tolerance, ...more });

  const between = detail ? p.farGround : p.seam;
  const base = pattern.covers ? between : pattern.marginM && !detail ? p.line : p.floor[0]!;
  draw(move(floor, HEM_M), flatAt(0, SEAM_Z, base));
  const cloths = p.floor.map((plain) =>
    detail === 0 && pattern.puffy
      ? { plain, rim: tone(plain, -0.045, 1.05), heart: tone(plain, 0.03, 0.97) }
      : { plain },
  );
  const cloth = (x: number, y: number): Cloth => cloths[pattern.colourAt(x, y)] ?? { plain: p.ground };
  for (const [i, piece] of l.pieces.entries()) {
    yield;
    draw(least(move(floor, HEM_M), piece), flatAt(0, 0, p.ground), {
      cloth,
      // the grid would cut the corners of a piece
      ...(detail || !fine ? { tolerance: ROUGH_M } : { exact: pattern.pieces[i]! }),
    });
  }
  yield;

  const [side, top, inner] = [STREET[0]!, STREET[1]!, STREET[2]!];
  const [kerb, roadZ] = inner;
  // the light border reaches a little under the road, so that no gap can open between them
  const hem = [kerb + 0.2, roadZ] as const;
  draw(street, edgesOf(detail ? [side, hem] : [side, top, hem], detail ? [p.kerb] : [p.kerbSide, p.kerb]), {
    hollow: true,
  });
  yield;
  draw(least(street, outside(major, -2 * kerb - 0.4)), flatAt(kerb, roadZ + 0.012, p.street));
  draw(least(major, street), flatAt(kerb, roadZ + 0.024, p.major));
  yield;
  draw(l.trail, detail ? flatAt(0, TRAIL[1]![1], p.trail) : edgesOf(TRAIL, [p.trailRim, p.trail]));
  yield;

  const colours = [p.greenRim, tone(p.greenRim, 0.05), tone(p.green, -0.02), p.green, tone(p.green, 0.02)];
  const steps = GREEN.map((_, i) => i).filter((i) => !detail || i === 0 || i === 2 || i === 4);
  const shade = greenShade(p, seed);
  draw(
    l.green,
    steps.map((i) => ({ at: GREEN[i]![0], z: GREEN[i]![1], out: colours[i]! })),
    { tolerance: tolerance * 1.4, tint: shade },
  );
  yield;

  draw(
    l.water,
    edgesOf(
      detail ? [SHORE[1]!, SHORE[3]!] : SHORE,
      detail ? [p.shoreTop, p.shoreIn] : [p.shoreIn, p.shoreTop, p.shoreTop, p.shoreIn],
    ),
    { hollow: true },
  );
  // round shapes in the water; its edge lies hidden in the sand
  draw(grid.blur(l.water, detail ? 1 : 3), [
    { at: 0, z: WATER_Z, out: p.shallow },
    { at: 3.4, z: WATER_Z, out: p.deep },
  ]);
}

/** Far away streets are only gaps between the pieces of land: a plate below shows through in their colour. */
const PLATE_Z = -0.9;

/** The same with very few triangles. Draws again with rougher lines when the chunk is too complicated for `limit`. */
export function drawFarLayers(makeMesh: () => Mesh, l: Layers, p: Palette, limit: number): Mesh {
  const { grid } = l;
  let mesh = makeMesh();
  for (const rough of [1, 1.9, 3.6]) {
    mesh = makeMesh();
    const tolerance = LOOKS[2].tolerance * rough;
    const draw = (field: Field, z: number, c: Colour): void =>
      relief(mesh, grid, field, flatAt(0, z, c), { tolerance });
    draw(least(move(l.rim, -2), outside(l.water, -1)), PLATE_Z, p.farStreet);
    draw(least(l.major, l.street), PLATE_Z / 2, p.major);
    draw(l.land, 0, p.farGround);
    draw(l.green, 0.5, p.green);
    draw(least(l.water, outside(l.street, -1)), WATER_Z, p.deep);
    if (mesh.triangles <= limit) break;
  }
  return mesh;
}
