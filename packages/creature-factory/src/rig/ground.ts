import {
  applyPoint,
  clamp,
  cross,
  type Frame,
  normalize,
  radians,
  smooth,
  subtract,
  type Vec3,
} from '../geometry/math.ts';
import type { Clip } from './clips.ts';
import type { JointPose, RigContext } from './motion.ts';
import { aroundAxis, multiply, NO_TURN, type Quaternion } from './quaternion.ts';
import { carry, lowestOn, type Skin } from './reach.ts';
import { type SampledClip, sampleClip } from './sample.ts';
import type { Joint, Skeleton } from './skeleton.ts';

/*
 * Clips know nothing of the shape that they move: a wide creature that leans would sink into the ground with one side, a tail that hangs
 * down would go through it. Lengths are in the units of the recipe, in which most creatures are between one and two high.
 */

/** So far a soft toy presses itself into the ground. */
const SINK = 0.02;
/** Rocking on an edge looks right as long as nobody rises higher than this for it. Wider creatures lean less. */
const ROCK = 0.08;
const LEAST = 0.35;
/** Farther than this the ground does not bend a tail or an arm. */
const BENT = radians(30);

/** Everything else hangs on these, and wheels must not be turned by the ground. */
const isStiff = ({ bone }: Joint): boolean =>
  ['root', 'body', 'head'].includes(bone.name) || bone.kind === 'foot' || [bone.move].flat(2).includes('spin');
/** Rugs, puddles and slippers: they lie there and never move. */
const lies = ({ bone }: Joint): boolean => bone.name === 'ground';

const leaning = (clip: Clip, share: number): Clip => ({
  ...clip,
  drive(t) {
    const { lean = 0, nod = 0, ...rest } = clip.drive(t);
    return { ...rest, lean: lean * share, nod: nod * share };
  },
});

/** How far the stiff parts get below the ground. */
function depthOf({ poses }: SampledClip, skeleton: Skeleton, skin: Skin, ground: number): number {
  const stiff = skeleton.joints.flatMap((joint, i) => (isStiff(joint) ? [i] : []));
  let lowest = ground;
  // every third moment is enough to find out how much a creature may lean
  for (let frame = 0; frame < poses.length; frame += 3) {
    const frames = carry(skeleton, poses[frame]);
    for (const joint of stiff) lowest = Math.min(lowest, lowestOn(skin, joint, frames)?.[1] ?? ground);
  }
  return ground - lowest;
}

/** The clip with as much leaning and nodding as the width of the creature allows. */
function leanable(clip: Clip, rig: RigContext, skin: Skin, ground: number): SampledClip {
  const depth = (share: number): [SampledClip, number] => {
    const sampled = sampleClip(share === 1 ? clip : leaning(clip, share), rig);
    return [sampled, depthOf(sampled, rig.skeleton, skin, ground)];
  };
  const [full, deepest] = depth(1);
  if (deepest <= ROCK) return full;
  // stretching presses the feet down as well: that has nothing to do with leaning
  const allowed = depth(0)[1] + ROCK;
  if (deepest <= allowed) return full;
  let [low, high] = [LEAST, 1];
  let best = depth(LEAST)[0];
  for (let i = 0; i < 5; i++) {
    const middle = (low + high) / 2;
    const [sampled, sunk] = depth(middle);
    if (sunk <= allowed) [low, best] = [middle, sampled];
    else high = middle;
  }
  return best;
}

const inverse = ([x, y, z, w]: Quaternion): Quaternion => [-x, -y, -z, w];

/** Turns one limb around its joint until its lowest point rests on the ground. */
function bend(poses: JointPose[], joint: number, skeleton: Skeleton, skin: Skin, line: number): void {
  const { joints } = skeleton;
  let above: Quaternion = NO_TURN;
  for (let j = joints[joint].parent; j >= 0; j = joints[j].parent) above = multiply(poses[j].turn, above);
  let left = BENT;
  for (let step = 0; step < 3 && left > 0.001; step++) {
    const frames: Frame[] = carry(skeleton, poses);
    const point = lowestOn(skin, joint, frames);
    if (!point || point[1] >= line - 0.001) return;
    const pivot = applyPoint(frames[joint], ...joints[joint].bone.pivot);
    const limb = subtract(point, pivot);
    const reach = Math.hypot(...limb);
    const aside = Math.hypot(limb[0], limb[2]);
    // what hangs straight down cannot be bent out of the way
    const wanted = Math.asin(clamp((line - pivot[1]) / reach, -1)) - Math.asin(clamp(limb[1] / reach, -1));
    const angle = Math.min(left, wanted) * smooth(0.1, 0.3, aside);
    if (angle < 0.001) return;
    left -= angle;
    const turn = aroundAxis(normalize(cross(limb, [0, 1, 0]) as Vec3), angle);
    const pose = poses[joint];
    poses[joint] = { ...pose, turn: multiply(multiply(inverse(above), multiply(turn, above)), pose.turn) };
  }
}

/** Limbs that touch the ground are bent by it; whoever still sinks in is lifted. */
function lift(poses: JointPose[], skeleton: Skeleton, skin: Skin, line: number): void {
  const { joints } = skeleton;
  const root = joints.findIndex(({ bone }) => bone.name === 'root');
  const raise = (stiffOnly: boolean): boolean => {
    const frames = carry(skeleton, poses);
    let lowest = line;
    joints.forEach((joint, i) => {
      if (lies(joint) || (stiffOnly && !isStiff(joint))) return;
      lowest = Math.min(lowest, lowestOn(skin, i, frames)?.[1] ?? line);
    });
    if (lowest >= line) return false;
    const { move, ...rest } = poses[root];
    poses[root] = { ...rest, move: [move[0], move[1] + line - lowest, move[2]] };
    return true;
  };
  raise(true);
  joints.forEach((joint, i) => {
    if (!isStiff(joint) && !lies(joint)) bend(poses, i, skeleton, skin, line);
  });
  raise(false);
}

/** The clip as it is, without anybody who sinks into the ground. */
export function keepAboveGround(clip: Clip, rig: RigContext, skin: Skin, ground: number): SampledClip {
  const sampled = leanable(clip, rig, skin, ground);
  // the last moment of a loop is its first one
  for (const poses of new Set(sampled.poses)) lift(poses, rig.skeleton, skin, ground - SINK);
  return sampled;
}
