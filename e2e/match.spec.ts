/** The Cheer-Off against the guests of a stage: chairs, ring, special, wind, and what comes after the last guest. */
import type { StageId } from '@game/core';
import { BALANCE } from '@game/core';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { holdTime, pass } from './support/games.ts';
import { goToStage, makeFriends, STRONG, STRONG_TEAM } from './support/journey.ts';
import { goOn, stopTime } from './support/meet.ts';

const toy = (game: Game, id: string) => game.page.getByTestId(`match-${id}`).filter({ visible: true });
const ring = (game: Game) => toy(game, 'ring');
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

  await holdTime(game);
  await toy(game, 'cheer').click();
  await pass(game, 1.1);
  await game.picture('ring', { also: ['small', 'tablet'] });
});

/** What a finger does next: hug, the special when it glows, otherwise cheer. Until the last card is there. */
async function playToTheEnd(game: Game, { hit }: { hit?: () => Promise<void> } = {}): Promise<'won' | 'lost'> {
  const { page } = game;
  for (let step = 0; step < 400; step++) {
    for (const end of ['won', 'lost'] as const) if (await toy(game, end).count()) return end;
    if (hit && (await ring(game).count())) await hit();
    else if (await toy(game, 'sooner').count()) await page.mouse.click(300, 330);
    else
      for (const id of ['guard', 'special', 'cheer'])
        if ((await toy(game, id).count()) && (await toy(game, id).isEnabled())) {
          await toy(game, id).click();
          break;
        }
    await page.waitForTimeout(60);
  }
  throw new Error('The Cheer-Off does not end');
}

test('tray, snack, wind and special', async ({ game }) => {
  test.setTimeout(420_000);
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
  await expect(game.text('Your turn, Snoozle!')).toBeVisible();

  await holdTime(game);
  let windSeen = false;
  let snackSeen = false;
  for (let turn = 0; turn < 12 && !(await toy(game, 'won').count()) && !(await toy(game, 'lost').count()); turn++) {
    if (await toy(game, 'special').isEnabled()) break;
    if (await toy(game, 'cheer').isEnabled()) {
      await toy(game, 'more').click();
      if (!snackSeen && (await toy(game, 'snack').count()) && (await toy(game, 'snack').isEnabled())) {
        snackSeen = true;
        await toy(game, 'snack').click();
        await expect(game.text(/Mmm! That was good/)).toBeVisible();
      } else await toy(game, 'tray-back').click();
      await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 10_000 });
      await toy(game, 'cheer').click();
      await hitRing(game);
    }
    await expect(ring(game).or(toy(game, 'won')).or(toy(game, 'lost'))).toBeVisible({ timeout: 20_000 });
    if (!windSeen) {
      await pass(game, 1.1);
      await game.picture('wind', { also: ['small', 'tablet'] });
      await hitRing(game, BALANCE.match.ring.lateMs - 1_100);
      await expect(game.page.getByTestId('fan-perfect')).toBeVisible();
      await stopTime(game);
      await game.picture('hug', { also: ['small'] });
      await goOn(game);
      windSeen = true;
    } else await hitRing(game);
    await expect(toy(game, 'cheer')).toBeVisible({ timeout: 20_000 });
    await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 20_000 });
  }
  await expect(toy(game, 'special')).toBeEnabled();
  expect(snackSeen).toBe(true);
  await pass(game, 1);
  await game.picture('special-ready', { also: ['small', 'tablet'] });
  await toy(game, 'special').click();
  await hitRing(game);
  await expect(toy(game, 'says')).toBeVisible();
  await stopTime(game);
  await game.picture('special', { also: ['small'] });
  await goOn(game);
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

/** With held time: the ring runs until so many milliseconds after it was closed, and one finger comes down. */
async function hitRing(game: Game, offMs: number = BALANCE.match.ring.lateMs): Promise<void> {
  await expect(ring(game)).toBeVisible({ timeout: 20_000 });
  await pass(game, (RING_COMES_MS + BALANCE.match.ring.closeMs + offMs) / 1000);
  const { width, height } = game.page.viewportSize()!;
  await game.page.mouse.move(width * 0.2, height * 0.9);
  await game.page.mouse.down();
  await pass(game, 0.1);
  await game.page.mouse.up();
}
/** From the first picture until the ring begins to close. */
const RING_COMES_MS = 160;

test('the ring: a finger anywhere below, measured when it comes down, and a question in between costs nothing', async ({
  game,
}) => {
  test.setTimeout(420_000);
  await game.open({ age: 'kid' });
  await makeFriends(game, STRONG_TEAM, STRONG);
  await toTheCheerOff(game, 'ch-04');
  await toy(game, 'start').click();
  await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 10_000 });
  await holdTime(game);
  await toy(game, 'cheer').click();
  await expect(ring(game)).toBeVisible();
  await pass(game, 1.2);

  // in the middle of it somebody wants to go
  await toy(game, 'leave').click();
  await expect(game.text('Stop cheering?')).toBeVisible();
  await pass(game, 4);
  await game.picture('leave', { also: ['small'] });
  await game.tap('Go on cheering');
  await pass(game, 1);
  await expect(ring(game), 'it closes anew, nobody has cheered').toBeVisible();
  await expect(toy(game, 'cheer')).toBeVisible();
  // so much is over already, and the finger comes down when the ring lies on the seam
  await hitRing(game, BALANCE.match.ring.lateMs - 1_000);
  await expect(game.text('Perfect!').or(game.text('That is its soft spot!'))).toBeVisible({ timeout: 10_000 });
  await expect(ring(game)).toBeVisible({ timeout: 20_000 });
  await hitRing(game);
  await expect(game.text('The very best hug!')).toBeVisible();

  expect(await playToTheEnd(game, { hit: () => hitRing(game) })).toBe('won');
  expect((await game.state()).player.stats.matchesWon).toBe(1);
  // the hand has shown it once, that is enough
  expect((await game.state()).player.flags['tip:match.ring']).toBe(1);
});

test('nobody touches the wind: a soft cheer, no second ring and not a word about it', async ({ game }) => {
  await game.open({ age: 'kid' });
  await makeFriends(game, STRONG_TEAM, STRONG);
  await toTheCheerOff(game, 'ch-04');
  await toy(game, 'start').click();
  await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 10_000 });
  await toy(game, 'cheer').click();
  await expect(game.text('A soft cheer. That counts too.').or(game.text('That is its soft spot!'))).toBeVisible({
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
  test.setTimeout(420_000);
  await game.open({ age: 'kid', stage: true });
  await makeFriends(game, ['fortling', 'plumpo', 'snoozle'], { level: 9, hearts: 2 });
  await toTheCheerOff(game, 'ch-04');
  await toy(game, 'start').click();
  await expect(toy(game, 'cheer')).toBeEnabled({ timeout: 60_000 });
  expect(await game.do((g) => g.stage(60_000)), 'the scene should be ready').toBe(true);
  await game.picture('stage-choose', { also: ['small', 'tablet'] });
  await holdTime(game);
  await toy(game, 'cheer').click();
  await pass(game, 1.1);
  await game.picture('stage-ring', { languages: ['en'] });
});
