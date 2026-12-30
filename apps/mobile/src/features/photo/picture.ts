/**
 * Everything about the picture that can be wrong: who is on it, how big it is, where the stickers are. Pure. Lengths are shares of the
 * width of the picture, so the same numbers are right on the screen and in the file. `tall` = its height divided by its width.
 */
import type { PlayerState } from '@game/core';
import type { Clip } from '../../contracts/stage.ts';
import type { Drawing } from '../../ui/icons/draw.ts';
import { place } from '../../ui/icons/draw.ts';
import type { IconName } from '../../ui/icons/names.ts';
import { DRAWINGS } from '../../ui/icons/names.ts';
import type { FrameId } from './frames.ts';
import { frameMarks } from './frames.ts';

// ---------------------------------------------------------------- who is on it

export const MOST_GUESTS = 3;
type Friends = Pick<PlayerState, 'creatures' | 'team' | 'buddy'>;

/** Those who were asked for and are still here. Otherwise the buddy and the team, and without them whoever is there. */
export function guestsFor(uids: readonly string[] | undefined, player: Friends): string[] {
  const here = (list: readonly (string | null)[]): string[] =>
    [...new Set(list)]
      .filter((uid): uid is string => uid !== null && Object.hasOwn(player.creatures, uid))
      .slice(0, MOST_GUESTS);
  const wanted = here(uids ?? []);
  if (wanted.length) return wanted;
  const team = here([player.buddy, ...player.team]);
  return team.length ? team : here(Object.keys(player.creatures)).slice(0, 1);
}

/** One more friend; a fourth takes the place of the first. Whoever is on it already goes again, except the last one. */
export function invite(guests: readonly string[], uid: string): string[] {
  if (guests.includes(uid)) return guests.length > 1 ? guests.filter((guest) => guest !== uid) : [...guests];
  return [...guests, uid].slice(-MOST_GUESTS);
}

/** The order of the shelf: buddy, team, favourites, then everybody else as they came. */
export function shelfOf(player: Friends, first: readonly string[]): string[] {
  const all = Object.keys(player.creatures);
  const loved = all.filter((uid) => player.creatures[uid]!.favourite);
  return [...new Set([...first, player.buddy, ...player.team, ...loved, ...all])].filter(
    (uid): uid is string => uid !== null && Object.hasOwn(player.creatures, uid),
  );
}

export const POSES = ['idle', 'wave', 'happy', 'sleep'] as const satisfies readonly Clip[];
export type Pose = (typeof POSES)[number];
export const nextPose = (pose: Pose = 'idle'): Pose => POSES[(POSES.indexOf(pose) + 1) % POSES.length]!;

// ---------------------------------------------------------------- how big it is

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
/** Air between the picture and the edges of the free middle. Its white edge stands exactly above the edge of the panel. */
const AIR = { side: 21, above: 9 };
const TALLEST = 5 / 4;

/** The largest picture in the free middle of the screen: from a square up to 4 : 5. In the middle of it, in whole points. */
export function windowOf(free: { width: number; height: number }): Box {
  const [wide, high] = [Math.max(0, free.width - 2 * AIR.side), Math.max(0, free.height - 2 * AIR.above)];
  const width = Math.floor(Math.min(wide, high));
  const height = Math.floor(Math.min(high, width * TALLEST));
  return {
    x: Math.round((free.width - width) / 2),
    y: Math.round((free.height - height) / 2),
    width,
    height,
  };
}

// ---------------------------------------------------------------- what is glued onto it

/** Twenty things without a word on them. */
export const STICKERS = [
  'heart',
  'star',
  'crown',
  'balloon',
  'sun',
  'emote-hug',
  'rocket',
  'umbrella',
  'element-bloom',
  'emote-laugh',
  'gift',
  'moon',
  'emote-dance',
  'strawberry',
  'cloud',
  'emote-cheer',
  'emote-wow',
  'ice-pop',
  'snowman',
  'emote-thanks',
] as const satisfies readonly IconName[];
export type StickerIcon = (typeof STICKERS)[number];

export interface Sticker {
  id: string;
  icon: StickerIcon;
  /** Its middle. */
  x: number;
  y: number;
  size: number;
  /** Degrees. */
  turn: number;
}
export const MOST_STICKERS = 8;
/** Bigger, biggest, and small again. */
export const SIZES = [0.2, 0.28, 0.38] as const;
const TURNS = [-12, 9, -6, 13, -9, 6, -14, 11];

/** The sky first, the ground last. Never the middle, and late the lower corners: the faces are there. Shares of the width and of the height. */
const SPOTS: ReadonlyArray<readonly [across: number, down: number]> = [
  [0.14, 0.13],
  [0.86, 0.13],
  [0.5, 0.11],
  [0.13, 0.43],
  [0.87, 0.43],
  [0.5, 0.89],
  [0.86, 0.87],
  [0.14, 0.87],
];
/** In a frame everything moves a little towards the middle: a heart on a heart in the corner would be nothing but red. */
const FRAMED = 0.74;
const spotsOf = (tall: number, framed: boolean): Array<{ x: number; y: number }> =>
  SPOTS.map(([x, y]) => {
    const share = framed ? FRAMED : 1;
    // the lower ones stay almost where they are: higher up are the faces
    const down = framed && y > 0.5 ? 0.88 : share;
    return { x: 0.5 + (x - 0.5) * share, y: (0.5 + (y - 0.5) * down) * tall };
  });

/** Nothing of a sticker is ever cut off. */
export function inside(sticker: Sticker, tall: number): Sticker {
  const half = sticker.size / 2;
  const keep = (value: number, end: number): number => Math.min(Math.max(value, half), Math.max(half, end - half));
  const [x, y] = [keep(sticker.x, 1), keep(sticker.y, tall)];
  return x === sticker.x && y === sticker.y ? sticker : { ...sticker, x, y };
}

/** Glues one more onto the first free spot. A ninth makes the oldest one go. */
export function stick(stickers: readonly Sticker[], icon: StickerIcon, tall: number, framed = false): Sticker[] {
  const number = 1 + Math.max(0, ...stickers.map(({ id }) => Number(id)));
  const kept = stickers.slice(-(MOST_STICKERS - 1));
  const away = ({ x, y }: { x: number; y: number }): number =>
    Math.min(9, ...kept.map((one) => Math.hypot(one.x - x, one.y - y)));
  const spots = spotsOf(tall, framed);
  const spot =
    spots.find((one) => away(one) > 0.2) ?? spots.reduce((best, one) => (away(one) > away(best) ? one : best));
  const made: Sticker = {
    id: String(number),
    icon,
    ...spot,
    size: SIZES[0],
    turn: TURNS[number % TURNS.length]!,
  };
  return [...kept, inside(made, tall)];
}
/** The picture gets another shape, because somebody unfolds the phone: what was near the lower edge stays near it. */
export const reshape = (stickers: readonly Sticker[], from: number, to: number): Sticker[] =>
  stickers.map((one) => inside({ ...one, y: (one.y / from) * to }, to));

/** A frame comes or goes: what lies where it was glued makes room for it. What a child has moved stays where the child wants it. */
export function reframe(stickers: readonly Sticker[], tall: number, framed: boolean): Sticker[] {
  const [before, after] = [spotsOf(tall, !framed), spotsOf(tall, framed)];
  return stickers.map((one) => {
    const at = before.findIndex(({ x, y }) => Math.hypot(one.x - x, one.y - y) < 0.004);
    return at < 0 ? one : inside({ ...one, ...after[at]! }, tall);
  });
}
const change = (stickers: readonly Sticker[], id: string, how: (one: Sticker) => Sticker): Sticker[] =>
  stickers.map((one) => (one.id === id ? how(one) : one));

/** by = shares of the width. */
export const move = (stickers: readonly Sticker[], id: string, by: { x: number; y: number }, tall: number): Sticker[] =>
  change(stickers, id, (one) => inside({ ...one, x: one.x + by.x, y: one.y + by.y }, tall));
export const resize = (stickers: readonly Sticker[], id: string, tall: number): Sticker[] =>
  change(stickers, id, (one) => {
    const next = (SIZES.indexOf(one.size as (typeof SIZES)[number]) + 1) % SIZES.length;
    return inside({ ...one, size: SIZES[next]! }, tall);
  });
export const peel = (stickers: readonly Sticker[], id: string): Sticker[] => stickers.filter((one) => one.id !== id);

const ROWS = ['top', 'middle', 'bottom'] as const;
const COLUMNS = ['Left', '', 'Right'] as const;
export type Corner = `${(typeof ROWS)[number]}${(typeof COLUMNS)[number]}`;
/** Where it is, for whoever cannot see it. */
export const cornerOf = ({ x, y }: Pick<Sticker, 'x' | 'y'>, tall: number): Corner => {
  const third = (share: number): 0 | 1 | 2 => (share < 0.36 ? 0 : share > 0.64 ? 2 : 1);
  return `${ROWS[third(y / tall)]!}${COLUMNS[third(x)]!}` as Corner;
};

// ---------------------------------------------------------------- how it is drawn

/** Marks on the picture use a grid that is this wide. */
export const GRID = 100;

const cut = new Map<StickerIcon, Drawing>();
/** An icon with a white edge, as if it came off a sheet of stickers. Fills the usual grid of 48 x 48. */
export function stickerDrawing(icon: StickerIcon): Drawing {
  const known = cut.get(icon);
  if (known) return known;
  const drawing: Drawing = DRAWINGS[icon];
  const edge = (colour: string, wide: number): Drawing =>
    drawing
      .filter((mark) => !mark.clip && !mark.within)
      .map(({ d, width = 0, move: moved, place: placed }) => ({
        d,
        fill: colour,
        stroke: colour,
        width: width + wide,
        ...(moved ? { move: moved } : {}),
        ...(placed ? { place: placed } : {}),
      }));
  const made = place([...edge('#d3c2a8', 7.6), ...edge('#fffefb', 6), ...drawing], 24, 24, 41);
  cut.set(icon, made);
  return made;
}

/** Everything that lies on top of the picture: the same list for the screen and for the file. */
export const marksOf = (frame: FrameId, stickers: readonly Sticker[], tall: number, accent: string): Drawing => [
  ...frameMarks(frame, tall, accent),
  ...stickers.flatMap(({ icon, x, y, size, turn }) =>
    place(stickerDrawing(icon), x * GRID, y * GRID, size * GRID, turn),
  ),
];
