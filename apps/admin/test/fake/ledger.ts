/** Ledger rows of the made-up players, in the same words as the real server (apps/server/src/services/ledger.ts). */

import { content } from '@game/content';
import type { Command, GameEvent, PlayerState, Rng } from '@game/core';
import { HOUR } from '@game/core';

export interface LedgerRow {
  at: number;
  currency: string;
  delta: number;
  reason: string;
}

function holdings(state: PlayerState): Map<string, number> {
  const all = new Map<string, number>([
    ['pot', state.pots.length],
    ...Object.entries(state.bag).map(([id, n]): [string, number] => [`item:${id}`, n]),
  ]);
  const count = (key: string): void => void all.set(key, (all.get(key) ?? 0) + 1);
  for (const id of state.wardrobe.owned) count(`cosmetic:${id}`);
  for (const c of Object.values(state.creatures)) count(`creature:${c.speciesId}`);
  for (const s of state.seedBox) count(`seed:${s.speciesId}`);
  return all;
}

/** What a command has changed. Buttons and thread say themselves why they moved. */
export function rowsOf(
  before: PlayerState,
  after: PlayerState,
  command: Command,
  events: readonly GameEvent[],
  at: number,
): LedgerRow[] {
  const reason = 'reason' in command ? command.reason : command.type;
  const old = holdings(before);
  const now = holdings(after);
  const things = [...new Set([...old.keys(), ...now.keys()])]
    .map((currency) => ({ at, currency, delta: (now.get(currency) ?? 0) - (old.get(currency) ?? 0), reason }))
    .filter((row) => row.delta !== 0);
  const money = events.flatMap((e) =>
    e.type === 'wallet' ? [{ at, currency: e.currency, delta: e.amount, reason: e.reason }] : [],
  );
  return [...money, ...things];
}

const EARNED = ['walkGoal', 'campfire', 'talk', 'helped', 'dailyBonus'];

/** A past that fits to what the player owns. Newest first, as far back as the server would show it. */
export function inventedLedger(rng: Rng, state: PlayerState, createdAt: number, now: number, most = 120): LedgerRow[] {
  const rows: LedgerRow[] = [{ at: createdAt, currency: 'pot', delta: state.pots.length, reason: 'opening' }];
  const add = (at: number, currency: string, delta: number, reason: string): void =>
    void rows.push({ at, currency, delta, reason });
  for (const c of Object.values(state.creatures)) {
    const reason =
      { starter: 'starter.choose', seed: 'pot.open', trade: 'sys.trade' }[c.origin as string] ?? 'purify.seal';
    add(c.metAt, `creature:${c.speciesId}`, 1, reason);
    if (reason !== 'purify.seal') continue;
    add(c.metAt, 'buttons', rng.pick([12, 18, 30, 45]), 'purify');
    add(c.metAt, 'thread', rng.pick([18, 25, 40]), 'purify');
  }
  const offers = content.offers.filter((o) => o.price.currency === 'buttons');
  const quests = content.quests.filter((q) => q.rewards.some((g) => g.type === 'buttons'));
  for (
    let at = now - rng.int(1, 30) * HOUR, i = 0;
    i < 24 && at > createdAt;
    at -= Math.round(rng.range(0.2, 26) * HOUR), i++
  ) {
    if (rng.chance(0.25)) {
      const offer = rng.pick(offers);
      if (offer.price.currency === 'buttons') add(at, 'buttons', -offer.price.amount, `shop:${offer.id}`);
      for (const g of offer.grants) if (g.type === 'item') add(at, `item:${g.id}`, g.qty, `shop:${offer.id}`);
    } else if (rng.chance(0.3) && quests.length) {
      const quest = rng.pick(quests);
      for (const g of quest.rewards)
        if (g.type === 'buttons' || g.type === 'thread') add(at, g.type, g.amount, `quest:${quest.id}`);
    } else {
      add(at, 'buttons', rng.pick([15, 25, 30, 40]), rng.pick(EARNED));
    }
  }
  return rows.sort((a, b) => b.at - a.at).slice(0, most);
}
