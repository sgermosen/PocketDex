/** The journey and its postcards in the hands of five people: one who drums, one in a hurry, tired eyes, one who listens, and a family without network. */
import type { StageId } from '@game/core';
import { largeLetters } from './support/evening.ts';
import type { Game } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { goToStage, makeFriends, STRONG, STRONG_TEAM, winCheerOff } from './support/journey.ts';
import { listen } from './support/voice.ts';

const next = (game: Game) => game.page.getByTestId('next-step').last();
const big = (game: Game) => game.page.getByTestId('big-step');
const player = async (game: Game) => (await game.state()).player;
const openScreens = (game: Game) => game.page.locator('[data-testid^="screen-"]');
/** Fingers in the same moment, before the screen has changed. */
const together = (game: Game, ...ids: string[]): Promise<void> =>
  game.page.evaluate((all) => {
    const toys = all.map((id) => [...document.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`)].at(-1)!);
    for (const toy of toys) toy.click();
  }, ids);
/** A small finger on one place of the glass, again and again, whatever lies below it. */
async function drum(game: Game, id: string, times: number, pause = 110): Promise<void> {
  const box = (await game.page.getByTestId(id).last().boundingBox())!;
  for (let i = 0; i < times; i++) {
    await game.page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await game.page.waitForTimeout(pause);
  }
}
const threeStars = (game: Game, id: StageId) =>
  game.do((g, stage) => {
    g.stores.game.setState(({ player: now }) => {
      const progress = now.realms[now.realm]!;
      const old = progress.stages[stage]!;
      const stages = { ...progress.stages, [stage]: { ...old, stars: 3 as const, bonus: old.bonus.map(() => 99_999) } };
      return { player: { ...now, realms: { ...now.realms, [now.realm]: { ...progress, stages } } } };
    });
    g.run({ type: 'flag', key: 'ui:test', value: 2 });
  }, id);

test('drumming: a stop stays open, and the present is not swept away by the next tap', async ({ game }) => {
  await game.open({ age: 'little' });
  await goToStage(game, 'ch-06');
  await threeStars(game, 'ch-05');
  await game.tap('Journey');
  await game.at('saga');
  await game.settled();
  // two taps on a stop open its postcard once and do not close it again, however fast they come
  for (const pause of [0, 40, 80]) {
    await drum(game, 'stop-ch-05', 2, pause);
    await game.settled();
    await game.at('stage');
    await expect(openScreens(game)).toHaveCount(2);
    if (pause === 80) break;
    await game.page.getByTestId('back').click();
    await expect(openScreens(game)).toHaveCount(1);
    await game.settled();
  }

  await drum(game, 'next-step', 4);
  await game.at('stage');
  await expect(next(game)).toHaveAccessibleName('Done');
  expect((await player(game)).realms['cozy-hollow']!.stages['ch-05']!.bonusClaimed).toBe(true);
  await game.page.waitForTimeout(1_200);
  await next(game).click();
  await game.at('saga');
});

test('two places at once open one thing, and a tap in the middle of the way out leads nowhere', async ({ game }) => {
  await game.open({ age: 'little' });
  await makeFriends(game, ['fortling', 'plumpo']);
  await goToStage(game, 'ch-04');
  await game.tap('Journey');
  await game.at('saga');
  await game.settled();
  await together(game, 'stop-ch-04', 'stop-ch-03');
  await game.at('stage');
  await expect(next(game)).toHaveAccessibleName('Let’s go!');
  await together(game, 'back', 'hear');
  await game.at('saga');
  await expect(game.page.getByTestId('stage'), 'one way back is enough').toHaveCount(0);
  await together(game, 'friend-fortling', 'big-step');
  await game.at('species');
  await game.do((g) => g.nav.back());
  await game.at('saga');

  // First: the stage that is on. The second tap belongs to the first one
  await game.page.getByTestId('stop-ch-06').click();
  await expect(next(game)).toHaveAccessibleName('First: Pyjama Pals');
  await game.settled();
  await drum(game, 'next-step', 2);
  await game.settled();
  await game.at('stage');
  await expect(game.page.getByTestId('stage')).toHaveCount(1);
  await expect(next(game)).toHaveAccessibleName('Let’s go!');
  await game.page.getByTestId('back').click();
  await game.at('saga');
});

test('drumming on the way to another globe opens nothing there', async ({ game }) => {
  await game.open({ age: 'little' });
  await goToStage(game, 'bw-03');
  await game.do((g) => g.run({ type: 'flag', key: 'seen:outro:cozy-hollow', value: 1 }));
  await game.do((g) => g.run({ type: 'realm.select', realm: 'cozy-hollow' }));
  await game.tap('Journey');
  await expect(big(game)).toHaveAccessibleName('To Backyard Wilds');
  await game.settled();
  await drum(game, 'big-step', 3);
  await game.at('saga');
  expect((await player(game)).realm).toBe('backyard-wilds');
  await expect(big(game)).toHaveAccessibleName(/^Go on: /);
});

test('the way goes on in front of the eyes when a stage is done while its postcard is open', async ({ game }) => {
  await game.open({ age: 'kid' });
  await goToStage(game, 'ch-02');
  await game.tap('Journey');
  await big(game).click();
  await expect(next(game)).toHaveAccessibleName('Let’s go!');
  // the last metre was walked: what the rules say arrives while the card lies there
  await goToStage(game, 'ch-02', { done: true });
  await expect(next(game)).toHaveAccessibleName('Let’s go!');
  await game.settled();
  await game.picture('cleared-while-open', { languages: ['en'] });
  await game.page.getByTestId('back').click();
  await game.at('saga');
  await expect(big(game)).toHaveAccessibleName('Go on: The Teapot Well');
  await expect(game.page.getByTestId('stop-ch-03')).toBeInViewport({ ratio: 1 });
  await game.picture('moved-on', { also: ['small'], languages: ['en'] });
});

/** The number of the keeper level in the HUD does not grow on a real phone. */
const LEVEL = /a text is cut: "1"/;
/** The longest names and the fullest cards of the content. */
const LONG = ['dl-08', 'sl-09', 'ck-12', 'ch-11'] as const;

test('large letters, big buttons and calm: a grandmother reads everything on the smallest phone', async ({ game }) => {
  test.setTimeout(200_000);
  await game.open({ age: 'adult', size: 'small' });
  await game.do((g) => g.stores.device.getState().change({ bigButtons: true, calmMotion: true, leftHanded: true }));
  for (const locale of ['en', 'es'] as const) {
    await game.do((g, tongue) => g.stores.device.getState().change({ locale: tongue }), locale);
    for (const id of LONG) {
      await goToStage(game, id);
      // the tab bar stays from picture to picture, and its letters would grow each time
      await game.reopen();
      await game.do((g) => g.nav.reset('saga'));
      await game.settled();
      await largeLetters(game);
      await game.picture(`large-way-${id}-${locale}`, { languages: [locale], fine: [LEVEL] });
      // the name beside the stop lies above the big button, or it is left out because the button says it
      const beside = game.page.getByTestId(`title-${id}`).getByText(/./);
      if ((await beside.count()) > 0) {
        const name = (await beside.first().boundingBox())!;
        expect(name.y + name.height).toBeLessThan((await big(game).boundingBox())!.y);
      }
      await game.do((g, stage) => g.nav.push('stage', { id: stage }), id);
      await game.settled();
      await largeLetters(game);
      await game.picture(`large-card-${id}-${locale}`, { languages: [locale], fine: [LEVEL] });
      await expect(next(game)).toBeInViewport({ ratio: 1 });
      await game.do((g) => g.nav.reset('globe'));
      await game.at('globe');
    }
  }
});

test('with a screen reader: names and order of the journey and of a postcard', async ({ game }) => {
  await game.open({ age: 'adult' });
  await makeFriends(game, ['fortling']);
  await goToStage(game, 'ch-03');
  await game.do((g) => g.nav.reset('saga'));
  await game.at('saga');
  await game.settled();
  /** Everything that is said, from the first to the last. */
  const order = (id: string) =>
    game.page
      .getByTestId(id)
      .evaluate((page) =>
        [...page.querySelectorAll<HTMLElement>('[aria-label],[role=heading],[data-testid=asleep]')]
          .filter((one) => !one.closest('[aria-hidden=true]') && one.getAttribute('role') !== 'tablist')
          .map((one) => one.getAttribute('aria-label') ?? one.textContent ?? ''),
      );
  const journey = await order('saga');
  const place = (words: RegExp): number => {
    const at = journey.findIndex((one) => words.test(one));
    expect(at, `${words} is said`).toBeGreaterThanOrEqual(0);
    return at;
  };
  const said = [
    /^Cozy Hollow$/,
    /^Backyard Wilds, still asleep$/,
    /^First Steps\. Done\. 1 star\./,
    /^Fortling$/,
    /^Two Hellos\. Done/,
    /^The Teapot Well\. We are here/,
    /^Pyjama Pals\. Comes later/,
    /^The way goes on in the Mist\.$/,
    /^Go on: The Teapot Well$/,
  ].map(place);
  expect(said).toEqual([...said].sort((a, b) => a - b));

  await game.do((g) => g.nav.push('stage', { id: 'ch-02' }));
  await expect(next(game)).toBeVisible();
  await game.settled();
  const card = await order('stage');
  expect(card).toContain('1 star. For three stars.');
});

test('read to me: a sleeping globe, and every goal after a touch', async ({ game }) => {
  const spoken = await listen(game);
  await game.open({ age: 'little' });
  await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
  await goToStage(game, 'ch-03');
  await game.tap('Journey');
  await game.at('saga');
  await game.settled();
  const asleep = /^Backyard Wilds is still asleep\./;
  await drum(game, 'globe-backyard-wilds', 3, 60);
  await expect(game.page.getByTestId('asleep')).toHaveCount(1);
  expect((await spoken()).filter((line) => line && asleep.test(line)).length).toBeGreaterThan(0);
  expect((await spoken()).at(-1)).toMatch(asleep);
  await big(game).click();
  await game.at('stage');
  await game.settled();
  // this stage has no story: then the card says what there is to do
  expect((await spoken()).at(-1)).toMatch(/^The Teapot Well\. Visit 2 wishing wells\./);
  await game.text('Walk 600 m').click();
  expect((await spoken()).at(-1)).toMatch(/^Walk 600\sm\. 0\sm of 600\sm\.$/);
  await game.page.getByTestId('back').click();
  await game.at('saga');
  await expect.poll(async () => (await spoken()).at(-1), { message: 'a closed card is quiet' }).toBeNull();
});

test('two quick touches on the Lantern Key are one question', async ({ game }) => {
  await game.open({ age: 'little' });
  await goToStage(game, 'ch-06');
  await game.do((g) => g.give([{ type: 'item', id: 'lantern-key', qty: 2 }]));
  await game.do((g) => g.nav.push('stage', { id: 'ch-06' }));
  await game.at('stage');
  await game.settled();
  await game.page.getByTestId('lantern-key').scrollIntoViewIfNeeded();
  await together(game, 'lantern-key', 'lantern-key');
  await expect(game.page.getByText('Not now')).toHaveCount(1);
  await game.tap('Not now');
  await game.settled();
  await expect(game.page.getByText('Not now'), 'nobody asks a second time').toHaveCount(0);
  expect(await game.do((g) => g.stores.game.getState().player.bag['lantern-key'])).toBe(2);
});

test('a Spanish family without network, somebody who has everything, and a tablet that lies on its side', async ({
  game,
}) => {
  await game.open({ age: 'kid', size: 'small' });
  await game.page.context().setOffline(true);
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await makeFriends(game, STRONG_TEAM, STRONG);
  await goToStage(game, 'dl-12', { ready: true });
  await game.do((g) => {
    g.stores.game.setState(({ player: now, content }) => ({
      player: {
        ...now,
        album: Object.fromEntries(content.species.map(({ id }) => [id, { seen: 3, purified: 3, prismatic: 1 }])),
      },
    }));
  });
  await game.do((g) => g.nav.reset('saga'));
  await game.settled();
  await game.picture('everything', { languages: ['es'], also: ['phone', 'tablet'] });
  await winCheerOff(game, 'dl-12');
  await game.do((g) => g.nav.push('stage', { id: 'dl-12' }));
  await expect(next(game)).toHaveAccessibleName('¡Vamos!');
  await game.picture('everything-card', { languages: ['es'], also: ['phone'] });
  // the guardian went away again: its Cheer-Off opens once more, and nobody says that it waits outside
  await game.do((g) => g.stores.game.setState(({ player: now }) => ({ player: { ...now, personal: [] } })));
  await expect(next(game)).toHaveAccessibleName('Al Duelo de Ánimos');
  await expect(game.page.getByText(/te espera en el próximo paseo/)).toHaveCount(0);
  // large screens of Android turn, whatever the app asks for
  await game.page.setViewportSize({ width: SIZES.tablet.height, height: SIZES.tablet.width });
  await game.settled();
  await expect(next(game)).toBeInViewport({ ratio: 1 });
  await game.do((g) => g.nav.back());
  await game.at('saga');
  await game.picture('turned', { languages: ['es'] });
});
