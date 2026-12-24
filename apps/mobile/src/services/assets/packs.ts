/**
 * Creatures of later globes and festivals arrive as signed packs. A pack is used only when every file is there and has
 * the hash of the signed list. Files are stored under their hash: what is already on the phone is never loaded again,
 * a broken download continues where it stopped, and the old version stays in use until the new one is complete.
 */
import type { AssetFile, AssetManifest, AssetPack } from '@game/core';
import type { LocalStorage, Unsubscribe } from '../../contracts/services.ts';
import { createListeners } from '../shared/listeners.ts';
import { AssetError } from './manifest.ts';

export interface Download {
  url: string;
  headers?: Record<string, string>;
}
/** Where the bytes live. The phone uses files, the harness uses memory. */
export interface PackFiles {
  /** Complete and checked file with this name. */
  has(name: string, bytes: number): boolean;
  /** Loads into a temporary file, replacing an earlier attempt. */
  load(from: Download, name: string): Promise<void>;
  /** SHA-256 of the temporary file, lowercase hex. */
  hash(name: string): Promise<string>;
  /** The temporary file becomes the real one in a single step. */
  keep(name: string): Promise<void>;
  /** Throws the temporary file away. */
  discard(name: string): void;
  remove(name: string): void;
  list(): string[];
  uri(name: string): string;
  /** Free bytes on the phone. */
  space(): number;
}
export interface PackDeps {
  files: PackFiles;
  local: LocalStorage;
  /** Checked list of packs. */
  manifest(): Promise<AssetManifest>;
  /** Throws an AssetError when the file cannot be asked for at the moment. */
  download(file: AssetFile): Download;
}
export type AssetKind = 'model' | 'image' | 'sound' | 'info';
export interface ModelInfo {
  height: number;
  clips: Record<string, number>;
}
export interface Packs {
  /** Reads what is on the phone. */
  open(): Promise<void>;
  state(id: string): { state: 'missing' | 'loading' | 'ready'; progress: number };
  ensure(id: string): Promise<void>;
  find(kind: AssetKind, id: string): string | null;
  onChange(listener: () => void): Unsubscribe;
}

/** path -> name of the stored file */
type Installed = Record<string, { version: string; files: Record<string, string>; bytes: Record<string, number> }>;
const KEY = 'packs';
const PARALLEL = 4;
/** Never fill a family's phone to the last byte. */
const RESERVE = 50 * 1024 * 1024;

const KINDS: Record<string, AssetKind> = { glb: 'model', webp: 'image', png: 'image', json: 'info' };
/** 'images/fortling.mist.webp' -> image 'fortling.mist' */
export function describePath(path: string): { kind: AssetKind; id: string; ending: string } {
  const name = path.slice(path.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  const ending = name.slice(dot + 1).toLowerCase();
  return { kind: KINDS[ending] ?? 'sound', id: name.slice(0, dot), ending };
}
const storedName = (file: AssetFile): string => `${file.sha256}.${describePath(file.path).ending}`;

export function createPacks({ files, local, manifest, download }: PackDeps): Packs {
  const changes = createListeners<[]>();
  const running = new Map<string, Promise<void>>();
  const progress = new Map<string, number>();
  let installed: Installed = {};
  let index = new Map<string, string>();

  function reindex(): void {
    index = new Map();
    for (const pack of Object.values(installed)) {
      for (const [path, name] of Object.entries(pack.files)) {
        const { kind, id } = describePath(path);
        index.set(`${kind}:${id}`, files.uri(name));
      }
    }
  }
  const complete = (pack: Installed[string]): boolean =>
    Object.entries(pack.files).every(([path, name]) => files.has(name, pack.bytes[path] ?? -1));

  async function install(pack: AssetPack, version: string): Promise<void> {
    const wanted = new Map(pack.files.map((f) => [storedName(f), f]));
    const missing = [...wanted].filter(([name, f]) => !files.has(name, f.bytes));
    const total = Math.max(1, pack.bytes || pack.files.reduce((sum, f) => sum + f.bytes, 0));
    const toLoad = missing.reduce((sum, [, f]) => sum + f.bytes, 0);
    if (toLoad + RESERVE > files.space()) throw new AssetError('space', 'There is not enough room on this phone');

    let loaded = total - toLoad;
    const report = (): void => {
      const next = Math.min(0.99, loaded / total);
      if (next - (progress.get(pack.id) ?? -1) < 0.01) return;
      progress.set(pack.id, next);
      changes.emit();
    };
    report();
    const queue = [...missing];
    const worker = async (): Promise<void> => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const [name, file] = next;
        await fetchFile(name, file);
        loaded += file.bytes;
        report();
      }
    };
    try {
      await Promise.all(Array.from({ length: Math.min(PARALLEL, missing.length) }, worker));
    } finally {
      // the first failure stops the other workers after their current file
      queue.length = 0;
    }

    installed = {
      ...installed,
      [pack.id]: {
        version,
        files: Object.fromEntries(pack.files.map((f) => [f.path, storedName(f)])),
        bytes: Object.fromEntries(pack.files.map((f) => [f.path, f.bytes])),
      },
    };
    await local.set(KEY, installed);
    reindex();
    tidy();
  }

  async function fetchFile(name: string, file: AssetFile): Promise<void> {
    const from = download(file);
    try {
      await files.load(from, name);
    } catch {
      throw new AssetError('network', `${file.path} could not be loaded`);
    }
    const hash = await files.hash(name);
    if (hash !== file.sha256) {
      files.discard(name);
      throw new AssetError('hash', `${file.path} is not the file that we signed`);
    }
    await files.keep(name);
  }

  /** Removes files that no installed pack needs. Files of running downloads stay for the next attempt. */
  function tidy(): void {
    if (running.size > 1) return;
    const used = new Set(Object.values(installed).flatMap((p) => Object.values(p.files)));
    for (const name of files.list()) if (!used.has(name)) files.remove(name);
  }

  async function ensure(id: string): Promise<void> {
    const have = installed[id];
    let list: AssetManifest;
    try {
      list = await manifest();
    } catch (error) {
      // without network the version on the phone is good enough
      if (have) return;
      throw error;
    }
    const pack = list.packs.find((p) => p.id === id);
    if (!pack) {
      if (have) return;
      throw new AssetError('unknownPack', `There is no pack ${id}`);
    }
    const same =
      have &&
      pack.files.length === Object.keys(have.files).length &&
      pack.files.every((f) => have.files[f.path] === storedName(f));
    if (same && complete(have)) return;
    await install(pack, list.version);
  }

  return {
    async open() {
      const saved = (await local.get<Installed>(KEY)) ?? {};
      // the system may have emptied the cache folder in the meantime
      installed = Object.fromEntries(Object.entries(saved).filter(([, pack]) => complete(pack)));
      reindex();
      changes.emit();
    },
    state(id) {
      if (installed[id]) return { state: 'ready', progress: 1 };
      return running.has(id)
        ? { state: 'loading', progress: progress.get(id) ?? 0 }
        : { state: 'missing', progress: 0 };
    },
    ensure(id) {
      let work = running.get(id);
      if (!work) {
        work = ensure(id).finally(() => {
          running.delete(id);
          progress.delete(id);
          changes.emit();
        });
        running.set(id, work);
        changes.emit();
      }
      return work;
    },
    find: (kind, id) => index.get(`${kind}:${id}`) ?? null,
    onChange: (listener) => changes.add(listener),
  };
}
