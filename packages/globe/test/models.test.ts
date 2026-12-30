import { rawContent } from '@game/content';
import type { RealmTheme, Vec2 } from '@game/core';
import { distance, Rng } from '@game/core';
import { readGlb, writeGlb } from '@game/glb';
import { describe, expect, it } from 'vitest';
import type { GlobeMap, MapChunk } from '../src/index.ts';
import {
  buildGlobeMap,
  buildMapModels,
  CHUNK_M,
  emptyGlobeMap,
  heightAt,
  hillsWidth,
  MAX_CHUNK_TRIANGLES,
  MAX_TRIANGLES,
  mapModelSteps,
} from '../src/index.ts';
import { groundOf } from '../src/map/ground.ts';
import { buildChunk, islandModel } from '../src/models/build.ts';
import { cellsOf } from '../src/models/plan.ts';
import { patient, workedMs } from './clock.ts';
import { isAnythingAt, partsOf, Surface, trianglesOf } from './surface.ts';
import { makeTown, packsOf } from './town.ts';

patient();

const GLOBE = { center: { lat: 40.4168, lng: -3.7038 }, radiusM: 800, salt: 'AAECAwQFBgcICQoLDA0ODw' };
const theme: RealmTheme = rawContent.realms[0]!.theme;

const townOf = (radiusM: number, dense = false): GlobeMap =>
  buildGlobeMap({ ...GLOBE, radiusM }, packsOf(makeTown(radiusM, { dense }), GLOBE.center, radiusM));
const town = townOf(800);
const city = townOf(2000, true);
const meadow = emptyGlobeMap(GLOBE);

/** The heaviest neighbourhood of the dense city: most houses. */
const busiest = cellsOf(city)
  .map((cell) => ({ cell, houses: city.buildings.filter((b) => inCell(cell, b.p[0]!, b.p[1]!)).length }))
  .sort((a, b) => b.houses - a.houses)[0]!.cell;

function inCell(cell: { x0: number; y0: number }, x: number, y: number): boolean {
  return x >= cell.x0 && x < cell.x0 + CHUNK_M && y >= cell.y0 && y < cell.y0 + CHUNK_M;
}

const everything = (models: { ground: MapChunk['doc']; chunks: MapChunk[] }): MapChunk['doc'][] => [
  models.ground,
  ...models.chunks.flatMap((c) => (c.glow ? [c.doc, c.glow] : [c.doc])),
];

describe('the size of the models', () => {
  const focus = busiest.centre;
  const models = buildMapModels(city, theme, [], { focus });

  it('a dense globe of 2 km has at most 150,000 triangles, and a chunk at most 25,000', () => {
    expect(city.buildings.length).toBeGreaterThan(14_000);
    expect(everything(models).reduce((sum, doc) => sum + trianglesOf(doc), 0)).toBeLessThanOrEqual(MAX_TRIANGLES);
    for (const c of models.chunks) {
      expect(c.triangles).toBe(trianglesOf(c.doc));
      expect(c.triangles).toBeLessThanOrEqual(MAX_CHUNK_TRIANGLES);
    }
  });

  it('every square of the globe is there once, the closest ones first and with all details', () => {
    expect(models.chunks.map((c) => c.id).sort()).toEqual(
      cellsOf(city)
        .map((c) => c.id)
        .sort(),
    );
    expect(new Set(models.chunks.map((c) => c.id)).size).toBe(models.chunks.length);
    expect(models.chunks[0]!.centre).toEqual(focus);
    const near = models.chunks.filter((c) => distance(c.centre, focus) < 200);
    expect(near.map((c) => c.detail)).toEqual(near.map(() => 0));
    for (const c of models.chunks) expect(c.detail).toBeLessThanOrEqual(distance(c.centre, focus) < 260 ? 1 : 2);
  });

  it('nobody has to be left out: far chunks still show their houses, parks and streets', () => {
    const far = models.chunks.filter((c) => c.detail === 2 && Math.hypot(c.centre.x, c.centre.y) < 1700);
    expect(far.length).toBeGreaterThan(100);
    const poor = far.filter((c) => c.triangles < 60);
    expect(poor).toEqual([]);
  });

  it('a smaller budget gives a simpler map, not a broken one', () => {
    const small = buildMapModels(town, theme, [], { maxTriangles: 40_000 });
    expect(everything(small).reduce((sum, doc) => sum + trianglesOf(doc), 0)).toBeLessThanOrEqual(40_000);
    expect(small.chunks).toHaveLength(cellsOf(town).length);
    expect(small.chunks[0]!.detail).toBe(0);
  });

  it('one chunk takes less than 250 ms, in steps of a few milliseconds', () => {
    // the best of a few tries: the engine has to warm up first
    let whole = Number.POSITIVE_INFINITY;
    let step = Number.POSITIVE_INFINITY;
    for (let i = 0; i < 4; i++) {
      let longest = 0;
      let last = workedMs();
      const began = last;
      for (const s of mapModelSteps(city, theme, [], { focus })) {
        const now = workedMs();
        if (s.kind !== 'ground') longest = Math.max(longest, now - last);
        last = now;
        if (s.kind === 'chunk') break;
      }
      whole = Math.min(whole, last - began);
      step = Math.min(step, longest);
    }
    expect(whole).toBeLessThan(250);
    expect(step).toBeLessThan(60);
  });
});

describe('the documents', () => {
  const chunks = ([0, 1, 2] as const).flatMap((detail) =>
    [town, meadow].map((map) => buildChunk(map, theme, { ...cellsOf(map)[2]!, detail, limit: 20_000 })),
  );
  const island = buildMapModels(emptyGlobeMap({ ...GLOBE, radiusM: 150 }), theme, []).ground;

  it('are valid GLB files', () => {
    for (const doc of [island, ...chunks.map((c) => c.doc)]) {
      const again = readGlb(writeGlb(doc));
      expect(trianglesOf(again)).toBe(trianglesOf(doc));
      expect(again.materials.map((m) => m.name)).toEqual(doc.materials.map((m) => m.name));
      expect(again.roots).toEqual([0]);
      expect(again.nodes[0]!.mesh).toBe(0);
    }
  });

  it('have clean numbers: real positions, normals of length 1, opaque colours, no lost corners', () => {
    for (const part of [island, ...chunks.map((c) => c.doc)].flatMap(partsOf)) {
      const n = part.positions.length / 3;
      expect(part.positions.every(Number.isFinite)).toBe(true);
      expect(part.indices.every((i) => i < n)).toBe(true);
      expect(part.colors).toHaveLength(n * 4);
      let worst = 0;
      for (let i = 0; i < n; i++) {
        const length = Math.hypot(part.normals![i * 3]!, part.normals![i * 3 + 1]!, part.normals![i * 3 + 2]!);
        worst = Math.max(worst, Math.abs(length - 1));
      }
      expect(worst).toBeLessThan(1e-5);
      for (let i = 3; i < part.colors!.length; i += 4) if (part.colors![i] !== 255) throw new Error('see-through');
    }
  });

  it('stay in their square and close to the ground: no spikes', () => {
    for (const c of chunks) {
      let [sideways, low, high] = [0, 0, 0];
      for (const { positions: p } of partsOf(c.doc)) {
        for (let i = 0; i < p.length; i += 3) {
          sideways = Math.max(sideways, Math.abs(p[i]! - c.centre.x), Math.abs(-p[i + 2]! - c.centre.y));
          low = Math.min(low, p[i + 1]!);
          high = Math.max(high, p[i + 1]!);
        }
      }
      // half a large building may stand on the other side of the border, but not more
      expect(sideways).toBeLessThan(CHUNK_M / 2 + 45);
      expect(low).toBeGreaterThan(-1);
      expect(high).toBeLessThan(22);
    }
  });

  it('are the same on every phone', () => {
    for (const detail of [0, 1, 2] as const) {
      const plan = { ...cellsOf(town)[3]!, detail, limit: 9000 };
      const copy: GlobeMap = JSON.parse(JSON.stringify(town));
      expect(writeGlb(buildChunk(copy, theme, plan).doc)).toEqual(writeGlb(buildChunk(town, theme, plan).doc));
    }
  });

  it('windows shine by themselves, on request in a file of their own', () => {
    const plan = { ...cellsOf(town)[0]!, detail: 0 as const, limit: 20_000 };
    const one = buildChunk(town, theme, plan);
    expect(one.glow).toBeUndefined();
    expect(one.doc.materials.map((m) => [m.name, m.unlit ?? false])).toEqual([
      ['map', false],
      ['glow', true],
    ]);
    const two = buildChunk(town, theme, plan, undefined, { splitGlow: true, unlit: true });
    expect(two.doc.materials.map((m) => [m.name, m.unlit])).toEqual([['map', true]]);
    expect(two.glow!.materials.map((m) => m.name)).toEqual(['glow']);
    expect(trianglesOf(two.doc) + trianglesOf(two.glow!)).toBe(trianglesOf(one.doc));
    expect(two.triangles).toBe(one.triangles);
  });
});

describe('the ground', () => {
  const open = (map: GlobeMap, { x, y }: Vec2): boolean =>
    Math.hypot(x, y) < map.radiusM - 9 && !groundOf(map).inHouse(x, y, 3);

  it('has no holes, and heightAt knows how high it is', () => {
    for (const map of [town, meadow]) {
      const rng = new Rng(11);
      const errors: number[] = [];
      for (const cell of cellsOf(map).slice(0, 6)) {
        const surface = new Surface([buildChunk(map, theme, { ...cell, detail: 0, limit: 20_000 }).doc]);
        for (let i = 0; i < 1500; i++) {
          const p = { x: cell.x0 + rng.range(1, CHUNK_M - 1), y: cell.y0 + rng.range(1, CHUNK_M - 1) };
          if (!open(map, p)) continue;
          const wanted = heightAt(map, p);
          const heights = surface.at(p);
          if (heights.length) errors.push(Math.min(...heights.map((z) => Math.abs(z - wanted))));
          else {
            // where three borders meet the grid may leave a crumb out: the island below has the same colour
            const around = [0, 1, 2, 3].map((k) => ({
              x: p.x + Math.cos(k * 1.57) * 0.8,
              y: p.y + Math.sin(k * 1.57) * 0.8,
            }));
            expect(around.some((q) => surface.at(q).length > 0)).toBe(true);
          }
        }
      }
      errors.sort((a, b) => a - b);
      expect(errors.length).toBeGreaterThan(5000);
      expect(errors[Math.floor(errors.length * 0.99)]).toBeLessThan(0.12);
      expect(errors[errors.length - 1]).toBeLessThan(0.7);
    }
  });

  it('goes on without a step at the border of two chunks', () => {
    const cells = cellsOf(town);
    const rng = new Rng(3);
    const gaps: number[] = [];
    for (const cell of cells.slice(0, 3)) {
      const east = cells.find((c) => c.x0 === cell.x0 + CHUNK_M && c.y0 === cell.y0)!;
      const [a, b] = [cell, east].map(
        (c) => new Surface([buildChunk(town, theme, { ...c, detail: 0, limit: 20_000 }).doc]),
      );
      for (let i = 0; i < 700; i++) {
        const y = cell.y0 + rng.range(0.5, CHUNK_M - 0.5);
        const [p, q] = [
          { x: east.x0 - 0.01, y },
          { x: east.x0 + 0.01, y },
        ];
        if (!open(town, p)) continue;
        const [left, right] = [a!.at(p), b!.at(q)];
        if (!left.length && !right.length) continue;
        gaps.push(Math.min(...left.flatMap((z) => right.map((w) => Math.abs(z - w)))));
      }
    }
    expect(gaps.length).toBeGreaterThan(1200);
    expect(Math.max(...gaps)).toBeLessThan(0.08);
  });

  it('lies on an island that closes every gap, with a raised edge', () => {
    const island = buildMapModels(town, theme, [], { maxTriangles: 20_000 }).ground;
    const surface = new Surface([island]);
    const rng = new Rng(8);
    const open = Array.from({ length: 400 }, () => {
      const [a, r] = [rng.range(0, 6.28), Math.sqrt(rng.next()) * (town.radiusM + 60)];
      return { x: Math.cos(a) * r, y: Math.sin(a) * r };
    });
    expect(open.filter((p) => !surface.at(p).length)).toEqual([]);
    for (let k = 0; k < 40; k++) {
      const at = (r: number): number => surface.at({ x: Math.cos(k * 0.157) * r, y: Math.sin(k * 0.157) * r })[0]!;
      expect(at(town.radiusM - 30)).toBeLessThan(-1);
      expect(at(town.radiusM + 2)).toBeGreaterThan(1.8);
      expect(at(town.radiusM + 2)).toBeLessThan(2.6);
    }
    // the hills end in a wavy coast without a jump, also where the circle begins
    const wide = hillsWidth(town.radiusM);
    const coast = new Array<number>(100).fill(0);
    for (const { positions: p } of partsOf(island)) {
      for (let i = 0; i < p.length; i += 3) {
        const k = Math.round((Math.atan2(-p[i + 2]!, p[i]!) / (2 * Math.PI) + 1) * 100) % 100;
        coast[k] = Math.max(coast[k]!, Math.hypot(p[i]!, p[i + 2]!) - town.radiusM);
      }
    }
    expect(Math.min(...coast)).toBeGreaterThan(wide * 0.85);
    expect(Math.max(...coast)).toBeLessThan(wide * 1.1);
    expect(Math.max(...coast) - Math.min(...coast)).toBeGreaterThan(wide * 0.03);
    expect(Math.max(...coast.map((r, k) => Math.abs(r - coast[(k + 1) % 100]!)))).toBeLessThan(wide * 0.05);
  });
});

describe('the hills outside', () => {
  it.each([150, 800, 2000])('leave no line of sky above the ground, %i m away', (radiusM) => {
    const island = islandModel(emptyGlobeMap({ ...GLOBE, radiusM }), theme);
    // as high as the camera is that walks behind the keeper
    for (const height of [2, 5, 9, 15]) {
      const sky: number[] = [];
      for (let depth = 0; depth < 4; depth += 0.05) {
        const down = Math.atan((height + depth) / radiusM);
        if (!isAnythingAt(island, { height, towards: 1 + height, down })) sky.push(depth);
      }
      expect(sky, `${height} m high`).toEqual([]);
    }
  });

  it.each([200, 215, 240, 800, 2000])('fit to a globe of %i m, whatever its salt is', (radiusM) => {
    const small = emptyGlobeMap({ ...GLOBE, radiusM });
    const reach = radiusM + hillsWidth(radiusM) * 1.1;
    for (let seed = 0; seed < 25; seed++) {
      const map = { ...small, globe: { ...small.globe, salt: `salt ${seed}` } };
      const [away, height]: number[][] = [[], []];
      for (const { positions: p } of partsOf(islandModel(map, theme))) {
        for (let i = 0; i < p.length; i += 3) {
          away!.push(Math.hypot(p[i]!, p[i + 2]!));
          height!.push(p[i + 1]!);
        }
      }
      expect(away!.every((m) => m <= reach)).toBe(true);
      expect(height!.every((m) => m >= -71 && m < 20 + hillsWidth(radiusM) * 0.35)).toBe(true);
    }
  });
});

describe('when the player walks on', () => {
  it('only the chunks that need more or fewer details are drawn again', () => {
    const first = buildMapModels(town, theme, [], { focus: { x: -200, y: 0 } });
    let shown = first.chunks;
    let drawn = 0;
    for (let x = -140; x <= 220; x += 60) {
      const kinds = new Set<string>();
      const focus = { x, y: 0 };
      const steps = mapModelSteps(town, theme, rawContent.realms[0]!.props, { focus, shown });
      for (const step of steps) {
        kinds.add(step.kind);
        if (step.kind !== 'chunk') continue;
        drawn++;
        shown = [...shown.filter((c) => c.id !== step.chunk.id), step.chunk];
      }
      expect([...kinds].filter((k) => k !== 'work' && k !== 'chunk')).toEqual([]);
      const all = shown.reduce((sum, c) => sum + trianglesOf(c.doc), trianglesOf(first.ground));
      expect(all).toBeLessThanOrEqual(MAX_TRIANGLES);
      expect(shown).toHaveLength(first.chunks.length);
      for (const c of shown) if (distance(c.centre, focus) < CHUNK_M / 2) expect(c.detail).toBe(0);
    }
    // seven updates over 420 m: a few chunks each, not the whole map every time
    expect(drawn).toBeGreaterThan(5);
    expect(drawn).toBeLessThan(35);
  });

  it('nothing changes for somebody who stands still', () => {
    const { chunks } = buildMapModels(town, theme, [], { focus: { x: 50, y: 80 } });
    const again = buildMapModels(town, theme, [], { focus: { x: 50, y: 80 }, shown: chunks });
    expect(again.chunks).toEqual([]);
    expect(again.props).toEqual([]);
  });
});
