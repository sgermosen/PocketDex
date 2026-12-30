import { test } from './support/game.ts';

/** Scratch: the same scenes with a glow, before and after the last layer lies over them as well. */
test('scenes that glow', async ({ game }) => {
  test.setTimeout(560_000);
  await game.open({ age: 'kid', stage: true });
  await game.do((g) => g.quality('normal'));
  const friend = (id: string) => ({ key: id, speciesId: id });
  const scenes = {
    title: { kind: 'title', lit: true },
    fire: { kind: 'campfire', friends: [friend('snoozle'), friend('plumpo')] },
    glow: { kind: 'glowup', from: friend('snoozle'), to: 'duvetta', step: 'glow' },
    clear: { kind: 'encounter', creature: friend('snoozle'), mist: 0.4, realm: 'cozy-hollow' },
  };
  for (const [name, scene] of Object.entries(scenes)) {
    await game.do((g, scene) => {
      const { profile, wardrobe } = g.state().player;
      const keeper = { avatar: profile.avatar, equipped: wardrobe.equipped };
      g.scene((scene.kind === 'campfire' ? { ...scene, keeper } : scene) as never);
    }, scene as { kind: string });
    await game.do((g) => g.stage(60_000, 3));
    await game.picture(name, { languages: ['en'] });
  }
});

test('a walk in the evening, with snow', async ({ game }) => {
  test.setTimeout(560_000);
  await game.open({ age: 'kid', stage: true });
  await game.do(async (g) => {
    g.quality('normal');
    await g.setTime('20:15');
    g.weather('snow');
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
    g.nav.reset('globe');
    await g.walk(40, 20);
  });
  await game.everythingOnStage({ seconds: 60 });
  await game.do((g) => g.stage(40_000, 3));
  await game.picture('evening', { languages: ['en'] });
});
