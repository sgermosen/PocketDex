/** Scratch of T-280: the ground of some globes in the evening. Deleted when that task is finished. */
import { test } from './support/game.ts';

test.setTimeout(700_000);
const REALMS = (process.env.EYES ?? 'snowdrift-lane,dreamlight-library,cozy-hollow,backyard-wilds').split(',');
for (const realm of REALMS)
  test(`evening ${realm}`, async ({ game }) => {
    await game.open({ age: 'kid', stage: true });
    await game.do(async (g, realm) => {
      await g.services.assets.ensure(realm as never).catch(() => undefined);
      g.stores.game.setState(({ player }) => ({ player: { ...player, realm: realm as never } }));
      g.nav.reset('globe');
      g.run({ type: 'outing.start', together: true });
      await g.move('steps');
      await g.walk(40, 20);
      const { player } = g.stores.game.getState();
      const outing = player.outing!;
      g.stores.game.setState({ player: { ...player, outing: { ...outing, activeMs: outing.daylightMs * 0.93 } } });
    }, realm);
    await game.everythingOnStage({ seconds: 80, longer: 2 });
    await game.picture(`${realm}`, { languages: ['en'] });
  });
