/**
 * Region packs for the map. The server never knows which part of a tile a family needs, and never writes down which
 * tile was asked for.
 */
import { join } from 'node:path';
import type { AtlasPack } from '@game/core';
import type { AtlasService } from '../adapters.ts';
import { PlainError } from '../lib/plain-error.ts';
import type { PackStore } from './cache.ts';
import { packFolder } from './cache.ts';
import { convertOsm } from './osm/convert.ts';
import { overpassQuery } from './osm/query.ts';
import type { OverpassTools } from './overpass.ts';
import { OverpassClient } from './overpass.ts';
import type { Report } from './problems.ts';
import { AtlasUnavailable } from './problems.ts';
import { inventTown } from './synthetic/town.ts';
import type { Tile } from './tile.ts';
import { tileAt } from './tile.ts';

/** A part of the server configuration. */
export interface AtlasOptions {
  atlas: {
    /**
     * synthetic: an invented town, everywhere the same kind. files: packs prepared on disk, and nothing else.
     * overpass: real maps from an own Overpass server, kept in cacheDir.
     */
    provider: 'synthetic' | 'overpass' | 'files';
    overpassUrl?: string;
    userAgent: string;
    cacheDir: string;
    /** Folder with prepared packs, for provider "files". Without it the cache of provider "overpass" is used. */
    filesDir?: string;
    refreshDays: number;
  };
  env?: string;
}

/** Replaced in tests. */
export interface AtlasTools extends OverpassTools {
  store?: PackStore;
  /** How long a request waits for a map that is being prepared. It goes on in the background after that. */
  patienceMs?: number;
}

const DAY = 24 * 60 * 60_000;
const HOUR = 60 * 60_000;
/** Packs that stay in memory: a family with three phones asks for the same ones within a minute. */
const REMEMBERED = 6;
/**
 * Counts up when the conversion changes, so that old packs are made again. The maps of whole countries are not in this folder: the notes of
 * the version have to say that somebody makes them again (docs/DEPLOYMENT.md, section 2.5).
 */
const CACHE_VERSION = 'v2';
/** Their operators ask commercial and automated users to run their own server. */
const PUBLIC_SERVERS = /(^|\.)(overpass-api\.de|kumi\.systems|private\.coffee|openstreetmap\.(ru|fr)|osm\.(ch|jp))$/i;

/** Right on the open sea. Everywhere else it is the answer of a map service that has not read this region. */
export const isEmpty = ({ roads, parks, water, buildings, spots }: AtlasPack): boolean =>
  [roads, parks, water, buildings, spots].every((things) => things.length === 0);

export function createAtlasService(options: AtlasOptions, tools: AtlasTools = {}): AtlasService {
  const { provider, cacheDir, filesDir } = options.atlas;
  const now = tools.now ?? Date.now;
  const report: Report = tools.report ?? ((level, message) => process.stderr.write(`atlas ${level}: ${message}\n`));
  const kept = join(cacheDir, CACHE_VERSION);

  if (provider === 'synthetic') {
    // the live map would lead people along streets that are not there
    if (options.env === 'production')
      throw new PlainError('ATLAS_PROVIDER is an invented town. Real families need real maps: "files" or "overpass"');
    return remembering(inventTown);
  }
  if (provider === 'files') {
    const store = tools.store ?? packFolder(filesDir ?? kept);
    return remembering(async (tile) => {
      const pack = await store.read(tile.id);
      if (!pack) throw new AtlasUnavailable('There is no map for this region yet');
      return pack;
    });
  }
  const isTrial = options.env !== 'production' && options.env !== 'staging';
  const make = squareMaker({ ...options.atlas, isTrial }, { ...tools, report });
  const keeper = new Keeper(tools.store ?? packFolder(kept), make, {
    now,
    report,
    refreshMs: options.atlas.refreshDays * DAY,
    patienceMs: tools.patienceMs ?? 25_000,
  });
  return remembering((tile) => keeper.pack(tile), now, HOUR);
}

export interface MakerOptions extends Pick<AtlasOptions['atlas'], 'overpassUrl' | 'userAgent'> {
  pauseMs?: number;
  /** A developer tries something out: a public server may answer a question or two. */
  isTrial?: boolean;
}

/** Makes a square of the map. The server does it when somebody asks, the command `maps` does it for whole countries: both make the same. */
export function squareMaker(
  { overpassUrl: url, userAgent, pauseMs, isTrial = false }: MakerOptions,
  tools: OverpassTools = {},
): (tile: Tile) => Promise<AtlasPack> {
  if (!url)
    throw new PlainError('Maps from Overpass need the address of your own Overpass server (ATLAS_OVERPASS_URL)');
  if (URL.canParse(url) && PUBLIC_SERVERS.test(new URL(url).hostname)) {
    const message = 'Public Overpass servers do not allow this use. Run your own one (ATLAS_OVERPASS_URL).';
    if (!isTrial) throw new PlainError(message);
    tools.report?.('warning', message);
  }
  const { now = Date.now } = tools;
  const client = new OverpassClient({ url, userAgent, pauseMs }, tools);
  return async (tile) => convertOsm(tile, await client.ask(overpassQuery(tile)), { now: now() });
}

interface KeeperOptions {
  now: () => number;
  report: Report;
  refreshMs: number;
  patienceMs: number;
}

/** Hands out stored packs, fetches missing ones once, and renews old ones without anybody having to wait. */
class Keeper {
  private readonly store: PackStore;
  private readonly fetchPack: (tile: Tile) => Promise<AtlasPack>;
  private readonly options: KeeperOptions;
  private readonly running = new Map<string, Promise<AtlasPack>>();
  /** After a failure: not again before this time. */
  private readonly restUntil = new Map<string, number>();

  constructor(store: PackStore, fetchPack: (tile: Tile) => Promise<AtlasPack>, options: KeeperOptions) {
    this.store = store;
    this.fetchPack = fetchPack;
    this.options = options;
  }

  async pack(tile: Tile): Promise<AtlasPack> {
    const { now, refreshMs } = this.options;
    const stored = await this.store.read(tile.id);
    if (stored && now() - stored.fetchedAt < (isEmpty(stored) ? DAY : refreshMs)) return stored;
    const rest = (this.restUntil.get(tile.id) ?? 0) - now();
    if (stored) {
      // an old map is much better than none, so nobody waits for the new one and nobody notices when it fails
      if (rest <= 0) this.renew(tile).catch(() => {});
      return stored;
    }
    if (rest > 0) throw new AtlasUnavailable('The map cannot be prepared at the moment', Math.ceil(rest / 1000));
    return this.patiently(this.renew(tile));
  }

  /** One fetch per tile, however many ask for it. */
  private renew(tile: Tile): Promise<AtlasPack> {
    const known = this.running.get(tile.id);
    if (known) return known;
    const work = this.fetchAndStore(tile).finally(() => this.running.delete(tile.id));
    this.running.set(tile.id, work);
    return work;
  }

  private async fetchAndStore(tile: Tile): Promise<AtlasPack> {
    const { now, report } = this.options;
    try {
      const pack = await this.fetchPack(tile);
      const old = isEmpty(pack) ? await this.store.read(tile.id) : null;
      if (old && !isEmpty(old)) {
        report('warning', 'The map service knows nothing where there were streets. Has it read the right extract?');
        this.restUntil.set(tile.id, now() + DAY);
        return old;
      }
      this.restUntil.delete(tile.id);
      await this.store.write(pack).catch(() => report('error', 'A map could not be saved. Is the disk full?'));
      return pack;
    } catch (error) {
      const seconds = error instanceof AtlasUnavailable ? (error.retryAfterS ?? 3600) : 3600;
      if (!(error instanceof AtlasUnavailable)) report('error', `A map could not be made: ${nameOf(error)}`);
      this.restUntil.set(tile.id, now() + seconds * 1000);
      throw error instanceof AtlasUnavailable ? error : new AtlasUnavailable('The map cannot be prepared', seconds);
    }
  }

  private async patiently(work: Promise<AtlasPack>): Promise<AtlasPack> {
    let timer: NodeJS.Timeout | undefined;
    const enough = new Promise<never>((_, reject) => {
      const giveUp = (): void => reject(new AtlasUnavailable('The map is being prepared', 30));
      timer = setTimeout(giveUp, this.options.patienceMs);
    });
    // whoever asked may be gone when the work fails later
    work.catch(() => {});
    return Promise.race([work, enough]).finally(() => clearTimeout(timer));
  }
}

const nameOf = (error: unknown): string => (error instanceof Error ? `${error.name}: ${error.message}` : 'unknown');

/** Keeps the last few packs in memory. */
function remembering(
  make: (tile: Tile) => Promise<AtlasPack>,
  now: () => number = Date.now,
  keepMs = Number.POSITIVE_INFINITY,
): AtlasService {
  const known = new Map<string, { until: number; pack: Promise<AtlasPack> }>();
  return {
    async pack(x, y) {
      const tile = tileAt(x, y);
      const entry = known.get(tile.id);
      known.delete(tile.id);
      if (entry && now() < entry.until) {
        known.set(tile.id, entry);
        return entry.pack;
      }
      const made = { until: now() + keepMs, pack: make(tile) };
      known.set(tile.id, made);
      if (known.size > REMEMBERED) known.delete(known.keys().next().value!);
      made.pack.catch(() => {
        if (known.get(tile.id) === made) known.delete(tile.id);
      });
      return made.pack;
    },
  };
}

export type { PackStore } from './cache.ts';
export { packFolder } from './cache.ts';
export { AtlasUnavailable } from './problems.ts';
