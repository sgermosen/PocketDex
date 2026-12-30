import { MOODS } from '@game/core';
import { describe, expect, it } from 'vitest';
import { Assembly, assembleWithin } from '../src/assemble.ts';
import { BUDGET } from '../src/budget.ts';
import { sinking } from '../src/check/moving.ts';
import { applyPoint, range, type Vec3 } from '../src/geometry/math.ts';
import type { Look, PartSpec } from '../src/look/types.ts';
import { completeLook } from '../src/node/make.ts';
import { findRecipe } from '../src/node/recipes.ts';
import { tipOf } from '../src/rig/greeting.ts';
import type { JointPose } from '../src/rig/motion.ts';
import { type Nature, perform } from '../src/rig/perform.ts';
import { aroundAxis, NO_TURN } from '../src/rig/quaternion.ts';
import { carry, lowestOf, skinOf } from '../src/rig/reach.ts';
import type { SampledClip } from '../src/rig/sample.ts';
import { buildSkeleton, type Skeleton } from '../src/rig/skeleton.ts';
import { TRICK_CLIPS } from '../src/rig/tricks.ts';

const look = (parts: PartSpec[], more: Partial<Look> = {}): Look => ({
  id: 'pip',
  pal: { a: '#f2b14c', b: '#e4574c' },
  parts: [{ id: 'body', shape: 'ball', r: [0.5, 0.5, 0.45], at: [0, 0.5, 0], c: 'a' }, ...parts],
  ...more,
});

/** The heights of the lowest points of every clip above the ground, frame by frame, in heights of the figure. */
function heights(assembly: Assembly, nature: Partial<Nature> = {}): Record<string, number[]> {
  const skeleton = buildSkeleton(assembly);
  const skin = skinOf(assembly, skeleton);
  const { top, ground } = assembly;
  return Object.fromEntries(
    Object.entries(perform(assembly, skeleton, { alive: true, ...nature })).map(([name, { poses }]) => [
      name,
      poses.map((moment) => (lowestOf(skin, carry(skeleton, moment)) - ground) / (top - ground)),
    ]),
  );
}
const deepest = (clips: Record<string, number[]>): number => Math.min(...Object.values(clips).flat());

/** Wide as a plate, with an arm and a tail that hang down to the ground. */
const plate = look([
  { id: 'rim', bone: 'body', shape: 'ball', r: [1.3, 0.12, 1.1], at: [0, 0.14, 0], c: 'b', nu: 18, nv: 6 },
  {
    id: 'arm',
    shape: 'tube',
    path: [
      [0, 0, 0],
      [0.5, -0.5, 0.1],
    ],
    r: 0.06,
    at: [0.45, 0.6, 0.2],
    c: 'b',
    cheer: [10, 0, 78],
    droop: [0, 0, -18],
    move: ['sway', 4, 0.4],
  },
  {
    id: 'tail',
    shape: 'tube',
    path: [
      [0, 0.4, -0.4],
      [0, 0.1, -0.9],
      [0.2, 0.06, -1.5],
    ],
    r: 0.05,
    c: 'b',
    chain: 3,
    wave: ['wag', 20, 1.4],
  },
]);

describe('nobody sinks into the ground', () => {
  it('in any mood', () => {
    const made = new Assembly(plate, 0.6);
    for (const mood of MOODS) expect(deepest(heights(made, { mood })), mood).toBeGreaterThan(-0.05);
  });

  it('in any trick', () => {
    const made = new Assembly(plate, 0.6);
    for (const trick of Object.keys(TRICK_CLIPS)) {
      expect(deepest(heights(made, { trick })), trick).toBeGreaterThan(-0.05);
    }
  });

  it.each(['brownbow', 'lostopus', 'bowliver', 'babushkoala', 'floppool'])('%s, one of those that did', (id) => {
    const made = assembleWithin(completeLook(findRecipe(id)), BUDGET.creatures.triangles);
    for (const mood of ['curious', 'silly', 'sleepy'] as const) {
      expect(deepest(heights(made, { mood })), mood).toBeGreaterThan(-0.05);
    }
  });

  it('and the checker says so when somebody does', () => {
    const made = new Assembly(plate, 0.6);
    const skeleton = buildSkeleton(made);
    const clips = perform(made, skeleton, { alive: true, mood: 'curious' });
    expect(sinking(made, skeleton, clips)).toEqual([]);
    const lower = (clip: SampledClip, down: number): SampledClip => ({
      ...clip,
      poses: clip.poses.map((moment) =>
        moment.map((pose, joint) =>
          joint ? pose : { ...pose, move: [pose.move[0], pose.move[1] - down, pose.move[2]] },
        ),
      ),
    });
    const { idle, misted, sleep } = clips;
    const said = sinking(made, skeleton, { idle, misted: lower(misted, 0.2), sleep: lower(sleep, 0.1) });
    expect(said.map((p) => p.message)).toContainEqual(
      expect.stringMatching(/^"\w+" gets 0\.2\d below the ground in misted, sleep$/),
    );
    expect(said.map((p) => p.message).join()).not.toMatch(/idle/);
  });

  it('measured with the few points of the skin that can be the lowest', () => {
    const made = assembleWithin(completeLook(findRecipe('brownbow')), BUDGET.creatures.triangles);
    const skeleton = buildSkeleton(made);
    const few = skinOf(made, skeleton);
    expect(few.reduce((sum, points) => sum + points.length / 5, 0)).toBeLessThan(1000);
    for (let i = 0; i < 40; i++) {
      const axis = [Math.sin(i * 2.4), Math.cos(i * 1.7), Math.sin(i * 0.9)] as Vec3;
      const turn = aroundAxis(axis.map((v) => v / Math.hypot(...axis)) as Vec3, i * 0.37);
      const poses = skeleton.joints.map(({ offset }, joint) => ({
        move: offset,
        turn: joint ? NO_TURN : turn,
        scale: [1, 1, 1] as Vec3,
      }));
      const frames = carry(skeleton, poses);
      const all = made.pieces.flatMap(({ patch: { positions } }) =>
        range(positions.length / 3).map(
          (k) => applyPoint(frames[0], ...(positions.subarray(k * 3, k * 3 + 3) as unknown as Vec3))[1],
        ),
      );
      expect(lowestOf(few, frames) - Math.min(...all), `turn ${i}`).toBeLessThan(0.02);
    }
  });

  it('and nobody rises like a balloon or twitches for it', () => {
    const made = new Assembly(plate, 0.6);
    const skeleton = buildSkeleton(made);
    const root = skeleton.joints.findIndex(({ bone }) => bone.name === 'root');
    const { idle, sleep, misted } = perform(made, skeleton, { alive: true, mood: 'curious' });
    // these three never leave the ground by themselves
    for (const { poses } of [idle, sleep, misted]) {
      const lifted = poses.map((moment) => moment[root].move[1]);
      const speeds = lifted.slice(1).map((y, i) => y - lifted[i]);
      const jerks = speeds.slice(1).map((speed, i) => Math.abs(speed - speeds[i]));
      expect(Math.max(...lifted)).toBeLessThan(0.16);
      expect(Math.max(...jerks)).toBeLessThan(0.012);
    }
    expect(Math.max(...misted.poses.map((moment) => moment[root].move[1]))).toBeGreaterThan(0.03);
  });

  it('leaves alone who does not touch it', () => {
    const slim = new Assembly(look([]), 0.6);
    const { happy, idle } = heights(slim);
    expect(Math.max(...happy)).toBeGreaterThan(0.25);
    expect(Math.max(...idle)).toBeLessThan(0.01);
  });
});

describe('whoever hovers', () => {
  const slippers: PartSpec = { id: 'slippers', bone: 'ground', shape: 'ball', r: 0.1, at: [0.8, 0.1, 0], c: 'b' };
  const hovering = (float: number, at = 0.5): Assembly => {
    const drawn = look([slippers], { life: { float } });
    return new Assembly({ ...drawn, parts: [{ ...drawn.parts[0], at: [0, at, 0] }, slippers] }, 0.6);
  };

  it('is as high above the ground as its recipe says, and its slippers stay below', () => {
    const made = hovering(0.3);
    expect(made.base - made.ground).toBeCloseTo(0.3);
    const [left] = made.piecesOf('slippers');
    expect(left.patch.bounds()[1] - made.ground).toBeCloseTo(0, 1);
  });

  it('stays where it was drawn when that is higher', () => {
    const made = hovering(0.05, 0.9);
    expect(made.ground).toBe(0);
    expect(made.base).toBeCloseTo(0.4);
  });

  it('swings, but never as far as the ground', () => {
    const made = new Assembly(look([], { life: { float: 0.3 } }), 0.6);
    const { idle } = heights(made);
    const height = made.top - made.ground;
    expect(Math.min(...idle) * height).toBeGreaterThan(0.12);
    expect(Math.max(...idle) * height).toBeLessThan(0.48);
    expect((Math.max(...idle) - Math.min(...idle)) * height).toBeGreaterThan(0.1);
  });
});

describe('a greeting hand', () => {
  /** An arm of one piece that points into a direction, on the right or on the left of the viewer. */
  const armed = (side: 1 | -1, direction: Vec3): Assembly =>
    new Assembly(
      look([
        {
          id: 'arm',
          shape: 'tube',
          path: [
            [0, 0, 0],
            [direction[0] * 0.5 * side, direction[1] * 0.5, direction[2] * 0.5],
          ],
          r: 0.06,
          at: [0.45 * side, 0.55, 0.1],
          c: 'b',
          cheer: [10, 0, 78],
        },
      ]),
      0.6,
    );
  const handIn = (made: Assembly, skeleton: Skeleton, moment: readonly JointPose[]): Vec3 => {
    const joint = skeleton.joints.findIndex(({ bone }) => bone.kind === 'arm');
    return applyPoint(carry(skeleton, moment)[joint], ...tipOf(skeleton.joints[joint].bone, made.pieces));
  };

  it.each<[string, Vec3]>([
    ['hangs down', [0.1, -1, 0]],
    ['points forwards', [0.1, -0.1, 1]],
    ['points to the side', [1, 0, 0]],
    ['is up already', [0.2, 1, 0.2]],
    ['lies across the belly', [-0.6, -0.3, 0.75]],
  ])('goes up beside the face from an arm that %s', (_, direction) => {
    for (const side of [1, -1] as const) {
      const made = armed(side, direction);
      const skeleton = buildSkeleton(made);
      const { wave } = perform(made, skeleton, { alive: true });
      const rest = handIn(made, skeleton, wave.poses[0]);
      // the moment of the sticker
      const greeting = handIn(made, skeleton, wave.poses[15]);
      expect(greeting[1]).toBeGreaterThan(0.85);
      expect(greeting[1]).toBeGreaterThan(rest[1] - 0.03);
      expect(greeting[0] * side).toBeGreaterThan(0.45);
      const xs = wave.poses.slice(12, 36).map((moment) => handIn(made, skeleton, moment)[0] * side);
      expect(Math.max(...xs) - Math.min(...xs), 'it waves').toBeGreaterThan(0.1);
      expect(Math.min(...xs), 'not in front of the face').toBeGreaterThan(0.35);
    }
  });

  it('is the only thing that hops when there is no arm', () => {
    const { wave } = heights(new Assembly(look([]), 0.6));
    expect(Math.max(...wave)).toBeGreaterThan(0.1);
    const armedOne = heights(armed(1, [0.1, -1, 0]));
    expect(Math.max(...armedOne.wave)).toBeLessThan(0.05);
  });
});
