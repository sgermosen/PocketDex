/** Listens with numbers: everything about one finished file that can be said without knowing what it should be. */
import type { Mono, Stereo } from '../dsp/basics.ts';
import { decibels, FRAME, rmsOf, SAMPLE_RATE, samples } from '../dsp/basics.ts';
import { loudestMoment, loudnessOf, truePeakOf } from '../dsp/loudness.ts';
import type { BandLevel } from '../mix/balance.ts';
import { harshness, octaves, spectrumOf } from '../mix/balance.ts';
import type { AudioTiming } from './mp4.ts';

export interface Measurement {
  samples: number;
  /** Integrated loudness and the loudest 125 ms, in LUFS. */
  loudness: number;
  loudest: number;
  /** Highest point between the samples, in dBTP. */
  peak: number;
  /** Constant offset of the whole curve, in dBFS. */
  offset: number;
  /** Seconds before anything can be heard, and after everything has been said. */
  quietStart: number;
  quietEnd: number;
  /** Longest silence in between, in seconds. */
  gap: number;
  /** Energy of every octave in decibels. */
  octaves: BandLevel[];
  /** Share of 2 to 5 kHz in the energy, in decibels. */
  harshness: number;
  /** 1 = mono, 0 = wide, below 0 = parts vanish on a phone with one loudspeaker. */
  correlation: number;
  /** Loudness lost when both channels are added, in decibels. */
  monoLoss: number;
}

/** How sharp the curve bends at every sample. Tones hardly count, a click is a needle. */
function bends(buffer: Mono, loop: boolean): Float32Array {
  const n = buffer.length;
  const out = new Float32Array(n);
  let [a, b, c] = loop ? [buffer[n - 2]!, buffer[n - 1]!, buffer[0]!] : [0, 0, buffer[0]!];
  for (let i = 0; i < n; i++) {
    const d = i + 1 < n ? buffer[i + 1]! : loop ? buffer[0]! : 0;
    out[i] = Math.abs(d - 3 * c + 3 * b - a);
    [a, b, c] = [b, c, d];
  }
  return out;
}

const NEAR = 48;
const AROUND = 400;

/** The bend at a place divided by the average bends before and after it, whichever is stronger. */
function sharpness(bend: Float32Array): (i: number) => number {
  const n = bend.length;
  const sums = new Float64Array(3 * n + 1);
  for (let i = 0; i < 3 * n; i++) sums[i + 1] = sums[i]! + bend[i % n]!;
  const average = (from: number, to: number): number => (sums[to + n]! - sums[from + n]!) / (to - from);
  return (i) =>
    bend[i]! / (Math.max(average(i - NEAR - AROUND, i - NEAR), average(i + NEAR, i + NEAR + AROUND)) + 2e-5);
}

/** Smaller edges than this drown in any room. */
const AUDIBLE_EDGE = 0.012;
const CLICK = 40;

/** Where single samples jump out of a calm neighbourhood, in seconds. */
export function clicksIn(buffer: Mono, loop: boolean): number[] {
  if (buffer.length < 2 * (NEAR + AROUND)) return [];
  const bend = bends(buffer, loop);
  const sharp = sharpness(bend);
  const found: number[] = [];
  const edge = loop ? 0 : 200;
  for (let i = edge; i < buffer.length - edge; i++) {
    if (bend[i]! < AUDIBLE_EDGE || sharp(i) < CLICK) continue;
    found.push(i / SAMPLE_RATE);
    i += NEAR;
  }
  return found;
}

/** The edge between the end and the beginning of a loop against the edges around it. 1 = like everywhere else. */
export function seamOf(channels: readonly Mono[]): number {
  return Math.max(
    ...channels.map((channel) => {
      const sharp = sharpness(bends(channel, true));
      let worst = 0;
      for (let i = -2; i <= 2; i++) worst = Math.max(worst, sharp((i + channel.length) % channel.length));
      return worst;
    }),
  );
}

/** True when the decoded frame behind a loop is the first frame of the loop: players then never hear where it closes. */
export function repeats(all: Mono, { editStart, editLength }: Pick<AudioTiming, 'editStart' | 'editLength'>): boolean {
  for (let i = editStart; i < editStart + FRAME; i++) {
    const again = all[i + editLength];
    if (again === undefined || Math.abs(again - all[i]!) > 1e-6) return false;
  }
  return true;
}

/** Loudness in steps of 10 ms, loud enough to notice = within 38 dB of the loudest step. */
function silences(buffer: Mono): Pick<Measurement, 'quietStart' | 'quietEnd' | 'gap'> {
  const step = samples(0.01);
  const levels: number[] = [];
  for (let at = 0; at < buffer.length; at += step) levels.push(rmsOf(buffer, at, Math.min(buffer.length, at + step)));
  const floor = Math.max(...levels) * 0.0126;
  const heard = levels.map((level) => level >= floor);
  const first = heard.indexOf(true);
  const last = heard.lastIndexOf(true);
  let gap = 0;
  let longest = 0;
  for (let i = first; i <= last; i++) {
    gap = heard[i] ? 0 : gap + 1;
    longest = Math.max(longest, gap);
  }
  return { quietStart: first * 0.01, quietEnd: (levels.length - 1 - last) * 0.01, gap: longest * 0.01 };
}

const mean = (buffer: Mono): number => {
  let sum = 0;
  for (let i = 0; i < buffer.length; i++) sum += buffer[i]!;
  return sum / buffer.length;
};

function widthOf({ left, right }: Stereo): Pick<Measurement, 'correlation' | 'monoLoss'> {
  let ll = 0;
  let rr = 0;
  let lr = 0;
  for (let i = 0; i < left.length; i++) {
    ll += left[i]! ** 2;
    rr += right[i]! ** 2;
    lr += left[i]! * right[i]!;
  }
  return {
    correlation: lr / Math.sqrt(ll * rr + 1e-20),
    monoLoss: -10 * Math.log10((ll + rr + 2 * lr) / 2 / (ll + rr + 1e-20) + 1e-20),
  };
}

export function measure(channels: readonly Mono[]): Measurement {
  const sound: Stereo = { left: channels[0]!, right: channels[1] ?? channels[0]! };
  const spectrum = spectrumOf(sound, false);
  return {
    samples: sound.left.length,
    loudness: loudnessOf(sound),
    loudest: loudestMoment(sound),
    peak: decibels(Math.max(...channels.map(truePeakOf))),
    offset: decibels(Math.max(...channels.map((channel) => Math.abs(mean(channel))))),
    ...silences(sound.left),
    octaves: octaves(spectrum),
    harshness: harshness(spectrum),
    ...widthOf(sound),
  };
}

/** What the encoder has added, against the sound itself, in decibels. */
export function codingNoise(original: readonly Mono[], played: readonly Mono[]): number {
  let signal = 0;
  let noise = 0;
  original.forEach((channel, c) => {
    for (let i = 0; i < channel.length; i++) {
      signal += channel[i]! ** 2;
      noise += (channel[i]! - (played[c]?.[i] ?? 0)) ** 2;
    }
  });
  return 10 * Math.log10((noise + 1e-12) / (signal + 1e-12));
}
