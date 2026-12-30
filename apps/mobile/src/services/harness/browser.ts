/** The parts of a pretend phone that only a browser needs: storage, files, touch and reminders. */
import { sha256 } from '@noble/hashes/sha2.js';
import { bytesToHex } from '@noble/hashes/utils.js';
import type {
  AssetSource,
  HapticsService,
  LocalStorage,
  NotificationService,
  SecureStorage,
} from '../../contracts/services.ts';
import type { PackFiles } from '../assets/packs.ts';
import { HEART_MS } from '../shared/timing.ts';
import { diary, write } from './diary.ts';
import { simulation } from './simulation.ts';

// ---------------------------------------------------------------- storage

const SECURE = 'secure:';
export const secure: SecureStorage = {
  get: async (key) => localStorage.getItem(SECURE + key),
  set: async (key, value) => localStorage.setItem(SECURE + key, value),
  remove: async (key) => localStorage.removeItem(SECURE + key),
};

const done = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('The browser database failed'));
  });
let database: Promise<IDBDatabase> | null = null;
function items(mode: IDBTransactionMode): Promise<IDBObjectStore> {
  database ??= (() => {
    const opening = indexedDB.open('game', 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore('items');
    return done(opening);
  })();
  return database.then((db) => db.transaction('items', mode).objectStore('items'));
}
export const local: LocalStorage = {
  // as text, so that exactly the same things survive as in SQLite on the phone
  async get<T>(key: string): Promise<T | null> {
    const text = await done((await items('readonly')).get(key));
    return typeof text === 'string' ? (JSON.parse(text) as T) : null;
  },
  async set(key, value) {
    await done((await items('readwrite')).put(JSON.stringify(value), key));
  },
  async remove(key) {
    await done((await items('readwrite')).delete(key));
  },
};

// ---------------------------------------------------------------- files

const loaded = new Map<string, Uint8Array>();
const kept = new Map<string, { bytes: number; uri: string }>();
const TYPES: Record<string, string> = {
  glb: 'model/gltf-binary',
  webp: 'image/webp',
  png: 'image/png',
  json: 'application/json',
};
const toUri = (bytes: Uint8Array, name: string): string =>
  URL.createObjectURL(
    new Blob([bytes as Uint8Array<ArrayBuffer>], {
      type: TYPES[name.slice(name.lastIndexOf('.') + 1)] ?? 'application/octet-stream',
    }),
  );

export const packFiles = (fetch: (url: string, init: RequestInit) => Promise<Response>): PackFiles => ({
  has: (name, bytes) => kept.get(name)?.bytes === bytes,
  async load(address, name) {
    const reply = await fetch(address, {});
    if (!reply.ok) throw new Error(`${reply.status}`);
    loaded.set(name, new Uint8Array(await reply.arrayBuffer()));
  },
  hash: async (name) => bytesToHex(sha256(loaded.get(name) ?? new Uint8Array())),
  async keep(name) {
    const bytes = loaded.get(name);
    if (!bytes) throw new Error(`${name} was not loaded`);
    loaded.delete(name);
    kept.set(name, { bytes: bytes.length, uri: toUri(bytes, name) });
  },
  discard: (name) => void loaded.delete(name),
  remove(name) {
    const file = kept.get(name);
    if (file) URL.revokeObjectURL(file.uri);
    kept.delete(name);
  },
  list: () => [...kept.keys()],
  uri: (name) => kept.get(name)?.uri ?? '',
  space: () => 1e12,
});

const made = new Map<string, string>();
export async function temporary(name: string, bytes: Uint8Array): Promise<AssetSource> {
  const old = made.get(name);
  const uri = toUri(bytes, name.includes('.') ? name : `${name}.glb`);
  made.set(name, uri);
  // the 3D engine may still be reading the previous version
  if (old) setTimeout(() => URL.revokeObjectURL(old), 10_000);
  return { uri };
}

export async function discard(name: string, keep: readonly string[] = []): Promise<void> {
  const start = name.endsWith('*') ? name.slice(0, -1) : null;
  for (const [one, uri] of made) {
    if (start === null ? one !== name : !one.startsWith(start) || keep.some((other) => one.startsWith(other))) continue;
    made.delete(one);
    URL.revokeObjectURL(uri);
  }
}

// ---------------------------------------------------------------- touch and reminders

/** The diary has only what a hand would have felt. */
let vibrates = true;
const felt = (what: string): void => {
  if (vibrates) write('haptics', what);
};
export const haptics: HapticsService = {
  enable(on) {
    vibrates = on;
  },
  play: felt,
  heartbeat(onBeat) {
    const beat = (): void => {
      felt('heartbeat');
      onBeat?.();
    };
    beat();
    const timer = setInterval(beat, HEART_MS.beat);
    return () => {
      clearInterval(timer);
      felt('heartbeat.end');
    };
  },
};

export const notifications: NotificationService = {
  ...simulation.notes,
  async schedule(note) {
    diary.notes = [...diary.notes.filter((n) => n.id !== note.id), note];
  },
  async cancel(id) {
    diary.notes = diary.notes.filter((n) => n.id !== id);
  },
};
