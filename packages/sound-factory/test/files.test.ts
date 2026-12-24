import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Mono } from '../src/dsp/basics.ts';
import { FRAME, loopSeconds, SAMPLE_RATE, samples, TAU } from '../src/dsp/basics.ts';
import { whiteNoise } from '../src/dsp/noise.ts';
import { Random } from '../src/dsp/random.ts';
import { indexOf } from '../src/files/build.ts';
import { decode, encode } from '../src/files/encode.ts';
import type { Finished } from '../src/files/make.ts';
import { make } from '../src/files/make.ts';
import { codingNoise, repeats, seamOf } from '../src/files/measure.ts';
import { readTiming, setEdit } from '../src/files/mp4.ts';
import { cacheKey, closureOf, recipeOf } from '../src/files/sources.ts';

/** A chord that turns a whole number of times: a perfect loop, and any fault at the seam is the fault of the file. */
function chordLoop(length: number): Mono[] {
  const seconds = length / SAMPLE_RATE;
  const channel = (hertz: readonly number[]): Mono =>
    Float32Array.from({ length }, (_, i) =>
      hertz.reduce((sum, hz) => sum + 0.2 * Math.sin((TAU * Math.round(hz * seconds) * i) / length + hz), 0),
    );
  return [channel([220, 277.2, 1318.5]), channel([329.6, 440, 987.8])];
}

describe('files without gaps', () => {
  it.each([40, 57, 71])('play a loop of %i frames round and round', async (frames) => {
    const sound = chordLoop(frames * FRAME);
    const file = await encode(sound, { loop: true, quality: 0.8 });
    const everything = await decode(file, 2);
    const timing = readTiming(file);
    // whatever a phone does at the end of the file, going on or going back sounds the same
    for (const channel of everything) expect(repeats(channel, timing)).toBe(true);
    // and the edit list says so to a decoder that is not ours
    const played = await decode(file, 2, false);
    expect(played.map((channel) => channel.length)).toEqual([frames * FRAME, frames * FRAME]);
    expect(played[0]).toEqual(everything[0]!.slice(timing.editStart, timing.editStart + timing.editLength));
    expect(codingNoise(sound, played)).toBeLessThan(-20);
    expect(seamOf(played)).toBeLessThan(6);
  });

  it('need loops of whole frames', async () => {
    await expect(encode(chordLoop(44_100), { loop: true, quality: 0.8 })).rejects.toThrow(/loopSeconds/);
    for (const seconds of [0.001, 1, 5 / 3, 52.17]) {
      const length = samples(loopSeconds(seconds));
      expect(length % FRAME).toBe(0);
      expect(length).toBeGreaterThan(0);
      expect(Math.abs(length / SAMPLE_RATE - seconds)).toBeLessThan(0.024);
    }
  });

  it('notice a loop that does not flow into its beginning', () => {
    const all = Float32Array.from({ length: 5 * FRAME }, (_, i) => Math.sin(i / 50));
    expect(repeats(all, { editStart: FRAME, editLength: 2 * FRAME })).toBe(false);
    expect(repeats(new Float32Array(2 * FRAME), { editStart: 0, editLength: 2 * FRAME })).toBe(false);
  });

  it('stay within what Android accepts as an edit', async () => {
    const timing = readTiming(await encode(chordLoop(50 * FRAME), { loop: true, quality: 0.5 }));
    const end = timing.editStart + timing.editLength;
    expect(timing.movieScale).toBe(SAMPLE_RATE);
    expect(timing.mediaScale).toBe(SAMPLE_RATE);
    expect(timing.editLength).toBe(50 * FRAME);
    expect(timing.editStart).toBe(2 * FRAME);
    expect(timing.mediaLength - end).toBe(FRAME);
  });

  it('keep the length and the start of a sound that plays once', async () => {
    const sound = new Float32Array(10_000);
    whiteNoise(0.1, new Random('noise')).forEach((x, i) => {
      sound[i] = x * 0.5 * Math.exp(-i / 800);
    });
    const file = await encode([sound], { loop: false, quality: 1 });
    const { editStart, editLength } = readTiming(file);
    expect(editLength).toBe(sound.length);
    const played = (await decode(file, 1))[0]!.slice(editStart, editStart + editLength);
    expect(played.length).toBe(sound.length);
    const heard = (from: number, to: number): number =>
      Math.sqrt(played.slice(from, to).reduce((sum, x) => sum + x * x, 0) / (to - from));
    expect(heard(0, 400)).toBeGreaterThan(0.1);
    expect(heard(8_000, 10_000)).toBeLessThan(0.005);
  });

  it('are the same bytes for the same sound', async () => {
    const sound = chordLoop(30 * FRAME);
    const [a, b] = await Promise.all([0, 1].map(() => encode(sound, { loop: true, quality: 0.6 })));
    expect(a!.equals(b!)).toBe(true);
  });

  it('carry no date and no program name', async () => {
    const file = await encode(chordLoop(20 * FRAME), { loop: true, quality: 0.6 });
    expect(file.toString('latin1')).not.toMatch(/Lavf|Lavc/);
    const header = file.indexOf('mvhd');
    expect(file.readUInt32BE(header + 8)).toBe(0);
  });

  it('refuse broken files', () => {
    expect(() => readTiming(Buffer.from('nonsense that is long enough'))).toThrow(/Broken|no "/);
    expect(() => setEdit(Buffer.alloc(0), 0, 1)).toThrow(/no "elst"/);
  });
});

describe('ffmpeg', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('is asked for politely when it is missing', async () => {
    vi.stubEnv('FFMPEG_PATH', '/nowhere/ffmpeg');
    vi.resetModules();
    const { ffmpeg } = await import('../src/files/ffmpeg.ts');
    await expect(ffmpeg(['-version'])).rejects.toThrow(/ffmpeg is missing.*FFMPEG_PATH/);
  });
});

describe('the cache', () => {
  const inside = (files: readonly string[]): string[] => files.map((file) => basename(file));

  it('knows every file that takes part in a sound', () => {
    const files = inside(closureOf([recipeOf('main-theme')]));
    expect(files).toEqual(expect.arrayContaining(['main-theme.ts', 'theme.ts', 'struck.ts', 'modes.ts', 'notes.ts']));
    expect(files).not.toContain('puddle-harbor.ts');
    expect(files).not.toContain('voice.ts');
  });

  it('makes a piece again when the piece or the encoder changes, and only then', () => {
    expect(cacheKey('cozy-hollow', '6.1')).toBe(cacheKey('cozy-hollow-wonder', '6.1'));
    expect(cacheKey('cozy-hollow', '6.1')).not.toBe(cacheKey('puddle-harbor', '6.1'));
    expect(cacheKey('ui-tap', '6.1')).toMatch(/^[0-9a-f]{20}$/);
  });
});

describe('the index', () => {
  it('describes a sound the way the app reads it', async () => {
    const made = (await make('tap-soft')).map((finished) => finished.made);
    const [entry] = indexOf(made);
    expect(entry).toEqual({
      id: 'tap-soft',
      file: 'tap-soft-1.m4a',
      seconds: expect.any(Number),
      loop: null,
      group: 'mini-game',
      variations: ['tap-soft-1.m4a', 'tap-soft-2.m4a'],
      gainDb: expect.any(Number),
    });
    expect(entry!.gainDb).toBeLessThanOrEqual(0);
    expect(entry!.seconds).toBeCloseTo(Math.max(...made.map((m) => m.sound.samples)) / SAMPLE_RATE, 5);
  });

  it('gives loops their exact length', async () => {
    const [{ made }] = (await make('handshake-heartbeat')) as [Finished];
    const [entry] = indexOf([made]);
    expect(made.repeats).toBe(true);
    expect(entry!.loop).toEqual({ start: 0, end: entry!.seconds });
    expect(Math.round(entry!.seconds * SAMPLE_RATE)).toBe(made.sound.samples);
  });
});

describe('the package', () => {
  it('has no dependencies at runtime', () => {
    const own = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as Record<
      string,
      unknown
    >;
    expect(own.dependencies ?? {}).toEqual({});
  });
});
