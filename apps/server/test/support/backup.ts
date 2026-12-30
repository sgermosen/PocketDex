/**
 * A backup in small: a second database as it is after a restore, and then `forget` of infra/backup, with its own SQL.
 * The programs of PostgreSQL are not needed, so it also works with the embedded database.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { projectRoot } from '../../src/config.ts';
import type { Db, Tx } from '../../src/db/index.ts';
import { testDb } from './db.ts';

const read = (file: string): string => readFileSync(join(projectRoot(), 'infra/backup', file), 'utf8');

/** Everything that is in the database now, in a new one. Values that live for minutes stay behind, as in a real backup. */
export async function restoredCopy(live: Db): Promise<Db> {
  const tables = await live.query<{ name: string; columns: string; counted: string | null }>(
    `SELECT c.relname AS name,
            string_agg(quote_ident(a.attname), ', ' ORDER BY a.attnum) FILTER (WHERE a.attgenerated = '') AS columns,
            min(a.attname) FILTER (WHERE a.attidentity <> '') AS counted
     FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
     WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r' AND c.relpersistence = 'p'
     GROUP BY c.relname ORDER BY c.relname`,
  );
  const restored = await testDb();
  await restored.tx(async (t) => {
    // neither foreign keys nor guards, as in a restore
    await t.query('SET LOCAL session_replication_role = replica');
    for (const { name, columns, counted } of tables) {
      const [all] = await live.query<{ rows: string }>(
        `SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]')::TEXT AS rows FROM ${name} t`,
      );
      await t.query(`DELETE FROM ${name}`);
      await t.query(
        `INSERT INTO ${name} (${columns}) OVERRIDING SYSTEM VALUE
         SELECT ${columns} FROM jsonb_populate_recordset(NULL::${name}, $1::JSONB)`,
        [all!.rows],
      );
      if (counted)
        await t.query(
          `SELECT setval(pg_get_serial_sequence('${name}', '${counted}'), (SELECT coalesce(max(${counted}), 0) + 1 FROM ${name}))`,
        );
    }
  });
  return restored;
}

/** The lines `take TABLE COLUMNS SELECT` in backup.sh: what it asks the live database for. */
function questions(): Array<{ table: string; columns: string; rows: string }> {
  const lines = read('backup.sh').matchAll(/^ +take (\w+) '([^']+)' (?:\\\n +)?(?:'([^']+)'|"([^"]+)")$/gm);
  return [...lines].map(([, table, columns, one, two]) => ({ table: table!, columns: columns!, rows: (one ?? two)! }));
}

/** forget.sql with the four words of psql that it uses. Gives back what a person reads. */
async function play(t: Tx): Promise<string> {
  const values: Record<string, unknown> = {};
  const said: string[] = [];
  let statement = '';
  for (const line of read('forget.sql').split('\n')) {
    if (line.startsWith('--')) continue;
    if (line.startsWith('\\echo ')) {
      said.push(line.slice(6).replace(/:(\w+)/g, (_, name: string) => String(values[name])));
      continue;
    }
    statement += `${line}\n`;
    const end = /(;| \\gset| \\g \/dev\/null)$/.exec(line)?.[1];
    if (!end) continue;
    const [row] = await t.query(statement.slice(0, -end.length - 1));
    if (end.endsWith('gset')) Object.assign(values, row);
    statement = '';
  }
  if (statement.trim()) throw new Error(`forget.sql ends in the middle of: ${statement}`);
  return said.join('\n');
}

/** `backup forget NEW_DB yes`, or without the yes. */
export async function forget(live: Db, restored: Db, sure: boolean): Promise<string> {
  const known: Array<ReturnType<typeof questions>[0] & { all: string }> = [];
  for (const question of questions()) {
    // COPY only knows the order of the columns, not their names
    const names = question.columns.split(',').map((column) => column.trim().split(' ')[0]);
    const [row] = await live.query<{ rows: string }>(
      `SELECT coalesce(jsonb_agg(to_jsonb(t)), '[]')::TEXT AS rows FROM (${question.rows}) t (${names.join(', ')})`,
    );
    known.push({ ...question, all: row!.rows });
  }
  if (!known.length) throw new Error('backup.sh asks the live database for nothing');
  let said = '';
  const noYes = new Error('ROLLBACK');
  try {
    await restored.tx(async (t) => {
      for (const { table, columns, all } of known) {
        await t.query(`CREATE TEMP TABLE ${table} (${columns}) ON COMMIT DROP`);
        await t.query(`INSERT INTO ${table} SELECT * FROM jsonb_populate_recordset(NULL::${table}, $1::JSONB)`, [all]);
      }
      said = await play(t);
      if (!sure) throw noYes;
    });
  } catch (error) {
    if (error !== noYes) throw error;
  }
  return said;
}
