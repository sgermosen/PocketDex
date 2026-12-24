/**
 * Compares the ledger with what every player owns. They only differ when something changed a player behind the back
 * of the rules: a mistake of ours, or somebody with access to the database.
 */
import type { PlayerState } from '@game/core';
import type { Db } from '../db/index.ts';
import { compareLedger } from '../services/ledger.ts';
import type { CliCommand } from './command.ts';
import { withDb } from './command.ts';

const BATCH = 200;

export interface Mismatch {
  playerId: string;
  currency: string;
  ledger: number;
  state: number;
}

export async function findMismatches(db: Db): Promise<{ players: number; mismatches: Mismatch[] }> {
  const mismatches: Mismatch[] = [];
  let players = 0;
  for (let last = '00000000-0000-0000-0000-000000000000'; ; ) {
    const rows = await db.tx(async (t) => {
      // families go on playing meanwhile: one moment for both sides of the comparison
      await t.script('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
      const batch = await t.query<{ id: string; state: PlayerState }>(
        'SELECT id, state FROM players WHERE id > $1 ORDER BY id LIMIT $2',
        [last, BATCH],
      );
      const found: Mismatch[] = [];
      for (const { id, state } of batch)
        for (const difference of await compareLedger(t, id, state)) found.push({ playerId: id, ...difference });
      return { ids: batch.map((r) => r.id), found };
    });
    mismatches.push(...rows.found);
    players += rows.ids.length;
    if (rows.ids.length < BATCH) return { players, mismatches };
    last = rows.ids.at(-1)!;
  }
}

export const reconcile: CliCommand = {
  name: 'reconcile',
  about: 'Compares the ledger with what all players own. Ends with 1 when something differs.',
  async run(_, { config, say, complain }) {
    const { players, mismatches } = await withDb(config(), findMismatches);
    for (const { playerId, currency, ledger, state } of mismatches)
      complain(`${playerId}  ${currency}: ${ledger} in the ledger, ${state} owned`);
    const wrong = new Set(mismatches.map((m) => m.playerId)).size;
    if (wrong) complain(`${wrong} of ${players} players do not add up`);
    else say(`${players} players checked, everything adds up`);
    return wrong ? 1 : 0;
  },
};
