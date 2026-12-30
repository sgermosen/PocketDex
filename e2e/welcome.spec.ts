/**
 * The first five minutes, from the dark attic to the door. Nobody types a word, and the phone asks for nothing. Everything is done
 * without the 3D picture; the last tests look at it.
 */
import { content } from '@game/content';
import type { AgeBand, SpeciesId } from '@game/core';
import { charmEffect, ELEMENTS, SOFT_SPOTS } from '@game/core';
import type { Locator } from '@playwright/test';
import { complaints, THUMB, torn, unreachable } from './support/friendly.ts';
import type { Game, Size } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { drawRibbon, takeTime } from './support/meet.ts';
import { listen as withEars } from './support/voice.ts';

const known = (id: SpeciesId) => content.speciesById.get(id)!;
const part = (game: Game, id: string): Locator => game.page.getByTestId(id).filter({ visible: true });
const beat = (game: Game, number: number): Locator => part(game, `beat-${number}`);
const player = async (game: Game) => (await game.state()).player;
const heard = async (game: Game): Promise<string[]> => (await game.do((g) => g.diary())).sounds;
/** The charm that this one needs. It glows. */
const softCharm = (id: SpeciesId) => SOFT_SPOTS[known(id).element][0].needs;

/** Beat 1: spark, spark, flame. */
async function wake(game: Game): Promise<void> {
  for (let touches = 0; touches < 3; touches++) await part(game, 'wake').click();
  await part(game, 'welcome-next').click();
}
/** Beats 2 and 3, without changing anything about the keeper. */
async function become(game: Game, age: AgeBand): Promise<void> {
  await part(game, `age-${age}`).click();
  await part(game, 'keeper-done').click();
}
/** Beat 4. Its arrow never holds still. */
async function listen(game: Game): Promise<void> {
  await expect(beat(game, 4)).toBeVisible();
  while (await beat(game, 4).isVisible()) {
    await part(game, 'story-next').click({ force: true });
    await game.page.waitForTimeout(200);
  }
}
/** Beat 5. */
async function choose(game: Game, id: SpeciesId): Promise<void> {
  await part(game, `friend-${id}`).click();
  await part(game, 'friends-come').click();
}
/** The charm that helps never lies still. A tap would wait for that forever, but what has just come hears nobody for a blink. */
async function give(game: Game, id: SpeciesId): Promise<void> {
  await expect(part(game, 'charm-table')).toBeVisible();
  await expect(game.page.getByTestId('first-moments')).toHaveCount(0);
  await part(game, `charm-${softCharm(id)}`).click({ force: true });
}
/** Beat 6, up to the ribbon. */
async function comfort(game: Game, id: SpeciesId): Promise<void> {
  await part(game, `feeling-${known(id).mood}`).click();
  await give(game, id);
  await part(game, 'game-enough').click({ timeout: 40_000 });
  await expect(part(game, 'ribbon-glass')).toBeVisible({ timeout: 20_000 });
}
/** Beat 6, from the ribbon to the first page of the album. */
async function tie(game: Game, id: SpeciesId): Promise<void> {
  await drawRibbon(game, known(id).seal);
  await expect(part(game, 'first-page')).toBeVisible({ timeout: 20_000 });
}
/** Nobody can draw around somebody who hops or turns away. It may breathe. */
async function standsStill(game: Game): Promise<void> {
  const friend = part(game, 'painted-friend').locator('> *').first();
  // until it has come to its place
  await game.page.waitForTimeout(1_500);
  const widths: number[] = [];
  for (let looks = 0; looks < 25; looks++) {
    widths.push((await friend.boundingBox())!.width);
    await game.page.waitForTimeout(200);
  }
  expect(Math.max(...widths) / Math.min(...widths)).toBeLessThan(1.06);
}
/** Children touch everything twice, and so does a hand that trembles. The second touch was meant for what was there before. */
async function twice({ page }: Game, where: Locator): Promise<void> {
  await where.click({ trial: true });
  const { x, y, width, height } = (await where.boundingBox())!;
  await page.mouse.click(x + width / 2, y + height / 2);
  await page.waitForTimeout(140);
  await page.mouse.click(x + width / 2, y + height / 2);
  await page.waitForTimeout(500);
}
/** A game ends in the middle of its touches, and the fingers of a child go on for a while. */
async function drumOn({ page }: Game, where: Locator): Promise<void> {
  await where.click({ trial: true });
  const { x, y, width, height } = (await where.boundingBox())!;
  const began = Date.now();
  while (Date.now() - began < 900) {
    await page.mouse.click(x + width / 2, y + height / 2);
    await page.waitForTimeout(120);
  }
}
/** Where somebody is who does not go for a walk: in the garden, as soon as this build has one. */
const atHome = (game: Game): Promise<void> =>
  expect.poll(async () => (await game.state()).screen).toMatch(/^(garden|globe)$/);

test('a small child and a grown-up, from the dark attic to the two thumbs', async ({ game }) => {
  test.setTimeout(120_000);
  const spoken = await withEars(game);
  await game.open({ as: 'new' });
  await expect(beat(game, 1)).toBeVisible();
  expect((await game.do((g) => g.diary())).music.filter(Boolean)).toEqual([]);
  await wake(game);
  await part(game, 'age-little').click();
  // whoever cannot read hears everything from now on
  expect((await game.state()).device.settings.readAloud).toBe(true);

  await part(game, 'keeper-surprise').click();
  await part(game, 'keeper-rename').click();
  const name = (await part(game, 'keeper-name').getAttribute('aria-label'))!;
  await part(game, 'keeper-done').click();
  const { profile } = await player(game);
  expect(name).toBe(`Your name in the game: ${profile.nickname}`);
  expect(profile.avatar).toMatchObject({ body: 'small', aid: 'none' });

  await listen(game);
  await choose(game, 'plumpo');
  await comfort(game, 'plumpo');
  // so far it was only a rehearsal
  expect((await player(game)).creatures).toEqual({});
  await tie(game, 'plumpo');
  await expect.poll(() => heard(game)).toContain('new-page');
  await part(game, 'meeting-talked').click();
  await expect(game.text('Plumpo heard every word.')).toBeVisible();
  await part(game, 'meeting-go-on').click();

  await part(game, 'door-lets-go').click({ timeout: 20_000 });
  await game.at('handshake');
  await expect(game.text(/Two thumbs, please/)).toBeVisible();
  const { moment, askTogether } = known('plumpo');
  expect(await spoken()).toEqual(
    expect.arrayContaining([
      profile.nickname,
      expect.stringContaining('How does it feel?'),
      'Plumpo comes with you!',
      `${moment} ${askTogether}`,
      'Plumpo heard every word.',
      'Eyes up. Hand in hand at the street. Stand still to play.',
      'Shall we go for a walk?',
    ]),
  );
  const { player: now, world } = await game.state();
  expect(now.creatures[now.buddy!]).toMatchObject({ speciesId: 'plumpo', origin: 'starter' });
  expect(now.album.plumpo).toMatchObject({ talked: true });
  expect(now.flags).toMatchObject({ onboarded: 1 });
  // no step was counted, and nobody was asked whether that is allowed
  expect(world.sensors).toBe('idle');

  const big = ['wick-wakes', 'feeling-right', 'soft-spot', 'mist-thins', 'mist-clears', 'true-colours', 'new-page'];
  expect((await heard(game)).filter((one) => big.includes(one))).toEqual(big);
  // the way back leads home, and never into the attic again
  await game.do((g) => g.nav.back());
  await game.at('globe');
});

test('late in the evening nobody is asked for a walk', async ({ game }) => {
  test.setTimeout(120_000);
  await game.open({ as: 'new', at: '2026-05-30T21:00' });
  await wake(game);
  await become(game, 'kid');
  await listen(game);
  await choose(game, 'snoozle');
  await comfort(game, 'snoozle');
  await tie(game, 'snoozle');
  // nobody has to talk about it
  await part(game, 'meeting-go-on').click();
  await expect(part(game, 'door-good-night')).toBeVisible();
  await expect(part(game, 'door-lets-go')).toHaveCount(0);
  await expect(part(game, 'door-not-today')).toHaveCount(0);
  await part(game, 'door-good-night').click();
  await atHome(game);
  const now = await player(game);
  expect(now.album.snoozle).toMatchObject({ purified: 1 });
  expect(now.album.snoozle?.talked).toBeFalsy();
  expect(now.flags).toMatchObject({ onboarded: 1 });
});

test('a child at the door before breakfast is not sent to bed, and at eight in the evening nobody goes for a walk', async ({
  game,
}) => {
  await game.open({ as: 'new', at: '2026-05-30T06:30' });
  await game.do((g) => {
    g.stores.game.getState().startGuest({ ageBand: 'kid' });
    g.run({ type: 'starter.choose', speciesId: 'plumpo' });
    g.nav.reset('welcome');
  });
  await expect(part(game, 'door-garden')).toBeVisible({ timeout: 15_000 });
  await expect(game.text('It is very early. The globe is still asleep.')).toBeVisible();
  await expect(part(game, 'door-good-night')).toHaveCount(0);
  await expect(part(game, 'door-lets-go')).toHaveCount(0);

  // the clock of a new page begins in the afternoon
  await game.reopen();
  await expect(part(game, 'door-lets-go')).toBeVisible({ timeout: 15_000 });
  // it strikes eight while they look for their shoes
  await game.do((g) => g.setTime('2026-05-30T20:00'));
  await part(game, 'door-lets-go').click();
  await expect(part(game, 'door-good-night')).toBeVisible();
  await game.at('welcome');
});

test('while the moon covers the sun nobody at the door says "Eyes up", and when it is over the door asks as always', async ({
  game,
}) => {
  await game.open({ as: 'new', at: '2027-08-02T10:00+02:00' });
  await game.do((g) => {
    g.stores.game.getState().startGuest({ ageBand: 'kid' });
    g.run({ type: 'starter.choose', speciesId: 'plumpo' });
    g.nav.reset('welcome');
  });
  await expect(part(game, 'door-garden')).toBeVisible({ timeout: 15_000 });
  await expect(game.text(/^Today the moon covers the sun/)).toBeVisible();
  await expect(game.text('Eyes up.')).toHaveCount(0);
  await expect(part(game, 'door-lets-go')).toHaveCount(0);
  await expect(game.page.getByTestId('wings')).toHaveCount(0);
  await game.picture('7-eclipse', { also: ['small', 'tablet'] });

  // the door looks again as soon as somebody comes back to it
  await game.do((g) => g.nav.push('legal', { text: 'before-the-first-walk' }));
  await game.at('legal');
  await game.do((g) => {
    g.setTime('2027-08-02T14:45+02:00');
    g.nav.back();
  });
  await expect(part(game, 'door-lets-go')).toBeVisible({ timeout: 15_000 });
  await expect(game.text('Eyes up.')).toBeVisible();
});

test('a grown-up plays in Spanish, tries the other answers first and stays at home today', async ({ game }) => {
  test.setTimeout(120_000);
  await game.open({ as: 'new' });
  await part(game, 'welcome-language').click();
  await game.tap('Español');
  await expect(part(game, 'wake')).toHaveAttribute('aria-label', 'Despierta la luz');
  await wake(game);
  await expect(game.text('Soy Wick. ¿Y quién juega?')).toBeVisible();
  await become(game, 'adult');
  await listen(game);
  await choose(game, 'fortling');

  const { mood, element } = known('fortling');
  await expect(part(game, 'feeling-question')).toBeVisible();
  for (const face of await part(game, 'feeling-question').getByRole('button').all()) {
    if ((await face.getAttribute('data-testid')) === `feeling-${mood}`) continue;
    await face.click();
    break;
  }
  // Wick says what the body does, and nobody says "wrong"
  await expect(game.text(/^Mira para otro lado/)).toBeVisible();
  await part(game, `feeling-${mood}`).click();

  // the charms come one after the other, and whoever counts at once finds none
  await expect(part(game, 'charm-table').getByRole('button').filter({ visible: true })).toHaveCount(3);
  for (const charm of ELEMENTS.filter((one) => charmEffect(one, element) === 'plain')) {
    if (!(await part(game, `charm-${charm}`).count())) continue;
    await part(game, `charm-${charm}`).click();
    break;
  }
  await expect(game.text('Eso le gusta. Mira, uno de ellos brilla.')).toBeVisible();
  await give(game, 'fortling');
  await part(game, 'game-enough').click({ timeout: 30_000 });
  await expect(part(game, 'ribbon-glass')).toBeVisible({ timeout: 20_000 });
  await standsStill(game);
  await tie(game, 'fortling');
  await part(game, 'meeting-go-on').click();

  await expect(game.text('¿Damos un paseo?')).toBeVisible({ timeout: 15_000 });
  await game.tap('Hoy no');
  await atHome(game);
  const { player: now, device } = await game.state();
  expect(device.settings).toMatchObject({ locale: 'es', readAloud: false });
  expect(now.profile).toMatchObject({ ageBand: 'adult', avatar: { body: 'tall' } });
  expect(now.outing).toBeNull();
});

test('whoever closes the game goes on where it was', async ({ game }) => {
  test.setTimeout(150_000);
  await game.open({ as: 'new' });
  await wake(game);
  await part(game, 'age-adult').click();
  await expect(beat(game, 3)).toBeVisible();
  await game.reopen();
  await expect(beat(game, 3)).toBeVisible();
  await part(game, 'keeper-done').click();
  await expect(beat(game, 4)).toBeVisible();
  await game.reopen();
  await listen(game);
  await expect(beat(game, 5)).toBeVisible();
  await game.reopen();
  await choose(game, 'plumpo');
  await expect(beat(game, 6)).toBeVisible();
  // nothing has really happened yet, so somebody may choose again
  await game.reopen();
  await expect(beat(game, 5)).toBeVisible();
  await choose(game, 'snoozle');
  await comfort(game, 'snoozle');
  await drawRibbon(game, known('snoozle').seal);
  // in the middle of the big moment: the friend is there, whatever happens
  await expect.poll(async () => Object.keys((await player(game)).creatures)).toHaveLength(1);
  await game.reopen();
  await expect(beat(game, 7)).toBeVisible();
  await game.reopen();
  await part(game, 'door-lets-go').click({ timeout: 15_000 });
  await game.at('handshake');
  await game.reopen();
  await game.at('globe');
});

test('somebody who said another age goes back, and loses nothing', async ({ game }) => {
  await game.open({ as: 'new' });
  await wake(game);
  await part(game, 'age-little').click();
  // whoever cannot read sees at once what can be changed, and that there are more faces than these: the next one looks in at the edge
  const tabs = game.page.getByTestId('look-picker').getByRole('tab');
  await expect(tabs).toHaveCount(6);
  for (const tab of await tabs.all()) await expect(tab).toBeInViewport({ ratio: 1 });
  const next = game.page.getByTestId('look-picker').getByRole('radio').nth(4);
  await expect(next).toBeInViewport({ ratio: 0.4 });
  await expect(next).not.toBeInViewport({ ratio: 0.95 });
  await part(game, 'look-hair').click();
  await part(game, 'look-hair-puffs').click();
  await part(game, 'keeper-rename').click();
  const name = (await part(game, 'keeper-name').getAttribute('aria-label'))!;
  const { id } = await player(game);

  await part(game, 'welcome-back').click();
  await expect(part(game, 'age-little')).toBeVisible();
  // the gesture of the phone does the same as the button
  await game.do((g) => g.nav.back());
  await expect(beat(game, 1)).toBeVisible();
  await expect(part(game, 'wake')).toHaveCount(0);
  await part(game, 'welcome-next').click();
  await part(game, 'age-tween').click();
  const { player: now, device } = await game.state();
  expect(now).toMatchObject({ id, profile: { ageBand: 'tween' } });
  expect(device.settings.readAloud).toBe(false);

  await expect(part(game, 'keeper-name')).toHaveAttribute('aria-label', name);
  await part(game, 'keeper-done').click();
  expect((await player(game)).profile.avatar).toMatchObject({ hair: 'puffs', body: 'medium' });
  await listen(game);
  await part(game, 'friend-snoozle').click();
  await part(game, 'welcome-back').click();
  // a story that was heard once can be left at any time
  await part(game, 'story-skip').click();
  await choose(game, 'fortling');
  await expect(part(game, 'feeling-question')).toBeVisible();
  await part(game, 'welcome-back').click();
  await expect(beat(game, 5)).toBeVisible();
  await expect(part(game, 'friend-fortling')).toHaveAttribute('aria-checked', 'true');
  await expect(part(game, 'friends-come')).toBeVisible();
  await expect(game.text(known('fortling').moment)).toBeVisible();
});

test('a finger that touches everything twice opens nothing and misses nothing', async ({ game }) => {
  test.setTimeout(120_000);
  await game.open({ as: 'new' });
  for (let touches = 0; touches < 3; touches++) await part(game, 'wake').click();
  await twice(game, part(game, 'welcome-next'));
  // the page about privacy lies where the button was
  await game.at('welcome');
  await twice(game, part(game, 'age-adult'));
  await expect(part(game, 'look-skin')).toHaveAttribute('aria-selected', 'true');
  await twice(game, part(game, 'keeper-done'));
  await expect(game.page.getByText(content.realms[0]!.intro[0]!.text)).toBeVisible();
  await listen(game);

  await part(game, 'friend-plumpo').click();
  await twice(game, part(game, 'friends-come'));
  await part(game, `feeling-${known('plumpo').mood}`).click();
  await give(game, 'plumpo');
  await drumOn(game, part(game, 'game-enough'));
  // what helped, and why
  await expect(part(game, 'meeting-because')).toBeVisible();
  await expect(part(game, 'ribbon-glass')).toBeVisible({ timeout: 20_000 });
  await drawRibbon(game, known('plumpo').seal);
  // whoever cannot stop touching sees who comes along all the same
  const { width, height } = game.page.viewportSize()!;
  const touchUntil = (there: Locator): Promise<void> =>
    expect(async () => {
      await game.page.mouse.click(width / 2, height - 60);
      expect(await there.isVisible()).toBe(true);
    }).toPass({ intervals: [140], timeout: 20_000 });
  const joined = game.text('Plumpo comes with you!');
  await touchUntil(joined);
  // a screen reader says only the label of a button, not what stands inside of it
  expect(await joined.evaluate((words) => words.closest('[role=button], button') === null)).toBe(true);
  // nobody can turn back to the first page of the album
  await touchUntil(part(game, 'first-page'));
  await game.page.mouse.click(width / 2, height - 60);
  await expect(part(game, 'first-page')).toBeVisible();
  await game.page.waitForTimeout(500);
  await twice(game, part(game, 'meeting-go-on'));
  await expect(part(game, 'door')).toBeVisible();
  await game.at('welcome');
});

test('nothing floats: the keeper is as tall as somebody says, and stands on the table like the lantern and the globe', async ({
  game,
}) => {
  const box = async (id: string) => (await part(game, id).boundingBox())!;
  const foot = async (id: string): Promise<number> => {
    const { y, height } = await box(id);
    return y + height;
  };
  /** The edge of the table is behind what stands on it, and never far below or above its foot. */
  const onTheTable = async (id: string, sizes: Size[] = ['small', 'phone', 'tablet']): Promise<void> => {
    for (const size of sizes) {
      await game.page.setViewportSize(SIZES[size]);
      await expect(async () => {
        const [edge, stands] = [(await box('attic-table')).y, await foot(id)];
        expect(edge, `${id}, ${size}`).toBeLessThan(stands - 12);
        expect(edge, `${id}, ${size}`).toBeGreaterThan(stands - SIZES[size].height / 3);
      }).toPass({ timeout: 15_000 });
    }
    await game.page.setViewportSize(SIZES.phone);
  };
  await game.open({ as: 'new' });
  await onTheTable('lantern-drawn');
  await wake(game);
  // four cards leave no room for the lantern on the smallest phone
  await onTheTable('lantern-drawn', ['phone', 'tablet']);
  await part(game, 'age-little').click();
  await onTheTable('keeper-drawn');
  // the window has had three sizes a moment ago: only a picture at rest can be compared
  await game.settled();
  const small = await box('keeper-drawn');
  await part(game, 'look-body').click();
  await part(game, 'look-body-tall').click();
  await expect.poll(async () => (await box('keeper-drawn')).height).toBeGreaterThan(small.height * 1.25);
  await expect.poll(() => foot('keeper-drawn')).toBeCloseTo(small.y + small.height, 0);
  await part(game, 'keeper-done').click();
  await onTheTable('shelf-globe');
  await listen(game);
  await onTheTable('lantern-drawn');
});

/** How many things are drawn over it. A finger may go through all of them, an eye does not. */
const above = (where: Locator): Promise<number> =>
  where.evaluate((button) => {
    const solid = document.createElement('style');
    solid.textContent = '* { pointer-events: auto !important }';
    document.head.append(solid);
    const { x, y, width, height } = button.getBoundingClientRect();
    const pile = document.elementsFromPoint(x + width / 2, y + height / 2);
    solid.remove();
    return pile.findIndex((one) => button.contains(one));
  });

test('the way back never moves and nothing hides it, not even on a tablet or in a game', async ({ game }) => {
  await game.open({ as: 'new', size: 'tablet' });
  const places: Array<{ x: number; y: number }> = [];
  const look = async (): Promise<void> => {
    const { x, y } = (await part(game, 'welcome-back').boundingBox())!;
    places.push({ x: Math.round(x), y: Math.round(y) });
  };
  await wake(game);
  await look();
  await part(game, 'age-kid').click();
  await expect(beat(game, 3)).toBeVisible();
  await look();
  await part(game, 'keeper-done').click();
  await expect(part(game, 'story-next')).toBeVisible();
  await look();
  await listen(game);
  await look();
  await choose(game, 'fortling');
  await expect(part(game, 'feeling-question')).toBeVisible({ timeout: 20_000 });
  await expect(game.page.getByTestId('first-moments')).toHaveCount(0);
  await look();
  const over = await above(part(game, 'welcome-back'));
  await part(game, 'feeling-shy').click();
  await give(game, 'fortling');
  // somebody shy hides in a Mist that fills the whole screen
  await expect(game.text(/Rest a finger here/)).toBeVisible({ timeout: 15_000 });
  await look();
  // the table of the charms may still be fading away
  await expect.poll(() => above(part(game, 'welcome-back')), { message: 'no game lies over it' }).toBe(over);
  expect(places).toEqual(places.map(() => places[0]));
  await part(game, 'welcome-back').click();
  await expect(beat(game, 5)).toBeVisible();
});

test('a careful grown-up reads first, and comes back to the same place', async ({ game }) => {
  await game.open({ as: 'new' });
  await wake(game);
  // nobody plays on this phone yet, and both ways are open all the same: the second one asks for a grown-up first
  await game.do((g) => g.grownUp('yes'));
  for (const [button, screen] of [
    ['welcome-privacy', 'legal'],
    ['welcome-join', 'joinFamily'],
  ] as const) {
    await part(game, button).click();
    await game.at(screen);
    await game.do((g) => g.nav.back());
    await game.at('welcome');
    await expect(part(game, 'age-kid')).toBeVisible();
  }
  await become(game, 'kid');
  await expect(beat(game, 4)).toBeVisible();

  await game.do((g) => g.run({ type: 'starter.choose', speciesId: 'plumpo' }));
  await game.reopen();
  await expect(part(game, 'door-lets-go')).toBeVisible({ timeout: 15_000 });
  await part(game, 'door-read').click();
  await game.at('legal');
  // it was a long text, and now it is late
  await game.do((g) => g.setTime('2026-05-30T21:00'));
  await game.do((g) => g.nav.back());
  await expect(part(game, 'door-good-night')).toBeVisible();
  await expect(part(game, 'door-lets-go')).toHaveCount(0);
});

test('the light wakes up for every hand', async ({ game }) => {
  const asleep = async (): Promise<void> => {
    await game.do((g) => g.stores.game.getState().forget());
    await game.page.reload();
    await expect(part(game, 'wake')).toBeVisible();
  };
  await game.open({ as: 'new' });
  await expect(game.text('Wake the light')).toBeVisible({ timeout: 8_000 });
  const box = (await part(game, 'wake').boundingBox())!;
  const { mouse } = game.page;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await mouse.move(x, y);
  await mouse.down();
  for (let i = 1; i <= 16; i++) await mouse.move(x + (i % 2 ? 50 : -50), y, { steps: 4 });
  await mouse.up();
  await expect(part(game, 'welcome-next')).toBeVisible();

  // a small child does not aim: the dark beside the lantern makes sparks as well
  await asleep();
  const [right, bottom] = [box.width - 24, box.height - 24];
  for (const position of [
    { x: 24, y: 24 },
    { x: right, y: 24 },
    { x: 24, y: bottom },
  ])
    await part(game, 'wake').click({ position });
  await expect(part(game, 'welcome-next')).toBeVisible();

  // a screen reader activates it, without any finger on it. One time is enough
  await asleep();
  await part(game, 'wake').dispatchEvent('click');
  await expect(part(game, 'welcome-next')).toBeVisible();
});

test('a phone that never tells how large something is shows every picture all the same, and the ribbon can be tied', async ({
  game,
}) => {
  test.setTimeout(120_000);
  // an Android phone loses this when an animation moves something in the same moment
  await game.page.addInitScript(() => {
    ResizeObserver.prototype.observe = () => undefined;
  });
  // what still waits for its size is there, but nobody sees it
  const isSeen = (where: Locator) =>
    expect.poll(() => where.evaluate((node) => node.checkVisibility({ opacityProperty: true }))).toBe(true);
  await game.open({ as: 'new' });
  await expect(game.text('Wake the light')).toBeVisible({ timeout: 8_000 });
  await isSeen(part(game, 'lantern-drawn'));
  await wake(game);
  await part(game, 'age-kid').click();
  await isSeen(part(game, 'keeper-drawn'));
  await isSeen(part(game, 'look-picker').getByRole('radio').first());
  await part(game, 'keeper-done').click();
  await listen(game);
  await choose(game, 'plumpo');
  await comfort(game, 'plumpo');
  await tie(game, 'plumpo');
});

test('with big buttons, calm motion and the left hand, on the smallest phone', async ({ game }) => {
  test.setTimeout(150_000);
  await game.open({ as: 'new', size: 'small' });
  await game.do((g) =>
    g.stores.device.getState().change({ bigButtons: true, calmMotion: true, leftHanded: true, readAloud: true }),
  );
  await wake(game);
  await part(game, 'age-kid').click();
  await game.picture('hands-keeper');
  await part(game, 'keeper-done').click();
  await listen(game);
  await choose(game, 'plumpo');
  await expect(part(game, 'feeling-question')).toBeVisible();
  // the longest question of all: whoever cannot read has to hear the three words
  await game.picture('hands-feeling');
  await part(game, 'feeling-jumpy').click();
  await expect(part(game, 'charm-table')).toBeVisible();
  await game.picture('hands-need');
  await give(game, 'plumpo');
  await part(game, 'game-enough').click({ timeout: 30_000 });
  await expect(part(game, 'ribbon-hold-1')).toBeVisible({ timeout: 20_000 });
  await game.picture('hands-ribbon');
  // on a slow computer the ribbon takes longer, so the thumb stays until it is tied
  await game.hold(['Hold'], () => expect(part(game, 'meeting-on')).toBeVisible({ timeout: 30_000 }));
  await expect(part(game, 'first-page')).toBeVisible({ timeout: 20_000 });
  await part(game, 'meeting-go-on').click();
  await expect(part(game, 'door-not-today')).toBeVisible({ timeout: 20_000 });
  await game.picture('hands-door');
  await part(game, 'door-not-today').click();
  await atHome(game);
});

/** In both languages. */
async function nothingIsLost(game: Game, where: string): Promise<void> {
  for (const locale of ['en', 'es'] as const) {
    await game.do((g, tongue) => g.stores.device.getState().change({ locale: tongue }), locale);
    await game.settled(300);
    const screen = part(game, 'screen-welcome');
    const lost = [...(await complaints(game.page, THUMB)), ...(await torn(screen)), ...(await unreachable(screen))];
    expect(lost, `${where}, ${locale}`).toEqual([]);
  }
}
/** Nobody can say how somebody feels who is hidden behind the question. */
const friendIsSeen = async (game: Game): Promise<void> => {
  await expect(part(game, 'feeling-question')).toBeVisible();
  expect((await part(game, 'meeting-friend').boundingBox())!.height).toBeGreaterThan(110);
};
test('whoever comes along, on the smallest phone every sentence of the first meeting stays whole', async ({ game }) => {
  test.setTimeout(150_000);
  await game.open({ as: 'new', size: 'small' });
  await wake(game);
  await become(game, 'kid');
  await listen(game);
  for (const id of content.starters) {
    await part(game, `friend-${id}`).click();
    await nothingIsLost(game, `${id}, where it was born`);
    await part(game, 'friends-come').click();
    await nothingIsLost(game, `${id}, how does it feel`);
    const { mood } = known(id);
    await part(game, 'feeling-question')
      .locator(`[data-testid^="feeling-"]:not([data-testid="feeling-${mood}"])`)
      .first()
      .click();
    await nothingIsLost(game, `${id}, what its body does`);
    await part(game, `feeling-${mood}`).click();
    await give(game, id);
    await part(game, 'game-enough').click({ timeout: 40_000 });
    await expect(part(game, 'meeting-because')).toBeVisible({ timeout: 20_000 });
    await nothingIsLost(game, `${id}, why it helped`);
    await part(game, 'welcome-back').click();
  }
});

test('with letters a third larger the smallest phone still has room for the two texts of the grown-ups, and for the friend', async ({
  game,
}) => {
  await game.open({ as: 'new', size: 'small', letters: 1.3 });
  await wake(game);
  await nothingIsLost(game, 'who plays');
  await become(game, 'kid');
  await listen(game);
  await choose(game, 'snoozle');
  await friendIsSeen(game);
  await nothingIsLost(game, 'how does it feel');
  await friendIsSeen(game);
});

test('with the largest letters on the smallest phone every answer can be reached, and the friend is still to be seen', async ({
  game,
}) => {
  test.setTimeout(170_000);
  await game.open({ as: 'new', size: 'small', letters: 2 });
  await game.do((g) => g.stores.device.getState().change({ calmMotion: true }));
  await wake(game);
  await nothingIsLost(game, 'who plays');
  await part(game, 'age-kid').click();
  await nothingIsLost(game, 'the keeper');
  await part(game, 'keeper-done').click();
  await listen(game);
  await part(game, 'friend-snoozle').click();
  await nothingIsLost(game, 'three friends');
  await part(game, 'friends-come').click();
  await expect(part(game, 'feeling-question')).toBeVisible();
  await nothingIsLost(game, 'how does it feel');
  await friendIsSeen(game);
  await comfort(game, 'snoozle');
  await tie(game, 'snoozle');
  await game.page.waitForTimeout(1_500);
  await nothingIsLost(game, 'the first page');
  const [paper, words] = [part(game, 'first-page'), game.page.getByText('Página nueva en tu álbum', { exact: true })];
  const [page, line] = [(await paper.boundingBox())!, (await words.boundingBox())!];
  expect(line.x + line.width, 'the words stay on the page').toBeLessThan(page.x + page.width - 8);
  await part(game, 'meeting-go-on').click();
  await expect(part(game, 'door-not-today')).toBeVisible({ timeout: 20_000 });
  await nothingIsLost(game, 'the door');
  await game.do((g) => g.setTime('2026-05-30T20:30'));
  await part(game, 'door-lets-go').click();
  await expect(part(game, 'door-good-night')).toBeVisible();
  await nothingIsLost(game, 'the door in the evening');
  // the longest sentence of the door. It looks again as soon as somebody comes back to it
  await game.do((g) => g.nav.push('legal', { text: 'before-the-first-walk' }));
  await game.at('legal');
  await game.do((g) => {
    g.setTime('2027-08-02T10:00+02:00');
    g.nav.back();
  });
  await expect(part(game, 'door-garden')).toBeVisible();
  await nothingIsLost(game, 'the door while the moon covers the sun');
});

test('pictures: the attic', async ({ game }) => {
  test.setTimeout(120_000);
  await game.open({ as: 'new' });
  await expect(game.text('Wake the light')).toBeVisible({ timeout: 8_000 });
  await game.picture('1-asleep', { also: ['small', 'tablet'] });
  for (let touches = 0; touches < 3; touches++) await part(game, 'wake').click();
  await expect(part(game, 'welcome-next')).toBeVisible();
  await game.picture('1-awake', { also: ['small', 'tablet'] });
  await part(game, 'welcome-next').click();
  await game.picture('2-who', { also: ['small', 'tablet'] });
  await part(game, 'age-kid').click();
  await game.picture('3-keeper', { also: ['small', 'tablet'] });
  await part(game, 'look-hair').click();
  await part(game, 'keeper-surprise').click();
  await game.picture('3-surprise', { also: ['small'] });
});

test('pictures: the globe on the shelf, and three friends', async ({ game }) => {
  test.setTimeout(120_000);
  await game.open({ as: 'new' });
  await wake(game);
  await become(game, 'kid');
  await expect(part(game, 'story-next')).toBeVisible();
  await game.picture('4-story', { also: ['small', 'tablet'] });
  const { intro } = content.realms[0]!;
  while (!(await game.page.getByText(intro.at(-1)!.text).isVisible())) {
    await part(game, 'story-next').click({ force: true });
    await game.page.waitForTimeout(200);
  }
  // somebody who has no time has lost his watch
  await game.picture('4-watch', { also: ['small', 'tablet'] });
  await listen(game);
  await game.picture('5-three', { also: ['small', 'tablet'] });
  await takeTime(game, 12);
  await part(game, 'friend-snoozle').click();
  await game.picture('5-peeks', { also: ['small', 'tablet'] });
});

test('pictures: the first meeting', async ({ game }) => {
  test.setTimeout(170_000);
  await game.open({ as: 'new' });
  await wake(game);
  await become(game, 'kid');
  await listen(game);
  await takeTime(game, 5);
  await choose(game, 'plumpo');
  await game.picture('6-cloud');
  await expect(part(game, 'feeling-question')).toBeVisible({ timeout: 20_000 });
  await game.picture('6-feel', { also: ['small', 'tablet'] });
  await takeTime(game, 1);
  await part(game, 'feeling-jumpy').click();
  await expect(part(game, 'charm-table')).toBeVisible();
  await game.picture('6-need', { also: ['small', 'tablet'] });
  await give(game, 'plumpo');
  await part(game, 'game-enough').click({ timeout: 30_000 });
  await expect(part(game, 'ribbon-glass')).toBeVisible({ timeout: 20_000 });
  await game.picture('6-ribbon', { also: ['small', 'tablet'] });
  await takeTime(game, 3);
  await drawRibbon(game, known('plumpo').seal);
  await expect(game.text('Plumpo comes with you!')).toBeVisible({ timeout: 30_000 });
  await game.picture('6-joined', { also: ['small'] });
  await takeTime(game, 1);
  await expect(part(game, 'first-page')).toBeVisible({ timeout: 30_000 });
  await game.page.waitForTimeout(2_500);
  await game.picture('6-page', { also: ['small', 'tablet'] });
});

test('pictures: the door', async ({ game }) => {
  test.setTimeout(120_000);
  for (const [name, at, ready] of [
    ['7-day', '2026-05-30T15:00', 'door-not-today'],
    ['7-night', '2026-05-30T21:30', 'door-good-night'],
    ['7-early', '2026-05-30T06:30', 'door-garden'],
  ] as const) {
    await game.open({ as: 'new', at });
    await game.do((g, time) => {
      const start = g.stores.game.getState();
      start.startGuest({ ageBand: 'kid' });
      g.run({ type: 'starter.choose', speciesId: 'plumpo' });
      g.nav.reset('welcome');
      return g.setTime(time);
    }, at);
    await expect(part(game, ready)).toBeVisible({ timeout: 15_000 });
    await game.picture(name, { also: ['small', 'tablet'] });
  }
});

test('at the door of a low phone the new friend stands above the rules, not behind them', async ({ game }) => {
  await game.open({ as: 'new', size: 'small' });
  await game.do((g) => {
    g.stores.game.getState().startGuest({ ageBand: 'kid' });
    g.run({ type: 'starter.choose', speciesId: 'snoozle' });
    g.nav.reset('welcome');
  });
  await expect(part(game, 'door-not-today')).toBeVisible({ timeout: 15_000 });
  const phone = await game.page.context().newCDPSession(game.page);
  // the smallest one, and a common one with the bar of its clock and the bar of its three buttons
  for (const [width, height, top, bottom] of [
    [320, 568, 0, 0],
    [360, 640, 24, 48],
  ] as const) {
    await game.page.setViewportSize({ width, height });
    await phone.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, bottom } });
    for (const locale of ['en', 'es'] as const) {
      await game.do((g, language) => g.stores.device.getState().change({ locale: language }), locale);
      await expect
        .poll(async () => (await part(game, 'door-rules').boundingBox())!.y - top, { message: `${width}, ${locale}` })
        .toBeGreaterThan(98);
    }
  }
});

/** Until the last model is there and the camera stands still. On a slow computer the curtain opens long before. */
const whole = async (game: Game): Promise<void> =>
  expect(await game.do((g) => g.stage(80_000, 1)), 'the scene should be there').toBe(true);

test('with the 3D picture: the lantern', async ({ game }) => {
  test.setTimeout(150_000);
  await game.open({ as: 'new', stage: true });
  await whole(game);
  await game.picture('stage-1-asleep', { languages: ['en'] });
  for (let touches = 0; touches < 3; touches++) await part(game, 'wake').click();
  await expect(part(game, 'welcome-next')).toBeVisible({ timeout: 20_000 });
  await game.settled(2_000);
  await game.picture('stage-1-awake');
});

test('with the 3D picture: the keeper', async ({ game }) => {
  test.setTimeout(150_000);
  await game.open({ as: 'new', stage: true });
  await wake(game);
  await part(game, 'age-little').click();
  await whole(game);
  await game.picture('stage-3-keeper');
  await part(game, 'keeper-surprise').click();
  await whole(game);
  await game.picture('stage-3-surprise', { languages: ['es'] });
});

test('with the 3D picture: somebody sits in the Mist', async ({ game }) => {
  test.setTimeout(150_000);
  await game.open({ as: 'new', stage: true });
  await game.do((g) => {
    g.stores.game.getState().startGuest({ ageBand: 'kid' });
    g.run({ type: 'flag', key: 'ui:welcome', value: 5 });
    g.nav.reset('welcome');
  });
  await choose(game, 'snoozle');
  // Wick waits for the curtain before he asks how it feels
  await expect(part(game, 'feeling-question')).toBeVisible({ timeout: 40_000 });
  await whole(game);
  await game.picture('stage-6-feel');
});

test('with the 3D picture: the door', async ({ game }) => {
  test.setTimeout(150_000);
  await game.open({ as: 'new', stage: true });
  await game.do((g) => {
    g.stores.game.getState().startGuest({ ageBand: 'kid' });
    g.run({ type: 'starter.choose', speciesId: 'snoozle' });
    g.nav.reset('welcome');
  });
  await expect(part(game, 'door-not-today')).toBeVisible({ timeout: 30_000 });
  await whole(game);
  await game.picture('stage-7-door');
  // there the friend has the least room of all
  await game.page.setViewportSize(SIZES.small);
  await whole(game);
  await game.picture('stage-7-door-small');
});
