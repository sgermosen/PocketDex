/** Scratch: five people play with the bag. Goes away again. */
import { content } from '@game/content';
import { largeLetters } from './support/evening.ts';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { goToStage, makeFriends } from './support/journey.ts';
import { listen } from './support/voice.ts';

const MAY = '2026-05-25T15:00';
const EVERYTHING = Object.fromEntries(content.items.map(({ id }, i) => [id, (i % 3) + 1]));
const player = async (game: Game) => (await game.state()).player;
const patch = (game: Game, what: object) =>
  game.do((g, some) => g.stores.game.setState(({ player: before }) => ({ player: { ...before, ...some } })), what);
const open = (game: Game, item?: string) => game.do((g, id) => g.nav.push('bag', id ? { item: id } : undefined), item);
const walk = (game: Game) => game.do((g) => g.run({ type: 'outing.start', together: true }));
const pick = (game: Game, id: string) => game.page.getByTestId(`thing-${id}`).click();
const button = (game: Game) => game.page.getByTestId('do');
const shot = async (game: Game, name: string) => {
  await game.settled(500);
  await game.page.screenshot({ path: `.shots/try-bag/${name}.png` });
};

test('helpers', async ({ game }) => {
  test.setTimeout(240_000);
  await game.open({ age: 'little', at: MAY });
  await patch(game, { bag: EVERYTHING });
  await walk(game);
  for (const [i, id] of ['wind-chime', 'looking-glass', 'silver-thimble', 'picnic-blanket', 'story-lamp'].entries()) {
    await game.do((g, item) => void g.run({ type: 'item.use', item }), id);
    if (i === 0) await open(game);
    if (i < 3 || i === 4) await game.picture(`helpers-${i + 1}`, { also: ['small', 'tablet'], languages: ['en'] });
  }
  await game.do((g) => g.passTime(7 * 60_000));
  await game.do((g) => g.run({ type: 'outing.end' }));
  await game.picture('helpers-rest', { also: ['small'], languages: ['es'] });
});

test('wishes', async ({ game }) => {
  test.setTimeout(240_000);
  for (const [size, id] of [
    ['small', 'memory-lantern'],
    ['phone', 'moon-button'],
    ['tablet', 'moon-button'],
    ['small', 'firefly-jar'],
  ] as const) {
    await game.open({ age: 'kid', at: MAY, size });
    await patch(game, { bag: EVERYTHING, light: { ...(await player(game)).light, current: 7 } });
    await walk(game);
    await open(game, id);
    await shot(game, `wish-${size}-${id}`);
  }
});

test('grandmother', async ({ game }) => {
  test.setTimeout(400_000);
  await game.open({ age: 'senior' as never, at: MAY, size: 'small' }).catch(() => game.open({ at: MAY, size: 'small' }));
  await makeFriends(game, ['snoozle']);
  await patch(game, { bag: EVERYTHING });
  await game.do((g) => g.stores.device.getState().change({ calmMotion: true, bigButtons: true }));
  await open(game);
  for (const id of ['wind-chime', 'chime-frost', 'lantern-key', 'cloud-ride', 'firefly-jar', 'marshmallow', 'looking-glass'])
    for (const scale of [1.3, 1.5]) {
      await pick(game, id);
      await game.page.waitForTimeout(300);
      await largeLetters(game, scale);
      await shot(game, `large-${scale}-${id}`);
      await game.do((g) => g.nav.back());
      await game.at('globe');
      await game.page.waitForTimeout(500);
      await open(game);
      await game.settled(500);
    }
});

test('four years old', async ({ game }) => {
  test.setTimeout(400_000);
  const spoken = await listen(game);
  await game.open({ age: 'little', at: MAY, size: 'small' });
  await makeFriends(game, ['snoozle', 'plumpo']);
  await patch(game, { bag: EVERYTHING, light: { ...(await player(game)).light, current: 1 } });
  await game.do((g) => g.stores.device.getState().change({ readAloud: true }));
  await walk(game);
  await open(game);
  await game.settled(300);
  console.log('SAID first', JSON.stringify(await spoken()));
  // drums on the visitors
  await pick(game, 'cloud-ride');
  await button(game).dblclick();
  await game.page.waitForTimeout(80);
  await shot(game, 'drum-guests');
  console.log('SAID guests', JSON.stringify((await spoken()).slice(-6)));
  await game.page.getByTestId(/^guest-/).nth(2).dblclick();
  console.log('SAID guest', JSON.stringify((await spoken()).slice(-3)));
  // back in the middle of the way in, twice
  await game.do((g) => g.nav.back());
  await game.page.waitForTimeout(60);
  await pick(game, 'cloud-ride').catch((e) => console.log('NOT READY', String(e).slice(0, 80)));
  await button(game).click();
  await game.page.waitForTimeout(90);
  await game.do((g) => g.nav.back());
  await game.at('bag');
  await shot(game, 'drum-back');
  await pick(game, 'marshmallow');
  await button(game).dblclick();
  await game.at('creature');
  await shot(game, 'drum-feed');
  console.log('BAG after feed', JSON.stringify((await player(game)).bag.marshmallow), EVERYTHING.marshmallow);
  await game.do((g) => g.nav.back());
  await game.page.waitForTimeout(600);
  console.log('SCREEN', (await game.state()).screen);
  // a monkey: 160 quick touches anywhere on the sheet, without the close button
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const start = (await player(game)).bag;
  for (let round = 0; round < 8; round++) {
    if ((await game.state()).screen !== 'bag') {
      console.log('LEFT to', (await game.state()).screen);
      await game.do((g) => g.nav.reset('globe'));
      await game.page.waitForTimeout(600);
      await open(game);
      await game.settled(300);
    }
    for (let i = 0; i < 20; i++) {
      await game.page.touchscreen.tap(20 + random() * 280, 170 + random() * 390);
      await game.page.waitForTimeout(40 + random() * 120);
    }
    console.log('SCREEN', (await game.state()).screen);
  }
  await shot(game, 'monkey');
  const now = (await player(game)).bag;
  console.log('USED', JSON.stringify(Object.fromEntries(Object.entries(start).filter(([id, n]) => now[id] !== n).map(([id, n]) => [id, [n, now[id] ?? 0]]))));
});

test('listens', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await makeFriends(game, ['snoozle', 'plumpo', 'fortling']);
  const { stages } = content.realms[0]!;
  const gate = stages.find(({ goals }) => goals.some(({ kind }) => kind === 'walk') && goals.length > 1)!;
  await goToStage(game, gate.id);
  await patch(game, { bag: { 'firefly-jar': 1, 'wind-chime': 2, 'cloud-ride': 1, 'lantern-key': 2, 'seed-small': 1 }, light: { ...(await player(game)).light, current: 7 } });
  await walk(game);
  await game.do((g) => g.stores.device.getState().change({ leftHanded: true, locale: 'es' }));
  await game.do((g) => g.offline(true));
  await open(game);
  await game.settled();
  console.log('ARIA bag\n' + (await game.page.locator('body').ariaSnapshot()));
  await shot(game, 'left-bag');
  await button(game).click();
  await shot(game, 'left-did');
  await pick(game, 'wind-chime');
  await button(game).click();
  await pick(game, 'cloud-ride');
  await button(game).click();
  await game.settled();
  console.log('ARIA guests\n' + (await game.page.locator('body').ariaSnapshot()));
  await game.do((g) => g.nav.back());
  await pick(game, 'lantern-key');
  await button(game).click();
  await shot(game, 'key-es');
  await game.page.setViewportSize({ width: 320, height: 568 });
  await shot(game, 'key-es-small');
  await game.control('Abrir la puerta').last().click();
  await game.page.waitForTimeout(900);
  await shot(game, 'key-did');
  await game.page.waitForTimeout(2500);
  await shot(game, 'key-after');
  console.log('ARIA after\n' + (await game.page.locator('body').ariaSnapshot()));
  expect((await player(game)).bag['lantern-key']).toBe(1);
});
