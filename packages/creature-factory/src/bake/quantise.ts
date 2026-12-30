import type { IndexedImage } from './png.ts';

/** Reduces an RGBA picture to a palette of at most 256 colours with alpha. Deterministic. */
interface Bin {
  /** Mean colour, weighted by opacity, and mean alpha; all 0..255. */
  c: number[];
  n: number;
}

const keyOf = (r: number, g: number, b: number, a: number): number =>
  a === 0 ? 0 : (((r >> 3) << 15) | ((g >> 3) << 10) | ((b >> 3) << 5) | (a >> 3)) + 1;

/** Invisible pixels have no colour, half visible ones only half a one. */
function distance(p: readonly number[], q: readonly number[]): number {
  const w = (p[3] + q[3]) / 510;
  const r = (p[0] - q[0]) * w;
  const g = (p[1] - q[1]) * w;
  const b = (p[2] - q[2]) * w;
  const a = p[3] - q[3];
  return r * r * 0.9 + g * g * 1.4 + b * b * 0.7 + a * a * 1.2;
}

function histogram(rgba: Uint8ClampedArray): Bin[] {
  const bins = new Map<number, Bin>();
  for (let i = 0; i < rgba.length; i += 4) {
    const a = rgba[i + 3];
    const key = keyOf(rgba[i], rgba[i + 1], rgba[i + 2], a);
    let bin = bins.get(key);
    if (!bin) {
      bin = { c: [0, 0, 0, 0], n: 0 };
      bins.set(key, bin);
    }
    for (let k = 0; k < 4; k++) bin.c[k] += a === 0 ? 0 : rgba[i + k];
    bin.n++;
  }
  return [...bins.entries()]
    .sort((x, y) => x[0] - y[0])
    .map(([, bin]) => ({ c: bin.c.map((v) => v / bin.n), n: bin.n }));
}

const meanOf = (bins: readonly Bin[]): number[] => {
  const sum = [0, 0, 0, 0];
  let n = 0;
  let solid = 0;
  for (const bin of bins) {
    const w = bin.n * (bin.c[3] / 255);
    for (let k = 0; k < 3; k++) sum[k] += bin.c[k] * w;
    sum[3] += bin.c[3] * bin.n;
    n += bin.n;
    solid += w;
  }
  return [...sum.slice(0, 3).map((v) => (solid ? v / solid : 0)), sum[3] / n];
};

/** Splits the most uneven box again and again. */
function medianCut(bins: Bin[], wanted: number): number[][] {
  interface Group {
    bins: Bin[];
    spread: number;
    axis: number;
  }
  const group = (list: Bin[]): Group => {
    const mean = meanOf(list);
    const spread = [0, 0, 0, 0];
    for (const bin of list) {
      const w = bin.c[3] / 255;
      // a gentle exponent: small details such as highlights must not lose against large flat areas
      const weight = bin.n ** 0.7;
      for (let k = 0; k < 4; k++) spread[k] += ((bin.c[k] - mean[k]) * (k < 3 ? w : 1)) ** 2 * weight;
    }
    const axis = spread.indexOf(Math.max(...spread));
    return { bins: list, spread: list.length > 1 ? spread[axis] : 0, axis };
  };
  const groups = [group(bins)];
  while (groups.length < wanted) {
    let worst = 0;
    for (let i = 1; i < groups.length; i++) if (groups[i].spread > groups[worst].spread) worst = i;
    const { bins: list, spread, axis } = groups[worst];
    if (spread === 0) break;
    list.sort((x, y) => x.c[axis] - y.c[axis]);
    const mean = meanOf(list)[axis];
    let cut = list.findIndex((bin) => bin.c[axis] > mean);
    if (cut <= 0) cut = list.length >> 1;
    groups[worst] = group(list.slice(0, cut));
    groups.push(group(list.slice(cut)));
  }
  return groups.map((g) => meanOf(g.bins));
}

function nearest(palette: readonly number[][], c: readonly number[]): number {
  let best = 0;
  let least = Infinity;
  for (let i = 0; i < palette.length; i++) {
    const d = distance(c, palette[i]);
    if (d < least) {
      least = d;
      best = i;
    }
  }
  return best;
}

export interface Quantised extends IndexedImage {
  /** Mean error per visible channel, 0..255. */
  error: number;
}

export function quantise(rgba: Uint8ClampedArray, width: number, height: number, colours = 256): Quantised {
  const bins = histogram(rgba);
  let palette = medianCut([...bins], colours);
  for (let round = 0; round < 3; round++) {
    const members: Bin[][] = palette.map(() => []);
    for (const bin of bins) members[nearest(palette, bin.c)].push(bin);
    palette = members.map((list, i) => (list.length ? meanOf(list) : palette[i]));
  }
  const rounded = palette.map((c) => c.map((v) => Math.round(Math.min(255, Math.max(0, v)))));
  const known = new Map<number, number>();
  const indices = new Uint8Array(width * height);
  let error = 0;
  for (let i = 0; i < indices.length; i++) {
    const [r, g, b, a] = [rgba[i * 4], rgba[i * 4 + 1], rgba[i * 4 + 2], rgba[i * 4 + 3]];
    // a fixed pattern of tiny offsets hides the steps of soft fades and compresses better than error diffusion
    const nudge = a === 0 ? 0 : (((((i % width) * 5) ^ (Math.floor(i / width) * 3)) & 3) - 1.5) * 2.2;
    const clampByte = (v: number) => Math.min(255, Math.max(0, Math.round(v + nudge)));
    const [r1, g1, b1] = [clampByte(r), clampByte(g), clampByte(b)];
    const key = keyOf(r1, g1, b1, a) * 2 + (r1 + g1 + b1 > r + g + b ? 1 : 0);
    let index = known.get(key);
    if (index === undefined) {
      index = nearest(rounded, a === 0 ? [0, 0, 0, 0] : [r1, g1, b1, a]);
      known.set(key, index);
    }
    indices[i] = index;
    if (a)
      error +=
        (Math.abs(rounded[index][0] - r) + Math.abs(rounded[index][1] - g) + Math.abs(rounded[index][2] - b)) / 3;
  }
  return {
    width,
    height,
    palette: Uint8Array.from(rounded.flat()),
    indices,
    error: error / indices.length,
  };
}
