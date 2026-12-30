/** Phones with an open line, like apps/mobile/src/services/realtime/client.ts, and families in front of a Cheer-Off. */
import { createHmac, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import type { ClientMessage, MatchAction, ServerMessage } from '@game/core';
import { autoAction, canonicalRequest } from '@game/core';
import type { FastifyInstance } from 'fastify';
import { expect } from 'vitest';
import { WebSocket } from 'ws';
import type { Services } from '../../src/services/index.ts';
import { LINE_PATH, Lines } from '../../src/services/lines.ts';
import { hand, noticesOf } from '../friends/support.ts';
import type { Phone } from '../support/phone.ts';
import type { World, WorldOptions } from '../support/world.ts';
import { startWorld } from '../support/world.ts';

export const SECOND = 1_000;
export const MINUTE = 60 * SECOND;
export const STAGE = 'ch-04';

type Kind = ServerMessage['t'];
type Of<K extends Kind> = Extract<ServerMessage, { t: K }>;
type Auth = Extract<ClientMessage, { t: 'auth' }>;

/** Real people wait for each other. Whoever waits this long in a test waits in vain. */
const PATIENCE_MS = 5_000;

/** Lines need a real port: `inject` cannot open them. */
export async function listen(app: FastifyInstance): Promise<string> {
  await app.listen({ port: 0, host: '127.0.0.1' });
  return `ws://127.0.0.1:${(app.server.address() as AddressInfo).port}${LINE_PATH}`;
}

export interface LineWorld extends World {
  url: string;
}
export async function startLineWorld(options?: WorldOptions): Promise<LineWorld> {
  const world = await startWorld(options);
  // the timer of the server would look at the clock in the middle of a test, on a slow machine even several times
  world.services.lines.tick = () => {};
  return Object.assign(world, { url: await listen(world.app) });
}

/** The first message of a phone. */
export function auth(phone: Phone, change: { timestamp?: number; nonce?: string; secret?: string } = {}): Auth {
  const { token, secret } = phone.session!;
  const timestamp = String(change.timestamp ?? phone.now());
  const nonce = change.nonce ?? randomBytes(16).toString('hex');
  const request = canonicalRequest('GET', LINE_PATH, timestamp, nonce, '');
  const signature = createHmac('sha256', change.secret ?? secret)
    .update(request)
    .digest('base64url');
  return { t: 'auth', token, timestamp, nonce, signature };
}

export class Talk {
  /** Everything that this phone has heard, oldest first. */
  readonly heard: ServerMessage[] = [];
  /** How the line ended. null: it is open. */
  code: number | null = null;
  readonly socket: WebSocket;
  private read = 0;
  private wake = new Set<() => void>();

  constructor(url: string, origin?: string) {
    this.socket = new WebSocket(url, origin ? { origin } : {});
    this.socket.on('message', (data) => {
      this.heard.push(JSON.parse(String(data)) as ServerMessage);
      this.somethingHappened();
    });
    this.socket.on('close', (code) => {
      this.code = code;
      this.somethingHappened();
    });
    this.socket.on('error', () => {});
  }

  private somethingHappened(): void {
    for (const wake of this.wake) wake();
  }

  private async until<T>(what: string, look: () => T | null | undefined): Promise<T> {
    const deadline = Date.now() + PATIENCE_MS;
    for (;;) {
      const found = look();
      if (found !== null && found !== undefined) return found;
      if (Date.now() > deadline)
        throw new Error(
          `Waited in vain for ${what}. Heard: ${this.heard.map((m) => JSON.stringify(m).slice(0, 120)).join('\n')}`,
        );
      await new Promise<void>((resolve) => {
        const done = (): void => {
          this.wake.delete(done);
          clearTimeout(timer);
          resolve();
        };
        const timer = setTimeout(done, 100);
        this.wake.add(done);
      });
    }
  }

  async opened(): Promise<this> {
    if (this.socket.readyState !== WebSocket.OPEN) await once(this.socket, 'open');
    return this;
  }

  say(message: ClientMessage): void {
    this.raw(JSON.stringify(message));
  }
  raw(text: string | Buffer): void {
    this.socket.send(text);
  }

  /** The next message of this kind after everything that was waited for before. */
  next<K extends Kind>(kind: K, fits: (message: Of<K>) => boolean = () => true): Promise<Of<K>> {
    return this.until(`"${kind}"`, () => {
      for (let i = this.read; i < this.heard.length; i++) {
        const message = this.heard[i]!;
        if (message.t !== kind || !fits(message as Of<K>)) continue;
        this.read = i + 1;
        return message as Of<K>;
      }
      return null;
    });
  }

  /** The code of the next error. */
  async no(): Promise<string> {
    return (await this.next('error')).code;
  }

  end(): Promise<number> {
    return this.until('the end of the line', () => this.code);
  }

  /** What was heard since here. */
  mark(): () => ServerMessage[] {
    const from = this.heard.length;
    return () => this.heard.slice(from);
  }

  /** Comes back when everything that was said before is answered. */
  async answered(world: World): Promise<void> {
    for (let i = 0; i < 2; i++) {
      this.say({ t: 'ping' });
      await this.next('pong');
      await world.settled();
    }
    this.say({ t: 'ping' });
    await this.next('pong');
  }

  async hangUp(): Promise<void> {
    this.socket.terminate();
    await this.end();
  }
}

/** A phone that has signed in and heard where it sits. */
export async function call(world: LineWorld, phone: Phone, url = world.url): Promise<Talk> {
  const talk = await new Talk(url).opened();
  talk.say(auth(phone));
  await talk.next('ready');
  return talk;
}

/** Another phone on which the same grown-up logs in. */
export async function secondPhone(world: World, { email, password }: Phone): Promise<Phone> {
  const tablet = Object.assign(world.phone(), { email, password });
  const work = await tablet.work();
  tablet.session = await tablet.ok('POST /v1/auth/login', {
    body: { email, password, deviceId: tablet.deviceId, work },
  });
  return tablet;
}

/** Everybody at the table of the first one. */
export async function sitDown(host: Talk, ...others: Talk[]): Promise<string> {
  host.say({ t: 'party.create' });
  const { code } = await host.next('party');
  for (const [i, other] of others.entries()) {
    other.say({ t: 'party.join', code });
    for (const talk of [host, ...others.slice(0, i + 1)]) await talk.next('party', (p) => p.members.length === i + 2);
  }
  return code;
}

/**
 * Nothing from before is on its way any more. News takes another road than the answers and may come later, and then a
 * phone hears in the middle of a test that its family has grown.
 */
export async function quiet(world: World): Promise<void> {
  // what goes on behind an answer has news as well
  await world.settled();
  await noticesOf(world, async () => {});
  // a line deals with it one turn later
  await new Promise((resolve) => setImmediate(resolve));
  await world.settled();
}

/** Waits until the server has noticed that a line is gone. */
export async function gone(world: World, phone: Phone): Promise<void> {
  const deadline = Date.now() + PATIENCE_MS;
  while (world.services.lines.of(phone.id).length) {
    if (Date.now() > deadline) throw new Error('The server still believes in this line');
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

/** The server looks at the clock once. */
export const tick = ({ lines }: Services): void => Lines.prototype.tick.call(lines);

/** The clock moves on, and the server looks at it, second by second. */
export async function pass(world: World, ms: number, step = ms): Promise<void> {
  for (let left = ms; left > 0; left -= step) {
    world.clock.advance(Math.min(step, left));
    tick(world.services);
    await world.settled();
  }
}

/** Every question "may these two families meet?" waits until the test lets it go, in the order in which they come. */
export function holdQuestions(world: World) {
  const { friends } = world.services;
  const real = friends.familiesMayMeet.bind(friends);
  const waiting: Array<() => void> = [];
  let asked = 0;
  friends.familiesMayMeet = async (one, two) => {
    const yes = await real(one, two);
    await new Promise<void>((go) => {
      waiting.push(go);
      asked++;
    });
    return yes;
  };
  return {
    /** Waits until so many questions have been asked in all. */
    asked: (count: number) => expect.poll(() => asked).toBe(count),
    /** Lets the oldest one go, or another one first. */
    answer: (at = 0) => waiting.splice(at, 1)[0]!(),
    end() {
      friends.familiesMayMeet = real;
      for (const go of waiting.splice(0)) go();
    },
  };
}

// ---------------------------------------------------------------- Cheer-Offs

/** Strong friends for this player, and with `open` also a stage where only the Cheer-Off is missing. */
export async function prepare(
  world: World,
  phone: Phone,
  { open = false, friends = 3, level = 10 }: { open?: boolean; friends?: number; level?: number } = {},
): Promise<string[]> {
  const { players, live } = world.services;
  await hand(
    world,
    phone,
    ['plumpo', 'flaplet', 'plumpo'].slice(0, friends).map((speciesId) => ({ type: 'creature', speciesId })),
  );
  return world.db.tx(async (t) => {
    const row = await players.lockOne(t, phone.id);
    for (const c of Object.values(row.state.creatures)) c.level = level;
    if (open) {
      const realm = live.content.realmById.get(row.state.realm)!;
      const progress = row.state.realms[realm.id]!;
      progress.stage = realm.stages.findIndex((s) => s.id === STAGE);
      progress.stages[STAGE] = { goals: [2, 0], bonus: [0, 0], stars: 0, bonusClaimed: false, cleared: false };
    }
    row.changed = true;
    await players.save(t, row);
    return Object.keys(row.state.creatures).slice(0, 3);
  });
}

export const stateOf = async (world: World, phone: Phone) =>
  (await world.services.players.read(world.db, phone.id)).state;

/** The host opens, everybody is ready, and it begins. */
export async function begin(
  host: Talk,
  players: ReadonlyArray<{ talk: Talk; uids: string[] }>,
): Promise<Array<Of<'coop.start'>>> {
  host.say({ t: 'coop.open', stage: STAGE });
  for (const { talk } of players) await talk.next('coop.room');
  for (const { talk, uids } of players) talk.say({ t: 'coop.ready', uids });
  await host.next('coop.room', (room) => room.ready.length === players.length);
  host.say({ t: 'coop.begin' });
  return Promise.all(players.map(({ talk }) => talk.next('coop.start')));
}

/** One move of this lane, like somebody with a little rhythm. */
export async function move(
  talk: Talk,
  start: Of<'coop.start'>,
  lane = start.lane,
  skill = 0.9,
): Promise<Of<'coop.update'> | null> {
  const last = talk.heard.findLast((m) => m.t === 'coop.update' || m.t === 'coop.start') as Of<
    'coop.update' | 'coop.start'
  >;
  const action: MatchAction | null = autoAction(last.match, lane, skill);
  if (!action) return null;
  talk.say({ t: 'coop.act', action });
  return talk.next('coop.update', (u) => u.match.log > last.match.log);
}

/** All lanes take turns until it is over. Says whether it was won. */
export async function playOut(
  players: ReadonlyArray<{ talk: Talk; start: Of<'coop.start'> }>,
  skill = 0.9,
): Promise<boolean> {
  for (let turn = 0; ; turn++) {
    const { talk, start } = players[turn % players.length]!;
    // everybody first hears what the others have done
    const update = await move(talk, start, start.lane, skill);
    if (!update) continue;
    for (const other of players)
      if (other.talk !== talk) await other.talk.next('coop.update', (u) => u.match.log === update.match.log);
    if (update.match.status !== 'running') {
      const ends = await Promise.all(players.map((p) => p.talk.next('coop.end')));
      return ends[0]!.won;
    }
  }
}
