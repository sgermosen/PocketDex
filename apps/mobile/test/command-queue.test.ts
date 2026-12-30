import { content } from '@game/content';
import type { Command, PlayerState, QueuedCommand } from '@game/core';
import { DAY, execute, HOUR, MINUTE, newPlayer } from '@game/core';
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

  describe('of a phone whose clock was ahead', () => {
    const queueOf = (minutes: number[]) =>
      new CommandQueue(
        minutes.map((m, i) => ({ id: `${i}`, at: WEDNESDAY + m * MINUTE, tz: 0, cmd: { type: 'tick', activeMs: 0 } })),
      );
    /** The minutes after the clock was put right at `now`. */
    const putRight = (minutes: number[], now: number): number[] => {
      const queue = queueOf(minutes);
      const changed = queue.noLaterThan(WEDNESDAY + now * MINUTE);
      const right = queue.plain().map((e) => (e.at - WEDNESDAY) / MINUTE);
      expect(changed).toBe(right.some((m, i) => m !== minutes[i]));
      return right;
    };

    it('goes back as a whole: the server does not believe a walk that has happened in one moment', () => {
      expect(putRight([180, 181, 185, 200], 21)).toEqual([1, 2, 6, 21]);
      // a walk that took longer than the clock was wrong
      expect(putRight([40, 60, 80, 100, 120], 85)).toEqual([5, 25, 45, 65, 85]);
    });

    it('leaves alone what was made with the right time', () => {
      expect(putRight([0, 10, 20], 20)).toEqual([0, 10, 20]);
      // before the clock was changed, and after an answer had corrected it
      expect(putRight([0, 5, 190, 191, 200], 30)).toEqual([0, 5, 20, 21, 30]);
      expect(putRight([190, 195, 16, 17], 18)).toEqual([11, 16, 16, 17]);
    });

    it('goes back to the hour in which it was, when the server has said by how much the clock was wrong', () => {
      // three hours ahead, and the network came back an hour after the walk
      const queue = queueOf([5, 190, 191, 200]);
      queue.noLaterThan(WEDNESDAY + 80 * MINUTE, { ms: 180 * MINUTE, isSure: true });
      const minute = (time?: number) => time && (time - WEDNESDAY) / MINUTE;
      expect(queue.plain().map((e) => [minute(e.at), minute(e.shownAt)])).toEqual([
        [5, undefined],
        [10, 190],
        [11, 191],
        [20, 200],
      ]);
      // asked again, everything stays, and so does what the clock showed
      const moved = queue.plain();
      expect(queue.noLaterThan(WEDNESDAY + 80 * MINUTE, { ms: 180 * MINUTE, isSure: true })).toBe(false);
      expect(queue.plain()).toEqual(moved);
      queue.noLaterThan(WEDNESDAY + 15 * MINUTE);
      expect(minute(queue.last!.shownAt)).toBe(200);
      expect(minute(queue.last!.at)).toBe(15);
    });

    it('was never before the last thing that the server knows of, even if somebody has turned the clock twice', () => {
      const day = 24 * 60;
      const minutes = [day + 5, day + 6, 2 * day + 30, 2 * day + 31];
      const entries = minutes.map((time) => ({
        id: `at-${time}`,
        at: WEDNESDAY + time * MINUTE,
        tz: 0,
        cmd: { type: 'tick' as const, activeMs: 0 },
      }));
      const minute = (time: number) => (time - WEDNESDAY) / MINUTE;
      const queue = new CommandQueue(entries, WEDNESDAY);
      queue.noLaterThan(WEDNESDAY + 40 * MINUTE, { ms: 2 * DAY, isSure: true });
      expect(queue.plain().map((e) => minute(e.at))).toEqual([5, 6, 30, 31]);
      expect(queue.plain().map((e) => minute(e.shownAt!))).toEqual(minutes);
      // a time that has not come yet is no time to hold on to
      const lost = new CommandQueue(entries, WEDNESDAY + 9 * DAY);
      lost.noLaterThan(WEDNESDAY + 40 * MINUTE, { ms: 2 * DAY, isSure: true });
      expect(lost.plain().map((e) => minute(e.at))).toEqual([5 - day, 6 - day, 30, 31]);
    });

    it('goes back by whole days first when nobody is sure: a walk of the afternoon was not at night', () => {
      const day = 24 * 60;
      const minute = (time: number) => (time - WEDNESDAY) / MINUTE;
      const made = [day + 5, day + 30, day + 60];
      // five hours after the walk somebody has put the clock right. It seems to have been wrong by nineteen hours at least
      const queue = queueOf(made);
      queue.noLaterThan(WEDNESDAY + 5 * HOUR, { ms: 20 * HOUR, isSure: false });
      expect(queue.plain().map((e) => minute(e.at))).toEqual([5, 30, 60]);
      // the server has measured it: then it was so
      const sure = queueOf(made);
      sure.noLaterThan(WEDNESDAY + 5 * HOUR, { ms: 20 * HOUR, isSure: true });
      expect(sure.plain().map((e) => minute(e.at))).toEqual([245, 270, 300]);
    });

    it('stays after what the server knows when the clock was turned once more after the walk', () => {
      const minute = (time: number) => (time - WEDNESDAY) / MINUTE;
      const entries = queueOf([200, 201, 230]).plain();
      const queue = new CommandQueue(entries, WEDNESDAY + 10 * MINUTE);
      // three hours ahead for the walk, and nine hours ahead when the server was heard
      queue.noLaterThan(WEDNESDAY + 60 * MINUTE, { ms: 9 * HOUR, isSure: true });
      const at = queue.plain().map((e) => minute(e.at));
      expect(at[0]).toBeGreaterThanOrEqual(10);
      expect(at.at(-1)).toBeLessThanOrEqual(60);
      expect(at.map((time) => time - at[0]!)).toEqual([0, 1, 30]);
    });

    it('was played in the time that there was: a clock that jumps is no hour of play', () => {
      const entries = queueOf([0, 180, 181]).plain();
      entries[1]!.cmd = { type: 'tick', activeMs: 180 * MINUTE };
      const queue = new CommandQueue(entries, WEDNESDAY);
      queue.noLaterThan(WEDNESDAY + 2 * MINUTE, { ms: 179 * MINUTE, isSure: true });
      expect(queue.plain()[1]!.cmd).toEqual({ type: 'tick', activeMs: MINUTE });
    });

    it('leaves alone what may have arrived already, when it was sent and no answer came', () => {
      const queue = queueOf([0, 1, 200, 201]);
      const sent = queue.take(2);
      queue.noLaterThan(WEDNESDAY + 30 * MINUTE, { ms: 171 * MINUTE, isSure: true });
      expect(queue.plain().slice(0, 2)).toEqual(sent);
      expect(queue.after).toBe(WEDNESDAY + MINUTE);
      expect(queue.plain().map((e) => (e.at - WEDNESDAY) / MINUTE)).toEqual([0, 1, 29, 30]);
    });

    it('does not become one with a walk of the right time', () => {
      phone.run(walk(10));
      phone.queue.noLaterThan(phone.now - DAY);
      phone.run(walk(10));
      const walks = phone.queue.plain().filter((c) => c.cmd.type === 'walk');
      expect(walks.map((c) => c.shownAt === undefined)).toEqual([false, true]);
    });
  });

  it('settles only what the server has answered', () => {
    phone.run(walk(10));
    const [first] = phone.queue.take(1);
    phone.queue.settle([first!.id]);
    expect(phone.queue.plain().map((c) => c.cmd.type)).toEqual(['outing.start', 'walk']);
  });
});
