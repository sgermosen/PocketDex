/** Notices that somebody has come in with the code. No React: the calls come from outside. */
import type { DeviceSession, FamilyInfo, MemberInfo } from '@game/core';
import type { Guest } from './pairing.ts';
import { arrived, newcomer } from './pairing.ts';

export interface ArrivalDeps {
  /** Every phone of the family, from the server. */
  phones(): Promise<readonly DeviceSession[]>;
  refresh(): Promise<void>;
  family(): FamilyInfo | null;
}
export interface Arrival {
  /**
   * Who is there already. Before the code exists: afterwards somebody may be quicker than we are. The same for the next code, and it tells who has
   * come in with the last one while nobody looked: from now on they would count as somebody who has always been here.
   */
  remember(): Promise<MemberInfo | null>;
  /** Whoever has come in since then. A child brings one more phone, a grown-up is one more member. */
  look(): Promise<MemberInfo | null>;
}

export function watchFor(guest: Guest, { phones, refresh, family }: ArrivalDeps): Arrival {
  if (guest === 'grownUp') {
    let people: ReadonlySet<string> | null = null;
    return {
      async remember() {
        await refresh();
        const came = people && newcomer(people, family(), 'adult');
        people = new Set(family()?.members.map((one) => one.playerId));
        return came;
      },
      async look() {
        await refresh();
        return people && newcomer(people, family(), 'adult');
      },
    };
  }
  let before: readonly DeviceSession[] | null = null;
  return {
    async remember() {
      const now = await phones();
      const came = before && arrived(before, now, guest.playerId) ? guest : null;
      before = now;
      return came;
    },
    async look() {
      return before && arrived(before, await phones(), guest.playerId) ? guest : null;
    },
  };
}
