/**
 * Region packs of the map around the placed globe. They are downloaded once, without a session, and stay in a folder of
 * the phone that no backup sees. Several of them tell roughly where a family lives, so old ones are deleted.
 */
import type { AtlasPack } from '@game/core';
import type { PlacedGlobe } from '@game/globe';
import { packsFor } from '@game/globe';
import type { LocalStorage, NetService } from '../contracts/services.ts';
import { regionKey, regionListKey } from '../services/shared/keys.ts';

export interface Regions {
  /** Everything that the globe needs, from the phone or from the server. */
  load(globe: PlacedGlobe): Promise<AtlasPack[]>;
  forget(): Promise<void>;
}

export function createRegions(local: () => LocalStorage, net: () => NetService): Regions {
  const known = async (): Promise<string[]> => (await local().get<string[]>(regionListKey)) ?? [];
  const keyOf = (id: string): string => {
    const [, x, y] = id.split('/').map(Number);
    return regionKey(x!, y!);
  };

  async function pack(id: string): Promise<AtlasPack> {
    const kept = await local().get<AtlasPack>(keyOf(id));
    if (kept?.id === id) return kept;
    const [, x, y] = id.split('/') as [string, string, string];
    const fresh = await net().call('GET /v1/atlas/12/:x/:y', { params: { x, y } });
    if (fresh.id !== id) throw new Error('The server has sent another region');
    await local().set(regionListKey, [...new Set([...(await known()), id])]);
    await local().set(keyOf(id), fresh);
    return fresh;
  }

  return {
    async load(globe) {
      const needed = packsFor(globe);
      const packs: AtlasPack[] = [];
      for (const id of needed) packs.push(await pack(id));
      const old = (await known()).filter((id) => !needed.includes(id));
      for (const id of old) await local().remove(keyOf(id));
      if (old.length) await local().set(regionListKey, needed);
      return packs;
    },
    async forget() {
      for (const id of await known()) await local().remove(keyOf(id));
      await local().remove(regionListKey);
    },
  };
}
