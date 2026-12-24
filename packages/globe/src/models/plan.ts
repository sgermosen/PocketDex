/** Which chunks a globe has, and how much of the triangle budget each of them may use. */
import type { Vec2 } from '@game/core';
import type { Detail, GlobeMap } from '../types.ts';

export const CHUNK_M = 256;
export const MAX_CHUNK_TRIANGLES = 25_000;
export const MAX_TRIANGLES = 150_000;
/** Kept free for the island and its hills. */
const ISLAND_TRIANGLES = 4_500;

export interface ChunkPlan {
  /** "column:row", stable for a globe. */
  id: string;
  /** South-west corner. */
  x0: number;
  y0: number;
  centre: Vec2;
  detail: Detail;
  /** From the player to the closest point of the chunk. */
  distance: number;
  /** The most triangles that this chunk may have. */
  limit: number;
}

export interface PlanOptions {
  /** The most triangles of all documents of the map together. */
  maxTriangles?: number;
  /** Chunks that are closer to the player than this get all details, if the budget allows it. */
  detailM?: number;
}

interface Budget {
  /** Up to these distances chunks are drawn with detail 0 and 1. */
  nearM: number;
  middleM: number;
  limits: Record<Detail, number>;
}

/** With so many triangles a dense town still looks complete. */
const GOOD: Record<Detail, number> = { 0: 9_000, 1: 2_300, 2: 330 };

const beyond = (column: number, row: number, x: number, y: number): number => {
  const half = CHUNK_M / 2;
  return Math.hypot(Math.max(0, Math.abs(x - column * CHUNK_M) - half), Math.max(0, Math.abs(y - row * CHUNK_M) - half));
};

/** The most chunks that can lie within `reach` of a player, wherever the player stands. */
function mostWithin(reach: number): number {
  const n = Math.ceil(Math.min(reach, 2_500) / CHUNK_M) + 1;
  let most = 0;
  for (const x of [0, 0.25, 0.5]) {
    for (const y of [0, 0.25, 0.5]) {
      let count = 0;
      for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) if (beyond(i, j, x * CHUNK_M, y * CHUNK_M) <= reach) count++;
      most = Math.max(most, count);
    }
  }
  return most;
}

/**
 * The same for the whole life of a globe: when the player walks on, single chunks can be drawn again without counting
 * all others.
 */
function budgetOf(chunks: number, maxTriangles: number, detailM: number): Budget {
  const total = maxTriangles - ISLAND_TRIANGLES;
  for (const [wishM, middleM] of [[170, 4_000], [170, 700], [170, 460], [128, 460], [128, 340]] as const) {
    const nearM = Math.min(wishM, detailM);
    const near = Math.min(chunks, mostWithin(nearM));
    const middle = Math.max(1, Math.min(chunks - near, mostWithin(middleM) - near));
    const far = Math.max(1, chunks - near - middle);
    // the middle distance gets less before the player's surroundings do
    for (const share of [0.3, 0]) {
      const farLimit = Math.floor(Math.min(900, Math.max(GOOD[2], (total * 0.3) / far)));
      const middleLimit = Math.floor(Math.min(3_600, Math.max(GOOD[1], (total * share) / middle)));
      const nearLimit = Math.floor((total - far * farLimit - middle * middleLimit) / near);
      if (nearLimit >= GOOD[0]) return { nearM, middleM, limits: { 0: Math.min(MAX_CHUNK_TRIANGLES, nearLimit), 1: middleLimit, 2: farLimit } };
    }
  }
  // a very small budget: every chunk gets the same share of what it needs to look good
  const [nearM, middleM] = [128, 340];
  const near = mostWithin(nearM);
  const poor = total / (near * GOOD[0] + (mostWithin(middleM) - near) * GOOD[1] + chunks * GOOD[2]);
  return { nearM, middleM, limits: { 0: Math.floor(GOOD[0] * poor), 1: Math.floor(GOOD[1] * poor), 2: Math.floor(GOOD[2] * poor) } };
}

/** All chunks of the globe, the closest one first. */
export function planChunks(map: GlobeMap, focus: Vec2 = { x: 0, y: 0 }, { maxTriangles = MAX_TRIANGLES, detailM = 170 }: PlanOptions = {}): ChunkPlan[] {
  const n = Math.ceil((map.radiusM - CHUNK_M / 2) / CHUNK_M);
  const cells: Array<[column: number, row: number]> = [];
  for (let row = -n; row <= n; row++) for (let column = -n; column <= n; column++) if (beyond(column, row, 0, 0) < map.radiusM - 1) cells.push([column, row]);
  const { nearM, middleM, limits } = budgetOf(cells.length, maxTriangles, detailM);
  return cells
    .map(([column, row]): ChunkPlan => {
      const distance = beyond(column, row, focus.x, focus.y);
      const detail: Detail = distance <= nearM ? 0 : distance <= middleM ? 1 : 2;
      const [x, y] = [column * CHUNK_M, row * CHUNK_M];
      return { id: `${column}:${row}`, x0: x - CHUNK_M / 2, y0: y - CHUNK_M / 2, centre: { x, y }, detail, distance, limit: limits[detail] };
    })
    .sort((a, b) => a.distance - b.distance || (a.id < b.id ? -1 : 1));
}
