/**
 * A fresh, migrated database for one test file. Normally the embedded one in memory; with
 * TEST_DATABASE_URL=postgres://user@host/postgres the same tests run on a real server.
 */
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { projectRoot } from '../../src/config.ts';
import type { Db } from '../../src/db/index.ts';
import { createDb } from '../../src/db/client.ts';
import { embeddedDriver } from '../../src/db/embedded.ts';
import { migrate, readMigrations } from '../../src/db/migrate.ts';
import { postgresDriver } from '../../src/db/postgres.ts';
import { sha256Hex } from '../../src/lib/crypto.ts';

/** Creating a database takes seconds, copying one a fraction of it. The copy is kept until a migration changes. */
async function template(): Promise<Blob> {
  const version = readFileSync(join(projectRoot(), 'node_modules/@electric-sql/pglite/package.json'), 'utf8');
  const key = sha256Hex([version, ...readMigrations().map((m) => m.checksum)].join('\n')).slice(0, 16);
  const folder = join(projectRoot(), 'node_modules/.cache/game-server');
  const file = join(folder, `test-db-${key}.tar`);
  if (!existsSync(file)) {
    const driver = await embeddedDriver();
    const db = createDb(driver);
    await migrate(db, 0);
    const dump = Buffer.from(await (await driver.raw.dumpDataDir('none')).arrayBuffer());
    await db.close();
    mkdirSync(folder, { recursive: true });
    // several test files may do this at the same time: the last rename wins
    const temporary = `${file}.${process.pid}`;
    writeFileSync(temporary, dump);
    renameSync(temporary, file);
  }
  return new Blob([new Uint8Array(readFileSync(file))]);
}

export async function testDb(): Promise<Db> {
  const server = process.env.TEST_DATABASE_URL;
  if (!server) return createDb(await embeddedDriver({ template: await template() }));
  const name = `game_test_${randomBytes(6).toString('hex')}`;
  const admin = createDb(postgresDriver({ url: server, max: 1 }));
  await admin.query(`CREATE DATABASE ${name}`);
  const url = new URL(server);
  url.pathname = `/${name}`;
  const db = createDb(postgresDriver({ url: url.href, max: 20 }));
  await migrate(db, 0);
  return {
    ...db,
    async close() {
      await db.close();
      await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
      await admin.close();
    },
  };
}
