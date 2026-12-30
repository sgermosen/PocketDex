import { describe, expect, it } from 'vitest';
import type { Rig } from '../../src/stage/camera/rig.ts';
import { createRig } from '../../src/stage/camera/rig.ts';
import type { Shot } from '../../src/stage/camera/shots.ts';
import { fitDistance, freeArea, poseOf, project } from '../../src/stage/camera/shots.ts';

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

  it('goes back to its view when nobody touches the picture any more, where the set wants that', () => {
    const LOOK_ROUND = { yaw: 60, pitch: [10, 50] as [number, number], zoom: [0.35, 1.15] as [number, number] };
    const after = (seconds: number, returns: number | undefined, calm = false): Shot & { turned: boolean } => {
      const rig = createRig();
      rig.setCalm(calm);
      rig.allow({ ...LOOK_ROUND, ...(returns ? { returns } : {}) });
      rig.jump(FAR);
      expect(rig.turned).toBe(false);
      rig.touch(true);
      rig.turn(45, -12);
      rig.zoom(0.5);
      // a finger that rests on the picture is no finger that has gone
      for (let i = 0; i < 60 * 8; i++) rig.step(FRAME);
      expect(rig.shot.yaw).toBeCloseTo(45);
      rig.touch(false);
      for (let i = 0; i < 60 * seconds; i++) rig.step(FRAME);
      return { ...rig.shot, turned: rig.turned };
    };
    // it leaves time to look, and a picture that is turned again and again never pulls at the finger
    expect(after(7.5, 8)).toMatchObject({ yaw: expect.closeTo(45), pitch: expect.closeTo(18), turned: true });
    const home = after(15, 8);
    expect(home.turned).toBe(false);
    expect(home.yaw).toBeCloseTo(FAR.yaw, 0);
    expect(home.pitch).toBeCloseTo(FAR.pitch, 0);
    expect(home.distance).toBeCloseTo(FAR.distance, 0);
    // for calm eyes it takes longer
    expect(after(9.5, 8, true).yaw).toBeGreaterThan(after(9.5, 8).yaw + 5);
    expect(after(30, undefined).yaw).toBeCloseTo(45);
  });

  it('lets a thing on the table show its face soon, and gives the closeness more time', () => {
    const rig = createRig();
    rig.allow({ yaw: null, pitch: [10, 50], zoom: [0.3, 1.1], table: true, returns: 20 });
    rig.jump(FAR);
    rig.turn(45, -12);
    rig.zoom(0.5);
    const wait = (seconds: number): void => {
      for (let i = 0; i < 60 * seconds; i++) rig.step(FRAME);
    };
    wait(12);
    expect(rig.table).toBeCloseTo(0, 0);
    expect(rig.shot).toMatchObject({ pitch: expect.closeTo(18), distance: expect.closeTo(5) });
    wait(14);
    expect(rig.shot.pitch).toBeCloseTo(FAR.pitch, 0);
    expect(rig.shot.distance).toBeCloseTo(FAR.distance, 0);
  });

  it('never comes closer than the set allows, however near the camera stands already', () => {
    const rig = createRig();
    rig.allow({ yaw: null, pitch: [10, 50], zoom: [0.3, 1.1], nearest: 4 });
    /** Two fingers pull as hard as they can. */
    const closest = (distance: number): number => {
      rig.aim({ ...FAR, distance });
      rig.zoom(0.01);
      rig.arrive();
      return rig.shot.distance;
    };
    expect(closest(20)).toBeCloseTo(6);
    expect(closest(10)).toBeCloseTo(4);
    expect(closest(5)).toBeCloseTo(4);
    // what the set itself wants is right in any case
    expect(closest(3)).toBeCloseTo(3);
    // a panel comes, and the camera steps back while the fingers hold on
    rig.aim({ ...FAR, distance: 10 });
    rig.arrive();
    expect(rig.shot.distance).toBeGreaterThanOrEqual(4);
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

describe('the place of the camera', () => {
  const PHONE = { width: 390, height: 844 };
  const SCREENS = { small: { width: 320, height: 568 }, phone: PHONE, tablet: { width: 820, height: 1180 } };

  it('stays above the grass when a high card lies below it, and the friend in the middle of what is free', () => {
    for (const [name, screen] of Object.entries(SCREENS))
      for (const covered of [0, 0.3, 0.5, 0.62, 0.8]) {
        const margins = { top: 60, bottom: screen.height * covered, left: 0, right: 0 };
        const distance = fitDistance({ width: 2.2, height: 2.3 }, 36, screen, margins);
        const friend: Shot = { target: [0, 0.86, 0], yaw: 20, pitch: 9, distance, fov: 36 };
        const pose = poseOf(friend, screen, margins);
        const said = `${name}, ${covered}`;
        // a finger wide above the feet of whoever stands there, seen from five degrees
        expect(pose.position[1], said).toBeGreaterThan(distance * 0.089);
        const free = freeArea(screen, margins);
        const place = project(friend.target, pose, screen)!;
        expect(place.x, said).toBeCloseTo(free.x + free.width / 2);
        expect(place.y, said).toBeCloseTo(free.y + free.height / 2);
      }
  });

  it('is left alone where it stands high enough', () => {
    expect(poseOf(FAR, PHONE).rotation[0]).toBe(-FAR.pitch);
    expect(poseOf(NEAR, PHONE, { top: 100, bottom: 320, left: 0, right: 0 }).rotation[0]).toBe(-NEAR.pitch);
  });
});
