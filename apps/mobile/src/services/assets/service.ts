/** The assets of the app: what is built in, plus the packs that were loaded later. */
import { content } from '@game/content';
import type { AssetManifest } from '@game/core';
import type { AssetService, AssetSource, NetService } from '../../contracts/services.ts';
import * as builtIn from '../../generated/assets.ts';
import { AssetError, openManifest } from './manifest.ts';
import type { ModelInfo, PackDeps } from './packs.ts';
import { createPacks } from './packs.ts';

export interface AssetDeps extends Pick<PackDeps, 'files' | 'local' | 'addressOf'> {
  net(): NetService;
  now(): number;
  temporary: AssetService['temporary'];
  discard: AssetService['discard'];
}
export interface AssetServiceWithSounds extends AssetService {
  open(): Promise<void>;
  /** All variations of a sound, or its only file. */
  sounds(id: string): AssetSource[];
}

/** The list changes a few times a year. */
const FRESH_MS = 6 * 60 * 60_000;
/** The newest files that were ever accepted, by the age of the first list that had them: an old signed list must not bring old files back. */
const NEWEST = 'packs.newest';
type Newest = Pick<AssetManifest, 'version' | 'createdAt'>;

/** A pack is part of the app when all its creatures are. The core pack always is. */
function isBuiltIn(pack: string): boolean {
  if (pack === 'core') return true;
  const members = content.species.filter((s) => (s.eventId ?? s.realm) === pack);
  return members.length > 0 && members.every((s) => builtIn.MODELS[s.id] !== undefined);
}

export function createAssets({
  files,
  local,
  addressOf,
  net,
  now,
  temporary,
  discard,
}: AssetDeps): AssetServiceWithSounds {
  let list: { at: number; manifest: AssetManifest } | null = null;

  async function manifest(): Promise<AssetManifest> {
    if (list && now() - list.at < FRESH_MS) return list.manifest;
    if (!builtIn.ASSET_KEY) throw new AssetError('signature', 'This build has no key for asset packs');
    const fresh = openManifest(await net().call('GET /v1/assets/manifest'), builtIn.ASSET_KEY);
    const { version, createdAt = 0 } = (await local.get<Partial<Newest>>(NEWEST)) ?? {};
    // The same version has the same files. Every program of our server brings its own list of them: an earlier program may come back,
    // and a repaired one may overtake another that waits with new models. So only other files have an age that counts
    if (fresh.version !== version) {
      if (fresh.createdAt < createdAt)
        throw new AssetError('manifest', 'The list of asset packs is older than the last one');
      await local.set(NEWEST, { version: fresh.version, createdAt: fresh.createdAt } satisfies Newest);
    }
    list = { at: now(), manifest: fresh };
    return fresh;
  }

  const packs = createPacks({ files, local, manifest, addressOf });
  const source = (own: number | undefined, kind: 'model' | 'image' | 'sound', id: string): AssetSource | null => {
    const uri = packs.find(kind, id);
    return uri ? { uri } : (own ?? null);
  };
  const variations = new Map<string, string[]>();

  return {
    open: packs.open,
    model: (id) => source(builtIn.MODELS[id], 'model', id),
    image: (id) => source(builtIn.IMAGES[id], 'image', id),
    info: (id) => (builtIn.MODEL_INFO as Record<string, ModelInfo>)[id] ?? null,
    sounds(id) {
      let names = variations.get(id);
      if (!names) {
        // 'ui-tap', 'ui-tap-2', 'ui-tap.3': the first one has the plain name
        const own = Object.keys(builtIn.SOUNDS).filter(
          (key) => key === id || (key.startsWith(id) && /^[.-]\d+$/.test(key.slice(id.length))),
        );
        names = own.sort((a, b) => a.length - b.length || a.localeCompare(b));
        variations.set(id, names);
      }
      if (names.length) return names.map((name) => builtIn.SOUNDS[name]!);
      const loaded = packs.find('sound', id);
      return loaded ? [{ uri: loaded }] : [];
    },
    pack: (id) => (isBuiltIn(id) ? { state: 'ready', progress: 1 } : packs.state(id)),
    ensure: (id) => (isBuiltIn(id) ? Promise.resolve() : packs.ensure(id)),
    onChange: packs.onChange,
    temporary,
    discard,
  };
}
