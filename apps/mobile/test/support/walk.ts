/** A family on a walk that makes friends with the real rules, on any phone of a test. */
import type { Command, PlayerState } from '@game/core';
import { MAX_SLOTS, spawnWindow, wildAt } from '@game/core';
import { expect } from 'vitest';
import type { GameStore } from '../../src/contracts/state.ts';
import type { GameClock } from '../../src/services/shared/clock.ts';

export interface Walker {
  readonly time: { now: number };
  readonly clock: GameClock;
  readonly store: GameStore;
  /** What the clock of the phone adds to UTC, in minutes. */
  readonly tz: number;
}
type From = Extract<Command, { type: 'purify.start' }>['from'];

/** One tap, a moment after the last one. */
export function play(phone: Walker, command: Command, after = 4_000): void {
  phone.time.now += after;
  expect(phone.store.run(command), command.type).toMatchObject({ ok: true });
}

/** Somebody who waits on the map, as the globe finds them. */
function onTheMap({ store, clock, tz }: Walker): From {
  const { player, content } = store;
  const window = spawnWindow(clock.clock.now() + 4_000);
  for (let slot = 0; slot < MAX_SLOTS; slot++) {
    if (player.claims[`s:${slot}:${window}`] || !wildAt(content, player, tz, slot, window, 0)) continue;
    return { kind: 'wild', slot, window, ring: 0 };
  }
  throw new Error('Nobody is on the map: this phone has no seeds for the day that it believes in');
}

function makeFriends(phone: Walker, from: From): void {
  play(phone, { type: 'purify.start', from, mode: 'steps' });
  finishMeeting(phone);
}
/** From the first look to the ribbon. */
export function finishMeeting(phone: Walker): void {
  play(phone, { type: 'purify.feeling', guess: phone.store.player.encounter!.feelings[0]! });
  while (phone.store.player.encounter?.phase === 'soothe')
    play(phone, { type: 'purify.round', charm: phone.store.player.encounter.charms[0]!, score: 1 });
  if (phone.store.player.encounter) play(phone, { type: 'purify.seal', quality: 1 });
}

/** Everybody who lives with this player. */
export const friendsOf = ({ creatures }: Pick<PlayerState, 'creatures'>): string[] =>
  Object.values(creatures)
    .map((c) => `${c.uid} ${c.speciesId}`)
    .sort();

/** Walks until so many live here. Every second one waits on the map, the others come along. */
export function meetUntil(phone: Walker, count: number, { map = true }: { map?: boolean } = {}): void {
  while (friendsOf(phone.store.player).length < count) {
    play(phone, { type: 'walk', meters: 70, ms: 56_000, mode: 'steps', ring: 0 }, 60_000);
    for (const { id } of phone.store.player.personal)
      if (friendsOf(phone.store.player).length < count) makeFriends(phone, { kind: 'personal', id });
    if (map && friendsOf(phone.store.player).length < count) makeFriends(phone, onTheMap(phone));
  }
  expect(friendsOf(phone.store.player)).toHaveLength(count);
}
