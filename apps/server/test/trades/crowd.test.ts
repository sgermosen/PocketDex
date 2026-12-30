/**
 * More than two at the same moment, and somebody who goes or moves out while the last grown-up says yes. The pairs are
 * in same-moment.test.ts. What this is for happens on a real PostgreSQL:
 *
 *   TEST_DATABASE_URL=... npx vitest run --project server trades/crowd
 */
import { BALANCE, DAY } from '@game/core';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { findMismatches } from '../../src/cli/reconcile.ts';
import { removeExpired } from '../../src/jobs/cleaning.ts';
import { befriend, end, family, questionsOf, sign } from '../friends/support.ts';
import type { Answer } from '../support/phone.ts';
import { watchCircles } from '../support/waiting.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { atOnce, everyDay, familyOf, players, reply } from './at-once.ts';
import type { Shown } from './support.ts';
import {
  allow,
  answer,
  census,
  creaturesOf,
  good,
  guests,
  leave,
  neighbours,
  nod,
  nodded,
  offer,
  shown,
  statusOf,
  whereAre,
} from './support.ts';

const ROUNDS = process.env['TEST_DATABASE_URL'] ? 12 : 2;
const SLOW = { timeout: 180_000 };
const { tradesOpen, tradesPerDay, tradeDays } = BALANCE.limits;

let world: World;
let circles: () => number;
beforeAll(async () => {
  world = await startWorld();
});
beforeEach(() => {
  circles = watchCircles(world.db);
});
afterEach(() => {
  expect(circles()).toBe(0);
});
afterAll(async () => {
  expect((await findMismatches(world.db)).mismatches).toEqual([]);
  await world.close();
});

const errorsOf = (answers: Array<Answer<unknown>>) => answers.map(({ error }) => error ?? 'fine').sort();

describe('a few are enough, also when many come at once', () => {
  it('ten offers: five tables', SLOW, async () => {
    const [mia, tom] = [await world.parent(), await world.parent()];
    await befriend(world, mia, tom);
    await everyDay(world, ROUNDS, [mia, tom], async (round) => {
      const uids = await guests(world, mia, ...Array.from({ length: 2 * tradesOpen }, () => 'soxolo'));
      const offers = await atOnce(
        world,
        round,
        players(mia, tom),
        uids.map((uid) => () => offer(mia, tom, uid)),
      );
      expect(errorsOf(offers)).toEqual(uids.map((_, i) => (i < tradesOpen ? 'busy' : 'fine')));
      for (const { status, body } of offers) if (status === 200) await good(leave(mia, body.id));
    });
  });

  it('the last nods of seven friends: five trades', SLOW, async () => {
    const [mia, ...friends] = await Promise.all(Array.from({ length: tradesPerDay + 3 }, () => world.parent()));
    for (const friend of friends) await befriend(world, mia!, friend);
    await everyDay(world, ROUNDS, [mia!, ...friends], async (round) => {
      const tables: Shown[] = [];
      for (const friend of friends) {
        const table = await shown(world, friend, mia!);
        await good(nod(mia!, table.id, table.give));
        tables.push(table);
      }
      const before = await census(world, mia!, ...friends);
      const nods = await atOnce(
        world,
        round,
        players(mia!),
        friends.map((friend, i) => () => nod(friend, tables[i]!.id, tables[i]!.get)),
      );
      expect(errorsOf(nods)).toEqual([...Array(tradesPerDay).fill('fine'), 'notReady', 'notReady']);
      for (const [i, table] of tables.entries()) {
        const done = nods[i]!.status === 200;
        expect(await whereAre(table, friends[i]!, mia!)).toBe(done ? 'moved' : 'at home');
        if (!done) await good(leave(mia!, table.id));
      }
      expect(await census(world, mia!, ...friends)).toEqual(before);
    });
  });
});

describe('two grown-ups of one family', () => {
  it.each([true, false])(
    'the first answer counts, and the other one hears it (both say yes: %s)',
    SLOW,
    async (agree) => {
      const { one, two } = await neighbours(world);
      const dad = await world.parent({ familyCode: (await one.parent.ok('POST /v1/family/invite')).code });
      const [ada, ben] = [one.kid, two.kid];
      await everyDay(world, ROUNDS, [one.parent, dad, ada, ben, two.parent], async (round) => {
        const table = await nodded(world, ada, ben);
        await sign(world, ben);
        const [mum, his] = await atOnce(world, round, players(ada, ben), [
          await reply(world, table, ada, one.parent),
          await reply(world, table, ada, dad, agree),
        ]);
        const status = await statusOf(table.id, ada, ben);
        expect([mum.error, his.error]).toEqual(
          agree ? [undefined, undefined] : status === 'done' ? [undefined, 'conflict'] : ['conflict', undefined],
        );
        expect(status).toBe(mum.error ? 'cancelled' : 'done');
        expect(await whereAre(table, ada, ben)).toBe(mum.error ? 'at home' : 'moved');
      });
    },
  );
});

describe('while the last grown-up says yes', () => {
  it('the other family is deleted: nobody loses anything, and nobody gets it twice', SLOW, async () => {
    const mia = await family(world);
    for (let round = 0; round < ROUNDS; round++) {
      const other = await family(world);
      await befriend(world, mia.kid, other.kid);
      for (const { parent, kid } of [mia, other]) await allow(parent, kid, 'approved');
      const table = await nodded(world, mia.kid, other.kid);
      await sign(world, other.kid);
      await world.db.query('UPDATE accounts SET delete_after = 0 WHERE player_id = $1', [other.parent.id]);
      const [yes] = await atOnce(world, round, players(mia.kid, other.kid), [
        await reply(world, table, mia.kid, mia.parent),
        () => world.services.farewell.deleteDue(),
      ]);
      expect([undefined, 'notFound']).toContain(yes.error);
      const latest = Object.values(await creaturesOf(mia.kid)).filter(
        ({ uid, origin, metAt }) => uid === table.give || (origin === 'trade' && metAt === world.clock.now()),
      );
      expect(latest).toHaveLength(1);
      expect(latest[0]!.uid === table.give).toBe(yes.error === 'notFound');
      expect(await mia.kid.ok('GET /v1/trades')).toEqual([]);
      await removeExpired(world.services.base);
      expect(await questionsOf(world, mia.kid)).toEqual([]);
      world.clock.advance(DAY);
    }
  });

  it('this grown-up is deleted: either it still counts, or somebody else has to say it', SLOW, async () => {
    const { one, two } = await neighbours(world);
    for (let round = 0; round < ROUNDS; round++) {
      const dad = await world.parent({ familyCode: (await one.parent.ok('POST /v1/family/invite')).code });
      const table = await nodded(world, one.kid, two.kid);
      await sign(world, two.kid);
      await world.db.query('UPDATE accounts SET delete_after = 0 WHERE player_id = $1', [dad.id]);
      const [yes] = await atOnce(world, round, familyOf(dad), [
        await reply(world, table, one.kid, dad),
        () => world.services.farewell.deleteDue(),
      ]);
      const status = await statusOf(table.id, one.kid, two.kid);
      expect(status).toBe(yes.status === 200 ? 'done' : 'waitingParent');
      expect(await whereAre(table, one.kid, two.kid)).toBe(yes.status === 200 ? 'moved' : 'at home');
      if (yes.status !== 200) await good((await reply(world, table, one.kid, one.parent))());
      expect(await whereAre(table, one.kid, two.kid)).toBe('moved');
      world.clock.advance(DAY);
    }
  });

  it('the Brumigo moves out for ever: thread or a friend, never both', SLOW, async () => {
    const { one, two } = await neighbours(world);
    const [ada, ben] = [one.kid, two.kid];
    await everyDay(world, ROUNDS, [one.parent, ada, ben], async (round) => {
      const table = await nodded(world, ada, ben);
      await sign(world, ben);
      const { rev, state } = await ada.ok('GET /v1/player');
      const release = ada.queue([{ type: 'creature.release', uids: [table.give] }]);
      await atOnce<unknown[]>(world, round, players(ada, ben), [
        await reply(world, table, ada, one.parent),
        () => ada.sync(rev, release),
      ]);
      const done = (await statusOf(table.id, ada, ben)) === 'done';
      const after = (await ada.ok('GET /v1/player')).state;
      expect(table.give in after.creatures).toBe(false);
      const arrived = Object.values(after.creatures).filter(({ uid }) => !(uid in state.creatures));
      expect(arrived.map(({ speciesId }) => speciesId)).toEqual(done ? ['fortling'] : []);
      expect(after.wallet.thread > state.wallet.thread).toBe(!done);
      expect(table.get in (await creaturesOf(ben))).toBe(!done);
    });
  });

  it('the support team pauses the other child: that is a no, and a finished trade stays', SLOW, async () => {
    const { one, two } = await neighbours(world);
    const [ada, ben] = [one.kid, two.kid];
    await everyDay(world, ROUNDS, [one.parent, ada, ben], async (round) => {
      const table = await nodded(world, ada, ben);
      await sign(world, ben);
      /** What the trade is at the moment in which the other child is paused. */
      const pause = () =>
        world.db.tx(async (t) => {
          await t.query('UPDATE players SET suspended = TRUE WHERE id = $1', [ben.id]);
          return (await t.query<{ status: string }>('SELECT status FROM trades WHERE id = $1', [table.id]))[0]!.status;
        });
      const [yes, before] = await atOnce(world, round, players(ada, ben), [
        await reply(world, table, ada, one.parent),
        pause,
      ]);
      await world.db.query('UPDATE players SET suspended = FALSE WHERE id = $1', [ben.id]);
      expect([yes.status, await statusOf(table.id, ada, ben)]).toEqual([200, before === 'done' ? 'done' : 'cancelled']);
      expect(await whereAre(table, ada, ben)).toBe(before === 'done' ? 'moved' : 'at home');
    });
  });

  it('its week ends, and the job comes to tidy up', SLOW, async () => {
    const { one, two } = await neighbours(world);
    const [ada, ben] = [one.kid, two.kid];
    for (let round = 0; round < ROUNDS; round++) {
      const table = await nodded(world, ada, ben);
      await sign(world, ben);
      const yes = await reply(world, table, ada, one.parent);
      world.clock.advance(tradeDays * DAY - 1);
      const [said] = await Promise.all([
        yes(),
        (async () => {
          await new Promise((resolve) => setTimeout(resolve, round));
          world.clock.advance(1);
          await removeExpired(world.services.base);
        })(),
      ]);
      // whoever held the table while the job came is left out, and nobody notices
      await removeExpired(world.services.base);
      expect([undefined, 'notFound']).toContain(said.error);
      expect(await statusOf(table.id, ada, ben)).toBe(said.error ? 'expired' : 'done');
      expect(await whereAre(table, ada, ben)).toBe(said.error ? 'at home' : 'moved');
      expect(await questionsOf(world, ada)).toEqual([]);
    }
  });

  it('everybody does everything: one thing happens, and all of it', SLOW, async () => {
    const { one, two } = await neighbours(world);
    const [ada, ben] = [one.kid, two.kid];
    await everyDay(world, ROUNDS, [one.parent, two.parent, ada, ben], async (round) => {
      const table = await nodded(world, ada, ben);
      const [another] = await guests(world, ben, 'blanketeer');
      const before = await census(world, ada, ben);
      const answers = await atOnce<Array<Answer<unknown>>>(world, round, players(ada, ben), [
        await reply(world, table, ada, one.parent),
        await reply(world, table, ben, two.parent),
        () => leave(ada, table.id),
        () => leave(ben, table.id),
        () => nod(ada, table.id, table.get),
        () => answer(ben, table.id, another!),
        () => offer(ada, ben, table.give),
        () => end(ben, ada),
      ]);
      for (const { status } of answers) expect([200, 404, 409]).toContain(status);
      const status = await statusOf(table.id, ada, ben);
      expect(['done', 'cancelled']).toContain(status);
      expect(await whereAre(table, ada, ben)).toBe(status === 'done' ? 'moved' : 'at home');
      expect(await census(world, ada, ben)).toEqual(before);
      // they are no friends any more, so nothing lies on any table and nobody is asked
      const left = (await ada.ok('GET /v1/trades')).filter((trade) => !['done', 'cancelled'].includes(trade.status));
      expect([left, await questionsOf(world, ada), await questionsOf(world, ben)]).toEqual([[], [], []]);
      await befriend(world, ada, ben);
    });
  });
});

it('two brothers nod, and their mother says yes while one of them leaves', SLOW, async () => {
  const { parent, kid } = await family(world);
  const brother = await world.kid(parent);
  await everyDay(world, ROUNDS, [parent, kid, brother], async (round) => {
    const table = await shown(world, kid, brother);
    await atOnce(world, round, players(kid, brother), [
      () => nod(kid, table.id, table.get),
      () => nod(brother, table.id, table.give),
    ]);
    expect(await parent.ok('GET /v1/approvals')).toHaveLength(1);
    const [yes, goodbye] = await atOnce<Array<Answer<unknown>>>(world, round, players(kid, brother), [
      await reply(world, table, kid, parent),
      () => leave(brother, table.id),
    ]);
    const result = [yes!.error, goodbye!.error, await statusOf(table.id, kid, brother)];
    expect([
      [undefined, 'conflict', 'done'],
      ['notFound', undefined, 'cancelled'],
    ]).toContainEqual(result);
    expect(await whereAre(table, kid, brother)).toBe(yes!.error ? 'at home' : 'moved');
    expect(await parent.ok('GET /v1/approvals')).toEqual([]);
  });
});
