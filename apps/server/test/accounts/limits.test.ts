import { HOUR } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Phone } from '../support/phone.ts';
import type { World } from '../support/world.ts';
import { child, person, startWorld } from '../support/world.ts';

/** The real limits. Every phone of a test has a network of its own, unless the test says otherwise. */
let world: World;
beforeAll(async () => {
  world = await startWorld({ env: { RATE_LIMIT_SCALE: '1' } });
});
afterAll(() => world?.close());

const from = (network: string): Phone => Object.assign(world.phone(), { address: network });

describe('guessing', () => {
  it('of a password stops after eight attempts from one network, and the owner still gets in from home', async () => {
    const owner = await world.parent();
    const login = async (phone: Phone, password: string) =>
      phone.call('POST /v1/auth/login', {
        body: { email: owner.email, password, work: await phone.work(), deviceId: phone.deviceId },
      });
    for (let i = 0; i < 8; i++)
      expect(await login(from('203.0.113.7'), `guess number ${i}`)).toMatchObject({ error: 'credentials' });
    // another phone and another last number of the address are still the same network
    const answer = await login(from('203.0.113.200'), owner.password);
    expect(answer).toMatchObject({ status: 429, error: 'slowDown' });
    expect(Number(answer.headers['retry-after'])).toBeGreaterThan(60);
    expect(await login(world.phone(), owner.password)).toMatchObject({ status: 200 });
    world.clock.advance(16 * 60_000);
    expect(await login(from('203.0.113.7'), owner.password)).toMatchObject({ status: 200 });
  });

  it('of many passwords at the same moment stops at the same number', async () => {
    const owner = await world.parent();
    const phones = await Promise.all(
      Array.from({ length: 20 }, async () => {
        const phone = from('198.51.100.7');
        return { phone, work: await phone.work() };
      }),
    );
    const answers = await Promise.all(
      phones.map(({ phone, work }, i) =>
        phone.call('POST /v1/auth/login', {
          body: { email: owner.email, password: `guess number ${i}`, work, deviceId: phone.deviceId },
        }),
      ),
    );
    expect(answers.filter((a) => a.error === 'credentials')).toHaveLength(8);
    expect(answers.filter((a) => a.error === 'slowDown')).toHaveLength(12);
  });

  it('is not what somebody does who logs in with the right password again and again', async () => {
    const owner = await world.parent();
    for (let i = 0; i < 10; i++) {
      const phone = from('198.51.100.7');
      const body = { email: owner.email, password: owner.password, work: await phone.work(), deviceId: phone.deviceId };
      expect(await phone.call('POST /v1/auth/login', { body })).toMatchObject({ status: 200 });
    }
    const { lookup } = world.services.base;
    const counted = await world.db.query('SELECT count FROM attempts WHERE key LIKE $1 AND count > 0', [
      `login:${lookup.hash('email', owner.email)}%`,
    ]);
    expect(counted).toEqual([]);
  });

  it('of a pairing code stops after five attempts per phone', async () => {
    const parent = await world.parent();
    const { playerId } = await parent.ok('POST /v1/family/kids', { body: child() });
    const { code } = await parent.ok('POST /v1/family/players/:id/pair-code', { params: { id: playerId } });
    const phone = world.phone();
    const pair = (typed: string) =>
      phone.call('POST /v1/auth/pair', { body: { code: typed, deviceId: phone.deviceId } });
    for (let i = 0; i < 5; i++) expect(await pair('BCDF GHJK')).toMatchObject({ status: 403, error: 'code' });
    expect(await pair(code)).toMatchObject({ status: 429, error: 'slowDown' });
  });

  it('of the own password before a deletion or an invitation stops as well, and both count together', async () => {
    const parent = await world.parent();
    const leave = (password: string) => parent.call('DELETE /v1/account', { body: { password } });
    const invite = (password: string) => parent.call('POST /v1/family/invite', { body: { password } });
    for (let i = 0; i < 6; i++)
      expect(await (i % 2 ? leave : invite)(`guess number ${i}`)).toMatchObject({ status: 401, error: 'credentials' });
    for (const way of [leave, invite])
      expect(await way(parent.password)).toMatchObject({ status: 429, error: 'slowDown' });
  });
});

describe('a new password', () => {
  it('works at once for whoever reads the letter, however many old ones were tried before', async () => {
    const owner = await world.parent();
    const home = '203.0.113.90';
    const login = async (password: string) => {
      const phone = from(home);
      return phone.call('POST /v1/auth/login', {
        body: { email: owner.email, password, work: await phone.work(), deviceId: phone.deviceId },
      });
    };
    const invite = (phone: Phone, password: string) => phone.call('POST /v1/family/invite', { body: { password } });
    for (let i = 0; i < 6; i++) await invite(owner, `an old one ${i}`);
    for (let i = 0; i < 8; i++) await login(`an old one ${i}`);
    expect(await invite(owner, owner.password)).toMatchObject({ status: 429, error: 'slowDown' });
    expect(await login(owner.password)).toMatchObject({ status: 429, error: 'slowDown' });

    await from(home).ok('POST /v1/auth/forgot', { body: { email: owner.email } });
    await world.settled();
    const password = 'a new pair of boots';
    const reset = (token: string) => from(home).call('POST /v1/auth/reset', { body: { token, password } });
    // a letter that nobody has written opens nothing, and forgives nothing
    expect(await reset('A'.repeat(43))).toMatchObject({ status: 400, error: 'token' });
    expect(await login(owner.password)).toMatchObject({ status: 429 });
    expect(await reset(world.token('reset', owner.email))).toMatchObject({ status: 200 });
    const back = await login(password);
    expect(back).toMatchObject({ status: 200 });
    const phone = Object.assign(from(home), { session: back.body });
    expect(await invite(phone, password)).toMatchObject({ status: 200 });
  });
});

describe('age gate', () => {
  it('remembers a phone that has failed twice for a day', async () => {
    const phone = world.phone();
    const register = async (birthYear: number) =>
      phone.call('POST /v1/auth/register', {
        body: {
          ...person(),
          email: `${phone.deviceId}@example.com`,
          password: 'let me in please',
          birthYear,
          work: await phone.work(),
          deviceId: phone.deviceId,
        },
      });
    expect(await register(2015)).toMatchObject({ error: 'notAdult' });
    expect(await register(2014)).toMatchObject({ error: 'notAdult' });
    expect(await register(1985)).toMatchObject({ error: 'notAdult' });
    world.clock.advance(25 * 3_600_000);
    expect(await register(1985)).toMatchObject({ status: 200 });
  });
});

describe('mails', () => {
  /** The secret of the link that confirms the address. */
  const firstLink = async (owner: Phone): Promise<string> => {
    await world.settled();
    return world.token('verify', owner.email);
  };

  it('to somebody whose address is typed again and again are sent once a day', async () => {
    const owner = await world.parent();
    await world.settled();
    const before = world.mails.length;
    for (let i = 0; i < 3; i++) {
      const phone = world.phone();
      const body = {
        ...person(),
        email: owner.email,
        password: 'another password',
        work: await phone.work(),
        deviceId: phone.deviceId,
      };
      expect(await phone.call('POST /v1/auth/register', { body })).toMatchObject({ error: 'emailTaken' });
      await world.settled();
    }
    expect(world.mails).toHaveLength(before + 1);
  });

  it('with a link for a new password are sent four times an hour', async () => {
    const { email } = await world.parent();
    const ask = () => world.phone().call('POST /v1/auth/forgot', { body: { email } });
    for (let i = 0; i < 4; i++) expect(await ask()).toMatchObject({ status: 200 });
    expect(await ask()).toMatchObject({ status: 429, error: 'slowDown' });
  });

  it('with a link for a new password come out of the same eight a day until somebody confirms the address', async () => {
    const owner = await world.parent();
    await world.settled();
    const [before, noise] = [world.mails.length, world.log.length];
    const forgot = async (times: number): Promise<void> => {
      for (let i = 0; i < times; i++) {
        if (i % 4 === 0) world.clock.advance(3_600_000);
        // whoever asks never hears that there is an account, nor that it has had enough letters
        const body = { email: owner.email };
        expect(await world.phone().call('POST /v1/auth/forgot', { body })).toMatchObject({ status: 200 });
      }
      await world.settled();
    };
    await owner.ok('POST /v1/account/verification');
    await forgot(20);
    expect(world.mails).toHaveLength(before + 5);
    for (let i = 0; i < 3; i++) await owner.ok('POST /v1/account/verification');
    expect(await owner.call('POST /v1/account/verification')).toMatchObject({ status: 429, error: 'slowDown' });
    await world.settled();
    expect(world.mails).toHaveLength(before + 8);
    // from here on a letter can only go to its owner
    await owner.ok('POST /v1/auth/verify-email', { body: { token: world.token('verify', owner.email) } });
    await forgot(12);
    expect(world.mails).toHaveLength(before + 20);
    expect(world.log.slice(noise).filter((line) => line.includes('"level":50'))).toEqual([]);
  });

  it.each(['POST /v1/auth/leave-link', 'POST /v1/auth/forgot'] as const)(
    'that a stranger asks for never use up the one that a new owner needs to confirm the address: %s',
    async (route) => {
      const owner = await world.parent();
      await world.settled();
      /** Letters to the owner with a link of this kind that `work` causes. */
      const lettersWith = async (link: string, work: () => Promise<unknown>): Promise<number> => {
        const before = world.mails.length;
        await work();
        await world.settled();
        return world.mails.slice(before).filter(({ to, text }) => to === owner.email && text.includes(link)).length;
      };
      const ask = () => owner.ok('POST /v1/account/verification');
      const strangerAsks = async (times: number): Promise<void> => {
        for (let i = 0; i < times; i++)
          expect(await world.phone().call(route, { body: { email: owner.email } })).toMatchObject({ status: 200 });
        // the letters are counted behind the answer, and the clock must not move before that
        await world.settled();
      };
      // without a link that works, an account ends after two weeks
      for (let day = 0; day < 14; day++) {
        const asMuchAsPossible = async () => {
          await strangerAsks(4);
          world.clock.advance(HOUR);
          await strangerAsks(4);
        };
        expect(await lettersWith('/link/', asMuchAsPossible)).toBe(4);
        expect(await lettersWith('/link/verify#', ask)).toBe(1);
        world.clock.advance(23 * HOUR);
      }
      // each day begins with its first letter: the stranger can put seven into one day of the owner, and never the eighth
      await ask();
      world.clock.advance(HOUR);
      await strangerAsks(1);
      world.clock.advance(23 * HOUR);
      const twoDaysInOne = async () => {
        await strangerAsks(3);
        world.clock.advance(HOUR);
        await strangerAsks(4);
      };
      expect(await lettersWith('/link/', twoDaysInOne)).toBe(7);
      expect(await lettersWith('/link/verify#', ask)).toBe(1);
      await owner.ok('POST /v1/auth/verify-email', { body: { token: world.token('verify', owner.email) } });
    },
  );

  it('with a link to leave are sent four times an hour and eight a day, whether an address is known or not', async () => {
    const owner = await world.parent();
    await owner.ok('POST /v1/auth/verify-email', { body: { token: await firstLink(owner) } });
    const before = world.mails.length;
    /** Somebody asks for the address of the owner, and for one that nobody has. */
    const both = async (answer: object): Promise<void> => {
      for (const email of [owner.email, 'nobody.at.all@example.com'])
        expect(await world.phone().call('POST /v1/auth/leave-link', { body: { email } })).toMatchObject(answer);
    };
    const [fine, tooOften] = [
      { status: 200, body: { ok: true } },
      { status: 429, error: 'slowDown' },
    ];
    for (let hour = 0; hour < 2; hour++) {
      for (let i = 0; i < 4; i++) await both(fine);
      await both(tooOften);
      world.clock.advance(3_600_000);
    }
    await both(tooOften);
    world.clock.advance(22 * 3_600_000);
    await both(fine);
    await world.settled();
    expect(world.mails.slice(before).map((mail) => mail.to)).toEqual(Array(9).fill(owner.email));
  });

  it.each(['POST /v1/auth/leave-link', 'POST /v1/auth/forgot'] as const)(
    'to one address after the other are not sent for somebody who goes through a list: %s',
    async (route) => {
      const network = route.endsWith('forgot') ? '192.0.2.1' : '192.0.3.1';
      const ask = (i: number) => from(network).call(route, { body: { email: `address.${i}@example.com` } });
      for (let i = 0; i < 20; i++) expect(await ask(i)).toMatchObject({ status: 200 });
      expect(await ask(20)).toMatchObject({ status: 429, error: 'slowDown' });
      expect(await world.phone().call(route, { body: { email: 'address.20@example.com' } })).toMatchObject({
        status: 200,
      });
    },
  );

  it('with a link to leave are left out when an address that nobody has confirmed has had enough for today', async () => {
    const owner = await world.parent();
    await world.settled();
    const before = world.mails.length;
    const body = { email: owner.email };
    for (let i = 0; i < 4; i++) {
      await owner.ok('POST /v1/account/verification');
      expect(await world.phone().call('POST /v1/auth/forgot', { body })).toMatchObject({ status: 200 });
    }
    // nobody hears why there is no letter
    expect(await world.phone().call('POST /v1/auth/leave-link', { body })).toMatchObject({ status: 200 });
    await world.settled();
    expect(world.mails).toHaveLength(before + 8);
    world.clock.advance(24 * 3_600_000);
    expect(await world.phone().call('POST /v1/auth/leave-link', { body })).toMatchObject({ status: 200 });
    await world.settled();
    expect(world.mails).toHaveLength(before + 9);
  });

  it('to a new address are sent four times an hour and eight times a day, because it may be a stranger’s', async () => {
    const parent = await world.parent();
    await world.settled();
    const before = world.mails.length;
    const ask = () => parent.call('POST /v1/account/verification');
    for (let hour = 0; hour < 2; hour++) {
      for (let i = 0; i < 4; i++) expect(await ask()).toMatchObject({ status: 200 });
      expect(await ask()).toMatchObject({ status: 429, error: 'slowDown' });
      world.clock.advance(3_600_000);
    }
    expect(await ask()).toMatchObject({ status: 429, error: 'slowDown' });
    await world.settled();
    expect(world.mails).toHaveLength(before + 8);
    world.clock.advance(22 * 3_600_000);
    expect(await ask()).toMatchObject({ status: 200 });
  });

  it('about a deletion are sent four times an hour, however often somebody changes their mind', async () => {
    const parent = await world.parent();
    await world.settled();
    const before = world.mails.length;
    const ask = () => parent.call('DELETE /v1/account', { body: { password: parent.password } });
    for (let i = 0; i < 4; i++) {
      expect(await ask()).toMatchObject({ status: 200 });
      await parent.ok('POST /v1/account/keep');
    }
    expect(await ask()).toMatchObject({ status: 429, error: 'slowDown' });
    await world.settled();
    expect(world.mails).toHaveLength(before + 4);
    world.clock.advance(3_600_000);
    expect(await ask()).toMatchObject({ status: 200 });
  });
});

describe('work', () => {
  it('becomes harder for a network that asks for many challenges', async () => {
    const ask = async () => {
      const phone = from('198.51.100.1');
      return (await phone.ok('POST /v1/device/challenge', { body: { deviceId: phone.deviceId } })).difficulty;
    };
    const first = await ask();
    for (let i = 0; i < 40; i++) await ask();
    expect(await ask()).toBe(first + 2);
  });
});

describe('requests', () => {
  it('of one phone are slowed down', async () => {
    const parent = await world.parent();
    let answer = await parent.call('GET /v1/sessions');
    for (let i = 0; i < 260 && answer.status === 200; i++) answer = await parent.call('GET /v1/sessions');
    expect(answer).toMatchObject({ status: 429, error: 'slowDown' });
    expect(answer.body).toMatchObject({ retryAfter: expect.any(Number) });
    // nobody else notices
    expect((await (await world.parent()).call('GET /v1/sessions')).status).toBe(200);
  });
});
