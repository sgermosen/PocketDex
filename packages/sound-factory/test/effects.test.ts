import { describe, expect, it, vi } from 'vitest';
import { decibels, FRAME, peakOf, SAMPLE_RATE, samples } from '../src/dsp/basics.ts';
import { lowpass } from '../src/dsp/filters.ts';
import { loudestMoment, loudnessOf, truePeakOf } from '../src/dsp/loudness.ts';
import { Random } from '../src/dsp/random.ts';
import { EFFECTS } from '../src/effects/index.ts';
import { Canvas, readNotes, trim, wrapLoop } from '../src/effects/kit.ts';
import { clicksIn, seamOf } from '../src/files/measure.ts';
import { render } from '../src/files/render.ts';
import type { SoundId } from '../src/ids.ts';
import { SOUND_IDS } from '../src/ids.ts';
import { hasPitch } from '../src/instruments/names.ts';
import { nameOf } from '../src/score/notes.ts';

/** At least one of every kind. The build listens to all of them, this is for quick feedback. */
const SAMPLE: readonly SoundId[] = [
  ...(['ui-tap', 'ui-success', 'ui-soft-no', 'buttons-in-jar', 'page-turn', 'wick-talks'] as const),
  ...(['light-gained', 'footstep-path', 'footstep-puddle', 'creature-near'] as const),
  ...(['feeling-right', 'charm-splash', 'charm-pebble', 'soft-spot', 'grumble', 'ribbon-great'] as const),
  ...(['breath-out', 'bubble-pop', 'tap-great', 'copy-move-3'] as const),
  ...(['voice-gloomy', 'voice-silly', 'voice-happy', 'feed-munch', 'pot-plant'] as const),
  ...(['cheer-nice', 'hug-the-wind', 'emote-laugh', 'emote-wait'] as const),
];
const LOOPS = SOUND_IDS.filter((id) => EFFECTS[id].loop);

describe('sound effects', () => {
  it.each(SAMPLE)('%s sounds the same every time and answers at once', (id) => {
    const effect = EFFECTS[id];
    for (let v = 0; v < Math.min(2, effect.variations); v++) {
      const sound = effect.render(new Random(`${id}/${v}`), v);
      expect(sound).toEqual(effect.render(new Random(`${id}/${v}`), v));
      expect(sound.every(Number.isFinite)).toBe(true);
      expect(sound.length / SAMPLE_RATE).toBeLessThan(8);
      const loud = peakOf(sound) * 0.02;
      expect(sound.findIndex((x) => Math.abs(x) > loud) / SAMPLE_RATE, 'silence at the start').toBeLessThan(0.05);
      expect(Math.abs(sound.at(-1)!), 'sudden end').toBeLessThan(peakOf(sound) * 0.01);
    }
  });

  it('have variations that differ', () => {
    for (const id of ['ui-tap', 'footstep-snow', 'voice-shy', 'bubble-pop'] as const) {
      const effect = EFFECTS[id];
      const all = Array.from({ length: effect.variations }, (_, v) => effect.render(new Random(`${id}/${v}`), v));
      expect(new Set(all.map((sound) => sound.slice(0, 2000).join())).size, id).toBe(effect.variations);
    }
  });

  it.each(['ui-tap', 'true-colours', 'lantern-lit', 'weather-snow', 'emote-wait'] as const)(
    '%s fits into its files',
    (id) => {
      const { sounds, gainDb, loop } = render(id);
      expect(sounds).toHaveLength(EFFECTS[id].variations);
      expect(loop).toBe(EFFECTS[id].loop ?? false);
      expect(gainDb).toBeLessThanOrEqual(0);
      for (const channels of sounds) {
        expect(channels).toHaveLength(1);
        expect(decibels(truePeakOf(channels[0]!))).toBeLessThan(-1);
        // one volume has to be right for every variation
        expect(Math.abs(loudestMoment(channels[0]!) + gainDb - EFFECTS[id].level)).toBeLessThan(0.3);
      }
    },
  );

  // plays all of them without their instruments, which takes a while on a busy machine
  it('ring in the four notes that every piece of music shares', { timeout: 180_000 }, () => {
    const heard = new Map<SoundId, Set<string>>(SOUND_IDS.map((id) => [id, new Set()]));
    let now: SoundId = 'ui-tap';
    const desk = Canvas.prototype;
    vi.spyOn(desk, 'play').mockImplementation(function (this: Canvas, instrument, notes) {
      if (hasPitch(instrument)) for (const { midi } of readNotes(notes)) heard.get(now)!.add(nameOf(midi).slice(0, -1));
      return this;
    });
    vi.spyOn(desk, 'put').mockReturnThis();
    vi.spyOn(desk, 'room').mockReturnThis();
    for (now of SOUND_IDS.filter((id) => !id.startsWith('weather-')))
      for (let v = 0; v < EFFECTS[now].variations; v++) EFFECTS[now].render(new Random(`${now}/${v}`), v);
    vi.restoreAllMocks();
    // D, E, G and A belong to C, G, F and D major. The app lowers the music for the two fanfares with full chords.
    const strangers = [...heard].filter(([, names]) => [...names].some((name) => !'DEGA'.includes(name)));
    expect(strangers.map(([id]) => id)).toEqual(['level-up', 'match-won']);
    expect([...heard.values()].filter((names) => names.size > 0).length).toBeGreaterThan(60);
  });

  it('have a place in the mix: small things are quiet, big moments are loud, nothing shouts', () => {
    for (const id of SOUND_IDS) {
      expect(EFFECTS[id].level, id).toBeLessThanOrEqual(-14);
      expect(EFFECTS[id].level, id).toBeGreaterThanOrEqual(-40);
    }
    expect(EFFECTS['ui-tap'].level).toBeLessThan(EFFECTS['ui-success'].level);
    expect(EFFECTS['ui-success'].level).toBeLessThan(EFFECTS['level-up'].level);
    // whoever misses the beat is not told off
    expect(EFFECTS['tap-soft'].level).toBeLessThan(EFFECTS['tap-good'].level);
    expect(EFFECTS['lantern-wrong'].level).toBeLessThan(EFFECTS['lantern-lit'].level);
  });
});

describe('loops', () => {
  it('are the sounds that go on', () => {
    expect(LOOPS).toEqual([
      ...['campfire-crackle', 'mist-loop', 'ribbon-draw', 'handshake-heartbeat'],
      ...['weather-wind', 'weather-rain', 'weather-birds', 'weather-crickets', 'weather-snow'],
    ]);
  });

  it.each(LOOPS.filter((id) => id.startsWith('weather-')))('%s never passes by like a car', (id) => {
    const sound = EFFECTS[id].render(new Random(`${id}/0`), 0);
    // what an ear knows a car by: low noise that grows for seconds and goes again
    const low = lowpass(lowpass(sound, 1000), 1000);
    const heard = Array.from({ length: Math.floor(low.length / SAMPLE_RATE) }, (_, second) =>
      loudnessOf(low.slice(samples(second), samples(second + 1))),
    );
    expect(Math.max(...heard) - Math.min(...heard)).toBeLessThan(8);
  });

  it.each(LOOPS)('%s closes without a seam', (id) => {
    const sound = EFFECTS[id].render(new Random(`${id}/0`), 0);
    expect(sound.length % FRAME).toBe(0);
    expect(seamOf([sound])).toBeLessThan(10);
    if (id !== 'campfire-crackle') expect(clicksIn(sound, true)).toEqual([]);
  });
});

describe('the toolkit', () => {
  it('reads notes with times in seconds', () => {
    expect(readNotes('G4@0 A4+E5@.12:.3!')).toEqual([
      { at: 0, length: 0.4, midi: 67, force: 0.6 },
      { at: 0.12, length: 0.3, midi: 69, force: 0.85 },
      { at: 0.12, length: 0.3, midi: 76, force: 0.85 },
    ]);
    expect(() => readNotes('G4')).toThrow(/Cannot read/);
  });

  it('lets no sound stop with a step while others go on', () => {
    const steady = Float32Array.from({ length: samples(0.2) }, (_, i) => 0.4 * Math.sin(i / 12));
    const low = Float32Array.from({ length: samples(1) }, (_, i) => 0.2 * Math.sin(i / 70));
    const canvas = new Canvas(1).put(low).put(steady, 0, 0.3);
    expect(clicksIn(canvas.out.slice(samples(0.4)), false)).toEqual([]);
  });

  it('cuts silence at both ends', () => {
    const sound = new Float32Array(SAMPLE_RATE);
    for (let i = 10_000; i < 12_000; i++) sound[i] = Math.sin(i / 10);
    expect(trim(sound).length).toBeLessThan(2_700);
  });

  it('lets the end of a loop ring into its beginning', () => {
    const sound = new Float32Array(SAMPLE_RATE * 1.5).fill(1);
    const loop = wrapLoop(sound, 1);
    expect(loop.length).toBe(SAMPLE_RATE);
    expect(loop[0]).toBe(2);
    expect(loop[SAMPLE_RATE - 1]).toBe(1);
  });
});
