import { HOUR, MINUTE } from '@game/core';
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

  it('believes an answer of the server more than what it remembers', async () => {
    opened(3 * HOUR).correctClock(-3 * HOUR);
    await settled();
    const quick = opened(HOUR);
    quick.correctClock(-HOUR);
    await settled();
    expect(quick.clock.now()).toBe(NOON);
  });
});
