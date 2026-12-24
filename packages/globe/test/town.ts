/** A hand-made town for tests and pictures: river, old centre, parks, footpaths and a few hundred to many thousand houses. */
import type { AtlasPack, LatLng, RoadClass, SpotKind } from '@game/core';
import { atlasPacks, project, Rng, unproject } from '@game/core';
import type { Box } from '../src/geometry/lines.ts';
import { cutLineToBox } from '../src/geometry/lines.ts';
import { centreOf, contains } from '../src/geometry/rings.ts';

export interface Town {
  roads: Array<{ c: RoadClass; p: number[] }>;
  parks: number[][];
  water: number[][];
  buildings: Array<{ h: number; p: number[] }>;
  spots: Array<{ x: number; y: number; k: SpotKind }>;
}

const BLOCK = 104;

const warpX = (u: number, v: number): number => u + 22 * Math.sin(v / 190 + 0.6) + 9 * Math.sin(v / 67 + u / 300);
const warpY = (u: number, v: number): number => v + 18 * Math.sin(u / 210 + 2.1) + 8 * Math.sin(u / 74 - v / 260);
const riverY = (x: number): number => -165 + 46 * Math.sin(x / 240) + 18 * Math.sin(x / 97 + 1);
const RIVER_HALF = 15;

export function makeTown(radiusM: number, options: { seed?: number; dense?: boolean } = {}): Town {
  const rng = new Rng(options.seed ?? 7);
  const n = Math.ceil((radiusM + 60) / BLOCK);
  const reach = n * BLOCK;
  const town: Town = { roads: [], parks: [], water: [], buildings: [], spots: [] };
  const wet = (x: number, y: number, extra = 0): boolean => Math.abs(y - riverY(x)) < RIVER_HALF + extra;

  // river
  const north: number[] = [];
  const south: number[] = [];
  for (let x = -reach - 80; x <= reach + 80; x += 24) {
    north.push(x, riverY(x) + RIVER_HALF);
    south.unshift(x, riverY(x) - RIVER_HALF);
  }
  town.water.push([...south.flatMap((_, i) => (i % 2 ? [] : [south[i]!, south[i + 1]!])), ...north]);

  // what every block is
  const kind = new Map<string, 'houses' | 'park' | 'square' | 'field' | 'river'>();
  for (let j = -n; j < n; j++) {
    for (let i = -n; i < n; i++) {
      const cx = warpX((i + 0.5) * BLOCK, (j + 0.5) * BLOCK);
      const cy = warpY((i + 0.5) * BLOCK, (j + 0.5) * BLOCK);
      const d = Math.hypot(cx, cy);
      const roll = rng.next();
      const what = wet(cx, cy, 34)
        ? 'river'
        : i === 0 && j === 1
          ? 'square'
          : (i === -2 || i === -1) && j === 0
            ? 'park'
            : roll < 0.09
              ? 'park'
              : !options.dense && d > radiusM * 0.72 && roll < 0.5
                ? 'field'
                : 'houses';
      kind.set(`${i},${j}`, what);
    }
  }
  const same = (i: number, j: number, k: number, l: number, what: string): boolean =>
    kind.get(`${i},${j}`) === what && kind.get(`${k},${l}`) === what;

  // streets follow the lattice; every third one is major; inside double parks they become paths
  const line = (fixed: number, alongX: boolean): void => {
    const major = fixed === 2 || fixed === -5 || (Math.abs(fixed) > 8 && fixed % 9 === 0);
    let run: number[] = [];
    let runClass: RoadClass = 'street';
    const flush = (): void => {
      if (run.length >= 4) town.roads.push({ c: runClass, p: run });
      run = [];
    };
    for (let k = -n; k < n; k++) {
      const point = (s: number): [number, number] => {
        const along = (k + s) * BLOCK;
        const across = fixed * BLOCK;
        return alongX ? [warpX(along, across), warpY(along, across)] : [warpX(across, along), warpY(across, along)];
      };
      const [mx, my] = point(0.5);
      const [a, b] = alongX ? [`${k},${fixed}`, `${k},${fixed - 1}`] : [`${fixed},${k}`, `${fixed - 1},${k}`];
      const inPark = kind.get(a) === 'park' && kind.get(b) === 'park';
      const swim = [0, 0.25, 0.5, 0.75, 1].some((s) => wet(...point(s), 4));
      const bridge = major || (!alongX && fixed % 3 === 0);
      const gone = (swim && (!bridge || alongX)) || (!major && !inPark && rng.next() < 0.1 && Math.hypot(mx, my) > 260);
      const c: RoadClass = major ? 'major' : inPark ? 'path' : 'street';
      if (gone) {
        flush();
        continue;
      }
      if (c !== runClass) {
        flush();
        runClass = c;
      }
      if (!run.length) run.push(...point(0));
      for (const s of [0.25, 0.5, 0.75, 1]) run.push(...point(s));
    }
    flush();
  };
  for (let k = -n; k <= n; k++) {
    line(k, true);
    line(k, false);
  }

  // blocks
  for (const [key, what] of kind) {
    const [i, j] = key.split(',').map(Number) as [number, number];
    const at = (s: number, t: number): [number, number] => [
      warpX((i + s) * BLOCK, (j + t) * BLOCK),
      warpY((i + s) * BLOCK, (j + t) * BLOCK),
    ];
    const [cx, cy] = at(0.5, 0.5);
    if (Math.hypot(cx, cy) > reach) continue;
    if (what === 'park') {
      const e = 0.075;
      const w = same(i, j, i - 1, j, 'park') ? 0 : e;
      const r = same(i, j, i + 1, j, 'park') ? 1 : 1 - e;
      town.parks.push([
        ...at(w, e),
        ...at(0.5, e),
        ...at(r, e),
        ...at(r, 0.5),
        ...at(r, 1 - e),
        ...at(0.5, 1 - e),
        ...at(w, 1 - e),
        ...at(w, 0.5),
      ]);
      town.roads.push({
        c: 'path',
        p: [...at(0, 0), ...at(0.24, 0.3), ...at(0.4, 0.62), ...at(0.68, 0.74), ...at(1, 1)],
      });
      town.roads.push({ c: 'path', p: [...at(0, 1), ...at(0.2, 0.8), ...at(0.4, 0.62)] });
      town.spots.push({ x: at(0.7, 0.3)[0], y: at(0.7, 0.3)[1], k: rng.next() < 0.5 ? 'playground' : 'garden' });
      if (i === -2) {
        const pond: number[] = [];
        for (let k = 0; k < 12; k++) {
          const t = (k / 12) * Math.PI * 2;
          pond.push(...at(0.7 + 0.13 * Math.cos(t) * (1 + 0.2 * Math.sin(2 * t)), 0.34 + 0.12 * Math.sin(t)));
        }
        town.water.push(pond);
      }
    } else if (what === 'square') {
      town.spots.push(
        { x: at(0.32, 0.4)[0], y: at(0.32, 0.4)[1], k: 'plaza' },
        { x: at(0.75, 0.25)[0], y: at(0.75, 0.25)[1], k: 'library' },
      );
      town.buildings.push({
        h: 19,
        p: [
          ...at(0.58, 0.42),
          ...at(0.86, 0.42),
          ...at(0.86, 0.58),
          ...at(0.76, 0.58),
          ...at(0.76, 0.84),
          ...at(0.66, 0.84),
          ...at(0.66, 0.58),
          ...at(0.58, 0.58),
        ],
      });
      for (const [a, b, c, d] of [
        [0, 0.5, 0.5, 0.36],
        [0.5, 0, 0.42, 0.5],
        [0.42, 0.5, 0.5, 1],
      ] as const)
        town.roads.push({ c: 'path', p: [...at(a, b), ...at(c, d)] });
    } else if (what === 'field') {
      if (rng.next() < 0.6)
        town.roads.push({
          c: 'path',
          p: [...at(0, rng.next()), ...at(0.35, 0.45), ...at(0.7, 0.5), ...at(1, rng.next())],
        });
      if (rng.next() < 0.4) town.buildings.push(house(rng, at, 0.5, 0.75, 16, 11, 7));
    } else if (what === 'houses') {
      const alley = rng.next() < 0.3;
      if (alley) town.roads.push({ c: 'path', p: [...at(0.5, 0), ...at(0.48, 0.5), ...at(0.5, 1)] });
      const inner = options.dense || Math.hypot(cx, cy) < 300;
      const step = inner ? 0.155 : 0.235;
      for (let s = 0.13; s <= 0.88; s += step) {
        for (const side of [0, 1, 2, 3]) {
          if (alley && side < 2 && Math.abs(s - 0.5) < 0.12) continue;
          if (side >= 2 && (s < 0.26 || s > 0.74)) continue;
          if (rng.next() < (inner ? 0.05 : 0.16)) continue;
          const depth = 0.135 + rng.next() * 0.015;
          const [u, v] =
            side === 0 ? [s, depth] : side === 1 ? [s, 1 - depth] : side === 2 ? [depth, s] : [1 - depth, s];
          const wide = BLOCK * step * (inner ? 0.82 : 0.62);
          const b = house(
            rng,
            at,
            u,
            v,
            side < 2 ? wide : 11,
            side < 2 ? 11 : wide,
            inner ? rng.range(6, 15) : rng.range(4, 8),
          );
          const c = centreOf(b.p);
          if (!wet(c.x, c.y, 12)) town.buildings.push(b);
        }
      }
    }
  }
  return town;
}

/** Rectangle or L shape that follows the direction of its block. */
function house(
  rng: Rng,
  at: (s: number, t: number) => [number, number],
  u: number,
  v: number,
  w: number,
  d: number,
  h: number,
): Town['buildings'][number] {
  const [x, y] = at(u, v);
  const [x2, y2] = at(u + 0.05, v);
  const a = Math.atan2(y2 - y, x2 - x) + rng.range(-0.03, 0.03);
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const hw = (w / 2) * rng.range(0.85, 1);
  const hd = (d / 2) * rng.range(0.85, 1.05);
  const shape =
    rng.next() < 0.2
      ? [-hw, -hd, hw, -hd, hw, hd * 0.2, hw * 0.2, hd * 0.2, hw * 0.2, hd, -hw, hd]
      : [-hw, -hd, hw, -hd, hw, hd, -hw, hd];
  const p: number[] = [];
  for (let i = 0; i < shape.length; i += 2)
    p.push(x + shape[i]! * c - shape[i + 1]! * s, y + shape[i]! * s + shape[i + 1]! * c);
  return { h, p };
}

/** Convex cut of an outline at a box, as a map server does it. */
function cutRing(ring: number[], box: Box): number[] {
  let p = ring;
  for (const [axis, limit, sign] of [
    [0, box.x0, 1],
    [0, box.x1, -1],
    [1, box.y0, 1],
    [1, box.y1, -1],
  ] as const) {
    const out: number[] = [];
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const a = (p[j + axis]! - limit) * sign;
      const b = (p[i + axis]! - limit) * sign;
      if (a >= 0 !== b >= 0) {
        const t = a / (a - b);
        out.push(p[j]! + (p[i]! - p[j]!) * t, p[j + 1]! + (p[i + 1]! - p[j + 1]!) * t);
      }
      if (b >= 0) out.push(p[i]!, p[i + 1]!);
    }
    p = out;
  }
  return p;
}

const LATITUDE = (row: number, n: number): number =>
  (Math.atan(Math.sinh(Math.PI * (1 - (2 * row) / n))) * 180) / Math.PI;

/** Region packs as the server delivers them: cut at the tile borders and rounded to whole metres. */
export function packsOf(town: Town, center: LatLng, radiusM: number, how: { whole?: boolean } = {}): AtlasPack[] {
  return atlasPacks(center, radiusM).map((id) => {
    const [z, tx, ty] = id.split('/').map(Number) as [number, number, number];
    const n = 2 ** z;
    const origin = { lat: LATITUDE(ty + 1, n), lng: (tx / n) * 360 - 180 };
    const size = project(origin, { lat: LATITUDE(ty, n), lng: ((tx + 1) / n) * 360 - 180 });
    const box: Box = { x0: 0, y0: 0, x1: size.x, y1: size.y };
    const move = (p: number[]): number[] => {
      const out: number[] = [];
      for (let i = 0; i < p.length; i += 2) {
        const v = project(origin, unproject(center, { x: p[i]!, y: p[i + 1]! }));
        out.push(v.x, v.y);
      }
      return out;
    };
    const round = (p: number[]): number[] => p.map(Math.round);
    const lines = (p: number[]): number[][] =>
      how.whole ? [move(p)].filter((m) => cutLineToBox(m, box).length) : cutLineToBox(move(p), box);
    const rings = (p: number[]): number[][] =>
      how.whole
        ? [move(p)].filter((m) => cutRing(m, box).length >= 6)
        : [cutRing(move(p), box)].filter((r) => r.length >= 6);
    return {
      id,
      origin,
      roads: town.roads.flatMap((r) => lines(r.p).map((p) => ({ c: r.c, p: round(p) }))),
      parks: town.parks.flatMap(rings).map(round),
      water: town.water.flatMap(rings).map(round),
      buildings: town.buildings.flatMap((b) => {
        const p = move(b.p);
        const c = centreOf(p);
        return contains([0, 0, size.x, 0, size.x, size.y, 0, size.y], c.x, c.y)
          ? [{ h: Math.round(b.h), p: round(p) }]
          : [];
      }),
      spots: town.spots.flatMap((s) => {
        const [x, y] = move([s.x, s.y]) as [number, number];
        return x >= 0 && y >= 0 && x < size.x && y < size.y ? [{ x: Math.round(x), y: Math.round(y), k: s.k }] : [];
      }),
      attribution: '© OpenStreetMap contributors',
      fetchedAt: 0,
    };
  });
}
