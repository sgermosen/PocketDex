import { applyPoint, clamp, cross, normalize, radians, range, smooth, subtract, type Vec3 } from '../geometry/math.ts';
import type { Clip } from './clips.ts';
import type { JointPose, RigContext } from './motion.ts';
import { aroundAxis, multiply, NO_TURN, type Quaternion } from './quaternion.ts';
import { carry, lowestOn, type Skin } from './reach.ts';
import { type SampledClip, sampleClip } from './sample.ts';
import type { Joint } from './skeleton.ts';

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
/** Frames before and after a touch in which a creature gives way, so that nobody twitches. */
const EASE = 3;

interface Mover {
  rig: RigContext;
  skin: Skin;
  /** Height of the ground, and how deep the lowest point may get. */
  ground: number;
  line: number;
}
type Moments = JointPose[][];
/** A height, or a turn as its axis times its angle. */
type Amount = readonly number[];
const sizeOf = (amount: Amount): number => Math.hypot(...amount);

/** Everything else hangs on these, and wheels must not be turned by the ground. */
const isStiff = ({ bone }: Joint): boolean =>
  ['root', 'body', 'head'].includes(bone.name) || bone.kind === 'foot' || [bone.move].flat(2).includes('spin');
/** Rugs, puddles and slippers: they lie there and never move. */
const lies = ({ bone }: Joint): boolean => bone.name === 'ground';
const jointsOf = ({ rig }: Mover, wanted: (joint: Joint) => boolean): number[] =>
  rig.skeleton.joints.flatMap((joint, i) => (wanted(joint) ? [i] : []));

/** How far some of the joints get below a height in one moment, 0 for nobody. */
function depthOf({ rig, skin }: Mover, poses: readonly JointPose[], joints: readonly number[], height: number): number {
  const frames = carry(rig.skeleton, poses);
  return Math.max(0, ...joints.map((joint) => height - (lowestOn(skin, joint, frames)?.[1] ?? height)));
}

const leaning = (clip: Clip, share: number): Clip => ({
  ...clip,
  drive(t) {
    const { lean = 0, nod = 0, ...rest } = clip.drive(t);
    return { ...rest, lean: lean * share, nod: nod * share };
  },
});

/** The clip with as much leaning and nodding as the width of the creature allows. */
function leanable(clip: Clip, mover: Mover): SampledClip {
  const stiff = jointsOf(mover, isStiff);
  const attempt = (share: number): [SampledClip, number] => {
    const sampled = sampleClip(share === 1 ? clip : leaning(clip, share), mover.rig);
    // every third moment is enough to find out how much a creature may lean
    const some = sampled.poses.filter((_, frame) => frame % 3 === 0);
    return [sampled, Math.max(...some.map((poses) => depthOf(mover, poses, stiff, mover.ground)))];
  };
  const [full, deepest] = attempt(1);
  if (deepest <= ROCK) return full;
  // stretching presses the feet down as well: that has nothing to do with leaning
  const allowed = attempt(0)[1] + ROCK;
  if (deepest <= allowed) return full;
  let [low, high] = [LEAST, 1];
  let best = attempt(LEAST)[0];
  for (let i = 0; i < 5; i++) {
    const middle = (low + high) / 2;
    const [sampled, depth] = attempt(middle);
    if (depth <= allowed) [low, best] = [middle, sampled];
    else high = middle;
  }
  return best;
}

/** Nowhere less than what is needed, but without a sudden step. */
function eased(needed: readonly Amount[], loop: boolean): Amount[] {
  const n = needed.length;
  const around = (list: readonly Amount[], i: number): Amount[] =>
    range(2 * EASE + 1).map((k) => list[loop ? (i + k - EASE + n) % n : clamp(i + k - EASE, 0, n - 1)]);
  const largest = needed.map((_, i) =>
    around(needed, i).reduce((most, other) => (sizeOf(other) > sizeOf(most) ? other : most)),
  );
  return largest.map((amount, i) => {
    const near = around(largest, i);
    return amount.map((_, axis) => near.reduce((sum, other) => sum + other[axis], 0) / near.length);
  });
}

/** Lifts the whole creature by what some of its joints need. */
function lift(moments: Moments, mover: Mover, joints: readonly number[], loop: boolean): void {
  const needed = moments.map((poses) => [depthOf(mover, poses, joints, mover.line)]);
  if (needed.every(([up]) => !up)) return;
  const [root] = jointsOf(mover, ({ bone }) => bone.name === 'root');
  eased(needed, loop).forEach(([up], i) => {
    const { move, ...rest } = moments[i][root];
    moments[i][root] = { ...rest, move: [move[0], move[1] + up, move[2]] };
  });
}

const inverse = ([x, y, z, w]: Quaternion): Quaternion => [-x, -y, -z, w];

/** The pose of a joint after a turn of its limb in the space of the creature. */
function turned(poses: readonly JointPose[], joint: number, { rig }: Mover, turn: Amount): JointPose {
  const { joints } = rig.skeleton;
  let above: Quaternion = NO_TURN;
  for (let j = joints[joint].parent; j >= 0; j = joints[j].parent) above = multiply(poses[j].turn, above);
  const world = aroundAxis(normalize(turn), sizeOf(turn));
  const pose = poses[joint];
  return { ...pose, turn: multiply(multiply(inverse(above), multiply(world, above)), pose.turn) };
}

/** The turn around its joint with which a limb rests on the ground instead of going through it. */
function bendOf(poses: readonly JointPose[], joint: number, mover: Mover): Amount {
  const { rig, skin, line } = mover;
  const now = [...poses];
  let bent: Vec3 = [0, 0, 0];
  // while it turns, another point becomes the lowest one
  for (let step = 0; step < 3; step++) {
    const frames = carry(rig.skeleton, now);
    const point = lowestOn(skin, joint, frames);
    if (!point || point[1] >= line - 0.001) break;
    const pivot = applyPoint(frames[joint], ...rig.skeleton.joints[joint].bone.pivot);
    const limb = subtract(point, pivot);
    const reach = sizeOf(limb);
    const wanted = Math.asin(clamp((line - pivot[1]) / reach, -1)) - Math.asin(clamp(limb[1] / reach, -1));
    // what hangs straight down cannot be bent out of the way
    const angle = Math.min(BENT - sizeOf(bent), wanted) * smooth(0.1, 0.3, Math.hypot(limb[0], limb[2]));
    if (angle < 0.001) break;
    const axis = normalize(cross(limb, [0, 1, 0]));
    bent = [bent[0] + axis[0] * angle, bent[1] + axis[1] * angle, bent[2] + axis[2] * angle];
    now[joint] = turned(poses, joint, mover, bent);
  }
  return bent;
}

/** The clip as it is, without anybody who sinks into the ground. */
export function keepAboveGround(clip: Clip, rig: RigContext, skin: Skin, ground: number): SampledClip {
  const { loop } = clip;
  const mover: Mover = { rig, skin, ground, line: ground - SINK };
  const sampled = leanable(clip, mover);
  // the last moment of a loop is its first one
  const moments = loop ? sampled.poses.slice(0, -1) : sampled.poses;
  lift(moments, mover, jointsOf(mover, isStiff), loop);
  for (const joint of jointsOf(mover, (j) => !isStiff(j) && !lies(j))) {
    const needed = moments.map((poses) => bendOf(poses, joint, mover));
    if (needed.every((turn) => !sizeOf(turn))) continue;
    eased(needed, loop).forEach((turn, i) => {
      moments[i][joint] = turned(moments[i], joint, mover, turn);
    });
  }
  lift(
    moments,
    mover,
    jointsOf(mover, (j) => !lies(j)),
    loop,
  );
  return sampled;
}
