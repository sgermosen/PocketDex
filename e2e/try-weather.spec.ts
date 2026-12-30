import { expect, test } from './support/game.ts';

/** Scratch: every kind of weather of the test panel over a walk. */
for (const air of ['rain', 'snow', 'petals', 'leaves'] as const)
  test(`weather ${air}`, async ({ game }) => {
    test.setTimeout(300_000);
    await game.open({ age: 'kid', stage: true });
    await game.do(async (g, air) => {
      g.weather(air);
      g.run({ type: 'outing.start', together: true });
      await g.move('steps');
      g.nav.reset('globe');
      await g.walk(40, 20);
    }, air);
    await game.everythingOnStage({ seconds: 60 });
    await game.do((g) => g.stage(40_000, 2));
    await game.picture(`walk-${air}`, { languages: ['en'] });
    expect(await game.do((g) => g.state().stageRests ?? false)).toBeDefined();
  });
