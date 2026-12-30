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
  /** Who is there already. Before the code exists: afterwards somebody may be quicker than we are. */
  remember(): Promise<void>;
  /** Whoever has come in since then. A child brings one more phone, a grown-up is one more member. */
  look(): Promise<MemberInfo | null>;
}

export function watchFor(guest: Guest, { phones, refresh, family }: ArrivalDeps): Arrival {
  if (guest === 'grownUp') {
    let people: ReadonlySet<string> = new Set();
    return {
      async remember() {
        await refresh();
        people = new Set(family()?.members.map((one) => one.playerId));
      },
      async look() {
        await refresh();
        return newcomer(people, family(), 'adult');
      },
    };
  }
  let before: readonly DeviceSession[] = [];
  return {
    async remember() {
      before = await phones();
    },
    async look() {
      return arrived(before, await phones(), guest.playerId) ? guest : null;
    },
  };
}
