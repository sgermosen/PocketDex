/**
 * Game state and command queue in SQLite. An iPhone copies this database into the backup of its owner (Android copies
 * nothing, see plugins/backup-rules.ts), so nothing that tells a place may be stored here: region packs go to the cache
 * folder, which no backup touches.
 */
import { Directory, File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';
import { deleteDatabaseAsync, openDatabaseAsync } from 'expo-sqlite';
import type { LocalStorage } from '../../contracts/services.ts';
import { INSTALLED, isPlaceKey } from '../shared/keys.ts';

const DATABASE = 'game.db';
const SHAPE =
  'PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS items (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL) WITHOUT ROWID;';
const READ = 'SELECT value FROM items WHERE key = ?';
const WRITE = 'INSERT INTO items (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value';

/** SQLite itself says that the file is damaged (11) or no database at all (26). A phone that is full or busy has other numbers, and its file is well. */
const isDamaged = (error: unknown): boolean => /Error code (11|26):/.test(String(error));

let database: Promise<SQLiteDatabase> | null = null;
function use(opening: Promise<SQLiteDatabase>): Promise<SQLiteDatabase> {
  database = opening.catch((error) => {
    // the next call tries again instead of failing forever
    database = null;
    throw error;
  });
  return database;
}
async function open(): Promise<SQLiteDatabase> {
  const db = await openDatabaseAsync(DATABASE);
  try {
    await db.execAsync(SHAPE);
    return db;
  } catch (error) {
    if (!isDamaged(error)) throw error;
    return renew(db);
  }
}

/**
 * Moves whatever can still be read into a new file. Otherwise every start would end at the damaged one, until somebody deletes the app. This is no new
 * installation, and the new file says so first of all: the vault with the login and the place of the globe has to survive.
 */
async function renew(damaged: SQLiteDatabase): Promise<SQLiteDatabase> {
  const saved = [{ key: INSTALLED, value: 'true' }];
  const keys = await damaged.getAllAsync<{ key: string }>('SELECT key FROM items').catch(() => []);
  for (const { key } of keys) {
    const row = await damaged.getFirstAsync<{ value: string }>(READ, key).catch(() => null);
    if (row) saved.push({ key, value: row.value });
  }
  await damaged.closeAsync();
  await deleteDatabaseAsync(DATABASE);
  const db = await openDatabaseAsync(DATABASE);
  await db.execAsync(SHAPE);
  for (const { key, value } of saved) await db.runAsync(WRITE, key, value);
  return db;
}

const replaced = new WeakSet<SQLiteDatabase>();
/** Most damage shows only when somebody comes to that page of the file. */
async function run<T>(job: (db: SQLiteDatabase) => Promise<T>): Promise<T> {
  const db = await (database ?? use(open()));
  try {
    return await job(db);
  } catch (error) {
    // somebody else has met the damage a moment before
    if (replaced.has(db)) return job(await (database ?? use(open())));
    if (!isDamaged(error)) throw error;
    replaced.add(db);
    return job(await use(renew(db)));
  }
}

const places = (): Directory => {
  const folder = new Directory(Paths.cache, 'places');
  folder.create({ intermediates: true, idempotent: true });
  return folder;
};
const placeFile = (key: string): File => new File(places(), `${key.replace(/[^a-z0-9]+/gi, '-')}.json`);

function parse<T>(text: string): T | null {
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export const local: LocalStorage = {
  async get<T>(key: string): Promise<T | null> {
    if (isPlaceKey(key)) {
      const file = placeFile(key);
      return file.exists ? parse<T>(await file.text()) : null;
    }
    const row = await run((db) => db.getFirstAsync<{ value: string }>(READ, key));
    return row ? parse<T>(row.value) : null;
  },
  async set(key, value) {
    const text = JSON.stringify(value);
    if (isPlaceKey(key)) return placeFile(key).write(text);
    await run((db) => db.runAsync(WRITE, key, text));
  },
  async remove(key) {
    if (isPlaceKey(key)) {
      const file = placeFile(key);
      if (file.exists) file.delete();
      return;
    }
    await run((db) => db.runAsync('DELETE FROM items WHERE key = ?', key));
  },
};
