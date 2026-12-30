/**
 * What the second pair of eyes tried: to find out when the other child plays, to ask it again and again, to end the
 * server in the middle of a step, and to answer in the very last moment. What many people do at once: crowd.test.ts.
 */
import { BALANCE, DAY, MINUTE } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findMismatches } from '../../src/cli/reconcile.ts';
import { befriend, confirmAddress, end, sign } from '../friends/support.ts';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { reply } from './at-once.ts';
import {
  answer,
  good,
  guests,
  leave,
  neighbours,
  nod,
  nodded,
  offer,
  seen,
  shown,
  statusOf,
  whereAre,
} from './support.ts';

const { tradeAsksPerDay, tradeDays } = BALANCE.limits;

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

/** Everything about trades that the server tells a family, as one text. */
async function toldTo({ parent, kid }: { parent: Phone; kid: Phone }): Promise<string> {
  const both = [parent, kid].flatMap((phone) => [
    phone.ok('GET /v1/me'),
    phone.ok('GET /v1/player'),
    phone.ok('GET /v1/trades'),
    phone.ok('GET /v1/friends'),
  ]);
  const grownUp = [
    parent.ok('GET /v1/approvals'),
    parent.ok('GET /v1/family/report'),
    parent.ok('GET /v1/account/export'),
  ];
  return JSON.stringify(await Promise.all([...both, ...grownUp]));
}

/** Every hour and minute in this text, of whatever day: a week that began at 09:14 also ends at 09:14. */
const minutesIn = (text: string): Set<string> =>
  new Set(
    [
      ...Array.from(text.matchAll(/\b1\d{12}\b/g), ([at]) => new Date(Number(at)).toISOString()),
      ...Array.from(text.matchAll(/\d{4}-\d\d-\d\dT[\d:.]+Z/g), ([at]) => at),
    ].map((at) => at.slice(11, 16)),
  );

it('nobody finds out at what time the other child was there', async () => {
  const { one, two } = await neighbours(world);
  const [ada, ben] = [one.kid, two.kid];
  const [[give], [get]] = [await guests(world, ada, 'soxolo'), await guests(world, ben, 'fortling')];

  // everybody does something in a minute of the own, and then both families look everywhere
  const step = async (who: Phone, act: () => Promise<{ status: number }>) => {
    // what goes on behind a reply belongs to the minute of whoever has caused it
    await world.settled();
    world.clock.advance(7 * MINUTE);
    const minute = new Date(world.clock.now()).toISOString().slice(11, 16);
    expect((await act()).status).toBe(200);
    await world.settled();
    world.clock.advance(7 * MINUTE);
    const [own, other] = who === ada ? [one, two] : [two, one];
    expect(minutesIn(await toldTo(other))).not.toContain(minute);
    return minutesIn(await toldTo(own)).has(minute);
  };
  // when an own child began is in the own export, so whoever looks here does find something
  expect(await step(ada, () => offer(ada, ben, give!))).toBe(true);
  const { id } = (await ada.ok('GET /v1/trades'))[0]!;
  await step(ben, () => answer(ben, id, get!));
  await step(ada, () => nod(ada, id, get!));
  // with this one the grown-ups of both are asked
  await step(ben, () => nod(ben, id, give!));
  expect(await step(two.parent, await reply(world, { id }, ben, two.parent))).toBe(true);
  await step(ada, () => leave(ada, id));
});

it('a no stays a no for a while: nobody lays one table after the other before the same friend', async () => {
  const [mia, tom, eva] = [await world.parent(), await world.parent(), await world.parent()];
  for (const friend of [tom, eva]) await befriend(world, mia, friend);
  const [[hers], [his]] = [await guests(world, mia, 'soxolo'), await guests(world, tom, 'fortling')];
  const again = () => offer(mia, tom, hers!);
  // whoever leaves it
  for (let i = 0; i < tradeAsksPerDay; i++) {
    await good(leave(i % 2 ? mia : tom, (await good(again())).id));
    world.clock.advance(MINUTE);
  }
  // the phone says "That is not possible with Tom right now", and blames nobody
  expect(await again()).toMatchObject({ status: 409, error: 'notReady' });
  for (const [from, to, uid] of [
    [mia, eva, hers],
    [tom, mia, his],
  ] as const)
    await good(leave(from, (await good(offer(from, to, uid!))).id));

  world.clock.advance(DAY - tradeAsksPerDay * MINUTE - 1);
  expect(await again()).toMatchObject({ error: 'notReady' });
  // the first one was a whole day ago, the second one was not
  world.clock.advance(1);
  await good(leave(tom, (await good(again())).id));
  expect(await again()).toMatchObject({ error: 'notReady' });
});

// ---------------------------------------------------------------- between two statements

/**
 * Before everything that a transaction does from the n-th statement on, this happens. The function that comes back
 * ends it, and says whether it came to that.
 */
function from(n: number, happens: () => void): () => boolean {
  const { tx } = world.db;
  let done = 0;
  const next = (): void => {
    if (done++ >= n) happens();
  };
  world.db.tx = (work) =>
    tx((t) =>
      work({
        ...t,
        query<T>(sql: string, params?: readonly unknown[]) {
          next();
          return t.query<T>(sql, params);
        },
        notify(channel, payload) {
          next();
          return t.notify(channel, payload);
        },
      }),
    );
  return () => {
    world.db.tx = tx;
    return done > n;
  };
}

/** Everything that a trade could touch, down to the last letter. */
async function everything(): Promise<string[]> {
  const rows = [];
  for (const table of ['players', 'accounts', 'trades', 'approvals', 'friendships', 'ledger', 'player_days', 'mails'])
    rows.push(...(await world.db.query<{ row: string }>(`SELECT x::TEXT AS row FROM ${table} x ORDER BY 1`)));
  return rows.map(({ row }) => row);
}

/** The server ends in the middle of this step, every time a little later, until it lives through all of it. */
async function untilItLives(step: () => Promise<{ status: number; error?: string | undefined }>): Promise<void> {
  // a family hears of a new child after the reply
  await world.settled();
  const before = await everything();
  for (let n = 0; ; n++) {
    const stop = from(n, () => {
      throw new Error('The server has ended');
    });
    const { status, error } = await step();
    if (!stop()) return expect(status).toBe(200);
    expect([status, error]).toEqual([500, 'internal']);
    expect(await everything(), `it ended before step ${n}`).toEqual(before);
  }
}

describe('when the server ends in the middle of it, nothing has happened, and the same again works', () => {
  it('two children: the question to the grown-ups and their answers', async () => {
    const { one, two } = await neighbours(world);
    const [ada, ben] = [one.kid, two.kid];
    // both get a mail about the question, and that is a part of it
    for (const { parent } of [one, two]) await confirmAddress(world, parent);
    const table = await shown(world, ada, ben);
    await untilItLives(() => nod(ada, table.id, table.get));
    await untilItLives(() => nod(ben, table.id, table.give));
    await untilItLives(await reply(world, table, ada, one.parent));
    expect(await whereAre(table, ada, ben)).toBe('at home');
    await untilItLives(await reply(world, table, ben, two.parent));
    expect(await statusOf(table.id, ada, ben)).toBe('done');
    expect(await whereAre(table, ada, ben)).toBe('moved');
  });

  it('a no, a goodbye and the end of a friendship', async () => {
    const { one, two } = await neighbours(world);
    const [ada, ben] = [one.kid, two.kid];
    const tables = [
      await nodded(world, ada, ben),
      await nodded(world, ben, ada),
      await nodded(world, ada, ben),
      await shown(world, ben, ada),
    ] as const;
    await untilItLives(await reply(world, tables[0], ada, one.parent, false));
    await untilItLives(() => leave(ben, tables[1].id));
    await untilItLives(() => end(ada, ben));
    for (const { id } of tables) expect(await statusOf(id, ada, ben)).toBe('cancelled');
    for (const { parent } of [one, two]) expect(await parent.ok('GET /v1/approvals')).toEqual([]);
  });

  it('two grown-ups: every step from the offer to the last nod', async () => {
    const [mia, tom] = [await world.parent(), await world.parent()];
    await befriend(world, mia, tom);
    const [[give], [get]] = [await guests(world, mia, 'soxolo'), await guests(world, tom, 'fortling')];
    await untilItLives(() => offer(mia, tom, give!));
    const { id } = (await mia.ok('GET /v1/trades'))[0]!;
    await untilItLives(() => answer(tom, id, get!));
    await untilItLives(() => nod(mia, id, get!));
    await untilItLives(() => nod(tom, id, give!));
    expect((await seen(id, mia, tom)).status).toBe('done');
    expect(await whereAre({ id, give: give!, get: get! }, mia, tom)).toBe('moved');
    expect((await findMismatches(world.db)).mismatches).toEqual([]);
  });
});

it.each([true, false])(
  'an answer in the last moment comes in time or too late, and is never a mistake (yes: %s)',
  async (yes) => {
    const { one, two } = await neighbours(world);
    const [ada, ben] = [one.kid, two.kid];
    const table = await nodded(world, ada, ben);
    await sign(world, ben);
    const answers = await reply(world, table, ada, one.parent, yes);
    const last = world.clock.now() + tradeDays * DAY - 1;
    const errors: Array<string | undefined> = [];
    // the last moment passes before the first statement, before the second one …
    for (let n = 0; !n || errors.at(-1); n++) {
      world.clock.set(last);
      const stop = from(n, () => world.clock.set(last + 1));
      errors.push((await answers()).error);
      stop();
    }
    expect(errors.length).toBeGreaterThan(5);
    expect([...new Set(errors)]).toEqual(['notFound', undefined]);
    expect(await statusOf(table.id, ada, ben)).toBe(yes ? 'done' : 'cancelled');
    expect(await whereAre(table, ada, ben)).toBe(yes ? 'moved' : 'at home');
  },
);
