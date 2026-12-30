/** Friends who were met without a network and could not come home, because the clock was wrong or a day was full: somebody says so. */
import { expect, SIZES, test } from './support/game.ts';

for (const { name, who, clock, letters, size } of [
  { name: 'one', who: ['drippopotamus'], clock: true, letters: 1, size: 'phone' },
  { name: 'several', who: ['drippopotamus', 'couchameleon', 'yawnder'], clock: true, letters: 1, size: 'small' },
  { name: 'large-letters', who: ['couchameleon'], clock: false, letters: 2, size: 'small' },
] as const)
  test(`whoever had to go back into the globe is named: ${name}`, async ({ game }) => {
    const { page } = game;
    await game.open({ age: 'kid', size, letters });
    await game.do((g) => g.run({ type: 'outing.start', together: true }));
    await game.at('globe');
    await page.setViewportSize(SIZES[size]);
    await game.settled();
    const note = page.getByTestId('toast').filter({ hasText: /back into the globe|al globo/ });
    for (const language of ['en', 'es'] as const) {
      await game.do((g, locale) => g.stores.device.getState().change({ locale }), language);
      await game.do((g, wentBack) => g.stores.game.setState({ wentBack }), { species: [...who], clock });
      await expect(note).toBeVisible();
      await expect(note).toContainText(
        who.length === 1 ? (language === 'en' ? /See you|clock/ : /paseo|reloj/) : '3 Brumigos',
      );
      await page.waitForTimeout(700);
      await game.picture(name, { languages: [language] });
      if (await note.count()) await note.click({ timeout: 2_000 }).catch(() => {});
      await expect(note).toHaveCount(0);
      // the same news is not told again
      await game.do((g) => g.stores.game.setState({ sync: 'guest' }));
      await page.waitForTimeout(500);
      await expect(note).toHaveCount(0);
    }
  });
