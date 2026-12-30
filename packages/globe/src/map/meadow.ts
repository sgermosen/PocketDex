/** An invented meadow for families without a map: winding paths, ponds and little woods. */

import { hash32, Rng } from '@game/core';
import { distanceToSegment, exact, hypot } from '../geometry/lines.ts';
import type { PlacedGlobe } from '../types.ts';
import type { Joined } from './join.ts';

/** Distance of two crossings in a globe of normal size. Small globes get a smaller net. */
const MESH_M = 225;
const EDGE_M = 28;

interface Crossing {
  x: number;
  y: number;
}

/** A soft round shape that never crosses itself. */
function blob(rng: Rng, x: number, y: number, radius: number): number[] {
  const [a, b, c] = [rng.range(0, 6.28), rng.range(0, 6.28), rng.range(0.85, 1.2)];
  const out: number[] = [];
  const n = Math.max(14, Math.round(radius / 2.2));
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const r = radius * (1 + 0.14 * Math.sin(2 * t + a) + 0.09 * Math.sin(3 * t + b));
    out.push(exact(x + Math.cos(t) * r * c), exact(y + (Math.sin(t) * r) / c));
  }
  return out;
}

/** A path with one or two gentle bends. */
function winding(rng: Rng, a: Crossing, b: Crossing): number[] {
  const l = hypot(b.x - a.x, b.y - a.y);
  const [nx, ny] = [-(b.y - a.y) / l, (b.x - a.x) / l];
  const [one, two] = [rng.range(-0.1, 0.1) * l, rng.range(-0.07, 0.07) * l];
  const out: number[] = [];
  const n = Math.ceil(l / 12);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const off = one * Math.sin(Math.PI * t) + two * Math.sin(2 * Math.PI * t);
    out.push(exact(a.x + (b.x - a.x) * t + nx * off), exact(a.y + (b.y - a.y) * t + ny * off));
  }
  return out;
}

export function inventMeadow(globe: PlacedGlobe): Joined {
  const { radiusM, salt } = globe;
  const rng = new Rng(hash32(salt, 'meadow'));
  const mesh = Math.min(MESH_M, radiusM * 0.42);
  const crossings: Crossing[] = [];
  const at = new Map<string, number>();
  const rows = Math.ceil(radiusM / (mesh * 0.866)) + 1;
  for (let j = -rows; j <= rows; j++) {
    for (let i = -rows; i <= rows; i++) {
      const home = i === 0 && j === 0;
      const jitter = home ? 0 : mesh * 0.24;
      const x = (i + (j & 1) / 2) * mesh + rng.range(-jitter, jitter);
      const y = j * mesh * 0.866 + rng.range(-jitter, jitter);
      if (hypot(x, y) > radiusM - EDGE_M) continue;
      at.set(`${i},${j}`, crossings.length);
      crossings.push({ x, y });
    }
  }

  // every pair of neighbours, then a tree that connects all of them plus some loops
  const links: Array<[number, number]> = [];
  const triangles: Array<[number, number, number]> = [];
  for (const [key, a] of at) {
    const [i, j] = key.split(',').map(Number) as [number, number];
    const odd = j & 1;
    const [east, up, upLeft] = [
      at.get(`${i + 1},${j}`),
      at.get(`${i + odd},${j + 1}`),
      at.get(`${i - 1 + odd},${j + 1}`),
    ];
    for (const b of [east, up, upLeft]) if (b !== undefined) links.push([a, b]);
    if (east !== undefined && up !== undefined) triangles.push([a, east, up]);
    if (up !== undefined && upLeft !== undefined) triangles.push([a, up, upLeft]);
  }
  const root = crossings.map((_, i) => i);
  const find = (i: number): number => {
    let r = i;
    while (root[r] !== r) r = root[r]!;
    root[i] = r;
    return r;
  };
  const roads: Joined['roads'] = [];
  for (const [a, b] of rng.shuffle(links)) {
    const [ra, rb] = [find(a), find(b)];
    if (ra === rb && !rng.chance(0.42)) continue;
    root[ra] = rb;
    roads.push({ c: 'path', p: winding(rng, crossings[a]!, crossings[b]!) });
  }

  // ponds and woods lie in the middle between three crossings
  const water: number[][] = [];
  const parks: number[][] = [];
  const size = mesh / MESH_M;
  const free = triangles
    .map((t) => ({
      x: (crossings[t[0]]!.x + crossings[t[1]]!.x + crossings[t[2]]!.x) / 3,
      y: (crossings[t[0]]!.y + crossings[t[1]]!.y + crossings[t[2]]!.y) / 3,
    }))
    .filter((c) => hypot(c.x, c.y) < radiusM - 90 * size);
  const pathDistance = (x: number, y: number): number => {
    let best = 1000;
    for (const { p } of roads)
      for (let i = 2; i < p.length; i += 2)
        best = Math.min(best, distanceToSegment(x, y, p[i - 2]!, p[i - 1]!, p[i]!, p[i + 1]!));
    return best;
  };
  // the first pond is close to home, so that everybody sees it
  const nearHome = (c: Crossing): number => Number(hypot(c.x, c.y) < 220 * size);
  const ordered = rng.shuffle(free).sort((a, b) => nearHome(b) - nearHome(a));
  const ponds = Math.max(1, Math.round((Math.PI * radiusM * radiusM) / 420_000));
  ordered.forEach((c, i) => {
    const room = i < ponds * 2 ? pathDistance(c.x, c.y) : 0;
    if (water.length < ponds && room > 32 * size) water.push(blob(rng, c.x, c.y, (Math.min(42, room) - 7) / 1.32));
    else if (rng.chance(0.5))
      parks.push(
        blob(
          rng,
          c.x + rng.range(-18, 18) * size,
          c.y + rng.range(-18, 18) * size,
          Math.max(12, rng.range(26, 52) * size),
        ),
      );
  });
  return { roads, parks, water, buildings: [], spots: [], quiet: [], attribution: '' };
}
