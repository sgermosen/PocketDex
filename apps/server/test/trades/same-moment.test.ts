/**
 * Two things in the very same moment. A third transaction holds the players until both requests wait for them, so both
 * have begun before one of them has done anything. In memory one simply comes after the other, in both orders; what
 * these tests are for happens on a real PostgreSQL:
 *
 *   TEST_DATABASE_URL=... npx vitest run --project server trades/same-moment
 */
import { DAY } from '@game/core';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { befriend, end, family, sign } from '../friends/support.ts';
import type { Phone } from '../support/phone.ts';
import { watchCircles, whileChanging } from '../support/waiting.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import type { Shown } from './support.ts';
import {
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
  seen,
  shown,
  statusOf,
  whereAre,
} from './support.ts';

const ROUNDS = process.env['TEST_DATABASE_URL'] ? 20 : 4;

let world: World;
/** Two children who are friends, with their grown-ups. */
let one: { parent: Phone; kid: Phone };
let two: { parent: Phone; kid: Phone };
let [ada, ben]: [Phone, Phone] = [] as never;
/** Grown-ups of other families, all of them friends of each other. */
let [mia, tom, eva]: [Phone, Phone, Phone] = [] as never;
beforeAll(async () => {
  world = await startWorld();
  ({ one, two } = await neighbours(world));
  [ada, ben] = [one.kid, two.kid];
  [mia, tom, eva] = [await world.parent(), await world.parent(), await world.parent()];
  await befriend(world, mia, tom);
  await befriend(world, tom, eva);
  await befriend(world, eva, mia);
});
afterAll(() => world?.close());

let circles: () => number;
beforeEach(() => {
  circles = watchCircles(world.db);
});
afterEach(() => {
  // two requests that wait for each other are repeated by the database interface: nobody notices, but it is a mistake
  expect(circles()).toBe(0);
});

/** Every other time in the other order. Everybody waits at the door of these players until all are there. */
async function atOnce<T extends unknown[]>(
  round: number,
  held: Phone[],
  steps: { [K in keyof T]: () => Promise<T[K]> },
): Promise<T> {
  const results = [] as unknown as T;
  const order = steps.map((step, i) => async () => void (results[i] = await step()));
  if (round % 2) order.reverse();
  await whileChanging(
    world.db,
    ['UPDATE players SET live_version = live_version WHERE id = ANY($1::UUID[])', [held.map((phone) => phone.id)]],
    () => Promise.all(order.map((step) => step())),
    order.length,
  );
  return results;
}

/** Every round on a new day, with the same Brumigos before and after as long as nobody adds any. */
function rounds(what: string, play: (round: number) => Promise<void>): void {
  it(what, { timeout: 180_000 }, async () => {
    for (let round = 0; round < ROUNDS; round++) {
      await play(round);
      world.clock.advance(DAY);
    }
  });
}

/** What a grown-up touches: the answer to the question about this child and this table. */
async function reply({ id }: Shown, kid: Phone, grownUp: Phone, approve = true) {
  const [question] = await world.db.query<{ id: string }>(
    "SELECT id FROM approvals WHERE kind = 'trade' AND subject = $1 AND kid_id = $2",
    [id, kid.id],
  );
  return () => grownUp.call('POST /v1/approvals/:id', { params: { id: question!.id }, body: { approve } });
}

describe('the second nod', () => {
  rounds('both nod: both move once, and both hear it', async (round) => {
    const table = await shown(world, mia, tom);
    const before = await census(world, mia, tom);
    const replies = await atOnce(
      round,
      [mia, tom],
      [() => nod(mia, table.id, table.get), () => nod(tom, table.id, table.give)],
    );
    expect(replies.map(({ status }) => status)).toEqual([200, 200]);
    expect(replies.map(({ body }) => body.status).sort()).toEqual(['answered', 'done']);
    expect(await statusOf(table.id, mia, tom)).toBe('done');
    expect(await whereAre(table, mia, tom)).toBe('moved');
    expect(await census(world, mia, tom)).toEqual(before);
  });

  rounds('both children nod: each family is asked once', async (round) => {
    const table = await shown(world, ada, ben);
    await atOnce(round, [ada, ben], [() => nod(ada, table.id, table.get), () => nod(ben, table.id, table.give)]);
    expect(await statusOf(table.id, ada, ben)).toBe('waitingParent');
    for (const { parent } of [one, two]) expect(await parent.ok('GET /v1/approvals')).toHaveLength(1);
    await good(leave(ada, table.id));
  });

  rounds('one nods twice: it is one nod', async (round) => {
    const table = await shown(world, mia, tom);
    await good(nod(mia, table.id, table.get));
    const twice = () => nod(tom, table.id, table.give);
    const replies = await atOnce(round, [mia, tom], [twice, twice]);
    expect(replies.map(({ body }) => body.status)).toEqual(['done', 'done']);
    expect(await whereAre(table, mia, tom)).toBe('moved');
  });

  rounds('somebody else is laid down: the nod counts for nobody', async (round) => {
    const table = await shown(world, mia, tom);
    const [other] = await guests(world, tom, 'soxolo');
    await good(nod(tom, table.id, table.give));
    // had the nod come first, the first one has moved and nobody can be laid down any more
    const [nodding, laying] = await atOnce(
      round,
      [mia, tom],
      [() => nod(mia, table.id, table.get), () => answer(tom, table.id, other!)],
    );
    const { status, from, to } = await seen(table.id, mia, tom);
    if (nodding.status === 200) {
      expect([status, laying.error]).toEqual(['done', 'conflict']);
      expect(await whereAre(table, mia, tom)).toBe('moved');
    } else {
      expect([status, nodding.error, laying.status]).toEqual(['answered', 'conflict', 200]);
      expect([from.confirmed, to.confirmed, to.offer!.uid]).toEqual([false, false, other]);
      expect(await whereAre(table, mia, tom)).toBe('at home');
      await good(leave(mia, table.id));
    }
  });

  rounds('the other one leaves: one of the two happens, never both', async (round) => {
    const table = await shown(world, mia, tom);
    await good(nod(mia, table.id, table.get));
    const [nodding, leaving] = await atOnce(
      round,
      [mia, tom],
      [() => nod(tom, table.id, table.give), () => leave(mia, table.id)],
    );
    const result = [nodding.error ?? nodding.body.status, leaving.error ?? 'left', await statusOf(table.id, mia, tom)];
    expect([
      ['done', 'conflict', 'done'],
      ['conflict', 'left', 'cancelled'],
    ]).toContainEqual(result);
    expect(await whereAre(table, mia, tom)).toBe(nodding.status === 200 ? 'moved' : 'at home');
  });

  rounds('the friendship ends', async (round) => {
    const table = await shown(world, mia, tom);
    await good(nod(mia, table.id, table.get));
    const [nodding, ending] = await atOnce(
      round,
      [mia, tom],
      [() => nod(tom, table.id, table.give), () => end(mia, tom)],
    );
    expect(ending.status).toBe(200);
    expect(await statusOf(table.id, mia, tom)).toBe(nodding.status === 200 ? 'done' : 'cancelled');
    expect(await whereAre(table, mia, tom)).toBe(nodding.status === 200 ? 'moved' : 'at home');
    await befriend(world, mia, tom);
  });
});

describe('the last yes', () => {
  rounds('both families say yes: both move once', async (round) => {
    const table = await nodded(world, ada, ben);
    const before = await census(world, ada, ben);
    const replies = await atOnce(
      round,
      [ada, ben],
      [await reply(table, ada, one.parent), await reply(table, ben, two.parent)],
    );
    expect(replies.map(({ status }) => status)).toEqual([200, 200]);
    expect(await statusOf(table.id, ada, ben)).toBe('done');
    expect(await whereAre(table, ada, ben)).toBe('moved');
    expect(await census(world, ada, ben)).toEqual(before);
  });

  rounds('one says yes and one says no: everybody stays at home', async (round) => {
    const table = await nodded(world, ada, ben);
    const [yes, no] = await atOnce(
      round,
      [ada, ben],
      [await reply(table, ada, one.parent), await reply(table, ben, two.parent, false)],
    );
    expect(no.status).toBe(200);
    expect([undefined, 'notFound']).toContain(yes.error);
    expect(await statusOf(table.id, ada, ben)).toBe('cancelled');
    expect(await whereAre(table, ada, ben)).toBe('at home');
    for (const { parent } of [one, two]) expect(await parent.ok('GET /v1/approvals')).toEqual([]);
  });

  rounds('the child leaves', async (round) => {
    const table = await nodded(world, ada, ben);
    await sign(world, ben);
    const [yes, leaving] = await atOnce(
      round,
      [ada, ben],
      [await reply(table, ada, one.parent), () => leave(ada, table.id)],
    );
    const result = [yes.error ?? 'yes', leaving.error ?? 'left', await statusOf(table.id, ada, ben)];
    expect([
      ['yes', 'conflict', 'done'],
      ['notFound', 'left', 'cancelled'],
    ]).toContainEqual(result);
    expect(await whereAre(table, ada, ben)).toBe(yes.status === 200 ? 'moved' : 'at home');
  });

  rounds('it goes into the team: it is either there or with the friend', async (round) => {
    const table = await nodded(world, ada, ben);
    await sign(world, ben);
    const { rev } = await ada.ok('GET /v1/player');
    const team = ada.queue([{ type: 'creature.team', uids: [table.give] }]);
    const [yes, synced] = await atOnce(
      round,
      [ada, ben],
      [await reply(table, ada, one.parent), () => ada.sync(rev, team)],
    );
    expect([yes.status, synced.status]).toEqual([200, 200]);
    const { state } = await ada.ok('GET /v1/player');
    const moved = (await statusOf(table.id, ada, ben)) === 'done';
    expect(await whereAre(table, ada, ben)).toBe(moved ? 'moved' : 'at home');
    expect(state.team.includes(table.give)).toBe(!moved);
    await ada.play({ type: 'creature.team', uids: [] });
  });

  rounds('two tables of the same two people', async (round) => {
    const [first, second] = [await nodded(world, ada, ben), await nodded(world, ben, ada)];
    // one family has agreed to the first one and the other family to the second one: the other half arrives together
    await good((await reply(first, ada, one.parent))());
    await good((await reply(second, ben, two.parent))());
    const replies = await atOnce(
      round,
      [ada, ben],
      [await reply(first, ben, two.parent), await reply(second, ada, one.parent)],
    );
    expect(replies.map(({ status }) => status)).toEqual([200, 200]);
    expect(await whereAre(first, ada, ben)).toBe('moved');
    expect(await whereAre(second, ben, ada)).toBe('moved');
  });

  rounds('one of the two children is deleted', async (round) => {
    // a new friend every time, because this one goes
    const { parent, kid } = await family(world);
    await befriend(world, mia, kid);
    await parent.ok('PUT /v1/family/players/:id/safety', { params: { id: kid.id }, body: { trading: 'approved' } });
    const table = await nodded(world, mia, kid);
    const [yes, gone] = await atOnce(
      round,
      [kid],
      [
        await reply(table, kid, parent),
        () =>
          parent.call('DELETE /v1/family/players/:id', { params: { id: kid.id }, body: { password: parent.password } }),
      ],
    );
    expect(gone.status).toBe(200);
    expect([undefined, 'notFound']).toContain(yes.error);
    // Mia has the own one or the one of the friend, but never both and never none
    const { creatures } = (await mia.ok('GET /v1/player')).state;
    const latest = Object.values(creatures).filter(
      ({ uid, origin, metAt }) => uid === table.give || (origin === 'trade' && metAt === world.clock.now()),
    );
    expect(latest).toHaveLength(1);
    expect((await mia.ok('GET /v1/trades')).filter(({ id }) => id === table.id)).toEqual([]);
  });
});

describe('one Brumigo', () => {
  rounds('is shown to two friends: it lies on one table', async (round) => {
    const [uid] = await guests(world, mia, 'soxolo');
    const replies = await atOnce(round, [mia], [() => offer(mia, tom, uid!), () => offer(mia, eva, uid!)]);
    expect(replies.map(({ error }) => error ?? 'there').sort()).toEqual(['conflict', 'there']);
    await good(leave(mia, replies.find(({ status }) => status === 200)!.body.id));
  });

  rounds('is an offer here and an answer there: it lies on one table', async (round) => {
    const [[uid], [theirs]] = [await guests(world, mia, 'soxolo'), await guests(world, tom, 'fortling')];
    const { id } = await good(offer(tom, mia, theirs!));
    const replies = await atOnce(round, [mia], [() => offer(mia, eva, uid!), () => answer(mia, id, uid!)]);
    expect(replies.map(({ error }) => error ?? 'there').sort()).toEqual(['conflict', 'there']);
    for (const trade of await mia.ok('GET /v1/trades'))
      if (['open', 'answered'].includes(trade.status)) await good(leave(mia, trade.id));
  });

  rounds('is shown twice to the same friend: that is one table', async (round) => {
    const [uid] = await guests(world, mia, 'soxolo');
    const twice = () => offer(mia, tom, uid!);
    const replies = await atOnce(round, [mia], [twice, twice, twice]);
    expect(new Set(replies.map(({ body }) => body.id)).size).toBe(1);
    await good(leave(mia, replies[0].body.id));
  });
});

rounds('three people in a ring: nobody waits for ever, and everybody moves on by one', async (round) => {
  const people = [mia, tom, eva] as const;
  const tables = [];
  for (const [i, from] of people.entries()) {
    const to = people[(i + 1) % 3]!;
    const table = await shown(world, from, to);
    await good(nod(from, table.id, table.get));
    tables.push({ table, from, to });
  }
  const before = await census(world, ...people);
  await atOnce(
    round,
    [...people],
    tables.map(
      ({ table, to }) =>
        () =>
          nod(to, table.id, table.give),
    ),
  );
  for (const { table, from, to } of tables) expect(await whereAre(table, from, to)).toBe('moved');
  expect(await census(world, ...people)).toEqual(before);
  for (const phone of people) {
    const arrived = Object.values(await creaturesOf(phone)).filter(
      ({ origin, metAt }) => origin === 'trade' && metAt === world.clock.now(),
    );
    expect(arrived).toHaveLength(2);
  }
});
