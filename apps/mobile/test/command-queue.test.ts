import { content } from '@game/content';
import type { Command, PlayerState, QueuedCommand } from '@game/core';
import { execute, MINUTE, newPlayer } from '@game/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { CommandQueue, joined } from '../src/state/game/queue.ts';
import { samePlayer } from '../src/state/game/same.ts';
import { WEDNESDAY } from './support/time.ts';

const walk = (meters: number, change: Partial<Extract<Command, { type: 'walk' }>> = {}): Command => ({
  type: 'walk',
  meters,
  ms: meters * 800,
  mode: 'steps',
  ring: 0,
  ...change,
});

/** A phone without network: runs commands and collects them. */
class Phone {
  now = WEDNESDAY;
  state: PlayerState = newPlayer(content, { id: 'player-1', now: WEDNESDAY });
  queue = new CommandQueue();
  /** Every single command, as it happened. */
  readonly all: QueuedCommand[] = [];

  constructor() {
    this.run({ type: 'tick', activeMs: 0 });
    this.run({ type: 'outing.start', together: true });
  }
  run(cmd: Command, afterMs = 5_000): boolean {
    this.now += afterMs;
    const result = execute(this.state, cmd, { now: this.now, tz: 0, content });
    if (!result.ok) return false;
    const entry = { id: `command-${this.all.length}`, at: this.now, tz: 0, cmd };
    this.all.push(entry);
    this.state = this.queue.add(entry, this.state, result.state, content);
    return true;
  }
  /** What a server makes of the queue. */
  replayed(commands = this.queue.plain()): PlayerState {
    let state = newPlayer(content, { id: 'player-1', now: WEDNESDAY });
    for (const { cmd, at, tz } of commands) {
      const result = execute(state, cmd, { now: at, tz, content });
      if (result.ok) state = result.state;
    }
    return state;
  }
}

describe('joining neighbouring commands', () => {
  it('adds up metres and time of walks in the same ring', () => {
    expect(joined(walk(6.1), walk(5.2))).toEqual({
      type: 'walk',
      meters: 11.3,
      ms: 6.1 * 800 + 5.2 * 800,
      mode: 'steps',
      ring: 0,
    });
  });
  it('keeps walks apart that count differently', () => {
    expect(joined(walk(5), walk(5, { ring: 1 }))).toBeNull();
    expect(joined(walk(5), walk(5, { mode: 'gps' }))).toBeNull();
    expect(joined(walk(5, { ms: 9 * MINUTE }), walk(5, { ms: 2 * MINUTE }))).toBeNull();
    expect(joined(walk(5), { type: 'outing.end' })).toBeNull();
  });
  it('adds up ticks as long as no time is lost', () => {
    expect(joined({ type: 'tick', activeMs: 30_000 }, { type: 'tick', activeMs: 30_000 })).toEqual({
      type: 'tick',
      activeMs: 60_000,
    });
    expect(joined({ type: 'tick', activeMs: 100_000 }, { type: 'tick', activeMs: 30_000 })).toBeNull();
  });
});

describe('the queue', () => {
  let phone: Phone;
  beforeEach(() => {
    phone = new Phone();
  });

  it('makes a long walk short without changing the result', () => {
    for (let i = 0; i < 400; i++) phone.run(walk(6.3));
    expect(phone.all.length).toBe(402);
    // what remains apart: every creature and every well that has appeared carries its own time
    expect(phone.queue.length).toBeLessThan(40);
    // the server calculates exactly what the phone shows
    expect(samePlayer(phone.replayed(), phone.state)).toBe(true);
    expect(phone.replayed().rng).toBe(phone.state.rng);
    // and nobody has lost anything by joining
    const apart = phone.replayed(phone.all);
    expect(phone.state.stats.meters).toBeCloseTo(400 * 6.3, 3);
    expect(samePlayer({ ...apart, light: phone.state.light }, phone.state)).toBe(true);
    expect(apart.light.current).toBe(phone.state.light.current);
  });

  it('keeps the order of everything else', () => {
    phone.run(walk(10));
    phone.run({ type: 'flag', key: 'onboarded', value: 1 });
    phone.run(walk(10));
    phone.run(walk(10));
    phone.run({ type: 'outing.end' });
    expect(phone.queue.plain().map((c) => c.cmd.type)).toEqual([
      'tick',
      'outing.start',
      'walk',
      'flag',
      'walk',
      'outing.end',
    ]);
  });

  it('never touches a command that was already sent', () => {
    phone.run(walk(10));
    const sent = phone.queue.take(500);
    phone.run(walk(10));
    const all = phone.queue.plain();
    expect(all.length).toBe(sent.length + 1);
    expect(all.slice(0, sent.length)).toEqual(sent);
  });

  it('starts again after a new start of the app', () => {
    phone.run(walk(10));
    phone.queue = new CommandQueue(JSON.parse(JSON.stringify(phone.queue.plain())) as QueuedCommand[]);
    phone.run(walk(10));
    phone.run(walk(10));
    expect(phone.queue.plain().map((c) => c.cmd.type)).toEqual(['tick', 'outing.start', 'walk', 'walk']);
    expect(samePlayer(phone.replayed(), phone.state)).toBe(true);
  });

  it('runs what is waiting on top of another state and forgets what is impossible there', () => {
    phone.queue.settle(phone.queue.plain().map((c) => c.id));
    phone.run(walk(200));
    phone.run({ type: 'outing.end' });
    phone.run({ type: 'flag', key: 'onboarded', value: 1 });
    // on the server the outing has already ended on another phone
    let server = newPlayer(content, { id: 'player-1', now: WEDNESDAY });
    server = { ...server, wallet: { ...server.wallet, buttons: 777 } };
    const after = phone.queue.replay(server, content, { parent: false, confirmed: false });
    expect(phone.queue.plain().map((c) => c.cmd.type)).toEqual(['flag']);
    expect(after.flags.onboarded).toBe(1);
    expect(after.wallet.buttons).toBe(777);
    expect(after.stats.meters).toBe(0);
  });

  it.each([true, false])('keeps the live map switched on only for a confirmed grown-up: %s', (confirmed) => {
    const before = newPlayer(content, { id: 'player-1', now: WEDNESDAY, profile: { ageBand: 'adult' } });
    const cmd = { type: 'safety.update', patch: { modes: { ...before.safety.modes, gps: true } } } as const;
    const queue = new CommandQueue([{ id: 'a', at: WEDNESDAY, tz: 0, cmd }]);
    const after = queue.replay(before, content, { parent: true, confirmed });
    expect(after.safety.modes.gps).toBe(confirmed);
    expect(queue.length).toBe(confirmed ? 1 : 0);
  });

  it('settles only what the server has answered', () => {
    phone.run(walk(10));
    const [first] = phone.queue.take(1);
    phone.queue.settle([first!.id]);
    expect(phone.queue.plain().map((c) => c.cmd.type)).toEqual(['outing.start', 'walk']);
  });
});
