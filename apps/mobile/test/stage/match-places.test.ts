import { describe, expect, it } from 'vitest';
import type { Margins, Screen } from '../../src/stage/camera/shots.ts';
import { fitDistance, poseOf, project } from '../../src/stage/camera/shots.ts';
import { BENCH, FOE, LOOK, OWN } from '../../src/stage/scenes/match-places.ts';

/** Phones with what the plates and the toys cover above and below, as the screen of the Cheer-Off says it. */
const PHONES: Record<string, Screen & Pick<Margins, 'top' | 'bottom'>> = {
  small: { width: 320, height: 568, top: 130, bottom: 205 },
  narrow: { width: 360, height: 800, top: 150, bottom: 250 },
  usual: { width: 390, height: 844, top: 150, bottom: 250 },
  tablet: { width: 820, height: 1180, top: 150, bottom: 300 },
};
/** Half a rug, and half a friend with its cushion. */
const RUG = 0.95;
const FRIEND = 0.35;

describe.each(Object.entries(PHONES))('the Cheer-Off on a %s screen', (_, { top, bottom, ...screen }) => {
  const margins: Margins = { top, bottom, left: 0, right: 0 };
  const { width, height, fov, share, target, pitch } = LOOK;
  const pose = poseOf(
    { target, yaw: 0, pitch, fov, distance: fitDistance({ width, height }, fov, screen, margins, share) },
    screen,
    margins,
  );
  const x = (metres: number, z: number): number => project([metres, 0, z], pose, screen)!.x;

  it('cuts nobody at the edge: both rugs and the friends who wait are seen completely', () => {
    const wide = [OWN, FOE]
      .map((at) => [at.x - RUG, at.x + RUG, at.z] as const)
      .concat(BENCH.slice(0, 2).map((at) => [at.x - FRIEND, at.x + FRIEND, at.z] as const));
    for (const [left, right, z] of wide) {
      expect(x(left, z)).toBeGreaterThanOrEqual(0);
      expect(x(right, z)).toBeLessThanOrEqual(screen.width);
    }
  });

  it('hides nobody who waits behind the friend in front', () => {
    const head = project([OWN.x, 1, OWN.z], pose, screen)!.y;
    for (const at of BENCH.slice(0, 2)) expect(project([at.x, 0.55, at.z], pose, screen)!.y).toBeLessThan(head);
  });
});
