/** Fast Fourier transform and the spectra that the checks and the tests look at. */
import type { Mono } from './basics.ts';
import { SAMPLE_RATE, TAU } from './basics.ts';

const waves = new Map<number, Float64Array>();

/** A quarter more than one turn of a sine: the cosine is the same table, read a quarter further on. */
function waveOf(n: number): Float64Array {
  let wave = waves.get(n);
  if (!wave) {
    wave = Float64Array.from({ length: n + n / 4 + 1 }, (_, i) => Math.sin((TAU * i) / n));
    waves.set(n, wave);
  }
  return wave;
}

/** In place, length must be a power of two. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  const wave = waveOf(n);
  const quarter = n / 4;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      const r = re[i]!;
      const m = im[i]!;
      re[i] = re[j]!;
      im[i] = im[j]!;
      re[j] = r;
      im[j] = m;
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const step = n / size;
    for (let a = 0; a < n; a += size) {
      for (let k = 0; k < half; k++) {
        const c = wave[k * step + quarter]!;
        const s = -wave[k * step]!;
        const b = a + k + half;
        const xr = re[b]! * c - im[b]! * s;
        const xi = re[b]! * s + im[b]! * c;
        re[b] = re[a + k]! - xr;
        im[b] = im[a + k]! - xi;
        re[a + k]! += xr;
        im[a + k]! += xi;
      }
    }
  }
}

/** Power per bin of one Hann window that starts at `from`. Samples outside of the buffer count as silence. */
export function powerAt(buffer: Mono, from: number, size: number): Float64Array {
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  const wave = waveOf(size);
  for (let i = 0; i < size; i++) re[i] = (buffer[from + i] ?? 0) * (0.5 - 0.5 * wave[i + size / 4]!);
  fft(re, im);
  const out = new Float64Array(size / 2 + 1);
  for (let i = 0; i < out.length; i++) out[i] = (re[i]! ** 2 + im[i]! ** 2) / (size * size * 0.09375);
  return out;
}

/** Average power spectrum of the whole buffer. Without overlap it takes half the time and is still exact enough. */
export function averagePower(buffer: Mono, size = 4096, overlap = true): Float64Array {
  const out = new Float64Array(size / 2 + 1);
  const hop = overlap ? size / 2 : size;
  const count = Math.max(1, Math.floor((buffer.length - size) / hop) + 1);
  for (let k = 0; k < count; k++) {
    const p = powerAt(buffer, k * hop, size);
    for (let i = 0; i < out.length; i++) out[i]! += p[i]! / count;
  }
  return out;
}

/** Energy between two frequencies of a spectrum made by `averagePower` or `powerAt`. */
export function bandPower(power: Float64Array, low: number, high: number): number {
  const perBin = SAMPLE_RATE / ((power.length - 1) * 2);
  let sum = 0;
  for (let i = Math.max(1, Math.ceil(low / perBin)); i < power.length && i * perBin < high; i++) sum += power[i]!;
  return sum;
}
