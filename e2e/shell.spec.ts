/** What the frame around all screens does by itself: the start, the light of the phone, and the rooms of the grown-ups. */
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';

const TYPED = 'lantern@family.test';

test('when the phone cannot be read, Wick says so instead of a picture for ever, and trying again helps', async ({
  game,
}) => {
  const { page } = game;
  // the disk makes one mistake, in the first moment of the first start
  await page.addInitScript(() => {
    if (window.name === 'started before') return;
    window.name = 'started before';
    const open = indexedDB.open.bind(indexedDB);
    let broken = true;
    indexedDB.open = (...name) => {
      if (!broken) return open(...name);
      broken = false;
      throw new Error('disk I/O error');
    };
  });
  await page.goto('/?sky');
  await expect(page.getByTestId('tripped')).toBeVisible();
  await expect(page.getByTestId('opening')).toHaveCount(0);
  await game.picture('tripped-at-the-start', { also: ['small', 'tablet'] });
  // one note for a grown-up, and nobody else stumbled over the same mistake
  expect(game.trouble.splice(0)).toEqual([expect.stringMatching(/Stumble \w{5} in start: Error: disk/)]);
  await game.tap('Try again');
  await page.waitForFunction(() => globalThis.__game?.ready());
  await game.at('welcome');
});

test('the phone stays bright from the first thumb to the good night, without a gap between two screens', async ({
  game,
}) => {
  await game.open({ age: 'kid' });
  const switched = async () => (await game.do((g) => g.diary())).awake;
  // the welcome is open for a blink. A sleeping globe is no reason to empty the battery
  await expect.poll(async () => (await switched()).at(-1) ?? false).toBe(false);
  const before = (await switched()).length;
  const light = async () => (await switched()).slice(before);
  await game.tap('Start our walk');
  await game.hold(['Big thumb', 'Little thumb'], 2_600);
  await game.at('globe');
  await game.do((g) => g.walk(30, 45));
  await game.tap('To the campfire');
  await game.tap('Home');
  await game.at('campfire');
  await game.settled(1_000);
  expect(await light()).toEqual([true]);
  await game.tap('Home');
  await expect(game.control(/Good night, phone/)).toBeVisible();
  expect(await light()).toEqual([true, false]);
});

/** Multiplies like a grown-up and taps the answer. */
async function answerAsGrownUp(game: Game): Promise<void> {
  const { factors } = (await game.do((g) => g.question()))!;
  for (const digit of String(factors[0] * factors[1])) await game.page.getByTestId(`grown-up-key-${digit}`).click();
  await game.page.getByTestId('grown-up-key-sign-check').click();
}
/** The rest of the five minutes passes at once. */
const timeIsOver = (game: Game): Promise<void> =>
  game.do((g) => g.stores.device.setState({ parentUntil: g.services.clock.now() + 1_500 }));

test('after five minutes the rooms of the grown-ups ask who is there, and nothing that was typed gets lost', async ({
  game,
}) => {
  await game.open({ age: 'kid' });
  // the workshop has the only field in every test build: here it is a page of the grown-ups
  await game.do((g) => {
    const { define } = g.nav as unknown as { define(id: string): object };
    Object.assign(define('gallery'), { grownUp: true });
    g.nav.push('gallery', { page: 'controls' });
  });
  const question = game.page.getByTestId('grown-up-question');
  await expect(question).toBeVisible();
  await answerAsGrownUp(game);
  await game.at('gallery');
  await game.page.getByLabel('E-mail').fill(TYPED);

  await timeIsOver(game);
  await expect(question).toBeVisible();
  await expect(game.text(/Five minutes are over/)).toBeVisible();
  await game.picture('still-here', { languages: ['en'], also: ['small', 'tablet'] });
  await expect(game.control('Cancel')).toBeInViewport();
  await answerAsGrownUp(game);
  await expect(question).toHaveCount(0);
  await game.at('gallery');
  await expect(game.page.getByLabel('E-mail')).toHaveValue(TYPED);
  expect((await game.state()).device.parentOpen).toBe(true);

  // now the phone is in the hands of the child. The question is written in the language of the moment when it was asked
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await timeIsOver(game);
  await expect(question).toBeVisible();
  await game.picture('sigue-aqui', { languages: ['es'], also: ['small'] });
  expect((await game.state()).screen).toBe('gallery');
  await game.tap('Cancelar');
  await game.at('globe');
  await expect(question).toHaveCount(0);
  expect((await game.state()).device.parentOpen).toBe(false);
});

test('the rooms close without a question when nobody is inside', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.parent(true));
  await timeIsOver(game);
  await expect.poll(async () => (await game.do((g) => g.stores.device.getState())).parentUntil).toBe(0);
  expect(await game.do((g) => g.question())).toBeNull();
});
