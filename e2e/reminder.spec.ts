/** One reminder of a walk, for a grown-up who has asked for it, and for nobody else. */
import type { Locator } from '@playwright/test';
import { largeLetters } from './support/evening.ts';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';

const at = (game: Game, id: string): Locator => game.page.getByTestId(id).filter({ visible: true }).last();
const day = (game: Game, id: number): Locator => at(game, `remind-day-${id}`);

async function openTray(game: Game): Promise<void> {
  await game.do((g) => {
    g.grownUp('yes');
    g.nav.push('parents');
  });
  await game.at('parents');
  await at(game, 'remind-row').click();
  await expect(at(game, 'remind-switch')).toBeVisible();
  await game.settled();
}
/** What the phone will show, as local days and hours: "2026-05-31T10:00". */
const planned = (game: Game): Promise<string[]> =>
  game.do((g) => {
    const tz = g.services.clock.tz();
    return g
      .diary()
      .notes.map((note) => new Date(note.at + tz * 60_000).toISOString().slice(0, 16))
      .sort();
  });
const isPlanned = (game: Game, moments: string[]): Promise<void> => expect.poll(() => planned(game)).toEqual(moments);
const isSwitched = (game: Game, on: boolean): Promise<void> =>
  expect(at(game, 'remind-switch')).toHaveAttribute('aria-checked', String(on));
const WEEKENDS = ['2026-05-31T10:00', '2026-06-06T10:00', '2026-06-07T10:00', '2026-06-13T10:00'];

test('a grown-up switches it on, chooses days and an hour, and walks', async ({ game }) => {
  await game.open(); // a Saturday afternoon
  await game.do((g) => {
    g.permit('notes', 'unasked', 'granted');
    g.grownUp('yes');
    g.nav.push('parents');
  });
  await game.at('parents');
  await expect(at(game, 'remind-row')).toHaveAttribute('aria-label', 'Remind me of a walk. Off');
  await at(game, 'remind-row').evaluate((row) => row.scrollIntoView({ block: 'center' }));
  await game.picture('row-off', { also: ['small'] });
  await at(game, 'remind-row').click();
  await isSwitched(game, false);
  await game.settled();
  await expect(at(game, 'remind-hour')).toBeHidden();
  await game.picture('off', { also: ['small'] });
  // nobody was asked for anything until now
  expect(await game.do((g) => g.diary().asked)).toEqual([]);
  expect(await planned(game)).toEqual([]);

  await at(game, 'remind-switch').click();
  await isSwitched(game, true);
  expect(await game.do((g) => g.diary().asked)).toEqual(['notes']);
  await isPlanned(game, WEEKENDS);
  await expect(day(game, 6)).toHaveAttribute('aria-checked', 'true');
  await expect(day(game, 0)).toHaveAttribute('aria-checked', 'true');
  await game.picture('on', { also: ['small', 'tablet'] });

  await game.tap('Later');
  await isPlanned(
    game,
    WEEKENDS.map((moment) => moment.replace('10:00', '10:30')),
  );
  // a third day takes the place of the first one, and a school day has no mornings
  await day(game, 3).click();
  await expect(day(game, 6)).toHaveAttribute('aria-checked', 'false');
  await isPlanned(game, ['2026-05-31T16:00', '2026-06-03T16:00', '2026-06-07T16:00', '2026-06-10T16:00']);
  await expect(game.control('Earlier')).toBeDisabled();
  await game.picture('school-day', { also: ['small'] });
  await day(game, 3).click();
  await day(game, 6).click();
  await isPlanned(
    game,
    WEEKENDS.map((moment) => moment.replace('10:00', '10:30')),
  );
  await game.page.setViewportSize({ width: 320, height: 568 });
  await at(game, 'remind-note').evaluate((note) => note.scrollIntoView({ block: 'center' }));
  await game.picture('below', { languages: ['es'] });
  await game.page.setViewportSize({ width: 390, height: 844 });
  await game.tap('Done');
  await game.at('parents');
  await expect(at(game, 'remind-row')).toHaveAttribute(
    'aria-label',
    /^Remind me of a walk\. Saturday and Sunday, 10:30.AM$/,
  );
  await at(game, 'remind-row').evaluate((row) => row.scrollIntoView({ block: 'center' }));
  await game.picture('row-on', { also: ['small'] });

  // Sunday morning: whoever is out already is not asked to go out
  await game.do(async (g) => {
    g.nav.reset('globe');
    await g.setTime('2026-05-31T09:00');
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
    await g.walk(300);
    g.run({ type: 'outing.end' });
  });
  await isPlanned(game, ['2026-06-06T10:30', '2026-06-07T10:30', '2026-06-13T10:30', '2026-06-14T10:30']);

  // another language is another sentence
  const said = () => game.do((g) => [...new Set(g.diary().notes.map((note) => note.body))]);
  expect(await said()).toEqual(['You asked me to remind you: a little walk together?']);
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await expect.poll(said).toEqual(['Me pediste que te lo recordara: ¿un paseíto en familia?']);
  await game.do((g) => g.stores.device.getState().change({ locale: 'en' }));

  await openTray(game);
  await at(game, 'remind-switch').click();
  await isSwitched(game, false);
  await isPlanned(game, []);
  await expect(at(game, 'remind-hour')).toBeHidden();
});

test('without a day it is off, and the days stay for another choice', async ({ game }) => {
  await game.open();
  await openTray(game);
  await at(game, 'remind-switch').click();
  await isPlanned(game, WEEKENDS);
  await day(game, 6).click();
  await day(game, 0).click();
  await isSwitched(game, false);
  await isPlanned(game, []);
  await game.picture('no-day');
  await day(game, 5).click();
  await isSwitched(game, true);
  await isPlanned(game, ['2026-06-05T16:00', '2026-06-12T16:00', '2026-06-19T16:00', '2026-06-26T16:00']);
});

test('a phone that keeps us quiet says so, and the switch stays off', async ({ game }) => {
  await game.open();
  await game.do((g) => g.permit('notes', 'unasked', 'denied'));
  await openTray(game);
  await expect(at(game, 'remind-quiet')).toBeHidden();
  await at(game, 'remind-switch').click();
  await expect(at(game, 'remind-quiet')).toBeVisible();
  await isSwitched(game, false);
  expect(await planned(game)).toEqual([]);
  expect(await game.do((g) => g.stores.device.getState().settings.reminder)).toBeNull();
  await game.picture('refused', { also: ['small', 'tablet'] });
  await at(game, 'remind-phone').click();
  await expect.poll(() => game.do((g) => g.diary().opened)).toEqual(['settings']);

  await game.do((g) => g.permit('notes', 'granted'));
  await at(game, 'remind-switch').click();
  await isSwitched(game, true);
  await expect(at(game, 'remind-quiet')).toBeHidden();
  await isPlanned(game, WEEKENDS);

  // weeks later somebody has silenced the game in the settings of the phone
  await game.tap('Done');
  await game.do((g) => g.permit('notes', 'denied'));
  await at(game, 'remind-row').click();
  await expect(at(game, 'remind-quiet')).toBeVisible();
  await isSwitched(game, true);
  await game.picture('silenced', { also: ['small'] });
});

test('the phone of a child has no such row, and hears nothing', async ({ game }) => {
  await game.open();
  await openTray(game);
  await at(game, 'remind-switch').click();
  await isPlanned(game, WEEKENDS);
  await game.do((g) => {
    g.nav.reset('globe');
    g.guest({ ageBand: 'kid' });
    g.nav.push('parents');
  });
  await game.at('parents');
  await expect(at(game, 'door-reportToday')).toBeVisible();
  await expect(at(game, 'remind-row')).toBeHidden();
  await isPlanned(game, []);
});

test('it is still there after a night, and large letters fit on the smallest phone', async ({ game }) => {
  await game.open();
  await openTray(game);
  await at(game, 'remind-switch').click();
  await isPlanned(game, WEEKENDS);
  await game.reopen();
  await isPlanned(game, WEEKENDS);
  await game.do((g) => g.stores.device.getState().change({ locale: 'es', bigButtons: true, calmMotion: true }));
  await openTray(game);
  await isSwitched(game, true);
  await largeLetters(game);
  await game.picture('large', { languages: ['es'], also: ['small'] });
  await game.page.setViewportSize({ width: 320, height: 568 });
  await at(game, 'remind-note').scrollIntoViewIfNeeded();
  await game.picture('large-below', { languages: ['es'] });
});
