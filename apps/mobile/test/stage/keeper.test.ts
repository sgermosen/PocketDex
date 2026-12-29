/** Whatever a child can wear must be visible: recipes in looks/avatar are optional, so the app has to draw every single thing. */
import { rawContent } from '@game/content';
import { DEFAULT_AVATAR } from '@game/core';
import { writeGlb } from '@game/glb';
import { describe, expect, it } from 'vitest';
import { keeperFigure } from '../../src/stage/keeper/keeper.ts';

const bytes = (equipped: Parameters<typeof keeperFigure>[0]['equipped'], avatar = DEFAULT_AVATAR) =>
  Buffer.from(writeGlb(keeperFigure({ avatar, equipped }))).toString('base64');
const worn = rawContent.cosmetics.filter((c) => c.style.model !== undefined);

describe('the keeper wears', () => {
  const bare = bytes({});
  const seen = new Map<string, string>();

  it.each(worn.map((c) => [c.id, c.slot] as const))('%s', (id, slot) => {
    const figure = bytes({ [slot]: id });
    // the classic lantern is what everybody carries who has not chosen another one
    if (id !== 'lantern-classic') expect(figure === bare, 'looks like nothing was put on').toBe(false);
    expect(seen.get(figure), 'looks exactly like something else').toBeUndefined();
    seen.set(figure, id);
  });

  it('something from every slot that has models', () => {
    expect(new Set(worn.map((c) => c.slot))).toEqual(new Set(['hat', 'outfit', 'pack', 'lantern']));
  });
});
