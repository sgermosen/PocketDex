/** Scratch: a family has moved to a later globe, and its files have not come (a new phone without a network). */
import { test } from './support/game.ts';

for (const [realm, who] of [
  ['snowdrift-lane', 'nobody'],
  ['dreamlight-library', 'own'],
  ['puddle-harbor', 'snoozle'],
] as const)
  test(`bare ${realm}`, async ({ game }) => {
    test.setTimeout(400_000);
    await game.page.route('**/v1/assets/**', (route) => route.abort());
    await game.open({ age: 'kid', stage: true });
    const there = await game.do(
      async (g, { realm, who }) => {
        const own = g.stores.game.getState().content.species.find((one) => one.realm === realm && !one.eventId)!.id;
        if (who !== 'nobody') {
          g.give([{ type: 'creature', speciesId: who === 'own' ? own : who }]);
          g.run({ type: 'creature.buddy', uid: Object.keys(g.state().player.creatures)[0]! });
        }
        g.stores.game.setState(({ player }) => ({ player: { ...player!, realm } }));
        await g.stage(25_000, 2);
        return [own, g.services.assets.model(own) !== null, g.awaited()];
      },
      { realm, who },
    );
    console.log('THERE', realm, JSON.stringify(there));
    await game.picture(`bare-${realm}-asleep`, { also: ['small', 'tablet'] });
    await game.do(async (g) => {
      await g.place();
      g.run({ type: 'outing.start', together: true });
      g.scene({ kind: 'globe', view: 'overview' }, { top: 160, bottom: 292 });
      await g.stage(25_000, 4);
    });
    await game.picture(`bare-${realm}-day`, { languages: ['en'], also: ['tablet'] });
  });
