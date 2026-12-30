/** What the signs at the corners of the invented town say. The words are as invented as the town: no street of a real one. */
import type { Vec2 } from '@game/core';
import { hash32 } from '@game/core';
import type { Line } from '../geometry.ts';
import { distanceBetween, lineLength } from '../geometry.ts';
import type { Street } from './plan.ts';

const WORDS =
  'Acorn Biscuit Blackbird Bluebell Bramble Button Candle Chestnut Cinnamon Clover Cricket Daisy Dandelion Feather Firefly Ginger Hazelnut Hedgehog Honey Juniper Kettle Kite Lantern Lavender Marble Marmalade Mitten Moth Mulberry Nutmeg Otter Pancake Pebble Pepper Pinecone Plum Puddle Quince Raindrop Robin Rosehip Sparrow Squirrel Swallow Teapot Thimble Thistle Umbrella Walnut Whistle Willow Yarrow'.split(
    ' ',
  );
const KINDS = { major: ['Avenue', 'Road'], street: ['Street', 'Lane', 'Row', 'Way', 'Walk'] } as const;

function sign(c: 'major' | 'street', number: number): string {
  const kinds = KINDS[c];
  return `${WORDS[number % WORDS.length]!} ${kinds[Math.floor(number / WORDS.length) % kinds.length]!}`;
}

/** One of the long streets of the net. Every square that has a part of it says the same. */
export const signOfLine = (c: Street['c'], ...where: Array<string | number>): string | null =>
  c === 'path' ? null : sign(c, hash32('sign', ...where));

/** A few houses around a corner have no sign of their own. */
const SHORTEST_M = 150;
/** Two pieces that meet like this are one street. */
const GAP_M = 2;
const TURN = Math.cos((30 * Math.PI) / 180);

/** The streets of one neighbourhood: pieces that go on behind a crossing have the same name, and no name is there twice. */
export function signsOf(streets: readonly Street[], seed: number): Array<{ name: string; line: Vec2[] }> {
  const open = streets.filter(({ c }) => c === 'street').map(({ curve }) => curve.points);
  const signs: Array<{ name: string; line: Vec2[] }> = [];
  for (let first = open.pop(); first; first = open.pop()) {
    let line = [...first];
    for (let turned = 0; turned < 2; turned++) {
      for (let next = goesOn(line, open); next; next = goesOn(line, open)) line.push(...next.slice(1));
      line = line.reverse();
    }
    if (lineLength(line) < SHORTEST_M) continue;
    // a step that has nothing in common with the number of signs meets every one of them before the first comes again
    signs.push({ name: sign('street', (seed + 53 * signs.length) % (WORDS.length * KINDS.street.length)), line });
  }
  return signs;
}

/** Takes the piece out of `open` that leads straight on from the end of the line, turned the right way round. */
function goesOn(line: Line, open: Line[]): Line | undefined {
  const [before, end] = [line[line.length - 2]!, line[line.length - 1]!];
  let best = TURN;
  let found: { at: number; piece: Line } | undefined;
  open.forEach((piece, at) => {
    for (const way of [piece, [...piece].reverse()]) {
      if (distanceBetween(end, way[0]!) > GAP_M) continue;
      const cosine = cosineOf(before, end, way[0]!, way[1]!);
      if (cosine > best) [best, found] = [cosine, { at, piece: way }];
    }
  });
  if (found) open.splice(found.at, 1);
  return found?.piece;
}

function cosineOf(a: Vec2, b: Vec2, c: Vec2, d: Vec2): number {
  const [x, y, u, v] = [b.x - a.x, b.y - a.y, d.x - c.x, d.y - c.y];
  return (x * u + y * v) / (Math.hypot(x, y) * Math.hypot(u, v) || 1);
}
