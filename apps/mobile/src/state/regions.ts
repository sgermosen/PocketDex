/**
 * Region packs of the map around the placed globe. They come without a session and stay in a folder of the phone that no backup
 * sees. Several of them tell roughly where a family lives, so old ones are deleted.
 *
 * Once a day the phone asks whether a square is still the same: a dangerous place may have been taken out of it.
 */
import type { AtlasPack } from '@game/core';
import { HOUR } from '@game/core';
import type { PlacedGlobe, QuietSpot } from '@game/globe';
import { packsFor } from '@game/globe';
import type { LocalStorage, NetService, SecureStorage } from '../contracts/services.ts';
import { NetError } from '../contracts/services.ts';
import { regionKey, regionListKey, regionNewsKey, SECURE } from '../services/shared/keys.ts';

export interface Regions {
  /**
   * Everything that the globe needs, from the phone or from the server, with the quiet places of this phone in it.
   * `seen`: squares that somebody has just looked at.
   */
  load(globe: PlacedGlobe, seen?: readonly AtlasPack[]): Promise<AtlasPack[]>;
  /**
   * Asks for each square whose last question is most of a day old. The same as `load` when something has changed, null when nothing is
   * new. A map that is here stays when the server cannot be reached.
   */
  renew(globe: PlacedGlobe): Promise<AtlasPack[] | null>;
  /** One square, for looking around before the globe stands. Nothing is kept: the phone does not know later where somebody has looked. */
  look(id: string): Promise<AtlasPack>;
  /** Places where nobody waits on this phone. They tell where a family walks: no request, log or message ever carries them. */
  quiet(): Promise<QuietSpot[]>;
  keepQuiet(spots: readonly QuietSpot[]): Promise<void>;
  forget(): Promise<void>;
}
export interface RegionDeps {
  local(): LocalStorage;
  net(): NetService;
  secure(): SecureStorage;
  now(): number;
}

/** A little less than a day, so that a family that plays every afternoon asks every afternoon. */
const ASK_AGAIN_MS = 20 * HOUR;

interface News {
  /** null = the square came with an older version of the app, or from somewhere without a name. */
  tag: string | null;
  asked: number;
}

const isSpot = (v: unknown): v is QuietSpot => {
  const spot = v as Partial<QuietSpot> | null;
  return typeof spot?.id === 'string' && [spot.x, spot.y, spot.r].every(Number.isFinite);
};

/** The same square, or one beside it. The own places outlive a globe that gets smaller or moves a little, but not another town. */
function isNear(a: string, b: string): boolean {
  const [[, ax, ay], [, bx, by]] = [a.split('/').map(Number), b.split('/').map(Number)] as [number[], number[]];
  return Math.abs(ax! - bx!) <= 1 && Math.abs(ay! - by!) <= 1;
}

export function createRegions({ local, net, secure, now }: RegionDeps): Regions {
  /** The names of the answers in memory. A square that somebody has looked at and then keeps is not asked for twice. */
  const tags = new WeakMap<AtlasPack, string>();
  /** Counts whatever changes which squares belong here. A slow answer never brings back a square that has gone. */
  let turn = 0;

  const known = async (): Promise<string[]> => (await local().get<string[]>(regionListKey)) ?? [];
  const news = async (): Promise<Record<string, News>> =>
    (await local().get<Record<string, News>>(regionNewsKey)) ?? {};
  const note = async (id: string, tag: string | null): Promise<void> =>
    local().set(regionNewsKey, { ...(await news()), [id]: { tag, asked: now() } satisfies News });
  const keyOf = (id: string): string => {
    const [, x, y] = id.split('/').map(Number);
    return regionKey(x!, y!);
  };

  async function kept(id: string): Promise<AtlasPack | null> {
    const pack = await local().get<AtlasPack>(keyOf(id));
    return pack?.id === id ? pack : null;
  }
  /** null = still the same as the one with this tag. */
  async function ask(id: string, tag: string | null): Promise<AtlasPack | null> {
    const [, x, y] = id.split('/') as [string, string, string];
    const answer = await net().renew('GET /v1/atlas/12/:x/:y', { params: { x, y } }, tag);
    if (!answer) return null;
    if (answer.reply?.id !== id) throw new Error('The server has sent another region');
    if (answer.tag) tags.set(answer.reply, answer.tag);
    return answer.reply;
  }
  /** Whoever places the globe while its square is still on its way gets the same one. */
  const underWay = new Map<string, Promise<AtlasPack>>();
  function fetched(id: string): Promise<AtlasPack> {
    const known = underWay.get(id);
    if (known) return known;
    const answer = ask(id, null)
      .then((pack) => pack!)
      .finally(() => underWay.delete(id));
    underWay.set(id, answer);
    return answer;
  }
  async function pack(id: string, seen: readonly AtlasPack[]): Promise<AtlasPack> {
    const old = await kept(id);
    if (old) return old;
    const fresh = seen.find((one) => one.id === id) ?? (await fetched(id));
    await local().set(regionListKey, [...new Set([...(await known()), id])]);
    await local().set(keyOf(id), fresh);
    await note(id, tags.get(fresh) ?? null);
    return fresh;
  }

  async function quiet(): Promise<QuietSpot[]> {
    try {
      const spots: unknown = JSON.parse((await secure().get(SECURE.quiet)) ?? '[]');
      return Array.isArray(spots) ? spots.filter(isSpot) : [];
    } catch {
      return [];
    }
  }
  async function keepQuiet(spots: readonly QuietSpot[]): Promise<void> {
    if (spots.length) await secure().set(SECURE.quiet, JSON.stringify(spots));
    else await secure().remove(SECURE.quiet);
  }
  /** What is kept is what the server has sent. The own places come on top whenever it is handed out. */
  async function withOwn(packs: readonly AtlasPack[]): Promise<AtlasPack[]> {
    const spots = await quiet();
    return packs.map((one) => {
      const own = spots.filter(({ id }) => id === one.id).map(({ x, y, r }) => ({ x, y, r }));
      return own.length ? { ...one, quiet: [...(one.quiet ?? []), ...own] } : one;
    });
  }

  return {
    async load(globe, seen = []) {
      turn++;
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
      if (old.length) {
        await local().set(regionListKey, needed);
        await local().set(
          regionNewsKey,
          Object.fromEntries(Object.entries(await news()).filter(([id]) => needed.includes(id))),
        );
      }
      const spots = await quiet();
      const here = spots.filter(({ id }) => needed.some((one) => isNear(id, one)));
      if (here.length < spots.length) await keepQuiet(here);
      return withOwn(packs);
    },
    async renew(globe) {
      const mine = turn;
      const packs: AtlasPack[] = [];
      let changed = false;
      for (const id of packsFor(globe)) {
        const old = await kept(id);
        if (mine !== turn) return null;
        // nobody had made a map of this square, or it is not here yet: that is the work of load(). The others are looked after all the same
        if (!old) continue;
        packs.push(old);
        const last = (await news())[id];
        // a clock that was wrong once must not keep a phone silent for years
        const since = now() - (last?.asked ?? Number.NEGATIVE_INFINITY);
        if ((since >= 0 && since < ASK_AGAIN_MS) || !net().online()) continue;
        let fresh: AtlasPack | null;
        try {
          fresh = await ask(id, last?.tag ?? null);
        } catch {
          // offline, or a server that is busy: the map stays, and the next time somebody opens the app it is asked for again
          continue;
        }
        if (mine !== turn) return null;
        if (fresh) {
          await local().set(keyOf(id), fresh);
          packs[packs.length - 1] = fresh;
          changed = true;
        }
        await note(id, fresh ? (tags.get(fresh) ?? null) : (last?.tag ?? null));
      }
      return changed ? withOwn(packs) : null;
    },
    look: async (id) => (await kept(id)) ?? fetched(id),
    quiet,
    keepQuiet,
    async forget() {
      turn++;
      for (const id of await known()) await local().remove(keyOf(id));
      await local().remove(regionListKey);
      await local().remove(regionNewsKey);
      await secure().remove(SECURE.quiet);
    },
  };
}
