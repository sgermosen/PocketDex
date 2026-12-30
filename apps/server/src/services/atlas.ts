/**
 * Hands out region packs. Everybody around a town asks for the same few tiles, so the compressed answers stay in
 * memory. Nothing here knows who is asking, and tiles are never written to the log.
 */
import { createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { brotliCompress, constants, gunzip, gzip } from 'node:zlib';
import type { AtlasService } from '../adapters.ts';
import { AtlasUnavailable } from '../atlas/index.ts';
import { tileAt } from '../atlas/tile.ts';
import { refuse } from '../http/errors.ts';
import type { Base } from './base.ts';
import type { Quiet } from './quiet.ts';

export interface PackedTile {
  etag: string;
  br: Buffer;
  gzip: Buffer;
  until: number;
}

const KEEP_MS = 60 * 60_000;
/** About a hundred squares of a town. On the day of an update phones of many towns ask for four each. */
const MAX_BYTES = 128 * 1024 * 1024;
/** One step more makes a square smaller by less than 1 % and takes a processor nearly twice as long. */
const LEVELS = { brotli: 4, gzip: 5 };

const brotli = promisify(brotliCompress);
const zip = promisify(gzip);
const unzip = promisify(gunzip);

export class AtlasCache {
  private readonly base: Base;
  private readonly source: AtlasService;
  private readonly quiet: Pick<Quiet, 'of'>;
  /** Oldest use first. */
  private readonly tiles = new Map<string, PackedTile>();
  private readonly loading = new Map<string, Promise<PackedTile>>();
  private bytes = 0;

  constructor(base: Base, source: AtlasService, quiet: Pick<Quiet, 'of'>) {
    this.base = base;
    this.source = source;
    this.quiet = quiet;
  }

  async tile(x: number, y: number): Promise<PackedTile> {
    const id = `${x}/${y}`;
    const known = this.tiles.get(id);
    if (known && known.until > this.base.clock.now()) {
      this.tiles.delete(id);
      this.tiles.set(id, known);
      return known;
    }
    let task = this.loading.get(id);
    if (!task) {
      task = this.load(id, x, y).finally(() => this.loading.delete(id));
      this.loading.set(id, task);
    }
    return task;
  }

  /** For the rare client that cannot unpack. */
  plain(tile: PackedTile): Promise<Buffer> {
    return unzip(tile.gzip);
  }

  private async load(id: string, x: number, y: number): Promise<PackedTile> {
    let text: string;
    try {
      const pack = await this.source.pack(x, y);
      // never kept with the map, and never forgotten: without this list there is no map either
      const quiet = await this.quiet.of(tileAt(x, y));
      // the map itself knows some places as well: cliffs, bridges, steps
      text = JSON.stringify(quiet.length ? { ...pack, quiet: [...(pack.quiet ?? []), ...quiet] } : pack);
    } catch (error) {
      // without the tile: a log line must not say which town somebody was looking at
      if (error instanceof AtlasUnavailable && error.retryAfterS === undefined) {
        this.base.log.info('somebody asked for a region without a map');
        throw refuse('notFound', 'There is no map for this region yet');
      }
      this.base.log.error({ reason: (error as Error).name }, 'a region pack could not be made');
      const wait = error instanceof AtlasUnavailable ? error.retryAfterS : undefined;
      throw refuse('busy', 'The map is not available right now', { retryAfter: wait ?? 30 });
    }
    const plain = Buffer.from(text);
    const [br, gz] = await Promise.all([
      brotli(plain, {
        params: { [constants.BROTLI_PARAM_QUALITY]: LEVELS.brotli, [constants.BROTLI_PARAM_SIZE_HINT]: plain.length },
      }),
      zip(plain, { level: LEVELS.gzip }),
    ]);
    const tile: PackedTile = {
      etag: `"${createHash('sha256').update(plain).digest('base64url').slice(0, 27)}"`,
      br,
      gzip: gz,
      until: this.base.clock.now() + KEEP_MS,
    };
    this.remember(id, tile);
    return tile;
  }

  private remember(id: string, tile: PackedTile): void {
    const size = (t: PackedTile | undefined): number => (t ? t.br.length + t.gzip.length : 0);
    this.bytes += size(tile) - size(this.tiles.get(id));
    this.tiles.delete(id);
    this.tiles.set(id, tile);
    for (const [old, t] of this.tiles) {
      if (this.bytes <= MAX_BYTES || old === id) break;
      this.tiles.delete(old);
      this.bytes -= size(t);
    }
  }
}
