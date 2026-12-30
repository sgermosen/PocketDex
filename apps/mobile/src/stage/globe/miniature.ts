/**
 * The little world under the glass: a house with light in its windows, a path from its door to the gate, and what makes a globe this one and no
 * other. It is set up like the stage of a puppet film: the places are chosen by hand, the content of the globe says who stands there. Pure.
 */
import type { PropSpec, RealmDef } from '@game/core';
import type { V3 } from '../math.ts';
import { clamp, mix, seeded, smooth } from '../math.ts';

/** Everything is measured in radii of the glass. x = right, z = towards us, y = 0 where the glass is widest. */
export interface Stand {
  at: V3;
  /** Degrees. 0 = it looks at us. */
  turn: number;
  height: number;
  /** Half the width of its place. Whatever its shape is, it stays inside. */
  room: number;
}
export type Role = 'landmark' | 'thing' | 'tree' | 'post' | 'boat' | 'well' | 'gate' | 'lantern' | 'roof';
export interface Piece extends Stand {
  role: Role;
  model: string;
}
export interface Pond {
  x: number;
  z: number;
  radius: number;
}
export interface Miniature {
  home: Stand;
  pieces: Piece[];
  pond: Pond;
  /** From the door to the gate and a few steps farther, on the ground. */
  path: V3[];
  /** Height of the land. */
  ground(x: number, z: number): number;
}

/** The land ends here, just before the glass. */
export const LAND = 0.93;
export const PATH_WIDE = 0.1;
/** The inside of the glass that a thing may use. */
const INSIDE = 0.93;

type Spot = readonly [x: number, z: number, tall: number, room: number, turn: number];
const HOME: Spot = [-0.33, -0.12, 0.47, 0.25, 16];
const LANDMARK: Spot = [0.31, -0.4, 0.58, 0.3, -14];
/** Behind the house, and on the slope to the right. */
const THINGS: readonly Spot[] = [
  [-0.07, -0.7, 0.34, 0.165, 6],
  [0.71, -0.13, 0.3, 0.145, -34],
  [-0.23, 0.47, 0.17, 0.1, 28],
];
/** The best places first: half of them is enough for a slow phone. */
const TREES: readonly Spot[] = [
  [-0.68, -0.34, 0.38, 0.145, 20],
  [0.6, 0.5, 0.27, 0.11, -20],
  [-0.38, -0.64, 0.34, 0.14, 70],
  [-0.81, 0.05, 0.25, 0.11, 130],
  [-0.38, 0.7, 0.23, 0.105, -60],
  [0.38, 0.58, 0.17, 0.085, 40],
];
/** Next to the path: one near the house, one near the gate. */
const POSTS: readonly Spot[] = [
  [0.08, 0.06, 0.24, 0.085, -20],
  [-0.09, 0.67, 0.22, 0.08, 24],
];
const WELL: Spot = [-0.57, 0.36, 0.25, 0.135, 34];
const GATE: Spot = [0.17, 0.74, 0.3, 0.145, 9];
const POND: Spot = [0.45, 0.17, 0.17, 0.2, 0];
/** In the measures of the house, which is one unit high: next to its door, and on its roof. */
const LANTERN: V3 = [-0.52, 0, 0.5];
const ROOF: V3 = [0, 0.84, -0.02];

/** How much of the land rises, and where. */
const HILLS: ReadonlyArray<readonly [x: number, z: number, high: number, wide: number]> = [
  [0.33, -0.46, 0.1, 0.34],
  [-0.52, -0.5, 0.075, 0.3],
  [-0.33, -0.1, 0.03, 0.34],
  [0.78, -0.12, 0.04, 0.2],
];

const byWeight = (props: readonly PropSpec[], on: PropSpec['on']): PropSpec[] =>
  props.filter((prop) => prop.on === on).sort((a, b) => b.weight - a.weight);

/** Who stands where. What is rare in the streets is what a globe is known by, so it gets one of the best places here. */
function cast(props: readonly PropSpec[]) {
  const green = byWeight(props, 'green');
  const edge = byWeight(props, 'edge');
  const pavement = [...byWeight(props, 'pavement')].sort((a, b) => b.size[1] - a.size[1]);
  const [common, second, ...rare] = green;
  const things = [...edge.slice(1), ...rare.reverse(), ...pavement.slice(1), ...(rare.length ? [] : [second])];
  return {
    landmark: edge[0],
    trees: [common, second],
    things: things.filter((prop) => prop !== undefined),
    posts: pavement[0],
    boats: byWeight(props, 'water'),
    roof: byWeight(props, 'roof')[0],
  };
}

const nearest = (path: ReadonlyArray<readonly [number, number]>, x: number, z: number): [away: number, i: number] => {
  let [best, at] = [9, 0];
  path.forEach(([px, pz], i) => {
    const away = Math.hypot(px - x, pz - z);
    if (away < best) [best, at] = [away, i];
  });
  return [best, at];
};

/** A smooth line through a few places. */
function line(points: ReadonlyArray<readonly [number, number]>, steps: number): Array<[number, number]> {
  const at = (i: number): readonly [number, number] => points[clamp(i, 0, points.length - 1)]!;
  const out: Array<[number, number]> = [];
  for (let i = 0; i < points.length - 1; i++)
    for (let s = 0; s < steps; s++) {
      const [a, b, c, d, t] = [at(i - 1), at(i), at(i + 1), at(i + 2), s / steps];
      out.push(
        [0, 1].map((k) => {
          const [p, q, r, u] = [a[k]!, b[k]!, c[k]!, d[k]!];
          return (
            0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - u) * t * t + (3 * q - p - 3 * r + u) * t * t * t)
          );
        }) as [number, number],
      );
    }
  out.push([...at(points.length - 1)]);
  return out;
}

const RAD = Math.PI / 180;

export function miniatureOf(realm: Pick<RealmDef, 'id' | 'props'>): Miniature {
  // every other globe is built the other way round: two of them next to each other do not look like twins
  const side = seeded(realm.id)() < 0.5 ? -1 : 1;
  const who = cast(realm.props);
  const water = realm.props.reduce((sum, prop) => sum + (prop.on === 'water' ? prop.weight : 0), 0);
  const all = realm.props.reduce((sum, prop) => sum + prop.weight, 0) || 1;
  // a harbour has more water than a living room
  const pond: Pond = { x: POND[0] * side, z: POND[1], radius: mix(0.17, 0.22, smooth(0.08, 0.24, water / all)) };

  const [hx, hz] = [HOME[0] * side, HOME[1]];
  const homeTurn = HOME[4] * side;
  const door = (away: number): [number, number] => [
    hx + Math.sin(homeTurn * RAD) * away,
    hz + Math.cos(homeTurn * RAD) * away,
  ];
  const [gx, gz] = [GATE[0] * side, GATE[1]];
  const outside = 1.19;
  const path = line(
    [door(0.13), door(0.24), [-0.12 * side, 0.22], [0.06 * side, 0.36], [0.12 * side, 0.55], [gx, gz], [gx * outside, gz * outside]],
    9,
  );

  const spots: Spot[] = [HOME, LANDMARK, ...THINGS, ...TREES, ...POSTS, WELL, GATE].map(
    ([x, z, tall, room, turn]) => [x * side, z, tall, room, turn * side] as const,
  );
  const hills = (x: number, z: number): number =>
    HILLS.reduce(
      (sum, [a, b, high, wide]) => sum + high * Math.exp(-((x - a * side) ** 2 + (z - b) ** 2) / (wide * wide * 0.5)),
      0.012 - 0.045 * smooth(0.55, LAND, Math.hypot(x, z)),
    );
  const ways = path.map(([x, z]) => hills(x, z));
  const ground = (x: number, z: number): number => {
    let y = hills(x, z);
    // everything stands on a level place, also in the middle of a slope
    for (const [a, b, , room] of spots) {
      const level = 1 - smooth(room * 0.8, room * 1.35, Math.hypot(x - a, z - b));
      if (level > 0) y = mix(y, hills(a, b), level);
    }
    const [off, i] = nearest(path, x, z);
    y = mix(y, ways[i]!, 1 - smooth(PATH_WIDE * 0.6, PATH_WIDE * 1.3, off));
    const shore = Math.hypot(x - pond.x, z - pond.z) / pond.radius;
    return mix(y, -0.045, 1 - smooth(0.82, 1.22, shore));
  };

  const stand = ([x, z, tall, room, turn]: Spot, scale = 1): Stand => ({
    at: [x * side, ground(x * side, z), z],
    turn: turn * side,
    height: tall * scale,
    room,
  });
  const home = stand(HOME);
  const pieces: Piece[] = [];
  const add = (role: Role, prop: { id: string } | undefined, place: Stand): void => {
    if (prop) pieces.push({ role, model: prop.id, ...place });
  };
  /** A place in the measures of the house. */
  const atHome = ([x, y, z]: V3): V3 => {
    const [sin, cos] = [Math.sin(home.turn * RAD), Math.cos(home.turn * RAD)];
    return [
      home.at[0] + (x * side * cos + z * sin) * home.height,
      home.at[1] + y * home.height,
      home.at[2] + (z * cos - x * side * sin) * home.height,
    ];
  };

  add('landmark', who.landmark, stand(LANDMARK));
  THINGS.forEach((spot, i) => add('thing', who.things[i], stand(spot)));
  add('gate', { id: 'lantern-gate' }, stand(GATE));
  add('well', { id: `well-${realm.id}` }, stand(WELL));
  add('lantern', { id: 'home-lantern' }, { at: atHome(LANTERN), turn: home.turn + 20 * side, height: 0.2, room: 0.07 });
  add('roof', who.roof, { at: atHome(ROOF), turn: home.turn, height: 0.15, room: 0.09 });
  POSTS.forEach((spot) => add('post', who.posts, stand(spot)));
  who.boats.slice(0, pond.radius > 0.2 ? 2 : 1).forEach((boat, i, boats) => {
    const aside = boats.length > 1 ? (i ? 0.42 : -0.4) * pond.radius : 0;
    add('boat', boat, {
      at: [pond.x + aside, -0.032, pond.z - aside * 0.5],
      turn: -30 * side + i * 70,
      height: POND[2] * (boats.length > 1 ? 0.8 : 1),
      room: pond.radius * (boats.length > 1 ? 0.5 : 0.78),
    });
  });
  TREES.forEach((spot, i) => add('tree', who.trees[i % 3 === 1 ? 1 : 0] ?? who.trees[0], stand(spot)));

  return { home, pieces, pond, path: path.map(([x, z], i): V3 => [x, ways[i]!, z]), ground };
}

/** Box around a model that is one unit high. */
export interface Bounds {
  min: readonly number[];
  max: readonly number[];
}
/** A wide thing becomes smaller, so that it fits its place and the glass. */
export function heightOf({ height, room, at }: Stand, bounds?: Bounds): number {
  const [x0 = -0.5, , z0 = -0.5] = bounds?.min ?? [];
  const [x1 = 0.5, , z1 = 0.5] = bounds?.max ?? [];
  const wide = Math.max(-x0, x1, -z0, z1, 0.05);
  const fits = Math.min(height, room / wide);
  // the upper corner that is nearest to the glass
  const away = Math.hypot(at[0], at[2]);
  let tall = fits;
  while (tall > 0.05 && Math.hypot(away + tall * wide * 0.55, at[1] + tall) > INSIDE) tall *= 0.97;
  return tall;
}
