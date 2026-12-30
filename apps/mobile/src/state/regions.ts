/**
 * Region packs of the map around the placed globe. They are downloaded once, without a session, and stay in a folder of
 * the phone that no backup sees. Several of them tell roughly where a family lives, so old ones are deleted.
 */
import type { AtlasPack } from '@game/core';
import type { PlacedGlobe } from '@game/globe';
import { packsFor } from '@game/globe';
import type { LocalStorage, NetService } from '../contracts/services.ts';
import { NetError } from '../contracts/services.ts';
import { regionKey, regionListKey } from '../services/shared/keys.ts';

export interface Regions {
  /** Everything that the globe needs, from the phone or from the server. `seen`: squares that somebody has just looked at. */
  load(globe: PlacedGlobe, seen?: readonly AtlasPack[]): Promise<AtlasPack[]>;
  /** One square, for looking around before the globe stands. Nothing is kept: the phone does not know later where somebody has looked. */
  look(id: string): Promise<AtlasPack>;
  forget(): Promise<void>;
}

export function createRegions(local: () => LocalStorage, net: () => NetService): Regions {
  const known = async (): Promise<string[]> => (await local().get<string[]>(regionListKey)) ?? [];
  const keyOf = (id: string): string => {
    const [, x, y] = id.split('/').map(Number);
    return regionKey(x!, y!);
  };

  async function kept(id: string): Promise<AtlasPack | null> {
    const pack = await local().get<AtlasPack>(keyOf(id));
    return pack?.id === id ? pack : null;
  }
  async function ask(id: string): Promise<AtlasPack> {
    const [, x, y] = id.split('/') as [string, string, string];
    const fresh = await net().call('GET /v1/atlas/12/:x/:y', { params: { x, y } });
    if (fresh.id !== id) throw new Error('The server has sent another region');
    return fresh;
  }
  /** Whoever places the globe while its square is still on its way gets the same one. */
  const underWay = new Map<string, Promise<AtlasPack>>();
  function fetched(id: string): Promise<AtlasPack> {
    const known = underWay.get(id);
    if (known) return known;
    const answer = ask(id).finally(() => underWay.delete(id));
    underWay.set(id, answer);
    return answer;
  }
  async function pack(id: string, seen: readonly AtlasPack[]): Promise<AtlasPack> {
    const old = await kept(id);
    if (old) return old;
    const fresh = seen.find((one) => one.id === id) ?? (await fetched(id));
    await local().set(regionListKey, [...new Set([...(await known()), id])]);
    await local().set(keyOf(id), fresh);
    return fresh;
  }

  return {
    async load(globe, seen = []) {
      const needed = packsFor(globe);
      const packs: AtlasPack[] = [];
      let refused: unknown;
      for (const id of needed) {
        try {
          packs.push(await pack(id, seen));
        } catch (error) {
          // nobody has made a map of this square: the streets of the others are better than a meadow
          if (!(error instanceof NetError && error.code === 'notFound')) throw error;
          refused = error;
        }
      }
      if (packs.length === 0) throw refused;
      const old = (await known()).filter((id) => !needed.includes(id));
      for (const id of old) await local().remove(keyOf(id));
      if (old.length) await local().set(regionListKey, needed);
      return packs;
    },
    look: async (id) => (await kept(id)) ?? fetched(id),
    async forget() {
      for (const id of await known()) await local().remove(keyOf(id));
      await local().remove(regionListKey);
    },
  };
}
