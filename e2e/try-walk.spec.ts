import { test } from './support/game.ts';

test('try: weather, evening, letters and whoever waits', async ({ game }) => {
  test.setTimeout(900_000);
  await game.open({ age: 'kid', stage: true });
  await game.do(async (g) => {
    g.sandbox(true);
    g.run({ type: 'outing.start', together: true });
    await g.move('steps');
    await g.walk(40, 20);
  });
  await game.everythingOnStage({ seconds: 60 });
  await game.picture('walk-day', { languages: ['en'] });
  await game.do((g) => g.weather('rain'));
  await game.picture('walk-rain', { languages: ['en'] });
  await game.do((g) => {
    g.weather(null);
    const s = g.stores.game.getState();
    const outing = s.player.outing!;
    g.stores.game.setState({ player: { ...s.player, outing: { ...outing, activeMs: outing.daylightMs * 0.93 } } });
  });
  await game.everythingOnStage({ seconds: 60 });
  await game.picture('walk-evening', { languages: ['en'] });
  await game.do((g) => {
    const s = g.stores.game.getState();
    g.stores.game.setState({ player: { ...s.player, outing: { ...s.player.outing!, activeMs: 0 } } });
    g.letters(2);
  });
  await game.picture('walk-letters', { languages: ['en'] });
  await game.do((g) => g.letters(1));
  for (let i = 0; i < 4; i++) {
    await game.do(async (g) => {
      g.call('snoozle');
      await g.walk(22, 20);
    });
    await game.everythingOnStage({ seconds: 60 });
    await game.picture(`walk-waits-${i}`, { languages: ['en'] });
  }
});
