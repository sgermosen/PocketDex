/** Which chunks a globe has, how detailed each of them is drawn and how many triangles it may use. */

import type { Vec2 } from '@game/core';
import { hypot } from '../geometry/lines.ts';
import type { Detail, GlobeMap, MapChunk } from '../types.ts';

export const CHUNK_M = 256;
export const MAX_CHUNK_TRIANGLES = 25_000;
export const MAX_TRIANGLES = 150_000;
/** Chunks closer to the player than this get all details. */
const DETAIL_M = 170;
/** Somebody who walks along the border of two chunks must not make them change all the time. */
export const LAZY_M = 50;
/** Kept free for the island and its hills. */
const ISLAND_TRIANGLES = 6_300;
/** More than this never makes a chunk look better. */
const ENOUGH: Record<Detail, number> = { 0: 17_000, 1: 3_800, 2: 560 };
/** With less than this the next simpler way of drawing looks better. */
const LEAST: Record<Detail, number> = { 0: 6_000, 1: 2_300, 2: 0 };
/** A dense town still looks complete from far away. */
const FAR_GOOD = 330;
/** The last chunk that gets details leaves this many: otherwise it is drawn again as soon as a closer one needs ten triangles more. */
const SPARE = 250;
/** Farther away than this nobody notices that a simple chunk could get more details: it is not drawn again. */
const SIMPLE_IS_FINE_M = 300;
/** So many chunks lie around a player at most, and so many more should follow in the middle distance. */
const NEAR_CHUNKS = 6;
const MIDDLE_CHUNKS = 9;

/** One square of the map. */
export interface ChunkCell {
  /** "column:row", stable for a globe. */
  id: string;
  /** South-west corner. */
  x0: number;
  y0: number;
  centre: Vec2;
  /** From the player to the closest point of the square. */
  distance: number;
}

export interface ChunkPlan extends ChunkCell {
  detail: Detail;
  /** The most triangles that this chunk may have. */
  limit: number;
  /** What is on the screen can stay. */
  keep?: boolean;
}

type Shown = Pick<MapChunk, 'detail' | 'triangles'>;

export interface PlanOptions {
  /** The most triangles of all documents of the map together. */
  maxTriangles?: number;
  /** Chunks closer to the player than this get all details, as far as the budget allows it. Default 170 m. */
  detailM?: number;
}

const beyond = (column: number, row: number, x: number, y: number): number => {
  const half = CHUNK_M / 2;
  return hypot(Math.max(0, Math.abs(x - column * CHUNK_M) - half), Math.max(0, Math.abs(y - row * CHUNK_M) - half));
};

/** All squares of the globe, the closest one first. */
export function cellsOf(map: GlobeMap, focus: Vec2 = { x: 0, y: 0 }): ChunkCell[] {
  const n = Math.ceil((map.radiusM - CHUNK_M / 2) / CHUNK_M);
  const cells: ChunkCell[] = [];
  for (let row = -n; row <= n; row++) {
    for (let column = -n; column <= n; column++) {
      if (beyond(column, row, 0, 0) >= map.radiusM - 1) continue;
      const [x, y] = [column * CHUNK_M, row * CHUNK_M];
      cells.push({
        id: `${column}:${row}`,
        x0: x - CHUNK_M / 2,
        y0: y - CHUNK_M / 2,
        centre: { x, y },
        distance: beyond(column, row, focus.x, focus.y),
      });
    }
  }
  return cells.sort((a, b) => a.distance - b.distance || (a.id < b.id ? -1 : 1));
}

/**
 * Shares the triangles between the chunks, from the closest to the farthest. What a chunk does not need goes to the
 * next ones, and there is always enough left to show the rest of the globe at least in a simple way.
 */
export class Budget {
  private left: number;
  private rest: number;
  private readonly detailM: number;
  private readonly limits: Record<Detail, number>;

  constructor(chunks: number, { maxTriangles = MAX_TRIANGLES, detailM = DETAIL_M }: PlanOptions = {}) {
    const total = Math.max(0, maxTriangles - ISLAND_TRIANGLES);
    this.left = total;
    this.rest = chunks;
    this.detailM = detailM;
    const far = Math.floor(
      Math.min(ENOUGH[2], Math.max(Math.min(FAR_GOOD, (total * 0.7) / chunks), (total * 0.35) / chunks)),
    );
    const near = (total - chunks * far - MIDDLE_CHUNKS * ENOUGH[1] * 0.45) / Math.min(NEAR_CHUNKS, chunks);
    this.limits = {
      0: Math.floor(Math.min(MAX_CHUNK_TRIANGLES, ENOUGH[0], Math.max(LEAST[0], near))),
      1: ENOUGH[1],
      2: far,
    };
  }

  /** What the next chunk may look like. `shown` = how it looks now: it stays like that as long as it is good enough. */
  next(cell: ChunkCell, shown?: Shown): ChunkPlan {
    this.rest--;
    const free = this.left - this.rest * this.limits[2];
    const wished = this.wish(cell.distance, shown?.detail);
    if (
      shown &&
      shown.triangles <= free &&
      (shown.detail === wished || (wished === 1 && shown.detail === 2 && cell.distance > SIMPLE_IS_FINE_M))
    ) {
      return {
        ...cell,
        detail: shown.detail,
        limit: Math.min(free, Math.max(shown.triangles, this.limits[shown.detail])),
        keep: true,
      };
    }
    for (const detail of [0, 1] as const) {
      const limit = Math.min(this.limits[detail], free - (detail ? SPARE : 0));
      if (detail >= wished && limit >= LEAST[detail]) return { ...cell, detail, limit, keep: false };
    }
    return { ...cell, detail: 2, limit: Math.min(this.limits[2], free), keep: shown?.detail === 2 };
  }

  /** The middle level is for everybody else, as long as there are triangles left. */
  private wish(distance: number, shown?: Detail): Detail {
    return distance <= this.detailM + (shown === 0 ? LAZY_M : 0) ? 0 : 1;
  }

  /** Has to be called after every `next` with the triangles that were really used. */
  spend(triangles: number): void {
    this.left -= triangles;
  }
}
