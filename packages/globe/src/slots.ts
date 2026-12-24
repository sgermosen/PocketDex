/** Turns map cells into opaque slot numbers and back. */
import { BALANCE, MAX_SLOTS } from '@game/core';
import { keyStream } from './bytes.ts';
import { saltBytes } from './placement.ts';

const HALF_BITS = 6;
const HALF = 1 << HALF_BITS;
const MASK = HALF - 1;
const ROUNDS = 12;
const SLOT_NONCE = 1;

/**
 * A small Feistel network over the 4096 slot numbers: one salt gives one fixed, collision-free order. Every
 * round uses its own table of random numbers from the salt.
 */
export class SlotCode {
  private readonly tables: Uint8Array;

  constructor(salt: string) {
    this.tables = keyStream(saltBytes(salt), SLOT_NONCE, ROUNDS * HALF).map((b) => b & MASK);
  }

  slotOf(cell: number): number {
    if (!Number.isInteger(cell) || cell < 0 || cell >= HALF * HALF) throw new Error(`No such cell: ${cell}`);
    let left = cell >> HALF_BITS;
    let right = cell & MASK;
    for (let r = 0; r < ROUNDS; r++) [left, right] = [right, left ^ this.tables[r * HALF + right]!];
    return (left << HALF_BITS) | right;
  }

  cellOf(slot: number): number {
    let left = slot >> HALF_BITS;
    let right = slot & MASK;
    for (let r = ROUNDS - 1; r >= 0; r--) [left, right] = [right ^ this.tables[r * HALF + left]!, left];
    return (left << HALF_BITS) | right;
  }
}

/** Square cells around the centre of the globe. Cell number = row x across + column. */
export interface CellGrid {
  across: number;
  sizeM: number;
  /** West and south border of the first cell. */
  origin: number;
}

export function cellGrid(radiusM: number): CellGrid {
  const sizeM = BALANCE.spawn.spacingM;
  const across = Math.ceil((2 * radiusM) / sizeM);
  if (across * across > MAX_SLOTS) throw new Error('This globe has more cells than slot numbers');
  return { across, sizeM, origin: (-across * sizeM) / 2 };
}
