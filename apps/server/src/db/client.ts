/**
 * The database behind one small interface: query, tx, listen, notify. Two drivers speak it, PostgreSQL
 * (postgres.ts) and the embedded PGlite (embedded.ts), so SQL is written once.
 *
 * Conventions: times are epoch milliseconds (BIGINT), days are 'YYYY-MM-DD' (DATE), JSON goes in through json().
 */
import { AsyncLocalStorage } from 'node:async_hooks';

/** The rows of a result. count also works for UPDATE and DELETE without RETURNING. */
export type Rows<T> = T[] & { count: number };

export interface Queryable {
  query<T = Record<string, unknown>>(sql: string, params?: readonly unknown[]): Promise<Rows<T>>;
}

export interface Tx extends Queryable {
  /** Reaches every process that listens, but only when the transaction is committed. */
  notify(channel: string, payload: unknown): Promise<void>;
  /** Runs once after the commit, never after a rollback. For mails and other things that cannot be undone. */
  afterCommit(work: () => void): void;
  /** Several statements without parameters. Only for migrations. */
  script(sql: string): Promise<void>;
}

export interface Db extends Queryable {
  readonly kind: 'postgres' | 'embedded';
  /**
   * Runs work in one transaction. It may run again after a deadlock, so it must change nothing outside the
   * database; use afterCommit() for that. Inside, use only the handle `t`: this.query() would throw.
   */
  tx<T>(work: (t: Tx) => Promise<T>): Promise<T>;
  notify(channel: string, payload: unknown): Promise<void>;
  /** onResume is called when messages may have been lost because the connection was down. */
  listen(channel: string, onMessage: (payload: unknown) => void, onResume?: () => void): Promise<() => Promise<void>>;
  close(): Promise<void>;
}

/** Value for a JSONB parameter. Plain arrays would otherwise become PostgreSQL arrays. */
export const json = (value: unknown): string => JSON.stringify(value);

/** What a driver has to offer. */
export interface Driver {
  readonly kind: Db['kind'];
  query(sql: string, params: readonly unknown[]): Promise<Rows<unknown>>;
  /** One attempt: BEGIN, work, COMMIT or ROLLBACK. */
  transaction<T>(work: (t: Pick<Tx, 'query' | 'script'>) => Promise<T>): Promise<T>;
  listen(channel: string, onMessage: (payload: string) => void, onResume: () => void): Promise<() => Promise<void>>;
  close(): Promise<void>;
}

/** count is not enumerable, so that the rows still look like a plain list to loops and comparisons. */
export const toRows = <T>(rows: T[], count: number): Rows<T> =>
  Object.defineProperty(rows, 'count', { value: count }) as Rows<T>;

const NOTIFY = 'SELECT pg_notify($1, $2)';
/** Deadlock and serialization failure: nothing was written, trying again is safe. */
const TRY_AGAIN = new Set(['40P01', '40001']);

export const sqlState = (error: unknown): string | undefined => {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code) ? code : undefined;
};
export const isUniqueViolation = (error: unknown, constraint?: string): boolean =>
  sqlState(error) === '23505' && (!constraint || (error as { constraint?: string }).constraint === constraint);

export function createDb(driver: Driver): Db {
  // the embedded database has one connection: a query beside an open transaction would wait for ever
  const open = new AsyncLocalStorage<true>();
  const outside = (): void => {
    if (open.getStore()) throw new Error('A transaction is open here. Use its handle instead of the database');
  };

  const attempt = async <T>(work: (t: Tx) => Promise<T>): Promise<{ result: T; later: Array<() => void> }> => {
    const later: Array<() => void> = [];
    const result = await open.run(true, () =>
      driver.transaction((inner) =>
        work({
          query: inner.query,
          script: inner.script,
          notify: async (channel, payload) => void (await inner.query(NOTIFY, [channel, json(payload)])),
          afterCommit: (task) => void later.push(task),
        }),
      ),
    );
    return { result, later };
  };

  return {
    kind: driver.kind,
    async query<T>(sql: string, params: readonly unknown[] = []) {
      outside();
      return (await driver.query(sql, params)) as Rows<T>;
    },
    async tx(work) {
      outside();
      for (let tries = 1; ; tries++) {
        try {
          const { result, later } = await attempt(work);
          for (const task of later) task();
          return result;
        } catch (error) {
          if (tries >= 4 || !TRY_AGAIN.has(sqlState(error) ?? '')) throw error;
          await new Promise((resolve) => setTimeout(resolve, 10 * tries + Math.random() * 40));
        }
      }
    },
    async notify(channel, payload) {
      outside();
      await driver.query(NOTIFY, [channel, json(payload)]);
    },
    async listen(channel, onMessage, onResume = () => {}) {
      if (!/^[a-z_]{1,40}$/.test(channel)) throw new Error('Channel names are lower-case letters');
      // the embedded database calls back in the middle of the transaction that sent the message
      return driver.listen(
        channel,
        (text) => open.exit(() => onMessage(text ? JSON.parse(text) : null)),
        () => open.exit(onResume),
      );
    },
    close: () => driver.close(),
  };
}
