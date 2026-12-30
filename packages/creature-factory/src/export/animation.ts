import type { GlbAnimation, GlbChannel } from '@game/glb';
import type { Expression } from '../bake/face.ts';
import type { FileSpace } from '../bake/mesh.ts';
import type { JointPose } from '../rig/motion.ts';
import type { SampledClip } from '../rig/sample.ts';
import type { Skeleton } from '../rig/skeleton.ts';
import { FRAMES_PER_SECOND } from '../rig/timing.ts';

/** Turns sampled poses into the smallest set of key frames that still looks the same. */
const SMALL = 0.001;

/** Largest error that nobody sees: about a fifth of a degree, half a thousandth of the height. */
const TOLERANCE = { rotation: 0.0018, translation: 0.0006, scale: 0.0015 };

type Path = keyof typeof TOLERANCE;

const divisors = (n: number): number[] => {
  const out: number[] = [];
  for (let k = n; k >= 1; k--) if (n % k === 0) out.push(k);
  return out;
};

/** Can every `stride`-th key stand for all of them? */
function fits(values: Float32Array, size: number, stride: number, tolerance: number): boolean {
  const frames = values.length / size - 1;
  for (let start = 0; start < frames; start += stride) {
    for (let k = 1; k < stride; k++) {
      const t = k / stride;
      for (let c = 0; c < size; c++) {
        const between = values[start * size + c] * (1 - t) + values[(start + stride) * size + c] * t;
        if (Math.abs(between - values[(start + k) * size + c]) > tolerance) return false;
      }
    }
  }
  return true;
}

/** Shared time lines: every channel with the same spacing uses the same key times. */
class TimeLines {
  readonly #known = new Map<string, Float32Array>();

  even(frames: number, stride: number): Float32Array {
    const key = `${frames}/${stride}`;
    let times = this.#known.get(key);
    if (!times) {
      times = Float32Array.from({ length: frames / stride + 1 }, (_, i) => (i * stride) / FRAMES_PER_SECOND);
      this.#known.set(key, times);
    }
    return times;
  }
}

function channel(
  lines: TimeLines,
  node: number,
  path: Path,
  values: Float32Array,
  rest: readonly number[],
  frames: number,
): GlbChannel | null {
  const size = rest.length;
  const tolerance = TOLERANCE[path];
  let still = true;
  for (let i = 0; i < values.length && still; i++) still = Math.abs(values[i] - rest[i % size]) <= tolerance;
  if (still) return null;
  const stride = divisors(frames).find((s) => fits(values, size, s, tolerance)) ?? 1;
  const keys = new Float32Array((frames / stride + 1) * size);
  for (let i = 0; i <= frames / stride; i++)
    keys.set(values.subarray(i * stride * size, (i * stride + 1) * size), i * size);
  return { node, path, times: lines.even(frames, stride), values: keys, interpolation: 'LINEAR' };
}

/** The shortest way between two turns needs neighbours on the same half of the sphere. */
function continuous(values: Float32Array): Float32Array {
  for (let i = 4; i < values.length; i += 4) {
    let dot = 0;
    for (let k = 0; k < 4; k++) dot += values[i + k] * values[i - 4 + k];
    if (dot < 0) for (let k = 0; k < 4; k++) values[i + k] *= -1;
  }
  return values;
}

/** Local position of a joint in the file; only the root knows where the ground is. */
export const placeJoint = (
  [x, y, z]: readonly number[],
  isRoot: boolean,
  space: FileSpace,
): [number, number, number] => [x * space.scale, (y + (isRoot ? space.lift : 0)) * space.scale, z * space.scale];

export interface FaceNodes {
  node: number;
  name: Expression;
}

const shown = Float32Array.of(1, 1, 1);
const hidden = Float32Array.of(SMALL, SMALL, SMALL);
const start = Float32Array.of(0);

export const faceScale = (visible: boolean): [number, number, number] => (visible ? [1, 1, 1] : [SMALL, SMALL, SMALL]);

function faceChannel(clip: SampledClip, face: FaceNodes): GlbChannel {
  const times: number[] = [];
  const values: number[] = [];
  let last: boolean | undefined;
  clip.faces.forEach((name, frame) => {
    const visible = name === face.name;
    if (visible === last) return;
    last = visible;
    times.push(frame / FRAMES_PER_SECOND);
    values.push(...faceScale(visible));
  });
  const path = 'scale' as const;
  if (times.length === 1)
    return { node: face.node, path, times: start, values: last ? shown : hidden, interpolation: 'STEP' };
  return {
    node: face.node,
    path,
    times: Float32Array.from(times),
    values: Float32Array.from(values),
    interpolation: 'STEP',
  };
}

export function animate(
  clips: Readonly<Record<string, SampledClip>>,
  skeleton: Skeleton,
  jointNodes: readonly number[],
  faces: readonly FaceNodes[],
  space: FileSpace,
): GlbAnimation[] {
  const lines = new TimeLines();
  return Object.entries(clips).map(([name, clip]) => {
    const { frames, poses } = clip;
    const channels: GlbChannel[] = [];
    skeleton.joints.forEach((joint, j) => {
      const read = (size: number, pick: (pose: JointPose) => readonly number[]): Float32Array => {
        const out = new Float32Array((frames + 1) * size);
        poses.forEach((frame, i) => {
          out.set(pick(frame[j]), i * size);
        });
        return out;
      };
      const placed = (at: readonly number[]) => placeJoint(at, joint.parent < 0, space);
      const offset = placed(joint.offset);
      const node = jointNodes[j];
      const moved = read(3, (p) => placed(p.move));
      const turned = continuous(read(4, (p) => p.turn));
      const scaled = read(3, (p) => p.scale);
      for (const made of [
        channel(lines, node, 'translation', moved, offset, frames),
        channel(lines, node, 'rotation', turned, [0, 0, 0, 1], frames),
        channel(lines, node, 'scale', scaled, [1, 1, 1], frames),
      ]) {
        if (made) channels.push(made);
      }
    });
    // one channel always spans the whole clip, so that players know its length
    if (!channels.some((c) => c.times[c.times.length - 1] >= clip.seconds - 1e-4)) {
      const rest = placeJoint(skeleton.joints[0].offset, true, space);
      const values = Float32Array.from([...rest, ...rest]);
      channels.push({ node: jointNodes[0], path: 'translation', times: lines.even(frames, frames), values });
    }
    for (const face of faces) channels.push(faceChannel(clip, face));
    return { name, channels };
  });
}
