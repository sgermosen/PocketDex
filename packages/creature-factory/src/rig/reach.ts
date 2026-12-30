import type { Assembly } from '../assemble.ts';
import { type Frame, multiplyFrames } from '../geometry/math.ts';
import type { JointPose } from './motion.ts';
import { rotate } from './quaternion.ts';
import { type Skeleton, weightsOf } from './skeleton.ts';

/** Every point of the skin with the two joints that carry it: x, y, z, joint, its share, other joint, its share. */
export type Skin = Float32Array;
const NUMBERS = 7;

export function skinOf({ pieces, spine }: Assembly, skeleton: Skeleton): Skin {
  const out: number[] = [];
  for (const piece of pieces) {
    const { positions, columns, vs } = piece.patch;
    const weights = weightsOf(piece, skeleton, spine);
    for (let i = 0; i * 3 < positions.length; i++) {
      const [x, y, z] = positions.subarray(i * 3, i * 3 + 3);
      const [a, share, b, rest] = weights(y, vs[Math.floor(i / columns)]);
      out.push(x, y, z, a, share / 255, b, rest / 255);
    }
  }
  return Float32Array.from(out);
}

/** Where all joints are in one moment. Parents stand before their children. */
export function placed(skeleton: Skeleton, poses: readonly JointPose[]): Frame[] {
  const frames: Frame[] = [];
  skeleton.joints.forEach(({ parent }, i) => {
    const { move, turn, scale } = poses[i];
    const own = [
      ...rotate(turn, [scale[0], 0, 0]),
      ...rotate(turn, [0, scale[1], 0]),
      ...rotate(turn, [0, 0, scale[2]]),
      ...move,
    ];
    frames.push(parent < 0 ? own : multiplyFrames(frames[parent], own));
  });
  return frames;
}

/** Height of the lowest point on each joint in one moment. A point between two joints belongs to the one that carries more of it. */
export function lowestPoints(skin: Skin, skeleton: Skeleton, poses: readonly JointPose[]): number[] {
  const { joints } = skeleton;
  // what x, y, z and 1 add to the height of a point
  const rows = placed(skeleton, poses).flatMap((m, i) => {
    const [x, y, z] = joints[i].bone.pivot;
    return [m[1], m[4], m[7], m[10] - m[1] * x - m[4] * y - m[7] * z];
  });
  const lowest = joints.map(() => Number.POSITIVE_INFINITY);
  for (let k = 0; k < skin.length; k += NUMBERS) {
    const [x, y, z] = [skin[k], skin[k + 1], skin[k + 2]];
    const a = skin[k + 3] * 4;
    const b = skin[k + 5] * 4;
    const height =
      skin[k + 4] * (rows[a] * x + rows[a + 1] * y + rows[a + 2] * z + rows[a + 3]) +
      skin[k + 6] * (rows[b] * x + rows[b + 1] * y + rows[b + 2] * z + rows[b + 3]);
    const joint = skin[k + 4] >= skin[k + 6] ? skin[k + 3] : skin[k + 5];
    if (height < lowest[joint]) lowest[joint] = height;
  }
  return lowest;
}
