import { content } from '@game/content';
import type { GroundPattern, RealmTheme } from '@game/core';
import { GROUND_PATTERNS } from '@game/core';
import type { SoundId } from '@game/sound-factory/ids';
import { SOUND_IDS } from '@game/sound-factory/ids';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { EFFECTS } from '../../../packages/sound-factory/src/effects/index.ts';
import { createMixer } from '../src/services/shared/mixer.ts';
import type { Heard } from '../src/services/shared/walk-sound.ts';
import {
  createGlide,
  createWalkSound,
  isAtEdge,
  STEP_S,
  soundAround,
  stepOn,
} from '../src/services/shared/walk-sound.ts';
import { CLIP_SECONDS } from '../src/stage/keeper/moves.ts';
import { connectUi } from '../src/ui/bridge.ts';
import { feel } from '../src/ui/feel.ts';
import { ManualTime } from './support/time.ts';
import { PretendVoice } from './support/voice.ts';

const PATTERNS = Object.keys(GROUND_PATTERNS) as GroundPattern[];
const floorOf = (pattern: GroundPattern): RealmTheme['floor'] => ({ pattern, colours: [] });
const AIRS = ['none', 'rain', 'snow', 'stars', ...content.realms.map(({ theme }) => theme.particles)] as const;
/** The whole day of a walk, and the globe that sleeps. */
const SUNS = [null, 0, 0.3, 0.6, 0.74, 0.75, 0.9, 1];
const EVERYWHERE = AIRS.flatMap((air) =>
  SUNS.flatMap((sun) => [true, false].map((atEdge) => soundAround({ air, sun, atEdge }))),
);
/** As loud as the loudest moment of a sound is in the game, in LUFS. */
const loudness = (id: SoundId, volume = 1): number => EFFECTS[id].level + 20 * Math.log10(volume);

describe('what a globe sounds like', () => {
  it('is known for every ground and every globe', () => {
    const steps = Object.fromEntries(content.realms.map(({ id, theme }) => [id, stepOn(theme.floor).id]));
    expect(steps).toEqual({
      'cozy-hollow': 'footstep-grass',
      'backyard-wilds': 'footstep-grass',
      'puddle-harbor': 'footstep-puddle',
      'crumb-kingdom': 'footstep-path',
      'hullabaloo-fair': 'footstep-path',
      'echo-attic': 'footstep-wood',
      'snowdrift-lane': 'footstep-snow',
      'dreamlight-library': 'footstep-wood',
    });
    // cushions are softer and deeper than a lawn
    expect(stepOn(floorOf('quilt')).rate).toBeLessThan(stepOn(floorOf('mown')).rate);
    expect(stepOn(floorOf('quilt')).volume).toBeLessThan(stepOn(floorOf('mown')).volume);
    expect(stepOn(undefined)).toBe(stepOn(floorOf('quilt')));
  });

  it('uses every footstep and every weather that the sound factory makes', () => {
    const made = SOUND_IDS.filter((id) => /^(footstep|weather)-/.test(id));
    const heard = new Set([
      ...PATTERNS.map((pattern) => stepOn(floorOf(pattern)).id),
      ...EVERYWHERE.map(({ id }) => id),
    ]);
    expect(made).toHaveLength(10);
    expect([...heard].sort()).toEqual([...made].sort());
  });

  it('has birds while it is light and crickets from the first lantern on, also in the globe that sleeps', () => {
    const dayOf = (air: RealmTheme['particles']): string[] =>
      SUNS.map((sun) => soundAround({ air, sun, atEdge: false }).id.replace('weather-', ''));
    for (const air of ['petals', 'fireflies', 'bubbles', 'dust', 'crumbs', 'confetti'] as const)
      expect(dayOf(air), air).toEqual([
        ...['crickets', 'birds', 'birds', 'birds', 'birds'],
        ...['crickets', 'crickets', 'crickets'],
      ]);
    // the library has no roof but the stars
    expect(new Set(dayOf('stars'))).toEqual(new Set(['crickets']));
    // no cricket sings in the snow, and what falls is heard at any time
    expect(new Set(dayOf('snow'))).toEqual(new Set(['snow']));
    expect(new Set(dayOf('rain'))).toEqual(new Set(['rain']));
  });

  it('has wind at the edge, unless something falls from the sky', () => {
    const atEdge = (air: RealmTheme['particles']): string => soundAround({ air, sun: 0.2, atEdge: true }).id;
    expect(atEdge('petals')).toBe('weather-wind');
    expect(atEdge('stars')).toBe('weather-wind');
    expect(atEdge('rain')).toBe('weather-rain');
    expect(atEdge('snow')).toBe('weather-snow');
  });

  it('knows where the edge is, on large globes and on the smallest', () => {
    expect(isAtEdge(700, 800, false)).toBe(false);
    expect(isAtEdge(740, 800, false)).toBe(true);
    // a step back does not end it, twenty more do
    expect(isAtEdge(725, 800, true)).toBe(true);
    expect(isAtEdge(700, 800, true)).toBe(false);
    // beyond it as well
    expect(isAtEdge(850, 800, false)).toBe(true);
    // the globe of a small child has a middle, too
    expect(isAtEdge(160, 200, false)).toBe(false);
    expect(isAtEdge(175, 200, false)).toBe(true);
  });
});

describe('how loud the way is', () => {
  let touch = Number.NEGATIVE_INFINITY;
  beforeEach(() => {
    connectUi({
      audio: { unlock: () => undefined, play: (id, options) => void (touch = loudness(id, options?.volume)) },
      haptics: { play: () => undefined },
      assets: { image: () => null, onChange: () => () => undefined },
    });
    feel.step();
  });
  afterEach(() => connectUi(null));

  it('is below the quietest answer to a touch, and far below the music', () => {
    expect(touch).toBeCloseTo(-36.1, 1);
    for (const pattern of PATTERNS) {
      const { id, volume } = stepOn(floorOf(pattern));
      expect(loudness(id, volume), pattern).toBeLessThan(touch - 1);
    }
    // the music is made at -18
    for (const { id, volume } of EVERYWHERE) expect(loudness(id, volume), id).toBeLessThan(-18 - 14);
  });

  it('never grows by more than a breath from one sound to the next', () => {
    const all = EVERYWHERE.map(({ id, volume }) => loudness(id, volume));
    expect(Math.max(...all) - Math.min(...all)).toBeLessThan(5);
  });
});

describe('the sound of a walk', () => {
  let time: ManualTime;
  /** Everything that was ever opened, and how loud it was in every moment. */
  let loops: Array<{ id: string; on: boolean; volumes: number[] }>;
  let played: Array<{ id: string; volume?: number; rate?: number }>;
  let walk: ReturnType<typeof createWalkSound>;
  const birds = soundAround({ air: 'petals', sun: 0, atEdge: false });
  const crickets = soundAround({ air: 'petals', sun: 1, atEdge: false });
  const wind = soundAround({ air: 'petals', sun: 0, atEdge: true });
  const lawn = stepOn(floorOf('mown'));
  const goingOn = (): string[] => loops.filter(({ on }) => on).map(({ id }) => id);
  const wish = (around: Heard, step: Heard | null = lawn) => ({ step, around });
  /** A picture with sixty frames a second. */
  const frames = (seconds: number, walking = true): void => {
    for (let i = 0; i < seconds * 60; i++) walk.walk(walking, 1 / 60);
  };

  beforeEach(() => {
    time = new ManualTime();
    [loops, played] = [[], []];
    walk = createWalkSound(
      {
        play: (id, options) => void played.push({ id, ...options }),
        loop(id, options) {
          const one = { id, on: true, volumes: [options?.volume ?? 1] };
          loops.push(one);
          return { set: ({ volume }) => void one.volumes.push(volume!), stop: () => void (one.on = false) };
        },
      },
      time,
    );
  });

  it('comes in softly within two seconds, and then nothing works any more', async () => {
    walk.hear(wish(birds));
    await time.pass(2_000);
    expect(goingOn()).toEqual(['weather-birds']);
    const { volumes } = loops[0]!;
    expect(volumes[0]).toBe(0);
    expect(volumes.at(-1)).toBe(birds.volume);
    // never a jump, neither at the beginning nor on the way
    expect(volumes.every((now, i) => i === 0 || (now > volumes[i - 1]! && now - volumes[i - 1]! < 0.06))).toBe(true);
    expect(time.waiting).toBe(0);
  });

  it('is gone within a second when the globe is left', async () => {
    walk.hear(wish(birds));
    await time.pass(5_000);
    walk.hear(null);
    await time.pass(1_000);
    expect(goingOn()).toEqual([]);
    expect(loops[0]!.volumes.at(-1)).toBe(0);
    expect(time.waiting).toBe(0);
  });

  it('lets one sound go before the next one comes, whatever happens on the way', async () => {
    const wishes = [wish(birds), wish(wind), null, wish(crickets), wish(birds), null, wish(wind)];
    for (let i = 0; i < 400; i++) {
      walk.hear(wishes[(i * 5) % wishes.length]!);
      await time.pass(((i * 377) % 1_900) + 10);
      expect(goingOn().length).toBeLessThanOrEqual(1);
    }
    walk.hear(wish(crickets));
    await time.pass(3_000);
    expect(goingOn()).toEqual(['weather-crickets']);
    walk.hear(null);
    await time.pass(1_000);
    expect(goingOn()).toEqual([]);
  });

  it('goes on with the same sound when a sheet was only looked at', async () => {
    walk.hear(wish(birds));
    await time.pass(3_000);
    walk.hear(null);
    await time.pass(300);
    walk.hear(wish(birds));
    await time.pass(2_000);
    expect(loops).toHaveLength(1);
    expect(loops[0]!.volumes.at(-1)).toBe(birds.volume);
  });

  it('opens nothing for a wish that was taken back at once', async () => {
    walk.hear(wish(birds));
    walk.hear(null);
    await time.pass(3_000);
    expect(loops).toEqual([]);
  });

  it('has one step for each foot that comes down', () => {
    expect(STEP_S * 2).toBe(CLIP_SECONDS.walk);
    walk.hear(wish(birds));
    frames(0.3);
    expect(played).toEqual([]);
    frames(3.35);
    expect(played).toHaveLength(10);
    // left and right
    expect(new Set(played.map(({ rate }) => rate)).size).toBe(2);
    expect(played.every(({ id, volume }) => id === lawn.id && volume === lawn.volume)).toBe(true);
  });

  it('has no step for somebody who stands, rolls or is not seen', () => {
    walk.hear(wish(birds));
    frames(5, false);
    walk.hear(wish(birds, null));
    frames(5);
    walk.hear(null);
    frames(5);
    expect(played).toEqual([]);
  });

  it('begins with the first foot again after a rest', () => {
    walk.hear(wish(birds));
    for (let i = 0; i < 20; i++) {
      frames(0.3);
      frames(0.1, false);
    }
    expect(played).toEqual([]);
  });

  it('is silent in every way when the sounds are switched off', async () => {
    const voices: PretendVoice[] = [];
    const mixer = createMixer({
      open(source, loop) {
        const voice = new PretendVoice(source, loop);
        voices.push(voice);
        return voice;
      },
      sounds: (id) => [{ uri: id }],
      gain: () => 1,
      now: () => time.now,
      random: () => 0.5,
      timers: time,
    });
    mixer.unlock();
    mixer.setVolumes({ music: 1, sounds: 0 });
    const quiet = createWalkSound(mixer, time);
    const walkFor = async (seconds: number): Promise<void> => {
      for (let i = 0; i < seconds * 20; i++) {
        quiet.walk(true, 0.05);
        await time.pass(50);
      }
    };
    quiet.hear(wish(birds));
    await walkFor(4);
    expect(voices.filter((voice) => voice.playing())).toEqual([]);
    // the same walk, and somebody turns them up
    mixer.setVolumes({ music: 1, sounds: 1 });
    await walkFor(4);
    const heard = voices.filter((voice) => voice.playing()).map(({ source }) => (source as { uri: string }).uri);
    expect(new Set(heard)).toEqual(new Set(['weather-birds', 'footstep-grass']));
  });
});

describe('the steps of a keeper that glides', () => {
  let time: ManualTime;
  let steps: number;
  let glide: ReturnType<typeof createGlide>;
  beforeEach(() => {
    time = new ManualTime();
    steps = 0;
    glide = createGlide(
      (walking) => {
        if (walking) steps++;
      },
      () => time.now,
      time,
    );
  });

  it('go on as long as new places come in, and end where it stands', async () => {
    for (let i = 0; i < 10; i++) {
      await time.pass(1_000);
      glide.go(1.3);
    }
    // satellites speak once a second: about as many as in the 3D picture
    expect(steps).toBeGreaterThan(20);
    expect(steps).toBeLessThan(27);
    await time.pass(1_000);
    const all = steps;
    await time.pass(10_000);
    expect(steps).toBe(all);
    expect(time.waiting).toBe(0);
  });

  it('are none for a keeper that stands, although its satellites wander', async () => {
    // the same place, told once more
    glide.go(0);
    for (let i = 0; i < 60; i++) {
      await time.pass(1_000);
      glide.go((i % 7) * 0.05);
    }
    expect(steps).toBe(0);
    expect(time.waiting).toBe(0);
  });

  it('end at once when the globe is left', async () => {
    await time.pass(5_000);
    glide.go(1.3);
    glide.stop();
    await time.pass(5_000);
    expect(steps).toBe(0);
    expect(time.waiting).toBe(0);
  });

  it('end with the last word of a figure on the sofa', async () => {
    for (let i = 0; i < 30; i++) {
      await time.pass(100);
      glide.go(0.13);
    }
    const all = steps;
    expect(all).toBeGreaterThan(5);
    await time.pass(1_000);
    expect(steps - all).toBeLessThanOrEqual(1);
  });
});
