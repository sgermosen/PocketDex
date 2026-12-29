import { describe, expect, it } from 'vitest';
import type { Margins } from '../../src/stage/camera/shots.ts';
import { freeArea, poseOf, project } from '../../src/stage/camera/shots.ts';
import { cameraTowards, createLazyTurn } from '../../src/stage/globe/follow.ts';
import { FOLLOW_ZOOM, followShot } from '../../src/stage/globe/view.ts';
import type { V3 } from '../../src/stage/math.ts';

const FEET: V3 = [30, 2, -12];
const phone = { width: 390, height: 844 };
const small = { width: 320, height: 568 };
const tablet = { width: 820, height: 1180 };
const covered = (top: number, bottom: number): Margins => ({ top, bottom, left: 0, right: 0 });

/** Where the shoes are on the screen when the camera has arrived. The rig multiplies the distance with the zoom. */
function shoes(screen: typeof phone, margins: Margins, zoom = 1, yaw = 35) {
  const shot = followShot(FEET, yaw, zoom, screen, margins);
  return project(FEET, poseOf({ ...shot, distance: shot.distance * zoom }, screen, margins), screen)!;
}

describe('the camera behind the keeper', () => {
  it('keeps the shoes above every panel, however far it is zoomed in', () => {
    for (const [screen, margins] of [
      [phone, covered(200, 280)],
      [phone, covered(200, 400)],
      [small, covered(160, 280)],
      [tablet, covered(200, 320)],
    ] as const)
      for (const zoom of [FOLLOW_ZOOM[0], 0.7, 1, 1.6, FOLLOW_ZOOM[1]]) {
        const free = freeArea(screen, margins);
        const spot = shoes(screen, margins, zoom);
        expect(spot.x).toBeCloseTo(screen.width / 2, 3);
        expect(spot.y).toBeGreaterThan(free.y + free.height / 2);
        expect(spot.y).toBeLessThanOrEqual(free.y + free.height - 25);
      }
  });

  it('turns to somebody who is there, and lets small differences pass', () => {
    for (const [east, south] of [
      [20, 0],
      [-7, 15],
      [3, -30],
    ] as const) {
      const yaw = cameraTowards(east, south);
      const margins = covered(200, 280);
      const pose = poseOf(followShot(FEET, yaw, 1, phone, margins), phone, margins);
      const spot = project([FEET[0] + east, FEET[1], FEET[2] + south], pose, phone)!;
      expect(spot.x).toBeCloseTo(195, 3);
      expect(spot.y).toBeLessThan(shoes(phone, margins).y);
    }
    const lazy = createLazyTurn(0);
    for (let i = 0; i < 300; i++) lazy.step(30, 1 / 30);
    expect(lazy.yaw).toBe(0);
    for (let i = 0; i < 300; i++) lazy.step(30, 1 / 30, 8);
    expect(lazy.yaw).toBeGreaterThan(25);
  });

  it('shows more of the way ahead when nothing is in its way', () => {
    const { y } = shoes(phone, covered(80, 120));
    expect(y).toBeGreaterThan(560);
    expect(y).toBeLessThan(724);
  });
});
