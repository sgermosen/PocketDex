/** Green places: parks with winding paths and ponds, playgrounds, allotment gardens. */
import type { Rng, Vec2 } from '@game/core';
import { distanceBetween } from '../geometry.ts';
import type { Block, Side } from './block.ts';
import { bend, roundTrip } from './curve.ts';
import type { Plot } from './homes.ts';
import { HOMES, Plots } from './homes.ts';
import type { Plan, Street } from './plan.ts';

/** Soft outline around a middle, like a pond or a flower bed. */
export function blob(middle: Vec2, along: Vec2, long: number, short: number, rng: Rng, rough = 0.12): Vec2[] {
  const waves = [2, 3, 4].map((k) => ({ k, size: rng.range(0.3, 1) * rough, turn: rng.range(0, Math.PI * 2) }));
  const corners = Array.from({ length: 14 }, (_, i) => {
    const angle = (i / 14) * Math.PI * 2;
    const r = 1 + waves.reduce((sum, w) => sum + (w.size / (w.k - 1)) * Math.cos(w.k * angle + w.turn), 0);
    const [a, b] = [Math.cos(angle) * long * r, Math.sin(angle) * short * r];
    return { x: middle.x + a * along.x - b * along.y, y: middle.y + a * along.y + b * along.x };
  });
  return roundTrip(corners, 2).slice(0, -1);
}

/** Regular outline, for fountains, pavilions and towers. */
export const polygon = (middle: Vec2, radius: number, corners: number, turn = 0): Vec2[] =>
  Array.from({ length: corners }, (_, i) => {
    const angle = turn + (i / corners) * Math.PI * 2;
    return { x: middle.x + Math.cos(angle) * radius, y: middle.y + Math.sin(angle) * radius };
  });

export interface Joint {
  street: Street;
  walked: number;
}

/** New path between two places on other streets, softly bent. */
export function link(plan: Plan, from: Joint, to: Joint, rng: Rng, c: 'path' | 'street' = 'path'): Street {
  const [a, b] = [from, to].map((j) => {
    j.street.joints.push(j.walked);
    return j.street.curve.at(j.walked);
  }) as [Vec2, Vec2];
  const size = distanceBetween(a, b);
  const sway = rng.range(-0.35, 0.35) * size;
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const across = { x: (-dy / size) * sway, y: (dx / size) * sway };
  const points = bend(a, { x: dx + across.x, y: dy + across.y }, b, { x: dx - across.x, y: dy - across.y }, 6);
  return plan.street(c, points);
}

/** The place on a street next to a point. */
export const nearestJoint = (street: Street, p: Vec2): Joint => ({ street, walked: street.curve.nearest(p).walked });

/** A joint on a street of this neighbourhood's own frame for a share of a block side. */
function doorOn(plan: Plan, side: Side, share: number, inner: Street, rng: Rng): void {
  // the side may belong to a main street that is shared with the next neighbourhood and counted from another corner
  const from = side.join(share);
  const to = nearestJoint(inner, from);
  to.street.joints.push(to.walked);
  const b = to.street.curve.at(to.walked);
  const [dx, dy] = [b.x - from.x, b.y - from.y];
  const sway = rng.range(-0.3, 0.3);
  const across = { x: -dy * sway, y: dx * sway };
  plan.street('path', bend(from, { x: dx + across.x, y: dy + across.y }, b, { x: dx - across.x, y: dy - across.y }, 6));
}

/** Closed path inside a block. Middle and size are shares of the block. */
export function loop(plan: Plan, block: Block, middle: Vec2, size: Vec2, rng: Rng, rough = 0.1): Street {
  const start = rng.range(0, Math.PI * 2);
  const corners = Array.from({ length: 9 }, (_, i) => {
    const angle = start + (i / 9) * Math.PI * 2;
    const r = 1 + rng.range(-rough, rough);
    return block.at(middle.x + Math.cos(angle) * size.x * r, middle.y + Math.sin(angle) * size.y * r);
  });
  return plan.street('path', roundTrip(corners, 4));
}

/** What a small park should have. Big ones have everything. */
export interface ParkWishes {
  pond?: boolean;
  playground?: boolean;
  garden?: boolean;
}

/** Turns a whole block into a park. */
export function park(plan: Plan, block: Block, rng: Rng, wishes: ParkWishes): void {
  plan.parks.push(block.outline(4, 16));
  if (Math.min(block.width, block.depth) > 230) return bigPark(plan, block, rng);
  const middle = { x: rng.range(0.44, 0.56), y: rng.range(0.44, 0.56) };
  const round = loop(plan, block, middle, { x: 0.27, y: 0.27 }, rng);
  for (const side of block.sides) doorOn(plan, side, rng.range(0.38, 0.62), round, rng);
  if (wishes.pond) {
    plan.water.push(pondInside(block, middle, { x: 0.27, y: 0.27 }, rng));
    plan.spot('park', round.curve.at(round.curve.length * rng.range(0.1, 0.4)));
  } else {
    // a meadow with a path straight through it
    const [from, to] = [0.12, 0.6].map((share) => ({ street: round, walked: round.curve.length * share })) as [
      Joint,
      Joint,
    ];
    link(plan, from, to, rng);
    plan.spot('park', block.at(middle.x, middle.y));
  }
  if (wishes.playground) sideRoom(plan, block, round, { x: 0.84, y: 0.2 }, 'playground', rng);
  if (wishes.garden) sideRoom(plan, block, round, { x: 0.17, y: 0.8 }, 'garden', rng);
}

/** Water that keeps a few metres away from a loop with the same middle and size. */
function pondInside(block: Block, middle: Vec2, size: Vec2, rng: Rng): Vec2[] {
  const heart = block.at(middle.x, middle.y);
  const [east, north] = [block.at(middle.x + size.x, middle.y), block.at(middle.x, middle.y + size.y)];
  const [long, short] = [distanceBetween(heart, east) * 0.88 - 7, distanceBetween(heart, north) * 0.88 - 7];
  return blob(heart, unit(heart, east), long * 0.86, short * 0.86, rng, 0.1);
}

/**
 * The big park: a walk all around it, a lake and a little pond with their own paths, and places to play in the corners.
 * The lake lies aside, so that there is a large meadow too.
 */
function bigPark(plan: Plan, block: Block, rng: Rng): void {
  const walk = loop(plan, block, { x: 0.5, y: 0.5 }, { x: 0.385, y: 0.385 }, rng, 0.05);
  const west = rng.chance(0.5);
  const at = (x: number, y: number): Vec2 => ({ x: west ? x : 1 - x, y });
  const lake = at(0.37, rng.range(0.52, 0.6));
  const size = { x: 0.185, y: 0.2 };
  const shore = loop(plan, block, lake, size, rng, 0.08);
  plan.water.push(pondInside(block, lake, size, rng));
  const pond = at(0.68, rng.range(0.3, 0.36));
  const pondSize = { x: 0.1, y: 0.095 };
  const pondPath = loop(plan, block, pond, pondSize, rng, 0.06);
  plan.water.push(pondInside(block, pond, pondSize, rng));

  const near = (street: Street, x: number, y: number): Joint => {
    const p = at(x, y);
    return nearestJoint(street, block.at(p.x, p.y));
  };
  link(plan, near(shore, 0.1, 0.5), near(walk, 0.1, 0.5), rng);
  link(plan, near(shore, 0.36, 0.95), near(walk, 0.36, 0.95), rng);
  link(plan, near(shore, 0.62, 0.66), near(walk, 0.95, 0.68), rng);
  link(plan, near(shore, 0.5, 0.35), near(pondPath, 0.58, 0.38), rng);
  link(plan, near(pondPath, 0.76, 0.24), near(walk, 0.8, 0.15), rng);
  for (const side of block.sides) {
    const doors =
      side.length > 260 ? [rng.range(0.17, 0.27), rng.range(0.45, 0.55), rng.range(0.74, 0.83)] : [0.3, 0.7];
    for (const share of doors) doorOn(plan, side, share, walk, rng);
  }
  plan.spot('park', shore.curve.at(near(shore, 0.62, 0.66).walked));
  const corners = rng.shuffle([
    { x: 0.105, y: 0.105 },
    { x: 0.895, y: 0.105 },
    { x: 0.895, y: 0.895 },
    { x: 0.105, y: 0.895 },
  ]) as [Vec2, Vec2, Vec2, Vec2];
  sideRoom(plan, block, walk, corners[0], 'playground', rng);
  sideRoom(plan, block, walk, corners[1], 'garden', rng);
  sideRoom(plan, block, walk, corners[2], 'sport', rng);
  const stage = sideRoom(plan, block, walk, corners[3], undefined, rng);
  if (stage) plan.buildings.push({ h: 5, p: polygon(stage, 6, 8, 0.39) });
}

const unit = (a: Vec2, b: Vec2): Vec2 => {
  const size = distanceBetween(a, b) || 1;
  return { x: (b.x - a.x) / size, y: (b.y - a.y) / size };
};

/** A small round place next to the main path, with its own little way around it. Never close to the streets outside. */
function sideRoom(
  plan: Plan,
  block: Block,
  round: Street,
  corner: Vec2,
  k: 'playground' | 'garden' | 'sport' | undefined,
  rng: Rng,
): Vec2 | undefined {
  const radius = Math.max(7, Math.min(12, Math.min(block.width, block.depth) * 0.1));
  const isQuiet = (p: Vec2): boolean =>
    block.sides.every(({ curve, street }) => curve.nearest(p).distance > radius + street.half + 6);
  let middle: Vec2 | undefined;
  for (let inwards = 0; inwards <= 0.45 && !middle; inwards += 0.05) {
    const p = block.at(corner.x + (0.5 - corner.x) * inwards, corner.y + (0.5 - corner.y) * inwards);
    if (isQuiet(p)) middle = p;
  }
  if (!middle) {
    // no room for it in this park: a bench beside the main path has to do
    const p = round.curve.at(nearestJoint(round, block.at(corner.x, corner.y)).walked);
    if (k) plan.spot(k, p);
    return undefined;
  }
  const joint = nearestJoint(round, middle);
  const start = round.curve.at(joint.walked);
  const turn = Math.atan2(start.y - middle.y, start.x - middle.x);
  const ring = plan.street('path', roundTrip(polygon(middle, radius, 7, turn), 3));
  if (distanceBetween(start, middle) > radius + 2) link(plan, joint, { street: ring, walked: 0 }, rng);
  else crossOver(plan, joint, ring);
  if (k) plan.spot(k, middle);
  return middle;
}

/** The place lies on the main path already: one short step connects both. */
function crossOver(plan: Plan, joint: Joint, ring: Street): void {
  joint.street.joints.push(joint.walked);
  ring.joints.push(0);
  plan.street('path', [joint.street.curve.at(joint.walked), ring.curve.at(0)]);
}

/** Little gardens on both sides of a grid of paths, each with its shed. */
export function allotments(plan: Plan, block: Block, rng: Rng): void {
  plan.parks.push(block.outline(3, 7));
  const inner: Street[] = [];
  const rows = Math.max(2, Math.round(block.depth / 48));
  let rest = block;
  for (let i = 1; i < rows; i++) {
    const share = 1 / (rows - i + 1);
    const [south, north, path] = rest.cutEastwards(plan, share, share, { c: 'path' });
    void south;
    rest = north;
    inner.push(path);
  }
  const plots = new Plots(plan, block, inner);
  for (const path of inner) {
    const { curve } = path;
    for (const left of [true, false]) {
      const line = { curve, half: path.half, from: 12, to: curve.length - 12, left };
      sheds(plots, line, rng);
    }
  }
  const middle = inner[Math.floor(inner.length / 2)]!;
  plan.spot('garden', middle.curve.at(middle.curve.length / 2));
}

function sheds(
  plots: Plots,
  { curve, half, from, to, left }: { curve: Street['curve']; half: number; from: number; to: number; left: boolean },
  rng: Rng,
): void {
  for (let walked = from + rng.range(0, 8); walked < to; walked += rng.range(17, 24)) {
    const p = curve.at(walked);
    const along = curve.direction(walked);
    const off = (half + rng.range(7, 11)) * (left ? 1 : -1);
    const plot: Plot = { x: p.x - along.y * off, y: p.y + along.x * off, along, front: 5, depth: 4 };
    if (plots.isFree(plot, 5)) plots.build(plot, rng.range(HOMES.shed.height[0], HOMES.shed.height[1]), 'box', rng);
  }
}
