/** The ear of a mastering engineer in numbers: compares the bass, middle and treble of a mix with a pleasant curve. */
import type { Mono, Stereo } from '../dsp/basics.ts';
import { clamp, SAMPLE_RATE } from '../dsp/basics.ts';
import { design } from '../dsp/filters.ts';
import { averagePower, bandPower } from '../dsp/fourier.ts';

export interface BandLevel {
  hertz: number;
  level: number;
}

const OCTAVES = [63, 125, 250, 500, 1000, 2000, 4000, 8000] as const;
const MIDDLE = [250, 500, 1000];
const SPECTRUM_SIZE = 8192;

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

/** Average power of both channels together, as long as it takes to read a spectrum from it. */
export function spectrumOf(sound: Stereo, overlap = true): Float64Array {
  const power = averagePower(sound.left, SPECTRUM_SIZE, overlap);
  if (sound.right !== sound.left) {
    const right = averagePower(sound.right, SPECTRUM_SIZE, overlap);
    for (let i = 0; i < power.length; i++) power[i]! += right[i]!;
  }
  return power;
}

/** Energy of every octave in decibels. */
export const octaves = (power: Float64Array): BandLevel[] =>
  OCTAVES.map((hertz) => ({
    hertz,
    level: 10 * Math.log10(bandPower(power, hertz / Math.SQRT2, hertz * Math.SQRT2) + 1e-20),
  }));

/** The same against the average of the middle octaves: how a mix sounds, no matter how loud it is. */
export function balanceOf(bands: readonly BandLevel[]): BandLevel[] {
  const middle = bands.filter(({ hertz }) => MIDDLE.includes(hertz));
  const average = middle.reduce((sum, { level }) => sum + level, 0) / middle.length;
  return bands.map(({ hertz, level }) => ({ hertz, level: level - average }));
}

/** Two sounds at the same time, the second one `gainDb` louder. */
export const together = (one: readonly BandLevel[], two: readonly BandLevel[], gainDb: number): BandLevel[] =>
  one.map(({ hertz, level }, i) => ({
    hertz,
    level: 10 * Math.log10(10 ** (level / 10) + 10 ** ((two[i]!.level + gainDb) / 10)),
  }));

/**
 * Moves a mix part of the way towards the curve. It never does more than a few decibels: a dark piece stays darker than
 * a bright one, but all of them seem to come from the same record.
 */
export function towardsWarm(
  sound: Stereo,
  from: number,
  filter: (buffer: Mono, k: ReturnType<typeof design.bell>) => void,
): void {
  for (const { hertz, level } of balanceOf(octaves(spectrumOf(sound)))) {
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
export const harshness = (power: Float64Array): number =>
  10 * Math.log10((bandPower(power, 2000, 5000) + 1e-20) / (bandPower(power, 100, SAMPLE_RATE / 2) + 1e-20));
