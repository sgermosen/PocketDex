/** Scratch: what the running game does when something does not work out, and where somebody could feel hurried. */
import { content } from '@game/content';
import { effectOn } from '@game/core';
import type { Game } from './support/game.ts';
import { expect, PATIENCE, test } from './support/game.ts';
import { goToStage, makeFriends, notesAreGone } from './support/journey.ts';

const MAY = '2026-05-25T15:00';
const part = (game: Game, id: string | RegExp) => game.page.getByTestId(id).filter({ visible: true });
const words = (game: Game): Promise<string> =>
  // biome-ignore lint/performance/useDomNodeTextContent: only what somebody could read
  game.page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ').trim());
const tell = async (game: Game, title: string): Promise<void> => console.log(`¶ ${title}: ${await words(game)}`);
const toy = (game: Game, id: string) => part(game, `match-${id}`);
const known = (id: string) => content.speciesById.get(id)!;

async function out(game: Game) {
  await game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
  });
}

test('a Cheer-Off that is not won', async ({ game }) => {
  test.setTimeout(240_000);
  await game.open({ age: 'kid' });
  await makeFriends(game, ['plumpo']);
  await game.do((g) => g.stores.device.getState().change({ bigButtons: true }));
  await goToStage(game, 'ch-12', { ready: true });
  await notesAreGone(game);
  await game.do((g) => g.nav.push('stage', { id: 'ch-12' }));
  await tell(game, 'the postcard before');
  await game.tap('To the Cheer-Off');
  await game.at('match');
  await toy(game, 'start').click();
  for (let step = 0; step < 900 && !(await toy(game, 'lost').count()); step++) {
    for (const id of ['guard', 'special', 'cheer']) {
      const one = toy(game, id);
      if ((await one.count()) && (await one.isEnabled().catch(() => false))) {
        await one.click({ timeout: 500 }).catch(() => undefined);
        break;
      }
    }
    await game.page.waitForTimeout(60);
  }
  await expect(toy(game, 'lost')).toBeVisible();
  await tell(game, 'not won, alone');
  await game.picture('not-won-alone', { also: ['small', 'tablet'] });
  await toy(game, 'later').click();
  await game.settled();
  await tell(game, 'the postcard after');
  await game.picture('postcard-after', { also: ['small'] });
});

test('a Brumigo that needs a walk, and its Mist when it is found again', async ({ game }) => {
  test.setTimeout(240_000);
  await game.open({ age: 'kid' });
  await makeFriends(game, ['snoozle']);
  await out(game);
  await notesAreGone(game);
  const who = known('hushabye');
  await game.do(
    (g, { mood, soft }) => {
      const now = () => g.stores.game.getState().player.encounter!;
      g.run({ type: 'purify.start', from: { kind: 'personal', id: g.call('hushabye') }, mode: 'steps' });
      g.run({ type: 'purify.feeling', guess: mood });
      while (now().round < now().rounds) {
        const charm = now().charms.find((one) => !soft.includes(one)) ?? now().charms[0]!;
        g.run({ type: 'purify.round', charm, score: 0 });
      }
    },
    { mood: who.mood, soft: (['cozy', 'splash', 'bloom', 'breeze', 'pebble', 'frost', 'zap', 'tune', 'sweet', 'dream', 'shine', 'play'] as const).filter((one) => effectOn(one, who) === 'soft') },
  );
  await game.at('encounter');
  await tell(game, 'the last round');
  const { charms } = (await game.state()).player.encounter!;
  const worst = charms.find((one) => effectOn(one, who) === 'prickly') ?? charms.find((one) => effectOn(one, who) === 'plain')!;
  await part(game, `charm-${worst}`).click();
  await part(game, 'game-enough').click({ timeout: 30_000 * PATIENCE });
  await expect(part(game, 'encounter-go-on')).toBeVisible({ timeout: 30_000 * PATIENCE });
  await tell(game, 'it needs a walk');
  console.log('¶ what waits:', JSON.stringify((await game.state()).player.trails));
  await part(game, 'encounter-go-on').click();
  await game.at('globe');
  await game.settled();
  await tell(game, 'back on the globe');
  await game.picture('trail', { also: ['small'] });
  await game.do((g) => g.walk(160, 45));
  await game.settled();
  await tell(game, 'after 160 metres');
  console.log('¶ who is there:', JSON.stringify((await game.state()).player.personal));
  const [id] = (await game.state()).player.personal.filter((one) => one.kind === 'trail').map((one) => one.id);
  await game.do((g, id) => g.run({ type: 'purify.start', from: { kind: 'personal', id }, mode: 'steps' }), id!);
  await game.at('encounter');
  await tell(game, 'found again');
  console.log('¶ its Mist:', JSON.stringify((await game.state()).player.encounter));
  await game.picture('found-again', { languages: ['en'] });
  await game.settled(3_000);
  await tell(game, 'found again, next beat');
  await game.picture('found-again-next', { languages: ['en'] });
});

test('not enough Light', async ({ game }) => {
  await game.open({ age: 'kid' });
  await makeFriends(game, ['snoozle']);
  await out(game);
  await notesAreGone(game);
  await game.do((g) => {
    g.call('flaplet');
    g.stores.game.setState(({ player }) => ({ player: { ...player, light: { ...player.light, current: 0 } } }));
  });
  await expect(part(game, 'say-hello')).toBeVisible();
  await tell(game, 'an empty lantern, before');
  await part(game, 'say-hello').click();
  await game.settled();
  await tell(game, 'an empty lantern, after');
  await game.picture('no-light', { also: ['small', 'tablet'] });
});

test('every word about time', async ({ game }) => {
  test.setTimeout(300_000);
  await game.open({ age: 'kid', at: MAY });
  await makeFriends(game, ['snoozle', 'fortling']);
  await game.do((g) => {
    g.give(
      ['wind-chime', 'chime-frost', 'warm-blanket', 'firefly-jar', 'looking-glass', 'seed-small', 'cloud-ride']
        .filter((id) => g.stores.game.getState().content.itemById.has(id))
        .map((id) => ({ type: 'item' as const, id, qty: 2 })),
    );
    g.run({ type: 'pot.plant', pot: 1, item: 'seed-small' });
  });
  await out(game);
  await notesAreGone(game);
  await game.do((g) => {
    const { content: all } = g.stores.game.getState();
    for (const { id, kind } of all.items) if (kind !== 'treat') g.run({ type: 'item.use', item: id });
    g.well();
  });
  await expect(part(game, 'open-well').or(part(game, 'other-reach'))).toBeVisible();
  if (await part(game, 'open-well').count()) await part(game, 'open-well').click();
  else await part(game, 'other-reach').click();
  await game.settled();
  await tell(game, 'a well was opened');
  await game.page.waitForTimeout(6_000);
  await tell(game, 'the well a moment later');
  await game.picture('well-later', { languages: ['en', 'es'] });
  // an old well of the map that rests
  const wells = await game.do((g) => g.state().world.wells);
  console.log('¶ wells:', JSON.stringify(wells.slice(0, 4)));
  for (const place of ['bag', 'quests', 'shop'] as const) {
    await game.do((g, to) => g.nav.push(to), place);
    await game.at(place);
    await game.settled();
    await tell(game, `with everything running: ${place}`);
    await game.picture(`running-${place}`, { also: ['small'] });
    await game.do((g) => g.nav.back());
  }
  await game.do((g) => g.nav.reset('garden'));
  await game.settled();
  await tell(game, 'garden');
  await game.do((g) => g.festival('home-lights'));
  await game.do((g) => g.nav.reset('globe'));
  await game.settled();
  await tell(game, 'globe during a festival');
  await game.do((g) => g.nav.push('festival'));
  await game.settled(3_000);
  await tell(game, 'the poster');
  await game.picture('poster', { also: ['small'] });
});

test('a hat is bought, picture by picture', async ({ game }) => {
  await game.open({ age: 'kid', at: MAY });
  await game.do((g) => {
    g.stores.game.setState(({ player }) => ({ player: { ...player, wallet: { ...player.wallet, buttons: 3_000 } } }));
    g.nav.push('shop', { shelf: 'wardrobe' });
  });
  await game.at('shop');
  await game.tap(/^Big Sun Hat/);
  await game.settled();
  await game.photo('shop-0');
  await part(game, 'buy').click();
  for (let i = 1; i <= 7; i++) {
    await game.page.waitForTimeout(110);
    await game.photo(`shop-${i}`);
  }
  await tell(game, 'the stall after buying');
  console.log('¶ sounds:', JSON.stringify((await game.do((g) => g.diary())).sounds.slice(-6)));
});

test('the way ahead', async ({ game }) => {
  await game.open({ age: 'kid' });
  await makeFriends(game, ['snoozle', 'fortling', 'plumpo']);
  await goToStage(game, 'ch-05');
  await notesAreGone(game);
  await game.do((g) => {
    g.run({ type: 'realm.introSeen', realm: 'cozy-hollow' });
    g.nav.reset('saga');
  });
  await game.settled();
  const stops = await game.page.getByTestId(/^stop-/).evaluateAll((all) => all.map((one) => one.getAttribute('aria-label')));
  console.log('¶ stops:', JSON.stringify(stops));
  await tell(game, 'the way');
  await game.picture('way', { also: ['small'] });
});

test('three shortcuts on one day', async ({ game }) => {
  test.setTimeout(200_000);
  await game.open({ age: 'kid', at: MAY });
  await makeFriends(game, ['snoozle']);
  await game.do((g) => g.give([{ type: 'item', id: 'cloud-ride', qty: 5 }]));
  await out(game);
  await notesAreGone(game);
  for (let ride = 1; ride <= 3; ride++) {
    await game.do((g) => g.nav.push('bag', { item: 'cloud-ride' }));
    await game.at('bag');
    await game.settled();
    await tell(game, `ride ${ride}`);
    if (ride === 3) {
      await game.picture('third-ride', { also: ['small'] });
      break;
    }
    await part(game, 'use').click();
    await part(game, /^guest-/).first().click();
    if (ride === 1) await tell(game, 'who may come');
    await part(game, 'invite').click();
    await game.at('globe');
    // whoever has come is met, so that the doorstep is free
    await game.do((g) => {
      const { player, content: all } = g.stores.game.getState();
      const guest = player.personal.find((one) => one.kind === 'called')!;
      g.run({ type: 'purify.start', from: { kind: 'personal', id: guest.id }, mode: 'steps' });
      g.run({ type: 'purify.feeling', guess: all.speciesById.get(guest.speciesId)!.mood });
      for (let i = 0; i < 6 && g.stores.game.getState().player.encounter?.phase === 'soothe'; i++)
        g.run({ type: 'purify.round', charm: g.stores.game.getState().player.encounter!.charms[0]!, score: 1 });
      if (g.stores.game.getState().player.encounter?.phase === 'ribbon') g.run({ type: 'purify.seal', quality: 1 });
      else g.run({ type: 'purify.leave' });
      g.nav.reset('globe');
    });
  }
});
