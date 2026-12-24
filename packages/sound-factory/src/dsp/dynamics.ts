/** Glue, warmth and safety for finished mixes. `loop` = the end of the buffer flows into its start. */
import type { Mono, Stereo } from './basics.ts';
import { decibels, gain, SAMPLE_RATE, samples } from './basics.ts';

/** Follows a level: quick upwards, slow downwards. */
const speed = (seconds: number): number => 1 - Math.exp(-1 / (seconds * SAMPLE_RATE));

export interface Glue {
  /** Level in dBFS above which it starts to hold back. */
  threshold: number;
  ratio: number;
  attack: number;
  release: number;
}

/** Bus compressor with a soft knee. It only takes away: there is no make-up gain, the loudness step does that. */
export function compress(sound: Stereo, glue: Glue, loop: boolean): Stereo {
  const { left, right } = sound;
  const n = left.length;
  const up = speed(glue.attack);
  const down = speed(glue.release);
  const knee = 8;
  let level = 0;
  let held = 0;
  const before = loop ? Math.min(n, samples(glue.release * 8)) : 0;
  const reduction = new Float32Array(n);
  for (let i = -before; i < n; i++) {
    const at = i < 0 ? i + n : i;
    const power = (left[at]! ** 2 + right[at]! ** 2) / 2;
    level += (power - level) * up;
    const over = 10 * Math.log10(level + 1e-10) - glue.threshold;
    const wanted =
      over <= -knee / 2
        ? 0
        : over >= knee / 2
          ? over * (1 - 1 / glue.ratio)
          : ((over + knee / 2) ** 2 / (2 * knee)) * (1 - 1 / glue.ratio);
    held += (wanted - held) * (wanted > held ? up : down);
    if (i >= 0) reduction[i] = held;
  }
  for (let i = 0; i < n; i++) {
    const g = gain(-reduction[i]!);
    left[i]! *= g;
    right[i]! *= g;
  }
  return sound;
}

/**
 * Rounds the loudest curves like tape does and adds a hint of even harmonics. `drive` 0 to 1.
 * Works on twice the sample rate so that the new overtones do not fold back as noise.
 */
export function warm(buffer: Mono, drive: number, loop: boolean): Mono {
  if (drive <= 0) return buffer;
  const n = buffer.length;
  const amount = 0.6 + drive * 2.4;
  const bias = 0.06 * drive;
  const rest = Math.tanh(bias * amount);
  const slope = amount * (1 - rest * rest);
  const curve = (x: number): number => (Math.tanh((x + bias) * amount) - rest) / slope;
  const at = (i: number): number => (loop ? buffer[((i % n) + n) % n]! : (buffer[i] ?? 0));
  const half = HALF_BAND.length;
  const double = new Float32Array(n * 2 + half * 4);
  const shift = half * 2;
  for (let i = -half; i < n + half; i++) {
    double[2 * i + shift] = curve(at(i));
    let between = 0;
    for (let k = 0; k < half; k++) between += HALF_BAND[k]! * (at(i - k) + at(i + 1 + k));
    double[2 * i + 1 + shift] = curve(between);
  }
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const c = 2 * i + shift;
    let y = 0.5 * double[c]!;
    for (let k = 0; k < half; k++) y += 0.5 * HALF_BAND[k]! * (double[c - 2 * k - 1]! + double[c + 2 * k + 1]!);
    out[i] = y;
  }
  buffer.set(out);
  return buffer;
}

/** Odd taps of a half-band low-pass filter (windowed sinc). */
const HALF_BAND = ((): number[] => {
  const taps = Array.from({ length: 12 }, (_, k) => {
    const x = k + 0.5;
    const window = 0.42 + 0.5 * Math.cos((Math.PI * x) / 12.5) + 0.08 * Math.cos((2 * Math.PI * x) / 12.5);
    return (Math.sin(Math.PI * x) / (Math.PI * x)) * window;
  });
  const sum = taps.reduce((a, b) => a + b, 0) * 2;
  return taps.map((t) => t / sum);
})();

/** Looks 3 ms ahead and keeps every peak below `ceiling` dBFS without an edge in the sound. */
export function limit(sound: Stereo, ceiling: number, loop: boolean): Stereo {
  const { left, right } = sound;
  const n = left.length;
  const top = gain(ceiling);
  const ahead = samples(0.003);
  const need = new Float32Array(n);
  let highest = 0;
  for (let i = 0; i < n; i++) {
    const peak = Math.max(Math.abs(left[i]!), Math.abs(right[i]!));
    highest = Math.max(highest, peak);
    need[i] = peak > top ? top / peak : 1;
  }
  if (highest <= top) return sound;
  const at = (i: number): number => (loop ? need[((i % n) + n) % n]! : (need[i] ?? 1));
  // smallest gain in the next few milliseconds, then a slow way back up, then smooth corners
  const before = loop ? Math.min(n, samples(0.6)) : 0;
  const back = speed(0.08);
  const envelope = new Float32Array(n + before + ahead);
  const queue: number[] = [];
  let head = 0;
  let held = 1;
  for (let i = -before - ahead; i < n; i++) {
    const incoming = i + ahead;
    while (queue.length > head && at(queue[queue.length - 1]!) >= at(incoming)) queue.pop();
    queue.push(incoming);
    while (queue[head]! < i) head++;
    const lowest = at(queue[head]!);
    held = lowest < held ? lowest : held + (lowest - held) * back;
    if (i >= -before) envelope[i + before] = held;
  }
  for (let i = n + before; i < envelope.length; i++) envelope[i] = envelope[n + before - 1]!;
  let sum = 0;
  const window = ahead;
  for (let k = 0; k < window; k++) sum += envelope[Math.max(0, before - window + 1 + k)]!;
  for (let i = 0; i < n; i++) {
    const g = sum / window;
    left[i]! *= g;
    right[i]! *= g;
    sum += envelope[before + i + 1]! - envelope[Math.max(0, before + i + 1 - window)]!;
  }
  return sound;
}

export const levelOf = (sound: Stereo): number => {
  let peak = 0;
  for (let i = 0; i < sound.left.length; i++)
    peak = Math.max(peak, Math.abs(sound.left[i]!), Math.abs(sound.right[i]!));
  return decibels(peak);
};
