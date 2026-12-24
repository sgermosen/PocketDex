import { beforeAll, describe, expect, it } from 'vitest';
import { analyse, checkFolder, checkNotes, checkSound, MOST_BYTES } from '../src/analyse.ts';
import { mono, SAMPLE_RATE, TAU } from '../src/dsp/basics.ts';
import { indexOf } from '../src/files/build.ts';
import type { Made } from '../src/files/make.ts';
import { make } from '../src/files/make.ts';
import { measure } from '../src/files/measure.ts';

let good: Made;
beforeAll(async () => {
  good = (await make('copy-move-1'))[0]!.made;
});
const texts = (made: Made): string =>
  checkSound(made)
    .map((problem) => problem.text)
    .join('\n');
const with_ = (change: Partial<Made>, sound: Partial<Made['sound']> = {}): Made => ({
  ...good,
  ...change,
  sound: { ...good.sound, ...sound },
});

describe('the rules that listen', () => {
  it('have nothing to say about a good sound', () => {
    expect(checkSound(good)).toEqual([]);
  });

  it.each([
    ['clipping', () => with_({}, { peak: 0.4 }), /clipped/],
    ['an offset', () => with_({}, { offset: -31 }), /not centred/],
    ['clicks', () => with_({ clicks: [0.123] }), /clicks at 0\.123 s/],
    ['silence at the start', () => with_({}, { quietStart: 0.2 }), /silent for the first 0\.20 s/],
    ['holes', () => with_({}, { gap: 0.7 }), /hole of 0\.70 s/],
    ['a wrong level', () => with_({ gainDb: -30 }), /instead of -20\.0/],
    ['a level that no player reaches', () => with_({ gainDb: 2 }), /louder than the player can/],
    ['sharpness', () => with_({}, { harshness: 0 }), /stings/],
    ['a bad encoder', () => with_({ codingNoise: -2 }), /damaged/],
    ['a seam', () => with_({ seam: 80 }), /seam/],
    ['a loop that forgets its beginning', () => with_({ repeats: false }), /own beginning/],
    [
      'an edit that Android ignores',
      () => with_({ timing: { ...good.timing, editStart: 5000 } }),
      /cannot be trimmed by Android/,
    ],
  ])('hear %s', (_, broken, expected) => {
    expect(texts(broken())).toMatch(expected);
  });

  it('hear music that is out of balance, too long, too wide or silent', () => {
    const octaves = good.sound.octaves.map((band) => ({ ...band, level: 0 }));
    const bad = with_(
      { id: 'garden', seconds: 100 },
      { octaves, correlation: -0.3, gap: 2, monoLoss: 5, loudness: -12 },
    );
    const heard = texts(bad);
    for (const words of [
      /lasts 100/,
      /too much around 8000 Hz/,
      /too wide/,
      /silent for 2/,
      /single loud/,
      /-12\.0 LUFS/,
    ])
      expect(heard).toMatch(words);
  });

  it('miss sounds that are missing and count the bytes', () => {
    const index = indexOf([good]);
    const problems = checkFolder([{ ...good, bytes: MOST_BYTES }], index);
    expect(problems).toContainEqual({ id: 'main-theme', text: 'is missing in the index' });
    expect(problems).not.toContainEqual({ id: 'copy-move-1', text: 'is missing in the index' });
    expect(problems.find(({ id }) => id === 'folder')?.text).toMatch(/14\.0 MB/);
    expect(analyse([good], index).length).toBeGreaterThan(100);
  });

  it('notice layers that will drift apart', () => {
    const theme = with_({ id: 'cozy-hollow' });
    const wonder = with_({ id: 'cozy-hollow-wonder' }, { samples: good.sound.samples + 1 });
    expect(checkFolder([theme, wonder], [])).toContainEqual({
      id: 'cozy-hollow',
      text: 'the two layers have different lengths and will drift apart',
    });
  });

  it('listen to both layers of a globe together', () => {
    const flat = good.sound.octaves.map((band) => ({ ...band, level: 0 }));
    const theme = with_({ id: 'cozy-hollow' }, { peak: -3 });
    const wonder = with_({ id: 'cozy-hollow-wonder', gainDb: 20 }, { peak: -3, octaves: flat });
    const heard = checkFolder([theme, wonder], []).map(({ text }) => text);
    expect(heard).toContain('both layers together can be clipped');
    expect(heard).toContainEqual(expect.stringMatching(/with its extra layer has too much around 8000 Hz/));
  });

  it('read one piece at a time', () => {
    expect(checkNotes(['lullaby'])).toEqual([]);
  });
});

describe('measuring', () => {
  it('finds silence, offset and width', () => {
    const left = mono(2);
    for (let i = 0; i < left.length; i++) {
      const t = i / SAMPLE_RATE;
      left[i] = (t > 0.5 && t < 0.8) || t > 1.2 ? 0.4 * Math.sin(TAU * 500 * t) + 0.002 : 0.002;
    }
    const wide = left.map((x) => 0.002 - (x - 0.002));
    const result = measure([left, wide]);
    expect(result.quietStart).toBeCloseTo(0.5, 1);
    expect(result.gap).toBeCloseTo(0.4, 1);
    expect(result.offset).toBeCloseTo(-54, 0);
    expect(result.correlation).toBeLessThan(-0.95);
    expect(result.monoLoss).toBeGreaterThan(10);
  });
});
