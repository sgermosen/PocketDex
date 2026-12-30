/**
 * The ledger: every button, thread, item, creature, seed, piece of clothing and day of the Keeper Pass that enters or
 * leaves a player, with the reason. The sum of all rows of a player is always what the player owns; `reconcile` in the
 * CLI checks it.
 */
import type { Command, GameEvent, PlayerState } from '@game/core';
import type { Queryable } from '../db/index.ts';

export interface LedgerEntry {
  /** buttons, thread, pot, pass (one row counts days), item:<id>, cosmetic:<id>, creature:<species id> or seed:<species id>. */
  currency: string;
  delta: number;
  reason: string;
}

type Counts = Map<string, number>;
const count = (into: Counts, key: string, n = 1): void => void into.set(key, (into.get(key) ?? 0) + n);

/** Everything that a player owns, in the currencies of the ledger. */
export function holdings(state: PlayerState): Counts {
  const all: Counts = new Map([
    ['buttons', state.wallet.buttons],
    ['thread', state.wallet.thread],
    ['pot', state.pots.length],
    ['pass', state.passDays],
  ]);
  for (const [id, qty] of Object.entries(state.bag)) count(all, `item:${id}`, qty);
  for (const id of state.wardrobe.owned) count(all, `cosmetic:${id}`);
  for (const c of Object.values(state.creatures)) count(all, `creature:${c.speciesId}`);
  for (const s of state.seedBox) count(all, `seed:${s.speciesId}`);
  for (const [key, n] of all) if (n === 0) all.delete(key);
  return all;
}

const reasonOf = (cmd: Command): string => {
  switch (cmd.type) {
    case 'sys.grant':
    case 'sys.revoke':
      return cmd.reason;
    case 'sys.purchase':
      return `store:${cmd.orderId}`;
    case 'sys.trade':
      return 'trade';
    case 'shop.buy':
      return `shop:${cmd.offer}`;
    default:
      return cmd.type;
  }
};

/** Collects the rows of one request, added up per currency and reason. */
export class Booking {
  private readonly sums = new Map<string, LedgerEntry>();

  add(currency: string, delta: number, reason: string): void {
    if (!delta) return;
    const key = `${currency}\n${reason}`;
    const entry = this.sums.get(key);
    if (entry) entry.delta += delta;
    else this.sums.set(key, { currency, delta, reason });
  }

  /** What one command has changed. The states share everything that did not change, so this is cheap. */
  record(before: PlayerState, after: PlayerState, cmd: Command, events: readonly GameEvent[]): void {
    const reason = reasonOf(cmd);
    const explained = { buttons: 0, thread: 0 };
    for (const e of events) {
      if (e.type !== 'wallet') continue;
      explained[e.currency] += e.amount;
      this.add(e.currency, e.amount, e.reason);
    }
    // the ledger follows the state, even if a rule ever forgets to announce a change
    for (const c of ['buttons', 'thread'] as const)
      this.add(c, after.wallet[c] - before.wallet[c] - explained[c], reason);
    this.add('pot', after.pots.length - before.pots.length, reason);
    this.add('pass', after.passDays - before.passDays, reason);
    if (before.bag !== after.bag) {
      for (const id of new Set([...Object.keys(before.bag), ...Object.keys(after.bag)])) {
        this.add(`item:${id}`, (after.bag[id] ?? 0) - (before.bag[id] ?? 0), reason);
      }
    }
    if (before.wardrobe.owned !== after.wardrobe.owned)
      this.lists('cosmetic', before.wardrobe.owned, after.wardrobe.owned, reason);
    if (before.seedBox !== after.seedBox)
      this.lists(
        'seed',
        before.seedBox.map((s) => s.speciesId),
        after.seedBox.map((s) => s.speciesId),
        reason,
      );
    if (before.creatures !== after.creatures) {
      for (const [uid, c] of Object.entries(after.creatures)) {
        const old = before.creatures[uid]?.speciesId;
        if (old === c.speciesId) continue;
        this.add(`creature:${c.speciesId}`, 1, reason);
        if (old) this.add(`creature:${old}`, -1, reason);
      }
      for (const [uid, c] of Object.entries(before.creatures))
        if (!after.creatures[uid]) this.add(`creature:${c.speciesId}`, -1, reason);
    }
  }

  /** The whole difference between two states under one reason, for the import of a guest. */
  replace(before: PlayerState, after: PlayerState, reason: string): void {
    const old = holdings(before);
    const now = holdings(after);
    for (const key of new Set([...old.keys(), ...now.keys()]))
      this.add(key, (now.get(key) ?? 0) - (old.get(key) ?? 0), reason);
  }

  private lists(kind: string, before: readonly string[], after: readonly string[], reason: string): void {
    const delta: Counts = new Map();
    for (const id of after) count(delta, id);
    for (const id of before) count(delta, id, -1);
    for (const [id, n] of delta) this.add(`${kind}:${id}`, n, reason);
  }

  /** The rows to write. Afterwards the book is empty, so nothing can be written twice. */
  take(): LedgerEntry[] {
    const entries = [...this.sums.values()].filter((e) => e.delta !== 0);
    this.sums.clear();
    return entries;
  }
}

export async function writeLedger(
  t: Queryable,
  playerId: string,
  at: number,
  entries: readonly LedgerEntry[],
): Promise<void> {
  if (!entries.length) return;
  await t.query(
    `INSERT INTO ledger (player_id, at, currency, delta, reason)
     SELECT $1, $2, * FROM unnest($3::TEXT[], $4::INTEGER[], $5::TEXT[])`,
    [
      playerId,
      at,
      entries.map((e) => e.currency),
      entries.map((e) => e.delta),
      entries.map((e) => e.reason.slice(0, 120)),
    ],
  );
}

/** Currencies where ledger and state disagree. An empty list is the only good answer. */
export async function compareLedger(
  t: Queryable,
  playerId: string,
  state: PlayerState,
): Promise<Array<{ currency: string; ledger: number; state: number }>> {
  const rows = await t.query<{ currency: string; total: number }>(
    'SELECT currency, sum(delta)::BIGINT AS total FROM ledger WHERE player_id = $1 GROUP BY currency',
    [playerId],
  );
  const booked = new Map(rows.map((r) => [r.currency, r.total]));
  const owned = holdings(state);
  return [...new Set([...booked.keys(), ...owned.keys()])]
    .map((currency) => ({ currency, ledger: booked.get(currency) ?? 0, state: owned.get(currency) ?? 0 }))
    .filter((x) => x.ledger !== x.state)
    .sort((a, b) => a.currency.localeCompare(b.currency));
}
