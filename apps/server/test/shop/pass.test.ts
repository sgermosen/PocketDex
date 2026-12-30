/** The Keeper Pass is paid for and used up day by day. The books have to know where every day went. */
import { BALANCE, HOUR } from '@game/core';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { compareLedger } from '../../src/services/ledger.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { buy, buyer, pass } from './support.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

it('has a row for the days that were bought, for each one that was used and for those that went back', async () => {
  const parent = await buyer(world);
  const { id } = await buy(world, parent, pass(world).id);
  world.clock.advance(HOUR);
  const { state } = await parent.play(
    { type: 'starter.choose', speciesId: world.services.live.content.starters[0]! },
    { type: 'outing.start', together: false },
    { type: 'walk', meters: BALANCE.limits.campfireMinMeters, ms: HOUR / 2, mode: 'steps', ring: 0 },
    { type: 'outing.end' },
  );
  expect(state.passDays).toBe(29);
  expect(await compareLedger(world.db, parent.id, state)).toEqual([]);
  await world.services.settlement.refund(id, 'asked by the family');
  const rows = await world.db.query<{ delta: number; reason: string }>(
    "SELECT delta, reason FROM ledger WHERE player_id = $1 AND currency = 'pass' ORDER BY id",
    [parent.id],
  );
  expect(rows).toEqual([
    { delta: 30, reason: `store:${id}` },
    { delta: -1, reason: 'outing.end' },
    { delta: -29, reason: `refund:${id}` },
  ]);
  expect(await compareLedger(world.db, parent.id, (await parent.ok('GET /v1/player')).state)).toEqual([]);
});
