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
  seen,
  shown,
  statusOf,
  whereAre,
} from './support.ts';

const ROUNDS = process.env['TEST_DATABASE_URL'] ? 20 : 4;

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

/** Three grown-ups of three families, all of them friends. */
async function grownUps() {
  const [mia, tom, eva] = [await world.parent(), await world.parent(), await world.parent()];
  await befriend(world, mia, tom);
  await befriend(world, tom, eva);
  await befriend(world, eva, mia);
  return { mia, tom, eva };
}
/** Two children of two families, who are friends, with a grown-up each. */
async function children() {
  const { one, two } = await neighbours(world);
  return { ada: one.kid, adasMum: one.parent, ben: two.kid, bensDad: two.parent };
}

let circles: () => number;
beforeEach(() => {
  circles = watchCircles(world.db);
});
afterEach(() => {
  // two requests that wait for each other are repeated by the database interface: nobody notices, but it is a mistake
  expect(circles()).toBe(0);
});

type Door = [sql: string, params: readonly unknown[]];
/** Where a step on a trade has to wait first. */
const players = (...phones: Phone[]): Door => [
  'SELECT 1 FROM players WHERE id = ANY($1::UUID[]) ORDER BY id FOR UPDATE',
  [phones.map((phone) => phone.id)],
];
/** Where somebody has to wait who answers a question or deletes a child. */
const familyOf = (phone: Phone): Door => [
  'SELECT 1 FROM families WHERE id = (SELECT family_id FROM players WHERE id = $1) FOR UPDATE',
  [phone.id],
];

/** All steps wait at this door until everybody is there. Every other time they come in the other order. */
async function atOnce<T extends unknown[]>(
  round: number,
  door: Door,
  steps: { [K in keyof T]: () => Promise<T[K]> },
): Promise<T> {
  const results = [] as unknown as T;
  const order = steps.map((step, i) => async () => void (results[i] = await step()));
  if (round % 2) order.reverse();
  await whileChanging(world.db, door, () => Promise.all(order.map((step) => step())), order.length);
  return results;
}

/** Again and again with the same people, every round on a new day. */
function rounds<P extends Record<string, Phone>>(
  what: string,
  who: () => Promise<P>,
  play: (people: P, round: number) => Promise<void>,
): void {
  it(what, { timeout: 180_000 }, async () => {
    const people = await who();
    for (let round = 0; round < ROUNDS; round++) {
      // the first request of a day writes the day down, and a second one of the same phone would wait there
      for (const phone of Object.values(people)) await phone.ok('GET /v1/me');
      await play(people, round);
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
  rounds('both nod: both move once, and both hear it', grownUps, async ({ mia, tom }, round) => {
    const table = await shown(world, mia, tom);
    const before = await census(world, mia, tom);
    const replies = await atOnce(round, players(mia, tom), [
      () => nod(mia, table.id, table.get),
      () => nod(tom, table.id, table.give),
    ]);
    expect(replies.map(({ status }) => status)).toEqual([200, 200]);
    expect(replies.map(({ body }) => body.status).sort()).toEqual(['answered', 'done']);
    expect(await statusOf(table.id, mia, tom)).toBe('done');
    expect(await whereAre(table, mia, tom)).toBe('moved');
    expect(await census(world, mia, tom)).toEqual(before);
  });

  rounds('both children nod: each family is asked once', children, async ({ ada, adasMum, ben, bensDad }, round) => {
    const table = await shown(world, ada, ben);
    await atOnce(round, players(ada, ben), [() => nod(ada, table.id, table.get), () => nod(ben, table.id, table.give)]);
    expect(await statusOf(table.id, ada, ben)).toBe('waitingParent');
    for (const parent of [adasMum, bensDad]) expect(await parent.ok('GET /v1/approvals')).toHaveLength(1);
    await good(leave(ada, table.id));
  });

  rounds('one nods twice: it is one nod', grownUps, async ({ mia, tom }, round) => {
    const table = await shown(world, mia, tom);
    await good(nod(mia, table.id, table.get));
    const twice = () => nod(tom, table.id, table.give);
    const replies = await atOnce(round, players(mia, tom), [twice, twice]);
    expect(replies.map(({ body }) => body.status)).toEqual(['done', 'done']);
    expect(await whereAre(table, mia, tom)).toBe('moved');
  });

  rounds('somebody else is laid down: the nod counts for nobody', grownUps, async ({ mia, tom }, round) => {
    const table = await shown(world, mia, tom);
    const [other] = await guests(world, tom, 'soxolo');
    await good(nod(tom, table.id, table.give));
    // had the nod come first, the first one has moved and nobody can be laid down any more
    const [nodding, laying] = await atOnce(round, players(mia, tom), [
      () => nod(mia, table.id, table.get),
      () => answer(tom, table.id, other!),
    ]);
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

  rounds('the other one leaves: one of the two happens, never both', grownUps, async ({ mia, tom }, round) => {
    const table = await shown(world, mia, tom);
    await good(nod(mia, table.id, table.get));
    const [nodding, leaving] = await atOnce(round, players(mia, tom), [
      () => nod(tom, table.id, table.give),
      () => leave(mia, table.id),
    ]);
    const result = [nodding.error ?? nodding.body.status, leaving.error ?? 'left', await statusOf(table.id, mia, tom)];
    expect([
      ['done', 'conflict', 'done'],
      ['conflict', 'left', 'cancelled'],
    ]).toContainEqual(result);
    expect(await whereAre(table, mia, tom)).toBe(nodding.status === 200 ? 'moved' : 'at home');
  });

  rounds('the friendship ends', grownUps, async ({ mia, tom }, round) => {
    const table = await shown(world, mia, tom);
    await good(nod(mia, table.id, table.get));
    const [nodding, ending] = await atOnce(round, players(mia, tom), [
      () => nod(tom, table.id, table.give),
      () => end(mia, tom),
    ]);
    expect(ending.status).toBe(200);
    expect(await statusOf(table.id, mia, tom)).toBe(nodding.status === 200 ? 'done' : 'cancelled');
    expect(await whereAre(table, mia, tom)).toBe(nodding.status === 200 ? 'moved' : 'at home');
    await befriend(world, mia, tom);
  });
});

rounds('the second nod asks the grown-ups while one of them changes the rules', children, async (people, round) => {
  const { ada, adasMum, ben, bensDad } = people;
  const table = await shown(world, ada, ben);
  await good(nod(ada, table.id, table.get));
  const [nodding, ruling] = await atOnce(round, familyOf(ada), [
    () => nod(ben, table.id, table.give),
    () => adasMum.call('PUT /v1/family/players/:id/safety', { params: { id: ada.id }, body: { trading: 'family' } }),
  ]);
  expect([nodding.status, ruling.status]).toEqual([200, 200]);
  if (nodding.body.status === 'waitingParent') {
    // it was still allowed when they asked, and is not any more when the last one says yes
    await good((await reply(table, ada, adasMum))());
    await good((await reply(table, ben, bensDad))());
  }
  expect(await statusOf(table.id, ada, ben)).toBe('cancelled');
  expect(await whereAre(table, ada, ben)).toBe('at home');
  await allow(adasMum, ada, 'approved');
});

describe('the last yes', () => {
  rounds('both families say yes: both move once', children, async ({ ada, adasMum, ben, bensDad }, round) => {
    const table = await nodded(world, ada, ben);
    const before = await census(world, ada, ben);
    const replies = await atOnce(round, players(ada, ben), [
      await reply(table, ada, adasMum),
      await reply(table, ben, bensDad),
    ]);
    expect(replies.map(({ status }) => status)).toEqual([200, 200]);
    expect(await statusOf(table.id, ada, ben)).toBe('done');
    expect(await whereAre(table, ada, ben)).toBe('moved');
    expect(await census(world, ada, ben)).toEqual(before);
  });

  rounds(
    'one says yes and one says no: everybody stays at home',
    children,
    async ({ ada, adasMum, ben, bensDad }, round) => {
      const table = await nodded(world, ada, ben);
      const [yes, no] = await atOnce(round, players(ada, ben), [
        await reply(table, ada, adasMum),
        await reply(table, ben, bensDad, false),
      ]);
      expect(no.status).toBe(200);
      expect([undefined, 'notFound']).toContain(yes.error);
      expect(await statusOf(table.id, ada, ben)).toBe('cancelled');
      expect(await whereAre(table, ada, ben)).toBe('at home');
      for (const parent of [adasMum, bensDad]) expect(await parent.ok('GET /v1/approvals')).toEqual([]);
    },
  );

  rounds('the child leaves', children, async ({ ada, adasMum, ben }, round) => {
    const table = await nodded(world, ada, ben);
    await sign(world, ben);
    const [yes, leaving] = await atOnce(round, players(ada, ben), [
      await reply(table, ada, adasMum),
      () => leave(ada, table.id),
    ]);
    const result = [yes.error ?? 'yes', leaving.error ?? 'left', await statusOf(table.id, ada, ben)];
    expect([
      ['yes', 'conflict', 'done'],
      ['notFound', 'left', 'cancelled'],
    ]).toContainEqual(result);
    expect(await whereAre(table, ada, ben)).toBe(yes.status === 200 ? 'moved' : 'at home');
  });

  rounds(
    'it goes into the team: it is either there or with the friend',
    children,
    async ({ ada, adasMum, ben }, round) => {
      const table = await nodded(world, ada, ben);
      await sign(world, ben);
      const { rev } = await ada.ok('GET /v1/player');
      const team = ada.queue([{ type: 'creature.team', uids: [table.give] }]);
      const [yes, synced] = await atOnce(round, players(ada, ben), [
        await reply(table, ada, adasMum),
        () => ada.sync(rev, team),
      ]);
      expect([yes.status, synced.status]).toEqual([200, 200]);
      const { state } = await ada.ok('GET /v1/player');
      const moved = (await statusOf(table.id, ada, ben)) === 'done';
      expect(await whereAre(table, ada, ben)).toBe(moved ? 'moved' : 'at home');
      expect(state.team.includes(table.give)).toBe(!moved);
      await ada.play({ type: 'creature.team', uids: [] });
    },
  );

  rounds('two tables of the same two people', children, async ({ ada, adasMum, ben, bensDad }, round) => {
    const [first, second] = [await nodded(world, ada, ben), await nodded(world, ben, ada)];
    // one family has agreed to the first one and the other family to the second one: the other half arrives together
    await good((await reply(first, ada, adasMum))());
    await good((await reply(second, ben, bensDad))());
    const replies = await atOnce(round, players(ada, ben), [
      await reply(first, ben, bensDad),
      await reply(second, ada, adasMum),
    ]);
    expect(replies.map(({ status }) => status)).toEqual([200, 200]);
    expect(await whereAre(first, ada, ben)).toBe('moved');
    expect(await whereAre(second, ben, ada)).toBe('moved');
  });

  rounds('one of the two children is deleted', grownUps, async ({ mia }, round) => {
    // a new friend every time, because this one goes
    const { parent, kid } = await family(world);
    await befriend(world, mia, kid);
    await parent.ok('PUT /v1/family/players/:id/safety', { params: { id: kid.id }, body: { trading: 'approved' } });
    const table = await nodded(world, mia, kid);
    const [yes, gone] = await atOnce(round, familyOf(kid), [
      await reply(table, kid, parent),
      () =>
        parent.call('DELETE /v1/family/players/:id', { params: { id: kid.id }, body: { password: parent.password } }),
    ]);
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
  rounds('is shown to two friends: it lies on one table', grownUps, async ({ mia, tom, eva }, round) => {
    const [uid] = await guests(world, mia, 'soxolo');
    const replies = await atOnce(round, players(mia), [() => offer(mia, tom, uid!), () => offer(mia, eva, uid!)]);
    expect(replies.map(({ error }) => error ?? 'there').sort()).toEqual(['conflict', 'there']);
    await good(leave(mia, replies.find(({ status }) => status === 200)!.body.id));
  });

  rounds('is an offer here and an answer there: it lies on one table', grownUps, async ({ mia, tom, eva }, round) => {
    const [[uid], [theirs]] = [await guests(world, mia, 'soxolo'), await guests(world, tom, 'fortling')];
    const { id } = await good(offer(tom, mia, theirs!));
    const replies = await atOnce(round, players(mia), [() => offer(mia, eva, uid!), () => answer(mia, id, uid!)]);
    expect(replies.map(({ error }) => error ?? 'there').sort()).toEqual(['conflict', 'there']);
    for (const trade of await mia.ok('GET /v1/trades'))
      if (['open', 'answered'].includes(trade.status)) await good(leave(mia, trade.id));
  });

  rounds('is shown twice to the same friend: that is one table', grownUps, async ({ mia, tom }, round) => {
    const [uid] = await guests(world, mia, 'soxolo');
    const twice = () => offer(mia, tom, uid!);
    const replies = await atOnce(round, players(mia, tom), [twice, twice, twice]);
    expect(new Set(replies.map(({ body }) => body.id)).size).toBe(1);
    await good(leave(mia, replies[0].body.id));
  });
});

rounds(
  'three people in a ring: nobody waits for ever, and everybody moves on by one',
  grownUps,
  async ({ mia, tom, eva }, round) => {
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
      players(...people),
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
  },
);
