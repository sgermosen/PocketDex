/** Two families meet. Four people have to say yes, and until then everybody sees only the own side. */
import { BALANCE, DAY, HOUR } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import {
  accept,
  ask,
  befriend,
  codeOf,
  confirmAddress,
  crowd,
  end,
  family,
  noticesOf,
  questionsOf,
  seenBy,
  sign,
} from './support.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

const rows = (a: Phone, b: Phone) =>
  world.db.query<{ id: string; since: number | null }>(
    'SELECT id, since FROM friendships WHERE a_id = LEAST($1::UUID, $2::UUID) AND b_id = GREATEST($1::UUID, $2::UUID)',
    [a.id, b.id],
  );
const related = (a: Phone, b: Phone) => world.services.friends.related(world.db, a.id, b.id);

describe('the way to a friendship', () => {
  it('needs both children and a grown-up on each side, and shows every step only to those who may see it', async () => {
    const [one, two] = [await family(world), await family(world)];
    const { avatar } = (await two.kid.ok('GET /v1/me')).me;
    const code = (await codeOf(two.kid)).toLowerCase();
    // as people type it
    const asked = await one.kid.ok('POST /v1/friends', { body: { code: `${code.slice(0, 4)}-${code.slice(4)}` } });
    expect(asked).toEqual({
      playerId: two.kid.id,
      nickname: 'Brave Marmot',
      avatar,
      level: 0,
      family: false,
      status: 'waitingParent',
    });

    // the other family notices nothing at all
    expect(await seenBy(two.kid, one.kid)).toBeNull();
    expect(await two.parent.ok('GET /v1/approvals')).toEqual([]);
    expect(await accept(two.kid, one.kid)).toMatchObject({ status: 404, error: 'notFound' });
    expect(await end(two.kid, one.kid)).toMatchObject({ status: 200, body: { ok: true } });
    expect(await seenBy(one.kid, two.kid)).toBe('waitingParent');

    const [question] = await one.parent.ok('GET /v1/approvals');
    await one.parent.ok('POST /v1/approvals/:id', { params: { id: question!.id }, body: { approve: true } });
    expect(await seenBy(one.kid, two.kid)).toBe('outgoing');
    expect((await two.kid.ok('GET /v1/friends')).find((f) => !f.family)).toMatchObject({
      playerId: one.kid.id,
      status: 'incoming',
      level: 0,
    });
    // the own parent has nothing to decide before the child wants it
    expect(await two.parent.ok('GET /v1/approvals')).toEqual([]);

    expect((await accept(two.kid, one.kid)).body).toMatchObject({ status: 'waitingParent', level: 0 });
    expect(await seenBy(one.kid, two.kid)).toBe('outgoing');
    expect(await related(one.kid, two.kid)).toBeNull();

    const [last] = await two.parent.ok('GET /v1/approvals');
    await two.parent.ok('POST /v1/approvals/:id', { params: { id: last!.id }, body: { approve: true } });
    for (const [me, other] of [
      [one.kid, two.kid],
      [two.kid, one.kid],
    ] as const) {
      expect((await me.ok('GET /v1/friends')).find((f) => f.playerId === other.id)).toMatchObject({
        status: 'friend',
        family: false,
        level: 1,
      });
      expect(await related(me, other)).toBe('friend');
    }
  });

  it('is short between two grown-ups, who decide for themselves', async () => {
    const [one, two] = [await world.parent(), await world.parent()];
    world.mails.length = 0;
    expect((await ask(one, two)).body).toMatchObject({ status: 'outgoing' });
    expect(await seenBy(two, one)).toBe('incoming');
    expect((await accept(two, one)).body).toMatchObject({ status: 'friend', level: 1 });
    expect(await seenBy(one, two)).toBe('friend');
    expect(await one.ok('GET /v1/approvals')).toEqual([]);
    expect(await two.ok('GET /v1/approvals')).toEqual([]);
    await world.settled();
    expect(world.mails.filter((m) => m.subject.includes('is asking for'))).toEqual([]);
  });

  it('never leads past the grown-up of a child, also when a grown-up asks', async () => {
    const [stranger, { parent, kid }] = [await world.parent(), await family(world)];
    await ask(stranger, kid);
    expect(await seenBy(kid, stranger)).toBe('incoming');
    expect(await parent.ok('GET /v1/approvals')).toEqual([]);
    expect((await accept(kid, stranger)).body.status).toBe('waitingParent');
    expect(await related(kid, stranger)).toBeNull();
    await sign(world, kid, false);
    expect(await seenBy(kid, stranger)).toBeNull();
    expect(await seenBy(stranger, kid)).toBeNull();
    expect(await related(kid, stranger)).toBeNull();
  });

  it('is one and the same when both ask, one after the other or at the same moment', async () => {
    const [one, two] = [await family(world), await family(world)];
    // the second one does not know that somebody waits, and does not learn it either
    await ask(one.kid, two.kid);
    expect((await ask(two.kid, one.kid)).body.status).toBe('waitingParent');
    expect(await rows(one.kid, two.kid)).toHaveLength(1);
    await sign(world, one.kid);
    await sign(world, two.kid);
    expect(await seenBy(one.kid, two.kid)).toBe('friend');

    for (let round = 0; round < 8; round++) {
      await end(one.kid, two.kid);
      const codes = [await codeOf(two.kid), await codeOf(one.kid)] as const;
      const both = await Promise.all([
        one.kid.call('POST /v1/friends', { body: { code: codes[0] } }),
        two.kid.call('POST /v1/friends', { body: { code: codes[1] } }),
        one.kid.call('POST /v1/friends', { body: { code: codes[0] } }),
      ]);
      expect(both.map((r) => r.body.status)).toEqual(['waitingParent', 'waitingParent', 'waitingParent']);
      expect(await rows(one.kid, two.kid)).toHaveLength(1);
      expect(await questionsOf(world, one.kid)).toHaveLength(1);
      await Promise.all([sign(world, one.kid), sign(world, two.kid)]);
      expect(await seenBy(two.kid, one.kid)).toBe('friend');
    }
  });

  it('stays the same when everything is said twice', async () => {
    const [one, two] = [await family(world), await family(world)];
    const first = await ask(one.kid, two.kid);
    expect((await ask(one.kid, two.kid)).body).toEqual(first.body);
    expect(await questionsOf(world, one.kid)).toHaveLength(1);
    await sign(world, one.kid);
    const yes = await accept(two.kid, one.kid);
    const heard = await noticesOf(world, async () => {
      expect((await accept(two.kid, one.kid)).body).toEqual(yes.body);
      expect((await ask(two.kid, one.kid)).body).toEqual(yes.body);
      expect((await ask(one.kid, two.kid)).body.status).toBe('outgoing');
    });
    expect(heard).toEqual([]);
    expect(await questionsOf(world, two.kid)).toHaveLength(1);
    await sign(world, two.kid);
    expect((await accept(two.kid, one.kid)).body.status).toBe('friend');
    expect((await ask(one.kid, two.kid)).body.status).toBe('friend');
    expect(await rows(one.kid, two.kid)).toHaveLength(1);
  });

  it('cannot be written into the database without four times yes', async () => {
    const [a, b] = [await world.parent(), await world.parent()].map((p) => p.id).sort();
    const insert = (more: string, values: string) =>
      world.db.query(
        `INSERT INTO friendships (id, a_id, b_id, created_at${more}) VALUES (gen_random_uuid(), $1, $2, 1${values})`,
        [a, b],
      );
    await expect(insert(', since', ', 5')).rejects.toThrow('friendships_four_yes');
    await expect(insert(', since, a_said_at, a_ok_at, b_said_at', ', 5, 1, 2, 3')).rejects.toThrow(
      'friendships_four_yes',
    );
    await expect(insert(', a_said_at, a_ok_at, b_said_at, b_ok_at', ', 1, 2, 3, 4')).rejects.toThrow(
      'friendships_four_yes',
    );
    await expect(
      world.db.query('INSERT INTO friendships (id, a_id, b_id, created_at) VALUES (gen_random_uuid(), $1, $2, 1)', [
        b,
        a,
      ]),
    ).rejects.toThrow('check constraint');
  });
});

describe('the end of a friendship', () => {
  it('is for both, at once, and can come from anybody', async () => {
    const [one, two] = [await family(world), await family(world)];
    await befriend(world, one.kid, two.kid);
    const heard = await noticesOf(world, async () => {
      expect(await end(two.kid, one.kid)).toMatchObject({ status: 200, body: { ok: true } });
    });
    expect(heard).toEqual([{ topic: 'friend', players: expect.arrayContaining([one.kid.id, two.kid.id]) }]);
    expect(await seenBy(one.kid, two.kid)).toBeNull();
    expect(await seenBy(two.kid, one.kid)).toBeNull();
    expect(await related(one.kid, two.kid)).toBeNull();
    // twice, and with somebody who does not exist: always the same answer
    expect(await end(two.kid, one.kid)).toMatchObject({ status: 200, body: { ok: true } });
    expect(
      await two.kid.call('DELETE /v1/friends/:id', { params: { id: '00000000-0000-4000-8000-00000000dead' } }),
    ).toMatchObject({ status: 200, body: { ok: true } });
    expect(await end(two.kid, two.kid)).toMatchObject({ status: 200, body: { ok: true } });
  });

  it('takes a request back, and the question to the grown-ups with it', async () => {
    const [one, two] = [await family(world), await family(world)];
    await ask(one.kid, two.kid);
    expect(await one.parent.ok('GET /v1/approvals')).toHaveLength(1);
    await end(one.kid, two.kid);
    expect(await one.parent.ok('GET /v1/approvals')).toEqual([]);

    // the one who is asked declines: nobody hears a word about it, the request is simply gone
    await ask(one.kid, two.kid);
    await sign(world, one.kid);
    await end(two.kid, one.kid);
    expect(await seenBy(one.kid, two.kid)).toBeNull();

    // both children want it, one grown-up does not: the open question on the other side is pointless
    await ask(one.kid, two.kid);
    await ask(two.kid, one.kid);
    await sign(world, one.kid, false);
    expect(await two.parent.ok('GET /v1/approvals')).toEqual([]);
    expect(await seenBy(two.kid, one.kid)).toBeNull();
  });

  it('never throws away a new request that this player cannot see', async () => {
    const [one, two] = [await family(world), await family(world)];
    await befriend(world, one.kid, two.kid);
    await end(two.kid, one.kid);
    await ask(one.kid, two.kid);
    // the phone was in a tunnel and repeats what it has already done
    await end(two.kid, one.kid);
    expect(await seenBy(one.kid, two.kid)).toBe('waitingParent');
  });

  it('meets a yes at the same moment: friends or not, but never half', async () => {
    const [one, two] = [await family(world), await family(world)];
    for (let round = 0; round < 8; round++) {
      await ask(one.kid, two.kid);
      await sign(world, one.kid);
      await accept(two.kid, one.kid);
      const [question] = await two.parent.ok('GET /v1/approvals');
      const [yes] = await Promise.all([
        two.parent.call('POST /v1/approvals/:id', { params: { id: question!.id }, body: { approve: true } }),
        end(one.kid, two.kid),
      ]);
      expect([200, 404]).toContain(yes.status);
      expect(await rows(one.kid, two.kid)).toEqual([]);
      expect(await questionsOf(world, two.kid)).toEqual([]);
      expect(await related(one.kid, two.kid)).toBeNull();
    }
  });
});

describe('who sees a list', () => {
  it('has the family first, and everybody else in the order of time', async () => {
    const { parent, kid } = await family(world);
    const sibling = await world.kid(parent, { nickname: 'Cosy Badger' });
    const others = [await world.parent(), await world.parent(), await world.parent()];
    for (const other of others) {
      world.clock.advance(1_000);
      await befriend(world, other, kid);
    }
    const list = await kid.ok('GET /v1/friends');
    expect(list.map((f) => f.playerId)).toEqual([parent.id, sibling.id, ...others.map((o) => o.id)]);
    expect(list.map((f) => f.family)).toEqual([true, true, false, false, false]);
    expect(list.every((f) => f.status === 'friend' && f.level === 1)).toBe(true);
    expect(await related(kid, sibling)).toBe('family');
    expect(await related(kid, parent)).toBe('family');
  });

  it('lets a grown-up look at an own child and end a friendship there, but nowhere else', async () => {
    const [one, two] = [await family(world), await family(world)];
    const partner = await world.parent({ familyCode: (await one.parent.ok('POST /v1/family/invite')).code });
    await befriend(world, one.kid, two.kid);
    const player = one.kid.id;
    expect(await one.parent.ok('GET /v1/friends', { query: { player } })).toEqual(await one.kid.ok('GET /v1/friends'));
    expect(await one.kid.ok('GET /v1/friends', { query: { player } })).toEqual(await one.kid.ok('GET /v1/friends'));

    const nobody = '00000000-0000-4000-8000-00000000dead';
    for (const foreign of [two.kid.id, two.parent.id, partner.id, nobody]) {
      expect(await one.parent.call('GET /v1/friends', { query: { player: foreign } })).toMatchObject({
        status: 404,
        error: 'notFound',
      });
      expect(await end(one.parent, two.kid, { player: foreign })).toMatchObject({ status: 404, error: 'notFound' });
    }
    for (const foreign of [two.kid.id, one.parent.id, nobody]) {
      expect(await one.kid.call('GET /v1/friends', { query: { player: foreign } })).toMatchObject({
        status: 403,
        error: 'parentOnly',
      });
      expect(await end(one.kid, two.kid, { player: foreign })).toMatchObject({ status: 403, error: 'parentOnly' });
    }
    expect(await seenBy(one.kid, two.kid)).toBe('friend');
    // without the child, a grown-up only touches the own friends
    await end(one.parent, two.kid);
    expect(await seenBy(one.kid, two.kid)).toBe('friend');
    expect(await end(partner, two.kid, { player })).toMatchObject({ status: 200 });
    expect(await seenBy(one.kid, two.kid)).toBeNull();
    expect(await one.kid.call('GET /v1/friends', { query: { friends: 'all' } })).toMatchObject({ status: 400 });
  });

  it('tells phones only what their player can see', async () => {
    const [one, two] = [await family(world), await family(world)];
    const topics = (heard: Awaited<ReturnType<typeof noticesOf>>) =>
      heard.flatMap((n) => ('topic' in n ? [[n.topic, n.players?.slice().sort() ?? n.family]] : []));
    const both = [one.kid.id, two.kid.id].sort();
    const [homeOne, homeTwo] = [(await one.kid.ok('GET /v1/me')).family.id, (await two.kid.ok('GET /v1/me')).family.id];

    expect(topics(await noticesOf(world, () => ask(one.kid, two.kid)))).toEqual([
      ['friend', [one.kid.id]],
      ['approval', homeOne],
    ]);
    expect(topics(await noticesOf(world, () => end(one.kid, two.kid)))).toEqual([
      ['approval', homeOne],
      ['friend', [one.kid.id]],
    ]);
    await ask(one.kid, two.kid);
    expect(topics(await noticesOf(world, () => sign(world, one.kid)))).toEqual([
      ['friend', both],
      ['approval', homeOne],
    ]);
    expect(topics(await noticesOf(world, () => accept(two.kid, one.kid)))).toEqual([
      ['friend', [two.kid.id]],
      ['approval', homeTwo],
    ]);
    expect(topics(await noticesOf(world, () => sign(world, two.kid)))).toEqual([
      ['friend', both],
      ['approval', homeTwo],
    ]);
  });

  it('opens a shared table only for families with a friendship between them', async () => {
    const [one, two, three] = [await family(world), await family(world), await family(world)];
    const home = async (p: Phone) => (await p.ok('GET /v1/me')).family.id;
    const [a, b, c] = [await home(one.kid), await home(two.kid), await home(three.kid)];
    const { familiesMayMeet } = world.services;
    expect(await familiesMayMeet(a, a)).toBe(true);
    await ask(one.kid, two.kid);
    await sign(world, one.kid);
    await accept(two.kid, one.kid);
    expect(await familiesMayMeet(a, b)).toBe(false);
    await sign(world, two.kid);
    // one friendship is enough for everybody of the two families, but not for the friends of friends
    expect([await familiesMayMeet(a, b), await familiesMayMeet(b, a)]).toEqual([true, true]);
    await befriend(world, two.parent, three.parent);
    expect([await familiesMayMeet(b, c), await familiesMayMeet(a, c)]).toEqual([true, false]);
    await end(one.kid, two.kid);
    expect(await familiesMayMeet(a, b)).toBe(false);
  });
});

describe('a code', () => {
  it('of oneself, of nobody or of somebody in the family stores nothing', async () => {
    const { parent, kid } = await family(world);
    expect(await ask(kid, kid)).toMatchObject({ status: 400, error: 'invalid' });
    expect(await kid.call('POST /v1/friends', { body: { code: 'BCDF-GHJK' } })).toMatchObject({
      status: 403,
      error: 'code',
    });
    expect((await ask(kid, parent)).body).toMatchObject({ playerId: parent.id, family: true, status: 'friend' });
    expect(await rows(kid, parent)).toEqual([]);
    expect(await parent.ok('GET /v1/approvals')).toEqual([]);
    for (const body of [{}, { code: '' }, { code: 'X'.repeat(21) }, { code: 5 }, { code: 'BCDFGHJK', kid: true }])
      expect(await kid.send('POST', '/v1/friends', body), JSON.stringify(body)).toMatchObject({ status: 400 });
  });

  it('works the same with ids in capital letters', async () => {
    const [one, two] = [await family(world), await family(world)];
    await ask(one.kid, two.kid);
    await sign(world, one.kid);
    const loud = (p: Phone) => p.id.toUpperCase();
    expect(await two.kid.call('POST /v1/friends/:id/accept', { params: { id: loud(one.kid) } })).toMatchObject({
      body: { status: 'waitingParent', playerId: one.kid.id },
    });
    const list = await two.parent.ok('GET /v1/friends', { query: { player: loud(two.kid) } });
    expect(list.at(-1)).toMatchObject({ playerId: one.kid.id });
    await two.parent.ok('DELETE /v1/friends/:id', { params: { id: loud(one.kid) }, query: { player: loud(two.kid) } });
    expect(await seenBy(two.kid, one.kid)).toBeNull();
  });
});

describe('a player whom the support team has paused', () => {
  const pause = (phone: Phone, suspended: boolean) =>
    world.db.query('UPDATE players SET suspended = $2 WHERE id = $1', [phone.id, suspended]);

  it('cannot be found, and the open requests rest as well', async () => {
    const [one, two] = [await family(world), await family(world)];
    await ask(one.kid, two.kid);
    await sign(world, one.kid);
    await pause(one.kid, true);
    expect(await ask(two.parent, one.kid)).toMatchObject({ status: 403, error: 'code' });
    expect(await seenBy(two.kid, one.kid)).toBeNull();
    expect(await accept(two.kid, one.kid)).toMatchObject({ status: 404 });
    await pause(one.kid, false);
    expect(await seenBy(two.kid, one.kid)).toBe('incoming');

    await accept(two.kid, one.kid);
    const [question] = await two.parent.ok('GET /v1/approvals');
    await pause(one.kid, true);
    expect(await two.parent.ok('GET /v1/approvals')).toEqual([]);
    expect((await two.parent.ok('GET /v1/me')).pendingApprovals).toBe(0);
    for (const approve of [true, false])
      expect(
        await two.parent.call('POST /v1/approvals/:id', { params: { id: question!.id }, body: { approve } }),
      ).toMatchObject({ status: 404, error: 'notFound' });
    await pause(one.kid, false);
    expect(await two.parent.ok('GET /v1/approvals')).toHaveLength(1);
    await sign(world, two.kid);
    // friends stay friends
    await pause(one.kid, true);
    expect(await seenBy(two.kid, one.kid)).toBe('friend');
  });

  it('gives the same answer for the code as a code of nobody', async () => {
    const [one, two] = [await family(world), await family(world)];
    const code = await codeOf(two.kid);
    await pause(two.kid, true);
    const paused = await one.kid.call('POST /v1/friends', { body: { code } });
    const unknown = await one.kid.call('POST /v1/friends', { body: { code: 'BCDFGHJK' } });
    expect(paused).toMatchObject({ status: 403, error: 'code' });
    expect(paused.body).toEqual(unknown.body);
  });
});

describe('limits', () => {
  it('stop somebody who tries codes, on one phone and in one network', async () => {
    const strict = await startWorld({ env: { RATE_LIMIT_SCALE: '1' } });
    try {
      const { parent, kid } = await family(strict);
      const friend = await codeOf(await strict.parent());
      const guess = (p: Phone, code = 'BCDFGHJK') => p.call('POST /v1/friends', { body: { code } });
      for (let i = 0; i < 10; i++) expect(await guess(kid)).toMatchObject({ error: 'code' });
      const stopped = await guess(kid, friend);
      expect(stopped).toMatchObject({ status: 429, error: 'slowDown' });
      expect(Number(stopped.headers['retry-after'])).toBeGreaterThan(3_000);
      // somebody else of the family is not punished for it
      expect((await guess(parent, friend)).body).toMatchObject({ status: 'outgoing' });
      strict.clock.advance(HOUR);
      expect((await guess(kid, friend)).body).toMatchObject({ status: 'waitingParent' });

      // six phones in one network, each with ten tries: the seventh has none left
      const phones = [];
      for (let i = 0; i < 7; i++) phones.push(await strict.parent());
      for (const p of phones) Object.assign(p, { address: phones[0]!.address });
      for (const p of phones.slice(0, 6))
        for (let i = 0; i < 10; i++) expect(await guess(p)).toMatchObject({ error: 'code' });
      expect(await guess(phones[6]!, friend)).toMatchObject({ status: 429, error: 'slowDown' });
    } finally {
      await strict.close();
    }
  });

  it('let nobody ask the same person again and again', async () => {
    const strict = await startWorld({ env: { RATE_LIMIT_SCALE: '1' } });
    try {
      const [one, two] = [await family(strict), await family(strict)];
      for (let i = 0; i < BALANCE.limits.friendAsksPerWeek; i++) {
        expect((await ask(one.kid, two.kid)).body.status).toBe('waitingParent');
        await end(one.kid, two.kid);
      }
      expect(await ask(one.kid, two.kid)).toMatchObject({ status: 429, error: 'slowDown' });
      // it says nothing about others
      expect((await ask(two.kid, one.kid)).body.status).toBe('waitingParent');
      await end(two.kid, one.kid);
      // a finger that taps twice at the same moment asks once
      const [impatient, other] = [await family(strict), await codeOf(two.kid)];
      const tap = () => impatient.kid.call('POST /v1/friends', { body: { code: other } });
      for (let i = 1; i < BALANCE.limits.friendAsksPerWeek; i++) {
        expect((await Promise.all([tap(), tap()])).map((r) => r.status)).toEqual([200, 200]);
        await end(impatient.kid, two.kid);
      }
      expect((await tap()).body.status).toBe('waitingParent');
      // and as long as it waits, asking again only shows how far it is
      expect((await tap()).body.status).toBe('waitingParent');
      await end(impatient.kid, two.kid);
      expect(await tap()).toMatchObject({ status: 429, error: 'slowDown' });
      strict.clock.advance(7 * DAY);
      expect((await ask(one.kid, two.kid)).body.status).toBe('waitingParent');
      // who asked whom is nobody's business, also not in the counters
      const keys = await strict.db.query<{ key: string }>("SELECT key FROM attempts WHERE key LIKE 'friend:ask:%'");
      expect(keys.length).toBeGreaterThan(0);
      for (const { key } of keys) for (const p of [one.kid, two.kid]) expect(key).not.toContain(p.id);
    } finally {
      await strict.close();
    }
  });

  it('keep the open requests of a child few, without using up its asks', async () => {
    const strict = await startWorld({ env: { RATE_LIMIT_SCALE: '1' } });
    try {
      const { friendRequestsOpen } = BALANCE.limits;
      const { kid } = await family(strict);
      const codes = await crowd(strict, friendRequestsOpen + 1);
      const request = (i: number) => kid.call('POST /v1/friends', { body: { code: codes[i]!.code } });
      for (let i = 0; i < friendRequestsOpen; i++) expect((await request(i)).body.status).toBe('waitingParent');
      for (let i = 0; i < 4; i++) expect(await request(5)).toMatchObject({ status: 409, error: 'busy' });
      await kid.ok('DELETE /v1/friends/:id', { params: { id: codes[0]!.id } });
      expect((await request(5)).body.status).toBe('waitingParent');
      // somebody who asks is no request of the own
      const other = await strict.parent();
      await other.ok('POST /v1/friends', { body: { code: await codeOf(kid) } });
      expect((await accept(kid, other)).body.status).toBe('waitingParent');
    } finally {
      await strict.close();
    }
  });

  it('end at sixty friends', async () => {
    const { friendsMax } = BALANCE.limits;
    const { kid } = await family(world);
    const people = await crowd(world, friendsMax);
    const now = world.clock.now();
    for (const { id } of people)
      await world.db.query(
        `INSERT INTO friendships (id, a_id, b_id, a_said_at, a_ok_at, b_said_at, b_ok_at, created_at, since)
         VALUES (gen_random_uuid(), LEAST($1::UUID, $2::UUID), GREATEST($1::UUID, $2::UUID), 1, 1, 1, 1, $3, $3)`,
        [kid.id, id, now],
      );
    const other = await world.parent();
    expect(await ask(kid, other)).toMatchObject({ status: 409, error: 'lifetimeCap' });
    await ask(other, kid);
    expect(await seenBy(kid, other)).toBe('incoming');
    expect(await accept(kid, other)).toMatchObject({ status: 409, error: 'lifetimeCap' });
    expect((await kid.ok('GET /v1/friends')).filter((f) => f.status === 'friend' && !f.family)).toHaveLength(60);
    await kid.ok('DELETE /v1/friends/:id', { params: { id: people[0]!.id } });
    expect((await accept(kid, other)).body.status).toBe('waitingParent');
  });
});

describe('a grown-up without a confirmed address', () => {
  it('gets no friends and gives no permission, but may always say no', async () => {
    const strict = await startWorld({ env: { EMAIL_VERIFICATION: 'required' } });
    try {
      const [stranger, friend] = [await strict.parent(), await strict.parent()];
      await confirmAddress(strict, friend);
      const kid = await strict.kid(friend);
      expect(await ask(stranger, kid)).toMatchObject({ status: 403, error: 'emailUnverified' });
      await ask(friend, stranger);
      expect(await seenBy(stranger, friend)).toBe('incoming');
      expect(await accept(stranger, friend)).toMatchObject({ status: 403, error: 'emailUnverified' });

      const partner = await strict.parent({ familyCode: (await friend.ok('POST /v1/family/invite')).code });
      const other = await strict.parent();
      await ask(kid, other);
      const [question] = await partner.ok('GET /v1/approvals');
      const answer = (approve: boolean) =>
        partner.call('POST /v1/approvals/:id', { params: { id: question!.id }, body: { approve } });
      expect(await answer(true)).toMatchObject({ status: 403, error: 'emailUnverified' });
      expect(await seenBy(kid, other)).toBe('waitingParent');
      expect(await answer(false)).toMatchObject({ status: 200 });
      expect(await seenBy(kid, other)).toBeNull();
    } finally {
      await strict.close();
    }
  });
});
