/** Who and what stands on the flat globe right now, and how it is drawn. Pure. */
import type { Vec2 } from '@game/core';
import type { GlobeMap, Neighbour, WellPlace } from '@game/globe';
import type { StageTap } from '../../contracts/stage.ts';
import type { Screen } from '../camera/shots.ts';
import { gatePlace, homePlace } from '../globe/places.ts';
import { HIDE_M, PEEK_M } from '../globe/view.ts';
import { clamp } from '../math.ts';
import type { FlatView } from './flat.ts';
import { apart, CLOSE_M, SIZE, toScreen } from './flat.ts';

export type Drawing = 'creature' | 'mist' | 'heap' | 'well' | 'dry-well' | 'home' | 'gate';
export interface Standing {
  key: string;
  drawing: Drawing;
  pos: Vec2;
  /** Radius of the drawing. */
  points: number;
  /** null = it cannot be touched. */
  tap: StageTap | null;
  /** It may have to make room for the keeper. */
  close: boolean;
  /** Only when somebody peeks out. */
  neighbour?: Neighbour;
}

const MOST = 12;
/** Points beyond the edge of the screen: nobody pops up in the middle of the picture. */
const BEYOND = 90;

const known = new WeakMap<GlobeMap, { home: Vec2; gate: Vec2 }>();
export function placesOf(map: GlobeMap): { home: Vec2; gate: Vec2 } {
  let places = known.get(map);
  if (!places) {
    const home = homePlace(map);
    places = { home, gate: gatePlace(map, home).pos };
    known.set(map, places);
  }
  return places;
}

export interface Around {
  kind: 'follow' | 'overview';
  map: GlobeMap;
  keeper: Vec2;
  near: readonly Neighbour[];
  wells: readonly WellPlace[];
  view: FlatView;
  screen: Screen;
  /** Who has peeked out already. It is changed: nobody goes in and out because somebody stands on the line. */
  seen: Set<string>;
}

/** The closest one last, so that it is drawn on top. */
export function standingAround({ kind, map, keeper, near, wells, view, screen, seen }: Around): Standing[] {
  const metresTo = (pos: Vec2): number => Math.hypot(pos.x - keeper.x, pos.y - keeper.y);
  const { home, gate } = placesOf(map);
  const place = (key: 'home' | 'gate', pos: Vec2): Standing => ({
    key,
    drawing: key,
    pos,
    points: SIZE.place / 2,
    tap: { on: key },
    close: false,
  });
  // in the hand everybody sleeps, and only the light of home is seen through the glass
  if (kind === 'overview') {
    // on a small phone the globe is not much larger than three drawings
    const points = clamp(map.radiusM * view.scale * 0.17, 14, SIZE.place / 2);
    return [{ ...place('home', home), points, close: true }];
  }

  const inSight = ({ pos }: { pos: Vec2 }): boolean => {
    const { x, y } = toScreen(view, keeper, pos);
    return x > -BEYOND && y > -BEYOND && x < screen.width + BEYOND && y < screen.height + BEYOND;
  };
  const byKey = (a: { key: string }, b: { key: string }): number => (a.key < b.key ? -1 : 1);
  const water = wells.filter(inSight).map(
    ({ key, pos, restsUntil }): Standing => ({
      key,
      drawing: restsUntil === undefined ? 'well' : 'dry-well',
      pos,
      points: SIZE.place / 2,
      tap: { on: 'well', key },
      close: false,
    }),
  );
  const waiting = near
    .filter(inSight)
    .sort((a, b) => metresTo(a.pos) - metresTo(b.pos))
    .slice(0, MOST);
  for (const { key } of near) if (!waiting.some((one) => one.key === key)) seen.delete(key);
  const creatures = waiting.map((neighbour): Standing => {
    const { key, pos, hidden } = neighbour;
    const away = metresTo(pos);
    if (away < PEEK_M || (seen.has(key) && away < HIDE_M)) seen.add(key);
    else seen.delete(key);
    const drawing = hidden ? 'heap' : seen.has(key) ? 'creature' : 'mist';
    const tap: StageTap | null = hidden ? null : { on: 'creature', key };
    return {
      key,
      drawing,
      pos,
      points: SIZE.creature / 2,
      tap,
      close: false,
      ...(drawing === 'creature' ? { neighbour } : {}),
    };
  });
  // who makes room for whom does not depend on where the keeper is: nobody shall jump aside only because somebody walks by
  const all = [
    ...[place('home', home), place('gate', gate)].filter(inSight),
    ...water.sort(byKey),
    ...creatures.sort(byKey),
  ];
  // a lantern is taller than a face: it needs a little more air
  const airy = all.map((one) => (one.drawing === 'home' ? { ...one, points: one.points + 7 } : one));
  return apart(airy, view.scale)
    .map((one) => ({ ...one, close: metresTo(one.pos) < CLOSE_M }))
    .sort((a, b) => metresTo(b.pos) - metresTo(a.pos));
}

/** Changes only when something has to be drawn anew. */
export const asText = (things: readonly Standing[]): string =>
  things
    .map(
      ({ key, drawing, close, pos, points }) =>
        `${key} ${drawing} ${close} ${points.toFixed()} ${pos.x.toFixed(1)} ${pos.y.toFixed(1)}`,
    )
    .sort()
    .join();
