/** What little groups of things have in common, beside the first ways of the invented meadow and beside real streets. */
import type { Vec2 } from '@game/core';
import { hypot } from '../geometry/lines.ts';
import type { Ground } from '../map/ground.ts';
import type { PropPlacement } from '../types.ts';
import { TREE_SHARE } from './garden.ts';
import { CELL_M as SPOT_EVERY_M, spotsIn } from './scatter.ts';

/** Half of the width of a thing, as a share of its height. */
export const HALF_WIDTH = 0.55;

/** Is the middle of a tree closer than this? */
export function isTreeWithin(ground: Ground, { x, y }: Vec2, reach: number): boolean {
  for (const site of ['green', 'pavement', 'garden'] as const) {
    // a tree beside a street has moved to the kerb, perhaps out of the next cell
    const wide = site === 'pavement' ? reach + SPOT_EVERY_M[site] : reach;
    for (const s of spotsIn(ground, x - wide, y - wide, wide * 2, site))
      if (s.roll < TREE_SHARE[site] && hypot(s.x - x, s.y - y) < reach) return true;
  }
  return false;
}

const CELL_M = 24;
/** Everything that stands already, and who stands close by. */
export class Crowd {
  readonly all: PropPlacement[] = [];
  private readonly cells = new Map<string, PropPlacement[]>();

  constructor(first: readonly PropPlacement[] = []) {
    for (const prop of first) this.add(prop);
  }

  add(prop: PropPlacement): void {
    this.all.push(prop);
    const key = `${Math.floor(prop.pos.x / CELL_M)}:${Math.floor(prop.pos.y / CELL_M)}`;
    const cell = this.cells.get(key);
    if (cell) cell.push(prop);
    else this.cells.set(key, [prop]);
  }

  /** Is there one within so many metres of which this is true? */
  some({ x, y }: Vec2, metres: number, isOne: (other: PropPlacement, away: number) => boolean = () => true): boolean {
    const cell = (v: number): number => Math.floor(v / CELL_M);
    for (let j = cell(y - metres); j <= cell(y + metres); j++) {
      for (let i = cell(x - metres); i <= cell(x + metres); i++) {
        for (const other of this.cells.get(`${i}:${j}`) ?? []) {
          const away = hypot(other.pos.x - x, other.pos.y - y);
          if (away < metres && isOne(other, away)) return true;
        }
      }
    }
    return false;
  }
}
