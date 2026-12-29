/**
 * Seals everything again that was sealed with an older data key. When it reports 0 rows left, the old key can be
 * taken out of DATA_KEYS. Look-up hashes and password peppers are not touched by this.
 */
import type { Base } from '../services/base.ts';

/** An encrypted column. The context has to be the one that the service uses. */
export interface SealedColumn {
  table: string;
  /** Column with the key of the row. */
  id: string;
  column: string;
  context: (id: string) => string;
}

export const SEALED_COLUMNS: readonly SealedColumn[] = [
  { table: 'families', id: 'id', column: 'name_enc', context: (id) => `family:${id}` },
  { table: 'accounts', id: 'player_id', column: 'email_enc', context: (id) => `email:${id}` },
  { table: 'sessions', id: 'id', column: 'secret_enc', context: (id) => `session:${id}` },
  { table: 'orders', id: 'id', column: 'receipt_enc', context: (id) => `receipt:${id}` },
  { table: 'mails', id: 'id', column: 'sealed', context: (id) => `mail:${id}` },
  { table: 'staff', id: 'id', column: 'email_enc', context: (id) => `staff-email:${id}` },
  { table: 'staff', id: 'id', column: 'otp_enc', context: (id) => `staff-otp:${id}` },
  { table: 'staff', id: 'id', column: 'otp_new_enc', context: (id) => `staff-new-otp:${id}` },
  { table: 'staff_sessions', id: 'id', column: 'secret_enc', context: (id) => `staff-session:${id}` },
];
const BATCH = 500;

export async function sealAgain({ db, vault }: Base, columns: readonly SealedColumn[]): Promise<string> {
  let done = 0;
  let left = 0;
  for (const { table, id, column, context } of columns) {
    const rows = await db.query<{ id: string; sealed: string }>(
      `SELECT ${id} AS id, ${column} AS sealed FROM ${table} WHERE ${column} IS NOT NULL AND split_part(${column}, '.', 1) <> $1 LIMIT ${BATCH}`,
      [vault.newestId],
    );
    for (const row of rows) {
      const fresh = vault.seal(vault.open(row.sealed, context(row.id)), context(row.id));
      // only when nobody else has changed it in the meantime
      await db.query(`UPDATE ${table} SET ${column} = $2 WHERE ${id} = $1 AND ${column} = $3`, [
        row.id,
        fresh,
        row.sealed,
      ]);
      done++;
    }
    if (rows.length === BATCH) left++;
  }
  return left
    ? `${done} rows sealed with the new key, more are waiting`
    : `${done} rows sealed with the new key, 0 left`;
}
