/** Codes of friends, and everything that keeps them from being tried, repeated or misused. */
import { BALANCE, DAY, HOUR } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { startWorld } from '../support/world.ts';
import { accept, ask, codeOf, confirmAddress, crowd, end, family, rowsOf, seenBy, sign } from './support.ts';

let world: World;
beforeAll(async () => {
  world = await startWorld();
});
afterAll(() => world?.close());

describe('a code', () => {
  it('of oneself, of nobody or of somebody in the family stores nothing', async () => {
    const { parent, kid } = await family(world);
    expect(await ask(kid, kid)).toMatchObject({ status: 400, error: 'invalid' });
    expect(await kid.call('POST /v1/friends', { body: { code: 'BCDF-GHJK' } })).toMatchObject({
      status: 403,
      error: 'code',
    });
    expect((await ask(kid, parent)).body).toMatchObject({ playerId: parent.id, family: true, status: 'friend' });
    expect(await rowsOf(world, kid, parent)).toEqual([]);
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

  it('cannot be asked either when the pause comes in the middle', async () => {
    const [one, two] = [await family(world), await family(world)];
    const code = await codeOf(two.kid);
    const { attempts } = world.services;
    const guess = attempts.guess.bind(attempts);
    attempts.guess = async (limits, attempt) => {
      const found = await guess(limits, attempt);
      await pause(two.kid, true);
      return found;
    };
    try {
      expect(await one.kid.call('POST /v1/friends', { body: { code } })).toMatchObject({ status: 403, error: 'code' });
    } finally {
      attempts.guess = guess;
    }
    expect(await rowsOf(world, one.kid, two.kid)).toEqual([]);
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
      const paused = await strict.parent();
      const rests = await codeOf(paused);
      await strict.db.query('UPDATE players SET suspended = TRUE WHERE id = $1', [paused.id]);
      const guess = (p: Phone, code = 'BCDFGHJK') => p.call('POST /v1/friends', { body: { code } });
      // the code of somebody who is paused counts like one of nobody, or counting would tell them apart
      for (let i = 0; i < 10; i++) expect(await guess(kid, i % 2 ? rests : undefined)).toMatchObject({ error: 'code' });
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
      // also not for somebody who takes it back and asks again at the same moment, over and over
      for (let i = 0; i < 6; i++) {
        const [, again] = await Promise.all([end(impatient.kid, two.kid), tap()]);
        expect(['waitingParent', 'slowDown']).toContain(again.body.status ?? again.error);
      }
      await end(impatient.kid, two.kid);
      expect(await tap()).toMatchObject({ status: 429, error: 'slowDown' });
      expect(await seenBy(impatient.kid, two.kid)).toBeNull();
      // a child has asked, and its grown-ups have not said yes: one ask more than usual would betray it
      const [curious, shy] = [await strict.parent(), await family(strict)];
      await ask(shy.kid, curious);
      expect(await seenBy(curious, shy.kid)).toBeNull();
      for (let i = 0; i < BALANCE.limits.friendAsksPerWeek; i++) {
        expect((await ask(curious, shy.kid)).body.status).toBe('outgoing');
        await end(curious, shy.kid);
      }
      expect(await ask(curious, shy.kid)).toMatchObject({ status: 429, error: 'slowDown' });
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

  it('count a finger that taps twice as one', async () => {
    const strict = await startWorld({ env: { RATE_LIMIT_SCALE: '1' } });
    try {
      const [{ kid }, { kid: friend }] = [await family(strict), await family(strict)];
      const code = await codeOf(friend);
      const tap = () => kid.call('POST /v1/friends', { body: { code } });
      // no luck needed: both have seen that there is nothing yet before one of them goes on
      const { attempts } = strict.services;
      const guess = attempts.guess.bind(attempts);
      let looked = 0;
      let goOn = (): void => {};
      const both = new Promise<void>((resolve) => {
        goOn = resolve;
      });
      attempts.guess = async (limits, attempt) => {
        if (limits.some(([key]) => key.startsWith('friend:ask:'))) {
          if (++looked === 2) goOn();
          await both;
        }
        return guess(limits, attempt);
      };
      expect((await Promise.all([tap(), tap()])).map((r) => r.body.status)).toEqual(['waitingParent', 'waitingParent']);
      expect(looked).toBe(2);
      expect(await rowsOf(strict, kid, friend)).toHaveLength(1);
      expect(await strict.db.query("SELECT count FROM attempts WHERE key LIKE 'friend:ask:%'")).toEqual([{ count: 1 }]);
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
      // a child who has asked in secret is refused like everybody else, otherwise the answer would tell it
      const { kid: secret } = await family(strict);
      await ask(secret, kid);
      expect(await ask(kid, secret)).toMatchObject({ status: 409, error: 'busy' });
      // whom this child has asked already is not one more
      expect((await request(0)).body.status).toBe('waitingParent');
      await kid.ok('DELETE /v1/friends/:id', { params: { id: codes[0]!.id } });
      expect((await request(5)).body.status).toBe('waitingParent');
      // a yes to somebody who asks is no request of the own, neither in the list nor with the code
      const [other, another] = [await strict.parent(), await strict.parent()];
      for (const phone of [other, another]) await ask(phone, kid);
      expect((await accept(kid, other)).body.status).toBe('waitingParent');
      expect((await ask(kid, another)).body.status).toBe('waitingParent');
    } finally {
      await strict.close();
    }
  });

  it('end at sixty friends', async () => {
    const { friendsMax } = BALANCE.limits;
    const { kid } = await family(world);
    const [last, ...people] = await crowd(world, friendsMax);
    await world.db.query(
      `INSERT INTO friendships (id, a_id, b_id, a_said_at, a_ok_at, b_said_at, b_ok_at, created_at, since)
       SELECT gen_random_uuid(), LEAST($1, o.id), GREATEST($1, o.id), 1, 1, 1, 1, 1, 1
       FROM players o WHERE o.id = ANY($2::UUID[])`,
      [kid.id, people.map((p) => p.id)],
    );
    // friends are no open requests: there is room for one more
    expect((await kid.ok('POST /v1/friends', { body: { code: last!.code } })).status).toBe('waitingParent');
    const other = await world.parent();
    expect(await ask(kid, other)).toMatchObject({ status: 409, error: 'lifetimeCap' });
    await ask(other, kid);
    expect(await seenBy(kid, other)).toBe('incoming');
    expect(await accept(kid, other)).toMatchObject({ status: 409, error: 'lifetimeCap' });
    expect((await kid.ok('GET /v1/friends')).filter((f) => f.status !== 'incoming' && !f.family)).toHaveLength(60);
    await kid.ok('DELETE /v1/friends/:id', { params: { id: people[0]!.id } });
    expect((await accept(kid, other)).body.status).toBe('waitingParent');
  });
});

describe('a crowd that asks', () => {
  it('hides nobody', async () => {
    const { kid } = await family(world);
    const people = await crowd(world, 2 * BALANCE.limits.friendsMax);
    await world.db.query(
      `INSERT INTO friendships (id, a_id, b_id, a_said_at, b_said_at, created_at)
       SELECT gen_random_uuid(), LEAST($1, o.id), GREATEST($1, o.id),
         CASE WHEN o.id < $1 THEN 1 END, CASE WHEN o.id > $1 THEN 1 END, 1
       FROM players o WHERE o.id = ANY($2::UUID[])`,
      [kid.id, people.map((p) => p.id)],
    );
    const friend = await world.parent();
    await ask(friend, kid);
    expect((await kid.ok('GET /v1/friends')).filter((f) => !f.family)).toMatchObject([
      { playerId: friend.id, status: 'incoming' },
    ]);
    // and when all of them have their yes, whoever is wanted here still comes first
    await world.db.query(
      'UPDATE friendships SET a_ok_at = a_said_at, b_ok_at = b_said_at WHERE created_at = 1 AND $1::UUID IN (a_id, b_id)',
      [kid.id],
    );
    await accept(kid, friend);
    expect(await seenBy(kid, friend)).toBe('waitingParent');
  });
});

describe('a grown-up without a confirmed address', () => {
  it('gets no friends, and decides nothing about those of a child', async () => {
    const strict = await startWorld({ env: { EMAIL_VERIFICATION: 'required' } });
    try {
      const [stranger, friend] = [await strict.parent(), await strict.parent()];
      await confirmAddress(strict, friend);
      const kid = await strict.kid(friend);
      expect(await ask(stranger, kid)).toMatchObject({ status: 403, error: 'emailUnverified' });
      await ask(friend, stranger);
      expect(await seenBy(stranger, friend)).toBe('incoming');
      expect(await accept(stranger, friend)).toMatchObject({ status: 403, error: 'emailUnverified' });

      const partner = await strict.parent({ familyCode: await friend.invite() });
      const other = await strict.parent();
      await ask(kid, other);
      const [question] = await partner.ok('GET /v1/approvals');
      const answer = (approve: boolean) =>
        partner.call('POST /v1/approvals/:id', { params: { id: question!.id }, body: { approve } });
      const { id } = question!;
      // a no would be the last word: the grown-up who is really there could not take it back
      for (const approve of [true, false])
        expect(await answer(approve)).toMatchObject({ status: 403, error: 'emailUnverified' });
      expect(await seenBy(kid, other)).toBe('waitingParent');
      expect(await end(partner, other, { player: kid.id })).toMatchObject({ status: 403, error: 'emailUnverified' });
      await friend.ok('POST /v1/approvals/:id', { params: { id }, body: { approve: true } });
      expect(await seenBy(kid, other)).toBe('outgoing');
      // the own requests are nobody else's business
      expect(await end(partner, friend)).toMatchObject({ status: 200 });

      await confirmAddress(strict, partner);
      expect(await end(partner, other, { player: kid.id })).toMatchObject({ status: 200 });
      expect(await seenBy(kid, other)).toBeNull();
    } finally {
      await strict.close();
    }
  });
});
