/** The phone itself is in trouble: it is full, or its vault does not open any more. In the browser its database and its storage refuse instead. */
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';

declare global {
  /** What the pretended phone refuses. Its window remembers it over a new start. */
  interface Window {
    refuse(what: '' | 'game' | 'everything' | 'keys'): void;
  }
}

/** From the next page on. */
const breakable = ({ page }: Game): Promise<unknown> =>
  page.addInitScript(() => {
    window.refuse = (what) => {
      window.name = what;
    };
    const { put } = IDBObjectStore.prototype;
    IDBObjectStore.prototype.put = function (value, key) {
      if (window.name === 'everything' || window.name === key)
        throw new DOMException('The phone is full', 'QuotaExceededError');
      return put.call(this, value, key);
    };
    const { getItem } = Storage.prototype;
    Storage.prototype.getItem = function (name) {
      const value = getItem.call(this, name);
      // where nothing lies there is nothing to unlock
      if (window.name === 'keys' && value !== null && name.startsWith('secure:'))
        throw new Error('Could not decrypt the value');
      return value;
    };
  });
const refuse = (game: Game, what: '' | 'game' | 'everything' | 'keys'): Promise<void> =>
  game.page.evaluate((it) => window.refuse(it), what);
/** Everything that the app has complained about, once each. Nothing else may go wrong. */
const complaints = (game: Game): string[] => [...new Set(game.trouble.splice(0).map((line) => line.split('\n')[0]!))];
const note = 'This phone seems to be full';

test('a full phone says so in the middle of the game, and forgets nothing as soon as there is room again', async ({
  game,
}) => {
  await breakable(game);
  await game.open({ age: 'kid' });
  const buttons = (await game.state()).player.wallet.buttons;
  await refuse(game, 'game');
  // both at once: a second later the game would try to keep it by itself, and on a slow machine our first time was its second one
  await game.do((g) => {
    g.give([{ type: 'buttons', amount: 7 }]);
    return g.save();
  });
  // the first time the phone tidies up by itself, and perhaps that is enough
  await expect(game.page.getByText(note)).toHaveCount(0);
  await game.do((g) => g.save());
  await expect(game.text(note)).toBeVisible();
  await game.picture('full', { also: ['small'], languages: ['en'] });
  // it is no alarm: whoever goes on playing is not told every ten seconds
  await expect(game.page.getByText(note)).toHaveCount(0);
  await game.do((g) => g.save());
  await game.settled();
  await expect(game.page.getByText(note)).toHaveCount(0);

  await refuse(game, '');
  await game.reopen();
  expect((await game.state()).player.wallet.buttons).toBe(buttons + 7);
  expect(complaints(game)).toEqual([expect.stringContaining('The game could not be saved')]);
});

test('a phone that keeps nothing at the start says what may help', async ({ game }) => {
  await breakable(game);
  await game.open({ age: 'kid' });
  await game.do((g) => g.save());
  await refuse(game, 'everything');
  // a phone with a full disk does not even open its database
  await game.page.addInitScript(() => {
    if (window.name !== 'everything') return;
    indexedDB.open = () => {
      throw new Error('disk I/O error');
    };
  });
  await game.page.reload();
  await expect(game.text('Perhaps it is full')).toBeVisible();
  await expect(game.page.getByTestId('tripped-set-up')).toHaveCount(0);
  expect(complaints(game)).toEqual([expect.stringMatching(/Stumble \w{5} in start: Error: disk/)]);
  await game.picture('keeps-nothing', { also: ['small'], languages: ['en'] });
  // the language of a picture is a setting, and it could not be kept either
  game.trouble.splice(0);

  await refuse(game, '');
  await game.tap('Try again');
  await game.page.waitForFunction(() => globalThis.__game?.ready());
  await game.at('globe');
});

test.describe('in Spanish', () => {
  test.use({ locale: 'es-MX' });

  test('a vault that does not open any more has a way out for a grown-up, and everybody who was met stays', async ({
    game,
  }) => {
    const { page } = game;
    await breakable(game);
    await game.open({ age: 'kid' });
    await game.do((g) => g.give([{ type: 'creature', speciesId: 'snoozle' }]));
    await game.do((g) => g.place());
    await game.do((g) => g.save());
    await refuse(game, 'keys');
    await page.reload();
    // nobody has come as far as the settings: the phone knows its language all the same
    await expect(game.text('no abre su caja fuerte')).toBeVisible();
    await expect(game.text('Todos los que conociste se quedan')).toBeVisible();
    await game.picture('vault-shut', { also: ['small', 'tablet'], languages: ['es'] });
    expect(complaints(game)).toEqual([expect.stringMatching(/Stumble \w{5} in start: Error: Could not decrypt/)]);

    // a child cannot answer, and nothing happens
    await game.tap('Preparar el juego de nuevo');
    await expect(page.getByTestId('grown-up-question')).toBeVisible();
    await game.picture('vault-question', { also: ['small'], languages: ['es'] });
    await page.getByTestId('grown-up-cancel').click();
    await game.tap('Probar otra vez');
    await expect(page.getByTestId('tripped-set-up')).toBeVisible();
    game.trouble.splice(0);

    await game.do((g) => g.grownUp('yes'));
    await game.tap('Preparar el juego de nuevo');
    await page.waitForFunction(() => globalThis.__game?.ready());
    const { player } = await game.state();
    expect(Object.values(player.creatures).map(({ speciesId }) => speciesId)).toContain('snoozle');
    expect(await game.do((g) => g.stores.device.getState().globe)).toBeNull();
    // the phone gives its keys out again for whatever is new
    await refuse(game, '');
    await game.do((g) => g.place());
    await game.reopen();
    expect(await game.do((g) => g.stores.device.getState().globe)).not.toBeNull();
  });
});
