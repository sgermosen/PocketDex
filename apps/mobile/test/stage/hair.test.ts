/** Everybody looks for themselves in the keeper, and sees it from the front. */
import type { AvatarLook, HairColor } from '@game/core';
import { DEFAULT_AVATAR, HAIR_COLORS } from '@game/core';
import { describe, expect, it } from 'vitest';
import { toLinear } from '../../src/stage/clay/kit.ts';
import { keeperFigure } from '../../src/stage/keeper/keeper.ts';
import { J } from '../../src/stage/keeper/moves.ts';

interface Point {
  at: [number, number, number];
  /** Linear, 0-1. */
  colour: [number, number, number];
}
/** What sits on the head: the hair, but also the face. */
const headOf = (change: Partial<AvatarLook>): Point[] =>
  keeperFigure({ avatar: { ...DEFAULT_AVATAR, ...change }, equipped: {} })
    .meshes.flatMap(({ parts }) => parts)
    .flatMap(({ positions, colors, joints }) => {
      const points: Point[] = [];
      for (let v = 0; v < positions.length / 3; v++) {
        if (joints?.[v * 4] !== J.head) continue;
        const [r = 0, g = 0, b = 0] = colors?.slice(v * 4, v * 4 + 3) ?? [];
        points.push({ at: [...positions.slice(v * 3, v * 3 + 3)] as Point['at'], colour: [r / 255, g / 255, b / 255] });
      }
      return points;
    });
const bright = ([r, g, b]: readonly number[]): number => 0.21 * r! + 0.72 * g! + 0.07 * b!;
/** What only this head has: everything that is not there on a bald one. */
const hairOf = (change: Partial<AvatarLook>): Point[] => {
  const bald = new Set(headOf({ ...change, hair: 'bald' }).map(({ at }) => at.join()));
  return headOf(change).filter(({ at }) => !bald.has(at.join()));
};

describe('the hair of the keeper', () => {
  it.each(Object.keys(HAIR_COLORS) as HairColor[])('%s stays %s', (hairColor) => {
    const own = bright(toLinear(HAIR_COLORS[hairColor]));
    const seen = hairOf({ hair: 'long', hairColor }).map(({ colour }) => bright(colour));
    // light and shade, but black is not grey
    expect(Math.max(...seen)).toBeLessThan(own * 1.8);
  });

  it('is there from the front as well: a ponytail is no short hair', () => {
    const wide = (hair: AvatarLook['hair']): number => Math.max(...hairOf({ hair }).map(({ at }) => at[0]));
    expect(wide('ponytail')).toBeGreaterThan(wide('short') * 1.4);
  });

  it('cannot be seen below a headscarf, which has the favourite colour', () => {
    const look = { hair: 'headscarf', color: '#d8447f' } as const;
    const colours = (hairColor: HairColor) => headOf({ ...look, hairColor }).map(({ colour }) => colour.join());
    expect(colours('black')).toEqual(colours('mint'));
    expect(hairOf(look).every(({ colour: [r, g] }) => r > g)).toBe(true);
  });
});
