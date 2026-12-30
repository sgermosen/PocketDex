/** Several processes, a database that was away, a stop in the middle, and what must never be heard by others. */
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it } from 'vitest';
import { WebSocket } from 'ws';
import { buildApp } from '../../src/app.ts';
import { befriend, noticesOf } from '../friends/support.ts';
import type { World } from '../support/world.ts';
import type { LineWorld } from './support.ts';
import {
  auth,
  begin,
  call,
  listen,
  MINUTE,
  pass,
  playOut,
  prepare,
  SECOND,
  sitDown,
  startLineWorld,
  stateOf,
  Talk,
} from './support.ts';

let world: LineWorld;
afterEach(() => world?.close());

/** A second process on the same database. */
async function another(of: World): Promise<{ app: FastifyInstance; url: string }> {
  const app = await buildApp(of.config, {
    db: of.db,
    clock: of.clock,
    adapters: { integrity: {}, stores: [], atlas: {}, mailer: {} } as never,
    logStream: { write: () => {} },
  });
  return { app, url: await listen(app) };
}

describe('two processes', () => {
  it('tell the phones of each other', async () => {
    world = await startLineWorld();
    const other = await another(world);
    try {
      const [a, b] = [await world.parent(), await world.parent()];
      await befriend(world, a, b);
      const kid = await world.kid(b);
      const [talk, sibling] = [await call(world, b, other.url), await call(world, kid, other.url)];
      await a.ok('POST /v1/gifts', { body: { to: b.id, emote: 'heart' } });
      await talk.next('notify', (n) => n.topic === 'gift');
      await b.ok('PATCH /v1/family', { body: { name: 'The Otters' } });
      for (const phone of [talk, sibling]) await phone.next('notify', (n) => n.topic === 'family');
      expect(sibling.heard.filter((m) => m.t === 'notify' && m.topic === 'gift')).toEqual([]);
      // a logout here ends the line there
      await b.ok('POST /v1/auth/logout');
      expect(await talk.no()).toBe('session');
      expect(await talk.end()).toBe(1008);
      await sibling.hangUp();
    } finally {
      await other.app.close();
    }
  });
});

describe('a stop in the middle', () => {
  it('forgets the table, but never a Cheer-Off that has just been won', async () => {
    world = await startLineWorld();
    const other = await another(world);
    const parent = await world.parent();
    const kid = await world.kid(parent);
    const uids = [await prepare(world, parent, { open: true }), await prepare(world, kid)];
    const talks = [await call(world, parent, other.url), await call(world, kid, other.url)] as [Talk, Talk];
    await sitDown(...talks);
    const players = talks.map((talk, i) => ({ talk, uids: uids[i]! }));
    const starts = await begin(talks[0], players);
    // the database is slow, and the process has to stop right after the last hug
    const { players: book } = other.app.services;
    const save = book.save.bind(book);
    book.save = async (...args) => {
      await new Promise((resolve) => setTimeout(resolve, 200));
      return save(...args);
    };
    const before = (await stateOf(world, kid)).stats.together;
    expect(await playOut(talks.map((talk, i) => ({ talk, start: starts[i]! })))).toBe(true);
    await other.app.close();
    for (const talk of talks) expect(await talk.end()).toBe(1001);
    for (const phone of [parent, kid]) expect((await stateOf(world, phone)).stats.together).toBe(before + 1);
    // the next process knows nothing about the table, and says so
    const back = await call(world, kid);
    await back.next('party.closed');
    await back.hangUp();
  });
});

describe('news for everybody', () => {
  it('reaches the phones spread over half a minute', async () => {
    world = await startLineWorld();
    const parent = await world.parent();
    const talks = [await call(world, parent)];
    for (let i = 0; i < 5; i++) talks.push(await call(world, await world.kid(parent)));
    for (const talk of talks) await talk.next('notify');
    // it has arrived when this comes back, and still nobody has been told
    await noticesOf(world, () => world.services.notices.send(world.db, { topic: 'live' }));
    const told = () => talks.filter((t) => t.heard.some((m) => m.t === 'notify' && m.topic === 'live')).length;
    await expect.poll(() => world.services.lines.size).toBe(6);
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(told()).toBe(0);
    await pass(world, 30 * SECOND);
    for (const talk of talks) await talk.next('notify', (n) => n.topic === 'live');
    await Promise.all(talks.map((t) => t.hangUp()));
  });
});

describe('a process that has just started', () => {
  it('lets the phones ask one after the other what has happened, when all of them come at once', async () => {
    world = await startLineWorld();
    const phone = await world.parent();
    // for the server it is always the same moment, because its clock stands still
    for (let i = 0; i < 100; i++) await (await call(world, phone)).next('notify');
    const late = await call(world, phone);
    await late.next('party.closed');
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(late.heard.map((m) => m.t)).toEqual(['ready', 'party.closed']);
    await pass(world, SECOND);
    await late.next('notify', (n) => n.topic === 'state');
    await late.hangUp();
    // and whoever comes in a quiet moment hears it at once
    await pass(world, 10 * SECOND);
    const next = await call(world, phone);
    await next.next('notify');
    await next.hangUp();
  });
});

describe('the clock', () => {
  it('is looked at by the server itself, about once a second', async () => {
    world = await startLineWorld();
    const other = await another(world);
    const talk = await call(world, await world.parent(), other.url);
    world.clock.advance(76 * SECOND);
    expect(await talk.end()).toBe(1006);
    await other.app.close();
  });
});

describe('after a gap', () => {
  it('looks once who is still welcome', async () => {
    world = await startLineWorld();
    // this process hears nothing while the connection is down
    const lost: Array<() => void> = [];
    const other = await buildApp(world.config, {
      db: {
        ...world.db,
        listen: async (_channel, _onMessage, onResume = () => {}) => {
          lost.push(onResume);
          return async () => {};
        },
      },
      clock: world.clock,
      adapters: { integrity: {}, stores: [], atlas: {}, mailer: {} } as never,
      logStream: { write: () => {} },
    });
    const url = await listen(other);
    try {
      const [a, b] = [await world.parent(), await world.parent()];
      const [gone, paused] = [await world.kid(a), await world.kid(a)];
      await befriend(world, a, b);
      const talks = [await call(world, a, url), await call(world, b, url)];
      const [ta, tb] = talks as [Talk, Talk];
      const [tg, tp] = [await call(world, gone, url), await call(world, paused, url)];
      await sitDown(ta, tb);
      await gone.ok('POST /v1/auth/logout');
      await world.db.query('UPDATE players SET suspended = TRUE WHERE id = $1', [paused.id]);
      await a.ok('DELETE /v1/friends/:id', { params: { id: b.id } });
      await ta.answered({ ...world, settled: () => other.services.background.idle() });
      for (const talk of [ta, tb, tg, tp]) expect(talk.code).toBeNull();

      // the first look finds no database: the next tick asks again
      const { base } = other.services;
      const query = base.db.query;
      let asked = 0;
      base.db.query = async () => {
        asked++;
        throw new Error('still away');
      };
      for (const resume of lost) resume();
      // the live configuration asks as well, and the timer of the server may ask once more
      await expect.poll(() => asked).toBeGreaterThanOrEqual(2);
      await other.services.background.idle();
      base.db.query = query;
      other.services.lines.tick();
      for (const talk of [tg, tp]) {
        expect(await talk.no()).toBe('session');
        expect(await talk.end()).toBe(1008);
      }
      // the friendship has ended in silence
      await tb.next('party.closed');
      const since = ta.mark();
      world.clock.advance(30 * SECOND);
      other.services.lines.tick();
      await ta.next('notify', (n) => since().includes(n) && n.topic === 'state');
    } finally {
      await other.close();
    }
  });
});

describe('a stop', () => {
  it('sends everybody away and does not wait for a phone that never answers', async () => {
    world = await startLineWorld();
    const [good, silent, halfway] = [await call(world, await world.parent()), new Talk(world.url), new Talk(world.url)];
    await silent.opened();
    await halfway.opened();
    const phone = await world.parent();
    silent.say(auth(phone));
    await silent.next('ready');
    // like a phone in a tunnel: the network is there, nobody reads
    (silent.socket as unknown as { _socket: { pause(): void } })._socket.pause();
    const before = Date.now();
    await world.app.close();
    expect(Date.now() - before).toBeLessThan(5_000);
    expect(await good.end()).toBe(1001);
    silent.socket.terminate();
    const late = new WebSocket(world.url);
    await expect(new Promise((_, reject) => late.once('error', reject))).rejects.toThrow();
  });
});

describe('names', () => {
  it('that somebody has made up are never heard by the other family, and the log knows nothing', async () => {
    world = await startLineWorld();
    const [a, b] = [await world.parent(), await world.parent()];
    await befriend(world, a, b);
    await a.ok('PATCH /v1/family', { body: { name: 'Quagga456' } });
    const uids = [await prepare(world, a, { open: true }), await prepare(world, b)];
    const { results } = await a.play({ type: 'creature.rename', uid: uids[0]![0]!, nickname: 'Zebra' });
    expect(results.every((r) => r.ok)).toBe(true);
    await world.db.query(
      "UPDATE players SET state = jsonb_set(state, ARRAY['creatures', $2, 'nickname'], '\"Zebra123\"') WHERE id = $1",
      [a.id, uids[0]![0]],
    );
    const [ta, tb] = [await call(world, a), await call(world, b)];
    const code = await sitDown(ta, tb);
    const players = [
      { talk: ta, uids: uids[0]! },
      { talk: tb, uids: uids[1]! },
    ];
    const starts = await begin(ta, players);
    ta.say({ t: 'emote', id: 'hug' });
    await tb.next('emote');
    expect(await playOut(players.map((p, i) => ({ talk: p.talk, start: starts[i]! })))).toBe(true);
    await tb.next('notify', (n) => n.topic === 'state');
    for (const talk of [ta, tb]) expect(JSON.stringify(talk.heard)).not.toMatch(/Zebra|Quagga/);

    await pass(world, 6 * MINUTE, MINUTE);
    await Promise.all([ta.hangUp(), tb.hangUp()]);
    const log = world.log.join('\n');
    expect(log).toContain('"msg":"open lines"');
    for (const word of ['Zebra', 'Quagga', code, a.id, b.id, a.session!.token, 'Sunny Otter', 'plumpo'])
      expect([word, log.includes(word)]).toEqual([word, false]);
    expect(world.log.filter((line) => line.includes('/v1/ws')).map((line) => JSON.parse(line))).toEqual([]);
  });
});
