/** Two things in the very same moment, without luck: the second one begins while the first one is only half written. */
import type { Db } from '../../src/db/index.ts';

/**
 * Starts `work` between a change of the database and its commit. A real PostgreSQL lets `work` run into the locked row;
 * the embedded database has one connection, so there `work` begins after the commit.
 */
export async function duringChange(
  db: Db,
  [sql, params]: [sql: string, params: readonly unknown[]],
  work: () => Promise<unknown>,
): Promise<void> {
  let written = (): void => {};
  let commit = (): void => {};
  const isWritten = new Promise<void>((resolve) => {
    written = resolve;
  });
  const mayCommit = new Promise<void>((resolve) => {
    commit = resolve;
  });
  const change = db.tx(async (t) => {
    await t.query(sql, params);
    written();
    await mayCommit;
  });
  // a mistake in the change itself ends the test at once instead of never
  await Promise.race([isWritten, change]);
  const running = work();
  // long enough to arrive at the row
  await new Promise((resolve) => setTimeout(resolve, 300));
  commit();
  await Promise.all([change, running]);
}
