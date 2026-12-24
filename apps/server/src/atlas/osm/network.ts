/** Leaves out paths that nobody reaches from a street: courtyards, gated estates and scraps of a few metres. */
import type { Vec2 } from '@game/core';
import { lineLength } from '../geometry.ts';
import { keyOf } from './rings.ts';
import type { Road } from './roads.ts';

/** Without a connection to a street a path must at least be a real walk. */
const LONELY_M = 300;
/** No estate has more paths than this. Mountains have, and somewhere they always touch a private track. */
const ESTATE_M = 5000;

export interface Doors {
  /** Locked gates, as keys of their place: nobody walks through. */
  gates: ReadonlySet<string>;
  /** Every point of every private way, and where a path ends at closed ground. */
  yards: ReadonlySet<string>;
}

interface Around {
  isPark(p: Vec2): boolean;
  /** Not on this map any more, so nobody knows how it goes on. */
  isElsewhere(p: Vec2): boolean;
}

interface Group {
  metres: number;
  isOpen: boolean;
  isPrivate: boolean;
  goesOn: boolean;
}

export function reachable(roads: readonly Road[], doors: Doors, { isPark, isElsewhere }: Around): Road[] {
  const parts = roads.flatMap((road) => splitAt(road, doors.gates));
  const parent = parts.map((_, i) => i);
  const rootOf = (i: number): number => {
    let at = i;
    while (parent[at] !== at) {
      parent[at] = parent[parent[at]!]!;
      at = parent[at]!;
    }
    return at;
  };
  const lineAt = new Map<string, number>();
  parts.forEach(({ line }, i) => {
    for (const p of line) {
      const key = keyOf(p);
      const other = lineAt.get(key);
      if (other === undefined) lineAt.set(key, i);
      else if (!doors.gates.has(key)) parent[rootOf(i)] = rootOf(other);
    }
  });

  const groups = new Map<number, Group>();
  parts.forEach(({ line, isStreet }, i) => {
    const group = groups.get(rootOf(i)) ?? { metres: 0, isOpen: false, isPrivate: false, goesOn: false };
    groups.set(rootOf(i), group);
    group.metres += lineLength(line);
    group.isOpen ||= isStreet;
  });
  // only the few lonely ones need a closer look
  parts.forEach(({ line }, i) => {
    const group = groups.get(rootOf(i))!;
    if (group.isOpen) return;
    group.isOpen = line.some(isPark);
    group.goesOn ||= line.some(isElsewhere);
    group.isPrivate ||= line.some((p) => doors.yards.has(keyOf(p)) || doors.gates.has(keyOf(p)));
  });
  return parts.filter((_, i) => {
    const { metres, isOpen, isPrivate, goesOn } = groups.get(rootOf(i))!;
    const enough = isPrivate ? ESTATE_M : goesOn ? 0 : LONELY_M;
    return isOpen || metres >= enough;
  });
}

function splitAt(road: Road, gates: ReadonlySet<string>): Road[] {
  if (!road.line.some((p) => gates.has(keyOf(p)))) return [road];
  const parts: Road[] = [];
  let line: Vec2[] = [];
  road.line.forEach((p, i) => {
    line.push(p);
    if (i && gates.has(keyOf(p))) {
      parts.push({ ...road, line });
      line = [p];
    }
  });
  if (line.length > 1) parts.push({ ...road, line });
  return parts;
}
