/** The Cheer-Off against the guests of a stage: chairs, ring, special, wind, and what comes after the last guest. */

import { content } from '@game/content';
import type { StageId } from '@game/core';
import { BALANCE } from '@game/core';
import type { Locator } from '@playwright/test';
import { largeLetters } from './support/evening.ts';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { holdTime, pass } from './support/games.ts';
import { goToStage, makeFriends, STRONG, STRONG_TEAM } from './support/journey.ts';
import { goOn, stopTime, takeTime } from './support/meet.ts';
import { listen } from './support/voice.ts';

const toy = (game: Game, id: string) => game.page.getByTestId(`match-${id}`).filter({ visible: true });
const ring = (game: Game) => toy(game, 'ring');
/** From now on beats and rings stand still, and go on only as far as a test lets them. */
async function hold(game: Game): Promise<void> {
  await takeTime(game, 1);
  await holdTime(game);
}
/** With held time: until somebody is there. */
async function until(game: Game, somebody: Locator): Promise<void> {
  for (let step = 0; step < 150 && !(await somebody.isVisible()); step++) await pass(game, 0.2);
  await expect(somebody).toBeVisible();
}
/** 0 = the ring has just come, 1 = it lies exactly on the seam. It begins 2.25 times as wide, see WIDE in ClosingRing.tsx. */
const ringWay = async (game: Game): Promise<number> =>
  1 - ((await toy(game, 'light').evaluate((light) => new DOMMatrix(getComputedStyle(light).transform).a)) - 1) / 1.25;
/** With held time: one finger comes down somewhere below, so many milliseconds after the ring was closed. */
async function hitRing(game: Game, offMs: number = BALANCE.match.ring.lateMs, liesFor = 0.1): Promise<void> {
  await until(game, ring(game));
  for (let step = 0; step < 20 && (await ringWay(game)) < 0.05; step++) await pass(game, 0.05);
  const left = (1 - (await ringWay(game))) * BALANCE.match.ring.closeMs;
  await pass(game, (left + offMs) / 1000);
  const { width, height } = game.page.viewportSize()!;
  await game.page.mouse.move(width * 0.2, height * 0.9);
  await game.page.mouse.down();
  await pass(game, liesFor);
  await game.page.mouse.up();
}
/** In one look: a toy may go in the moment between two questions, and then nobody shall wait for it. */
const answers = (game: Game, id: string): Promise<boolean> =>
  toy(game, id).evaluateAll(
    (toys) =>
      toys.length > 0 &&
      toys.every((one) => one.getAttribute('aria-disabled') !== 'true' && !one.hasAttribute('disabled')),
  );
/** Whatever this side did, a wind may follow: hugs it, until the big toy answers again. */
async function myTurn(game: Game): Promise<void> {
  for (let step = 0; step < 150 && !(await answers(game, 'cheer')); step++)
    if (await ring(game).count()) await hitRing(game);
    else await pass(game, 0.2);
  await expect(toy(game, 'cheer')).toBeEnabled();
}
/** Notes about new friends lie over everything for a moment. */
const notesAreGone = (game: Game) =>
  expect(game.page.getByText(/moves into your garden|^Done: /)).toHaveCount(0, { timeout: 40_000 });

/** Stands on the postcard of a stage whose other goals are met, and touches its big step. */
async function toTheCheerOff(game: Game, stage: StageId): Promise<void> {
  await goToStage(game, stage, { ready: true });
  await notesAreGone(game);
  await game.do((g, id) => g.nav.push('stage', { id }), stage);
  await game.tap('To the Cheer-Off');
  await game.at('match');
}
const big = (game: Game) => game.do((g) => g.stores.device.getState().change({ bigButtons: true }));

test('chairs, advice, the three toys and the ring', async ({ game }) => {
  await game.open({ age: 'kid' });
  await makeFriends(game, ['fortling', 'plumpo', 'snoozle', 'flaplet', 'blockle', 'mallowink', 'soxolo'], {
    level: 9,
    hearts: 2,
  });
  await toTheCheerOff(game, 'ch-04');
  await expect(toy(game, 'team')).toBeVisible();
  await game.picture('team', { also: ['small', 'tablet'] });
  await toy(game, 'advice').click();
  await expect(game.text(/is just what .* needs/)).toBeVisible();
  await game.picture('advice', { also: ['small'] });

  await toy(game, 'start').click();
  await expect(toy(game, 'says')).toBeVisible();
  await stopTime(game);
  await game.picture('hello', { also: ['small'] });
  await goOn(game);
  await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 10_000 });
  await game.picture('choose', { also: ['small', 'tablet'] });

  await hold(game);
  await toy(game, 'cheer').click();
  await until(game, ring(game));
  await pass(game, 1);
  await game.picture('ring', { also: ['small', 'tablet'] });
});

/** What a finger does next: hug, the special when it glows, otherwise cheer. Until the last card is there. */
async function playToTheEnd(
  game: Game,
  { held = false, left }: { held?: boolean; left?: string } = {},
): Promise<'won' | 'lost' | 'left'> {
  const { page } = game;
  for (let step = 0; step < 400; step++) {
    for (const end of ['won', 'lost'] as const) if (await toy(game, end).count()) return end;
    if (left && (await game.state()).screen === left) return 'left';
    if (held && (await ring(game).count())) await hitRing(game);
    else if (await toy(game, 'sooner').count()) await page.mouse.click(300, 330);
    else
      for (const id of ['guard', 'special', 'cheer'])
        if (await answers(game, id)) {
          await toy(game, id).click();
          break;
        }
    if (held) await pass(game, 0.3);
    else await page.waitForTimeout(60);
  }
  throw new Error('The Cheer-Off does not end');
}

test('tray, snack, wind and special', async ({ game }) => {
  test.setTimeout(240_000);
  await game.open({ age: 'kid' });
  await makeFriends(game, ['fortling', 'plumpo', 'snoozle'], { level: 9, hearts: 2 });
  await toTheCheerOff(game, 'ch-12');
  await toy(game, 'start').click();
  await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 10_000 });
  await toy(game, 'more').click();
  await expect(toy(game, 'tray')).toBeVisible();
  await expect(toy(game, 'snack'), 'nobody is tired yet').toBeDisabled();
  await game.picture('tray', { also: ['small', 'tablet'] });
  await toy(game, 'friend-snoozle').click();
  await expect(game.text('Your turn, Dozibel!')).toBeVisible();

  // the guest does not wait while they change places
  await hold(game);
  await until(game, ring(game));
  await pass(game, 0.6);
  await game.picture('wind', { also: ['small', 'tablet'] });
  // a little early: a good hug, and a bit of the wind is still felt
  await hitRing(game, -130);
  await until(game, game.page.getByTestId('fan-great'));
  await pass(game, 0.4);
  await game.picture('hug', { also: ['small'] });
  await myTurn(game);
  await toy(game, 'more').click();
  await toy(game, 'snack').click();
  await until(game, game.text(/Mmm! That was good/));
  await myTurn(game);
  for (let turn = 0; turn < 6 && !(await answers(game, 'special')); turn++) {
    await toy(game, 'cheer').click();
    await hitRing(game);
    await pass(game, 1);
    await myTurn(game);
  }
  await expect(toy(game, 'special')).toBeEnabled();
  await pass(game, 1);
  await game.picture('special-ready', { also: ['small', 'tablet'] });
  await toy(game, 'special').click();
  await hitRing(game);
  await until(game, toy(game, 'says'));
  await pass(game, 0.2);
  await game.picture('special', { also: ['small'] });
});

test('big buttons: no ring, won, and the presents are there at once', async ({ game }) => {
  await game.open({ age: 'kid' });
  await makeFriends(game, STRONG_TEAM, STRONG);
  await big(game);
  await toTheCheerOff(game, 'ch-12');
  await game.picture('big-team', { also: ['small'] });
  await toy(game, 'start').click();
  await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 10_000 });
  await game.picture('big-choose', { also: ['small'] });
  await toy(game, 'cheer').click();
  await expect(ring(game)).toHaveCount(0);
  await expect(toy(game, 'guard')).toBeEnabled({ timeout: 20_000 });
  await game.picture('big-wind', { also: ['small'] });
  expect(await playToTheEnd(game)).toBe('won');
  await game.picture('won', { also: ['small', 'tablet'] });
  expect((await game.state()).player.stats.matchesWon).toBe(1);
  await toy(game, 'go-on').click();
  await game.at('stage');
});

test('the ring: a finger anywhere below, measured when it comes down, and a question in between costs nothing', async ({
  game,
}) => {
  test.setTimeout(240_000);
  await game.open({ age: 'kid' });
  // strong enough to win, and the first cheer is not the last one
  await makeFriends(game, ['fortling', 'plumpo', 'snoozle'], { level: 14, hearts: 2 });
  await toTheCheerOff(game, 'ch-04');
  await toy(game, 'start').click();
  await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 10_000 });
  await hold(game);
  await toy(game, 'cheer').click();
  await until(game, ring(game));
  await pass(game, 1.2);
  expect(await ringWay(game)).toBeGreaterThan(0.6);

  // in the middle of it somebody wants to go
  const shield = game.page.getByTestId('first-moments').filter({ visible: true });
  const leave = async (question: string | RegExp) => {
    // what has just come up catches the first touches, and with held time it would do that for ever
    for (let step = 0; step < 50 && (await shield.count()); step++) await pass(game, 0.2);
    await toy(game, 'leave').click();
    await until(game, game.text(question));
    await pass(game, 4);
  };
  await leave('Stop cheering?');
  await game.picture('leave', { also: ['small'], languages: ['en'] });
  await game.tap('Go on cheering');
  await until(game, ring(game));
  expect(await ringWay(game), 'it closes anew, nobody has cheered').toBeLessThan(0.4);
  await expect(toy(game, 'cheer')).toBeVisible();
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await leave(/animar\?/);
  await game.picture('leave', { also: ['small'], languages: ['es'] });
  await game.tap('Seguir animando');
  await game.do((g) => g.stores.device.getState().change({ locale: 'en' }));
  await hitRing(game);
  await until(game, game.text(/It shines!|That is its soft spot!|begins to smile/));
  await until(game, game.page.getByTestId('fan-closed'));
  // the finger stays there for a long time: what counts is when it came down
  await hitRing(game, BALANCE.match.ring.lateMs, 0.7);
  await until(game, game.page.getByTestId('fan-perfect'));

  expect(await playToTheEnd(game, { held: true })).toBe('won');
  expect((await game.state()).player.stats.matchesWon).toBe(1);
  // the hand has shown it once, that is enough
  expect((await game.state()).player.flags['tip:match.ring']).toBe(1);
  await pass(game, 3);
  await game.picture('won-presents', { also: ['small', 'tablet'] });
});

test('nobody touches the wind: a soft cheer, no second ring and not a word about it', async ({ game }) => {
  await game.open({ age: 'kid' });
  await makeFriends(game, STRONG_TEAM, STRONG);
  await toTheCheerOff(game, 'ch-04');
  await toy(game, 'start').click();
  await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 10_000 });
  await toy(game, 'cheer').click();
  await expect(game.text(/A soft cheer. That counts too.|begins to smile/)).toBeVisible({
    timeout: 10_000,
  });
  await expect(game.page.getByTestId('fan-miss')).toBeVisible({ timeout: 20_000 });
  await expect(ring(game)).toHaveCount(0);
  await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 10_000 });
});

test('not tired yet: a friend would love to help, and there is another try', async ({ game }) => {
  await game.open({ age: 'kid' });
  await makeFriends(game, ['fortling', 'plumpo', 'snoozle']);
  await big(game);
  await toTheCheerOff(game, 'ch-12');
  // only the smallest one sits down
  await toy(game, 'seat-plumpo').click();
  await toy(game, 'seat-snoozle').click();
  await toy(game, 'start').click();
  expect(await playToTheEnd(game)).toBe('lost');
  await expect(toy(game, 'helper')).toBeVisible();
  await game.picture('lost', { also: ['small', 'tablet'] });
  await toy(game, 'again').click();
  await expect(game.page.getByTestId(/^match-seat-(?!free)/)).toHaveCount(2);
  await game.picture('again', { languages: ['en'] });
  await toy(game, 'start').click();
  await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 10_000 });
});

test('finished on another phone in the meantime: back to the postcard without a question', async ({ game }) => {
  await game.open({ age: 'kid' });
  await makeFriends(game, STRONG_TEAM, STRONG);
  await big(game);
  await toTheCheerOff(game, 'ch-04');
  await toy(game, 'start').click();
  await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 10_000 });
  await game.do((g) =>
    g.stores.game.setState(({ player }) => ({ player: { ...player, flags: { ...player.flags, 'match:ch-04': 1 } } })),
  );
  await playToTheEnd(game, { left: 'stage' });
  await game.at('stage');
  await expect(game.text('Stop cheering?')).toHaveCount(0);
  expect((await game.state()).player.stats.matchesWon).toBe(0);
});

test('whoever walks looks at the way: no toys until everybody stands', async ({ game }) => {
  const walks = (yes: boolean) => game.do((g, calm) => g.stores.world.setState({ calm }), !yes);
  await game.open({ age: 'kid' });
  await makeFriends(game, STRONG_TEAM, STRONG);
  await toTheCheerOff(game, 'ch-04');
  await walks(true);
  await expect(toy(game, 'still')).toBeVisible();
  await expect(toy(game, 'start')).toHaveCount(0);
  await game.picture('walking-team', { also: ['small'] });
  await walks(false);
  await toy(game, 'start').click();
  await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 10_000 });
  await walks(true);
  await expect(toy(game, 'cheer')).toHaveCount(0);
  await game.picture('walking', { also: ['small', 'tablet'] });
  await walks(false);
  await expect(toy(game, 'cheer')).toBeEnabled();
});

test('without a friend, and before the other goals are met', async ({ game }) => {
  await game.open({ age: 'kid' });
  await goToStage(game, 'ch-04');
  await game.do((g) => g.nav.push('match', { stage: 'ch-04' }));
  await expect(game.text('First the other goals')).toBeVisible();
  await game.picture('closed', { also: ['small'] });
  await game.tap('Back');
  await goToStage(game, 'ch-04', { ready: true });
  await game.do((g) => g.nav.push('match', { stage: 'ch-04' }));
  await expect(game.text('A Cheer-Off needs a friend')).toBeVisible();
  await game.picture('alone', { also: ['small'] });
  await game.tap('To the globe');
  await game.at('globe');
});

test('with the 3D picture', async ({ game }) => {
  test.setTimeout(240_000);
  await game.open({ age: 'kid', stage: true });
  await makeFriends(game, ['fortling', 'plumpo', 'snoozle'], { level: 9, hearts: 2 });
  await toTheCheerOff(game, 'ch-04');
  await toy(game, 'start').click();
  await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 60_000 });
  expect(await game.do((g) => g.stage(60_000)), 'the scene should be ready').toBe(true);
  await game.picture('stage-choose', { also: ['small', 'tablet'] });
  await hold(game);
  await toy(game, 'cheer').click();
  await until(game, ring(game));
  await pass(game, 1);
  await game.picture('stage-ring', { languages: ['en'] });
});

test('a phone that wants less motion: the ring still takes its time, and a good touch is a good touch', async ({
  game,
}) => {
  await game.page.emulateMedia({ reducedMotion: 'reduce' });
  await game.open({ age: 'kid' });
  await makeFriends(game, ['fortling', 'plumpo', 'snoozle'], { level: 5 });
  await toTheCheerOff(game, 'ch-09');
  await toy(game, 'start').click();
  await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 10_000 });
  await hold(game);
  await toy(game, 'cheer').click();
  await until(game, ring(game));
  await pass(game, 1.2);
  await expect(ring(game), 'it is not over at once').toBeVisible();
  const { width, height } = game.page.viewportSize()!;
  await pass(game, (BALANCE.match.ring.calmCloseMs * (1 - (await ringWay(game))) + BALANCE.match.ring.lateMs) / 1000);
  await game.page.mouse.click(width * 0.5, height * 0.8);
  await until(game, toy(game, 'says'));
  await expect(toy(game, 'says')).not.toHaveText(/soft cheer/);
});

test('a child of four drums on everything: a double touch costs nothing, and it comes to an end', async ({ game }) => {
  test.setTimeout(240_000);
  const spoken = await listen(game);
  await game.open({ age: 'little' });
  await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
  await makeFriends(game, ['fortling', 'plumpo', 'snoozle'], { level: 9, hearts: 2 });
  await toTheCheerOff(game, 'ch-04');
  await expect.poll(async () => (await spoken()).at(-1)).toBe('Who comes along?');
  await toy(game, 'start').dblclick();
  await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 10_000 });
  expect(await spoken()).toContain('And here is Plumpo.');
  expect((await spoken()).filter((one) => one === 'And here is Plumpo.')).toHaveLength(1);
  await toy(game, 'cheer').dblclick();
  await expect(ring(game), 'the second touch was far too early to mean the ring').toBeVisible();
  await expect.poll(spoken).toContain('Touch when the ring is closed.');

  // everywhere, all the time, and now and then with two fingers at once
  const hand = await game.page.context().newCDPSession(game.page);
  const { width, height } = game.page.viewportSize()!;
  const { page } = game;
  const over = async () => (await toy(game, 'won').count()) + (await toy(game, 'lost').count()) > 0;
  const touch = async (...touchPoints: Array<{ x: number; y: number; id: number }>) => {
    await hand.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints });
    await hand.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  for (let step = 0; step < 900 && !(await over()); step++) {
    const [x, y] = [width * (0.1 + ((step * 0.37) % 0.8)), height * (0.8 + ((step * 0.23) % 0.15))];
    // a browser makes no press of two fingers at once, so that is only one of four
    if (step % 4 === 3) await touch({ x, y, id: 0 }, { x: width - x, y: height * 0.5, id: 1 });
    else await touch({ x, y, id: 0 });
    await page.waitForTimeout(90);
  }
  expect(await over(), 'whoever only drums gets to the end as well').toBe(true);
  expect((await game.state()).screen).toBe('match');
});

test('a grandmother: the largest letters, big buttons and calm mode', async ({ game }) => {
  test.setTimeout(240_000);
  await game.open({ age: 'adult' });
  await makeFriends(game, ['fortling', 'plumpo', 'snoozle'], { level: 4, hearts: 1 });
  await game.do((g) => g.stores.device.getState().change({ bigButtons: true, calmMotion: true }));
  await toTheCheerOff(game, 'ch-12');
  await largeLetters(game);
  await game.picture('large-team', { also: ['small'] });
  await toy(game, 'start').click();
  await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 10_000 });
  await game.picture('large-choose', { also: ['small'] });
  await toy(game, 'more').click();
  await game.picture('large-tray', { also: ['small'] });
  await toy(game, 'tray-back').click();
  await toy(game, 'cheer').click();
  await expect(toy(game, 'guard')).toBeEnabled({ timeout: 20_000 });
  await game.picture('large-wind', { also: ['small'] });
  const end = await playToTheEnd(game);
  await game.picture(`large-${end}`, { also: ['small'] });
});

test('a family without network, with the left hand and sixty friends, against a guardian on a tablet', async ({
  game,
}) => {
  test.setTimeout(240_000);
  await game.open({ age: 'kid', size: 'tablet' });
  await game.do((g) => g.stores.device.getState().change({ locale: 'es', leftHanded: true }));
  const grown = { level: 12, hearts: 3 };
  const [first] = await makeFriends(game, ['soxolo', 'mallowink', 'fortling'], grown);
  // one by one each of them would say that it moves in
  const crowd = content.species.filter(({ eventId, stage }) => !eventId && stage === 1).slice(0, 57);
  await game.do(
    (g, { like, kinds }) => {
      const { player } = g.stores.game.getState();
      const creatures = { ...player.creatures };
      for (const [i, speciesId] of kinds.entries())
        creatures[`crowd-${i}`] = { ...creatures[like]!, uid: `crowd-${i}`, speciesId, level: 1 + (i % 12) };
      g.stores.game.setState({ player: { ...player, creatures } });
    },
    { like: first!, kinds: crowd.map(({ id }) => id) },
  );
  await goToStage(game, 'ch-12', { ready: true });
  await expect(game.page.getByText(/se muda a tu jardín/)).toHaveCount(0, { timeout: 40_000 });
  await game.do((g) => g.nav.push('match', { stage: 'ch-12' }));
  await expect(toy(game, 'team')).toBeVisible();
  await game.picture('sixty', { languages: ['es'], also: ['phone', 'small'] });
  await game.page.context().setOffline(true);
  await toy(game, 'advice').click();
  await toy(game, 'start').click();
  await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 10_000 });
  await game.picture('left', { languages: ['es'] });
  await hold(game);
  await toy(game, 'cheer').click();
  await hitRing(game);
  await until(game, toy(game, 'says'));
  await game.picture('bloom', { languages: ['es'] });
  expect(await playToTheEnd(game, { held: true })).toBe('won');
  await pass(game, 2);
  await game.picture('won-guardian', { languages: ['es'], also: ['phone', 'small'] });
  await game.page.context().setOffline(false);
});

test('a phone that is stuck for two seconds does not take the ring along', async ({ game }) => {
  await game.open({ age: 'kid' });
  await makeFriends(game, ['fortling', 'plumpo', 'snoozle'], { level: 5 });
  await toTheCheerOff(game, 'ch-09');
  await toy(game, 'start').click();
  await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 10_000 });
  await toy(game, 'cheer').click();
  const way = await game.page.evaluate(async () => {
    const picture = (): Promise<number> => new Promise((drawn) => requestAnimationFrame(drawn));
    let light = document.querySelector('[data-testid="match-light"]');
    for (; !light; light = document.querySelector('[data-testid="match-light"]')) await picture();
    // nothing is drawn, longer than the ring takes from its beginning to its end
    const until = performance.now() + 2_300;
    while (performance.now() < until);
    await picture();
    await picture();
    return 1 - (new DOMMatrix(getComputedStyle(light).transform).a - 1) / 1.25;
  });
  expect(way, 'the ring is still on its way').toBeLessThan(0.5);
  await expect(ring(game)).toBeVisible();
});

test('a slow phone is not punished: whoever touches what the eye sees has touched well', async ({ game }) => {
  test.setTimeout(180_000);
  await game.open({ age: 'kid' });
  await makeFriends(game, ['fortling', 'plumpo', 'snoozle'], { level: 5 });
  await toTheCheerOff(game, 'ch-09');
  await toy(game, 'start').click();
  await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 10_000 });
  const engine = await game.page.context().newCDPSession(game.page);
  await engine.send('Emulation.setCPUThrottlingRate', { rate: 5 });
  // an eye and a finger inside of the page: they see each drawn picture, and nothing else
  await game.page.evaluate(() => {
    const grades: string[] = [];
    Object.assign(globalThis, { grades });
    let touched: Element | null = null;
    let wide: Element | null = null;
    const look = (): void => {
      const ring = document.querySelector('[data-testid="match-ring"]');
      const light = document.querySelector('[data-testid="match-light"]');
      if (ring && light && ring !== touched) {
        const { a } = new DOMMatrix(getComputedStyle(light).transform);
        // before it is drawn for the first time it has the size of the seam as well
        if (a > 1.5) wide = ring;
        if (wide === ring && a < 1.03) {
          touched = ring;
          const at = {
            bubbles: true,
            pointerId: 1,
            isPrimary: true,
            clientX: 60,
            clientY: innerHeight - 60,
            button: 0,
          };
          ring.dispatchEvent(new PointerEvent('pointerdown', { ...at, buttons: 1 }));
          setTimeout(() => dispatchEvent(new PointerEvent('pointerup', at)), 60);
        }
      }
      const fan = document.querySelector('[data-testid^="fan-"]')?.getAttribute('data-testid');
      if (fan && fan !== 'fan-closed' && grades.at(-1) !== fan) grades.push(fan);
      if (!fan) grades.push('');
      requestAnimationFrame(look);
    };
    look();
  });
  for (let turn = 0; turn < 3; turn++) {
    await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 40_000 });
    await toy(game, 'cheer').click();
    await expect(toy(game, 'cheer')).toBeDisabled();
  }
  await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 40_000 });
  await engine.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const grades = await game.page.evaluate(() => (globalThis as unknown as { grades: string[] }).grades.filter(Boolean));
  expect(grades.length).toBeGreaterThanOrEqual(2);
  for (const grade of grades) expect(grade).toMatch(/fan-(great|perfect)/);
});
