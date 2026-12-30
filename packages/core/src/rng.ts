/** Deterministic randomness. The engine never calls Math.random(). */

/** 32-bit hash of any mix of strings and numbers. Stable on every platform. */
export function hash32(...parts: Array<string | number>): number {
  let h = 0x811c9dc5;
  for (const part of parts) {
    const s = typeof part === 'number' ? `n${part}` : `s${part}`;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    h ^= 0x2f;
    h = Math.imul(h, 0x01000193);
  }
  // final avalanche (murmur3)
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Hash mapped to [0, 1). */
export const hash01 = (...parts: Array<string | number>): number => hash32(...parts) / 4294967296;

/** Small seedable generator (mulberry32). */
export class Rng {
  private a: number;

  constructor(seed: number) {
    this.a = seed >>> 0;
  }

  /** Next float in [0, 1). */
  next(): number {
    this.a = (this.a + 0x6d2b79f5) >>> 0;
    let t = this.a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Integer in [min, max], both inclusive. */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  chance(p: number): boolean {
    return this.next() < p;
  }

  /** For lists that never change. Whoever can come and go with an update or from the console is chosen with choose(). */
  pick<T>(list: readonly T[]): T {
    if (!list.length) throw new Error('Rng.pick: empty list');
    return list[Math.floor(this.next() * list.length)]!;
  }

  /** Picks an entry with probability proportional to its weight. */
  weighted<T>(list: ReadonlyArray<readonly [value: T, weight: number]>): T {
    let total = 0;
    for (const [, w] of list) total += Math.max(0, w);
    if (total <= 0) throw new Error('Rng.weighted: no positive weights');
    let roll = this.next() * total;
    for (const [value, w] of list) {
      roll -= Math.max(0, w);
      if (roll < 0) return value;
    }
    return list[list.length - 1]![0];
  }

  /**
   * The list in a random order, a bigger weight sooner. Everybody in it has their own dice: somebody new, or somebody who
   * rests, moves nobody else. Otherwise one changed creature would exchange all the others, and an older app, or a phone
   * without a network, would meet somebody else than the server.
   */
  order<T>(list: readonly T[], idOf: (entry: T) => string, weightOf: (entry: T) => number = () => 1): T[] {
    const seed = this.int(0, 0xffffffff);
    return list
      .filter((entry) => weightOf(entry) > 0)
      .map((entry) => ({ entry, waits: -Math.log(1 - hash01(seed, idOf(entry))) / weightOf(entry) }))
      .sort((a, b) => a.waits - b.waits)
      .map(({ entry }) => entry);
  }

  /** The first one of order(). */
  choose<T>(list: readonly T[], idOf: (entry: T) => string, weightOf?: (entry: T) => number): T {
    const order = this.order(list, idOf, weightOf);
    if (!order.length) throw new Error('Rng.choose: nobody to choose from');
    return order[0]!;
  }

  /** New shuffled array. */
  shuffle<T>(list: readonly T[]): T[] {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [out[i], out[j]] = [out[j]!, out[i]!];
    }
    return out;
  }
}
