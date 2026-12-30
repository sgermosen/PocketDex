import { beforeEach, describe, expect, it } from 'vitest';
import type { Mixer } from '../src/services/shared/mixer.ts';
import { createMixer } from '../src/services/shared/mixer.ts';
import { ManualTime } from './support/time.ts';
import { PretendVoice } from './support/voice.ts';

describe('the mixing desk', () => {
  let time: ManualTime;
  let voices: PretendVoice[];
  let mixer: Mixer;
  const FILES: Record<string, number[]> = {
    'cozy-hollow': [1],
    'cozy-hollow-wonder': [2],
    'puddle-harbor': [3],
    'ui-tap': [10, 11, 12],
    'level-up': [20],
    'encounter-hum': [30],
  };
  const live = (): PretendVoice[] => voices.filter((v) => !v.released);
  const of = (source: number): PretendVoice | undefined => live().findLast((v) => v.source === source);
  /** Ids of the sound factory may change; the desk only needs a file for whatever it is asked for. */
  const id = (name: string) => name as never;

  beforeEach(() => {
    time = new ManualTime();
    voices = [];
    mixer = createMixer({
      open(source, loop) {
        const voice = new PretendVoice(source, loop);
        voices.push(voice);
        return voice;
      },
      sounds: (name) => FILES[name] ?? [],
      gain: () => 1,
      now: () => time.now,
      random: () => 0.5,
      timers: time,
    });
    mixer.setVolumes({ music: 1, sounds: 1 });
  });

  it('waits for the first tap', async () => {
    mixer.music(id('cozy-hollow'));
    mixer.play(id('ui-tap'));
    expect(voices).toEqual([]);
    mixer.unlock();
    expect(of(1)!.playing()).toBe(true);
  });

  it('fades from one place to the next and throws the old player away', async () => {
    mixer.unlock();
    mixer.music(id('cozy-hollow'));
    await time.pass(2_000);
    expect(of(1)!.level).toBe(1);
    mixer.music(id('puddle-harbor'));
    await time.pass(600);
    expect(of(1)!.level).toBeGreaterThan(0.2);
    expect(of(3)!.level).toBeGreaterThan(0.2);
    await time.pass(1_000);
    expect(of(1)).toBeUndefined();
    expect(of(3)!.level).toBe(1);
    // nothing to do means no timer
    expect(time.waiting).toBe(0);
  });

  it('lets the second layer of a globe start together with the first', async () => {
    mixer.unlock();
    mixer.music(id('cozy-hollow'));
    await time.pass(2_000);
    mixer.music(id('cozy-hollow'), { wonder: 1 });
    const [first, second] = [of(1)!, of(2)!];
    expect(first.playing() && second.playing()).toBe(true);
    await time.pass(2_000);
    expect([of(1)!.level, of(2)!.level]).toEqual([1, 1]);
    // the encounter is over: the layer fades away and the theme simply goes on
    mixer.music(id('cozy-hollow'));
    await time.pass(2_000);
    expect(of(1)).toBe(first);
    expect(of(2)).toBeUndefined();
  });

  it('never piles up players when somebody runs through the app', async () => {
    mixer.unlock();
    for (let i = 0; i < 20; i++) {
      mixer.music(id(i % 2 ? 'cozy-hollow' : 'puddle-harbor'));
      await time.pass(50);
    }
    expect(live().length).toBeLessThanOrEqual(2);
    mixer.music(null);
    await time.pass(2_000);
    expect(live()).toEqual([]);
  });

  it('steps back when something important sounds', async () => {
    mixer.unlock();
    mixer.music(id('cozy-hollow'));
    await time.pass(2_000);
    mixer.play(id('level-up'));
    await time.pass(500);
    expect(of(1)!.level).toBeLessThan(0.5);
    await time.pass(5_000);
    expect(of(1)!.level).toBe(1);
  });

  it('plays variations, but not ten times in the same moment', async () => {
    mixer.unlock();
    for (let i = 0; i < 10; i++) mixer.play(id('ui-tap'));
    expect(voices).toHaveLength(1);
    await time.pass(50);
    mixer.play(id('ui-tap'));
    expect(voices.at(-1)!.source).not.toBe(voices.at(0)!.source);
  });

  it('is quiet in the background and comes back afterwards', async () => {
    mixer.unlock();
    mixer.music(id('cozy-hollow'));
    const hum = mixer.loop(id('encounter-hum'), { volume: 0.5 });
    await time.pass(2_000);
    mixer.pause();
    expect(live().some((v) => v.playing())).toBe(false);
    mixer.play(id('ui-tap'));
    expect(of(10)).toBeUndefined();
    mixer.resume();
    expect(of(1)!.playing()).toBe(true);
    expect(of(30)!.playing()).toBe(true);
    hum.stop();
    expect(of(30)).toBeUndefined();
  });

  it('starts a loop with the first tap when it was opened before', async () => {
    const hum = mixer.loop(id('encounter-hum'), { volume: 0.5 });
    expect(of(30)!.playing()).toBe(false);
    mixer.unlock();
    expect(of(30)!.playing()).toBe(true);
    // nobody has faded it in: it does not burst in on its own
    expect(of(30)!.level).toBe(0);
    await time.pass(600);
    expect(of(30)!.level).toBeGreaterThan(0.15);
    expect(of(30)!.level).toBeLessThan(0.35);
    await time.pass(1_000);
    expect(of(30)!.level).toBe(0.5);
    expect(time.waiting).toBe(0);
    hum.stop();
    expect(live()).toEqual([]);
  });

  it('never starts a loop that was closed before the first tap', async () => {
    mixer.loop(id('encounter-hum')).stop();
    mixer.unlock();
    await time.pass(2_000);
    expect(live()).toEqual([]);
  });

  it('plays a loop at once when somebody asks for it', async () => {
    mixer.unlock();
    mixer.loop(id('encounter-hum'), { volume: 0.5 });
    expect(of(30)!.level).toBe(0.5);
    await time.pass(100);
    expect(of(30)!.level).toBe(0.5);
  });

  it('lets a loop that goes into the background keep still, also while its file is still being opened', async () => {
    mixer.unlock();
    mixer.loop(id('encounter-hum'));
    // a player that still loads does not say that it plays, and would begin later
    const loading = of(30)!;
    let told = '';
    loading.playing = () => false;
    loading.pause = () => void (told = 'pause');
    mixer.pause();
    expect(told).toBe('pause');
  });

  it('repairs music that a call has stopped', async () => {
    mixer.unlock();
    mixer.music(id('cozy-hollow'));
    await time.pass(2_000);
    of(1)!.on = false;
    mixer.resume();
    expect(of(1)!.playing()).toBe(true);
  });

  it('does not play music that nobody can hear', async () => {
    mixer.unlock();
    mixer.setVolumes({ music: 0, sounds: 0 });
    mixer.music(id('cozy-hollow'));
    await time.pass(2_000);
    expect(live().some((v) => v.playing())).toBe(false);
    mixer.play(id('ui-tap'));
    expect(of(10)).toBeUndefined();
    mixer.setVolumes({ music: 0.5, sounds: 1 });
    expect(of(1)!.playing()).toBe(true);
    expect(of(1)!.level).toBeCloseTo(0.5, 6);
  });

  it('does not play a loop that nobody can hear either', async () => {
    mixer.unlock();
    mixer.setVolumes({ music: 1, sounds: 0 });
    const hum = mixer.loop(id('encounter-hum'), { volume: 0.5 });
    hum.set({ volume: 0.8 });
    mixer.pause();
    mixer.resume();
    await time.pass(2_000);
    expect(of(30)!.playing()).toBe(false);
    mixer.setVolumes({ music: 1, sounds: 0.5 });
    expect(of(30)!.playing()).toBe(true);
    await time.pass(2_000);
    expect(of(30)!.level).toBeCloseTo(0.4, 6);
    mixer.setVolumes({ music: 1, sounds: 0 });
    expect(of(30)!.playing()).toBe(false);
  });
});
