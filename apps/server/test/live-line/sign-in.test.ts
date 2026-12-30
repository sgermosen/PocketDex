/** Who gets an open line, what may be said on it, and when it is over. */
import type { ClientMessage } from '@game/core';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { LineWorld } from './support.ts';
import { auth, call, gone, MINUTE, pass, SECOND, startLineWorld, Talk } from './support.ts';

let world: LineWorld;
beforeAll(async () => {
  world = await startLineWorld();
});
afterAll(() => world?.close());

/** Says this as the first message and tells how the server says no. */
async function refused(message: ClientMessage | string): Promise<{ no: string; code: number }> {
  const talk = await new Talk(world.url).opened();
  talk.raw(typeof message === 'string' ? message : JSON.stringify(message));
  return { no: await talk.no(), code: await talk.end() };
}

describe('signing in', () => {
  it('says ready, then where somebody sits, then that something may have changed', async () => {
    const phone = await world.parent();
    const talk = await call(world, phone);
    await talk.next('notify');
    expect(talk.heard).toEqual([
      { t: 'ready', playerId: phone.id },
      { t: 'party.closed' },
      { t: 'notify', topic: 'state' },
    ]);
    talk.say({ t: 'ping' });
    await talk.next('pong');
    await talk.hangUp();
  });

  it('refuses a wrong signature, an old time and a nonce that was used before', async () => {
    const phone = await world.parent();
    expect(await refused(auth(phone, { secret: 'somebody else' }))).toEqual({ no: 'signature', code: 1008 });
    expect(await refused(auth(phone, { timestamp: phone.now() - 10 * MINUTE }))).toEqual({ no: 'clock', code: 1008 });
    const good = auth(phone);
    const talk = await new Talk(world.url).opened();
    talk.say(good);
    await talk.next('ready');
    expect(await refused(good)).toEqual({ no: 'replay', code: 1008 });
    expect(await refused({ ...auth(phone), token: 'x'.repeat(43) })).toEqual({ no: 'session', code: 1008 });
    // the one that is in use has not noticed anything
    talk.say({ t: 'ping' });
    await talk.next('pong');
    await talk.hangUp();
  });

  it('refuses whoever is paused or has logged out', async () => {
    const paused = await world.parent();
    await world.db.query('UPDATE players SET suspended = TRUE WHERE id = $1', [paused.id]);
    expect(await refused(auth(paused))).toEqual({ no: 'suspended', code: 1008 });
    const left = await world.parent();
    await left.ok('POST /v1/auth/logout');
    expect(await refused(auth(left))).toEqual({ no: 'session', code: 1008 });
  });

  it('notices a logout in the middle of signing in', async () => {
    const phone = await world.parent();
    const { sessions } = world.services;
    const authenticate = sessions.authenticate.bind(sessions);
    sessions.authenticate = async (signed) => {
      const answer = await authenticate(signed);
      // everybody has heard about it before this line has a name
      await world.db.query('DELETE FROM sessions WHERE id = $1', [answer.session.id]);
      return answer;
    };
    try {
      expect(await refused(auth(phone))).toEqual({ no: 'session', code: 1008 });
    } finally {
      sessions.authenticate = authenticate;
    }
    expect(world.services.lines.of(phone.id)).toEqual([]);
  });

  it('wants to know first who is there', async () => {
    expect(await refused({ t: 'party.create' })).toEqual({ no: 'session', code: 1008 });
    expect(await refused({ t: 'ping' })).toEqual({ no: 'session', code: 1008 });
    expect(await refused('hello')).toEqual({ no: 'invalid', code: 1008 });
    const silent = await new Talk(world.url).opened();
    await pass(world, 9 * SECOND);
    expect(silent.code).toBeNull();
    await pass(world, 1 * SECOND);
    expect(await silent.no()).toBe('session');
    expect(await silent.end()).toBe(1008);
  });

  it('has one line for each session: a new one replaces the old one', async () => {
    const phone = await world.parent();
    const first = await call(world, phone);
    first.say({ t: 'party.create' });
    const { code } = await first.next('party');
    const second = await call(world, phone);
    expect(await first.end()).toBe(1000);
    expect((await second.next('party')).code).toBe(code);
    expect(world.services.lines.of(phone.id)).toHaveLength(1);
    second.say({ t: 'party.leave' });
    await second.next('party.closed');
    await second.hangUp();
  });

  it('keeps the newest of several lines that arrive at the same moment', async () => {
    const phone = await world.parent();
    const talks: Talk[] = [];
    for (let i = 0; i < 6; i++) talks.push(await new Talk(world.url).opened());
    // the last one is the quickest
    for (const talk of [...talks].reverse()) talk.say(auth(phone));
    const newest = talks.pop()!;
    for (const talk of talks) expect(await talk.end()).toBe(1000);
    await newest.answered(world);
    expect(world.services.lines.of(phone.id)).toHaveLength(1);
    await newest.hangUp();
  });

  it('ends a line whose session has ended, and only this one', async () => {
    const parent = await world.parent();
    const kid = await world.kid(parent);
    const [mine, other] = [await call(world, parent), await call(world, kid)];
    await kid.ok('POST /v1/auth/logout');
    expect(await other.no()).toBe('session');
    expect(await other.end()).toBe(1008);
    await mine.answered(world);
    expect(mine.code).toBeNull();
    await mine.hangUp();
  });

  it('is a page that does not exist for everybody else', async () => {
    const page = await world.app.inject({ url: '/v1/ws' });
    expect(page.statusCode).toBe(404);
    const website = new Talk(world.url, 'https://example.org');
    await expect(website.opened()).rejects.toThrow('403');
  });
});

describe('messages', () => {
  it('refuses what it cannot read and stays open', async () => {
    const talk = await call(world, await world.parent());
    const bad = [
      'hello',
      '[]',
      'null',
      '{"t":"party.build"}',
      '{"t":"party.create","extra":1}',
      '{"t":"party.join","code":7}',
      '{"t":"emote","id":"ugly"}',
      '{"t":"coop.act","action":{"lane":0,"do":"shout","timing":1}}',
      '{"t":"coop.act","action":{"lane":9,"do":"cheer","timing":1}}',
      `{"t":"coop.ready","uids":${JSON.stringify(Array.from({ length: 11 }, String))}}`,
      `{"t":"coop.open","stage":"${'x'.repeat(200)}"}`,
      '['.repeat(2_000),
      `${'[1,'.repeat(100)}1${']'.repeat(100)}`,
    ];
    for (const text of bad) {
      talk.raw(text);
      expect([text.slice(0, 40), await talk.no()]).toEqual([text.slice(0, 40), 'invalid']);
    }
    talk.raw(Buffer.from([1, 2, 3]));
    expect(await talk.no()).toBe('invalid');
    talk.say(auth(await world.parent()));
    expect(await talk.no()).toBe('invalid');
    talk.say({ t: 'ping' });
    await talk.next('pong');
    await talk.hangUp();
  });

  it('refuses everything that looks like a place', async () => {
    const talk = await call(world, await world.parent());
    for (const text of ['{"t":"party.create","lat":52.5}', '{"t":"party.join","code":"52.5200, 13.4050"}']) {
      talk.raw(text);
      expect(await talk.no()).toBe('privacy');
    }
    expect(world.services.parties.size).toBe(0);
    await talk.hangUp();
  });

  it('ends a line with a message that is far too long', async () => {
    const phone = await world.parent();
    const talk = await call(world, phone);
    talk.raw(`"${'x'.repeat(5_000)}"`);
    expect(await talk.end()).toBe(1009);
    await gone(world, phone);
  });

  it('says that nothing fits when nobody sits anywhere', async () => {
    const talk = await call(world, await world.parent());
    for (const message of [
      { t: 'emote', id: 'hi' },
      { t: 'coop.open', stage: 'ch-04' },
      { t: 'coop.ready', uids: [] },
      { t: 'coop.begin' },
      { t: 'coop.act', action: { lane: 0, do: 'snack' } },
    ] satisfies ClientMessage[]) {
      talk.say(message);
      expect(await talk.no()).toBe('notReady');
    }
    talk.say({ t: 'party.leave' });
    await talk.next('party.closed', () => true);
    await talk.hangUp();
  });
});

describe('time', () => {
  it('ends a line that is silent for 75 seconds, but not one that pings', async () => {
    const [quiet, loud] = [await world.parent(), await world.parent()];
    const [a, b] = [await call(world, quiet), await call(world, loud)];
    await pass(world, 50 * SECOND);
    b.say({ t: 'ping' });
    await b.next('pong');
    await pass(world, 25 * SECOND);
    expect(a.code).toBeNull();
    await pass(world, SECOND);
    expect(await a.end()).toBe(1006);
    expect(b.code).toBeNull();
    await b.hangUp();
  });

  it('begins a line anew that no table has needed for ten minutes', async () => {
    const [idle, seated] = [await call(world, await world.parent()), await call(world, await world.parent())];
    seated.say({ t: 'party.create' });
    await seated.next('party');
    for (let minute = 1; minute <= 10; minute++) {
      await pass(world, MINUTE);
      for (const talk of [idle, seated]) if (talk.code === null && minute < 10) await talk.answered(world);
    }
    expect(await idle.end()).toBe(1001);
    seated.say({ t: 'party.leave' });
    await seated.next('party.closed');
    // the ten minutes begin when nobody needs it any more
    await pass(world, MINUTE);
    expect(seated.code).toBeNull();
    for (let minute = 2; minute <= 10; minute++) {
      await seated.answered(world);
      await pass(world, MINUTE);
    }
    expect(await seated.end()).toBe(1001);
  });

  it('does not begin all of them anew in the same second, when they are equally old', async () => {
    const talks: Talk[] = [];
    for (let i = 0; i < 25; i++) talks.push(await call(world, await world.parent()));
    for (let minute = 1; minute < 10; minute++) {
      await pass(world, MINUTE);
      for (const talk of talks) await talk.answered(world);
    }
    await pass(world, MINUTE);
    const over = () => talks.filter((talk) => talk.code === 1001).length;
    await expect.poll(over).toBe(20);
    await pass(world, SECOND);
    await expect.poll(over).toBe(25);
  });
});

describe('too much at once', () => {
  it('throws away more than 40 messages in ten seconds and ends a flood', async () => {
    const strict = await startLineWorld({ env: { RATE_LIMIT_SCALE: '1' } });
    try {
      const phone = await strict.parent();
      const talk = await call(strict, phone);
      // the first one was "auth"
      for (let i = 0; i < 45; i++) talk.say({ t: 'ping' });
      expect(await talk.no()).toBe('slowDown');
      strict.clock.advance(10 * SECOND);
      const since = talk.mark();
      talk.say({ t: 'ping' });
      await talk.next('pong', (p) => since().includes(p));
      expect(talk.heard.filter((m) => m.t === 'pong')).toHaveLength(40);
      for (let i = 0; i < 401; i++) talk.say({ t: 'emote', id: 'hi' });
      expect(await talk.end()).toBe(1008);
      await gone(strict, phone);

      // one network opens a line two times a second, not more
      let refusals = 0;
      for (let i = 0; i < 125; i++) {
        const next = new Talk(strict.url);
        await next.opened().then(
          () => next.hangUp(),
          () => refusals++,
        );
      }
      expect(refusals).toBe(6);
    } finally {
      await strict.close();
    }
  });
});
