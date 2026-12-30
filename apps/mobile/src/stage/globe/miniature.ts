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
/** A soft hill with a flat top, like a cushion that lies on the land. */
export interface Hill extends Pond {
  high: number;
}
export interface Miniature {
  home: Stand;
  /** At the front, where nothing hides it: here the friend of the family waits for the next walk. */
  friend: Stand;
  pieces: Piece[];
  pond: Pond;
  hills: Hill[];
  /** On the ground: from the door through the gate to the edge, and the lane to the landmark. */
  paths: Array<{ wide: number; line: V3[] }>;
  /** Height of the land. */
  ground(x: number, z: number): number;
}

/** The land ends here, just before the glass. */
export const LAND = 0.93;
/** The inside of the glass that a thing may use. */
const INSIDE = 0.93;

type Spot = readonly [x: number, z: number, tall: number, room: number, turn: number];
const HOME: Spot = [-0.42, -0.06, 0.47, 0.25, 24];
const FRIEND: Spot = [-0.24, 0.49, 0.21, 0.115, 14];
const LANDMARK: Spot = [0.09, -0.5, 0.7, 0.34, 0];
/** On the hill at the right, below it, and in front of the house. */
const THINGS: readonly Spot[] = [
  [0.6, -0.39, 0.36, 0.17, -30],
  [0.76, 0.0, 0.28, 0.125, -48],
  [-0.43, 0.37, 0.15, 0.09, 28],
];
/** The best places first: half of them is enough for a slow phone. */
const TREES: readonly Spot[] = [
  [-0.61, -0.47, 0.42, 0.14, 20],
  [0.62, 0.5, 0.27, 0.11, -20],
  [-0.35, -0.69, 0.35, 0.13, 70],
  [-0.83, -0.12, 0.28, 0.1, 130],
  [-0.46, 0.68, 0.23, 0.1, -60],
  [0.4, 0.62, 0.17, 0.085, 40],
];
/** Next to the path: one near the house, one near the gate. */
const POSTS: readonly Spot[] = [
  [-0.1, 0.13, 0.24, 0.08, -20],
  [-0.03, 0.67, 0.22, 0.08, 24],
];
const WELL: Spot = [-0.66, 0.38, 0.25, 0.135, 40];
const GATE: Spot = [0.19, 0.74, 0.3, 0.135, 11];
const POND: Spot = [0.45, 0.2, 0.17, 0.2, 0];
/** In the measures of the house, which is one unit high: next to its door, and on its roof. */
const LANTERN: V3 = [-0.52, 0, 0.5];
const ROOF: V3 = [0, 0.84, -0.02];

const HILLS: readonly Hill[] = [
  { x: 0.12, z: -0.5, radius: 0.39, high: 0.085 },
  { x: 0.61, z: -0.39, radius: 0.185, high: 0.05 },
  { x: -0.54, z: -0.54, radius: 0.145, high: 0.06 },
];
/** This much of a hill is its round edge. */
const EDGE = 0.07;

const byWeight = (props: readonly PropSpec[], on: PropSpec['on']): PropSpec[] =>
  props.filter((prop) => prop.on === on).sort((a, b) => b.weight - a.weight);

/** Who stands where. What is rare in the streets is what a globe is known by, so it gets one of the best places here. */
function cast(props: readonly PropSpec[]) {
  const green = byWeight(props, 'green');
  const edge = byWeight(props, 'edge');
  const pavement = [...byWeight(props, 'pavement')].sort((a, b) => b.size[1] - a.size[1]);
  const [common, second, ...rare] = green;
  const things = [...edge.slice(1), ...rare.reverse(), ...(rare.length ? [] : [second]), ...pavement.slice(1), second];
  return {
    landmark: edge[0],
    trees: [common, second],
    things: things.filter((prop) => prop !== undefined),
    posts: pavement[0],
    boats: byWeight(props, 'water'),
    roof: byWeight(props, 'roof')[0],
  };
}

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
  const main = line(
    [
      door(0.13),
      door(0.24),
      [-0.13 * side, 0.3],
      [0.07 * side, 0.4],
      [0.15 * side, 0.57],
      [gx, gz],
      [gx * 1.17, gz * 1.17],
    ],
    9,
  );
  const lane = line(
    [
      [0.06 * side, 0.37],
      [0.13 * side, 0.18],
      [0.09 * side, 0.02],
      [0.115 * side, -0.115],
    ],
    8,
  );

  const hills = HILLS.map((hill): Hill => ({ ...hill, x: hill.x * side }));
  const ground = (x: number, z: number): number => {
    let y = 0.012 - 0.045 * smooth(0.6, LAND, Math.hypot(x, z));
    for (const { x: a, z: b, radius, high } of hills) {
      const inside = clamp((radius - Math.hypot(x - a, z - b)) / EDGE, 0, 1);
      y = Math.max(y, high * Math.sqrt(1 - (1 - inside) ** 2));
    }
    const shore = Math.hypot(x - pond.x, z - pond.z) / pond.radius;
    return mix(y, -0.045, 1 - smooth(0.95, 1.2, shore));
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

  const onGround = ([x, z]: readonly [number, number]): V3 => [x, ground(x, z), z];
  const paths = [
    { wide: 0.1, line: main.map(onGround) },
    { wide: 0.06, line: lane.map(onGround) },
  ];
  return { home, friend: stand(FRIEND), pieces, pond, hills, paths, ground };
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
