/** Loudness as people hear it: ITU-R BS.1770 (LUFS) for whole pieces, a 125 ms window for single short sounds. */
import type { Mono, Stereo } from './basics.ts';
import { samples } from './basics.ts';
import { applyFilter } from './filters.ts';

const PRE = {
  b0: 1.5308412300503478,
  b1: -2.6509799951547297,
  b2: 1.1690790799215869,
  a1: -1.6636551132560204,
  a2: 0.7125954280732254,
};
const RLB = { b0: 1, b1: -2, b2: 1, a1: -1.9891696736297957, a2: 0.9891990357870394 };

/** The ear hears bass less and presence more. These two filters copy that (coefficients for 44.1 kHz). */
export const weighted = (channel: Mono): Mono => applyFilter(applyFilter(channel.slice(), PRE), RLB);

const toLufs = (meanSquare: number): number => -0.691 + 10 * Math.log10(Math.max(meanSquare, 1e-12));

/** Mean square of all channels in blocks of `window` seconds, every `step` seconds. */
function blocks(channels: Mono[], window: number, step: number): number[] {
  const size = Math.max(1, samples(window));
  const hop = Math.max(1, samples(step));
  const length = channels[0]!.length;
  const running = new Float64Array(length + 1);
  for (let i = 0; i < length; i++) {
    let sum = 0;
    for (const c of channels) sum += c[i]! * c[i]!;
    running[i + 1] = running[i]! + sum;
  }
  if (length <= size) return [running[length]! / size];
  const out: number[] = [];
  for (let at = 0; at + size <= length; at += hop) out.push((running[at + size]! - running[at]!) / size);
  return out;
}

const channelsOf = (sound: Stereo | Mono): Mono[] =>
  sound instanceof Float32Array ? [sound, sound] : [sound.left, sound.right];
const mean = (list: number[]): number => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);

/** Integrated loudness in LUFS with the two standard gates. A mono file counts as two equal loudspeakers. */
export function loudnessOf(sound: Stereo | Mono): number {
  const all = blocks(channelsOf(sound).map(weighted), 0.4, 0.1);
  const audible = all.filter((b) => toLufs(b) > -70);
  if (!audible.length) return -120;
  const gate = toLufs(mean(audible)) - 10;
  return toLufs(mean(audible.filter((b) => toLufs(b) > gate)));
}

/** Loudest 125 ms: how loud a tap, a pop or a bell feels. Same scale as LUFS. */
export const loudestMoment = (sound: Stereo | Mono): number =>
  toLufs(Math.max(...blocks(channelsOf(sound).map(weighted), 0.125, 0.01)));

/** Loudness over time, one value every 100 ms, for checks and pictures. */
export const loudnessCurve = (sound: Stereo | Mono, window = 0.4): number[] =>
  blocks(channelsOf(sound).map(weighted), window, 0.1).map(toLufs);

/** Highest point of the curve between the samples (4 times oversampled), as a factor. */
export function truePeakOf(buffer: Mono): number {
  let peak = 0;
  const n = buffer.length;
  for (let i = 0; i < n; i++) {
    const here = Math.abs(buffer[i]!);
    if (here > peak) peak = here;
    if (here < peak * 0.6) continue;
    for (const phase of TRUE_PEAK_TAPS) {
      let y = 0;
      for (let k = 0; k < phase.length; k++) y += (buffer[i + k - 5] ?? 0) * phase[k]!;
      if (Math.abs(y) > peak) peak = Math.abs(y);
    }
  }
  return peak;
}

/** Windowed sinc at a quarter, a half and three quarters of a sample. */
const TRUE_PEAK_TAPS = [0.25, 0.5, 0.75].map((offset) =>
  Array.from({ length: 12 }, (_, k) => {
    const x = k - 5 - offset;
    const window = 0.5 + 0.5 * Math.cos((Math.PI * x) / 6.5);
    return x === 0 ? 1 : (Math.sin(Math.PI * x) / (Math.PI * x)) * window;
  }),
);
