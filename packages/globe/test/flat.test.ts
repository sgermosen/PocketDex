import { rawContent } from '@game/content';
import { describe, expect, it } from 'vitest';
import { contains, signedArea } from '../src/geometry/rings.ts';
import type { GlobeMap } from '../src/index.ts';
import { emptyGlobeMap, FLAT_M, flatLook, flatPieces, flatThreads, flatTrees, walkable } from '../src/index.ts';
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

  it('is larger on the toy in the hand, and a page has its lines of thread', () => {
    const quilt = realms.find(([, theme]) => theme.floor?.pattern === 'quilt')![1];
    const page = realms.find(([, theme]) => theme.floor?.pattern === 'page')![1];
    const largest = (times: number): number =>
      Math.max(...[...flatPieces(quilt, 0, 0, times)].flat().map(({ rings }) => signedArea(rings[0]!)));
    expect(largest(4) / largest(1)).toBeGreaterThan(14);
    expect(flatThreads(quilt, 300)).toEqual([]);
    expect(flatThreads(page, 300)).toHaveLength(9);
  });

  it('plants the trees where nobody walks', () => {
    const map: GlobeMap = emptyGlobeMap();
    const trees = [-1, 0, 1].flatMap((i) => [-1, 0, 1].flatMap((j) => flatTrees(map, i, j)));
    expect(trees.length).toBeGreaterThan(20);
    for (const tree of trees) expect(walkable(map, tree)).toBe(true);
    expect(flatTrees(map, 0, 0)).toEqual(flatTrees(map, 0, 0));
  });
});
