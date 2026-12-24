import { describe, expect, it } from 'vitest';
import type { Mono, Stereo } from '../src/dsp/basics.ts';
import { decibels, gain, hertz, mono, peakOf, rmsOf, SAMPLE_RATE, samples, stereoOf, TAU } from '../src/dsp/basics.ts';
import { compress, levelOf, limit, warm } from '../src/dsp/dynamics.ts';
import { around, highpass, lowpass } from '../src/dsp/filters.ts';
import { averagePower, bandPower } from '../src/dsp/fourier.ts';
import { loudestMoment, loudnessOf, truePeakOf } from '../src/dsp/loudness.ts';
import { pinkNoise, whiteNoise } from '../src/dsp/noise.ts';
import { pluck } from '../src/dsp/plucked.ts';
import { Random } from '../src/dsp/random.ts';
import { chorus, echo, reverb, wobble } from '../src/dsp/space.ts';
import { ffmpeg } from '../src/files/ffmpeg.ts';
import { clicksIn, seamOf } from '../src/files/measure.ts';

const sine = (hz: number, seconds: number, level = 1, phase = 0): Mono => {
  const out = mono(seconds);
  for (let i = 0; i < out.length; i++) out[i] = level * Math.sin((TAU * hz * i) / SAMPLE_RATE + phase);
  return out;
};
const both = (channel: Mono): Stereo => ({ left: channel, right: channel.slice() });
const turned = (buffer: Mono, by: number): Mono => buffer.map((_, i) => buffer[(i + by) % buffer.length]!);

/** A second of tones that swell and fade but never stop, as in the middle of a piece. */
function loop(): Stereo {
  const random = new Random('loop');
  const out = stereoOf(SAMPLE_RATE);
  for (let i = 0; i < out.left.length; i++) {
    const t = i / SAMPLE_RATE;
    out.left[i] =
      0.4 * Math.sin(TAU * 220 * t + 1) + 0.2 * Math.sin(TAU * 331 * t) * (0.6 - 0.4 * Math.cos(TAU * 4 * t));
    out.right[i] = 0.4 * Math.sin(TAU * 277 * t + 2) + 0.01 * random.around(0, 1);
  }
  return out;
}

describe('loudness', () => {
  it('follows the broadcast standard', () => {
    // ITU-R BS.1770: a full scale tone of 997 Hz in both channels has 0 LUFS, in one channel -3
    expect(loudnessOf(both(sine(997, 4)))).toBeCloseTo(0, 1);
    expect(loudnessOf({ left: sine(997, 4), right: mono(4) })).toBeCloseTo(-3.01, 1);
    expect(loudnessOf(both(sine(997, 4, gain(-23))))).toBeCloseTo(-23, 1);
  });

  it('agrees with the meter of ffmpeg', async () => {
    const random = new Random('meter');
    const left = pinkNoise(6, random);
    for (let i = 0; i < left.length; i++) left[i]! *= 0.2 + 0.15 * Math.sin((TAU * i) / SAMPLE_RATE / 3);
    const sound = { left, right: sine(330, 6, 0.1) };
    const pcm = new Float32Array(2 * left.length);
    left.forEach((x, i) => {
      pcm[2 * i] = x;
      pcm[2 * i + 1] = sound.right[i]!;
    });
    const printed = await ffmpeg(
      [
        ...['-f', 'f32le', '-ar', String(SAMPLE_RATE), '-ac', '2', '-i', 'pipe:0'],
        ...['-af', 'ebur128=metadata=1,ametadata=print:key=lavfi.r128.I:file=-', '-f', 'null', '-'],
      ],
      Buffer.from(pcm.buffer),
    );
    const theirs = Number(printed.toString().trim().split('lavfi.r128.I=').at(-1));
    expect(theirs).toBeLessThan(-10);
    expect(loudnessOf(sound)).toBeCloseTo(theirs, 0);
  });

  it('does not let pauses hide a loud sound', () => {
    const sound = mono(6);
    sound.set(sine(997, 2, gain(-20)), samples(2));
    expect(loudnessOf(sound)).toBeGreaterThan(-21);
    expect(loudestMoment(sound)).toBeCloseTo(-20, 0);
  });

  it('sees peaks between the samples', () => {
    const between = sine(SAMPLE_RATE / 4, 0.2, 1, Math.PI / 4);
    expect(decibels(peakOf(between))).toBeCloseTo(-3, 0);
    expect(decibels(truePeakOf(between))).toBeGreaterThan(-0.4);
  });
});

describe('filters and strings', () => {
  it('take away three decibels at the corner', () => {
    for (const change of [lowpass, highpass]) {
      const sound = change(sine(1000, 1), 1000, Math.SQRT1_2);
      expect(decibels(rmsOf(sound, samples(0.2)) * Math.SQRT2)).toBeCloseTo(-3, 0);
    }
  });

  it('keep plucked strings in tune', () => {
    for (const midi of [40, 57, 72, 84]) {
      const finger = whiteNoise(0.004, new Random('finger'));
      const string = pluck(finger, { hertz: hertz(midi), ring: 4, brightRing: 0.6, position: 0.2 }, 1.5);
      const power = averagePower(string.slice(samples(0.1)), 32768);
      let best = 1;
      const perBin = SAMPLE_RATE / 32768;
      for (let i = 1; i * perBin < hertz(midi) * 1.4; i++) if (power[i]! > power[best]!) best = i;
      const [a, b, c] = [power[best - 1]!, power[best]!, power[best + 1]!].map(Math.log) as [number, number, number];
      const heard = (best + (0.5 * (a - c)) / (a - 2 * b + c)) * perBin;
      expect(Math.abs(1200 * Math.log2(heard / hertz(midi))), `midi ${midi}`).toBeLessThan(4);
    }
  });

  it('measure energy where it is', () => {
    const power = averagePower(sine(1000, 1));
    const total = bandPower(power, 20, 20000);
    expect(bandPower(power, 900, 1100) / total).toBeGreaterThan(0.99);
  });
});

describe('effects that run in circles', () => {
  const by = 12_345;
  const cases: Array<[string, (sound: Stereo) => Stereo]> = [
    ['echo', (s) => echo(s, 0.31, 0.4, true)],
    ['compressor', (s) => compress(s, { threshold: -20, ratio: 3, attack: 0.02, release: 0.1 }, true)],
    ['limiter', (s) => limit(s, -9, true)],
    [
      'saturation',
      (s) => {
        warm(s.left, 0.5, true);
        warm(s.right, 0.5, true);
        return s;
      },
    ],
    [
      'filter',
      (s) => {
        around(s.left, (b) => lowpass(b, 900, 0.7));
        around(s.right, (b) => highpass(b, 300, 0.7));
        return s;
      },
    ],
  ];

  // whoever hears the loop cannot tell where it was cut: turning it before or after makes no difference
  it.each(cases)('%s does not know where the loop begins', (_, change) => {
    const plain = change(loop());
    const start = loop();
    const other = change({ left: turned(start.left, by), right: turned(start.right, by) });
    let worst = 0;
    const expected = turned(plain.left, by);
    for (let i = 0; i < expected.length; i++) worst = Math.max(worst, Math.abs(expected[i]! - other.left[i]!));
    expect(worst).toBeLessThan(0.004);
  });

  // these breathe slowly, so a turned loop sounds a little different, but the joint must not be heard either
  it.each([
    ['reverb', (s: Stereo) => reverb(s, { tail: 1.4, size: 1, damping: 4000, delay: 0.02 }, true)],
    ['chorus', (s: Stereo) => chorus(s, 0.5, true)],
    ['tape wobble', (s: Stereo) => wobble(s, 6, 3, true)],
    ['echo', (s: Stereo) => echo(s, 0.31, 0.4, true)],
  ])('%s leaves no seam', (_, change) => {
    const sound = change(loop());
    expect(seamOf([sound.left, sound.right])).toBeLessThan(6);
    expect([...clicksIn(sound.left, true), ...clicksIn(sound.right, true)]).toEqual([]);
  });

  it('would be caught if they forgot the end of the loop', () => {
    const sound = echo(loop(), 0.31, 0.9, false);
    expect(seamOf([sound.left, sound.right])).toBeGreaterThan(6);
  });
});

describe('safety', () => {
  it('the limiter keeps its promise and leaves quiet sounds alone', () => {
    const loud = both(sine(110, 0.5, 1.6));
    expect(levelOf(limit(loud, -3, false))).toBeLessThanOrEqual(-2.95);
    const quiet = sine(440, 0.2, 0.2);
    expect(limit(both(quiet), -3, false).left).toEqual(quiet);
  });

  it('finds a click and not a drum', () => {
    const tone = sine(220, 1, 0.4);
    expect(clicksIn(tone, false)).toEqual([]);
    const broken = tone.slice();
    for (let i = 20_000; i < broken.length; i++) broken[i]! *= -1;
    broken[20_000]! += 0.2;
    expect(clicksIn(broken, false)[0]).toBeCloseTo(20_000 / SAMPLE_RATE, 2);
    const drum = mono(1);
    const noise = whiteNoise(0.2, new Random('drum'));
    noise.forEach((x, i) => {
      drum[10_000 + i] = x * 0.5 * Math.min(1, i / 60) * Math.exp(-i / 1500);
    });
    expect(clicksIn(drum, false)).toEqual([]);
  });

  it('chance is the same every time', () => {
    const list = (seed: string): number[] => Array.from({ length: 5 }, (_, i) => new Random(`${seed}${i}`).next());
    expect(list('a')).toEqual(list('a'));
    expect(list('a')).not.toEqual(list('b'));
  });
});
