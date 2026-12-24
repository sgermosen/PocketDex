/**
 * Downloadable models, stickers and sounds. The build signs a list of files with a key that this server does not have;
 * the server only hands out the list and the files, found by their SHA-256. An empty folder is fine: the app then
 * plays with what is built in.
 *
 *   ASSETS_DIR/manifest.json   the exact text that was signed (AssetManifest)
 *   ASSETS_DIR/manifest.sig    { "signature": "<base64>", "keyId": "<name>" }
 *   ASSETS_DIR/<path>          the files, or files/<sha256>
 */
import { readFile, stat } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import type { AssetManifest, SignedManifest } from '@game/core';
import { z } from 'zod';
import type { Base } from './base.ts';

const EMPTY: SignedManifest = {
  payload: JSON.stringify({ version: 'none', createdAt: 0, packs: [] } satisfies AssetManifest),
  signature: '',
  keyId: 'none',
};

const signedSchema = z.object({ payload: z.string(), signature: z.string(), keyId: z.string().default('assets') });
const manifestSchema = z.object({
  version: z.string(),
  createdAt: z.number(),
  packs: z.array(
    z.object({
      id: z.string(),
      bytes: z.number(),
      files: z.array(
        z.object({ path: z.string(), sha256: z.string().regex(/^[0-9a-f]{64}$/), bytes: z.number().int().min(0) }),
      ),
    }),
  ),
}) satisfies z.ZodType<AssetManifest>;

export interface Shelf {
  signed: SignedManifest;
  manifest: AssetManifest;
  /** SHA-256 -> path below ASSETS_DIR. */
  files: ReadonlyMap<string, string>;
}

const readIfThere = (file: string): Promise<string | null> => readFile(file, 'utf8').catch(() => null);
const modified = async (file: string): Promise<number> => (await stat(file).catch(() => null))?.mtimeMs ?? 0;

export class Assets {
  private readonly base: Base;
  private readonly root: string;
  private shelf: { stamp: string; shelf: Shelf } | undefined;
  private loading: Promise<Shelf> | undefined;

  constructor(base: Base) {
    this.base = base;
    this.root = base.config.assetsDir;
  }

  /** Reads the folder again when a build has replaced the list. */
  open(): Promise<Shelf> {
    this.loading ??= this.load().finally(() => {
      this.loading = undefined;
    });
    return this.loading;
  }

  private async load(): Promise<Shelf> {
    const list = join(this.root, 'manifest.json');
    const signature = join(this.root, 'manifest.sig');
    const stamp = `${await modified(list)} ${await modified(signature)}`;
    if (this.shelf?.stamp === stamp) return this.shelf.shelf;
    const shelf = await this.read(await readIfThere(list), await readIfThere(signature));
    this.shelf = { stamp, shelf };
    return shelf;
  }

  private async read(list: string | null, signature: string | null): Promise<Shelf> {
    const { log } = this.base;
    const nothing: Shelf = { signed: EMPTY, manifest: JSON.parse(EMPTY.payload) as AssetManifest, files: new Map() };
    if (list === null) return nothing;
    try {
      const parsed: unknown = JSON.parse(list);
      // both spellings are fine: list and signature in two files, or everything in one
      const inOne = signedSchema.safeParse(parsed);
      const signed = inOne.success
        ? inOne.data
        : signedSchema.parse({
            payload: list,
            ...(signature ? (JSON.parse(signature) as object) : { signature: '', keyId: 'none' }),
          });
      const manifest = manifestSchema.parse(inOne.success ? JSON.parse(signed.payload) : parsed);
      if (!signed.signature) log.warn('the list of assets is not signed, so the app will not accept it');
      return { signed, manifest, files: await this.find(manifest) };
    } catch (error) {
      log.error({ err: error }, 'the list of assets cannot be read');
      return nothing;
    }
  }

  private async find(manifest: AssetManifest): Promise<Map<string, string>> {
    const found = new Map<string, string>();
    let missing = 0;
    for (const file of manifest.packs.flatMap((p) => p.files)) {
      if (found.has(file.sha256)) continue;
      const path = await this.locate(file);
      if (path) found.set(file.sha256, path);
      else missing++;
    }
    if (missing) this.base.log.warn({ missing }, 'files from the list of assets are missing or incomplete');
    return found;
  }

  private async locate({
    path,
    sha256,
    bytes,
  }: {
    path: string;
    sha256: string;
    bytes: number;
  }): Promise<string | null> {
    for (const candidate of [join('files', sha256), path]) {
      const full = resolve(this.root, candidate);
      if (!full.startsWith(this.root + sep)) continue;
      const info = await stat(full).catch(() => null);
      if (info?.isFile() && info.size === bytes) return relative(this.root, full);
    }
    return null;
  }
}
