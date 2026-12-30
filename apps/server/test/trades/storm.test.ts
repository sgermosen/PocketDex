/**
 * Four people trade with each other all the time and play meanwhile, grown-ups say yes or no, a friendship ends and
 * begins again. Whatever comes first: afterwards the same Brumigos are there, each of them once, the books agree,
 * and no two requests have waited for each other. In memory the requests only come close together; on a real PostgreSQL
 * they overlap:
 *
 *   ROUNDS=400 SEED=7 TEST_DATABASE_URL=... npx vitest run --project server trades/storm
 */
import type { TradeInfo } from '@game/core';
import { BALANCE, canTrade, DAY, Rng } from '@game/core';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { findMismatches } from '../../src/cli/reconcile.ts';
import { removeExpired } from '../../src/jobs/cleaning.ts';
import { befriend, end } from '../friends/support.ts';
import type { Phone } from '../support/phone.ts';
import { watchCircles } from '../support/waiting.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { answer, census, change, guests, leave, neighbours, nod, offer } from './support.ts';

const ROUNDS = Number(process.env['ROUNDS'] ?? 40);
const SEED = Number(process.env['SEED'] ?? 20270310);
const AT_ONCE = 8;
/** So many trades have to come to a good end. A storm in which hardly anybody moves proves little. */
const ENOUGH = 20;

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

it('nobody is lost, doubled or changed after a storm of trades', { timeout: 600_000 }, async () => {
  const rng = new Rng(SEED);
  const { one, two } = await neighbours(world);
  // two children of two families, the mother of the first one, and somebody whom all of them know
  const [ada, ben, mum, uncle] = [one.kid, two.kid, one.parent, await world.parent()];
  await befriend(world, ben, mum);
  for (const phone of [ada, ben, mum]) await befriend(world, phone, uncle);
  const people = [ada, ben, mum, uncle];
  // more than fit on the own tables, so that somebody is left to answer with
  const eight = Array.from({ length: 8 }, (_, i) => (i % 2 ? 'soxolo' : 'fortling'));
  for (const phone of people)
    for (const uid of await guests(world, phone, ...eight))
      await change(world, phone, uid, { prismatic: rng.chance(0.5), size: rng.pick(['tiny', 'normal', 'big']) });
  const before = await census(world, ...people);

  const said = new Map<string, number>();
  const heard = async (step: Promise<{ status: number; error?: string | undefined }>): Promise<void> => {
    const { status, error } = await step;
    expect([200, 400, 403, 404, 409], error).toContain(status);
    said.set(error ?? 'ok', (said.get(error ?? 'ok') ?? 0) + 1);
  };
  /** Mostly somebody who may move out, and sometimes just anybody. */
  const someone = async (phone: Phone): Promise<string> => {
    const { state } = await phone.ok('GET /v1/player');
    const all = Object.values(state.creatures);
    const free = all.filter((creature) => canTrade(state, creature));
    return rng.pick(free.length && rng.chance(0.9) ? free : all).uid;
  };
  const pickOf = async (me: Phone, which: (trade: TradeInfo, side: 'from' | 'to') => boolean) => {
    const found = (await me.ok('GET /v1/trades')).filter(
      (trade) =>
        (trade.status === 'open' || trade.status === 'answered') &&
        which(trade, trade.from.playerId === me.id ? 'from' : 'to'),
    );
    return found.length ? rng.pick(found) : undefined;
  };
  const steps: Record<string, (me: Phone, other: Phone) => Promise<unknown>> = {
    offer: async (me, other) => heard(offer(me, other, await someone(me))),
    // what somebody does who looks at one of the tables: show somebody, or nod to whoever lies there
    'do what is next': async (me) => {
      const trade = await pickOf(me, ({ status, ...seats }, side) =>
        status === 'open' ? side === 'to' : !seats[side].confirmed,
      );
      if (!trade) return;
      if (trade.status === 'open') return heard(answer(me, trade.id, await someone(me)));
      const { offer: there } = trade.from.playerId === me.id ? trade.to : trade.from;
      await heard(nod(me, trade.id, there!.uid));
    },
    'think again': async (me) => {
      const trade = await pickOf(me, (_, side) => side === 'to');
      if (trade) await heard(answer(me, trade.id, await someone(me)));
    },
    leave: async (me) => {
      const trade = await pickOf(me, () => true);
      if (trade) await heard(leave(me, trade.id));
    },
    decide: async () => {
      const grownUp = rng.pick([one.parent, two.parent]);
      for (const { id } of (await grownUp.ok('GET /v1/approvals')).slice(0, 2)) {
        const body = { approve: rng.chance(0.9) };
        await heard(grownUp.call('POST /v1/approvals/:id', { params: { id }, body }));
      }
    },
    play: async (me) => {
      const uid = await someone(me);
      const { rev } = await me.ok('GET /v1/player');
      const queue = me.queue([
        { type: 'creature.team', uids: rng.chance(0.3) ? [uid] : [] },
        { type: 'creature.favourite', uid, on: rng.chance(0.2) },
      ]);
      await heard(me.sync(rev, queue));
    },
    'end the friendship': async () => heard(end(ada, ben)),
    'clean up': () => removeExpired(world.services.base),
  };
  const often = [
    ['offer', 5],
    ['do what is next', 14],
    ['think again', 1],
    ['leave', 0.5],
    ['decide', 5],
    ['play', 2],
    ['end the friendship', 0.1],
    ['clean up', 0.5],
  ] as const;

  /** How far they get in one round hangs on how quick the machine is, so nobody can say beforehand how many it takes. */
  const wasStrong = async (): Promise<boolean> => {
    const ends = await world.db.query<{ status: string; n: number }>(
      'SELECT status, count(*) AS n FROM trades GROUP BY 1',
    );
    const number = new Map(ends.map(({ status, n }) => [status, n]));
    return (number.get('done') ?? 0) >= ENOUGH && number.has('cancelled') && said.size >= 3;
  };

  const circles = watchCircles(world.db);
  for (let round = 0; round < ROUNDS || !(await wasStrong()); round++) {
    expect(round, JSON.stringify([...said])).toBeLessThan(ROUNDS * 20);
    await Promise.all(
      Array.from({ length: AT_ONCE }, () => {
        const me = rng.pick(people);
        const others = people.filter((phone) => phone !== me);
        return steps[rng.weighted(often)]!(me, rng.chance(0.95) ? rng.pick(others) : me);
      }),
    );
    if (!(await world.services.friends.related(world.db, ada.id, ben.id))) {
      // they make it up a week later, and whatever still lay on a table has run out of time by then
      world.clock.advance(BALANCE.limits.tradeDays * DAY);
      await removeExpired(world.services.base);
      await befriend(world, ada, ben);
    }
    if (round % 5 === 4) world.clock.advance(DAY);
  }
  expect(circles()).toBe(0);
  expect(await census(world, ...people)).toEqual(before);
  expect((await findMismatches(world.db)).mismatches).toEqual([]);

  // nobody lies on two tables
  const lying = await world.db.query<{ who: string }>(
    `SELECT from_id || (from_offer ->> 'uid') AS who FROM trades WHERE ended_at IS NULL AND expires_at > $1
     UNION ALL SELECT to_id || (to_offer ->> 'uid') FROM trades
       WHERE ended_at IS NULL AND expires_at > $1 AND to_offer IS NOT NULL`,
    [world.clock.now()],
  );
  expect(new Set(lying.map(({ who }) => who)).size).toBe(lying.length);

  // a question is open exactly where a family has not answered yet, and none is left when everything is over
  const open = 'SELECT DISTINCT subject FROM approvals WHERE kind = $1 AND answered_at IS NULL';
  await removeExpired(world.services.base);
  const [asked, waiting] = [
    await world.db.query<{ subject: string }>(open, ['trade']),
    await world.db.query<{ id: string }>("SELECT id FROM trades WHERE status = 'waitingParent'"),
  ];
  expect(asked.map(({ subject }) => subject).sort()).toEqual(waiting.map(({ id }) => id).sort());
  world.clock.advance(BALANCE.limits.tradeDays * DAY);
  await removeExpired(world.services.base);
  expect(await world.db.query(open, ['trade'])).toEqual([]);
  expect(await world.db.query('SELECT 1 FROM trades WHERE ended_at IS NULL')).toEqual([]);
});
