/** The questions on top of everything: whoever cannot read hears them. */
import { expect, test } from './support/game.ts';
import { listen } from './support/voice.ts';

test('read to me: a question is heard, again after a touch, and what grown-ups are asked is not', async ({ game }) => {
  const spoken = await listen(game);
  await game.open({ age: 'little' });
  await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
  await game.do((g) => g.nav.push('gallery', { page: 'surfaces' }));
  const question = game.page.getByTestId('dialog');
  const said = async (line: string) => (await spoken()).filter((one) => one === line).length;
  const LINE = 'Walk home? The sun is getting low.';

  await game.page.getByTestId('ask').click();
  await expect(question).toBeVisible();
  await expect.poll(() => said(LINE)).toBe(1);
  await question.getByText('The sun is getting low.').click();
  expect(await said(LINE)).toBe(2);
  await game.picture('question');
  await game.page.getByTestId('dialog-yes').click();
  await expect.poll(async () => (await spoken()).at(-1), { message: 'the voice goes with the question' }).toBeNull();
  await expect(question).toBeHidden();

  const before = (await spoken()).length;
  await game.page.getByTestId('ask-grown-up').click();
  await expect(question.getByText('Remove this phone?')).toBeVisible();
  await question.getByText('Remove this phone?').click();
  await game.picture('grown-up');
  expect((await spoken()).slice(before).filter(Boolean)).toEqual([]);
});

test('whoever cannot read finds the way out of every question by its cross', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.run({ type: 'outing.start', together: true }));
  await game.tap('To the campfire');
  const notNow = game.page.getByTestId('dialog-no');
  await expect(notNow.locator('svg')).toBeVisible();
  await game.picture('not-now', { also: ['small', 'tablet'] });
  await notNow.click();
  await expect(game.page.getByTestId('dialog')).toHaveCount(0);
  expect((await game.state()).screen).toBe('globe');

  // a child that opens the door of the grown-ups by mistake
  await game.do((g) => g.nav.push('parents'));
  const cancel = game.page.getByTestId('grown-up-cancel');
  await expect(cancel.locator('svg')).toBeVisible();
  await game.picture('for-your-grown-up', { also: ['small', 'tablet'] });
  await cancel.click();
  await expect(game.page.getByTestId('grown-up-question')).toHaveCount(0);
  expect((await game.state()).screen).toBe('globe');
});
