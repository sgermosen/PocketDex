/** Seeded randomness: the same seed always gives the same sound, so a build can be repeated and cached. */

function hashText(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h ^= h >>> 15;
  h = Math.imul(h, 0x2c1b3c6d);
  h ^= h >>> 12;
  return h >>> 0;
}

export class Random {
  #state: number;
  readonly #seed: string;

  constructor(seed: string) {
    this.#seed = seed;
    this.#state = hashText(seed);
  }

  /** 0 up to but not including 1. */
  next(): number {
    this.#state = (this.#state + 0x6d2b79f5) >>> 0;
    let t = this.#state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  between(low: number, high: number): number {
    return low + this.next() * (high - low);
  }

  /** Bell curve around `centre`, never more than three times `spread` away. */
  around(centre: number, spread: number): number {
    const g = Math.sqrt(-2 * Math.log(1 - this.next())) * Math.cos(Math.PI * 2 * this.next());
    return centre + spread * Math.max(-3, Math.min(3, g));
  }

  chance(share: number): boolean {
    return this.next() < share;
  }

  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.next() * list.length)]!;
  }

  /** An independent stream that does not depend on how many numbers were drawn before. */
  fork(label: string): Random {
    return new Random(`${this.#seed}/${label}`);
  }
}
