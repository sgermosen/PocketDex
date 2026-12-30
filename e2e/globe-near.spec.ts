/** Somebody and a well at the same time: two pictures, two buttons and a sentence share the narrowest line of the game. */

import { largeLetters } from './support/evening.ts';
import { lowWindows } from './support/friendly.ts';
import type { Game } from './support/game.ts';
import { expect, SIZES, test } from './support/game.ts';
import { unlikeOnAPhone } from './support/phone-layout.ts';

/** Who lives around a player is chosen by chance. Those have been met already: only the one that the test has called is there. */
async function onlyWhoWasCalled(game: Game): Promise<void> {
  await expect.poll(async () => (await game.state()).world.near.length).toBeGreaterThan(0);
  await game.do((g) => {
    const met = g
      .state()
      .world.near.flatMap(({ from }) => (from.kind === 'wild' ? [`s:${from.slot}:${from.window}`] : []));
    const claims = Object.fromEntries(met.map((key) => [key, Number.MAX_SAFE_INTEGER]));
    g.stores.game.setState(({ player }) => ({ player: { ...player, claims: { ...player.claims, ...claims } } }));
  });
}

test('large letters on the smallest phone: no line ends under the edge of the panel, and an ear still gets the way', async ({
  game,
}) => {
  await game.open({ age: 'kid', size: 'small', letters: 1.3 });
  await game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
    g.call('carrydoor');
  });
  await onlyWhoWasCalled(game);
  await expect(game.control(/^Say hello/)).toBeEnabled();
  for (const [locale, title, way] of [
    ['en', 'Somebody is there', 'right beside you'],
    ['es', 'Hay alguien ahí', 'a tu lado'],
  ] as const) {
    await game.do((g, tongue) => g.stores.device.getState().change({ locale: tongue }), locale);
    await expect(game.text(title)).toBeVisible();
    await game.settled();
    expect(await lowWindows(game.page.getByTestId('screen-globe'))).toEqual([]);
    await expect(game.page.getByLabel(new RegExp(`${title}.*${way}`))).toBeVisible();
  }
  await game.picture('large-letters');
});

test('somebody beside a well: one thing while they walk, both when they stand, and every word can be read', async ({
  game,
}) => {
  await game.open({ age: 'kid', size: 'small' });
  await game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
    g.call('carrydoor');
    g.well();
  });
  await onlyWhoWasCalled(game);
  // the walk goes on while the pictures are taken
  await game.do((g) => void g.walk(25, 45, { live: true }));

  const well = game.control('Open the well');
  await expect(game.text(/First we stand still/)).toBeVisible();
  await expect(well).toBeHidden();
  await game.picture('walks');

  await expect(well).toBeVisible({ timeout: 40_000 });
  await expect(game.text('right beside you')).toBeVisible();
  await game.picture('stands', { also: ['phone', 'tablet'] });

  // in Spanish it has the widest name of the album, and that is one word
  await game.do((g) =>
    g.stores.game.setState(({ player }) => ({
      player: { ...player, album: { ...player.album, carrydoor: { seen: 1, purified: 1 } as never } },
    })),
  );
  await expect(game.text('Carrydoor')).toBeVisible();
  await game.picture('friend', { also: ['phone'] });

  await largeLetters(game);
  await game.picture('friend-large-letters', { languages: ['en'] });
});

test('large letters on the smallest phone: the first sentence of Wick has the whole screen, and ends above the tabs of a phone, too', async ({
  game,
}) => {
  await game.open({ age: 'kid', size: 'small', letters: 1.3 });
  await game.do((g) => g.run({ type: 'outing.start', together: true }));
  await onlyWhoWasCalled(game);
  for (const [locale, sentence] of [
    ['en', /The map is a picture, not a guide/],
    ['es', /El mapa es un dibujo, no una guía/],
  ] as const) {
    await game.do((g, tongue) => g.stores.device.getState().change({ locale: tongue }), locale);
    await expect(game.text(sentence)).toBeVisible();
    await game.settled();
    expect(await unlikeOnAPhone(game.page), locale).toEqual([]);
  }
  await game.picture('first-sentence');
  await game.do((g) => g.walk(60, 45));
  await expect(game.page.getByTestId('quests'), 'the round buttons are back').toBeVisible();
});

test('what was earned shows up beside the keeper, and never lies on the way to the campfire', async ({ game }) => {
  await game.open({ age: 'kid' });
  await game.do((g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
  });
  const thread = game.page.getByTestId('hud-thread');
  const fire = game.page.getByTestId('to-campfire');
  for (const size of ['phone', 'small'] as const)
    for (const leftHanded of [false, true]) {
      await game.page.setViewportSize(SIZES[size]);
      await game.do((g, left) => g.stores.device.getState().change({ leftHanded: left }), leftHanded);
      await expect(thread, 'the one before has gone').toHaveCount(0);
      await game.do((g) => g.give([{ type: 'thread', amount: 45 }]));
      await expect(thread).toBeVisible();
      const [pill, button] = [(await thread.boundingBox())!, (await fire.boundingBox())!];
      const between = Math.max(
        button.x - (pill.x + pill.width),
        pill.x - (button.x + button.width),
        button.y - (pill.y + pill.height),
      );
      expect(between, `points between them, ${size}, ${leftHanded ? 'left' : 'right'} hand`).toBeGreaterThan(0);
    }
});
