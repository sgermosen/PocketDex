import { existsSync, readFileSync } from 'node:fs';
import type { AssetFile, AssetManifest, AssetPack, SignedManifest } from '@game/core';
import { sha256 } from './hash.ts';
import { type AssetEntry, writeOutput } from './output.ts';
import { OUTPUT } from './paths.ts';
import { type AssetKey, assetKey, signed } from './signing.ts';
import type { World } from './species.ts';

export const CORE = 'core';

/** Shown for every wishing well of a globe; without it the plain "wishing-well" stands there. */
const WELL = /^well-(.+)$/;

/** Where a file belongs: in the app from the first day, or in the pack of a later globe or a festival. */
export function packOf({ id, kind }: Pick<AssetEntry, 'id' | 'kind'>, { species, realms, first }: World): string {
  const own = (realm: string | undefined) => (realm === undefined || realm === first ? CORE : realm);
  if (kind === 'avatar') return CORE;
  if (kind === 'creatures') {
    const facts = species.get(id);
    return facts?.eventId ?? own(facts?.realm);
  }
  const homes = [...realms.values()].filter((r) => r.props.some((p) => p.id === id) || WELL.exec(id)?.[1] === r.id);
  // things that stand in several globes are needed early
  return homes.length === 1 ? own(homes[0].id) : CORE;
}

const filesOf = ({ file, sha256: hash, bytes, picture, mist }: AssetEntry): AssetFile[] =>
  [{ file, sha256: hash, bytes }, picture, mist]
    .filter((f) => f !== undefined)
    .map((f) => ({ path: f.file, sha256: f.sha256, bytes: f.bytes }));

export function makePacks(entries: readonly AssetEntry[], world: World): AssetPack[] {
  const packs = new Map<string, AssetFile[]>([[CORE, []]]);
  for (const entry of entries) {
    const id = packOf(entry, world);
    packs.set(id, [...(packs.get(id) ?? []), ...filesOf(entry)]);
  }
  return [...packs]
    .sort(([a], [b]) => (a === CORE ? -1 : b === CORE ? 1 : a < b ? -1 : 1))
    .map(([id, files]) => ({ id, bytes: files.reduce((sum, f) => sum + f.bytes, 0), files }));
}

/** The time only changes with the files, so that building twice gives the same bytes. */
function born(version: string): number {
  const path = `${OUTPUT}manifest.json`;
  if (!existsSync(path)) return Date.now();
  try {
    const old = JSON.parse((JSON.parse(readFileSync(path, 'utf8')) as SignedManifest).payload) as AssetManifest;
    return old.version === version ? old.createdAt : Math.max(Date.now(), old.createdAt + 1);
  } catch {
    return Date.now();
  }
}

export function writeManifest(packs: AssetPack[], key: AssetKey = assetKey()): AssetManifest {
  const version = sha256(JSON.stringify(packs)).slice(0, 16);
  const manifest: AssetManifest = { version, createdAt: born(version), packs };
  writeOutput('manifest.json', `${JSON.stringify(signed(JSON.stringify(manifest), key))}\n`);
  return manifest;
}
