/** The journey: a shelf of globes, the way through one of them, and the postcard of each stop with its one big step. */
import type { RealmId, StageId, StageProgress } from '@game/core';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { goToStage, makeFriends, STRONG, STRONG_TEAM, winCheerOff } from './support/journey.ts';

const next = (game: Game) => game.page.getByTestId('next-step').last();
const big = (game: Game) => game.page.getByTestId('big-step');
/** Some screens come from other tasks. Until they are there, their buttons are left out. */
const has = (game: Game, screen: 'match' | 'garden' | 'coop') =>
  game.do((g, id) => (g.nav as typeof g.nav & { has(id: string): boolean }).has(id), screen);
const player = async (game: Game) => (await game.state()).player;
/** Notes about new friends lie over the way for a moment. */
const notesAreGone = (game: Game) =>
  expect(game.page.getByText(/moves into your garden|^Done: /)).toHaveCount(0, { timeout: 40_000 });
const openCard = async (game: Game, id: StageId) => {
  await game.do((g, stage) => g.nav.push('stage', { id: stage }), id);
  await expect(next(game)).toBeVisible();
};
/** What a stage of the first globes looks like after some days: written into the store, and saved like everything that was played. */
const write = (game: Game, realm: RealmId, stages: Record<StageId, Partial<StageProgress>>) =>
  game.do(
    (g, change) => {
      g.stores.game.setState(({ player: now }) => {
        const progress = now.realms[change.realm]!;
        const all = { ...progress.stages };
        for (const [id, part] of Object.entries(change.stages))
          all[id] = {
            ...(all[id] ?? { goals: [], bonus: [], cleared: false, stars: 0, bonusClaimed: false }),
            ...part,
          };
        return { player: { ...now, realms: { ...now.realms, [change.realm]: { ...progress, stages: all } } } };
      });
      g.run({ type: 'flag', key: 'ui:test', value: 1 });
    },
    { realm, stages },
  );
/** The stories of a globe were heard, so its big step is what comes after them. */
const heard = (game: Game, realm: RealmId) =>
  game.do((g, id) => {
    g.run({ type: 'realm.introSeen', realm: id });
    g.run({ type: 'flag', key: `seen:outro:${id}`, value: 1 });
  }, realm);

test('a new player hears the story, sees one stop to go to, and goes there', async ({ game }) => {
  await game.open({ age: 'kid' });
  const before = await player(game);
  await game.tap('Journey');
  await game.at('saga');
  await expect(big(game)).toHaveAccessibleName('Listen to the story');
  await expect(game.page.getByTestId('mist')).toHaveAccessibleName('The way goes on in the Mist.');
  await expect(game.page.getByTestId(/^stop-/)).toHaveCount(3);
  await game.picture('new', { also: ['small', 'tablet'] });
  expect((await player(game)).realms, 'looking at it changes nothing').toEqual(before.realms);
  expect((await player(game)).flags).toEqual(before.flags);

  await big(game).click();
  await game.at('story');
  await game.tap('Skip');
  await game.at('saga');
  await expect(big(game)).toHaveAccessibleName('Go on: First Steps');
  await game.picture('first-stop', { also: ['small', 'tablet'] });

  await big(game).click();
  await game.at('stage');
  await expect(next(game)).toHaveAccessibleName('Let’s go!');
  await game.picture('card-first', { also: ['small', 'tablet'] });
  await next(game).click();
  await game.at('globe');
});

test('in the middle of a globe: a finished way above, friends beside it, a present and a story', async ({ game }) => {
  await game.open({ age: 'kid' });
  await makeFriends(game, ['fortling', 'plumpo', 'snoozle', 'flaplet', 'blockle']);
  await notesAreGone(game);
  await goToStage(game, 'ch-06');
  await write(game, 'cozy-hollow', { 'ch-05': { bonus: [1, 800], stars: 3 }, 'ch-04': { bonus: [2, 0], stars: 2 } });
  await game.tap('Journey');
  await expect(big(game)).toHaveAccessibleName('Go on: The Long Scarf');
  await expect(game.page.getByTestId('stop-ch-06')).toBeInViewport({ ratio: 1 });
  await expect(game.page.getByTestId('stop-ch-06')).toHaveAccessibleName(
    'The Long Scarf. We are here. Something new to hear.',
  );
  await expect(game.page.getByTestId('stop-ch-05')).toHaveAccessibleName(
    'Something for the Heart. Done. 3 stars. A present waits here.',
  );
  await game.picture('middle', { also: ['small', 'tablet'] });
  await game.page.getByTestId('way').evaluate((way) => way.scrollTo({ top: 0 }));
  await game.picture('middle-above', { also: ['small'] });
  // the phone has just got its old size back, and the way lies at its stop again
  await expect(game.page.getByTestId('stop-ch-06')).toBeInViewport({ ratio: 1 });
  await game.page.getByTestId('way').evaluate((way) => way.scrollTo({ top: way.scrollHeight }));
  await expect(game.page.getByTestId('stop-ch-08')).toBeInViewport({ ratio: 1 });
  await game.picture('mist', { languages: ['en'] });
  await game.page.getByTestId('way').evaluate((way) => way.scrollTo({ top: 0 }));

  // a friend beside the way opens its page
  await game.page.getByTestId('friend-fortling').click();
  await game.at('species');
  await game.page.getByTestId('back').click();
  await game.at('saga');

  // the present is fetched on the postcard, once
  await game.page.getByTestId('stop-ch-05').click();
  await expect(next(game)).toHaveAccessibleName('Open the present');
  await game.picture('card-present', { also: ['small', 'tablet'] });
  const { thread } = (await player(game)).wallet;
  await next(game).click();
  await expect(next(game)).toHaveAccessibleName('Done');
  expect((await player(game)).wallet.thread).toBeGreaterThan(thread);
  await game.picture('card-done', { also: ['small'] });
  await next(game).click();
  await game.at('saga');
  await expect(game.page.getByTestId('stop-ch-05')).toHaveAccessibleName('Something for the Heart. Done. 3 stars.');
});

test('the shelf: a finished globe, the one after it, and one that is still asleep', async ({ game }) => {
  await game.open({ age: 'kid' });
  await makeFriends(game, ['quiltimoth', 'fortling', 'plumpo', 'snoozle']);
  await notesAreGone(game);
  await goToStage(game, 'ch-12', { done: true });
  await game.tap('Journey');
  await expect(big(game)).toHaveAccessibleName('What happened then');
  await game.picture('finished', { also: ['small', 'tablet'] });
  await heard(game, 'cozy-hollow');
  await expect(big(game)).toHaveAccessibleName('To Backyard Wilds');

  await game.page.getByTestId('globe-puddle-harbor').click();
  await expect(game.text('Puddle Harbor is still asleep. It wakes up when Backyard Wilds shines again.')).toBeVisible();
  await expect(game.page.getByTestId('globe-cozy-hollow')).toHaveAttribute('aria-selected', 'true');
  await game.picture('asleep', { also: ['small'] });

  await big(game).click();
  await expect.poll(async () => (await player(game)).realm).toBe('backyard-wilds');
  await expect(game.page.getByTestId('globe-backyard-wilds')).toHaveAttribute('aria-selected', 'true');
  await expect(big(game)).toHaveAccessibleName('Listen to the story');
  await heard(game, 'backyard-wilds');
  await expect(big(game)).toHaveAccessibleName('Go on: Into the Long Grass');
  await expect(game.page.getByTestId('asleep'), 'the note belongs to the old place').toHaveCount(0);
  await game.picture('second-globe', { also: ['small', 'tablet'] });

  // looking at another globe is only looking
  await game.page.getByTestId('globe-cozy-hollow').click();
  await expect(big(game)).toHaveAccessibleName('To Cozy Hollow');
  expect((await player(game)).realm).toBe('backyard-wilds');

  // a card of another globe leads there first, and nobody leaves in the middle of a meeting
  await openCard(game, 'ch-12');
  await expect(next(game)).toHaveAccessibleName('To Cozy Hollow');
  await game.picture('card-elsewhere', { languages: ['en'] });
  await game.do((g) => {
    g.stores.game.setState(({ player: now }) => ({
      player: { ...now, encounter: { speciesId: 'mossling' } as unknown as typeof now.encounter },
    }));
  });
  await next(game).click();
  await expect(game.text('One thing at a time. Let’s finish this first.')).toBeVisible();
  expect((await player(game)).realm).toBe('backyard-wilds');
  await game.do((g) => g.stores.game.setState(({ player: now }) => ({ player: { ...now, encounter: null } })));
  await next(game).click();
  await expect(next(game)).toHaveAccessibleName('Let’s go!');
  expect((await player(game)).realm).toBe('cozy-hollow');
});

test('all eight globes shine: the way is finished, and a walk is always right', async ({ game }) => {
  await game.open({ age: 'kid' });
  await goToStage(game, 'dl-12', { done: true });
  await heard(game, 'dreamlight-library');
  await game.tap('Journey');
  await expect(big(game)).toHaveAccessibleName('Let’s go!');
  // every guardian stands in its globe as soon as the pictures have come
  await expect(game.page.getByTestId('globe-shelf').locator('img')).toHaveCount(8, { timeout: 60_000 });
  await game.picture('all-shine', { also: ['small', 'tablet'] });
  await big(game).click();
  await game.at('globe');
});

test('the postcard of a Cheer-Off, before and after its goals', async ({ game }) => {
  await game.open({ age: 'kid' });
  await makeFriends(game, ['fortling', 'plumpo', 'snoozle']);
  await notesAreGone(game);
  await goToStage(game, 'ch-04');
  await openCard(game, 'ch-04');
  await expect(next(game)).toHaveAccessibleName('Let’s go!');
  await expect(game.page.getByTestId('together')).toHaveCount(0);
  await game.picture('card-cheer-off', { also: ['small', 'tablet'] });
  await game.page.getByTestId('back').click();

  await goToStage(game, 'ch-04', { ready: true });
  await openCard(game, 'ch-04');
  await expect(next(game)).toHaveAccessibleName((await has(game, 'match')) ? 'To the Cheer-Off' : 'Let’s go!');
  await expect(game.page.getByTestId('together')).toHaveCount((await has(game, 'coop')) ? 1 : 0);
  await game.picture('card-ready', { also: ['small', 'tablet'] });
  if (await has(game, 'match')) {
    await next(game).click();
    await game.at('match');
  }
});

test('whoever looks ahead is led to the stop that comes first, and one touch leads back', async ({ game }) => {
  await game.open({ age: 'kid' });
  await goToStage(game, 'ch-04');
  await game.tap('Journey');
  await game.page.getByTestId('stop-ch-06').click();
  await expect(next(game)).toHaveAccessibleName('First: Pyjama Pals');
  await game.picture('card-ahead', { also: ['small'] });
  await next(game).click();
  await expect(next(game)).toHaveAccessibleName('Let’s go!');
  await expect(game.page.getByTestId('guests')).toBeVisible();
  await game.page.getByTestId('back').last().click();
  await game.at('saga');
});

test('after its Cheer-Off the guardian waits for the next walk', async ({ game }) => {
  await game.open({ age: 'kid' });
  await makeFriends(game, STRONG_TEAM, STRONG);
  await notesAreGone(game);
  await goToStage(game, 'ch-12', { ready: true });
  await winCheerOff(game, 'ch-12');
  await notesAreGone(game);
  await openCard(game, 'ch-12');
  await expect(game.page.getByLabel(/^Wick\. Quiltimoth is waiting for you on the next walk\.$/)).toBeVisible();
  await expect(next(game)).toHaveAccessibleName('Let’s go!');
  await game.picture('card-guardian', { also: ['small', 'tablet'] });
});

test('a Lantern Key opens the walking goal, after a question, and only where it fits', async ({ game }) => {
  await game.open({ age: 'adult' });
  await goToStage(game, 'ch-06');
  await openCard(game, 'ch-06');
  await expect(game.page.getByTestId('lantern-key'), 'nobody hears of a key that is not there').toHaveCount(0);
  await game.do((g) => g.give([{ type: 'item', id: 'lantern-key', qty: 2 }]));
  await expect(game.page.getByTestId('lantern-key')).toBeVisible();
  await game.page.getByTestId('lantern-key').scrollIntoViewIfNeeded();
  await game.picture('card-key', { also: ['small'] });
  await game.page.getByTestId('lantern-key').click();
  await game.picture('key-question', { languages: ['en'] });
  await game.tap('Not now');
  await game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
  await game.page.getByTestId('lantern-key').click();
  await game.picture('key-question', { also: ['small'], languages: ['es'] });
  await game.tap('Ahora no');
  await game.do((g) => g.stores.device.getState().change({ locale: 'en' }));
  expect((await player(game)).bag['lantern-key']).toBe(2);
  await game.page.getByTestId('lantern-key').click();
  await game.tap('Open the gate');
  await expect.poll(async () => (await player(game)).bag['lantern-key']).toBe(1);
  expect((await player(game)).realms['cozy-hollow']!.stages['ch-06']!.goals[0]).toBe(1500);
  await expect(game.page.getByTestId('lantern-key'), 'this gate is open now').toHaveCount(0);
});

test('every kind of goal can be understood from its picture', async ({ game }) => {
  await game.open({ age: 'kid' });
  for (const id of ['ch-02', 'ch-03', 'ch-05', 'ch-08', 'ch-10', 'ch-11']) {
    await goToStage(game, id);
    await openCard(game, id);
    await game.picture(`goals-${id}`, { also: ['small'] });
    await game.page.getByTestId('back').click();
    await game.at('globe');
  }
  // three treats wait in the garden
  await goToStage(game, 'ch-05');
  await openCard(game, 'ch-05');
  const garden = await has(game, 'garden');
  await expect(next(game)).toHaveAccessibleName(garden ? 'To the garden' : 'Let’s go!');
  await next(game).click();
  await game.at(garden ? 'garden' : 'globe');
});

test('a stage that this version does not know has a way back', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => g.nav.push('stage', { id: 'xx-99' }));
  await expect(game.control('Back')).toBeVisible();
  await game.picture('unknown', { also: ['small'] });
  await game.tap('Back');
  await game.at('globe');
});

test('zz where the way goes', async ({ game }) => {
  await game.open({ age: 'kid' });
  await goToStage(game, 'ch-06');
  await game.tap('Journey');
  await game.settled();
  const way = game.page.getByTestId('way');
  await way.evaluate((node) => {
    const log: string[] = [];
    (globalThis as unknown as { log: string[] }).log = log;
    const real = node.scrollTo.bind(node);
    node.scrollTo = ((...a: unknown[]) => {
      log.push(`scrollTo ${JSON.stringify(a)}`);
      (real as (...b: unknown[]) => void)(...a);
    }) as typeof node.scrollTo;
    const real2 = node.scroll.bind(node);
    node.scroll = ((...a: unknown[]) => {
      log.push(`scroll ${JSON.stringify(a)} ${new Error('x').stack?.slice(0, 600)}`);
      (real2 as (...b: unknown[]) => void)(...a);
    }) as typeof node.scroll;
    node.addEventListener('scroll', () => log.push(`at ${node.scrollTop} of ${node.scrollHeight}/${node.clientHeight}`));
  });
  await way.evaluate((node) => node.scrollTo({ top: node.scrollHeight }));
  await game.page.waitForTimeout(1500);
  await way.evaluate((node) => node.scrollTo({ top: 200 }));
  await game.page.waitForTimeout(1500);
  console.log((await game.page.evaluate(() => (globalThis as unknown as { log: string[] }).log)).join('\n'));
});
