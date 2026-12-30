/**
 * A phone that asks for less motion ("Reduce motion" of an iPhone, "Remove animations" of Android). What only looks pretty stands still there. What
 * a child follows with a finger still takes its time: the library would end every animation at once. The Cheer-Off has its own test of this kind.
 */
import { content } from '@game/content';
import { ELEMENTS, effectOn } from '@game/core';
import type { Game } from './support/game.ts';
import { expect, PATIENCE, test } from './support/game.ts';
import { holdTime, pass } from './support/games.ts';

const ends = (game: Game) => game.do((g) => g.state().player.encounter === null);

test('a ribbon that is held draws itself slowly', async ({ game }) => {
  await game.page.emulateMedia({ reducedMotion: 'reduce' });
  await game.open({ age: 'adult' });
  const plumpo = content.speciesById.get('plumpo')!;
  const { id, mood } = plumpo;
  const soft = ELEMENTS.filter((charm) => effectOn(charm, plumpo) === 'soft');
  await game.do(
    async (g, { id, mood, soft }) => {
      g.stores.device.getState().change({ bigButtons: true });
      g.run({ type: 'flag', key: 'tip:map', value: 1 });
      g.run({ type: 'outing.start', together: true });
      await g.move('steps');
      g.run({ type: 'purify.start', from: { kind: 'personal', id: g.call(id) }, mode: 'steps' });
      g.run({ type: 'purify.feeling', guess: mood });
      const now = () => g.stores.game.getState().player.encounter!;
      while (now().phase === 'soothe')
        g.run({
          type: 'purify.round',
          charm: now().charms.find((one) => soft.includes(one)) ?? now().charms[0]!,
          score: 1,
        });
    },
    { id, mood, soft },
  );
  await game.at('encounter');
  await expect(game.page.getByTestId('ribbon-hold-1')).toBeVisible();
  // the first moments of a page catch every touch, and they are over by the clock: once it stands still they would last for ever
  await expect(game.page.getByTestId('first-moments')).toHaveCount(0);
  // a whole ribbon takes three seconds, and on a busy machine a finger stays longer than it was told
  await holdTime(game);
  await game.hold(['Hold'], () => pass(game, 0.7));
  await game.page.waitForTimeout(700);
  expect(await ends(game), 'half a ribbon after a short while').toBe(false);
  await game.hold(['Hold'], () =>
    expect(async () => {
      await pass(game, 0.5);
      expect(await ends(game)).toBe(true);
    }).toPass({ timeout: 15_000 * PATIENCE }),
  );
});

test('under a page of paper the 3D picture rests, and it wakes up again', async ({ game }) => {
  test.setTimeout(120_000 * PATIENCE);
  await game.page.emulateMedia({ reducedMotion: 'reduce' });
  await game.open({ age: 'adult', stage: true });
  const rests = () => game.do((g) => g.state().stageRests);
  for (const page of ['credits', 'family'] as const) {
    await game.do((g, page) => g.nav.push(page), page);
    await expect.poll(rests, { message: page }).toBe(true);
    await game.do((g) => g.nav.reset('globe'));
    await expect.poll(rests, { message: `after ${page}` }).toBe(false);
  }
});
