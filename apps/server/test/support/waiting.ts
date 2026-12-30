/** The very same moment on purpose: a transaction stays open until somebody really waits for it. No sleep, no luck. */
import type { Db, Queryable } from '../../src/db/index.ts';

/** The first one who comes to a locked row waits for the transaction that holds it, every other one for the row. */
const WAITING = `SELECT count(*)::INT AS n FROM pg_locks WHERE NOT granted AND (transactionid = pg_current_xact_id()::xid
  OR database = (SELECT oid FROM pg_database WHERE datname = current_database()))`;

/**
 * Comes back as soon as so many others wait for this transaction. The embedded database has one connection: there
 * nobody ever waits, because everything happens one after the other.
 */
export async function untilOthersWait(db: Db, t: Queryable, count = 1): Promise<void> {
  if (db.kind === 'embedded') return;
  for (let tries = 0; tries < 800; tries++) {
    const [row] = await t.query<{ n: number }>(WAITING);
    if (row!.n >= count) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error('Nobody waits for this transaction');
}

/**
 * How often two transactions wait for each other from now on: only then does `tx` begin its work a second time, see
 * db/client.ts. The function that comes back ends the watch and says the number.
 */
export function watchCircles(db: Db): () => number {
  const { tx } = db;
  let circles = 0;
  db.tx = (work) => {
    let runs = 0;
    return tx((t) => {
      if (runs++) circles++;
      return work(t);
    });
  };
  return () => {
    db.tx = tx;
    return circles;
  };
}

/** Starts `work` after a change of the database, and commits the change when so many requests of `work` wait for it. */
export async function whileChanging(
  db: Db,
  [sql, params]: [sql: string, params: readonly unknown[]],
  work: () => Promise<unknown>,
  waiting = 1,
): Promise<void> {
  let written = (): void => {};
  const isWritten = new Promise<void>((resolve) => {
    written = resolve;
  });
  const change = db.tx(async (t) => {
    await t.query(sql, params);
    written();
    await untilOthersWait(db, t, waiting);
  });
  // a mistake in the change itself ends the test at once instead of never
  await Promise.race([isWritten, change]);
  await Promise.all([change, work()]);
}
