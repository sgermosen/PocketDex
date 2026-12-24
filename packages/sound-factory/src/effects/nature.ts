/** Air, water, paper, leaves, fire and earth: noises that everybody knows, built from small events. */
import type { Mono } from '../dsp/basics.ts';
import { add, fade, mix, mono, SAMPLE_RATE, samples, smooth, TAU } from '../dsp/basics.ts';
import { bandpass, bell, highpass, lowpass, sweep } from '../dsp/filters.ts';
import { ring } from '../dsp/modes.ts';
import { pinkNoise, whiteNoise } from '../dsp/noise.ts';
import type { Random } from '../dsp/random.ts';

/** 0 to 1 to 0: rises until `peak` (share of the length), then falls. */
export const swell = (t: number, seconds: number, peak = 0.4): number => {
  const x = t / seconds;
  if (x <= 0 || x >= 1) return 0;
  return x < peak ? smooth(x / peak) : smooth((1 - x) / (1 - peak)) ** 1.3;
};

/** Air that moves past the ear. The pitch of the air goes from `from` to `to` hertz. */
export function whoosh(seconds: number, from: number, to: number, random: Random, peak = 0.45, q = 0.9): Mono {
  const out = pinkNoise(seconds, random);
  sweep(out, 'band', (t) => from * (to / from) ** smooth(t / seconds), q);
  for (let i = 0; i < out.length; i++) out[i]! *= swell(i / SAMPLE_RATE, seconds, peak);
  return out;
}

/** One drop: a small bubble that rings and rises as it reaches the surface. */
export function droplet(hertz: number, random: Random, seconds = 0.14, rise = 0.5): Mono {
  const out = mono(seconds);
  let phase = 0;
  const fall = seconds / 4.5;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    phase += (TAU * hertz * (1 + rise * (t / seconds) ** 1.4)) / SAMPLE_RATE;
    out[i] = Math.sin(phase) * smooth(t / 0.0025) * Math.exp(-t / fall) * 0.5;
  }
  const tick = highpass(whiteNoise(0.004, random), 2500);
  add(out, tick, 0, 0.05);
  return fade(out, 0, seconds * 0.15);
}

/** Many small drops, as when something small falls into water. */
export function splash(seconds: number, random: Random, size = 1): Mono {
  const out = mono(seconds);
  const count = Math.round(26 * seconds * 3);
  for (let i = 0; i < count; i++) {
    const at = random.next() ** 2.2 * seconds * 0.7;
    const hz = random.between(420, 2600) / size;
    add(
      out,
      droplet(hz, random, random.between(0.03, 0.09), random.between(0.1, 0.8)),
      samples(at),
      random.between(0.08, 0.5) * (1 - at / seconds),
    );
  }
  const spray = whiteNoise(seconds, random);
  sweep(spray, 'band', (t) => mix(1400, 4200, t / seconds) / size ** 0.5, 0.6);
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    out[i]! += spray[i]! * 0.22 * smooth(t / 0.012) * Math.exp(-t / (seconds * 0.16));
  }
  return out;
}

/** Tiny random cracks. `density` per second may change over time. */
export function crackle(
  seconds: number,
  density: (t: number) => number,
  random: Random,
  low = 900,
  high = 6000,
  ringing = 0.004,
): Mono {
  const out = mono(seconds);
  const highest = 1400;
  for (let t = random.next() / highest; t < seconds; t += -Math.log(1 - random.next()) / highest) {
    if (random.next() * highest > density(t)) continue;
    const hz = low * (high / low) ** random.next();
    ring(
      out,
      [{ hertz: hz, level: 0.02 + 0.3 * random.next() ** 3, ring: ringing * random.between(0.5, 2.2) }],
      0.0002,
      t,
    );
  }
  return out;
}

/** Many small grains that rub against each other: gravel, snow, sugar, toast. */
export function grit(seconds: number, density: (t: number) => number, grain: number, random: Random): Mono {
  const out = whiteNoise(seconds, random.fork('grains'));
  const fall = Math.exp(-1 / (grain * SAMPLE_RATE));
  let level = 0;
  for (let i = 0; i < out.length; i++) {
    if (random.next() * SAMPLE_RATE < density(i / SAMPLE_RATE))
      level = Math.max(level, 0.12 + 0.88 * random.next() ** 2.5);
    out[i]! *= level;
    level *= fall;
  }
  return out;
}

/** Something crisp breaks between small teeth: many cracks at once, fewer and fewer after that. */
export function crunch(random: Random, crisp = 1): Mono {
  const out = mono(0.26);
  const pieces = Math.round(110 * crisp);
  for (let k = 0; k < pieces; k++) {
    const t = Math.min(0.2, -Math.log(1 - random.next()) * 0.04);
    const loud = (0.05 + 0.95 * random.next() ** 3) * Math.exp(-t / 0.09);
    const hard = random.between(0.35, 1);
    const long = random.between(0.0006, 0.0014);
    const from = samples(t);
    let y = 0;
    for (let i = 0; i < 260 && from + i < out.length; i++) {
      y += (random.between(-1, 1) - y) * hard;
      out[from + i]! += y * loud * Math.exp(-i / SAMPLE_RATE / long);
    }
  }
  bell(highpass(lowpass(out, 8200, 0.6), 760, 0.7), 2300, 1.2, 5);
  return fade(out, 0.0008, 0.05);
}

/** Paper that bends: a rush of air through many small folds. */
export function paper(seconds: number, random: Random, peak = 0.3, crisp = 1): Mono {
  const air = whiteNoise(seconds, random);
  highpass(lowpass(air, 7200, 0.6), 1100, 0.7);
  sweep(air, 'band', (t) => mix(1800, 3600, Math.sin((Math.PI * t) / seconds)), 0.5);
  const folds = crackle(seconds, (t) => 420 * crisp * swell(t, seconds, peak), random, 1500, 7000, 0.0016);
  let flutter = 1;
  for (let i = 0; i < air.length; i++) {
    if (i % 90 === 0) flutter += (random.between(0.35, 1.25) - flutter) * 0.5;
    air[i] = air[i]! * flutter * swell(i / SAMPLE_RATE, seconds, peak) * 0.4 + folds[i]! * 0.55;
  }
  return air;
}

/** Leaves and grass that brush against something. */
export function rustle(seconds: number, random: Random, peak = 0.35): Mono {
  const out = whiteNoise(seconds, random);
  highpass(lowpass(out, 6800, 0.5), 1500, 0.6);
  const flakes = crackle(seconds, (t) => 260 * swell(t, seconds, peak), random, 2000, 6500, 0.0022);
  let grain = 0.6;
  for (let i = 0; i < out.length; i++) {
    if (i % 260 === 0) grain += (random.next() ** 2 * 1.6 - grain) * 0.6;
    out[i] = out[i]! * grain * swell(i / SAMPLE_RATE, seconds, peak) * 0.3 + flakes[i]! * 0.4;
  }
  return out;
}

/** A soft, dull bump: a sole on earth, a pat on a cushion. */
export function thump(hertz: number, seconds: number, random: Random, skin = 0.3): Mono {
  const out = mono(seconds);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    phase += (TAU * hertz * (1 + 0.7 * Math.exp(-t / 0.012))) / SAMPLE_RATE;
    out[i] = Math.sin(phase) * smooth(t / 0.003) * Math.exp(-t / (seconds / 5)) * 0.6;
  }
  const palm = lowpass(whiteNoise(Math.min(seconds, 0.06), random), hertz * 9, 0.6);
  for (let i = 0; i < palm.length; i++) out[i]! += palm[i]! * skin * Math.exp(-i / SAMPLE_RATE / 0.009);
  return out;
}

/** A cork, a bubble, a cheek: the pitch jumps up while the sound is already over. */
export function pop(from: number, to: number, seconds: number, random: Random): Mono {
  const out = mono(seconds);
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / SAMPLE_RATE;
    phase += (TAU * from * (to / from) ** (smooth(t / (seconds * 0.55)) ** 0.8)) / SAMPLE_RATE;
    out[i] = (Math.sin(phase) + 0.16 * Math.sin(2 * phase)) * smooth(t / 0.002) * Math.exp(-t / (seconds / 4)) * 0.6;
  }
  add(out, bandpass(whiteNoise(0.012, random), to * 1.6, 0.8), 0, 0.25);
  return out;
}
