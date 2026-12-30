import { test } from './support/game.ts';

test('try: does the flicker go away', async ({ game }) => {
  test.setTimeout(700_000);
  await game.open({ age: 'adult', stage: true });
  await game.do(async (g) => {
    await g.place();
    g.run({ type: 'outing.start', together: false });
    // on the south bank with the river in front, where most of the others wait close by
    type Spot = { x: number; y: number };
    const { world } = g.stores;
    const { map } = world.getState();
    const water = (map?.water ?? []).map((ring) =>
      Array.from({ length: ring.length / 2 }, (_, i): Spot => ({ x: ring[i * 2]!, y: ring[i * 2 + 1]! })),
    );
    const wet = ({ x, y }: Spot): boolean =>
      water.some((ring) =>
        ring.reduce((odd, a, i) => {
          const b = ring[(i + 1) % ring.length]!;
          return a.y > y !== b.y > y && x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x) ? !odd : odd;
        }, false),
      );
    const seen = (at: Spot): number =>
      (map?.places ?? []).filter(({ pos }) => Math.hypot(pos.x - at.x, pos.y - at.y - 25) < 45).length;
    const [best] = water
      .flat()
      .filter(({ x, y }) => wet({ x, y: y + 5 }) && !wet({ x, y: y - 5 }) && !wet({ x, y: y - 24 }))
      .map(({ x, y }) => ({ x, y: y - 24 }))
      .sort((a, b) => seen(b) - seen(a) || a.x - b.x || a.y - b.y);
    if (!best) throw new Error('the town of the tests has no river');
    world.setState({ pos: best });
    await g.move('steps');
    // a few steps to the north, so that the eyes look over the water
    await g.walk(5, 0);
    g.scene({ kind: 'globe', view: 'follow' });
  });
  await game.everythingOnStage({ seconds: 60 });
  await game.picture('water-0', { languages: ['en'] });
  for (const i of [1, 2, 3]) {
    await game.do((g) => g.stage(60_000, 6));
    await game.picture(`water-${i}`, { languages: ['en'] });
  }
});
