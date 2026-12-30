/** The database of the phone, with real files of SQLite. Damage in the middle of a file is rare, but whoever has it must not lose the game to a page that says "Again?" for ever. */
import { closeSync, mkdtempSync, openSync, readdirSync, rmSync, truncateSync, writeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LocalStorage } from '../src/contracts/services.ts';
import { INSTALLED, SECURE } from '../src/services/shared/keys.ts';
import { emptyVaultOfFreshInstallation } from '../src/state/fresh-installation.ts';
import { MemorySecure } from './support/memory.ts';

const phone = vi.hoisted(() => ({
  folder: '',
  /** What SQLite says next, instead of doing it. */
  trouble: null as string | null,
  closeAll: (): void => {},
}));
vi.mock('expo-file-system', () => ({}));
vi.mock('expo-sqlite', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const open = new Set<InstanceType<typeof DatabaseSync>>();
  phone.closeAll = () => {
    for (const db of open) db.close();
    open.clear();
  };
  /** Both phones put the number in front of the words of SQLite, inside of a sentence of their own. */
  async function told<T>(job: () => T): Promise<T> {
    try {
      if (phone.trouble) throw Object.assign(new Error('told by the test'), { errcode: phone.trouble });
      return job();
    } catch (error) {
      const { errcode, message } = error as Error & { errcode?: number };
      throw new Error(`The call has been rejected.\n→ Caused by: Error code ${errcode}: ${message}`);
    }
  }
  return {
    async openDatabaseAsync(name: string) {
      const db = new DatabaseSync(join(phone.folder, name));
      open.add(db);
      return {
        execAsync: (sql: string) => told(() => db.exec(sql)),
        getAllAsync: (sql: string) => told(() => db.prepare(sql).all()),
        getFirstAsync: (sql: string, key: string) => told(() => db.prepare(sql).get(key) ?? null),
        runAsync: (sql: string, ...values: string[]) => told(() => db.prepare(sql).run(...values)),
        async closeAsync() {
          open.delete(db);
          db.close();
        },
      };
    },
    async deleteDatabaseAsync(name: string) {
      if (open.size) throw new Error('Database is currently open');
      for (const file of readdirSync(phone.folder)) if (file.startsWith(name)) rmSync(join(phone.folder, file));
    },
  };
});

/** The app is opened again. */
async function start(): Promise<LocalStorage> {
  phone.closeAll();
  vi.resetModules();
  return (await import('../src/services/phone/local.ts')).local;
}
const file = (): string => join(phone.folder, 'game.db');
function spoil(at: number, bytes: number): void {
  const disk = openSync(file(), 'r+');
  writeSync(disk, Buffer.alloc(bytes, 0xa7), 0, bytes, at);
  closeSync(disk);
}
/** As long as the save of somebody who has played for a month. */
const GAME = { friends: 'Dozibel, '.repeat(8_000) };

let local: LocalStorage;
beforeEach(async () => {
  phone.folder = mkdtempSync(join(tmpdir(), 'game-'));
  phone.trouble = null;
  local = await start();
  await local.set(INSTALLED, true);
  await local.set('settings', { music: 0.2 });
  await local.set('game', GAME);
});
afterEach(() => {
  phone.closeAll();
  for (const name of readdirSync(phone.folder)) rmSync(join(phone.folder, name));
  rmSync(phone.folder, { recursive: true });
});

it('keeps what was written over a new start', async () => {
  local = await start();
  expect(await local.get('game')).toEqual(GAME);
  await local.remove('game');
  expect(await local.get('game')).toBeNull();
  expect(await local.get('settings')).toEqual({ music: 0.2 });
});

describe('a damaged file', () => {
  const damages: [string, () => void][] = [
    ['that is no database any more', () => spoil(0, 512)],
    ['whose first page is spoiled behind its head', () => spoil(100, 3_000)],
    ['that was cut off in the middle', () => truncateSync(file(), 9_000)],
  ];

  it.each(damages)('%s costs what is in it, but neither the app nor the vault', async (_, damage) => {
    phone.closeAll();
    damage();
    local = await start();
    const vault = new MemorySecure();
    await vault.set(SECURE.session, 'the family');
    await vault.set(SECURE.globe, 'home');
    await emptyVaultOfFreshInstallation(local, vault);
    expect([...vault.items.keys()]).toEqual([SECURE.session, SECURE.globe]);
    // and the game goes on
    await local.set('game', GAME);
    local = await start();
    expect(await local.get('game')).toEqual(GAME);
  });

  it('gives back whatever can still be read', async () => {
    phone.closeAll();
    // the long text of the game lies on pages of its own
    spoil(5 * 4096, 4096);
    local = await start();
    expect(await local.get('game')).toBeNull();
    expect(await local.get('settings')).toEqual({ music: 0.2 });
    expect(await local.get(INSTALLED)).toBe(true);
  });

  it('is replaced once, however many ask for something in the same moment', async () => {
    phone.closeAll();
    spoil(0, 512);
    local = await start();
    const answers = await Promise.all([local.get('settings'), local.set('game', GAME), local.get(INSTALLED)]);
    expect(answers).toEqual([null, undefined, true]);
    expect(await local.get('game')).toEqual(GAME);
  });
});

it.each([
  ['a full phone', 13],
  ['a disk that does not answer', 10],
])('%s is no damage: nothing is thrown away', async (_, code) => {
  local = await start();
  phone.trouble = String(code);
  await expect(local.get('game')).rejects.toThrow(`Error code ${code}`);
  phone.trouble = null;
  expect(await local.get('game')).toEqual(GAME);
});
