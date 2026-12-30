/**
 * Three families do everything at once and at random. Whatever comes first, at the end nothing is there twice, nothing
 * is half, the books agree, and no two requests have waited for each other. In memory the requests only come close
 * together; on a real PostgreSQL they overlap:
 *
 *   ROUNDS=300 TEST_DATABASE_URL=... npx vitest run --project server friends/storm
 */
import { BALANCE, DAY, Rng } from '@game/core';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { findMismatches } from '../../src/cli/reconcile.ts';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { accept, befriend, codeOf, end, hand } from './support.ts';

const ROUNDS = Number(process.env['ROUNDS'] ?? 20);
const AT_ONCE = 10;
const TREATS = 40;

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

it('nothing is lost, doubled or half after a storm of requests', async () => {
  const rng = new Rng(20270310);
  const people: Array<{ phone: Phone; parent: Phone; code: string }> = [];
  for (let i = 0; i < 3; i++) {
    const parent = await world.parent();
    for (const phone of [parent, await world.kid(parent), await world.kid(parent)])
      people.push({ phone, parent, code: await codeOf(phone) });
  }
  const treat = [...world.services.live.content.itemById.values()].find((i) => i.kind === 'treat')!.id;
  for (const { phone } of people) await hand(world, phone, [{ type: 'item', id: treat, qty: TREATS }]);
  const bags = async () => {
    let all = 0;
    for (const { phone } of people) all += (await phone.ok('GET /v1/player')).state.bag[treat] ?? 0;
    return all;
  };
  const before = await bags();
  for (const [a, b] of [
    [0, 3],
    [1, 4],
    [4, 7],
  ] as const)
    await befriend(world, people[a]!.phone, people[b]!.phone);

  // a transaction only runs a second time when two of them have waited for each other (db/client.ts)
  let circles = 0;
  const { tx } = world.db;
  world.db.tx = (work) => {
    let runs = 0;
    return tx((t) => {
      if (runs++) circles++;
      return work(t);
    });
  };

  let given = 0;
  const codes = new Set<string>();
  const someone = () => people[rng.int(0, people.length - 1)]!;
  const step = async (): Promise<void> => {
    const [me, other] = [someone(), someone()];
    const heard = async (call: Promise<{ status: number; error?: string | undefined }>) => {
      const { status, error } = await call;
      expect([200, 400, 403, 404, 409], error).toContain(status);
      if (error) codes.add(error);
      return status === 200;
    };
    const what = rng.int(0, 11);
    if (what < 3) await heard(me.phone.call('POST /v1/friends', { body: { code: other.code } }));
    else if (what < 5) await heard(accept(me.phone, other.phone));
    else if (what < 6) await heard(end(me.phone, other.phone));
    else if (what < 9) {
      const questions = await me.parent.ok('GET /v1/approvals');
      const approve = rng.int(0, 9) > 0;
      for (const { id } of questions.slice(0, 2))
        await heard(me.parent.call('POST /v1/approvals/:id', { params: { id }, body: { approve } }));
    } else if (what < 11) {
      const item = rng.int(0, 1) ? { item: treat } : {};
      const sent = await heard(
        me.phone.call('POST /v1/gifts', { body: { to: other.phone.id, emote: 'wow', ...item } }),
      );
      if (sent && 'item' in item) given++;
    } else {
      const parcels = await me.phone.ok('GET /v1/gifts');
      await Promise.all(
        parcels.slice(0, 2).flatMap(({ id }) => {
          const open = () => heard(me.phone.call('POST /v1/gifts/:id/open', { params: { id } }));
          return [open(), open()];
        }),
      );
    }
  };
  for (let round = 0; round < ROUNDS; round++) {
    await Promise.all(Array.from({ length: AT_ONCE }, step));
    if (round % 5 === 4) world.clock.advance(DAY);
  }
  world.db.tx = tx;
  expect(circles).toBe(0);

  // every treat that left a bag arrived, waits in its paper, or went with a friendship that ended
  const [parcels] = await world.db.query<{ opened: number; waiting: number }>(
    `SELECT count(*) FILTER (WHERE opened_at IS NOT NULL) AS opened, count(*) FILTER (WHERE opened_at IS NULL) AS waiting
     FROM gifts WHERE grants <> '[]'::JSONB`,
  );
  expect(before - (await bags())).toBe(given - parcels!.opened);
  expect(given).toBeGreaterThanOrEqual(parcels!.opened + parcels!.waiting);
  expect((await findMismatches(world.db)).mismatches).toEqual([]);

  // a question is open exactly where a child has said yes and no grown-up has, and nowhere else
  const missing = await world.db.query<{ subject: string; kid: string }>(
    `SELECT f.id AS subject, p.id AS kid FROM friendships f JOIN players p ON p.id IN (f.a_id, f.b_id)
     WHERE CASE WHEN p.id = f.a_id THEN f.a_said_at IS NOT NULL AND f.a_ok_at IS NULL
                ELSE f.b_said_at IS NOT NULL AND f.b_ok_at IS NULL END`,
  );
  const open = await world.db.query<{ subject: string; kid: string }>(
    'SELECT subject, kid_id AS kid FROM approvals WHERE answered_at IS NULL',
  );
  const sorted = (rows: Array<{ subject: string; kid: string }>) => rows.map((r) => `${r.subject} ${r.kid}`).sort();
  expect(sorted(open)).toEqual(sorted(missing));

  // nobody gave more than allowed, and nothing waits from somebody who is no friend any more
  const [most] = await world.db.query<{ n: number }>(
    'SELECT coalesce(max(n), 0) AS n FROM (SELECT count(*) AS n FROM gifts GROUP BY from_id, day) AS g',
  );
  expect(most!.n).toBeLessThanOrEqual(BALANCE.limits.giftsPerDay);
  for (const { from, to } of await world.db.query<{ from: string; to: string }>(
    'SELECT DISTINCT from_id AS "from", to_id AS "to" FROM gifts WHERE opened_at IS NULL',
  ))
    expect(await world.services.friends.related(world.db, from, to)).not.toBeNull();

  // the storm was one: gifts reached other families, and somebody heard a no
  const [abroad] = await world.db.query<{ n: number }>(
    `SELECT count(*) AS n FROM gifts g JOIN players a ON a.id = g.from_id JOIN players b ON b.id = g.to_id
     WHERE a.family_id <> b.family_id`,
  );
  console.log('STORM', JSON.stringify({ abroad: abroad!.n, given, ...parcels!, codes: [...codes], open: open.length }));
  expect(abroad!.n).toBeGreaterThan(0);
  expect(parcels!.opened).toBeGreaterThan(0);
  expect([...codes]).toEqual(expect.arrayContaining(['invalid', 'notFound']));
}, 120_000);
