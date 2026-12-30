import { describe, expect, it } from 'vitest';
import type { Rig } from '../../src/stage/camera/rig.ts';
import { createRig } from '../../src/stage/camera/rig.ts';
import type { Shot } from '../../src/stage/camera/shots.ts';
import { poseOf } from '../../src/stage/camera/shots.ts';

const FAR: Shot = { target: [0, 0.5, 0], yaw: 0, pitch: 30, distance: 10, fov: 42 };
const NEAR: Shot = { target: [1, 0.5, 0.4], yaw: 24, pitch: 15, distance: 3, fov: 42 };
const FRAME = 1 / 60;

/** Seconds until it says that it is there. */
function flight(rig: Rig): number {
  let time = 0;
  while (!rig.arrived() && time < 10) {
    rig.step(FRAME);
    time += FRAME;
  }
  return time;
}

describe('camera operator', () => {
  it('goes to a new view softly, and says when it is there', () => {
    const rig = createRig();
    rig.jump(FAR);
    expect(rig.arrived()).toBe(true);
    rig.aim(NEAR, 0.2);
    let last = rig.shot.distance;
    for (let i = 0; i < 20; i++) {
      const { distance } = rig.step(FRAME);
      expect(distance).toBeLessThan(last);
      expect(last - distance).toBeLessThan(0.7);
      last = distance;
    }
    expect(rig.arrived()).toBe(false);
    expect(flight(rig)).toBeLessThan(2);
    expect(rig.shot.distance).toBeCloseTo(NEAR.distance, 0);
  });

  it('is not there as long as anything is still on its way', () => {
    for (const [name, change] of Object.entries({
      place: { target: [1, 0.5, 0] },
      side: { yaw: 20 },
      height: { pitch: 15 },
      distance: { distance: 7 },
    } satisfies Record<string, Partial<Shot>>)) {
      const rig = createRig();
      rig.jump(FAR);
      rig.aim(change);
      expect(rig.arrived(), name).toBe(false);
      expect(flight(rig), name).toBeLessThan(2);
    }
  });

  it('is there at once when it has to be, and keeps what the fingers have turned', () => {
    const rig = createRig();
    rig.allow({ yaw: 60, pitch: [10, 50], zoom: [0.5, 2] });
    rig.jump(FAR);
    rig.turn(25, 5);
    rig.zoom(0.8);
    rig.aim({ ...NEAR, pitch: 20 }, 0.2);
    rig.arrive();
    expect(rig.arrived()).toBe(true);
    expect(rig.shot.target).toEqual(NEAR.target);
    expect(rig.shot.yaw).toBeCloseTo(NEAR.yaw + 25);
    expect(rig.shot.pitch).toBeCloseTo(25);
    expect(rig.shot.distance).toBeCloseTo(NEAR.distance * 0.8);
  });

  it('tells already on the way where it is going to stand, so that friends can look there', () => {
    const rig = createRig();
    rig.allow({ yaw: 60, pitch: [10, 50], zoom: [0.5, 2] });
    rig.jump(FAR);
    rig.aim(NEAR, 0.2);
    const { x, z } = rig.stand;
    rig.arrive();
    const { position } = poseOf(rig.shot, { width: 390, height: 844 });
    expect(x).toBeCloseTo(position[0]);
    expect(z).toBeCloseTo(position[2]);
    // a finger turns the picture to the other side
    rig.turn(-40, 0);
    expect(rig.stand.x).toBeLessThan(NEAR.target[0]);
  });

  it('has arrived, too, when somebody has turned the globe on its table', () => {
    const rig = createRig();
    rig.allow({ yaw: null, pitch: [10, 50], zoom: [0.5, 2], table: true });
    rig.jump(FAR);
    rig.turn(90, 0);
    for (let i = 0; i < 60; i++) rig.step(FRAME);
    expect(rig.shot.yaw).toBe(FAR.yaw);
    expect(rig.table).toBeCloseTo(-90, 0);
    expect(rig.arrived()).toBe(true);
  });
});
