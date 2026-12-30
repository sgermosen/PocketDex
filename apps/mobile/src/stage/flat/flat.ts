/** Where everything lies on the flat globe, and what a finger means on it. Metres: x east, y north. Points: y down. Pure. */
import type { Vec2 } from '@game/core';
import type { GlobeMap } from '@game/globe';
import type { StageTap } from '../../contracts/stage.ts';
import type { Margins, Screen } from '../camera/shots.ts';
import { freeArea } from '../camera/shots.ts';
import { clamp } from '../math.ts';

/** scale = points per metre. x, y = where `middle` lies on the screen. */
export interface FlatView {
  scale: number;
  x: number;
  y: number;
}

/** From the keeper to the edge: whoever peeks out of the Mist fits beside it. */
const BESIDE_M = 95;
const SCALES = [1.4, 3] as const;
/** Share of the free area that the globe fills when it lies in the hand. */
const IN_THE_HAND = 0.94;

export function flatView(kind: 'follow' | 'overview', screen: Screen, margins: Margins, radiusM: number): FlatView {
  const free = freeArea(screen, margins);
  const scale =
    kind === 'follow'
      ? clamp(Math.min(free.width, free.height * 1.4) / 2 / BESIDE_M, ...SCALES)
      : (IN_THE_HAND * Math.min(free.width, free.height)) / 2 / radiusM;
  // on a low phone the free part is a little less than what counts as free at least: nobody shall stand half behind the panel
  const height = clamp(screen.height - margins.top - margins.bottom, SIZE.keeper, free.height);
  return { scale, x: free.x + free.width / 2, y: free.y + height / 2 };
}

export const toScreen = (view: FlatView, middle: Vec2, pos: Vec2): { x: number; y: number } => ({
  x: view.x + (pos.x - middle.x) * view.scale,
  y: view.y - (pos.y - middle.y) * view.scale,
});
export const toMap = (view: FlatView, middle: Vec2, point: { x: number; y: number }): Vec2 => ({
  x: middle.x + (point.x - view.x) / view.scale,
  y: middle.y - (point.y - view.y) / view.scale,
});

// ---------------------------------------------------------------- the ground

type Line = readonly number[];
/** West, south, east, north. */
type Box = readonly [number, number, number, number];
function boxOf(p: Line): Box {
  let [west, south, east, north] = [
    Number.POSITIVE_INFINITY,
    Number.POSITIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
    Number.NEGATIVE_INFINITY,
  ];
  for (let i = 0; i + 1 < p.length; i += 2) {
    west = Math.min(west, p[i]!);
    east = Math.max(east, p[i]!);
    south = Math.min(south, p[i + 1]!);
    north = Math.max(north, p[i + 1]!);
  }
  return [west, south, east, north];
}

type Pieces = Pick<GlobeMap, 'roads' | 'parks' | 'water' | 'buildings'>;
const boxes = new WeakMap<GlobeMap, Record<keyof Pieces, Box[]>>();
function boxesOf(map: GlobeMap): Record<keyof Pieces, Box[]> {
  let known = boxes.get(map);
  if (!known) {
    known = {
      roads: map.roads.map(({ p }) => boxOf(p)),
      parks: map.parks.map(boxOf),
      water: map.water.map(boxOf),
      buildings: map.buildings.map(({ p }) => boxOf(p)),
    };
    boxes.set(map, known);
  }
  return known;
}

/** Only what touches the rectangle around `middle`: a whole town is too much to draw while walking. */
export function cut(map: GlobeMap, middle: Vec2, halfM: number, halfHeightM = halfM): Pieces {
  const known = boxesOf(map);
  const [west, east] = [middle.x - halfM, middle.x + halfM];
  const [south, north] = [middle.y - halfHeightM, middle.y + halfHeightM];
  const touching = <T>(things: readonly T[], of: readonly Box[]): T[] =>
    things.filter((_, i) => {
      const [w, s, e, n] = of[i]!;
      return w <= east && e >= west && s <= north && n >= south;
    });
  return {
    roads: touching(map.roads, known.roads),
    parks: touching(map.parks, known.parks),
    water: touching(map.water, known.water),
    buildings: touching(map.buildings, known.buildings),
  };
}

/** A painted piece of the map: its middle and its size in metres, and the points per metre for which it was painted. */
export interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
  scale: number;
}
/** So much more than the screen shows is painted in every direction, and so much of it has to be left. */
const ROOM_M = 50;
const LEFT_M = 10;
/** Another size of the picture is only a little softer or sharper until here. */
const RESIZE = 1.12;

/** What has to be painted for this screen. Seen from outside it is all of the globe. */
export function frameOf(
  kind: 'follow' | 'overview',
  screen: Screen,
  view: FlatView,
  keeper: Vec2,
  radiusM: number,
): Frame {
  if (kind === 'overview') return { x: 0, y: 0, width: 2 * radiusM, height: 2 * radiusM, scale: view.scale };
  const { x, y } = toMap(view, keeper, { x: screen.width / 2, y: screen.height / 2 });
  const { scale } = view;
  return { x, y, width: screen.width / scale + 2 * ROOM_M, height: screen.height / scale + 2 * ROOM_M, scale };
}
/** Is this picture still enough for somebody who would like to have that one? */
export function stillFits(laid: Frame, wanted: Frame): boolean {
  const ratio = laid.scale / wanted.scale;
  const room = 2 * (ROOM_M - LEFT_M);
  return (
    ratio < RESIZE &&
    ratio > 1 / RESIZE &&
    Math.abs(laid.x - wanted.x) * 2 <= laid.width - wanted.width + room &&
    Math.abs(laid.y - wanted.y) * 2 <= laid.height - wanted.height + room
  );
}

// ---------------------------------------------------------------- the things on it

/** Points across. */
export const SIZE = { keeper: 60, small: 40, creature: 56, mist: 36, heap: 44, place: 48 } as const;
/** The smallest finger. */
const FINGER = 28;

export interface FlatThing {
  tap: StageTap;
  pos: Vec2;
  /** Radius of the drawing. */
  points: number;
}

/** The closest thing under the finger, otherwise the ground. */
export function flatTap(
  point: { x: number; y: number },
  things: readonly FlatThing[],
  view: FlatView,
  middle: Vec2,
): StageTap {
  let best: StageTap | null = null;
  let closest = Number.POSITIVE_INFINITY;
  for (const { tap, pos, points } of things) {
    const at = toScreen(view, middle, pos);
    const away = Math.hypot(at.x - point.x, at.y - point.y);
    if (away > Math.max(points, FINGER) || away >= closest) continue;
    [best, closest] = [tap, away];
  }
  return best ?? { on: 'ground', pos: toMap(view, middle, point) };
}

/**
 * A drawing is much larger than whoever it stands for, so two that wait a few steps apart would lie on each other. The first one keeps its place,
 * the others make room.
 */
export function apart<T extends { pos: Vec2; points: number }>(things: readonly T[], scale: number): T[] {
  const placed: T[] = [];
  for (const thing of things) {
    let { x, y } = thing.pos;
    for (let round = 0; round < 6; round++) {
      let moved = false;
      for (const { pos, points } of placed) {
        const least = ((points + thing.points) * 0.92) / scale;
        const [dx, dy] = [x - pos.x, y - pos.y];
        const away = Math.hypot(dx, dy);
        if (away >= least - 0.01) continue;
        [x, y] = away < 0.01 ? [pos.x + least, pos.y] : [pos.x + (dx / away) * least, pos.y + (dy / away) * least];
        moved = true;
      }
      if (!moved) break;
    }
    placed.push(x === thing.pos.x && y === thing.pos.y ? thing : { ...thing, pos: { x, y } });
  }
  return placed;
}

/** The buddy walks at the side of the keeper. Points, y down. */
export const BUDDY_AT = { x: -34, y: 25 } as const;
/** From the middle of the buddy to the middle of whoever stands behind it. */
const BUDDY_ROOM = (SIZE.small + SIZE.creature) / 2 - 7;

/**
 * Nobody stands behind the keeper either, or behind its buddy: whoever is closer than `least` points is drawn beside them, in the same direction.
 */
export function besideKeeper(dx: number, dy: number, least: number, withBuddy: boolean): { x: number; y: number } {
  'worklet';
  const away = Math.hypot(dx, dy);
  const [ux, uy] = away < 0.5 ? [0, -1] : [dx / away, dy / away];
  let room = least;
  if (withBuddy) {
    // how far out this direction leaves the circle around the buddy
    const along = ux * BUDDY_AT.x + uy * BUDDY_AT.y;
    const inside = along * along - BUDDY_AT.x ** 2 - BUDDY_AT.y ** 2 + BUDDY_ROOM ** 2;
    if (inside > 0) room = Math.max(least, along + Math.sqrt(inside));
  }
  return away >= room ? { x: dx, y: dy } : { x: ux * room, y: uy * room };
}
/** Closer than this a thing may have to make room for them. */
export const CLOSE_M = 60;
