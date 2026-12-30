/**
 * Region packs of the map around the placed globe. They come without a session and stay in a folder of the phone that no backup
 * sees. Several of them tell roughly where a family lives, so old ones are deleted.
 *
 * Once a day the phone asks whether a square is still the same: a dangerous place may have been taken out of it.
 */
import type { AtlasPack } from '@game/core';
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
   * Asks for each square that nobody has asked for on this day. The same as `load` when something has changed, null when nothing is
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
  /**
   * The day of the family, 'YYYY-MM-DD'. A day and not 24 hours: what was written down on Monday counts on Tuesday from the first
   * minute, also for whoever plays in the afternoon today and in the morning tomorrow.
   */
  today(): string;
}

interface News {
  /** null = the square came with an older version of the app, or from somewhere without a name. */
  tag: string | null;
  /** The last day on which somebody has answered. Any other day asks again, so a clock that was wrong once does no harm. */
  day: string;
  /** Nobody had made a map of this square: the open sea, or a country that comes later. */
  none?: true;
}
const isNone = (error: unknown): boolean => error instanceof NetError && error.code === 'notFound';

const isSpot = (v: unknown): v is QuietSpot => {
  const spot = v as Partial<QuietSpot> | null;
  return typeof spot?.id === 'string' && [spot.x, spot.y, spot.r].every(Number.isFinite);
};

/** The same square, or one beside it. The own places outlive a globe that gets smaller or moves a little, but not another town. */
function isNear(a: string, b: string): boolean {
  const [[, ax, ay], [, bx, by]] = [a.split('/').map(Number), b.split('/').map(Number)] as [number[], number[]];
  return Math.abs(ax! - bx!) <= 1 && Math.abs(ay! - by!) <= 1;
}

export function createRegions({ local, net, secure, today }: RegionDeps): Regions {
  /** The names of the answers in memory. A square that somebody has looked at and then keeps is not asked for twice. */
  const tags = new WeakMap<AtlasPack, string>();
  /** Counts whatever changes which squares belong here. A slow answer never brings back a square that has gone. */
  let turn = 0;
  /** The squares of the globe that stands now. Nothing else is written down, however late it arrives. */
  let wanted: readonly string[] = [];

  const known = async (): Promise<string[]> => (await local().get<string[]>(regionListKey)) ?? [];
  const news = async (): Promise<Record<string, News>> =>
    (await local().get<Record<string, News>>(regionNewsKey)) ?? {};
  /** On a phone without room it stays unsaid, and the square is asked for once more the next time. */
  const note = async (id: string, what: Omit<News, 'day'>): Promise<void> => {
    const all = { ...(await news()), [id]: { ...what, day: today() } satisfies News };
    await local()
      .set(regionNewsKey, all)
      .catch(() => undefined);
  };
  const keyOf = (id: string): string => {
    const [, x, y] = id.split('/').map(Number);
    return regionKey(x!, y!);
  };

  async function kept(id: string): Promise<AtlasPack | null> {
    const pack = await local().get<AtlasPack>(keyOf(id));
    return pack?.id === id ? pack : null;
  }
  async function write(fresh: AtlasPack): Promise<void> {
    const { id } = fresh;
    try {
      const ids = await known();
      if (!ids.includes(id)) await local().set(regionListKey, [...ids, id]);
      await local().set(keyOf(id), fresh);
      await note(id, { tag: tags.get(fresh) ?? null });
    } catch {
      // a full phone. The map is in memory, that is enough for today, and it is asked for once more the next time
    }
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
  /** null = nobody has made a map of this square. */
  async function pack(id: string, seen: readonly AtlasPack[], mayWait: boolean): Promise<AtlasPack | null> {
    const old = await kept(id);
    if (old) return old;
    let fresh = seen.find((one) => one.id === id);
    const last = (await news())[id];
    // renew() asks for it tomorrow. Nobody stands at a dangerous place and waits for a slow network because of the sea
    if (!fresh && last?.none && mayWait && last.day === today()) return null;
    try {
      fresh ??= await fetched(id);
    } catch (error) {
      // without a network it is what it was
      if (!isNone(error) && !last?.none) throw error;
      if (isNone(error) && wanted.includes(id)) await note(id, { tag: null, none: true });
      return null;
    }
    if (wanted.includes(id)) await write(fresh);
    return fresh;
  }

  /**
   * An error of the vault goes through. Whoever took it for an empty list would let the danger come back, or write a new
   * list over one that nobody has read.
   */
  async function quiet(): Promise<QuietSpot[]> {
    const text = await secure().get(SECURE.quiet);
    try {
      const spots: unknown = JSON.parse(text ?? '[]');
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
      wanted = needed;
      let packs: AtlasPack[] = [];
      // the streets of the other squares are better than a meadow. When there is no other, it is asked for in any case
      for (const mayWait of [true, false]) {
        packs = [];
        for (const id of needed) {
          const one = await pack(id, seen, mayWait);
          if (one) packs.push(one);
        }
        if (packs.length) break;
      }
      if (!packs.length) throw new NetError('notFound', 'Nobody has made a map of this region yet', 404);
      // there is another globe by now, or none: whatever lies here belongs to that one
      if (wanted !== needed) return withOwn(packs);
      const old = (await known()).filter((id) => !needed.includes(id));
      for (const id of old) await local().remove(keyOf(id));
      if (old.length) await local().set(regionListKey, needed);
      const all = Object.entries(await news());
      const rest = all.filter(([id]) => needed.includes(id));
      if (rest.length < all.length) await local().set(regionNewsKey, Object.fromEntries(rest));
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
        const last = (await news())[id];
        if (mine !== turn) return null;
        // not here yet: that is the work of load(). The others are looked after all the same
        if (!old && !last?.none) continue;
        if (old) packs.push(old);
        if (last?.day === today() || !net().online()) continue;
        let fresh: AtlasPack | null = null;
        try {
          fresh = await ask(id, old ? (last?.tag ?? null) : null);
        } catch (error) {
          // offline, or a server that is busy: the map stays, and the next time somebody opens the app it is asked for again
          if (old || !isNone(error)) continue;
        }
        if (mine !== turn) return null;
        if (fresh) {
          if (old) packs.pop();
          packs.push(fresh);
          changed = true;
          await write(fresh);
        } else await note(id, old ? { tag: last?.tag ?? null } : { tag: null, none: true });
      }
      return changed ? withOwn(packs) : null;
    },
    look: async (id) => (await kept(id)) ?? fetched(id),
    quiet,
    keepQuiet,
    async forget() {
      turn++;
      wanted = [];
      for (const id of await known()) await local().remove(keyOf(id));
      await local().remove(regionListKey);
      await local().remove(regionNewsKey);
      await secure().remove(SECURE.quiet);
    },
  };
}
