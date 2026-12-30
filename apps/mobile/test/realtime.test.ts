import { createHmac } from 'node:crypto';
import type { ClientMessage, ServerMessage } from '@game/core';
import { canonicalRequest } from '@game/core';
import { beforeEach, describe, expect, it } from 'vitest';
import type { RealtimeService } from '../src/contracts/services.ts';
import type { Socket } from '../src/services/realtime/client.ts';
import { createRealtime, REALTIME_PATH } from '../src/services/realtime/client.ts';
import { ManualTime } from './support/time.ts';

class PretendSocket implements Socket {
  onopen: (() => void) | null = null;
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onclose: (() => void) | null = null;
  onerror: (() => void) | null = null;
  readonly sent: ClientMessage[] = [];
  closed = false;
  send = (text: string): void => void this.sent.push(JSON.parse(text) as ClientMessage);
  close = (): void => void (this.closed = true);
  hear(message: ServerMessage): void {
    this.onmessage?.({ data: JSON.stringify(message) });
  }
}

describe('the open line', () => {
  let time: ManualTime;
  let sockets: PretendSocket[];
  let session: { token: string; secret: string } | null;
  let line: RealtimeService;
  let heard: ServerMessage[];
  const last = (): PretendSocket => sockets.at(-1)!;
  const ready = { t: 'ready', playerId: 'player-1' } as unknown as ServerMessage;
  const open = (): void => {
    line.connect();
    last().onopen!();
    last().hear(ready);
  };

  beforeEach(() => {
    time = new ManualTime();
    sockets = [];
    heard = [];
    session = { token: 'token', secret: 'secret' };
    line = createRealtime({
      url: 'wss://game.example/v1/ws',
      open(url) {
        expect(url).toBe('wss://game.example/v1/ws');
        sockets.push(new PretendSocket());
        return last();
      },
      session: () => session,
      now: () => time.now,
      random: (bytes) => new Uint8Array(bytes).fill(7),
      timers: time,
    });
    line.listen((message) => heard.push(message));
  });

  it('signs in with the first message, never in the address', () => {
    line.connect();
    expect(line.state()).toBe('connecting');
    last().onopen!();
    const [auth] = last().sent as [Extract<ClientMessage, { t: 'auth' }>];
    expect(auth).toMatchObject({ t: 'auth', token: 'token', timestamp: String(time.now) });
    const text = canonicalRequest('GET', REALTIME_PATH, auth.timestamp, auth.nonce, '');
    expect(auth.signature).toBe(createHmac('sha256', 'secret').update(text).digest('base64url'));
    last().hear(ready);
    expect(line.state()).toBe('open');
  });

  it('keeps messages until the line is open', () => {
    line.connect();
    line.send({ t: 'party.create' });
    last().onopen!();
    expect(last().sent.map((m) => m.t)).toEqual(['auth']);
    last().hear(ready);
    expect(last().sent.map((m) => m.t)).toEqual(['auth', 'party.create']);
  });

  it('keeps nothing that a guest says: it would leave after a later sign-in', () => {
    session = null;
    line.connect();
    line.send({ t: 'party.create' });
    session = { token: 'token', secret: 'secret' };
    open();
    expect(last().sent.map((m) => m.t)).toEqual(['auth']);
    line.send({ t: 'party.create' });
    expect(last().sent.map((m) => m.t)).toEqual(['auth', 'party.create']);
  });

  it('comes back after a tunnel, later and later', async () => {
    open();
    last().onclose!();
    expect(line.state()).toBe('connecting');
    await time.pass(1_500);
    expect(sockets).toHaveLength(2);
    for (let i = 0; i < 6; i++) {
      last().onerror!();
      await time.pass(40_000);
    }
    expect(sockets.length).toBeGreaterThanOrEqual(8);
    const before = sockets.length;
    last().onerror!();
    await time.pass(15_000);
    // half a minute is the longest break
    expect(sockets).toHaveLength(before);
    await time.pass(25_000);
    expect(sockets).toHaveLength(before + 1);
  });

  it('notices a line that is only pretending to be alive', async () => {
    open();
    const dead = last();
    await time.pass(100_000);
    expect(dead.closed).toBe(true);
    expect(sockets.length).toBeGreaterThan(1);
    // what the dead one says does not count any more
    const count = heard.length;
    dead.hear({ t: 'party.closed' } as ServerMessage);
    expect(heard).toHaveLength(count);
  });

  it('stays open as long as the server answers', async () => {
    open();
    for (let i = 0; i < 20; i++) {
      await time.pass(25_000);
      last().hear({ t: 'pong' } as ServerMessage);
    }
    expect(sockets).toHaveLength(1);
    expect(last().sent.filter((m) => m.t === 'ping').length).toBeGreaterThan(15);
    expect(heard.some((m) => m.t === 'pong')).toBe(false);
  });

  it('is quiet without a session and after closing', async () => {
    session = null;
    line.connect();
    expect(sockets).toHaveLength(0);
    session = { token: 'token', secret: 'secret' };
    open();
    line.close();
    expect(last().closed).toBe(true);
    await time.pass(600_000);
    expect(sockets).toHaveLength(1);
    expect(time.waiting).toBe(0);
  });

  it('refuses places here, too', () => {
    open();
    expect(() => line.send({ t: 'emote', id: 'hi', lat: 1 } as never)).toThrow(/never leave the phone/);
  });

  it('survives nonsense', () => {
    open();
    last().onmessage!({ data: 'not json' });
    expect(line.state()).toBe('open');
  });
});
