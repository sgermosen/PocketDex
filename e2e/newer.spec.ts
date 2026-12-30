/** A newer app is in the store, or this one is too old for our server: who hears of it and where, and that nothing gets lost. */
import type { FamilyReport, LiveConfig } from '@game/core';
import type { Locator } from '@playwright/test';
import { addKid, inRealTime, pair, signUp } from './support/family.ts';
import type { Game } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';

const at = (game: Game, id: string): Locator => game.page.getByTestId(id).filter({ visible: true }).last();
/** Longer than Wick waits for a quiet moment (QUIET_MS in apps/mobile/src/nav/newer.ts). */
const LONGER = 7_500;
const ABOUT_IT = /1\.3\.0|newer Mirabrilla|app store/;

/** What the operators have written down in the console, Live → Versions. Before the app starts: it asks at its start and once an hour. */
const written = (game: Game, android: NonNullable<LiveConfig['apps']['android']>): Promise<unknown> =>
  game.page.route('**/v1/live', async (route) => {
    const response = await route.fetch();
    const { live } = (await response.json()) as { live: LiveConfig };
    // a phone only looks at settings with another number
    await route.fulfill({ response, json: { live: { ...live, version: live.version + 1, apps: { android } } } });
  });
/** The app that is on this phone. */
const install = (game: Game, version: string): Promise<void> =>
  game.do((g, version) => g.room({ phone: 'android', version }), version);

/** Our server refuses this app from now on, as in apps/server/test/http/versions.test.ts. Never what protects a child, and never what was paid. */
const REFUSED = /\/v1\/(player|family\/report|friends|gifts|trades)\b/;
const refuse = (game: Game): Promise<unknown> =>
  game.page.route(REFUSED, (route) =>
    route.fulfill({ status: 426, json: { error: 'outdated', message: 'This app is too old' } }),
  );
/** The phone has something to ask, and hears the no. */
async function hears(game: Game): Promise<void> {
  await game.do((g) =>
    g.stores.game
      .getState()
      .syncNow()
      .catch(() => undefined),
  );
  await expect.poll(async () => (await game.state()).sync).toBe('outdated');
}

async function goIn(game: Game): Promise<void> {
  await game.do((g) => {
    g.grownUp('yes');
    g.nav.push('parents');
  });
  await game.at('parents');
}
const comeBack = (game: Game): Promise<void> => game.do((g) => g.nav.reset('globe'));
async function isSilent(game: Game): Promise<void> {
  await game.at('globe');
  await game.page.waitForTimeout(LONGER);
  await expect(game.page.getByTestId('dialog')).toHaveCount(0);
}
const opened = (game: Game): Promise<string[]> => game.do((g) => g.diary().opened);

test('a newer one is in the store: one quiet line for the grown-ups, and a child sees nothing', async ({ game }) => {
  // even far below the limit: a guest does not need our server, so for a guest no app is too old
  await written(game, { newest: '1.3.0', oldest: '1.3.0' });
  await game.open({ age: 'kid' });
  await install(game, '1.2.0');
  await isSilent(game);
  for (const place of ['garden', 'album', 'saga', 'family', 'globe'] as const) {
    await game.do((g, place) => g.nav.reset(place), place);
    await game.at(place);
    await game.settled();
    await expect(game.text(ABOUT_IT), place).toHaveCount(0);
  }

  await goIn(game);
  const row = at(game, 'newer-row');
  await expect(at(game, 'too-old')).toHaveCount(0);
  await expect(row).toHaveAttribute(
    'aria-label',
    'Version 1.3.0 is in the app store. The one on this phone works as well.',
  );
  for (const size of ['small', 'tablet', 'phone'] as const) {
    await game.page.setViewportSize(SIZES[size]);
    await row.scrollIntoViewIfNeeded();
    await game.picture(`in-the-store-${size}`);
  }
  await row.click();
  await expect.poll(() => opened(game)).toEqual(['https://example.com/the-app-store']);

  // the update
  await install(game, '1.3.0');
  await comeBack(game);
  await goIn(game);
  await expect(at(game, 'door-privacy')).toBeVisible();
  await expect(game.text(ABOUT_IT)).toHaveCount(0);
});

test('the app of a child is too old: the walk goes on, Wick says it at home, and everything arrives after the update', async ({
  game: mum,
  anotherPhone,
}) => {
  await mum.open();
  await signUp(mum);
  const leo = await addKid(mum, { name: 'Brave Lantern' });
  const kid = await anotherPhone({ age: 'kid' });
  await pair(kid, leo);
  await written(kid, { newest: '1.3.0', oldest: '1.3.0' });
  await kid.reopen();
  await install(kid, '1.2.0');
  const dialog = kid.page.getByTestId('dialog');

  // on the way: nobody in the park can install anything
  await kid.do((g) => g.run({ type: 'outing.start', together: true }));
  await kid.at('globe');
  await refuse(kid);
  await kid.do(async (g) => {
    await g.move('steps');
    await g.walk(200);
  });
  await hears(kid);
  await isSilent(kid);
  const { meters } = (await kid.state()).player.day;
  expect(meters).toBeGreaterThan(150);

  // at home, and only once
  await kid.do((g) => g.run({ type: 'outing.end' }));
  await comeBack(kid);
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('There is a newer Mirabrilla!');
  await expect(dialog).toContainText('Show this to your grown-up.');
  await kid.picture('notice', { languages: ['en'], also: ['small', 'tablet'] });
  // the way to the store is for a grown-up, and leads back to the same question
  await kid.do((g) => g.grownUp('no'));
  await at(kid, 'dialog-link').click();
  await kid.page.waitForTimeout(500);
  expect(await opened(kid)).toEqual([]);
  await kid.do((g) => g.grownUp('yes'));
  await at(kid, 'dialog-link').click();
  await expect.poll(() => opened(kid)).toEqual(['https://example.com/the-app-store']);
  await at(kid, 'dialog-yes').click();
  await expect(dialog).toHaveCount(0);
  await isSilent(kid);

  // the next start, in Spanish and for eyes that need large letters
  await kid.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await kid.reopen();
  await install(kid, '1.2.0');
  await expect(dialog).toBeVisible();
  await kid.picture('notice', { languages: ['es'], also: ['small', 'tablet'] });
  await kid.page.setViewportSize(SIZES.small);
  await kid.do((g) => g.letters(2));
  await kid.picture('notice-large-letters', { languages: ['es'] });
  await kid.do((g) => g.letters(1));
  await kid.page.setViewportSize(SIZES.phone);
  await at(kid, 'dialog-yes').click();
  await expect(dialog).toHaveCount(0);

  // in the room of the grown-ups it stands first
  await goIn(kid);
  await expect(at(kid, 'too-old')).toContainText('1.3.0');
  await expect(at(kid, 'newer-row')).toHaveCount(0);
  await kid.picture('too-old', { also: ['small', 'tablet'] });
  await at(kid, 'too-old-to-the-store').click();
  await expect.poll(() => opened(kid)).toEqual(['https://example.com/the-app-store']);

  // a grown-up has read it: some phones never get a newer app, and nobody shall hear of it at every start
  await kid.reopen();
  await install(kid, '1.2.0');
  await hears(kid);
  await isSilent(kid);

  // the update
  await kid.page.unroute(REFUSED);
  await kid.reopen();
  await install(kid, '1.3.0');
  await expect.poll(async () => (await kid.state()).sync).toBe('synced');
  const { members } = (await mum.do((g) =>
    g.services.net.call('GET /v1/family/report', { query: { days: '7' } }),
  )) as FamilyReport;
  const day = members.find(({ playerId }) => playerId === leo.id)!.days.at(-1)!;
  expect(day.meters).toBeGreaterThanOrEqual(Math.floor(meters));
});

test('somebody of the family has a newer app, and none is in the store of this phone yet: nobody is sent there in vain', async ({
  game,
}) => {
  await game.open();
  await signUp(game);
  await addKid(game, { name: 'Brave Lantern' });
  await refuse(game);
  await hears(game);
  await isSilent(game);

  await goIn(game);
  await expect(at(game, 'too-old')).toContainText('This phone needs a newer Mirabrilla');
  // one reason is enough
  await expect(at(game, 'no-numbers')).toHaveCount(0);
  await game.picture('needed', { also: ['small', 'tablet'] });
  await at(game, 'door-report').click();
  await game.at('report');
  await expect(at(game, 'no-numbers')).toContainText('The numbers come with the newer Mirabrilla.');
  await expect(at(game, 'no-numbers').getByRole('button')).toHaveCount(0);
  await game.picture('report');

  // what needs our server says why it does not work, wherever somebody tries
  await game.do((g) => g.nav.reset('family'));
  await game.do((g) => g.nav.push('friends'));
  await game.at('friends');
  await expect(game.text('This needs a newer Mirabrilla.')).toBeVisible();
  await game.picture('friends', { also: ['small'] });

  // a new start brings everything back as soon as the server understands this app again
  await game.page.unroute(REFUSED);
  await game.reopen();
  await inRealTime(game);
  await expect.poll(async () => (await game.state()).sync).toBe('synced');
  await goIn(game);
  await expect(at(game, 'too-old')).toHaveCount(0);
});
