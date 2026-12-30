import { afterAll, beforeAll, expect, it } from 'vitest';
import type { World } from './support/world.ts';
import { startWorld } from './support/world.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

it('counts circles', async () => {
  const homes: string[] = [];
  const { base, players, familyNews, farewell } = world.services;
  for (let i = 0; i < 12; i++) {
    const mum = await world.parent();
    for (let k = 0; k < 3; k++) await world.kid(mum);
    await world.settled();
    const id = (await mum.ok('GET /v1/me')).family.id;
    await base.db.tx(async (t) => {
      const rows = await players.lockFamily(t, id);
      for (const [n, row] of rows.entries()) {
        players.give(row, { type: 'sys.family', number: 1, week: '2027-W10', others: n ? 0 : 900 });
        await players.save(t, row);
      }
    });
    await world.db.query(`UPDATE players SET state = jsonb_set(state, '{quests,family,0,progress}', '1200') WHERE id = $1`, [mum.id]);
    homes.push(id);
  }
  let circles = 0;
  const { tx } = world.db;
  world.db.tx = (work) => {
    let runs = 0;
    return tx((t) => {
      if (runs++) circles++;
      return work(t);
    });
  };
  for (const id of homes) {
    familyNews.look(id);
    await new Promise((resolve) => setTimeout(resolve, Math.random() * 6));
    await base.db.tx((t) => farewell.eraseFamily(t, id));
  }
  await world.settled();
  world.db.tx = tx;
  console.log('circles', circles);
  expect(await world.db.query('SELECT 1 FROM players WHERE family_id = ANY($1::UUID[])', [homes])).toHaveLength(0);
}, 60_000);
