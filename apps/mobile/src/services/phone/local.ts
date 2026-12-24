/**
 * Game state and command queue in SQLite. An iPhone copies this database into the backup of its owner (Android copies
 * nothing, see plugins/backup-rules.ts), so nothing that tells a place may be stored here: region packs go to the cache
 * folder, which no backup touches.
 */
import { Directory, File, Paths } from 'expo-file-system';
import type { SQLiteDatabase } from 'expo-sqlite';
import { openDatabaseAsync } from 'expo-sqlite';
import type { LocalStorage } from '../../contracts/services.ts';
import { isPlaceKey } from '../shared/keys.ts';

const DATABASE = 'game.db';

let database: Promise<SQLiteDatabase> | null = null;
const open = (): Promise<SQLiteDatabase> => {
  database ??= openDatabaseAsync(DATABASE)
    .then(async (db) => {
      await db.execAsync(
        'PRAGMA journal_mode = WAL; CREATE TABLE IF NOT EXISTS items (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL) WITHOUT ROWID;',
      );
      return db;
    })
    .catch((error) => {
      // the next call tries again instead of failing forever
      database = null;
      throw error;
    });
  return database;
};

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
    const row = await (await open()).getFirstAsync<{ value: string }>('SELECT value FROM items WHERE key = ?', key);
    return row ? parse<T>(row.value) : null;
  },
  async set(key, value) {
    const text = JSON.stringify(value);
    if (isPlaceKey(key)) return placeFile(key).write(text);
    await (await open()).runAsync(
      'INSERT INTO items (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
      key,
      text,
    );
  },
  async remove(key) {
    if (isPlaceKey(key)) {
      const file = placeFile(key);
      if (file.exists) file.delete();
      return;
    }
    await (await open()).runAsync('DELETE FROM items WHERE key = ?', key);
  },
};
