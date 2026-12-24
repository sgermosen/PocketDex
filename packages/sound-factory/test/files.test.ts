import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Mono } from '../src/dsp/basics.ts';
import { SAMPLE_RATE, TAU } from '../src/dsp/basics.ts';
import { whiteNoise } from '../src/dsp/noise.ts';
import { Random } from '../src/dsp/random.ts';
import { indexOf } from '../src/files/build.ts';
import { decode, encode, FRAME } from '../src/files/encode.ts';
import type { Made } from '../src/files/make.ts';
import { make } from '../src/files/make.ts';
import { codingNoise, seamOf } from '../src/files/measure.ts';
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
  it.each([44_100, 50_000, 71_683])('play a loop of %i samples round and round', async (length) => {
    const sound = chordLoop(length);
    const file = await encode(sound, { loop: true, quality: 0.8 });
    const played = await decode(file, 2);
    expect(played.map((channel) => channel.length)).toEqual([length, length]);
    expect(codingNoise(sound, played)).toBeLessThan(-20);
    // the seam is no worse than any other place, although a decoder starts with an empty memory
    expect(seamOf(played)).toBeLessThan(6);
    const edges = [0, 1].flatMap((c) => [...played[c]!.slice(0, 200)].map((x, i) => Math.abs(x - sound[c]![i]!)));
    expect(Math.max(...edges)).toBeLessThan(0.08);
  });

  it('stay within what Android accepts as an edit', async () => {
    for (const length of [44_100, 44_032, 44_033]) {
      const timing = readTiming(await encode(chordLoop(length), { loop: true, quality: 0.5 }));
      const end = timing.editStart + timing.editLength;
      expect(timing.movieScale).toBe(SAMPLE_RATE);
      expect(timing.mediaScale).toBe(SAMPLE_RATE);
      expect(timing.editLength).toBe(length);
      expect(timing.editStart).toBeGreaterThanOrEqual(2 * FRAME);
      expect(timing.editStart).toBeLessThan(4 * FRAME);
      expect(timing.mediaLength - end).toBeLessThan(3 * FRAME);
      expect(end % FRAME).toBe(0);
    }
  });

  it('keep the length and the start of a sound that plays once', async () => {
    const sound = new Float32Array(10_000);
    whiteNoise(0.1, new Random('noise')).forEach((x, i) => {
      sound[i] = x * 0.5 * Math.exp(-i / 800);
    });
    const [played] = await decode(await encode([sound], { loop: false, quality: 1 }), 1);
    expect(played!.length).toBe(sound.length);
    const heard = (from: number, to: number): number =>
      Math.sqrt(played!.slice(from, to).reduce((sum, x) => sum + x * x, 0) / (to - from));
    expect(heard(0, 400)).toBeGreaterThan(0.1);
    expect(heard(8_000, 10_000)).toBeLessThan(0.005);
  });

  it('are the same bytes for the same sound', async () => {
    const sound = chordLoop(30_000);
    const [a, b] = await Promise.all([0, 1].map(() => encode(sound, { loop: true, quality: 0.6 })));
    expect(a!.equals(b!)).toBe(true);
  });

  it('carry no date and no program name', async () => {
    const file = await encode(chordLoop(20_000), { loop: true, quality: 0.6 });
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
    const files = inside(closureOf([recipeOf('cozy-hollow')]));
    expect(files).toEqual(expect.arrayContaining(['cozy-hollow.ts', 'theme.ts', 'struck.ts', 'modes.ts', 'notes.ts']));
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
    const made: Made[] = [];
    for (const variation of [0, 1]) made.push((await make({ id: 'tap-soft', variation })).made);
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
    const { made } = await make({ id: 'handshake-heartbeat', variation: 0 });
    const [entry] = indexOf([made]);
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
