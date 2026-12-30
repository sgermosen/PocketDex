import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { ModelInfo } from '../export/info.ts';
import { KINDS, type Kind } from '../look/types.ts';
import { sha256 } from './hash.ts';
import { OUTPUT, PUBLISHED } from './paths.ts';
import { type AssetKey, assetKey } from './signing.ts';

export interface FileEntry {
  /** Below build/assets. */
  file: string;
  sha256: string;
  bytes: number;
}

/** One line of index.json: everything about a finished model. */
export interface AssetEntry extends FileEntry {
  id: string;
  kind: Kind;
  height: number;
  bounds: ModelInfo['bounds'];
  clips: ModelInfo['clips'];
  attach: ModelInfo['attach'];
  triangles: number;
  joints: number;
  /** Transparent studio portrait and, for creatures, its shape in the Mist. */
  picture?: FileEntry;
  mist?: FileEntry;
  /** Hash of everything the files were made from. */
  key: string;
}

export interface AssetIndex {
  /** Public key of manifest.json: 32 bytes in base64. */
  key: string;
  assets: AssetEntry[];
}

/** What a build has left in its folder, without entries whose files are gone or damaged. */
export function readIndex(folder = OUTPUT): Map<string, AssetEntry> {
  if (!existsSync(`${folder}index.json`)) return new Map();
  const { assets } = JSON.parse(readFileSync(`${folder}index.json`, 'utf8')) as AssetIndex;
  const there = ({ file, bytes }: FileEntry) => existsSync(folder + file) && statSync(folder + file).size === bytes;
  return new Map(
    assets
      .filter(there)
      .map(({ picture, mist, ...entry }) => ({
        ...entry,
        ...(picture && there(picture) ? { picture } : {}),
        ...(mist && there(mist) ? { mist } : {}),
      }))
      .map((entry) => [nameOf(entry), entry]),
  );
}

export const nameOf = ({ id, kind }: { id: string; kind: Kind }): string => `${kind}/${id}`;

type Finished = ReadonlyMap<string, AssetEntry>;

/**
 * The files that a model can keep, or nothing when it has to be made. A phone knows a file by the hash of its bytes, and another computer
 * never draws the same bytes again. So the published ones come first, byte for byte, and only then those of the last build.
 */
export function keep(
  name: string,
  key: string,
  { published, before }: { published: Finished; before: Finished },
  ...folders: [from?: string, to?: string]
): { entry: AssetEntry; published: boolean } | undefined {
  const [known, last] = [published.get(name), before.get(name)];
  const taken = known?.key === key ? takeOver(known, ...folders) : undefined;
  if (taken) return { entry: taken, published: true };
  return last?.key === key ? { entry: last, published: false } : undefined;
}

/** Copies the files of a published model, those that are what the list says. Nothing without the model itself. */
export function takeOver(entry: AssetEntry, from = PUBLISHED, to = OUTPUT): AssetEntry | undefined {
  const { picture, mist, ...model } = entry;
  const take = (wanted: FileEntry | undefined): FileEntry | undefined => {
    if (!wanted) return undefined;
    const data = readFileSync(from + wanted.file);
    return sha256(data) === wanted.sha256 ? writeOutput(wanted.file, data, to) : undefined;
  };
  if (!take(model)) return undefined;
  const [front, shape] = [take(picture), take(mist)];
  return { ...model, ...(front ? { picture: front } : {}), ...(shape ? { mist: shape } : {}) };
}

/** In one step: whoever stops a build in the middle leaves the old file behind, and never half a new one. */
export function writeOutput(file: string, data: string | Uint8Array, folder = OUTPUT): FileEntry {
  mkdirSync(dirname(folder + file), { recursive: true });
  writeFileSync(`${folder}${file}.new`, data);
  renameSync(`${folder}${file}.new`, folder + file);
  return { file, sha256: sha256(data), bytes: Buffer.byteLength(data) };
}

export function writeIndex(
  entries: Iterable<AssetEntry>,
  { publicKey }: Pick<AssetKey, 'publicKey'> = assetKey(),
): AssetEntry[] {
  const order = (e: AssetEntry) => `${KINDS.indexOf(e.kind)} ${e.id}`;
  const assets = [...entries].sort((a, b) => (order(a) < order(b) ? -1 : 1));
  writeOutput('index.json', `${JSON.stringify({ key: publicKey, assets } satisfies AssetIndex, null, 1)}\n`);
  return assets;
}

/** Removes models whose recipe does not exist any more. */
export function tidyOutput(entries: readonly AssetEntry[]): void {
  const wanted = new Set(entries.flatMap(({ file, picture, mist }) => [file, picture?.file, mist?.file]));
  for (const kind of KINDS) {
    if (!existsSync(OUTPUT + kind)) continue;
    for (const name of readdirSync(OUTPUT + kind))
      if (!wanted.has(`${kind}/${name}`)) rmSync(`${OUTPUT}${kind}/${name}`);
  }
}
