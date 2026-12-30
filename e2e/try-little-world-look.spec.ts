/** Scratch: how the little world looks. Deleted when T-180 is finished. */
import type { Game } from './support/game.ts';
import { SIZES, test } from './support/game.ts';

const REALMS = [
  'cozy-hollow',
  'backyard-wilds',
  'puddle-harbor',
  'crumb-kingdom',
  'hullabaloo-fair',
  'echo-attic',
  'snowdrift-lane',
  'dreamlight-library',
] as const;
const short = (realm: string): string => realm.split('-')[0]!;

async function alone(game: Game): Promise<void> {
  await game.page.addStyleTag({
    content: `body * { visibility: hidden !important }
      canvas, [data-testid="stage-touch"] { visibility: visible !important }`,
  });
}
async function show(game: Game, realm: string, covers = { top: 90, bottom: 300 }): Promise<string> {
  const start = Date.now();
  const told = await game.do(
    async (g, { realm, covers }) => {
      g.stores.game.setState(({ player }) => ({ player: { ...player, realm } }) as never);
      g.scene({ kind: 'globe', view: 'overview' }, covers);
      const ready = await g.stage(100_000, 0.6);
      return `${ready} ${g.awaited().join()}`;
    },
    { realm, covers },
  );
  return `${realm} ${told} ${Math.round((Date.now() - start) / 1000)} s`;
}

test.setTimeout(540_000);

test('look first', async ({ game }) => {
  await game.page.setViewportSize({ width: 300, height: 480 });
  await game.open({ age: 'kid', stage: true });
  await alone(game);
  await game.do((g) => g.quality('low'));
  console.log(await show(game, 'cozy-hollow', { top: 20, bottom: 60 }));
  await game.picture('first-low', { languages: ['en'] });
  await game.do((g) => g.quality('normal'));
  console.log(await show(game, 'snowdrift-lane', { top: 20, bottom: 60 }));
  await game.picture('first-snow', { languages: ['en'] });
});

for (const light of ['asleep', 'day'] as const)
  for (const half of [0, 1])
    test(`look ${light} ${half}`, async ({ game }) => {
      await game.page.setViewportSize(SIZES.phone);
      await game.open({ age: 'kid', stage: true });
      await alone(game);
      await game.do((g, light) => {
        g.quality('normal');
        if (light === 'day') g.run({ type: 'outing.start', together: true });
      }, light);
      for (const realm of REALMS.slice(half * 4, half * 4 + 4)) {
        console.log(await show(game, realm));
        await game.picture(`${light}-${short(realm)}`, { languages: ['en'] });
      }
    });

test('look flight', async ({ game }) => {
  await game.page.setViewportSize(SIZES.phone);
  await game.open({ age: 'kid', stage: true });
  await alone(game);
  await game.do(async (g) => {
    g.quality('normal');
    await g.place();
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
    g.scene({ kind: 'globe', view: 'follow' }, { top: 90, bottom: 220 });
    await g.stage(60_000);
  });
  for (let i = 0; i < 26; i++) await game.picture(`flight-${String(i).padStart(2, '0')}`, { languages: ['en'] });
});
