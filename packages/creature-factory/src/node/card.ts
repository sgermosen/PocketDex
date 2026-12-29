import type { Look } from '../look/types.ts';
import type { Cell } from '../page/sheet.ts';
import type { SpeciesFacts, World } from './species.ts';

/** A finished file and what has to be known about it to judge it. */
export interface Subject {
  id: string;
  glb: string;
  look: Pick<Look, 'yaw' | 'portrait'>;
  /** A thing of a globe has neither faces nor moods. */
  thing: boolean;
  /** Colour of the ground it stands on in its globe. */
  ground?: string;
  note: string;
  warnings: string[];
}

/** Pictures in one row of a card. */
export const CARD_COLUMNS = 6;
export const CARD_SIZE = 256;
const NIGHT = '#1d2350';
const FACES = ['open', 'happy', 'sad', 'grumpy', 'asleep', 'wow'];
const MOMENTS: [clip: string, at: number][] = [
  ['happy', 0.36],
  ['misted', 1.5],
  ['trick', 0.7],
  ['trick', 1.05],
  ['talk', 0.15],
];

/** The pose in which a creature stands in the album. */
export const sticker = ({ yaw, portrait }: Subject['look']): Cell['shot'] => ({
  clip: 'wave',
  at: 0.62,
  face: 'open',
  yaw: yaw ?? -18,
  ...portrait,
});

/** One card with all that has to be judged: from all sides, every face, the movements, small and in the Mist. */
export function card(subject: Subject): Cell[] {
  const { id, glb, look, thing, ground, note, warnings } = subject;
  const front = sticker(look);
  if (thing) {
    return [
      { glb, title: id, shot: front, note, warnings },
      { glb, title: 'side', shot: { yaw: 90 } },
      { glb, title: 'back', shot: { yaw: 180 } },
      { glb, title: 'from above', shot: { yaw: 20, pitch: 42 } },
      { glb, title: 'small', shot: front, as: 'small' },
      { glb, title: 'on its ground', shot: { ...front, pitch: 24 }, ground: ground ?? NIGHT },
    ];
  }
  const yaw = front.yaw;
  return [
    { glb, title: id, shot: front, note, warnings },
    { glb, title: 'side', shot: { yaw: 90 } },
    { glb, title: 'back', shot: { yaw: 180 } },
    { glb, title: 'from above', shot: { yaw: 20, pitch: 42 } },
    { glb, title: 'in the Mist', shot: front, as: 'mist' },
    { glb, title: 'small', shot: front, as: 'small' },
    ...FACES.map((face): Cell => ({ glb, title: face, shot: { clip: 'idle', at: 0, face, yaw, close: true } })),
    ...MOMENTS.map(
      ([clip, at]): Cell => ({
        glb,
        title: `${clip} ${at} s`,
        shot: { clip, at, yaw, room: clip === 'talk' ? 1.1 : 1.35 },
      }),
    ),
    { glb, title: 'at night', shot: front, ground: NIGHT },
  ];
}

/** Colour of the ground on which a thing stands in its globe. */
export function groundOf(id: string, world: World): string | undefined {
  for (const { props, theme } of world.realms.values()) {
    const prop = props.find((p) => p.id === id);
    if (prop) return prop.on === 'water' ? theme.water : theme.ground;
  }
  return undefined;
}

/** The guests of all festivals share one chapter of the album, but each of them comes to its own one. */
const placeOf = ({ eventId, realm }: SpeciesFacts): string => eventId ?? realm;

/** Everybody of a globe or a festival in the order of the album, then its things. */
export function everyoneOf(place: string, world: World): string[] {
  const creatures = [...world.species.values()].filter((s) => placeOf(s) === place).map((s) => s.id);
  const things = world.realms.get(place)?.props.map((p) => p.id) ?? [];
  if (!creatures.length && !things.length) {
    const places = new Set([...world.species.values()].map(placeOf));
    throw new Error(`There is no globe or festival called "${place}": choose ${[...places].join(', ')}`);
  }
  return [...new Set([...creatures, ...things])];
}

/** The neighbours of a recipe: its family and three before and after it, for a thing all things of its globe. */
export function near(id: string, world: World): string[] {
  const me = world.species.get(id);
  if (!me) {
    const home = [...world.realms.values()].find((r) => r.props.some((p) => p.id === id));
    return home ? home.props.map((p) => p.id) : [id];
  }
  const album = everyoneOf(placeOf(me), world).filter((other) => world.species.has(other));
  const at = album.indexOf(id);
  return album.filter((other, i) => Math.abs(i - at) <= 3 || (me.line && world.species.get(other)?.line === me.line));
}
