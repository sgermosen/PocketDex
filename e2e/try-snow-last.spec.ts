import { test } from './support/game.ts';

/** Scratch: snow, petals and leaves on a walk with the glow of a usual phone, in the light of the afternoon and of the last hour. */
for (const [name, time, air] of [
  ['snow-day', '15:00', 'snow'],
  ['petals-day', '15:00', 'petals'],
  ['leaves-day', '15:00', 'leaves'],
  ['snow-evening', '18:50', 'snow'],
] as const)
  test(name, async ({ game }) => {
    test.setTimeout(420_000);
    await game.open({ age: 'kid', stage: true });
    await game.do(
      async (g, [time, air]) => {
        g.quality('normal');
        await g.setTime(time);
        g.weather(air);
        g.run({ type: 'outing.start', together: true });
        await g.move('steps');
        g.nav.reset('globe');
        await g.walk(40, 20);
      },
      [time, air] as const,
    );
    await game.everythingOnStage({ seconds: 60 });
    await game.do((g) => g.stage(40_000, 3));
    await game.picture(name, { languages: ['en'] });
  });
