/** Units, buffers and small helpers shared by the whole toolkit. */

export const SAMPLE_RATE = 44_100;
export const TAU = Math.PI * 2;

export type Mono = Float32Array;
export interface Stereo {
  left: Mono;
  right: Mono;
}

export const samples = (seconds: number): number => Math.max(0, Math.round(seconds * SAMPLE_RATE));
/** Samples per frame of an AAC file. Loops are a whole number of frames long, see files/encode.ts for the reason. */
export const FRAME = 1024;
/** The nearest number of seconds that a loop may last. */
export const loopSeconds = (seconds: number): number =>
  (Math.max(1, Math.round((seconds * SAMPLE_RATE) / FRAME)) * FRAME) / SAMPLE_RATE;
/** Decibels to a factor. */
export const gain = (decibels: number): number => 10 ** (decibels / 20);
/** A factor to decibels. */
export const decibels = (factor: number): number => 20 * Math.log10(Math.max(factor, 1e-9));
/** MIDI note number (60 = middle C, fractions allowed) to hertz. */
export const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
export const cents = (amount: number): number => 2 ** (amount / 1200);
export const clamp = (value: number, low: number, high: number): number => Math.min(high, Math.max(low, value));
export const mix = (a: number, b: number, share: number): number => a + (b - a) * share;
/** Smooth 0 to 1 without corners. */
export const smooth = (t: number): number => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};
/** Factor per sample of a tail that needs `seconds` to fall by 60 dB. */
export const decayPerSample = (seconds: number): number => 10 ** (-3 / (Math.max(seconds, 1e-4) * SAMPLE_RATE));

export const mono = (seconds: number): Mono => new Float32Array(samples(seconds));
export const stereo = (seconds: number): Stereo => ({ left: mono(seconds), right: mono(seconds) });
export const stereoOf = (length: number): Stereo => ({
  left: new Float32Array(length),
  right: new Float32Array(length),
});

export function scale(buffer: Mono, factor: number): Mono {
  for (let i = 0; i < buffer.length; i++) buffer[i]! *= factor;
  return buffer;
}

/** Adds `source` to `target`. Whatever would fall outside of the target is dropped. */
export function add(target: Mono, source: Mono, at = 0, factor = 1): void {
  const from = Math.max(0, -at);
  const to = Math.min(source.length, target.length - at);
  for (let i = from; i < to; i++) target[at + i]! += source[i]! * factor;
}

/** Equal-power panning: -1 left, 0 middle, 1 right. */
export function panGains(pan: number): [left: number, right: number] {
  const angle = ((clamp(pan, -1, 1) + 1) * Math.PI) / 4;
  return [Math.cos(angle) * Math.SQRT2, Math.sin(angle) * Math.SQRT2];
}

export function peakOf(buffer: Mono): number {
  let peak = 0;
  for (let i = 0; i < buffer.length; i++) peak = Math.max(peak, Math.abs(buffer[i]!));
  return peak;
}

export function rmsOf(buffer: Mono, from = 0, to = buffer.length): number {
  let sum = 0;
  for (let i = from; i < to; i++) sum += buffer[i]! ** 2;
  return Math.sqrt(sum / Math.max(1, to - from));
}

/** Short cosine fades so that nothing starts or stops with a step. */
export function fade(buffer: Mono, inSeconds: number, outSeconds: number): Mono {
  const a = Math.min(samples(inSeconds), buffer.length);
  const b = Math.min(samples(outSeconds), buffer.length);
  for (let i = 0; i < a; i++) buffer[i]! *= 0.5 - 0.5 * Math.cos((Math.PI * i) / a);
  for (let i = 0; i < b; i++) buffer[buffer.length - 1 - i]! *= 0.5 - 0.5 * Math.cos((Math.PI * i) / b);
  return buffer;
}

export const toMono = (sound: Stereo): Mono => sound.left.map((l, i) => (l + sound.right[i]!) * 0.5);

/** Straight lines through [seconds, value] points; constant before the first and after the last. */
export function lines(points: ReadonlyArray<readonly [seconds: number, value: number]>): (seconds: number) => number {
  return (t) => {
    let previous = points[0]!;
    if (t <= previous[0]) return previous[1];
    for (const point of points) {
      if (t <= point[0]) return mix(previous[1], point[1], (t - previous[0]) / Math.max(1e-9, point[0] - previous[0]));
      previous = point;
    }
    return previous[1];
  };
}
