/** An invented town of four by four kilometres in the form of the map, flat or on a hillside. Its walls, steps and weirs are as many as in a real one. */

import type { Vec2 } from '@game/core';
import { Rng } from '@game/core';
import type { Tags } from '../../src/atlas/osm/types.ts';
import type { Tile } from '../../src/atlas/tile.ts';
import { Village } from './osm-village.ts';

type XY = [x: number, y: number];

export const TOWN = { left: 1500, bottom: 1500, size: 4000 } as const;
const BLOCK = 100;
const BLOCKS = TOWN.size / BLOCK;

/** What nobody waits beside, and how far away everybody stays. */
export interface Danger {
  name: string;
  line: Vec2[];
  away: number;
}

export interface InventedTown {
  village: Village;
  dangers: Danger[];
}

export function townOf(tile: Tile, land: 'flat' | 'hills', seed = 5): InventedTown {
  const rng = new Rng(seed);
  const village = new Village(tile);
  const dangers: Danger[] = [];
  const at = (u: number, v: number): XY => [
    TOWN.left + u * BLOCK + 14 * Math.sin(v / 3 + 1),
    TOWN.bottom + v * BLOCK + 12 * Math.sin(u / 4),
  ];
  const along = (from: XY, to: XY, off: number, share: number, metres: number): [XY, XY] => {
    const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
    const size = Math.hypot(dx, dy);
    const on = (m: number): XY => [from[0] + (dx * m - dy * off) / size, from[1] + (dy * m + dx * off) / size];
    return [on(share * (size - metres)), on(share * (size - metres) + metres)];
  };
  const danger = (name: string, away: number, tags: Tags, ...line: XY[]): void => {
    village.way(tags, ...line);
    dangers.push({ name, away, line: line.map(([x, y]) => ({ x, y })) });
  };

  // streets, parks with paths, houses
  const isPark = (i: number, j: number): boolean => (i * 7 + j * 3) % 11 === 0;
  for (let j = 0; j <= BLOCKS; j++) {
    for (const turned of [false, true]) {
      const line = Array.from({ length: BLOCKS + 1 }, (_, i) => (turned ? at(j, i) : at(i, j)));
      village.way({ highway: j % 10 === 5 ? 'secondary' : 'residential' }, ...line);
    }
  }
  for (let j = 0; j < BLOCKS; j++) {
    for (let i = 0; i < BLOCKS; i++) {
      const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      if (isPark(i, j)) {
        village.way({ leisure: 'park' }, a, b, c, d, a).way({ highway: 'footway' }, a, c);
        continue;
      }
      if ((i + j) % 2) village.way({ highway: 'footway' }, at(i + 0.5, j), at(i + 0.5, j + 1));
      for (const [u, v] of [
        [0.15, 0.12],
        [0.6, 0.12],
        [0.15, 0.72],
        [0.6, 0.72],
      ] as const)
        village.field({ building: 'house' }, at(i + u, j + v), 13, 10);
    }
  }
  // a canal with bridges, a quay and a lock in every town
  const canal = 12.5;
  village.way({ waterway: 'canal', width: '12' }, at(0, canal), at(BLOCKS, canal));
  for (let i = 0; i <= BLOCKS; i++) {
    const [from, to] = [at(i, canal - 0.15), at(i, canal + 0.15)];
    danger('bridge', 6, { highway: 'residential', bridge: 'yes' }, from, to);
  }
  danger('quay', 6, { man_made: 'quay' }, at(3, canal - 0.12), at(9, canal - 0.12));
  danger('lock gate', 10, { waterway: 'lock_gate' }, at(20.5, canal - 0.06), at(20.5, canal + 0.06));
  for (let k = 0; k < 12; k++) {
    const [x, y] = at(rng.int(0, BLOCKS - 1) + 0.3, rng.int(0, BLOCKS - 1) + 0.06);
    village.node({ amenity: 'parking_entrance' }, [x, y]);
    dangers.push({ name: 'parking entrance', away: 6, line: [{ x, y }] });
  }
  if (land === 'flat') return { village, dangers };

  // a cliff through the whole town, on it and below it people walk
  const cliff = Array.from({ length: 61 }, (_, k) => at((k / 60) * 26 + 4, 25.5 + 3 * Math.sin(k / 9)));
  danger('cliff', 10, { natural: 'cliff', height: '14' }, ...cliff);
  village.way({ highway: 'path' }, ...cliff.map(([x, y]): XY => [x, y + 5]));
  // a quarry beside a path
  village.field({ landuse: 'quarry' }, at(33, 33), 260, 180);
  const [qx, qy] = at(33, 33);
  dangers.push({
    name: 'quarry',
    away: 10,
    line: [
      { x: qx, y: qy },
      { x: qx + 260, y: qy },
      { x: qx + 260, y: qy + 180 },
      { x: qx, y: qy + 180 },
      { x: qx, y: qy },
    ],
  });
  // a brook with weirs, and a dam with a path on it
  const brook = Array.from({ length: BLOCKS + 1 }, (_, k): XY => at(k, 7.5));
  village.way({ waterway: 'stream' }, ...brook);
  for (let k = 2; k < BLOCKS; k += 5) danger('weir', 10, { waterway: 'weir' }, at(k + 0.03, 7.45), at(k + 0.03, 7.55));
  danger('dam', 10, { waterway: 'dam' }, at(15.2, 7), at(15.2, 8));
  village.way({ highway: 'footway' }, at(15.2, 7), at(15.2, 8));
  for (let j = 0; j <= BLOCKS; j++) {
    for (let i = 0; i < BLOCKS; i++) {
      const [from, to] = [at(i, j), at(i + 1, j)];
      // walls along every eighth street, half of them with a height
      if (rng.chance(0.12)) {
        const height = rng.pick(['', '', '1.5', '3', '5 m']);
        const [a, b] = along(from, to, rng.chance(0.5) ? 7 : -7, rng.next(), rng.range(25, 80));
        danger('wall', height === '1.5' ? 6 : 10, { barrier: 'retaining_wall', ...(height ? { height } : {}) }, a, b);
      }
      if (rng.chance(0.05)) {
        const [a, b] = along(from, to, 6, rng.next(), rng.range(10, 30));
        village.way({ barrier: 'retaining_wall', height: '0.5' }, a, b);
      }
      if (j < BLOCKS && (i + j) % 2 && !isPark(i, j) && rng.chance(0.3)) {
        const [a, b] = along(at(i + 0.5, j), at(i + 0.5, j + 1), 0, rng.next(), rng.range(8, 30));
        danger('steps', 3, { highway: 'steps' }, a, b);
      }
    }
  }
  return { village, dangers };
}
