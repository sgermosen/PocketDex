/** For a few minutes only: sharp pictures that show the owner how far the game is. Whoever finds this file after 04:30 UTC deletes it. */
import type { StageScene } from '../apps/mobile/src/contracts/stage.ts';
import type { Game } from './support/game.ts';
import { expect, test } from './support/game.ts';
import { stopTime } from './support/meet.ts';

test.setTimeout(480_000);
test.use({ deviceScaleFactor: 2 });

const FAMILY = [
  'snoozle',
  'plumpo',
  'fortling',
  'flaplet',
  'mallowink',
  'blockle',
  'pillowallop',
  'lampkin',
  'bedgehog',
  'cocoamoo',
  'hugworn',
  'soxolo',
];
const spanish = (game: Game) => game.do((g) => g.stores.device.getState().change({ locale: 'es' }));
/** Only the 3D picture, without the buttons of a screen. */
const alone = (game: Game) =>
  game.page.addStyleTag({
    content:
      'body * { visibility: hidden !important } canvas, [data-testid="stage-touch"] { visibility: visible !important }',
  });
const there = async (game: Game) => {
  const [ready, awaited] = await game.do(async (g) => [await g.stage(300_000, 1.5), g.awaited()] as const);
  if (!ready) console.log('still missing:', awaited.join(' '));
};
const walk = (game: Game) =>
  game.do(async (g) => {
    g.run({ type: 'flag', key: 'tip:map', value: 1 });
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
  });

for (const [name, at] of [
  ['garden-day', '2026-05-30T15:00'],
  ['garden-night', '2026-05-25T21:00'],
] as const)
  test(name, async ({ game }) => {
    await game.open({ age: 'kid', stage: true, at });
    await alone(game);
    await game.do((g, friends) => {
      g.give(friends.map((speciesId) => ({ type: 'creature', speciesId })));
      g.scene({ kind: 'garden' }, { top: 60, bottom: 90 });
    }, FAMILY);
    await there(game);
    await game.picture(name, { languages: ['es'] });
  });

test('encounter', async ({ game }) => {
  await game.open({ age: 'kid', stage: true });
  await spanish(game);
  await walk(game);
  await stopTime(game);
  await game.do((g) => {
    g.run({ type: 'purify.start', from: { kind: 'personal', id: g.call('snoozle') }, mode: 'steps' });
  });
  await game.at('encounter');
  await expect(game.page.getByTestId('feeling-question').filter({ visible: true })).toBeVisible({ timeout: 200_000 });
  await there(game);
  await game.picture('encounter', { languages: ['es'] });
});

test('walk', async ({ game }) => {
  await game.open({ age: 'kid', stage: true });
  await spanish(game);
  await walk(game);
  await game.do(async (g) => {
    await g.walk(60, 20);
    g.call('plumpo');
  });
  await there(game);
  await game.picture('walk', { languages: ['es'] });
});

test('scenes', async ({ game }) => {
  await game.open({ age: 'kid', stage: true });
  await alone(game);
  const keeper = await game.do((g) => {
    const { profile, wardrobe } = g.state().player;
    return { avatar: profile.avatar, equipped: wardrobe.equipped };
  });
  const friend = (speciesId: string) => ({ key: speciesId, speciesId });
  const scenes: Record<string, StageScene> = {
    campfire: { kind: 'campfire', friends: [friend('snoozle'), friend('plumpo'), friend('mallowink')], keeper },
    photo: {
      kind: 'photo',
      creatures: [friend('bedgehog'), friend('snoozle'), friend('cocoamoo')],
      realm: 'cozy-hollow',
      keeper,
    },
    clear: { kind: 'encounter', creature: friend('mallowink'), mist: 0, realm: 'cozy-hollow' },
  };
  for (const [name, scene] of Object.entries(scenes)) {
    await game.do((g, wanted) => g.scene(wanted), scene);
    await there(game);
    await game.picture(name, { languages: ['es'] });
  }
});
