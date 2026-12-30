/** The same group on a painted hill, for phones without the 3D picture, and the little globes on the shelf. Pure. */
import type { AvatarLook, RealmDef, RealmTheme } from '@game/core';
import type { AssetSource } from '../../contracts/services.ts';
import type { Drawing } from '../../ui/icons/draw.ts';
import { arc, box, fill, inside, oval, place, solid, stroke, T, tone } from '../../ui/icons/draw.ts';
import { keeperDrawing } from '../../ui/icons/keeper.ts';
import { DRAWINGS } from '../../ui/icons/names.ts';
import { highlight, mix, shadow } from '../../ui/theme/colour-math.ts';
import type { Pose } from './picture.ts';
import { GRID } from './picture.ts';

/** One sheet of the picture. They lie on top of each other in the order of the list. Lengths are shares of the width. */
export type Layer =
  | { kind: 'marks'; marks: Drawing }
  | { kind: 'image'; key: string; source: AssetSource; x: number; y: number; size: number; turn: number };

/** The lower colour of the sky is reached here, as a share of the height. */
export const HORIZON = 0.7;

export interface Backdrop {
  /** Colour above, colour at the horizon. */
  sky: readonly [string, string];
  far: Drawing;
  near: Drawing;
}
export function backdropOf({ sky, ground, groundAlt, accent }: RealmTheme, tall: number): Backdrop {
  const high = tall * GRID;
  const [far, near] = [mix(groundAlt, sky[1], 0.4), ground];
  const [low, top] = [high * 0.62, high * 0.7];
  return {
    sky,
    far: [
      ...fill(oval(80, high * 0.2, 7.5), highlight(sky[1], 0.7), 0.9),
      ...fill(oval(80, high * 0.2, 11), highlight(sky[1], 0.7), 0.25),
      ...[
        [20, 0.17, 1],
        [58, 0.1, 0.7],
      ].flatMap(([x, y, k]) =>
        fill(
          [
            oval(x! - 6 * k!, high * y! + 0.8 * k!, 6 * k!, 3 * k!),
            oval(x! + 1 * k!, high * y! - 1.6 * k!, 6 * k!, 4.4 * k!),
            oval(x! + 7 * k!, high * y! + k!, 5.4 * k!, 2.8 * k!),
          ].join(''),
          '#ffffff',
          0.7,
        ),
      ),
      ...fill(`M-2 ${low + 7}Q22 ${low - 9} 52 ${low + 3}T102 ${low - 5}V${high + 2}H-2Z`, far),
      ...stroke(`M-2 ${low + 7}Q22 ${low - 9} 52 ${low + 3}T102 ${low - 5}`, highlight(far, 0.4), 0.8, 0.7),
    ],
    near: [
      ...fill(`M-2 ${top + 2}Q30 ${top - 5} 58 ${top + 1}T102 ${top}V${high + 2}H-2Z`, near),
      ...stroke(`M-2 ${top + 2}Q30 ${top - 5} 58 ${top + 1}T102 ${top}`, highlight(near, 0.45), 1, 0.8),
      ...fill(`M-2 ${high * 0.9}Q36 ${high * 0.84} 102 ${high * 0.93}V${high + 2}H-2Z`, shadow(near, 0.08)),
      // a few tufts, so that the meadow is not a carpet
      ...[
        [9, 0.8],
        [47, 0.945],
        [90, 0.83],
        [72, 0.965],
        [22, 0.95],
      ].flatMap(([x, y]) =>
        stroke(
          `M${x! - 1.6} ${high * y! - 2}L${x!} ${high * y!}L${x! + 0.2} ${high * y! - 3}M${x!} ${high * y!}L${x! + 2} ${high * y! - 2}`,
          shadow(near, 0.22),
          0.7,
          0.75,
        ),
      ),
      ...[
        [15, 0.875],
        [84, 0.9],
        [58, 0.975],
      ].flatMap(([x, y]) => [
        ...fill(oval(x!, high * y!, 1.3), highlight(accent, 0.35)),
        ...fill(oval(x!, high * y!, 0.55), T.honey.base),
      ]),
    ],
  };
}

export interface PaintedFriend {
  key: string;
  /** The sticker of the creature, or a drawing until its pack is on the phone. */
  picture: AssetSource | Drawing;
  /** Metres tall on the stage. */
  height: number;
  pose: Pose;
  /** Shimmers in all colours. */
  prismatic?: boolean;
}
export interface Spot {
  key: string;
  x: number;
  y: number;
  size: number;
  turn: number;
}
/** What a friend does, as far as a sticker can show it. */
const POSTURE: Record<Pose, { turn: number; up: number }> = {
  idle: { turn: 0, up: 0 },
  wave: { turn: 9, up: 0.01 },
  happy: { turn: -4, up: 0.07 },
  sleep: { turn: -16, up: -0.01 },
};
const PLACES: ReadonlyArray<ReadonlyArray<{ x: number; down: number; size: number }>> = [
  [],
  [{ x: 0.5, down: 0.9, size: 0.54 }],
  [
    { x: 0.27, down: 0.93, size: 0.42 },
    { x: 0.73, down: 0.93, size: 0.42 },
  ],
  [
    { x: 0.22, down: 0.94, size: 0.37 },
    { x: 0.79, down: 0.94, size: 0.37 },
    { x: 0.52, down: 0.81, size: 0.38 },
  ],
];

/** Where everybody stands, their middle and their size. In the order of the list. The keeper makes a little room for itself on the left. */
export function spotsOf(friends: readonly PaintedFriend[], tall: number): Spot[] {
  const places = PLACES[Math.min(3, friends.length)]!;
  return friends.slice(0, 3).map(({ key, height, pose }, i) => {
    const { x, down, size } = places[i]!;
    const own = size * (0.4 + 0.6 * height);
    const { turn, up } = POSTURE[pose];
    return { key, x, y: down * tall - own / 2 - up, size: own, turn };
  });
}

export const KEEPER = 'keeper';
/** It leans to one side, to the other, and stands straight again. */
const LEANS = [0, 9, -9];
/** Where a finger finds the face of the keeper. */
export function keeperSpot(friends: number, tall: number): Spot {
  const [x, y, size] = peek(friends, tall * GRID);
  return { key: KEEPER, x: x / GRID, y: (y - size * 0.06) / GRID, size: size / GRID, turn: 0 };
}
/** Three little lights around somebody who shimmers. */
const shimmer = ({ x, y, size }: Spot): Drawing =>
  [
    [-0.4, -0.34, 0.2],
    [0.42, -0.4, 0.14],
    [0.45, 0.06, 0.18],
  ].flatMap(([dx, dy, own]) =>
    place(DRAWINGS.spark, (x + dx! * size) * GRID, (y + dy! * size) * GRID, own! * size * GRID),
  );

/** The keeper stands behind the hill: its shoulders always reach below the grass. Middle and size on the grid. */
const peek = (friends: number, high: number): [x: number, y: number, size: number] => {
  // between two friends it needs a longer neck, otherwise they hide its face
  const size = [60, 42, 62, 46 + 0.28 * (125 - high)][Math.min(3, friends)]!;
  return [[50, 20, 50, 20][Math.min(3, friends)]!, high * 0.72 - size * 0.42, size];
};

/** Sheet by sheet from the back to the front. */
export function paintedLayers(
  theme: RealmTheme,
  tall: number,
  friends: readonly PaintedFriend[],
  /** waves = how often it has greeted. */
  keeper: { avatar: AvatarLook; waves: number } | null,
): Layer[] {
  const { far, near } = backdropOf(theme, tall);
  const high = tall * GRID;
  const spots = spotsOf(friends, tall);
  const layers: Layer[] = [
    {
      kind: 'marks',
      marks: [
        ...far,
        // looks over the hill
        ...(keeper
          ? place(keeperDrawing(keeper.avatar), ...peek(friends.length, high), LEANS[keeper.waves % LEANS.length])
          : []),
        ...near,
        ...spots.flatMap(({ x, y, size, turn }, i) => {
          const feet = (PLACES[spots.length]![i]!.down - 0.012) * high;
          const jump = feet - (y + size / 2) * GRID;
          return fill(
            oval(x * GRID, feet, size * GRID * (turn ? 0.36 : 0.38) - jump * 0.6, size * GRID * 0.07),
            '#2a2348',
            0.22,
          );
        }),
      ],
    },
  ];
  // whoever stands behind is painted first
  const order = spots
    .map((spot, i) => ({ spot, i }))
    .sort((a, b) => a.spot.y + a.spot.size / 2 - (b.spot.y + b.spot.size / 2));
  for (const { spot, i } of order) {
    const { picture, prismatic } = friends[i]!;
    const { key, x, y, size, turn } = spot;
    layers.push(
      Array.isArray(picture)
        ? { kind: 'marks', marks: place(picture, x * GRID, y * GRID, size * GRID, turn) }
        : { kind: 'image', key, source: picture as AssetSource, x, y, size, turn },
    );
    if (prismatic) layers.push({ kind: 'marks', marks: shimmer(spot) });
  }
  return layers;
}

/** A globe on the shelf: its own sky and ground behind glass, and the sign of its first element, so that nobody has to go by the colours. */
export function globeDrawing({ theme, elements }: Pick<RealmDef, 'theme' | 'elements'>): Drawing {
  const glass = oval(24, 20.6, 18);
  const foot = tone(theme.accent);
  const [first] = elements;
  return [
    ...solid(box(10.6, 35.6, 26.8, 9.4, [3, 4.4]), foot, { rim: 2 }),
    ...fill(glass, theme.sky[1]),
    ...inside(glass, [
      ...fill('M0 0H48V13Q24 21 0 13Z', theme.sky[0]),
      ...fill('M0 13Q24 21 48 13V16Q24 24 0 16Z', mix(theme.sky[0], theme.sky[1], 0.5)),
      ...fill('M-2 27Q12 20 26 25T50 23V44H-2Z', mix(theme.groundAlt, theme.sky[1], 0.35)),
      ...fill('M-2 31Q18 26 50 31V44H-2Z', theme.ground),
      ...(first ? place(DRAWINGS[`element-${first}`], 24, 22, 21) : []),
    ]),
    ...stroke(glass, foot.rim, 2),
    ...stroke(arc(24, 20.6, 14.6, 186, 232), '#ffffff', 2.4, 0.85),
  ];
}
