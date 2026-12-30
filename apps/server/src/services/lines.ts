/**
 * All open lines of this process (/v1/ws): who is at the other end, how much they may say, and when a line is over.
 * Knows nothing about tables: what a phone says goes to the `Desk`, see parties.ts.
 *
 * All times are compared with base.clock in tick(), which a timer calls every second, so tests move the clock and call
 * it themselves.
 */
import type { ClientMessage, ServerMessage } from '@game/core';
import type { WebSocket } from 'ws';
import { refuse, toHttpError } from '../http/errors.ts';
import type { Limiter } from '../http/limits.ts';
import type { KnownWord } from '../http/privacy.ts';
import type { Background } from '../lib/background.ts';
import type { Base } from './base.ts';
import { Line } from './line.ts';
import { readMessage } from './line-messages.ts';
import type { Notice, Notices, Topic } from './notices.ts';
import type { Sessions } from './sessions.ts';

/** The phone signs this path like a GET request without a body (apps/mobile/src/services/realtime/client.ts). */
export const LINE_PATH = '/v1/ws';

const LIMITS = {
  /** More is thrown away. A phone that comes back sends up to 20 waiting messages at once. */
  messages: { max: 40, windowS: 10 },
  /** More is no phone of ours. */
  flood: { max: 400, windowS: 10 },
} as const;
const SIGN_IN_MS = 10_000;
/** A phone pings every 25 seconds. */
const SILENCE_MS = 75_000;
/**
 * A line that no table needs begins anew after this time. After the front door has changed servers for a moment, a
 * family would otherwise stay split between two processes and never find the same table.
 */
const IDLE_MS = 10 * 60_000;
/** What concerns everybody goes out over this time, or all phones would ask in the same second. */
const SPREAD_MS = 30_000;
/**
 * When a process starts anew, all its phones are here within two seconds, and "something may have changed" costs two requests of each. In the
 * rehearsal with 2,000 phones some of them waited twelve seconds (infra/README.md, "More players"). So the word goes to so many a second.
 */
const WELCOMES = { perS: 40, waitFromMs: 1_000 };
/** All lines of a process that has started anew are equally old. They begin anew one after the other as well: so many with each tick(). */
const IDLE_AT_ONCE = 20;
const COUNT_EVERY_MS = 5 * 60_000;

export type Spoken = Exclude<ClientMessage, { t: 'auth' | 'ping' }>;

/** Whoever answers what the phones say. */
export interface Desk {
  /** Somebody has signed in: say where they sit. */
  opened(line: Line): Promise<void>;
  /** What it throws goes to the phone as an error; the line stays open. */
  heard(line: Line, message: Spoken): Promise<void>;
  closed(line: Line): void;
  /** Something has changed on the server. Lines of sessions that ended are closed already. */
  noticed(notice: Notice): void;
  /** Notices may have been lost. */
  missed(): void;
  /** Does this player need an open line right now? */
  needs(playerId: string): boolean;
  tick(): void;
  readonly size: number;
}

export interface LineParts {
  base: Base;
  sessions: Sessions;
  notices: Notices;
  limiter: Limiter;
  background: Background;
  isOurWord: KnownWord;
}

export class Lines {
  private readonly p: LineParts;
  private readonly all = new Set<Line>();
  private readonly byPlayer = new Map<string, Set<Line>>();
  private desk: Desk | null = null;
  private closing = false;
  private numbers = 0;
  /** Notices were lost, and nobody has looked yet which sessions are still open. */
  private gap = false;
  private looking = false;
  private countedAt = 0;
  /** The next line after all that were welcomed so far. */
  private welcomeAt = 0;
  private counted = '';

  constructor(parts: LineParts) {
    this.p = parts;
    // a notice may arrive in the middle of the transaction that sent it: answer when that is over
    parts.notices.on((notice) => setImmediate(() => parts.background.run(async () => this.noticed(notice))));
    parts.notices.onGap(() => {
      this.gap = true;
      setImmediate(() => this.lookAfterGap());
    });
  }

  /** Exactly one area answers, because every message has one meaning. */
  answerWith(desk: Desk): void {
    this.desk = desk;
  }

  get size(): number {
    return this.all.size;
  }

  /** The open lines of a player, one for each phone. */
  of(playerId: string): Line[] {
    return [...(this.byPlayer.get(playerId) ?? [])].filter((line) => line.signedIn && line.open);
  }

  // ---------------------------------------------------------------- one line

  accept(socket: WebSocket, network: string): void {
    const line = new Line(socket, { number: ++this.numbers, network, now: this.now });
    if (this.closing) return line.close(1001);
    this.all.add(line);
    socket.on('message', (data, isBinary) => this.hear(line, isBinary ? '' : String(data)));
    // a message that is too long, for example: ws closes the line by itself
    socket.on('error', () => this.end(line, 1008));
    socket.on('close', () => this.forget(line));
  }

  private hear(line: Line, text: string): void {
    if (!line.open) return;
    line.heardAt = this.now;
    const { limiter, background, isOurWord } = this.p;
    let message: ClientMessage | null = null;
    try {
      limiter.take(`line:flood:${line.number}`, LIMITS.flood);
    } catch (error) {
      return this.sayGoodbye(line, error);
    }
    try {
      limiter.take(`line:messages:${line.number}`, LIMITS.messages);
      message = readMessage(text, isOurWord);
    } catch (error) {
      // the first message has to be a good one
      if (!line.who) this.sayGoodbye(line, error);
      else line.send(this.asMessage(error));
      return;
    }
    // at once, also while something else takes long: otherwise the phone believes that the line is dead
    if (message.t === 'ping' && line.signedIn) return line.send({ t: 'pong' });
    const next = message;
    line.turn = line.turn.then(() => this.answer(line, next));
    background.run(() => line.turn);
  }

  private async answer(line: Line, message: ClientMessage): Promise<void> {
    if (!line.open) return;
    try {
      if (!line.signedIn) await this.signIn(line, message);
      else if (message.t === 'auth') throw refuse('invalid', 'Somebody has signed in here already');
      else if (message.t === 'ping') line.send({ t: 'pong' });
      else await this.desk?.heard(line, message);
    } catch (error) {
      if (line.signedIn) line.send(this.asMessage(error));
      else this.sayGoodbye(line, error);
    }
  }

  private async signIn(line: Line, message: ClientMessage): Promise<void> {
    if (message.t !== 'auth') throw refuse('session', 'The first message has to be "auth"');
    const { sessions } = this.p;
    const { t: _, ...signed } = message;
    const { session } = await sessions.authenticate({ method: 'GET', path: LINE_PATH, bodyHash: '', ...signed });
    if (!line.open) return;
    const { id: sessionId, playerId, familyId } = session;
    line.who = { sessionId, playerId, familyId };
    const mine = this.byPlayer.get(playerId) ?? new Set();
    this.byPlayer.set(playerId, mine.add(line));
    // From here on a notice finds this line. The session may have ended a moment ago, when it did not
    const still = await sessions.byToken(message.token);
    if (!still) throw refuse('session');
    if (still.suspended) throw refuse('suspended');
    if (!line.open) return;
    // one line for each session, the newest one, in whatever order they get here
    const twins = [...mine].filter((other) => other !== line && other.who?.sessionId === sessionId);
    if (twins.some((other) => other.signedIn && other.number > line.number)) return this.end(line, 1000);
    line.signedIn = true;
    line.idleSince = this.now;
    for (const old of twins) if (old.number < line.number) this.end(old, 1000);
    line.send({ t: 'ready', playerId });
    await this.desk?.opened(line);
    line.seated = true;
    // something may have come while the line was closed, and nobody else tells
    this.welcome(line);
    this.sendLater(line, this.now);
  }

  private welcome(line: Line): void {
    const at = Math.max(this.welcomeAt, this.now);
    this.welcomeAt = at + 1_000 / WELCOMES.perS;
    if (at - this.now < WELCOMES.waitFromMs) line.send({ t: 'notify', topic: 'state' });
    else line.later.set('state', at);
  }

  private asMessage(error: unknown): ServerMessage {
    const known = toHttpError(error);
    if (!known) this.p.base.log.error({ err: error }, 'a message on an open line failed');
    const { code, message } = known ?? refuse('internal');
    return { t: 'error', code, message };
  }

  private sayGoodbye(line: Line, error: unknown): void {
    line.send(this.asMessage(error));
    this.end(line, 1008);
  }

  private end(line: Line, code: 1000 | 1001 | 1008): void {
    line.close(code);
    this.forget(line);
  }

  private forget(line: Line): void {
    if (!this.all.delete(line)) return;
    if (!line.who) return;
    const mine = this.byPlayer.get(line.who.playerId);
    mine?.delete(line);
    if (!mine?.size) this.byPlayer.delete(line.who.playerId);
    if (line.signedIn) this.desk?.closed(line);
  }

  // ---------------------------------------------------------------- time

  tick(): void {
    const { now } = this;
    let rested = 0;
    for (const line of [...this.all]) {
      // somebody who hangs up here may take others along
      if (!this.all.has(line)) continue;
      if (now - line.heardAt > SILENCE_MS || !line.open) {
        line.cut();
        this.forget(line);
      } else if (!line.signedIn) {
        if (now - line.openedAt >= SIGN_IN_MS) this.sayGoodbye(line, refuse('session'));
      } else {
        if (line.seated) this.sendLater(line, now);
        if (this.desk?.needs(line.who!.playerId)) line.idleSince = now;
        else if (now - line.idleSince >= IDLE_MS && rested++ < IDLE_AT_ONCE) this.end(line, 1001);
      }
    }
    if (this.gap) this.lookAfterGap();
    this.desk?.tick();
    this.count(now);
  }

  private sendLater(line: Line, now: number): void {
    for (const [topic, at] of line.later) {
      if (at > now) continue;
      line.later.delete(topic);
      line.send({ t: 'notify', topic });
    }
  }

  /** The only thing about lines and tables that is ever written down. */
  private count(now: number): void {
    if (now - this.countedAt < COUNT_EVERY_MS) return;
    this.countedAt = now;
    const numbers = { lines: this.all.size, tables: this.desk?.size ?? 0 };
    if (this.counted === JSON.stringify(numbers)) return;
    this.counted = JSON.stringify(numbers);
    this.p.base.log.info(numbers, 'open lines');
  }

  private get now(): number {
    return this.p.base.clock.now();
  }

  // ---------------------------------------------------------------- news

  private noticed(notice: Notice): void {
    if ('ended' in notice) {
      const { session, player, family } = notice.ended;
      for (const line of [...this.all]) {
        const { who } = line;
        if (who && (who.sessionId === session || who.playerId === player || who.familyId === family))
          this.sayGoodbye(line, refuse('session'));
      }
    } else if (notice.players) {
      for (const id of notice.players) for (const line of this.of(id)) this.tell(line, notice.topic);
    } else if (notice.family) {
      for (const line of this.signedIn()) if (line.who!.familyId === notice.family) this.tell(line, notice.topic);
    } else this.tellEverybody(notice.topic);
    this.desk?.noticed(notice);
  }

  private tell(line: Line, topic: Topic): void {
    if (line.seated) line.send({ t: 'notify', topic });
    else line.later.set(topic, this.now);
  }

  private tellEverybody(topic: Topic): void {
    for (const line of this.signedIn()) {
      const at = this.now + Math.random() * SPREAD_MS;
      line.later.set(topic, Math.min(at, line.later.get(topic) ?? at));
    }
  }

  private signedIn(): Line[] {
    return [...this.all].filter((line) => line.signedIn);
  }

  /** Somebody may have logged out, or been paused, while this process heard nothing. */
  private lookAfterGap(): void {
    if (!this.gap || this.looking || this.closing) return;
    this.gap = false;
    this.looking = true;
    this.p.background.run(async () => {
      try {
        const before = this.signedIn();
        const open = await this.p.base.db.query<{ id: string }>(
          `SELECT s.id FROM sessions s JOIN players p ON p.id = s.player_id
           WHERE s.id = ANY($1::UUID[]) AND s.expires_at > $2 AND NOT p.suspended`,
          [before.map((line) => line.who!.sessionId), this.now],
        );
        const still = new Set(open.map((s) => s.id));
        for (const line of before) if (!still.has(line.who!.sessionId)) this.sayGoodbye(line, refuse('session'));
        this.tellEverybody('state');
        this.desk?.missed();
      } catch (error) {
        // the database is still away: the next tick asks again
        this.gap = true;
        throw error;
      } finally {
        this.looking = false;
      }
    });
  }

  /** The process stops. The phones come back to another one within two seconds. */
  close(): void {
    this.closing = true;
    for (const line of [...this.all]) this.end(line, 1001);
  }
}
