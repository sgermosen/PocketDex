/** Links that lead out of the app, with the real question for the grown-up. */
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';

const PAGE = 'https://support.google.com/googleplay/answer/2479637';

/** Multiplies like a grown-up and taps the answer. */
async function answer(game: Game): Promise<void> {
  const { factors } = (await game.do((g) => g.question()))!;
  for (const digit of String(factors[0] * factors[1])) await game.page.getByTestId(`grown-up-key-${digit}`).click();
  await game.page.getByTestId('grown-up-key-sign-check').click();
}

test('a link asks once, a quick finger types nothing into the question, and a page that does not open shows its address', async ({
  game,
}) => {
  await game.open({ age: 'kid' });
  await game.do((g) => {
    g.grownUp('ask');
    g.nav.push('gallery', { page: 'type/refunds' });
  });
  const question = game.page.getByTestId('grown-up-question');
  const link = game.control(/^Google Play/).last();
  await link.click();
  const five = (await game.page.getByTestId('grown-up-key-5').boundingBox())!;
  await game.tap('Cancel');
  await expect(question).toHaveCount(0);

  // the second tap comes when the question is already there, and one of its keys lies below the finger
  await link.evaluate(
    async (element, { x, y }) => {
      (element as HTMLElement).click();
      while (!document.querySelector('[data-testid=grown-up-question]')) await new Promise(requestAnimationFrame);
      (document.elementFromPoint(x, y) as HTMLElement).click();
    },
    { x: five.x + five.width / 2, y: five.y + five.height / 2 },
  );
  await expect(game.page.getByTestId('grown-up-answer')).toHaveText('');
  await answer(game);
  await expect(question).toHaveCount(0);
  await expect.poll(() => game.do((g) => g.diary().opened)).toEqual([PAGE]);
  expect((await game.state()).device.parentOpen).toBe(false);

  // a phone without a browser: the address can be read to its end and typed somewhere else
  await game.do((g) => {
    g.services.device.openLink = async () => false;
  });
  await link.click();
  await answer(game);
  await expect(game.page.getByTestId('dialog')).toContainText(PAGE);
  await game.picture('address', { also: ['small', 'tablet'], languages: ['en'] });
  await game.tap('OK');
  await expect(game.page.getByTestId('dialog')).toHaveCount(0);
});

test('after three wrong answers the keys rest for a while, and the question says so', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => {
    g.grownUp('ask');
    g.nav.push('gallery', { page: 'type/refunds' });
  });
  const link = game.control(/^Google Play/).last();
  const note = game.page.getByTestId('grown-up-again');
  await link.click();
  for (const says of ['Try again', 'Try again', 'One moment...']) {
    await game.page.getByTestId('grown-up-key-1').click();
    await game.page.getByTestId('grown-up-key-sign-check').click();
    await expect(note).toHaveText(says);
  }
  await game.picture('resting', { also: ['small'] });
  // asked anew it has not forgotten, and it still says why its keys are pale
  await game.tap('Cancel');
  await expect(game.page.getByTestId('grown-up-question')).toHaveCount(0);
  await link.click();
  await expect(note).toHaveText('One moment...');
});
