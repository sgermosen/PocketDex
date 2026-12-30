import { DAY, HOUR, MINUTE } from '@game/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { createClock } from '../src/services/shared/clock.ts';
import { SECURE } from '../src/services/shared/keys.ts';
import { MemoryLocal } from './support/memory.ts';
import { settled } from './support/time.ts';

describe('the time of the game', () => {
  const NOON = Date.parse('2026-10-14T12:00:00Z');
  let local: MemoryLocal;
  let vault: Record<string, string>;
  /** The app is opened. Its own clock is wrong by so much. */
  const opened = (wrongBy: number) =>
    createClock({ now: () => NOON + wrongBy, tz: () => 60 }, local, { get: async (key) => vault[key] ?? null });
  beforeEach(() => {
    local = new MemoryLocal();
    vault = { [SECURE.session]: 'a session' };
  });

  it('is the one of the server, also when the app is opened again without a network', async () => {
    const first = opened(3 * HOUR);
    await settled();
    expect(first.clock.now()).toBe(NOON + 3 * HOUR);
    first.correctClock(-3 * HOUR);
    expect(first.clock.now()).toBe(NOON);
    const again = opened(3 * HOUR);
    await settled();
    expect(again.clock.now()).toBe(NOON);
    expect(again.clock.tz()).toBe(60);
  });

  it('follows when somebody has put the clock of the phone right meanwhile', async () => {
    opened(3 * HOUR).correctClock(-3 * HOUR);
    await settled();
    const right = opened(0);
    await settled();
    // the next answer of the server says so
    right.correctClock(3 * HOUR);
    const again = opened(0);
    await settled();
    expect(again.clock.now()).toBe(NOON);
  });

  it('is the one of the phone for a guest, who never hears from a server', async () => {
    opened(-40 * MINUTE).correctClock(40 * MINUTE);
    await settled();
    vault = {};
    const guest = opened(-40 * MINUTE);
    await settled();
    expect(guest.clock.now()).toBe(NOON - 40 * MINUTE);
  });

  describe('after an empty battery', () => {
    /** The phone is opened again. Its clock says this, and in the game it was `latest` when something happened last. */
    const woken = async (says: () => number, latest: number) => {
      const made = createClock({ now: says, tz: () => 60 }, local, { get: async (key) => vault[key] ?? null });
      await settled();
      made.notBefore(latest);
      return made;
    };

    it('goes on from the last thing that has happened, also when the app is opened once more', async () => {
      let says = NOON - 3 * DAY;
      const first = await woken(() => says, NOON);
      expect(first.clock.now()).toBe(NOON);
      says += HOUR;
      expect(first.clock.now()).toBe(NOON + HOUR);
      first.notBefore(NOON + HOUR);
      says += 9 * HOUR;
      const again = await woken(() => says, NOON + HOUR);
      expect(again.clock.now()).toBe(NOON + 10 * HOUR);
    });

    it('is the one of the phone again as soon as somebody has put that right', async () => {
      let says = NOON - 3 * DAY;
      const { clock } = await woken(() => says, NOON);
      expect(clock.now()).toBe(NOON);
      says = NOON + 5 * HOUR;
      expect(clock.now()).toBe(NOON + 5 * HOUR);
      expect((await woken(() => says, NOON)).clock.now()).toBe(NOON + 5 * HOUR);
    });

    it('is the one of the server after the first answer, and stays that without a network', async () => {
      const says = () => NOON - 3 * DAY;
      const first = await woken(says, NOON);
      const truth = NOON + 5 * HOUR;
      first.correctClock(truth - first.clock.now());
      expect(first.clock.now()).toBe(truth);
      // several answers arrive together: the second one finds nothing to correct
      expect(truth - first.clock.now()).toBe(0);
      expect((await woken(says, truth)).clock.now()).toBe(truth);
    });

    it('may still be put back by an answer: then it was ahead', async () => {
      const { clock, correctClock } = await woken(() => NOON + DAY, NOON + DAY);
      correctClock(-DAY);
      expect(clock.now()).toBe(NOON);
    });

    it('does not mind the moment by which every phone puts its clock back now and then', async () => {
      const { clock } = await woken(() => NOON - 2_000, NOON);
      expect(clock.now()).toBe(NOON - 2_000);
      expect(local.items.size).toBe(0);
    });
  });

  it('believes an answer of the server more than what it remembers', async () => {
    opened(3 * HOUR).correctClock(-3 * HOUR);
    await settled();
    const quick = opened(HOUR);
    quick.correctClock(-HOUR);
    await settled();
    expect(quick.clock.now()).toBe(NOON);
  });
});
