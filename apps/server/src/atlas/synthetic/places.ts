/** Places where people meet: the square with its fountain, and houses that everybody may visit. */
import type { Rng, SpotKind, Vec2 } from '@game/core';
import type { Block, Side } from './block.ts';
import { roundTrip } from './curve.ts';
import type { Plots, Shape } from './homes.ts';
import { polygon } from './parks.ts';
import type { Plan } from './plan.ts';

/** An open square between four streets, with a fountain and a round path. */
export function square(plan: Plan, block: Block, rng: Rng): void {
  const middle = block.at(0.5, 0.5);
  const radius = Math.min(block.width, block.depth) * 0.2;
  const start = rng.range(0, 1);
  const ring = plan.street('path', roundTrip(polygon(middle, radius, 8, start), 3));
  for (const side of block.sides) {
    const from = side.join(rng.range(0.44, 0.56));
    const { walked } = ring.curve.nearest(from);
    ring.joints.push(walked);
    plan.street('path', [from, ring.curve.at(walked)]);
  }
  plan.water.push(polygon(middle, 5, 8, 0.39));
  plan.spot('fountain', ring.curve.at(ring.curve.length * 0.25));
  plan.spot('plaza', ring.curve.at(ring.curve.length * 0.75));
}

interface Landmark {
  k?: SpotKind;
  front: number;
  depth: number;
  height: number;
  shape: Shape;
  tower?: number;
}

export const LANDMARKS = {
  church: { front: 32, depth: 18, height: 13, shape: 'cross', tower: 26 },
  townHall: { front: 34, depth: 16, height: 14, shape: 'court', tower: 22 },
  library: { k: 'library', front: 30, depth: 17, height: 10, shape: 'court' },
  museum: { k: 'museum', front: 38, depth: 20, height: 12, shape: 'tee' },
} as const satisfies Record<string, Landmark>;

/** Puts a big house into the middle of a block side, with a small forecourt that a short path leads to. */
export function landmark(
  plan: Plan,
  plots: Plots,
  side: Side,
  share: number,
  kind: keyof typeof LANDMARKS,
  rng: Rng,
): boolean {
  const what: Landmark = LANDMARKS[kind];
  const forecourt = 13;
  const walked = side.walked(share);
  const p = side.curve.at(walked);
  const turn = side.from < side.to ? 1 : -1;
  const d = side.curve.direction(walked);
  const along = { x: d.x * turn, y: d.y * turn };
  const inwards = (off: number): Vec2 => ({ x: p.x - along.y * off, y: p.y + along.x * off });
  const middle = inwards(side.street.half + forecourt + what.depth / 2);
  const plot = { ...middle, along, front: what.front, depth: what.depth };
  if (!plots.isFree(plot, 4)) return false;
  plots.build(plot, what.height, what.shape, rng);
  if (what.tower) {
    const off = side.street.half + forecourt + what.depth / 2;
    const at = inwards(off);
    const shift = what.front / 2 + 5;
    const tower = { x: at.x + along.x * shift, y: at.y + along.y * shift, along, front: 8, depth: 8 };
    if (plots.isFree(tower, -1)) plots.build(tower, what.tower, 'box', rng);
  }
  if (what.k) {
    const door = inwards(side.street.half + forecourt - 5);
    plan.street('path', [side.join(share), door]);
    plan.spot(what.k, door);
    // nobody builds a house on the forecourt
    plots.reserve({ ...inwards(side.street.half + forecourt / 2), along, front: 16, depth: forecourt });
  }
  return true;
}
