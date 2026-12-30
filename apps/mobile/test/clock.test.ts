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

    it('is the one of the phone again, even if somebody has not put it right to the second', async () => {
      let says = NOON - 10 * MINUTE;
      const { clock } = await woken(() => says, NOON);
      expect(clock.now()).toBe(NOON);
      says = NOON - 40_000;
      expect(clock.now()).toBe(NOON - 40_000);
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

  describe('when somebody puts a clock right by hand that the phone knew to be wrong', () => {
    /** The server has said by how much the clock is behind, and something has happened a minute ago. */
    const known = async (lost: number) => {
      const phone = { says: NOON - lost };
      const made = createClock({ now: () => phone.says, tz: () => 60 }, local, {
        get: async (key) => vault[key] ?? null,
      });
      await settled();
      made.correctClock(lost);
      made.notBefore(made.clock.now());
      return { ...made, phone };
    };

    it.each([10 * MINUTE, 3 * HOUR, 3 * DAY])('does not run ahead (%i ms)', async (lost) => {
      const { clock, phone } = await known(lost);
      expect(clock.now()).toBe(NOON);
      // two minutes in the settings
      phone.says = NOON + 2 * MINUTE;
      expect(clock.now()).toBe(NOON + 2 * MINUTE);
      expect(await local.get('clock.wrongBy')).toBe(0);
    });

    it('sees it after a new start as well, when the clock was wrong by days', async () => {
      await known(3 * DAY);
      const again = opened(20 * MINUTE);
      await settled();
      again.notBefore(NOON);
      expect(again.clock.now()).toBe(NOON + 20 * MINUTE);
    });

    it('takes a night in which the phone has slept for a night', async () => {
      const { clock, phone } = await known(3 * HOUR);
      phone.says += 9 * HOUR;
      expect(clock.now()).toBe(NOON + 9 * HOUR);
    });
  });

  it('forgets a time that has not come yet, even if the app was closed before anything else happened', async () => {
    const ahead = opened(3 * HOUR);
    await settled();
    ahead.notBefore(NOON + 3 * HOUR);
    ahead.correctClock(-3 * HOUR);
    const again = opened(3 * HOUR);
    await settled();
    // the game that was saved is still one of this evening
    again.notBefore(NOON + 3 * HOUR);
    expect(again.clock.now()).toBe(NOON);
    // from now on what has happened counts again
    again.notBefore(NOON);
    const empty = opened(-DAY);
    await settled();
    empty.notBefore(NOON);
    expect(empty.clock.now()).toBe(NOON);
  });

  it('knows by how much the time was put back until something new has happened, also after a new start', async () => {
    const ahead = opened(3 * HOUR);
    await settled();
    ahead.notBefore(NOON + 3 * HOUR);
    expect(ahead.aheadBy().ms).toBe(0);
    ahead.correctClock(-2 * HOUR);
    ahead.correctClock(-HOUR);
    expect(ahead.aheadBy().ms).toBe(3 * HOUR);
    const again = opened(3 * HOUR);
    await settled();
    again.notBefore(NOON + 3 * HOUR);
    expect(again.aheadBy().ms).toBe(3 * HOUR);
    again.notBefore(NOON + MINUTE);
    expect(again.aheadBy().ms).toBe(0);
    // behind is something else
    again.correctClock(HOUR);
    expect(again.aheadBy().ms).toBe(0);
  });

  it('is not sure when somebody has put the clock back before the server was heard', async () => {
    let says = NOON + 5 * DAY;
    const { clock, notBefore, correctClock, aheadBy } = createClock({ now: () => says, tz: () => 60 }, local, {
      get: async () => 'a session',
    });
    await settled();
    notBefore(NOON + 5 * DAY);
    says = NOON;
    // nobody can know yet which of the two is right
    expect(clock.now()).toBe(NOON + 5 * DAY);
    correctClock(NOON - clock.now());
    expect(clock.now()).toBe(NOON);
    expect(aheadBy()).toEqual({ ms: 5 * DAY, isSure: false });
    const again = createClock({ now: () => says, tz: () => 60 }, local, { get: async () => 'a session' });
    await settled();
    expect(again.aheadBy()).toEqual({ ms: 5 * DAY, isSure: false });
  });

  it('never goes back behind an answer or what the server has heard of, whatever becomes of the clock then', async () => {
    let says = NOON + 3 * HOUR;
    const phone = { now: () => says, tz: () => 60 };
    const { clock, notBefore, correctClock } = createClock(phone, local, { get: async () => 'a session' });
    await settled();
    notBefore(NOON + 3 * HOUR);
    correctClock(-3 * HOUR);
    // put right by hand: without the answer it would be nine in the morning now
    says = NOON + MINUTE;
    expect(clock.now()).toBeGreaterThanOrEqual(NOON);
    // the app is closed before the walk has moved back, and only the server's part of it is over
    const again = createClock(phone, local, { get: async () => 'a session' });
    await settled();
    again.notBefore(NOON + 3 * HOUR, NOON - MINUTE);
    expect(again.clock.now()).toBe(NOON + MINUTE);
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
