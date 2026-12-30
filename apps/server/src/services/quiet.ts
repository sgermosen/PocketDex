/**
 * Public places that are not safe at the moment. Nobody waits there on any phone: they travel with the map square, so no phone has to
 * tell where it is. Written down by the team with `game quiet`, never by a family.
 */
import type { LatLng, QuietCircle } from '@game/core';
import { M_PER_DEG } from '@game/core';
import type { Tile } from '../atlas/tile.ts';
import { toMetres } from '../atlas/tile.ts';
import type { Queryable } from '../db/index.ts';
import type { ServerClock } from '../lib/clock.ts';
import { utcDay } from '../lib/clock.ts';
import { newId } from '../lib/ids.ts';

/** No free text: nobody shall write down here who has told us, or who lives there. */
export const QUIET_REASONS = ['building', 'water', 'traffic', 'animals', 'crowd', 'private', 'other'] as const;
export type QuietReason = (typeof QUIET_REASONS)[number];
export const QUIET_RADIUS_M = { min: 10, max: 300 } as const;

export interface NewQuietPlace extends LatLng {
  radiusM: number;
  why: QuietReason;
  /** The last day on which nobody waits there, 'YYYY-MM-DD' in UTC. */
  until: string;
}
export interface QuietPlace extends NewQuietPlace {
  id: string;
}

const COLUMNS = 'id, lat, lng, radius_m AS "radiusM", why, until';

export class Quiet {
  private readonly db: Queryable;
  private readonly clock: ServerClock;

  constructor({ db, clock }: { db: Queryable; clock: ServerClock }) {
    this.db = db;
    this.clock = clock;
  }

  async add({ lat, lng, radiusM, why, until }: NewQuietPlace): Promise<QuietPlace> {
    const [added] = await this.db.query<QuietPlace>(
      `INSERT INTO quiet_places (id, lat, lng, radius_m, why, until, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING ${COLUMNS}`,
      [newId(), lat, lng, radiusM, why, until, this.clock.now()],
    );
    return added!;
  }

  /** What counts today, the first one to end on top. */
  list(): Promise<QuietPlace[]> {
    return this.db.query<QuietPlace>(
      `SELECT ${COLUMNS} FROM quiet_places WHERE until >= $1 ORDER BY until, created_at, id`,
      [utcDay(this.clock.now())],
    );
  }

  /** false = there is no such place. */
  async remove(id: string): Promise<boolean> {
    return (await this.db.query('DELETE FROM quiet_places WHERE id = $1', [id])).count > 0;
  }

  /** All circles that touch this square, also those whose middle lies in the one beside it. In its metres, like everything in a pack. */
  async of(tile: Tile): Promise<QuietCircle[]> {
    const margin = QUIET_RADIUS_M.max / M_PER_DEG;
    const { lat } = tile.origin;
    const found = await this.db.query<QuietPlace>(
      `SELECT ${COLUMNS} FROM quiet_places WHERE until >= $1 AND lat BETWEEN $2 AND $3 ORDER BY id`,
      [utcDay(this.clock.now()), lat - margin, lat + tile.height / M_PER_DEG + margin],
    );
    return found.flatMap((place) => {
      const at = toMetres(tile, place);
      const [x, y, r] = [Math.round(at.x), Math.round(at.y), place.radiusM];
      const besideX = Math.max(0, -x, x - tile.width);
      const besideY = Math.max(0, -y, y - tile.height);
      return Math.hypot(besideX, besideY) < r ? [{ x, y, r }] : [];
    });
  }
}
