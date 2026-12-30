import { rawContent } from '@game/content';
import type { PropSpec, Vec2 } from '@game/core';
import { distance } from '@game/core';
import { describe, expect, it } from 'vitest';
import type { PropPlacement } from '../src/index.ts';
import { buildGlobeMap, buildMapModels, emptyGlobeMap, heightAt, placesNear, propPlacements } from '../src/index.ts';
import { groundOf, ROAD_HALF_M } from '../src/map/ground.ts';
import { colour, difference, lightness } from '../src/models/colour.ts';
import { highest, treesIn } from '../src/models/garden.ts';
import { paletteOf } from '../src/models/palette.ts';
import type { ChunkCell } from '../src/models/plan.ts';
import { cellsOf } from '../src/models/plan.ts';
import { crossOver, triangulate } from '../src/models/triangulate.ts';
import { patient } from './clock.ts';
import { makeTown, packsOf } from './town.ts';

patient();

const GLOBE = { center: { lat: 40.4168, lng: -3.7038 }, radiusM: 800, salt: 'AAECAwQFBgcICQoLDA0ODw' };
const town = buildGlobeMap(GLOBE, packsOf(makeTown(800), GLOBE.center, 800));
const ground = groundOf(town);

describe('colours', () => {
  it.each(rawContent.realms.map((r) => [r.id, r.theme] as const))(
    '%s: ways, water, parks and houses are easy to see',
    (_, theme) => {
      const p = paletteOf(theme);
      const land = p.floor;
      const apart = (c: typeof p.ground, others: Array<typeof p.ground>): number =>
        Math.min(...others.map((o) => difference(c, o)));
      expect(apart(p.kerb, land)).toBeGreaterThan(0.13);
      expect(apart(p.street, land)).toBeGreaterThan(0.055);
      expect(apart(p.farStreet, [p.farGround])).toBeGreaterThan(0.1);
      expect(apart(p.trail, [...land, p.green])).toBeGreaterThan(0.055);
      expect(apart(p.stone, [p.trail])).toBeGreaterThan(0.055);
      expect(apart(p.green, land)).toBeGreaterThan(0.08);
      expect(apart(p.deep, [...land, p.green])).toBeGreaterThan(0.08);
      for (const roof of p.roofs) expect(apart(roof, land)).toBeGreaterThan(0.09);
      for (const wall of p.walls) expect(apart(wall, land)).toBeGreaterThan(0.07);
      // never grey boxes: walls are light and painted, roofs are colourful
      for (const wall of p.walls) expect(lightness(wall)).toBeGreaterThan(0.78);
      expect(p.roofs.some((roof) => difference(roof, colour('#808080')) > 0.12)).toBe(true);
    },
  );
});

describe('triangles', () => {
  const area = (t: number[], p: number[]): number => {
    let sum = 0;
    for (let k = 0; k < t.length; k += 3) {
      const [a, b, c] = [t[k]! * 2, t[k + 1]! * 2, t[k + 2]! * 2];
      const one = ((p[b]! - p[a]!) * (p[c + 1]! - p[a + 1]!) - (p[b + 1]! - p[a + 1]!) * (p[c]! - p[a]!)) / 2;
      expect(one).toBeGreaterThan(0);
      sum += one;
    }
    return sum;
  };

  it('fill an outline with a hole, all looking up', () => {
    const p = [0, 0, 10, 0, 10, 10, 0, 10, 3, 3, 3, 6, 6, 6, 6, 3];
    expect(area(triangulate(p, [4]), p)).toBeCloseTo(91, 6);
  });

  it('of a slope reach from the lower to the upper line', () => {
    const [outer, inner] = [40, 14];
    const p: number[] = [];
    const side: number[] = [];
    for (let i = 0; i < outer; i++) {
      p.push(20 * Math.cos((i / outer) * 2 * Math.PI), 14 * Math.sin((i / outer) * 2 * Math.PI));
      side.push(0);
    }
    for (let i = 0; i < inner; i++) {
      p.push(13 * Math.cos((-i / inner) * 2 * Math.PI), 7 * Math.sin((-i / inner) * 2 * Math.PI));
      side.push(1);
    }
    const t = triangulate(p, [outer]);
    const before = area(t, p);
    const flat = (): number => {
      let count = 0;
      for (let k = 0; k < t.length; k += 3)
        if (side[t[k]!] === side[t[k + 1]!] && side[t[k]!] === side[t[k + 2]!]) count++;
      return count;
    };
    expect(flat()).toBeGreaterThan(0);
    crossOver(t, p, side);
    expect(flat()).toBe(0);
    expect(t).toHaveLength((outer + inner) * 3);
    expect(area(t, p)).toBeCloseTo(before, 6);
  });
});

function treesOf(land: typeof ground, cell: ChunkCell): Vec2[] {
  const steps = treesIn(land, { ...cell, detail: 0, limit: 0 });
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

describe('trees', () => {
  it('beside a way are so low that nobody who waits there is hidden', () => {
    const land = groundOf(emptyGlobeMap());
    for (const map of [land, ground]) {
      for (const tree of cellsOf(map.map).flatMap((cell) => treesOf(map, cell))) {
        const way = map.nearestRoad(tree.x, tree.y, 30);
        const free = way ? way.distance - ROAD_HALF_M[way.c] : 30;
        if (free < 2) expect(highest(map, tree)).toBeLessThan(3.3);
        if (free > 13.9) expect(highest(map, tree)).toBeGreaterThan(7);
      }
    }
  });
});

describe('decoration', () => {
  const specs: PropSpec[] = [
    { id: 'lantern', on: 'pavement', weight: 3, size: [2, 3] },
    { id: 'bench', on: 'pavement', weight: 1, size: [1, 1.4] },
    { id: 'signpost', on: 'pavement', weight: 1, size: [1.6, 2] },
    { id: 'postbox', on: 'pavement', weight: 1, size: [1, 1.2] },
    { id: 'mushroom', on: 'green', weight: 2, size: [1.5, 4] },
    { id: 'boat', on: 'water', weight: 1, size: [2, 3] },
    { id: 'nest', on: 'roof', weight: 1, size: [2, 2] },
    { id: 'gate', on: 'edge', weight: 1, size: [4, 6] },
    { id: 'never', on: 'green', weight: 0, size: [1, 1] },
  ];
  const all = propPlacements(town, specs, 10_000);
  const of = (id: string): typeof all => all.filter((p) => p.id === id);

  it('stands on the right ground, at the height of the ground', () => {
    expect(of('never')).toEqual([]);
    for (const p of [...of('lantern'), ...of('bench')]) {
      const kinds = (['major', 'street'] as const).flatMap(
        (c) => ground.nearestRoad(p.pos.x, p.pos.y, 12, (k) => k === c) ?? [],
      );
      const toKerb = Math.min(...kinds.map((r) => r.distance - ROAD_HALF_M[r.c]));
      expect(toKerb).toBeGreaterThan(0.6);
      expect(toKerb).toBeLessThan(2.5);
      expect(ground.inHouse(p.pos.x, p.pos.y, 1)).toBe(false);
      // three metres in front of it is a street
      const a = (p.yaw * Math.PI) / 180;
      expect(ground.onRoad(p.pos.x + 3 * Math.sin(a), p.pos.y - 3 * Math.cos(a), 0)).toBe(true);
    }
    for (const p of of('mushroom')) expect(ground.parks.inside(p.pos.x, p.pos.y)).toBe(true);
    for (const p of of('boat')) expect(ground.water.borderDistance(p.pos.x, p.pos.y, 9)).toBeGreaterThanOrEqual(4);
    for (const p of of('boat')) expect(ground.water.inside(p.pos.x, p.pos.y)).toBe(true);
    for (const p of of('nest')) {
      expect(ground.inHouse(p.pos.x, p.pos.y, 0)).toBe(true);
      expect(p.y).toBeGreaterThan(3);
    }
    
    for (const p of all)
      if (p.id !== 'nest' && p.id !== 'gate' && p.id !== 'boat') expect(p.y).toBeCloseTo(heightAt(town, p.pos), 6);
    for (const id of ['lantern', 'bench', 'mushroom', 'boat', 'gate']) expect(of(id).length).toBeGreaterThan(3);
  });

  it('never stands in the way: free space around every place, every tree and every group', () => {
    const trees = cellsOf(town).flatMap((cell) => treesOf(ground, cell));
    expect(trees.length).toBeGreaterThan(300);
    let [room, together] = [Number.POSITIVE_INFINITY, 0];
    expect(all.filter((p) => placesNear(town, p.pos, 4).length)).toEqual([]);
    for (const [i, p] of all.entries()) {
      // what stands on a roof is in nobody's way
      const others = all.filter((q, k) => k !== i && (q.id === 'nest') === (p.id === 'nest'));
      for (const q of others) room = Math.min(room, distance(p.pos, q.pos) - (p.size + q.size) / 2);
      together = Math.max(together, others.filter((q) => distance(p.pos, q.pos) < 5.98 + (p.size + q.size) / 2).length);
      for (const t of trees) if (distance(t, p.pos) < 0.5) throw new Error(`${p.id} stands in a tree`);
    }
    // two or three things stand together, and nobody else comes close
    expect(room).toBeGreaterThan(0.38);
    expect(together).toBe(2);
  });

  it('follows weight and size, is the same on every phone, and never too much', () => {
    expect(of('lantern').length).toBeGreaterThan(of('bench').length * 1.7);
    const sizeOf = (id: string): [number, number] => specs.find((s) => s.id === id)!.size;
    expect(all.filter((p) => p.size < sizeOf(p.id)[0] || p.size > sizeOf(p.id)[1])).toEqual([]);
    expect(propPlacements(JSON.parse(JSON.stringify(town)), specs, 10_000)).toEqual(all);
    const few = propPlacements(town, specs);
    expect(few).toHaveLength(1005);
    expect(few).toEqual(all.slice(0, 1005));
    // the same density in a small globe
    const village = buildGlobeMap({ ...GLOBE, radiusM: 300 }, packsOf(makeTown(300), GLOBE.center, 300));
    expect(propPlacements(village, specs)).toHaveLength(141);
    expect(buildMapModels(town, rawContent.realms[0]!.theme, specs, { maxTriangles: 20_000 }).props).toEqual(few);
    expect(propPlacements(town, [])).toEqual([]);
  });

  it('is everywhere in the invented meadow: on the open land, and lanterns beside the paths', () => {
    const meadow = emptyGlobeMap(GLOBE);
    const land = groundOf(meadow);
    const placed = propPlacements(meadow, specs, 10_000);
    const lanterns = placed.filter((p) => p.id === 'lantern');
    const toPath = lanterns.map((p) => land.nearestRoad(p.pos.x, p.pos.y, 20)?.distance ?? 20);
    expect(lanterns.length).toBeGreaterThan(20);
    expect(Math.min(...toPath)).toBeGreaterThan(ROAD_HALF_M.path + 0.6);
    expect(Math.max(...toPath)).toBeLessThan(ROAD_HALF_M.path + 2.5);
    const mushrooms = placed.filter((p) => p.id === 'mushroom');
    const open = mushrooms.filter((p) => !land.parks.inside(p.pos.x, p.pos.y));
    expect(open.length / mushrooms.length).toBeGreaterThan(0.5);
    const inTheWay = (p: PropPlacement): boolean =>
      land.onRoad(p.pos.x, p.pos.y, 0, () => true) || (p.id !== 'boat' && land.water.inside(p.pos.x, p.pos.y));
    expect(placed.filter(inTheWay)).toEqual([]);
    // trees as well, in all parts of the globe
    const trees = cellsOf(meadow).map((cell) => treesOf(land, cell).length);
    expect(trees.reduce((a, b) => a + b, 0)).toBeGreaterThan(2000);
    expect(trees.slice(0, 9).every((n) => n > 40)).toBe(true);
  });

  it('the world of the globe stands beside the way of the very first walk', () => {
    const meadow = emptyGlobeMap();
    const land = groundOf(meadow);
    const trees = cellsOf(meadow).flatMap((cell) => treesOf(land, cell));
    for (const { id, props } of rawContent.realms) {
      const placed = propPlacements(meadow, props);
      const within = (m: number): PropPlacement[] => placed.filter((p) => distance(p.pos, { x: 0, y: 0 }) < m);
      expect(within(40).length, id).toBeGreaterThanOrEqual(6);
      expect(within(80).length, id).toBeGreaterThanOrEqual(15);
      expect(new Set(within(40).map((p) => p.id)).size, id).toBeGreaterThanOrEqual(3);
      expect(propPlacements(emptyGlobeMap(), props)).toEqual(placed);
      for (const p of within(200)) {
        expect(
          land.onRoad(p.pos.x, p.pos.y, 0.6, () => true),
          `${id}: ${p.id} on a way`,
        ).toBe(false);
        expect(placesNear(meadow, p.pos, 4.4), `${id}: ${p.id} where somebody may wait`).toEqual([]);
        expect(Math.min(...trees.map((t) => distance(t, p.pos))), `${id}: ${p.id} in a tree`).toBeGreaterThan(0.5);
      }
    }
  });

  it('two of a kind rarely stand side by side beside the first ways', () => {
    const meadow = emptyGlobeMap();
    let [all, twins] = [0, 0];
    for (const { props } of rawContent.realms) {
      const close = propPlacements(meadow, props).filter((p) => distance(p.pos, { x: 0, y: 0 }) < 110);
      all += close.length;
      for (const [i, p] of close.entries())
        twins += close.slice(i + 1).filter((q) => q.id === p.id && distance(p.pos, q.pos) < 14).length;
    }
    expect(twins / all).toBeLessThan(0.18);
  });

  it('whoever stands on the first ways sees it, wherever they look: along the way and across it', () => {
    const meadow = emptyGlobeMap();
    const spots: Array<Vec2 & { ux: number; uy: number }> = [];
    for (const { c, p } of meadow.roads)
      for (let i = 2; c === 'path' && i < p.length; i += 2) {
        const [x, y, dx, dy] = [p[i]!, p[i + 1]!, p[i]! - p[i - 2]!, p[i + 1]! - p[i - 1]!];
        const l = Math.hypot(dx, dy);
        if (Math.hypot(x, y) < 80) spots.push({ x, y, ux: dx / l, uy: dy / l });
      }
    expect(spots.length).toBeGreaterThan(24);
    for (const { id, props } of rawContent.realms) {
      const placed = propPlacements(meadow, props);
      const seen = spots.flatMap(({ x, y, ux, uy }) => {
        // a phone shows only the closest ones
        const near = placed.map(({ pos }) => ({ x: pos.x - x, y: pos.y - y, away: distance(pos, { x, y }) }));
        near.sort((a, b) => a.away - b.away);
        return [
          [ux, uy],
          [-uy, ux],
          [-ux, -uy],
          [uy, -ux],
        ].map(([fx, fy]) => {
          // the camera stands behind the keeper, and a phone that is held upright is narrow
          const inPicture = (one: (typeof near)[number]): boolean => {
            const [ahead, aside] = [one.x * fx! + one.y * fy!, one.x * fy! - one.y * fx!];
            return ahead > 3 && one.away < 45 && Math.abs(aside) < (ahead + 19) * 0.225;
          };
          return near.slice(0, 17).filter(inPicture).length;
        });
      });
      expect(seen.filter((n) => n === 0).length / seen.length, `${id}: bare ground`).toBeLessThan(0.03);
      expect(seen.filter((n) => n > 1).length / seen.length, `${id}: two or more`).toBeGreaterThan(0.8);
    }
  });

  it('every globe of the game gets some', () => {
    for (const realm of rawContent.realms) {
      const placed = propPlacements(town, realm.props);
      expect(placed.length).toBeGreaterThan(100);
      expect(new Set(placed.map((p) => p.id)).size).toBeGreaterThan(2);
    }
  });
});
