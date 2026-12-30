import { test } from './support/game.ts';

/** Scratch: every kind of weather of the test panel over a walk, on a slow phone. */
for (const [air, level] of [
  ['snow', 'low'],
  ['petals', 'low'],
  ['leaves', 'low'],
  ['snow', 'normal'],
] as const)
  test(`weather ${air} ${level}`, async ({ game }) => {
    test.setTimeout(300_000);
    await game.open({ age: 'kid', stage: true });
    await game.do(
      async (g, [air, level]) => {
        g.quality(level);
        g.weather(air);
        g.run({ type: 'outing.start', together: true });
        await g.move('steps');
        g.nav.reset('globe');
        await g.walk(40, 20);
      },
      [air, level] as const,
    );
    await game.everythingOnStage({ seconds: 60 });
    await game.do((g) => g.stage(40_000, 3));
    await game.picture(`sealed-${air}-${level}`, { languages: ['en'] });
  });

test('mist and true colours, sealed', async ({ game }) => {
  test.setTimeout(300_000);
  await game.open({ age: 'kid', stage: true });
  await game.do((g) => g.quality('low'));
  await game.do((g) => g.weather('petals'));
  for (const mist of [1, 0]) {
    await game.do(
      (g, mist) =>
        g.scene({
          kind: 'encounter',
          creature: { key: 'snoozle', speciesId: 'snoozle' },
          mist,
          realm: 'cozy-hollow',
        }),
      mist,
    );
    await game.do((g) => g.stage(40_000, 3));
    await game.picture(`sealed-mist-${mist}`, { languages: ['en'] });
  }
});
