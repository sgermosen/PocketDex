import { describe, expect, it } from 'vitest';
import { createRig } from '../../src/stage/camera/rig.ts';
import type { Margins, Screen } from '../../src/stage/camera/shots.ts';
import { freeArea, poseOf, project } from '../../src/stage/camera/shots.ts';
import { worldsAt } from '../../src/stage/globe/flight.ts';
import { atTheTable, glassOf, overviewShot, TABLE_YAW } from '../../src/stage/globe/view.ts';
import type { V3 } from '../../src/stage/math.ts';

const phone: Screen = { width: 390, height: 844 };
const small: Screen = { width: 320, height: 568 };
const tablet: Screen = { width: 820, height: 1180 };
const covered = (top: number, bottom: number, right = 0): Margins => ({ top, bottom, left: 0, right });
const RAD = Math.PI / 180;
const REACH_M = 400;
const GLASS = glassOf(REACH_M);

/** Where places of the snow globe are on the screen, in points. Up and front are measured in radii of the glass. */
function seen(screen: Screen, margins: Margins) {
  const shot = overviewShot(REACH_M, screen, margins);
  const pose = poseOf(shot, screen, margins);
  const spot = (at: V3): { x: number; y: number } => project(at.map((metres) => metres * GLASS) as V3, pose, screen)!;
  const [sin, cos] = [Math.sin(shot.pitch * RAD), Math.cos(shot.pitch * RAD)];
  const front = (out: number, up: number): V3 => [Math.sin(TABLE_YAW * RAD) * out, up, Math.cos(TABLE_YAW * RAD) * out];
  const side = (out: number): V3 => [Math.cos(TABLE_YAW * RAD) * out, 0, -Math.sin(TABLE_YAW * RAD) * out];
  return {
    top: spot(front(-sin, cos)).y,
    land: spot(front(0.93, 0)).y,
    foot: spot(front(1.18, -0.6)).y,
    left: spot(side(-1)).x,
    right: spot(side(1)).x,
    free: freeArea(screen, margins),
  };
}

describe('the snow globe on the screen', () => {
  it('stands whole in the free room of a phone and a tablet, as wide as it can be', () => {
    for (const [screen, margins] of [
      [phone, covered(80, 290)],
      [tablet, covered(80, 270)],
    ] as const) {
      const { top, foot, left, right, free } = seen(screen, margins);
      expect(top).toBeGreaterThan(free.y);
      expect(foot).toBeLessThan(free.y + free.height + 6);
      expect(right - left).toBeGreaterThan(free.width * 0.76);
      expect((left + right) / 2).toBeCloseTo(screen.width / 2, 0);
    }
  });

  it('shows all of its world on the smallest phone, and lets the foot stand behind the panel', () => {
    for (const margins of [covered(72, 363, 136), covered(72, 363), covered(8, 344)]) {
      const { top, land, foot, left, right, free } = seen(small, margins);
      expect(top).toBeGreaterThan(free.y);
      expect(land).toBeLessThan(free.y + free.height);
      expect(foot).toBeGreaterThan(free.y + free.height);
      expect(left).toBeGreaterThan(free.x);
      expect(right).toBeLessThan(free.x + free.width);
      // with its foot it would be a quarter smaller
      expect(right - left).toBeGreaterThan(Math.min(free.width * 0.76, free.height * 1.05));
    }
  });

  it('stays whole when two fingers pull it as close as they can, on wide screens and on phones that fold, too', () => {
    const wide: Array<[Screen, Margins]> = [
      [{ width: 768, height: 1024 }, covered(80, 270)],
      [{ width: 1024, height: 1366 }, covered(80, 270)],
      [{ width: 840, height: 1120 }, covered(60, 250)],
      [{ width: 840, height: 840 }, covered(60, 250)],
      [{ width: 840, height: 840 }, covered(0, 0)],
    ];
    for (const [screen, margins] of [...wide, [tablet, covered(80, 270)], [phone, covered(80, 290)]] as const)
      for (const radiusM of [200, 800, 2_000]) {
        const rig = createRig();
        const shot = overviewShot(radiusM, screen, margins);
        rig.allow(atTheTable(radiusM));
        rig.jump(shot);
        rig.zoom(0.01);
        rig.arrive();
        const { little, mist } = worldsAt(rig.shot.distance, glassOf(radiusM));
        const said = `${screen.width} x ${screen.height}, ${radiusM} m`;
        expect(little, said).toBeCloseTo(1, 6);
        expect(mist, said).toBeCloseTo(0, 6);
        // and it is worth it: everything is at least twice as large
        expect(shot.distance / rig.shot.distance, said).toBeGreaterThan(2);
      }
  });
});
