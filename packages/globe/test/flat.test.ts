import { rawContent } from '@game/content';
import { describe, expect, it } from 'vitest';
import { contains } from '../src/geometry/rings.ts';
import type { GlobeMap } from '../src/index.ts';
import {
  emptyGlobeMap,
  FLAT_M,
  flatGroves,
  flatLook,
  flatPieces,
  flatThreads,
  flatTrees,
  isDry,
  walkable,
} from '../src/index.ts';
import { patternOf } from '../src/models/pattern.ts';

const realms = rawContent.realms.map((realm) => [realm.id, realm.theme] as const);

describe('the ground as a flat picture', () => {
  it.each(realms)('%s: has the colours of its globe, and the way can be told from the land', (_, theme) => {
    const look = flatLook(theme);
    for (const colour of Object.values(look).flat()) expect(colour).toMatch(/^#[0-9a-f]{6}$/);
    expect(look.floor).toEqual(theme.floor!.colours);
    for (const land of look.floor) expect(land).not.toBe(look.trail);
  });

  it.each(realms)('%s: every piece has the colour that the 3D picture has there', (_, theme) => {
    const { colourAt, pieces } = patternOf(theme.floor?.pattern);
    const found = [...flatPieces(theme, 0, 0)].flat();
    expect(found.length).toBeGreaterThan(3);
    let looked = 0;
    for (let x = 1.7; x < FLAT_M; x += 7.3)
      for (let y = 2.1; y < FLAT_M; y += 6.7) {
        // beside a border the two may differ by a crumb
        if (!pieces.some((piece) => piece(x, y) > 1)) continue;
        const on = found.filter(({ rings }) => rings.filter((ring) => contains(ring, x, y)).length % 2 === 1);
        expect(on.map((one) => one.colour)).toEqual([colourAt(x, y)]);
        looked++;
      }
    if (theme.floor!.pattern !== 'page') expect(looked).toBeGreaterThan(50);
  });

  it('a page has its lines of thread, and no other ground has them', () => {
    for (const [, theme] of realms)
      expect(flatThreads(theme, 300)).toHaveLength(theme.floor?.pattern === 'page' ? 9 : 0);
  });

  it('plants the trees where nobody walks', () => {
    const map: GlobeMap = emptyGlobeMap();
    const trees = [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((j) => flatTrees(map, i, j)));
    expect(trees.length).toBeGreaterThan(20);
    for (const tree of trees) expect(walkable(map, tree)).toBe(true);
    expect(flatTrees(map, 0, 0)).toEqual(flatTrees(map, 0, 0));
    const few = [...flatGroves(map, 80)];
    expect(few.length).toBeGreaterThan(5);
    expect(few.length).toBeLessThan(200);
    for (const { x, y, r } of few) {
      expect(isDry(map, { x, y })).toBe(true);
      expect(Math.hypot(x, y) + r).toBeLessThan(map.radiusM);
    }
  });
});
