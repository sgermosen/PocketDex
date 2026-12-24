/** Five kinds of neighbourhood. Neighbours always differ, so every walk of a few minutes meets something new. */
import type { Rng, Vec2 } from '@game/core';
import { distanceBetween } from '../geometry.ts';
import type { Block, Cut, Side } from './block.ts';
import { roundTrip } from './curve.ts';
import type { HomeStyle } from './homes.ts';
import { buildAlong, buildAround, HOMES, Plots } from './homes.ts';
import { allotments, blob, nearestJoint, park, polygon } from './parks.ts';
import type { LANDMARKS } from './places.ts';
import { landmark, square } from './places.ts';
import type { Plan } from './plan.ts';

export const THEMES = ['centre', 'crescent', 'park', 'quarter', 'gardens'] as const;
export type Theme = (typeof THEMES)[number];

export function furnish(theme: Theme, plan: Plan, block: Block, rng: Rng): void {
  ({ centre, crescent, park: parkQuarter, quarter, gardens })[theme](plan, block, rng);
}

/** Nine fields around a middle one: two streets each way that cross at its corners. */
function around(plan: Plan, block: Block, width: number, depth: number, rng: Rng): { middle: Block; ring: Block[] } {
  const u = width / block.width;
  const v = depth / block.depth;
  const [u0, v0] = [0.5 - u / 2 + rng.range(-0.04, 0.04), 0.5 - v / 2 + rng.range(-0.04, 0.04)];
  const tilt = (): number => rng.range(-0.025, 0.025);
  const street: Cut = { c: 'street' };
  const [west, rest] = block.cutNorthwards(plan, u0 + tilt(), u0 + tilt(), street);
  const wide = (u * block.width) / rest.width;
  const [centre, east] = rest.cutNorthwards(plan, wide, wide, street);
  // the three columns are cut one after the other, each from the corner where the last cut ended
  const cutColumn = (
    column: Block,
    low: number,
    high: number,
    endLow: number,
    endHigh: number,
  ): [Block, Block, Block] => {
    const [south, above] = column.cutEastwards(plan, low, endLow, street);
    const next = (from: number, to: number): number => (to - from) / (1 - from);
    const [middle, north] = above.cutEastwards(plan, next(low, high), next(endLow, endHigh), street);
    return [south, middle, north];
  };
  const [a, b, c, d] = [v0 + tilt(), v0 + v + tilt(), v0 + tilt(), v0 + v + tilt()];
  const w = cutColumn(west, a, b, v0, v0 + v);
  const m = cutColumn(centre, v0, v0 + v, v0, v0 + v);
  const e = cutColumn(east, v0, v0 + v, c, d);
  return { middle: m[1], ring: [w[0], m[0], e[0], e[1], e[2], m[2], w[2], w[1]] };
}

/** Cuts a block into pieces of at most this size. */
function divide(plan: Plan, block: Block, long: number, short: number, rng: Rng, soft = 0.035): Block[] {
  const { width, depth } = block;
  const cut: Cut = { c: 'street', bow: rng.range(-soft, soft) * Math.min(width, depth, 260) };
  const share = rng.range(0.43, 0.57);
  const other = share + rng.range(-0.05, 0.05);
  const alongWidth = width >= depth ? width > long || depth <= short : width > short && depth <= long;
  if (width <= long && depth <= long && Math.min(width, depth) <= short) return [block];
  const [a, b] = alongWidth
    ? block.cutNorthwards(plan, share, other, cut)
    : block.cutEastwards(plan, share, other, cut);
  return [...divide(plan, a, long, short, rng, soft), ...divide(plan, b, long, short, rng, soft)];
}

/** Houses all around a block. Some blocks have something in their middle: a short street that ends in a circle, or a green yard. */
function homes(
  plan: Plan,
  block: Block,
  style: HomeStyle,
  rng: Rng,
  extra?: { side: Side; kind: keyof typeof LANDMARKS },
): void {
  const wide = block.width >= block.depth;
  const [long, short] = wide ? [block.width, block.depth] : [block.depth, block.width];
  const roll = rng.next();
  if (extra || long < 118 || short < 72) {
    const plots = new Plots(plan, block);
    if (extra) landmark(plan, plots, extra.side, 0.5, extra.kind, rng);
    buildAround(plots, block.sides, style, rng);
  } else if (long > 140 && short > 100 && roll < 0.42) close(plan, block, wide, style, rng);
  else if (roll < 0.75) yard(plan, block, wide, short > 86 && rng.chance(0.55), style, rng);
  else buildAround(new Plots(plan, block), block.sides, style, rng);
}

function close(plan: Plan, block: Block, wide: boolean, style: HomeStyle, rng: Rng): void {
  const side = rng.pick(wide ? [block.south, block.north] : [block.west, block.east]);
  const share = rng.range(0.42, 0.58);
  const start = side.join(share);
  const reach = rng.range(0.5, 0.56);
  // sides are walked around the block, so shares on the north and the west side count backwards
  const along = side === block.north || side === block.west ? 1 - share : share;
  const across = side === block.south || side === block.west ? reach : 1 - reach;
  const middle = wide ? block.at(along, across) : block.at(across, along);
  const size = distanceBetween(start, middle);
  const back = Math.atan2(start.y - middle.y, start.x - middle.x);
  const circle = plan.street('street', roundTrip(polygon(middle, 8.5, 8, back), 2));
  const end = circle.curve.at(0);
  circle.joints.push(0);
  const sway = rng.range(-0.1, 0.1) * size;
  const bow = { x: (start.x + end.x) / 2 + Math.sin(back) * sway, y: (start.y + end.y) / 2 - Math.cos(back) * sway };
  const street = plan.street('street', roundCorner(start, bow, end));
  const plots = new Plots(plan, block, [street, circle]);
  const { curve, half } = street;
  for (const left of [true, false])
    buildAlong(plots, { curve, half, from: 22, to: curve.length + 3, left }, style, rng);
  buildAlong(
    plots,
    { curve: circle.curve, half, from: 0, to: circle.curve.length, left: false },
    { ...style, garden: [3, 6] },
    rng,
  );
  buildAround(plots, block.sides, style, rng);
}

const roundCorner = (a: Vec2, corner: Vec2, b: Vec2): Vec2[] =>
  [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => ({
    x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * corner.x + t * t * b.x,
    y: (1 - t) ** 2 * a.y + 2 * t * (1 - t) * corner.y + t * t * b.y,
  }));

/** A narrow way between the gardens, often with a little green half way. */
function yard(plan: Plan, block: Block, wide: boolean, green: boolean, style: HomeStyle, rng: Rng): void {
  const share = rng.range(0.42, 0.58);
  const cut: Cut = { c: 'path', bow: rng.range(-5, 5) };
  const [, , path] = wide ? block.cutNorthwards(plan, share, share, cut) : block.cutEastwards(plan, share, share, cut);
  const plots = new Plots(plan, block, [path]);
  if (green) {
    const middle = path.curve.at(path.curve.length / 2);
    const along = path.curve.direction(path.curve.length / 2);
    const across = { x: -along.y, y: along.x };
    const room = path.curve.length - 60;
    const [long, short] = [rng.range(16, 21), Math.max(9, Math.min(15, room / 2))];
    plan.parks.push(blob(middle, across, long, short, rng, 0.06));
    plots.reserve({ ...middle, along: across, front: long * 2.2, depth: short * 2.1 });
    const isQuiet = block.sides.every((side) => side.curve.nearest(middle).distance > 26);
    if (isQuiet && rng.chance(0.5)) plan.spot('garden', middle);
  }
  buildAround(plots, block.sides, style, rng);
}

/** Old town: a square with a fountain, narrow streets, church, library and town hall. */
function centre(plan: Plan, block: Block, rng: Rng): void {
  const { middle, ring } = around(plan, block, rng.range(92, 108), rng.range(84, 98), rng);
  square(plan, middle, rng);
  const [, south, , east, , north, , west] = ring as [Block, Block, Block, Block, Block, Block, Block, Block];
  const facing = [
    { block: south, side: (b: Block) => b.north, top: true },
    { block: east, side: (b: Block) => b.west, top: false },
    { block: north, side: (b: Block) => b.south, top: false },
    { block: west, side: (b: Block) => b.east, top: true },
  ];
  const kinds = rng.shuffle(['church', 'library', 'townHall', 'museum'] as const);
  facing.forEach(({ block: long, side, top }, i) => {
    // the field next to the square is cut so that one block looks at it
    const share = top ? rng.range(0.6, 0.68) : rng.range(0.32, 0.4);
    const vertical = i === 1 || i === 3;
    const cut: Cut = { c: 'street' };
    const [first, second] = vertical
      ? long.cutNorthwards(plan, share, share, cut)
      : long.cutEastwards(plan, share, share, cut);
    const [near, far] = top ? [second, first] : [first, second];
    homes(plan, near, HOMES.shop, rng, { side: side(near), kind: kinds[i]! });
    for (const b of divide(plan, far, 130, 92, rng)) homes(plan, b, HOMES.terrace, rng);
  });
  const corners = [ring[0]!, ring[2]!, ring[4]!, ring[6]!];
  const green = rng.int(0, 3);
  corners.forEach((corner, i) => {
    const pieces = divide(plan, corner, 165, 112, rng);
    pieces.forEach((b, k) => {
      if (i === green && k === pieces.length >> 1) park(plan, b, rng, { playground: true });
      else homes(plan, b, rng.chance(0.7) ? HOMES.terrace : HOMES.apartment, rng);
    });
  });
}

/** Houses in a ring around a round green. */
function crescent(plan: Plan, block: Block, rng: Rng): void {
  const { middle, ring } = around(plan, block, rng.range(270, 300), rng.range(250, 280), rng);
  const heart = middle.at(0.5, 0.5);
  const radius = Math.min(middle.width, middle.depth) * 0.25;
  const round = plan.street('street', roundTrip(polygon(heart, radius, 12, rng.range(0, 1)), 3));
  const spokes = middle.sides.map((side) => {
    const from = side.join(rng.range(0.46, 0.54));
    const to = nearestJoint(round, from);
    round.joints.push(to.walked);
    return plan.street('street', [from, round.curve.at(to.walked)]);
  });
  const plots = new Plots(plan, middle, [round, ...spokes]);
  // the ring runs counter-clockwise, so its outside is on the right
  buildAlong(
    plots,
    { curve: round.curve, half: round.half, from: 0, to: round.curve.length, left: false },
    HOMES.terrace,
    rng,
  );
  buildAround(plots, middle.sides, HOMES.detached, rng);
  // the green itself
  plan.parks.push(polygon(heart, radius - round.half - 3, 28));
  const across = rng.range(0, 0.5) * round.curve.length;
  const [a, b] = [across, (across + round.curve.length / 2) % round.curve.length];
  round.joints.push(a, b);
  const [from, to] = [round.curve.at(a), round.curve.at(b)];
  const diameter = plan.street('path', [from, heart, to]);
  diameter.joints.push(diameter.curve.nearest(heart).walked);
  plan.spot('park', heart);
  const step = { x: (to.y - from.y) / (2 * radius), y: (from.x - to.x) / (2 * radius) };
  const playground = { x: heart.x + step.x * radius * 0.42, y: heart.y + step.y * radius * 0.42 };
  plan.street('path', [heart, playground]);
  plan.spot('playground', playground);
  plan.water.push(
    blob(
      { x: heart.x - step.x * radius * 0.45, y: heart.y - step.y * radius * 0.45 },
      step,
      radius * 0.17,
      radius * 0.3,
      rng,
    ),
  );

  const garden = rng.int(0, 3) * 2;
  const lawn = (garden + rng.pick([2, 4, 6])) % 8;
  ring.forEach((field, i) => {
    divide(plan, field, 205, 135, rng, 0.08).forEach((b, k) => {
      if (k === 1 && i === garden) park(plan, b, rng, { garden: true, pond: true });
      else if (k === 0 && i === lawn) sportsGround(plan, b, rng);
      else homes(plan, b, i % 3 === 0 ? HOMES.villa : HOMES.detached, rng);
    });
  });
}

/** A big park with a pond in the middle, houses around it. */
function parkQuarter(plan: Plan, block: Block, rng: Rng): void {
  const [width, depth] = [Math.min(430, block.width * 0.52), Math.min(400, block.depth * 0.5)];
  const { middle, ring } = around(plan, block, width, depth, rng);
  park(plan, middle, rng, {});
  const cafe = rng.int(0, 3) * 2 + 1;
  ring.forEach((field, i) => {
    const pieces = divide(plan, field, 190, 125, rng);
    pieces.forEach((b, k) => {
      const museum = i === cafe && k === 0;
      const side = [b.north, b.west, b.south, b.east][(i - 1) / 2] ?? b.south;
      homes(
        plan,
        b,
        rng.chance(0.55) ? HOMES.villa : HOMES.apartment,
        rng,
        museum ? { side, kind: 'museum' } : undefined,
      );
    });
  });
}

/** Regular streets with small places in between. */
function quarter(plan: Plan, block: Block, rng: Rng): void {
  const pieces = divide(plan, block, 170, 118, rng);
  const heart = block.at(0.5, 0.5);
  const near = (b: Block): number => {
    const p = b.at(0.5, 0.5);
    return Math.hypot(p.x - heart.x, p.y - heart.y);
  };
  const order = [...pieces].sort((a, b) => near(a) - near(b));
  const [first, second] = order as [Block, Block];
  const third = order[Math.min(order.length - 1, 9)]!;
  const fourth = order[Math.min(order.length - 1, 16)]!;
  const styles = [HOMES.apartment, HOMES.terrace, HOMES.detached] as const;
  for (const b of pieces) {
    if (b === first) park(plan, b, rng, { playground: true, garden: true });
    else if (b === second) homes(plan, b, HOMES.shop, rng, { side: b.south, kind: 'library' });
    else if (b === third) sportsGround(plan, b, rng);
    else if (b === fourth) park(plan, b, rng, { pond: true });
    else homes(plan, b, styles[Math.min(2, Math.floor(near(b) / 210))]!, rng);
  }
}

/** A lawn with a round track. */
function sportsGround(plan: Plan, block: Block, rng: Rng): void {
  plan.parks.push(block.outline(4, 12));
  const wide = block.width >= block.depth;
  const middle = block.at(0.5, 0.5);
  const end = wide ? block.at(0.6, 0.5) : block.at(0.5, 0.6);
  const size = Math.hypot(end.x - middle.x, end.y - middle.y);
  const along = { x: (end.x - middle.x) / size, y: (end.y - middle.y) / size };
  const [long, short] = [Math.max(block.width, block.depth) * 0.3, Math.min(block.width, block.depth) * 0.27];
  const track = Array.from({ length: 12 }, (_, i) => {
    const angle = (i / 12) * Math.PI * 2;
    // a rounded rectangle, like a running track
    const bulge = (t: number): number => Math.sign(t) * Math.abs(t) ** 0.7;
    const [a, b] = [bulge(Math.cos(angle)) * long, bulge(Math.sin(angle)) * short];
    return { x: middle.x + a * along.x - b * along.y, y: middle.y + a * along.y + b * along.x };
  });
  const round = plan.street('path', roundTrip(track, 3));
  for (const side of rng.shuffle(block.sides).slice(0, 2)) {
    const from = side.join(0.5);
    const { walked } = nearestJoint(round, from);
    round.joints.push(walked);
    plan.street('path', [from, round.curve.at(walked)]);
  }
  plan.spot('sport', round.curve.at(round.curve.length * 0.25));
}

/** The green edge of the town: allotments, a village pond, villas with old trees. */
function gardens(plan: Plan, block: Block, rng: Rng): void {
  const pieces = divide(plan, block, 235, 165, rng, 0.09);
  const heart = block.at(0.5, 0.5);
  const order = [...pieces].sort((a, b) => {
    const [p, q] = [a.at(0.5, 0.5), b.at(0.5, 0.5)];
    return Math.hypot(p.x - heart.x, p.y - heart.y) - Math.hypot(q.x - heart.x, q.y - heart.y);
  });
  const [first, second, third] = order as [Block, Block, Block];
  const fourth = order[Math.min(order.length - 1, 7)]!;
  for (const b of pieces) {
    if (b === first) park(plan, b, rng, { pond: true, playground: true });
    else if (b === second || b === fourth) allotments(plan, b, rng);
    else if (b === third) sportsGround(plan, b, rng);
    else homes(plan, b, rng.chance(0.6) ? HOMES.villa : HOMES.detached, rng);
  }
}
