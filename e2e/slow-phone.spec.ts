/**
 * A cheap phone reads a model for many seconds. Nobody is ever asked about an empty place: whoever is not there yet is painted, in front of
 * the scenery that is there already, and goes as soon as the real one stands in its place.
 */
import type { Locator } from '@playwright/test';
import type { Game } from './support/game.ts';
import { expect, PATIENCE, test } from './support/game.ts';

test.setTimeout(170_000);
const part = (game: Game, id: string): Locator => game.page.getByTestId(id).filter({ visible: true });

/** Every model of somebody waits until the test lets it go. What it returns lets it go. */
async function holdModels({ page }: Game, which: RegExp): Promise<() => Promise<void>> {
  let letGo = (): void => undefined;
  const gate = new Promise<void>((resolve) => {
    letGo = resolve;
  });
  await page.route(which, async (route) => {
    await gate;
    await route.continue().catch(() => undefined);
  });
  return async () => letGo();
}
/** The keeper is dressed on the phone itself, so its file never travels through the network. */
async function holdKeeper({ page }: Game): Promise<() => Promise<void>> {
  await page.addInitScript(() => {
    const real = globalThis.fetch.bind(globalThis);
    const gate = new Promise<void>((resolve) => Object.assign(globalThis, { letKeeperGo: resolve }));
    globalThis.fetch = async (what, how) => {
      const address = what instanceof Request ? what.url : String(what);
      if (address.startsWith('blob:')) await gate;
      return real(what, how);
    };
  });
  return () => page.evaluate(() => (globalThis as unknown as { letKeeperGo(): void }).letKeeperGo());
}
const come = async (game: Game): Promise<void> => {
  await game.everythingOnStage({ seconds: 60, longer: 1 });
};
/** How long the machine needs for a scenery says nothing about the game. */
const LONG = { timeout: 60_000 * PATIENCE };

test('welcome: the keeper is drawn until the real one stands there', async ({ game }) => {
  const letGo = await holdKeeper(game);
  await game.open({ as: 'new', stage: true });
  await game.do((g) => {
    g.stores.game.getState().startGuest({ ageBand: 'kid' });
    g.run({ type: 'flag', key: 'ui:welcome', value: 2 });
    g.nav.reset('welcome');
  });
  await expect(part(game, 'keeper-done')).toBeVisible(LONG);
  await expect(part(game, 'keeper-drawn')).toBeVisible(LONG);
  await game.picture('keeper-waits', { languages: ['en'] });
  await letGo();
  await expect(part(game, 'keeper-drawn')).toHaveCount(0, LONG);
  await come(game);
  await game.picture('keeper-here', { languages: ['en'] });
});

test('welcome: the first friend sits in the Mist before its model has come, and its question is about somebody', async ({
  game,
}) => {
  const letGo = await holdModels(game, /snoozle.*\.glb/);
  await game.open({ as: 'new', stage: true });
  await game.do((g) => {
    g.stores.game.getState().startGuest({ ageBand: 'kid' });
    g.run({ type: 'flag', key: 'ui:welcome', value: 5 });
    g.nav.reset('welcome');
  });
  await part(game, 'friend-snoozle').click();
  await part(game, 'friends-come').click();
  await expect(part(game, 'feeling-question')).toBeVisible(LONG);
  await expect(part(game, 'painted-friend')).toBeVisible();
  await game.picture('meeting-waits');
  await letGo();
  await expect(part(game, 'painted-friend')).toHaveCount(0, LONG);
  await come(game);
  await expect(part(game, 'feeling-question'), 'the question waits all the same').toBeVisible();
  await game.picture('meeting-here', { languages: ['en'] });
});

test('welcome: at the door stands a portrait, and then the friend', async ({ game }) => {
  const letGo = await holdModels(game, /snoozle.*\.glb/);
  await game.open({ as: 'new', stage: true });
  await game.do((g) => {
    g.stores.game.getState().startGuest({ ageBand: 'kid' });
    g.run({ type: 'starter.choose', speciesId: 'snoozle' });
    g.nav.reset('welcome');
  });
  await expect(part(game, 'door-not-today')).toBeVisible(LONG);
  await expect(part(game, 'stands-in')).toBeVisible(LONG);
  await game.picture('door-waits', { languages: ['en'] });
  await letGo();
  await expect(part(game, 'stands-in')).toHaveCount(0, LONG);
  await come(game);
  await game.picture('door-here', { languages: ['en'] });
});

test('the first garden is never empty, and the painted friend can be touched', async ({ game }) => {
  const letGo = await holdModels(game, /snoozle.*\.glb/);
  await game.open({ stage: true });
  await game.do((g) => void g.run({ type: 'starter.choose', speciesId: 'snoozle' }));
  await game.do((g) => g.nav.reset('garden'));
  const uid = Object.keys((await game.state()).player.creatures)[0]!;
  const painted = part(game, `painted-${uid}`);
  await expect(painted).toBeVisible(LONG);
  await game.picture('garden-waits', { languages: ['en'] });
  await painted.click();
  await expect(part(game, 'visit')).toBeVisible();
  await part(game, 'back-to-garden').click();
  await letGo();
  await expect(painted).toHaveCount(0, LONG);
  await come(game);
  await game.picture('garden-here', { languages: ['en'] });
});

test('a phone that saves power gets fewer lights and shadows, and the page says why', async ({ game }) => {
  await game.open({ age: 'adult' });
  await game.do((g) => g.lowPower(true));
  await game.do((g) => g.nav.push('settings'));
  const line = game.page.getByTestId('line-batterySaver').last();
  await line.scrollIntoViewIfNeeded();
  await expect(line).toContainText('Your phone asks for this.');
  await expect(game.page.getByTestId('switch-batterySaver').last()).toHaveAttribute('aria-checked', 'true');
  await game.picture('saves-power');
  await game.do((g) => g.lowPower(false));
  await expect(line).not.toContainText('Your phone asks for this.');
  expect((await game.state()).device.settings.batterySaver, 'nothing of it is written down').toBe(false);
});

test('the page that measures a phone plays every scene and builds three maps', async ({ game }) => {
  test.setTimeout(280_000);
  await game.open({ stage: true });
  await game.do((g) => g.nav.push('gallery', { page: 'speed/2' }));
  await part(game, 'speed-start').click();
  const lines = part(game, 'speed-lines');
  await expect(lines).toContainText('Level afterwards', { timeout: 250_000 });
  for (const what of ['Encounter', 'Garden', 'Cheer-Off', 'Eight friends', 'Globe, walking', 'Map of 2000 m'])
    await expect(lines).toContainText(what);
  await expect(lines).not.toContainText('of 0 above');
  console.log(await lines.innerText());
  await game.picture('speed', { languages: ['en'] });
});
