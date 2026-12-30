import { globSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createNextLight } from '../../src/stage/look/next-light.ts';

const [ASLEEP, OUTSIDE, MIST] = ['asleep', 'outside', 'mist'].map((name) => ({ uri: `file:///${name}.hdr` })) as [
  { uri: string },
  { uri: string },
  { uri: string },
];

describe('the light from all sides', () => {
  let light: ReturnType<typeof createNextLight>;
  /** Every light that the engine gets, in its order. */
  let given: unknown[];
  const pictures = (count: number): void => {
    for (let i = 0; i < count; i++) light.drawn();
  };
  /** The engine loads it and draws with it. */
  const settles = (): void => {
    light.arrived();
    pictures(3);
  };

  beforeEach(() => {
    light = createNextLight();
    given = [];
    light.subscribe(() => given.push(light.shown()));
  });

  it('comes at once when nothing is on its way', () => {
    light.want(ASLEEP);
    expect(given).toEqual([ASLEEP]);
    settles();
    light.want(OUTSIDE);
    expect(given).toEqual([ASLEEP, OUTSIDE]);
  });

  it('never takes the last one away before the engine has drawn with it', () => {
    light.want(ASLEEP);
    light.want(OUTSIDE);
    // a phone that is slow draws the old picture for a while, and the light is still being loaded
    pictures(50);
    expect(given).toEqual([ASLEEP]);
    light.arrived();
    pictures(2);
    expect(given).toEqual([ASLEEP]);
    pictures(1);
    expect(given).toEqual([ASLEEP, OUTSIDE]);
  });

  it('forgets a wish that is no longer true', () => {
    light.want(ASLEEP);
    light.want(MIST);
    light.want(OUTSIDE);
    settles();
    expect(given).toEqual([ASLEEP, OUTSIDE]);

    // somebody goes in and comes out again while it is still being loaded
    light.want(MIST);
    light.want(OUTSIDE);
    settles();
    expect(given).toEqual([ASLEEP, OUTSIDE]);
  });

  it('is not loaded again when it shines already', () => {
    light.want(ASLEEP);
    settles();
    light.want(ASLEEP);
    pictures(10);
    expect(given).toEqual([ASLEEP]);
  });

  it('begins again with the same light when another engine comes, after the real room', () => {
    light.want(OUTSIDE);
    settles();
    light.again();
    expect(light.shown()).toBe(OUTSIDE);
    // this engine has to load it, too
    light.want(MIST);
    pictures(10);
    expect(light.shown()).toBe(OUTSIDE);
    settles();
    expect(light.shown()).toBe(MIST);
  });

  it('tells nobody who has gone', () => {
    const listener = vi.fn();
    light.subscribe(listener)();
    light.want(ASLEEP);
    expect(listener).not.toHaveBeenCalled();
  });
});

it('one lamp gives it to the phones, the real room has its own, and a browser gets one for each set', () => {
  const source = resolve(import.meta.dirname, '../../src');
  const lamps = globSync('**/*.tsx', { cwd: source }).filter((file) =>
    readFileSync(resolve(source, file), 'utf8').includes('<ViroLightingEnvironment'),
  );
  expect(lamps.sort()).toEqual(['stage/ar/RoomScene.tsx', 'stage/look/StudioLight.tsx', 'stage/look/Weather.tsx']);
});
