import { rawContent } from '@game/content';
import { Rng } from '@game/core';
import { describe, expect, it } from 'vitest';
import { orientedBox, signedArea } from '../src/geometry/rings.ts';
import type { Detail, GlobeMap } from '../src/index.ts';
import { heightAt } from '../src/index.ts';
import { groundOf } from '../src/map/ground.ts';
import { costOf, drawHouse, isCottage } from '../src/models/house.ts';
import { Mesh } from '../src/models/mesh.ts';
import { paletteOf } from '../src/models/palette.ts';
import type { HouseSite } from '../src/models/toy.ts';
import { patient } from './clock.ts';
import { map as town } from './home.ts';

patient();

describe('heights', () => {
  const map: GlobeMap = {
    globe: town.globe,
    radiusM: 800,
    attribution: '',
    roads: [
      { c: 'major', p: [-400, 100, 400, 100] },
      { c: 'street', p: [-400, 0, 400, 0] },
      { c: 'path', p: [0, 0, 0, -200] },
    ],
    parks: [[-90, -90, -20, -90, -20, -20, -90, -20]],
    water: [[20, -120, 120, -120, 120, -40, 20, -40]],
    buildings: [],
    quiet: [],
    places: [{ slot: 1, pos: { x: -200, y: -100 }, ring: 0, well: true }],
  };
  const at = (x: number, y: number): number => heightAt(map, { x, y });

  it('street, path, park, water and open land have the height that the models draw', () => {
    expect(at(-100, 0)).toBeCloseTo(0.2, 6);
    expect(at(-100, 100)).toBeCloseTo(0.2, 6);
    expect(at(0, -60)).toBeCloseTo(0.07, 6);
    expect(at(-55, -55)).toBeCloseTo(0.96, 6);
    expect(at(70, -80)).toBeCloseTo(-0.34, 6);
    expect(at(300, 300)).toBe(0);
  });

  it('there is no step anywhere: a figure glides over kerbs, cushions and shores', () => {
    const rng = new Rng(3);
    let steepest = 0;
    for (let i = 0; i < 4000; i++) {
      const [x, y, a] = [rng.range(-220, 220), rng.range(-160, 160), rng.range(0, 2 * Math.PI)];
      const next = at(x + 0.05 * Math.cos(a), y + 0.05 * Math.sin(a));
      steepest = Math.max(steepest, Math.abs(at(x, y) - next));
    }
    expect(steepest).toBeLessThan(0.12);
  });

  it('a wishing well stands on a level round place', () => {
    for (const r of [0, 1, 2, 3])
      for (let a = 0; a < 6; a++) expect(at(-200 + r * Math.cos(a), -100 + r * Math.sin(a))).toBeCloseTo(0.07, 6);
    expect(at(-200, -90)).toBe(0);
    const { wells } = groundOf(town);
    expect(wells.length).toBeGreaterThan(5);
    for (const w of wells) expect(heightAt(town, w)).toBeGreaterThanOrEqual(0.07 - 1e-9);
  });
});

describe('houses', () => {
  const palette = paletteOf(rawContent.realms[0]!.theme);
  const sites: HouseSite[] = town.buildings.map(({ p, h }, seed) => {
    const box = orientedBox(p);
    return { p, h, z: 0, seed, box, cottage: isCottage(box, Math.abs(signedArea(p))), toStreet: [0, -1] };
  });
  const draw = (site: HouseSite, detail: Detail): { mesh: Mesh; glow: Mesh } => {
    const to = { mesh: new Mesh(), glow: new Mesh() };
    drawHouse(to, site, palette, detail);
    return to;
  };

  it('never need more triangles than were set aside for them', () => {
    expect(sites.some((s) => s.cottage)).toBe(true);
    expect(sites.some((s) => !s.cottage)).toBe(true);
    for (const detail of [0, 1, 2] as const) {
      const sizes = sites.map((site) => {
        const { mesh, glow } = draw(site, detail);
        return { needed: mesh.triangles + glow.triangles, allowed: costOf(site, detail) };
      });
      expect(sizes.filter((s) => s.needed > s.allowed)).toEqual([]);
      expect(Math.min(...sizes.map((s) => s.needed))).toBeGreaterThan(2);
    }
  });

  it('close ones have lit windows, every one of them; far ones save them', () => {
    const windows = (detail: Detail): number[] => sites.map((site) => draw(site, detail).glow.triangles);
    expect(Math.min(...windows(0))).toBeGreaterThanOrEqual(4);
    expect(Math.max(...windows(2))).toBe(0);
  });
});
