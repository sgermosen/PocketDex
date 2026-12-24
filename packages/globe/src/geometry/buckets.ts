/** Fast "what is near here?" for thousands of small things on the map. */
import type { Box } from './lines.ts';

/** Square buckets over the area -half..half. An item is listed in every bucket that its box touches. */
export class Buckets {
  readonly sizeM: number;
  readonly across: number;
  private readonly half: number;
  private readonly start: Uint32Array;
  private readonly items: Uint32Array;

  constructor(half: number, sizeM: number, count: number, boxOf: (index: number, box: Box) => void) {
    this.half = half;
    this.sizeM = sizeM;
    this.across = Math.max(1, Math.ceil((2 * half) / sizeM));
    const box: Box = { x0: 0, y0: 0, x1: 0, y1: 0 };
    const start = new Uint32Array(this.across * this.across + 1);
    const each = (visit: (bucket: number, index: number) => void): void => {
      for (let index = 0; index < count; index++) {
        boxOf(index, box);
        const i1 = this.line(box.x1);
        const j1 = this.line(box.y1);
        for (let j = this.line(box.y0); j <= j1; j++)
          for (let i = this.line(box.x0); i <= i1; i++) visit(j * this.across + i, index);
      }
    };
    each((bucket) => {
      start[bucket + 1]!++;
    });
    for (let i = 1; i < start.length; i++) start[i]! += start[i - 1]!;
    const items = new Uint32Array(start[start.length - 1]!);
    const at = start.slice();
    each((bucket, index) => {
      items[at[bucket]!++] = index;
    });
    this.start = start;
    this.items = items;
  }

  /** Column or row of a coordinate, kept inside the area. */
  line(v: number): number {
    const i = Math.floor((v + this.half) / this.sizeM);
    return i < 0 ? 0 : i >= this.across ? this.across - 1 : i;
  }

  /** Visits every item near the box, some of them more than once. Return true to stop. */
  near(x0: number, y0: number, x1: number, y1: number, visit: (index: number) => unknown): void {
    const i1 = this.line(x1);
    const j1 = this.line(y1);
    for (let j = this.line(y0); j <= j1; j++) {
      for (let i = this.line(x0); i <= i1; i++) {
        const bucket = j * this.across + i;
        for (let k = this.start[bucket]!; k < this.start[bucket + 1]!; k++) if (visit(this.items[k]!) === true) return;
      }
    }
  }
}
