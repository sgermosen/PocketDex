import { globSync, readFileSync } from 'node:fs';
import { content } from '@game/content';
import { emptyGlobeMap, mapModelSteps } from '@game/globe';
import { describe, expect, it } from 'vitest';
import { createLoop } from '../../src/stage/loop.ts';
import type { Quality, QualityLevel } from '../../src/stage/quality.ts';
import { createCare, createMeter, levelFrom, mapOf, qualityFor, viewOf } from '../../src/stage/quality.ts';

/** Seconds for one frame, again and again until the meter says something or gives up. */
function measure(level: QualityLevel, frames: (i: number) => number, count = 400) {
  const meter = createMeter(level);
  for (let i = 0; i < count; i++) {
    const answer = meter.push(frames(i));
    if (answer !== undefined) return answer;
  }
  return 'nothing';
}
const FAST = 1 / 60;

describe('the meter of the speed', () => {
  it('gives a slow phone less to do, and a very slow one much less', () => {
    expect(measure('normal', () => 0.03)).toBe('low');
    expect(measure('high', () => 0.03)).toBe('normal');
    expect(measure('high', () => 0.05)).toBe('low');
  });
  it('gives a fast phone more, also one with a faster screen', () => {
    expect(measure('normal', () => FAST)).toBe('high');
    expect(measure('low', () => 1 / 120)).toBe('normal');
  });
  it('says that the level fits', () => {
    expect(measure('normal', () => 0.02)).toBeNull();
    expect(measure('high', () => FAST)).toBeNull();
    expect(measure('low', () => 0.08)).toBeNull();
  });
  it('goes by the slowest tenth, because a child sees the stutter and not the average', () => {
    expect(measure('normal', (i) => (i % 8 === 0 ? 0.04 : FAST))).toBe('low');
    expect(measure('normal', (i) => (i % 30 === 0 ? 0.04 : FAST))).toBe('high');
  });
  it('does not count the first moments and no pause of the whole app', () => {
    expect(measure('normal', (i) => (i < 40 ? 0.1 : FAST))).toBe('high');
    expect(measure('normal', (i) => (i % 5 === 0 ? 0.8 : FAST))).toBe('high');
  });
  it('sees at once that a phone crawls: such a phone would never get its sample together', () => {
    const meter = createMeter('normal');
    const answers = Array.from({ length: 12 }, () => meter.push(0.7));
    expect(answers.findIndex((answer) => answer !== undefined)).toBe(7);
    expect(answers[7]).toBe('low');
    expect(measure('high', () => 0.25)).toBe('low');
    // it has the least to do already
    expect(measure('low', () => 0.7)).toBeNull();
  });
  it('believes a small set only that it is too slow, never that it is fast enough', () => {
    const inTheAttic = (dt: number, undisturbed = true) => {
      const meter = createMeter('normal');
      for (let i = 0; i < 400; i++) {
        const answer = meter.push(dt, undisturbed, false);
        if (answer !== undefined) return answer;
      }
      return 'nothing';
    };
    expect(inTheAttic(0.4)).toBe('low');
    expect(inTheAttic(FAST)).toBe('nothing');
    expect(inTheAttic(0.05)).toBe('nothing');
    // while the models arrive, every phone is slow
    expect(inTheAttic(0.4, false)).toBe('nothing');
  });
  it('waits while something is being loaded, and a moment longer', () => {
    const meter = createMeter('normal');
    const push = (dt: number, times: number, undisturbed = true) =>
      Array.from({ length: times }, () => meter.push(dt, undisturbed)).find((answer) => answer !== undefined);
    expect(push(FAST, 100)).toBeUndefined();
    // a tree arrives in the middle of it: slow while it comes, and for the first frames with it
    expect(push(0.09, 60, false)).toBeUndefined();
    expect(push(0.09, 40)).toBeUndefined();
    expect(push(FAST, 100)).toBe('high');
  });
});

describe('the care for a hot phone', () => {
  /** Plays so many seconds and tells after how many of them it said which level. */
  const walk = (level: QualityLevel, seconds: number, dt: (second: number) => number, full = true) => {
    const care = createCare(level);
    for (let t = 0; t < seconds; ) {
      const frame = dt(t);
      const answer = care.push(frame, true, full);
      if (answer) return { answer, after: Math.round(t) };
      t += frame;
    }
    return null;
  };

  it('lowers the level by one after two bad samples in a row, three minutes after the last answer', () => {
    const hot = walk('high', 900, () => 0.05);
    expect(hot?.answer).toBe('normal');
    expect(hot!.after).toBeGreaterThan(180 + 30);
    expect(hot!.after).toBeLessThan(180 + 30 + 30);
  });
  it('forgives one bad moment', () => {
    expect(walk('normal', 3_600, (t) => (t > 175 && t < 200 ? 0.05 : FAST))).toBeNull();
  });
  it('never gives more to do, however cool the phone is, and never less than the least', () => {
    expect(walk('normal', 3_600, () => 1 / 120)).toBeNull();
    expect(walk('low', 3_600, () => 0.4)).toBeNull();
  });
  it('says nothing about a small set', () => {
    expect(walk('high', 1_800, () => 0.05, false)).toBeNull();
  });
  it('begins its sample again when the set was away, and its minutes go on', () => {
    const care = createCare('normal');
    let answer: QualityLevel | undefined;
    for (let t = 0; t < 190; t += 0.05) answer ??= care.push(0.05);
    care.interrupted();
    // the first pictures after a change of the set are slow on every phone
    for (let i = 0; i < 100; i++) answer ??= care.push(i < 40 ? 0.05 : FAST);
    for (let i = 0; i < 3_600; i++) answer ??= care.push(FAST);
    expect(answer).toBeUndefined();
  });
});

describe('the level of the last start', () => {
  it('is there again, and a new version of the app measures anew', () => {
    const saved = JSON.parse(JSON.stringify({ version: '1.4.0', level: 'low' }));
    expect(levelFrom(saved, '1.4.0')).toBe('low');
    expect(levelFrom(saved, '1.5.0')).toBeNull();
  });
  it('is not believed when it is damaged', () => {
    for (const saved of [null, undefined, 'low', 7, { version: '1.4.0' }, { version: '1.4.0', level: 'best' }])
      expect(levelFrom(saved, '1.4.0')).toBeNull();
  });
});

describe('a phone that saves power', () => {
  const plain = { savesPower: false, calmMotion: false };
  it('gets less to draw and 30 steps in a second, however good it is', () => {
    for (const level of ['high', 'normal', 'low'] as const) {
      const saving = qualityFor(level, { ...plain, savesPower: true });
      expect(saving).toMatchObject({ level: 'low', fps: 30, shadowMap: 0, bloom: false, multisampling: false });
      expect(qualityFor(level, plain)).toMatchObject({ level, fps: null });
    }
    const loop = createLoop();
    let steps = 0;
    loop.onFrame(() => steps++);
    loop.limit(qualityFor('high', { ...plain, savesPower: true }).fps);
    for (let i = 0; i < 60; i++) loop.run(FAST);
    expect(steps).toBe(30);
  });
});

describe('every number of a level', () => {
  const [low, normal, high] = (['low', 'normal', 'high'] as const).map((level) =>
    qualityFor(level, { savesPower: false, calmMotion: false }),
  ) as [Quality, Quality, Quality];

  it('is smaller on a weaker phone', () => {
    for (const key of ['shadowMap', 'particles', 'lively', 'viewM', 'mapTriangles'] as const) {
      expect(low[key], key).toBeLessThan(normal[key]);
      expect(normal[key], key).toBeLessThan(high[key]);
    }
  });

  it('is handed to the view of the engine', () => {
    expect(viewOf(high)).toEqual({ bloomEnabled: true, shadowsEnabled: true, multisamplingEnabled: true });
    expect(viewOf(low)).toEqual({ bloomEnabled: false, shadowsEnabled: false, multisamplingEnabled: false });
  });

  it('is handed to the builder of the map, which draws less for it and still every part of the globe', () => {
    const map = emptyGlobeMap({ center: { lat: 0, lng: 0 }, radiusM: 1000, salt: 'AAECAwQFBgcICQoLDA0ODw' });
    const built = (quality: Quality) => {
      const chunks: Array<{ id: string; triangles: number }> = [];
      const steps = mapModelSteps(map, content.realms[0]!.theme, [], mapOf(quality));
      for (let step = steps.next(); !step.done; step = steps.next())
        if (step.value.kind === 'chunk') chunks.push(step.value.chunk);
      return { ids: chunks.map(({ id }) => id).sort(), triangles: chunks.reduce((sum, c) => sum + c.triangles, 0) };
    };
    const [few, some, many] = [built(low), built(normal), built(high)];
    expect(few.triangles).toBeLessThan(some.triangles);
    expect(some.triangles).toBeLessThan(many.triangles);
    expect(few.triangles).toBeLessThanOrEqual(low.mapTriangles);
    expect(few.ids).toEqual(many.ids);
  });

  it('is asked for by somebody on stage: a number that nobody reads promises something that never happens', () => {
    const root = new URL('../../src/stage/', import.meta.url).pathname;
    const code = globSync('**/*.{ts,tsx}', { cwd: root })
      .filter((file) => !/(^|\/)(use-)?quality\.ts$/.test(file))
      .map((file) => readFileSync(root + file, 'utf8'))
      .join('\n');
    const readBy = (key: string): boolean =>
      new RegExp(`quality\\.${key}\\b|\\{[^}]*\\b${key}\\b[^}]*\\} = useQuality\\(\\)`).test(code);
    const handedOn = { ...viewKeys(), ...mapKeys() };
    for (const key of Object.keys(high)) expect(key in handedOn || readBy(key), key).toBe(true);
    expect(code).toContain('viewOf(');
    expect(code).toContain('mapOf(');
  });
});
/** The numbers that change what viewOf() and mapOf() answer. */
const changes = (answer: (quality: Quality) => unknown): Record<string, true> => {
  const whole = qualityFor('high', { savesPower: false, calmMotion: false });
  const other = qualityFor('low', { savesPower: true, calmMotion: false });
  const same = JSON.stringify(answer(whole));
  return Object.fromEntries(
    Object.keys(whole)
      .filter((key) => JSON.stringify(answer({ ...whole, [key]: other[key as keyof Quality] })) !== same)
      .map((key) => [key, true as const]),
  );
};
const viewKeys = () => changes(viewOf);
const mapKeys = () => changes(mapOf);
