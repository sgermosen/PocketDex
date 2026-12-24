import { randomFrom } from '../geometry/math.ts';
import type { ReliefName } from './finishes.ts';

/** Height of a relief 0..1; x and y are tile coordinates, the pattern repeats every 1. */
export type Relief = (x: number, y: number) => number;

const SIZE = 256;

function blurred(source: Float32Array, radius: number): Float32Array {
  const across = new Float32Array(SIZE * SIZE);
  const out = new Float32Array(SIZE * SIZE);
  const n = 2 * radius + 1;
  const wrap = (k: number) => (k + SIZE) % SIZE;
  for (let y = 0; y < SIZE; y++) {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) sum += source[y * SIZE + wrap(k)];
    for (let x = 0; x < SIZE; x++) {
      across[y * SIZE + x] = sum / n;
      sum += source[y * SIZE + wrap(x + radius + 1)] - source[y * SIZE + wrap(x - radius)];
    }
  }
  for (let x = 0; x < SIZE; x++) {
    let sum = 0;
    for (let k = -radius; k <= radius; k++) sum += across[wrap(k) * SIZE + x];
    for (let y = 0; y < SIZE; y++) {
      out[y * SIZE + x] = sum / n;
      sum += across[wrap(y + radius + 1) * SIZE + x] - across[wrap(y - radius) * SIZE + x];
    }
  }
  return out;
}

function stretched(a: Float32Array): Float32Array {
  let low = Infinity;
  let high = -Infinity;
  for (const v of a) {
    if (v < low) low = v;
    if (v > high) high = v;
  }
  return a.map((v) => (v - low) / (high - low));
}

const sampled =
  (map: Float32Array): Relief =>
  (x, y) => {
    const fx = (x - Math.floor(x)) * SIZE;
    const fy = (y - Math.floor(y)) * SIZE;
    const i = Math.floor(fx) % SIZE;
    const j = Math.floor(fy) % SIZE;
    const i1 = (i + 1) % SIZE;
    const j1 = (j + 1) % SIZE;
    const u = fx - Math.floor(fx);
    const v = fy - Math.floor(fy);
    return (
      (map[j * SIZE + i] * (1 - u) + map[j * SIZE + i1] * u) * (1 - v) +
      (map[j1 * SIZE + i] * (1 - u) + map[j1 * SIZE + i1] * u) * v
    );
  };

let made: Record<ReliefName, Relief> | undefined;

/** Height functions of all relief finishes, made once. */
export function reliefs(): Record<ReliefName, Relief> {
  if (made) return made;
  const random = randomFrom(11);
  const noise = new Float32Array(SIZE * SIZE).map(() => random());
  const fine = stretched(blurred(noise, 1));
  const soft = stretched(blurred(noise, 5));
  const wide = stretched(blurred(blurred(noise, 11), 9));
  const fuzz = sampled(fine.map((v, i) => v * 0.65 + soft[i] * 0.35));
  const grain = sampled(wide.map((v, i) => v * 0.55 + soft[i] * 0.3 + fine[i] * 0.15));
  const slow = sampled(wide);
  const fraction = (x: number) => x - Math.floor(x);
  made = {
    flock: fuzz,
    grain,
    /** columns of V shaped loops */
    knit(x, y) {
      const f = fraction(x * 8);
      const half = f < 0.5 ? f * 2 : (1 - f) * 2; // 0 at the column edge, 1 in the middle
      const leg = Math.sqrt(Math.max(0, 1 - (half * 2 - 1) ** 2));
      const along = fraction(y * 9 + half * 0.62);
      return leg * (0.42 + 0.58 * Math.sin(along * Math.PI) ** 0.7);
    },
    /** over-under threads */
    weave(x, y) {
      const [tx, ty] = [x * 12, y * 12];
      const over = (Math.floor(tx) + Math.floor(ty)) % 2 === 0;
      const rx = 1 - Math.abs(fraction(tx) * 2 - 1);
      const ry = 1 - Math.abs(fraction(ty) * 2 - 1);
      const thread = over ? Math.sqrt(rx) * (0.55 + 0.45 * ry) : Math.sqrt(ry) * (0.55 + 0.45 * rx) * 0.92;
      return thread * 0.92 + fuzz(x, y) * 0.08;
    },
    /** growth rings that run along the part */
    wood(x, y) {
      const drift = slow(x, y * 0.25) * 2.4 + slow(x * 2, y * 0.5) * 0.7;
      const ring = 0.5 + 0.5 * Math.sin((x * 5 + drift) * Math.PI * 2);
      return 0.75 * ring ** 0.6 + 0.25 * fuzz(x * 3, y * 0.4);
    },
  };
  return made;
}
