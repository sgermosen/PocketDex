/** Adds a child exactly once, also when the answer of the server gets lost on the way. Everything comes from outside, so that a test can lose an answer. */
import type { CreateKidRequest, MemberInfo } from '@game/core';
import { NetError } from '../../contracts/services.ts';
import { sameLook } from './pairing.ts';

export interface AddingDeps {
  post(kid: CreateKidRequest): Promise<MemberInfo>;
  /** Asks the server who belongs to the family. */
  refresh(): Promise<void>;
  /** What the phone knows about it. */
  children(): readonly MemberInfo[];
}
export interface Adding {
  add(kid: CreateKidRequest): Promise<MemberInfo>;
  /** An answer got lost: the child may sit at the table already. */
  isUnsure(): boolean;
}

/** The server may have done it although nobody has heard its answer. */
const isLost = (error: unknown): boolean => error instanceof NetError && (error.status === 0 || error.status >= 500);

export function createAdding({ post, refresh, children }: AddingDeps): Adding {
  const before = new Set(children().map((one) => one.playerId));
  let unsure = false;

  async function look(kid: CreateKidRequest): Promise<MemberInfo | null> {
    await refresh();
    unsure = false;
    const isIt = (one: MemberInfo): boolean =>
      !before.has(one.playerId) && one.nickname === kid.nickname && sameLook(one.avatar, kid.avatar);
    return children().find(isIt) ?? null;
  }

  return {
    isUnsure: () => unsure,
    async add(kid) {
      // a second chair for the same child would be worse than a second question
      const there = unsure ? await look(kid) : null;
      if (there) return there;
      try {
        return await post(kid);
      } catch (error) {
        if (!isLost(error)) throw error;
        unsure = true;
        const found = await look(kid).catch(() => null);
        if (found) return found;
        throw error;
      }
    },
  };
}
