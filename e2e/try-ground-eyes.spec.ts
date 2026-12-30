/** Scratch of T-280: the first walk as five people see it. Deleted when that task is finished. */
import type { content } from '@game/content';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';

type RealmId = (typeof content.realms)[number]['id'];
test.setTimeout(900_000);

const walk = async (game: Game, realm: RealmId = 'cozy-hollow', town = false): Promise<void> => {
  await game.do(
    async (g, { realm, town }) => {
      await g.services.assets.ensure(realm).catch(() => undefined);
      if (town) await g.place();
      g.stores.game.setState(({ player }) => ({ player: { ...player, realm } }));
      g.nav.reset('globe');
      g.run({ type: 'outing.start', together: true });
      await g.move('steps');
      await g.walk(40, 20);
    },
    { realm, town },
  );
  await game.everythingOnStage({ seconds: 80 });
};

for (const realm of [
  'backyard-wilds',
  'puddle-harbor',
  'crumb-kingdom',
  'hullabaloo-fair',
  'echo-attic',
  'snowdrift-lane',
  'dreamlight-library',
] as RealmId[])
  test(`eyes globe ${realm}`, async ({ game }) => {
    await game.open({ age: 'kid', stage: true });
    await walk(game, realm);
    await game.picture(`${realm}-day`, { languages: ['en'] });
    await game.do((g) => {
      const { player } = g.stores.game.getState();
      const outing = player.outing!;
      g.stores.game.setState({ player: { ...player, outing: { ...outing, activeMs: outing.daylightMs * 0.93 } } });
    });
    await game.everythingOnStage({ seconds: 60, longer: 3 });
    await game.picture(`${realm}-evening`, { languages: ['en'] });
  });

test('eyes people: a Spanish family without a network on the smallest phone and on a tablet', async ({ game }) => {
  await game.open({ age: 'kid', stage: true, size: 'small' });
  await game.do((g) => {
    g.offline(true);
    g.stores.device.getState().change({ locale: 'es' });
  });
  await walk(game);
  await game.picture('spanish', { languages: ['es'], also: ['tablet'] });
});

test('eyes people: a grandmother with the largest letters, big buttons, calm, read aloud, left hand', async ({
  game,
}) => {
  await game.open({ age: 'adult', stage: true, letters: 2 });
  await game.do((g) =>
    g.stores.device
      .getState()
      .change({ bigButtons: true, calmMotion: true, leftHanded: true, readAloud: true }),
  );
  await walk(game);
  await game.do((g) => g.call('snoozle'));
  await game.everythingOnStage({ seconds: 60 });
  await game.picture('grandmother', { languages: ['en', 'es'], also: ['small'] });
  console.log(await game.page.locator('body').ariaSnapshot());
});

test('eyes people: a child of four drums on the walk, one of nine runs through it', async ({ game }) => {
  await game.open({ age: 'little', stage: true });
  await walk(game);
  await game.picture('drum-before', { languages: ['en'] });
  for (let i = 0; i < 24; i++) {
    const [x, y] = [60 + ((i * 71) % 230), 230 + ((i * 53) % 270)];
    await game.page.mouse.click(x, y, { clickCount: 1 + (i % 2) });
  }
  await game.settled();
  await game.picture('drum-after', { languages: ['en'] });
  // 300 m in one go: the ground has to be there under the feet, and things beside the way
  for (let i = 1; i <= 3; i++) {
    await game.do((g, i) => g.walk(100, 20 + i * 40, undefined), i);
    await game.everythingOnStage({ seconds: 60 });
    await game.picture(`run-${i}`, { languages: ['en'] });
  }
  expect(game.trouble).toEqual([]);
});

test('eyes town: a real street with the quilt, somebody with everything', async ({ game }) => {
  await game.open({ age: 'adult', stage: true });
  await walk(game, 'cozy-hollow', true);
  await game.picture('town', { languages: ['en'], also: ['tablet'] });
});
