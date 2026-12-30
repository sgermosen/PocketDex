/**
 * The rules of one player as a grown-up sees them: what the server has said last, and on top of it what was just wished. Changes go out one
 * after the other. What counts in the end is the answer; a wish that is refused goes away, and the old value is back.
 */
import type { SafetySettings } from '@game/core';
import type { StoreApi } from 'zustand/vanilla';
import { createStore } from 'zustand/vanilla';
import type { LoadedSource } from '../../state/loaded.ts';
import { createLoaded } from '../../state/loaded.ts';

export type Patch = Partial<SafetySettings>;
interface Wish {
  patch: Patch;
  /** On its way: whatever is changed now needs a letter of its own. */
  sent: boolean;
}
export type Lane = <T>(job: () => Promise<T>) => Promise<T>;

/** One request at a time, in the order in which they were asked for. */
export function createLane(): Lane {
  let last: Promise<unknown> = Promise.resolve();
  return (job) => {
    const next = last.then(job);
    last = next.catch(() => undefined);
    return next;
  };
}

export interface RuleBook {
  /** null = the server has not answered yet, or does not know this player any more. */
  source: LoadedSource<SafetySettings | null>;
  wishes: StoreApi<readonly Wish[]>;
  /** Never rejects: a no goes to `refused`. */
  change(patch: Patch): Promise<void>;
}
export interface RuleBookDeps {
  lane: Lane;
  load(): Promise<SafetySettings>;
  /** Answers with what is valid now. */
  send(patch: Patch): Promise<SafetySettings>;
  refused(error: unknown): void;
}

export function createRuleBook({ lane, load, send, refused }: RuleBookDeps): RuleBook {
  // in the same lane as the changes: an old answer never comes in after a new one
  const source = createLoaded<SafetySettings | null>(null, () => lane(load));
  const wishes = createStore<readonly Wish[]>(() => []);

  async function deliver(): Promise<void> {
    const wish = { ...wishes.getState()[0]!, sent: true };
    wishes.setState((all) => [wish, ...all.slice(1)], true);
    try {
      const value = await send(wish.patch);
      source.shelf.setState({ seen: { value, state: 'ready', error: null } });
    } catch (error) {
      refused(error);
    } finally {
      wishes.setState((all) => all.filter((one) => one !== wish), true);
    }
  }

  return {
    source,
    wishes,
    change(patch) {
      const last = wishes.getState().at(-1);
      // five quick touches on "later" are one letter, not five
      if (last && !last.sent) {
        wishes.setState((all) => [...all.slice(0, -1), { patch: { ...last.patch, ...patch }, sent: false }], true);
        return Promise.resolve();
      }
      wishes.setState((all) => [...all, { patch, sent: false }], true);
      return lane(deliver);
    },
  };
}

/** The rules as they are shown while something is on its way. A higher limit of the month never counts at once, so it is not shown as if it did. */
export function withWishes(rules: SafetySettings, wishes: readonly Wish[]): SafetySettings {
  const now = { ...rules };
  for (const { patch } of wishes) {
    const { monthlyCapCents } = now;
    Object.assign(now, patch);
    now.monthlyCapCents = Math.min(monthlyCapCents, now.monthlyCapCents);
  }
  return now;
}

/** The limit that somebody has asked for and that is still on its way. */
export const wishedCap = (wishes: readonly Wish[]): number | null =>
  wishes.reduce<number | null>((cap, { patch }) => patch.monthlyCapCents ?? cap, null);
