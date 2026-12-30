/** Driver for a real PostgreSQL server, with a connection pool and one extra connection that listens. */
import pg from 'pg';
import type { Driver } from './client.ts';
import { toRows } from './client.ts';

/** BIGINT and NUMERIC as numbers (all of ours are below 2^53), DATE as plain text. */
const parsers: Record<number, (text: string) => unknown> = { 20: Number, 1700: Number, 1082: (text) => text };
const types: pg.CustomTypesConfig = {
  getTypeParser: ((oid: number, format?: 'text' | 'binary') =>
    parsers[oid] ?? pg.types.getTypeParser(oid, format as 'text')) as pg.CustomTypesConfig['getTypeParser'],
};

export interface PostgresOptions {
  url: string;
  max?: number;
  onError?: (error: Error) => void;
}

export function postgresDriver({ url, max = 10, onError = () => {} }: PostgresOptions): Driver {
  const connection = { connectionString: url, types, application_name: 'game-server' };
  const pool = new pg.Pool({
    ...connection,
    max,
    connectionTimeoutMillis: 10_000,
    // a request that waits this long has been given up by the phone anyway
    statement_timeout: 20_000,
    lock_timeout: 10_000,
    idle_in_transaction_session_timeout: 30_000,
  });
  pool.on('error', onError);

  const run = async (target: pg.Pool | pg.PoolClient, sql: string, params: readonly unknown[]) => {
    const r = await target.query<Record<string, unknown>>(sql, params as unknown[]);
    return toRows<unknown>(r.rows, r.rowCount ?? r.rows.length);
  };

  // ------------------------------------------------------------- listening
  const channels = new Map<string, Set<{ onMessage: (text: string) => void; onResume: () => void }>>();
  let listener: pg.Client | null = null;
  let closing = false;

  const startListener = async (): Promise<pg.Client> => {
    const client = new pg.Client({ ...connection, keepAlive: true });
    client.on('notification', (m) => {
      for (const c of channels.get(m.channel) ?? []) c.onMessage(m.payload ?? '');
    });
    client.on('error', (error) => {
      onError(error);
      if (listener === client) {
        listener = null;
        void client.end().catch(() => {});
        void reconnect(500);
      }
    });
    await client.connect();
    for (const channel of channels.keys()) await client.query(`LISTEN ${channel}`);
    return client;
  };
  const reconnect = async (delay: number): Promise<void> => {
    await new Promise((resolve) => setTimeout(resolve, delay).unref());
    if (closing || listener || !channels.size) return;
    try {
      listener = await startListener();
      for (const set of channels.values()) for (const c of set) c.onResume();
    } catch (error) {
      onError(error as Error);
      void reconnect(Math.min(delay * 2, 30_000));
    }
  };

  return {
    kind: 'postgres',
    query: (sql, params) => run(pool, sql, params),
    async transaction(work) {
      const client = await pool.connect();
      let broken: Error | undefined;
      // the pool listens to connections that rest. One that breaks in the middle of our work would end the whole process
      client.on('error', onError);
      try {
        await client.query('BEGIN');
        const result = await work({
          query: async <T>(sql: string, params: readonly unknown[] = []) =>
            (await run(client, sql, params)) as never as ReturnType<typeof toRows<T>>,
          script: async (sql) => void (await client.query(sql)),
        });
        await client.query('COMMIT');
        return result;
      } catch (error) {
        await client.query('ROLLBACK').catch((e: Error) => {
          broken = e;
        });
        throw error;
      } finally {
        client.off('error', onError);
        client.release(broken);
      }
    },
    async listen(channel, onMessage, onResume) {
      const entry = { onMessage, onResume };
      const known = channels.get(channel);
      if (known) known.add(entry);
      else channels.set(channel, new Set([entry]));
      if (!listener) listener = await startListener();
      else if (!known) await listener.query(`LISTEN ${channel}`);
      return async () => {
        const set = channels.get(channel);
        set?.delete(entry);
        if (set?.size === 0) {
          channels.delete(channel);
          await listener?.query(`UNLISTEN ${channel}`);
        }
      };
    },
    async close() {
      closing = true;
      await listener?.end().catch(() => {});
      await pool.end();
    },
  };
}
