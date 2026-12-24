/** The ear of a mastering engineer in numbers: compares the bass, middle and treble of a mix with a pleasant curve. */
import type { Mono, Stereo } from '../dsp/basics.ts';
import { clamp, decibels, SAMPLE_RATE } from '../dsp/basics.ts';
import { design } from '../dsp/filters.ts';
import { averagePower, bandPower } from '../dsp/fourier.ts';

export interface BandLevel {
  hertz: number;
  /** Decibels against the average of the middle bands. */
  level: number;
}

const OCTAVES = [63, 125, 250, 500, 1000, 2000, 4000, 8000] as const;
const MIDDLE = [250, 500, 1000];

/**
 * Warm film music, played softly: full below, open in the middle, silky and never sharp above. Between a felt piano
 * (much darker) and a pop record (much brighter).
 */
export const WARM_CURVE: Record<number, number> = {
  63: -7,
  125: -2,
  250: 0,
  500: 1,
  1000: -1.5,
  2000: -7,
  4000: -13,
  8000: -20,
};

export function octaveBalance(sound: Stereo): BandLevel[] {
  const size = 8192;
  const power = averagePower(sound.left, size);
  const right = averagePower(sound.right, size);
  for (let i = 0; i < power.length; i++) power[i]! += right[i]!;
  const levels = OCTAVES.map(
    (hertz) => 10 * Math.log10(bandPower(power, hertz / Math.SQRT2, hertz * Math.SQRT2) + 1e-20),
  );
  const middle = OCTAVES.reduce((sum, hertz, i) => sum + (MIDDLE.includes(hertz) ? levels[i]! : 0), 0) / MIDDLE.length;
  return OCTAVES.map((hertz, i) => ({ hertz, level: levels[i]! - middle }));
}

/**
 * Moves a mix part of the way towards the curve. It never does more than a few decibels: a dark piece stays darker than
 * a bright one, but all of them seem to come from the same record.
 */
export function towardsWarm(
  sound: Stereo,
  from: number,
  filter: (buffer: Mono, k: ReturnType<typeof design.bell>) => void,
): void {
  for (const { hertz, level } of octaveBalance(sound)) {
    if (hertz < from) continue;
    const change = clamp((WARM_CURVE[hertz]! - level) * 0.6, -3.5, hertz >= 2000 ? 5 : 4);
    if (Math.abs(change) < 0.3) continue;
    const k =
      hertz === 8000
        ? design.highShelf(6000, change)
        : hertz === 63
          ? design.lowShelf(75, change)
          : design.bell(hertz, change, 1.1);
    filter(sound.left, k);
    filter(sound.right, k);
  }
}

/** Share of the energy between 2 and 5 kHz, in decibels: too much of it tires the ear. */
export function harshness(sound: Stereo): number {
  const power = averagePower(sound.left, 8192);
  const right = averagePower(sound.right, 8192);
  for (let i = 0; i < power.length; i++) power[i]! += right[i]!;
  return decibels(Math.sqrt(bandPower(power, 2000, 5000) / Math.max(1e-20, bandPower(power, 100, SAMPLE_RATE / 2))));
}
