/**
 * Downloadable models, stickers and sounds. The build signs a list of files with a key that this server does not have;
 * the server only hands out the list and the files, found by their SHA-256. An empty folder is fine: the app then
 * plays with what is built in.
 *
 *   ASSETS_DIR/manifest.json   the signed list (SignedManifest), written by npm run assets
 *   ASSETS_DIR/<path>          the files, or files/<sha256>
 */
import { readFile, stat } from 'node:fs/promises';
import { join, relative, resolve, sep } from 'node:path';
import type { AssetManifest, SignedManifest } from '@game/core';
import { MINUTE } from '@game/core';
import { z } from 'zod';
import type { Base } from './base.ts';

const EMPTY: SignedManifest = {
  payload: JSON.stringify({ version: 'none', createdAt: 0, packs: [] } satisfies AssetManifest),
  signature: '',
  keyId: 'none',
};

const signedSchema = z.object({
  payload: z.string(),
  signature: z.string().min(1),
  keyId: z.string(),
}) satisfies z.ZodType<SignedManifest>;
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
  /** Files of the list that are not there, or not completely. */
  missing: number;
}

const readIfThere = (file: string): Promise<string | null> => readFile(file, 'utf8').catch(() => null);
const modified = async (file: string): Promise<number> => (await stat(file).catch(() => null))?.mtimeMs ?? 0;

export class Assets {
  private readonly base: Base;
  private readonly root: string;
  private known: { shelf: Shelf; modifiedAt: number; lookAgainAt: number } | undefined;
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
    const { known, base } = this;
    const list = join(this.root, 'manifest.json');
    const modifiedAt = await modified(list);
    const now = base.clock.now();
    if (known?.modifiedAt === modifiedAt && now < known.lookAgainAt) return known.shelf;
    const shelf = await this.read(await readIfThere(list));
    // whoever copies a folder may send the list before the files
    this.known = { shelf, modifiedAt, lookAgainAt: shelf.missing ? now + MINUTE : Number.POSITIVE_INFINITY };
    return shelf;
  }

  private async read(list: string | null): Promise<Shelf> {
    const nothing = {
      signed: EMPTY,
      manifest: JSON.parse(EMPTY.payload) as AssetManifest,
      files: new Map(),
      missing: 0,
    };
    if (list === null) return nothing;
    try {
      const signed = signedSchema.parse(JSON.parse(list));
      const manifest = manifestSchema.parse(JSON.parse(signed.payload));
      return { signed, manifest, ...(await this.find(manifest)) };
    } catch (error) {
      this.base.log.error({ err: error }, 'the list of assets cannot be read');
      return nothing;
    }
  }

  private async find(manifest: AssetManifest): Promise<Pick<Shelf, 'files' | 'missing'>> {
    const found = new Map<string, string>();
    let missing = 0;
    for (const file of manifest.packs.flatMap((p) => p.files)) {
      if (found.has(file.sha256)) continue;
      const path = await this.locate(file);
      if (path) found.set(file.sha256, path);
      else missing++;
    }
    if (missing) this.base.log.warn({ missing }, 'files from the list of assets are missing or incomplete');
    return { files: found, missing };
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
