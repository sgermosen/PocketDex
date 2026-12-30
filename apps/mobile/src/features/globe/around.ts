/** Who is close enough to talk about. Pure. Positions stay in here: what comes out are metres. */
import type { Vec2 } from '@game/core';
import { BALANCE, bearing, distance, isFree } from '@game/core';
import type { Neighbour, WellPlace } from '@game/globe';

export interface Close<T> {
  item: T;
  metres: number;
  /** Close enough to begin. */
  reach: boolean;
}
export interface Around {
  creature: Close<Neighbour> | null;
  well: Close<WellPlace> | null;
}
const { interactM } = BALANCE.reach;

/** Whom the family has touched on the map counts first, while it is there. Then the closest one. */
function best<T extends { key: string; pos: Vec2 }>(
  items: readonly T[],
  pos: Vec2,
  chosen: string | null,
  /** It has come for this player and waits wherever they stand. */
  own: (item: T) => boolean,
): Close<T> | null {
  let first: Close<T> | null = null;
  for (const item of items) {
    const metres = distance(item.pos, pos);
    const one = { item, metres, reach: own(item) || metres <= interactM };
    if (item.key === chosen) return one;
    if (!first || (one.reach !== first.reach ? one.reach : metres < first.metres)) first = one;
  }
  return first;
}

/** Called with a Cloud Ride or a Memory Lantern, for a day at home. */
const isVisitor = ({ spawn }: Neighbour): boolean => 'atHome' in spawn && spawn.atHome === true;

/**
 * Whoever is here for this family alone: called with a Cloud Ride or a Memory Lantern, found again at the end of its trail, or won in a Cheer-Off. A
 * child who greets whoever stands closer has missed the one it has walked for, and gives Light to a stranger. Of two of them the one who came last is
 * the newest wish, wherever the other one stands.
 * When the family walks on without a hello, the others have their turn until it has come along.
 */
function visitorOf(near: readonly Neighbour[], keeper: Vec2): string | null {
  let last: { key: string; bornAt: number } | null = null;
  for (const { key, spawn, pos } of near) {
    if (!('kind' in spawn) || !(spawn.atHome || isFree(spawn.kind)) || distance(pos, keeper) > interactM) continue;
    if (!last || spawn.bornAt > last.bornAt) last = { key, bornAt: spawn.bornAt };
  }
  return last?.key ?? null;
}

export function aroundOf(
  { near, wells, pos }: { near: readonly Neighbour[]; wells: readonly WellPlace[]; pos: Vec2 },
  chosen: string | null,
  /** Enough new faces at home: no visitor is let in before tomorrow. Only the finger that touches one hears that, and the walk belongs to the others. */
  visitorsWait = false,
): Around {
  // a heap of snow is a surprise: nobody talks about it before it is open
  const seen = near.filter((one) => !one.hidden && !(visitorsWait && isVisitor(one) && one.key !== chosen));
  const wanted = seen.some(({ key }) => key === chosen) ? chosen : visitorOf(seen, pos);
  return {
    creature: best(seen, pos, wanted, ({ from }) => from.kind === 'personal'),
    well: best(wells, pos, chosen, ({ at }) => at.kind === 'walkby'),
  };
}

/** Nobody needs to know the exact metre, and a number that changes all the time wants to be watched. */
export const roughly = (metres: number): number => Math.max(10, Math.round(metres / 10) * 10);

const STRETCH_M = 100;
/** A piece of the way for somebody on the sofa: straight on, or back to the middle before the globe ends. */
export function wander({ x, y }: Vec2, headingDeg: number, radiusM: number): Vec2 {
  const turn = (headingDeg * Math.PI) / 180;
  const ahead = { x: x + Math.sin(turn) * STRETCH_M, y: y + Math.cos(turn) * STRETCH_M };
  const middle = Math.hypot(x, y);
  if (Math.hypot(ahead.x, ahead.y) < radiusM * 0.95 || middle < 1) return ahead;
  const left = Math.max(0, middle - STRETCH_M) / middle;
  return { x: x * left, y: y * left };
}

/** The one the panel talks about. What can be done now counts more than what is further on, and friends count more than water. */
export function focusOf({ creature, well }: Around, chosen: string | null): 'creature' | 'well' | null {
  if (chosen !== null && creature?.item.key === chosen) return 'creature';
  if (chosen !== null && well?.item.key === chosen) return 'well';
  if (creature?.reach) return 'creature';
  if (well?.reach && well.item.restsUntil === undefined) return 'well';
  if (creature) return 'creature';
  return well ? 'well' : null;
}

/** Further away nobody can say which house or bank is meant. */
const POINT_AT_M = 150;
export type Side = 'ahead' | 'right' | 'behind' | 'left';
export interface Waiting {
  key: string;
  pos: Vec2;
  metres: number;
  /** Seen from the keeper, who always looks to the upper edge of the map. */
  side: Side;
  /** null = a wishing well. */
  creature: Neighbour | null;
}
const SIDES: readonly Side[] = ['ahead', 'right', 'behind', 'left'];

/** Everybody close by, the nearest first: for the grown-up who says that one of these places is not safe. */
export function waitingAround({
  near,
  wells,
  pos,
  headingDeg,
}: {
  near: readonly Neighbour[];
  wells: readonly WellPlace[];
  pos: Vec2;
  headingDeg: number;
}): Waiting[] {
  const all = [
    ...near.map((one) => ({ key: one.key, pos: one.pos, creature: one })),
    ...wells.map((one) => ({ key: one.key, pos: one.pos, creature: null })),
  ];
  return all
    .map((one): Waiting => {
      const turn = (bearing(pos, one.pos) - headingDeg + 720) % 360;
      return { ...one, metres: distance(one.pos, pos), side: SIDES[Math.round(turn / 90) % 4]! };
    })
    .filter(({ metres }) => metres <= POINT_AT_M)
    .sort((a, b) => a.metres - b.metres);
}
