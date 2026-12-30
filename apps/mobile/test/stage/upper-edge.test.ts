import { content } from '@game/content';
import { afterEach, describe, expect, it } from 'vitest';
import { mistAtTheEdge } from '../../src/fx/mist-edge.ts';
import { asleep, attic, campNight, outdoors } from '../../src/stage/look/moods.ts';
import { lightAtTheEdge, upperEdge } from '../../src/stage/look/upper-edge.ts';

const phone = { width: 390, height: 844 };
const { theme } = content.realmById.get('cozy-hollow')!;
/** `down` = degrees that the camera looks down, `fov` = the opening of its lens. */
const seen = (mood: Parameters<typeof lightAtTheEdge>[0], down: number, fov: number, screen = phone): number =>
  lightAtTheEdge(mood, { rotation: [-down, 0, 0], fov }, screen);

describe('the edge of the picture behind the clock of the phone', () => {
  it('is light above a walk by day, and dark at night, in the attic and at the campfire', () => {
    expect(seen(outdoors(theme, 1, { id: 'walk' }), 20, 52)).toBeGreaterThan(0.4);
    expect(seen(asleep(theme, { id: 'home' }), 20, 52)).toBeLessThan(0.3);
    expect(seen(attic(true), 13, 34)).toBeLessThan(0.3);
    expect(seen(campNight(theme), 15, 40)).toBeLessThan(0.3);
  });

  it('gets darker the higher the camera looks into the sky', () => {
    const day = outdoors(theme, 1, { id: 'meeting', reach: 0.22 });
    expect(seen(day, 9, 36)).toBeLessThan(seen(day, 16, 36));
    expect(seen(day, 16, 36)).toBeLessThan(seen(day, 30, 36));
    // on its side the lens opens to the left and to the right: the upper edge is nearer
    expect(seen(day, 9, 36, { width: 844, height: 390 })).toBeGreaterThan(seen(day, 9, 36));
  });

  it('does not make the clock blink when it is about as light as the limit', () => {
    let changes = 0;
    const stop = upperEdge.onChange(() => changes++);
    const light = [0.2, 0.35, 0.37, 0.34, 0.37, 0.31, 0.29, 0.35, 0.36].map((now) => {
      upperEdge.settle(now);
      return upperEdge.isLight();
    });
    stop();
    expect(light).toEqual([false, false, true, true, true, true, false, false, false]);
    expect(changes).toBe(2);
  });
});

describe('what is painted over the picture, up to the edge', () => {
  const taken: Array<() => void> = [];
  const cover = (by: Parameters<typeof upperEdge.cover>[0]) => {
    const away = upperEdge.cover(by);
    taken.push(away);
    return away;
  };
  afterEach(() => {
    for (const away of taken.splice(0)) away();
    upperEdge.settle(0);
  });

  it('gives the clock dark letters on thick Mist, and its own ones as soon as somebody peeks out', () => {
    upperEdge.settle(0.12);
    const thick = cover(mistAtTheEdge(1));
    expect(upperEdge.isLight()).toBe(true);
    thick();
    expect(upperEdge.isLight()).toBe(false);
    // little Mist lies low
    cover(mistAtTheEdge(0.3));
    expect(upperEdge.isLight()).toBe(false);
  });

  it('gives it white letters while a game makes it night above a light sky', () => {
    upperEdge.settle(0.6);
    expect(upperEdge.isLight()).toBe(true);
    const night = cover({ light: 0.02, share: 0.84 });
    expect(upperEdge.isLight()).toBe(false);
    // the sky behind it changes meanwhile, and is what counts afterwards
    upperEdge.settle(0.7);
    expect(upperEdge.isLight()).toBe(false);
    night();
    expect(upperEdge.isLight()).toBe(true);
  });

  it('is counted once, however often it is taken away', () => {
    upperEdge.settle(0.1);
    const first = cover(mistAtTheEdge(1));
    const second = cover(mistAtTheEdge(1));
    first();
    first();
    expect(upperEdge.isLight()).toBe(true);
    second();
    expect(upperEdge.isLight()).toBe(false);
  });
});
