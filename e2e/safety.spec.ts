/** The rules for each player: one plain sentence for each, and they count at once, also on the other phone. */

import type { SafetySettings } from '@game/core';
import type { Locator } from '@playwright/test';
import { addKid, joinAsGrownUp, pair, signUp } from './support/family.ts';
import type { Game, Size } from './support/game.ts';
import { expect, test } from './support/game.ts';

const at = (game: Game, id: string): Locator => game.page.getByTestId(id).filter({ visible: true });
const touch = (game: Game, id: string): Promise<void> => at(game, id).click();
const isSeen = (game: Game, words: string | RegExp): Promise<void> => expect(game.text(words)).toBeVisible();
const isOn = (game: Game, id: string, on = true): Promise<void> =>
  expect(at(game, `${id}-switch`)).toHaveAttribute('aria-checked', String(on));
const ownRules = async (game: Game): Promise<SafetySettings> => (await game.state()).player.safety;

async function openRules(game: Game, playerId?: string): Promise<void> {
  await game.do((g, id) => {
    g.grownUp('yes');
    g.nav.push('safety', id ? { playerId: id } : undefined);
  }, playerId);
  await game.at('safety');
  await expect(at(game, 'rule-day')).toBeVisible();
}
/** Back, until the page has really gone: two of them on top of each other would answer for one another. */
async function leaveRules(game: Game): Promise<void> {
  await game.do((g) => g.nav.back());
  await expect(at(game, 'safety')).toHaveCount(0);
}
/** Puts a finger on the string of a slider, so far along (0 to 1). */
async function slide(game: Game, id: string, share: number): Promise<void> {
  const string = at(game, `${id}-slider`);
  await string.scrollIntoViewIfNeeded();
  const box = (await string.boundingBox())!;
  const bead = 38;
  await string.click({ position: { x: bead / 2 + share * (box.width - bead), y: box.height / 2 } });
}
/** The page is longer than a phone: brings one part of it to the top before the picture is taken. */
async function show(game: Game, name: string, id: string, also: Size[] = []): Promise<void> {
  await at(game, id).evaluate((part) => part.scrollIntoView({ block: 'center' }));
  await game.picture(name, { also });
}

test('a guest sets the rules, and each one says what it does', async ({ game }) => {
  await game.open({ age: 'adult' });
  await openRules(game);
  await isSeen(game, 'Every change counts at once.');
  await game.picture('guest-1-time', { also: ['small', 'tablet'] });
  // nothing has been changed, so there is nothing to put back
  await expect(at(game, 'rules-usual')).toHaveCount(0);

  await isSeen(game, 'As many outings as you like.');
  await slide(game, 'rule-day', 3 / 16);
  await isSeen(game, 'After 1 h the sun of the globe sets.');
  expect((await ownRules(game)).dailyMinutes).toBe(60);
  await slide(game, 'rule-day', 1);
  await isSeen(game, 'As many outings as you like.');
  expect((await ownRules(game)).dailyMinutes).toBe(0);
  await slide(game, 'rule-outing', 5 / 9);
  await isSeen(game, /Every new outing: 40.min, then the campfire/);
  expect((await ownRules(game)).outingMinutes).toBe(40);

  // a grown-up has no quiet hours at the beginning. The clocks go round, and never meet
  await isSeen(game, 'The globe is awake all day and all night.');
  await touch(game, 'rule-quiet-switch');
  await isSeen(game, /From 8:00.PM to 7:00.AM the globe sleeps/);
  await game.tap('Begin later');
  await game.tap('End earlier');
  await isSeen(game, /From 8:15.PM to 6:45.AM the globe sleeps/);
  expect(await ownRules(game)).toMatchObject({ quietFrom: 1215, quietTo: 405 });
  await show(game, 'guest-2-quiet', 'rule-quiet', ['small']);
  await touch(game, 'rule-quiet-switch');
  await isSeen(game, 'The globe is awake all day and all night.');
  await touch(game, 'rule-quiet-switch');
  await isSeen(game, /From 8:15.PM to 6:45.AM the globe sleeps/);

  await slide(game, 'rule-size', 4 / 26);
  await isSeen(game, /ends after 400.m, about 8 minutes on foot/);
  await game.tap('Friends');
  await isSeen(game, 'after a yes from both families');
  await game.tap(/^Off$/);
  await isSeen(game, 'Nobody trades.');
  await touch(game, 'rule-two-switch');
  expect(await ownRules(game)).toMatchObject({ radiusM: 400, trading: 'off', requireHandshake: true });
  await show(game, 'guest-3-place', 'rule-two', ['small']);

  // the last way to walk stays, and says why
  await touch(game, 'rule-steps-switch');
  await isOn(game, 'rule-steps', false);
  await touch(game, 'rule-stroll-switch');
  await isSeen(game, 'One way to walk always stays on.');
  await isOn(game, 'rule-stroll');
  expect((await ownRules(game)).modes).toEqual({ steps: false, stroll: true, gps: false });
  // without an account there is neither a live map nor money
  await expect(at(game, 'rule-gps')).toHaveCount(0);
  await expect(at(game, 'rule-purchases')).toHaveCount(0);
  await show(game, 'guest-4-last-way', 'rule-gentle', ['small']);

  await touch(game, 'rules-usual');
  await isSeen(game, 'Back to the usual rules for this age?');
  await game.picture('usual', { also: ['small'] });
  await touch(game, 'dialog-yes');
  await expect(at(game, 'rules-usual')).toHaveCount(0);
  expect(await ownRules(game)).toMatchObject({ radiusM: 800, dailyMinutes: 0, quietFrom: 0, quietTo: 0 });
});

test('the page of a child has no live map, and no rule without a limit', async ({ game }) => {
  await game.open({ age: 'little' });
  await openRules(game);
  await expect(at(game, 'rule-gps')).toHaveCount(0);
  await expect(game.page.getByText(/live map/i)).toHaveCount(0);
  await slide(game, 'rule-day', 1);
  await isSeen(game, 'After 4 h the sun of the globe sets.');
  await show(game, 'child-ways', 'rule-gentle', ['small']);
});

test('nobody comes in without a grown-up', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => {
    g.grownUp('no');
    g.nav.push('safety');
  });
  await game.page.waitForTimeout(500);
  expect((await game.state()).screen).toBe('globe');
});

test('two children with different rules, and each phone hears about its own', async ({ game: mum, anotherPhone }) => {
  await mum.open();
  await signUp(mum);
  const big = await addKid(mum, { name: 'Brave Lantern', ageBand: 'kid' });
  const small = await addKid(mum, { name: 'Curious Kite', ageBand: 'little' });
  const phone = await anotherPhone({ age: 'little' });
  await pair(phone, small);

  // it begins with the first child, or with the one that somebody came for
  await openRules(mum);
  await isSeen(mum, /The world of Brave Lantern ends after 800.m/);
  await leaveRules(mum);
  await openRules(mum, small.id);
  await isSeen(mum, /The world of Curious Kite ends after 400.m/);
  await mum.picture('family', { also: ['small', 'tablet'] });

  await slide(mum, 'rule-day', 1 / 15);
  await isSeen(mum, /After 30.min the sun of the globe sets/);
  await slide(mum, 'rule-size', 0);
  await isSeen(mum, /ends after 200.m, about 4 minutes on foot/);
  const hears = async (): Promise<SafetySettings> => {
    await phone.do((g) => g.stores.game.getState().syncNow());
    return ownRules(phone);
  };
  await expect.poll(hears).toMatchObject({ dailyMinutes: 30, radiusM: 200 });

  await touch(mum, `rules-player-${big.id}`);
  await isSeen(mum, /The world of Brave Lantern ends after 800.m/);
  await isSeen(mum, 'After 1 h the sun of the globe sets.');
  await expect(at(mum, 'rule-gps')).toHaveCount(0);

  // the phone of the child: the same page, no question at the door, and nothing to touch
  await phone.do((g) => {
    g.grownUp('no');
    g.nav.push('safety');
  });
  await phone.at('safety');
  await isSeen(phone, 'Your grown-ups decide this. You may ask them.');
  await isSeen(phone, /After 30.min the sun of the globe sets/);
  await expect(phone.page.getByRole('switch')).toHaveCount(0);
  await expect(phone.page.getByRole('slider')).toHaveCount(0);
  await expect(at(phone, 'rule-purchases')).toHaveCount(0);
  await expect(at(phone, 'rule-gps')).toHaveCount(0);
  await phone.picture('on-the-phone-of-a-child', { also: ['small', 'tablet'] });
  await show(phone, 'on-the-phone-of-a-child-ways', 'rule-gentle');
  // without a connection it knows them all the same
  await leaveRules(phone);
  await phone.do((g) => {
    g.offline(true);
    g.nav.push('safety');
  });
  await isSeen(phone, /After 30.min the sun of the globe sets/);
});

test('without a connection nothing pretends to be changed', async ({ game: mum }) => {
  await mum.open();
  await signUp(mum);
  const { id } = await addKid(mum, { name: 'Brave Lantern' });
  await openRules(mum, id);
  await isOn(mum, 'rule-two');
  await mum.do((g) => g.offline(true));
  await touch(mum, 'rule-two-switch');
  await isSeen(mum, 'The postman is asleep.');
  await isOn(mum, 'rule-two');
  await mum.picture('refused');

  await leaveRules(mum);
  await mum.do((g) => g.nav.push('safety'));
  await expect(at(mum, 'rules-problem')).toBeVisible();
  await expect(at(mum, 'rule-day')).toHaveCount(0);
  await mum.picture('offline', { also: ['small', 'tablet'] });
  // it comes by itself when the connection is back
  await mum.do((g) => g.offline(false));
  await isSeen(mum, /The world of Brave Lantern ends after 800.m/);
  await expect(at(mum, 'rules-problem')).toHaveCount(0);
});

test('the live map: for grown-ups, and only when the phone says yes as well', async ({ game: mum, anotherPhone }) => {
  await mum.open();
  await signUp(mum);
  const dad = await anotherPhone();
  await joinAsGrownUp(mum, dad);
  const [mumId, dadId] = await Promise.all([mum, dad].map(async (one) => (await one.state()).session.playerId!));

  await openRules(mum, mumId);
  await mum.do((g) => g.permit('location', 'denied'));
  await touch(mum, 'rule-gps-switch');
  await isSeen(mum, 'The phone says no');
  await mum.picture('live-map-denied', { also: ['small'] });
  await touch(mum, 'dialog-no');
  await isOn(mum, 'rule-gps', false);

  await mum.do((g) => g.permit('location', 'granted'));
  await touch(mum, 'rule-gps-switch');
  await isOn(mum, 'rule-gps');
  // the server has said yes, and this phone knows it for the next walk
  await expect.poll(async () => (await ownRules(mum)).modes.gps).toBe(true);
  await show(mum, 'live-map', 'rule-gps', ['small']);

  // nobody asks this phone for the position of another one
  await mum.do((g) => g.permit('location', 'denied'));
  await touch(mum, `rules-player-${dadId}`);
  await isSeen(mum, 'it asks on the next walk');
  await touch(mum, 'rule-gps-switch');
  await isOn(mum, 'rule-gps');
  await show(mum, 'live-map-of-another', 'rule-gps');
});

test('money: never without a limit, less counts at once, more from tomorrow', async ({ game: mum }) => {
  await mum.open();
  await signUp(mum);
  await openRules(mum);
  await isSeen(mum, 'Nobody can buy anything with real money.');
  await show(mum, 'money-off', 'rule-purchases', ['small']);

  // "not now" leaves the switch where it was
  await touch(mum, 'rule-purchases-switch');
  await isSeen(mum, 'Up to how much a month?');
  await touch(mum, 'dialog-no');
  await isOn(mum, 'rule-purchases', false);

  await touch(mum, 'rule-purchases-switch');
  const dialog = mum.page.getByTestId('dialog');
  await expect(dialog.getByText('US$10', { exact: true })).toBeVisible();
  await mum.picture('money-limit', { also: ['small', 'tablet'] });
  await dialog.getByRole('button', { name: 'More' }).click();
  await expect(dialog.getByText(/From tomorrow, .* Until then the limit is US\$10/)).toBeVisible();
  await mum.picture('money-limit-more', { also: ['small'] });
  await touch(mum, 'dialog-yes');
  await isOn(mum, 'rule-purchases');
  await isSeen(mum, /From tomorrow, .* Until then the limit is US\$10/);
  await show(mum, 'money-on', 'rule-limit', ['small', 'tablet']);
  await expect.poll(() => mum.do((g) => g.stores.session.getState().nextCap?.cents)).toBe(1100);
  await expect.poll(() => ownRules(mum)).toMatchObject({ purchases: 'on', monthlyCapCents: 1000 });

  for (let i = 0; i < 3; i++) await at(mum, 'rules-limit').getByRole('button', { name: 'Less' }).click();
  await expect(at(mum, 'rules-limit')).toHaveText('US$8');
  await expect(mum.page.getByText('From tomorrow')).toHaveCount(0);
  await expect.poll(async () => (await ownRules(mum)).monthlyCapCents).toBe(800);

  await touch(mum, 'rule-purchases-switch');
  await isOn(mum, 'rule-purchases', false);
  await expect(at(mum, 'rule-limit')).toHaveCount(0);
  await expect.poll(async () => (await ownRules(mum)).purchases).toBe('off');
});

test('before the letter is opened, the page says what is missing', async ({ game: mum }) => {
  await mum.open();
  await signUp(mum, { confirmed: false });
  await openRules(mum);
  await touch(mum, 'rule-gps-switch');
  await isSeen(mum, 'Confirm your email address first.');
  await isOn(mum, 'rule-gps', false);
  await touch(mum, 'rule-purchases-switch');
  await isSeen(mum, 'Confirm your email address first.');
  await isOn(mum, 'rule-purchases', false);
  await slide(mum, 'rule-outing', 1);
  await isSeen(mum, /Every new outing: 1.h, then the campfire/);
});
