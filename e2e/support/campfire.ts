/** The way to the fire, and the promise that it keeps. */
import { expect } from '@playwright/test';
import type { Game } from './game.ts';

/** A walk for two of 320 metres that ends at the fire. somebody = a Brumigo that is befriended on the way. */
export async function walkToTheFire(game: Game, somebody?: string): Promise<void> {
  await game.do(async (g, speciesId) => {
    const begun = g.run({ type: 'outing.start', together: true });
    if (!begun.ok) throw new Error(begun.message);
    await g.move('steps');
    await g.walk(320, 45);
    if (speciesId) g.befriend(speciesId);
    g.nav.push('campfire');
  }, somebody);
  await expect(game.page.getByTestId('campfire-home')).toBeVisible();
}

/** The next card slides into the middle, or the one before. Whoever taps again before it is there gets the same card once more. */
export async function turnCard(game: Game, way: 'next' | 'back' = 'next'): Promise<void> {
  const place = game.page.getByLabel(/^\d (of|de) \d$/).filter({ visible: true });
  const before = (await place.getAttribute('aria-label'))!;
  await game.page.getByTestId(`card-${way}`).filter({ visible: true }).click();
  await expect(place).not.toHaveAttribute('aria-label', before);
  // half of the way is behind it now
  await game.page.waitForTimeout(600);
}

/** Notes from the walk pass by and would lie in the picture: here nobody needs a minute for 320 metres. */
export const afterTheNotes = (game: Game) =>
  expect(game.page.getByText(/^(A new star for|Keeper level|Done:)/)).toHaveCount(0, { timeout: 15_000 });

/** The charter: home is the biggest button at the campfire and nobody has to look for it, on every card, also on the smallest phone. */
export async function homeIsTheBiggest(game: Game): Promise<void> {
  await afterTheNotes(game);
  const before = game.page.viewportSize()!;
  for (const size of [before, { width: 320, height: 568 }]) {
    await game.page.setViewportSize(size);
    await game.page.waitForTimeout(250);
    const areas = await game.page.getByRole('button').evaluateAll((all) =>
      all
        .map((one) => ({ id: one.dataset.testid ?? one.ariaLabel, box: one.getBoundingClientRect() }))
        .filter(({ box }) => box.right > 0 && box.left < innerWidth && box.width > 0)
        .map(({ id, box }) => ({ id, area: Math.round(box.width * box.height), whole: box.bottom <= innerHeight }))
        .sort((a, b) => b.area - a.area),
    );
    expect(areas[0], JSON.stringify(areas.slice(0, 3))).toMatchObject({ id: 'campfire-home', whole: true });
  }
  await game.page.setViewportSize(before);
}
