import { content } from '@game/content';
import { describe, expect, it } from 'vitest';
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
