import type { Assembly } from '../assemble.ts';
import { applyPoint, type Frame, multiplyFrames, type Vec3 } from '../geometry/math.ts';
import type { JointPose } from './motion.ts';
import { rotate } from './quaternion.ts';
import { type Skeleton, weightsOf } from './skeleton.ts';

/** The skin of a creature, sorted by the joint that carries most of each point: x, y, z, the other joint, its share. */
export type Skin = Float32Array[];
const NUMBERS = 5;

export function skinOf({ pieces, spine }: Assembly, skeleton: Skeleton): Skin {
  const points = skeleton.joints.map((): number[] => []);
  for (const piece of pieces) {
    const { positions, columns, vs } = piece.patch;
    const weights = weightsOf(piece, skeleton, spine);
    for (let i = 0, k = 0; k < positions.length; i++, k += 3) {
      const [x, y, z] = [positions[k], positions[k + 1], positions[k + 2]];
      const [a, first, b, second] = weights(y, vs[Math.floor(i / columns)]);
      if (first >= second) points[a].push(x, y, z, b, second / 255);
      else points[b].push(x, y, z, a, first / 255);
    }
  }
  return points.map((list) => Float32Array.from(list));
}

/** What brings every point of a joint from its place at rest to the place where it is in this moment. */
export function carry({ joints }: Skeleton, poses: readonly JointPose[]): Frame[] {
  const placed: Frame[] = [];
  joints.forEach(({ parent }, i) => {
    const { move, turn, scale } = poses[i];
    const axes = [rotate(turn, [scale[0], 0, 0]), rotate(turn, [0, scale[1], 0]), rotate(turn, [0, 0, scale[2]])];
    const own = [...axes.flat(), ...move];
    placed.push(parent < 0 ? own : multiplyFrames(placed[parent], own));
  });
  return placed.map((frame, i) => {
    const [x, y, z] = joints[i].bone.pivot;
    return multiplyFrames(frame, [1, 0, 0, 0, 1, 0, 0, 0, 1, -x, -y, -z]);
  });
}

/** Lowest point that hangs on one joint. */
export function lowestOn(skin: Skin, joint: number, frames: readonly Frame[]): Vec3 | undefined {
  const points = skin[joint];
  const m = frames[joint];
  let low = Number.POSITIVE_INFINITY;
  let at = -1;
  for (let k = 0; k < points.length; k += NUMBERS) {
    const [x, y, z] = [points[k], points[k + 1], points[k + 2]];
    let height = m[1] * x + m[4] * y + m[7] * z + m[10];
    const share = points[k + 4];
    if (share) {
      const o = frames[points[k + 3]];
      height += share * (o[1] * x + o[4] * y + o[7] * z + o[10] - height);
    }
    if (height >= low) continue;
    low = height;
    at = k;
  }
  if (at < 0) return undefined;
  const [x, y, z, other, share] = points.subarray(at, at + NUMBERS);
  const [here, there] = [applyPoint(m, x, y, z), applyPoint(frames[other], x, y, z)];
  return here.map((v, axis) => v + share * (there[axis] - v)) as Vec3;
}

/** Height of the lowest point of the whole skin. */
export const lowestOf = (skin: Skin, frames: readonly Frame[]): number =>
  Math.min(...skin.map((_, joint) => lowestOn(skin, joint, frames)?.[1] ?? Number.POSITIVE_INFINITY));
