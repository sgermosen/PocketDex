/** Whatever a child can wear must be visible: recipes in looks/avatar are optional, so the app has to draw every single thing. */
import { rawContent } from '@game/content';
import type { CosmeticSlot } from '@game/core';
import { DEFAULT_AVATAR } from '@game/core';
import { writeGlb } from '@game/glb';
import { describe, expect, it } from 'vitest';
import { keeperFigure } from '../../src/stage/keeper/keeper.ts';
import { J } from '../../src/stage/keeper/moves.ts';

const bytes = (equipped: Parameters<typeof keeperFigure>[0]['equipped'], avatar = DEFAULT_AVATAR) =>
  Buffer.from(writeGlb(keeperFigure({ avatar, equipped }))).toString('base64');
/** Where the drawings of a slot are listed by id. */
const DRAWN_IN: Partial<Record<CosmeticSlot, string>> = {
  hat: 'HATS in hats.ts',
  outfit: 'CUTS in clothes.ts',
  pack: 'PACKS in things.ts',
  lantern: 'LANTERNS in things.ts',
};
const worn = rawContent.cosmetics.filter((c) => c.style.model !== undefined);

describe('the keeper wears', () => {
  const bare = bytes({});
  const seen = new Map<string, string>();

  it.each(worn.map((c) => [c.id, c.slot] as const))('%s', (id, slot) => {
    const figure = bytes({ [slot]: id });
    // the classic lantern is what everybody carries who has not chosen another one
    if (id !== 'lantern-classic') {
      expect(figure === bare, 'looks like nothing was put on').toBe(false);
      // any hat presses the hair flat, also one that nobody has drawn
      const undrawn = bytes({ [slot]: 'nobody-has-drawn-this' });
      expect(figure === undrawn, `nobody has drawn it: apps/mobile/src/stage/keeper, ${DRAWN_IN[slot]}`).toBe(false);
    }
    expect(seen.get(figure), 'looks exactly like something else').toBeUndefined();
    seen.set(figure, id);
  });

  it('something from every slot that has models', () => {
    expect(new Set(worn.map((c) => c.slot))).toEqual(new Set(['hat', 'outfit', 'pack', 'lantern']));
  });

  it('a rainbow on the lantern with all of its colours, not only the first two', () => {
    const rainbow = rawContent.cosmetics.find((c) => c.id === 'ribbon-rainbow')!.style.colors!;
    const tied = (ribbon: readonly string[]) =>
      Buffer.from(writeGlb(keeperFigure({ avatar: DEFAULT_AVATAR, equipped: {}, ribbon }))).toString('base64');
    expect(tied(rainbow)).not.toBe(tied(rainbow.slice(0, 2)));
  });

  // models everything there is to wear: on a busy computer that takes longer than a test usually may
  it('nothing that makes it too heavy for a small phone', { timeout: 30_000 }, () => {
    const triangles = (equipped: Record<string, string>) =>
      keeperFigure({ avatar: DEFAULT_AVATAR, equipped })
        .meshes.flatMap((mesh) => mesh.parts)
        .reduce((sum, part) => sum + part.indices.length / 3, 0);
    const without = triangles({});
    for (const { id, slot } of worn) expect(triangles({ [slot]: id }) - without, id).toBeLessThan(12_000);
  });

  it('clothes that stay above the shoes: nothing sewn on hangs below the hem', () => {
    // in the air beside the feet there may only be shoes and the lantern
    for (const outfit of worn.filter((c) => c.slot === 'outfit').map((c) => c.id)) {
      const figure = keeperFigure({ avatar: DEFAULT_AVATAR, equipped: { outfit } });
      for (const { positions, joints } of figure.meshes.flatMap((mesh) => mesh.parts))
        for (let v = 0; v < positions.length / 3; v++)
          if (joints![v * 4] === J.body) expect(positions[v * 3 + 1]!, outfit).toBeGreaterThan(0.06);
    }
  });
});
