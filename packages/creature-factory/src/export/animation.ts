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

/** What many channels share is stored once: the key times of the same spacing, and everything that rests for a whole clip. */
class Tracks {
  readonly #times = new Map<string, Float32Array>();
  readonly #resting = new Map<string, Float32Array>();

  even(frames: number, stride: number): Float32Array {
    const key = `${frames}/${stride}`;
    let times = this.#times.get(key);
    if (!times) {
      times = Float32Array.from({ length: frames / stride + 1 }, (_, i) => (i * stride) / FRAMES_PER_SECOND);
      this.#times.set(key, times);
    }
    return times;
  }

  /** The same value in the first and in the last moment. */
  resting(value: readonly number[]): Float32Array {
    const key = value.join();
    let values = this.#resting.get(key);
    if (!values) {
      values = Float32Array.of(...value, ...value);
      this.#resting.set(key, values);
    }
    return values;
  }
}

function channel(
  tracks: Tracks,
  node: number,
  path: Path,
  values: Float32Array,
  rest: readonly number[],
  frames: number,
  needed: boolean,
): GlbChannel | null {
  const size = rest.length;
  const tolerance = TOLERANCE[path];
  let still = true;
  for (let i = 0; i < values.length && still; i++) still = Math.abs(values[i] - rest[i % size]) <= tolerance;
  if (still) return needed ? { node, path, times: tracks.even(frames, frames), values: tracks.resting(rest) } : null;
  const stride = divisors(frames).find((s) => fits(values, size, s, tolerance)) ?? 1;
  const keys = new Float32Array((frames / stride + 1) * size);
  for (let i = 0; i <= frames / stride; i++)
    keys.set(values.subarray(i * stride * size, (i * stride + 1) * size), i * size);
  return { node, path, times: tracks.even(frames, stride), values: keys, interpolation: 'LINEAR' };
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
  /** Hangs on this joint of the skeleton. */
  joint: number;
}

export const faceScale = (visible: boolean): [number, number, number] => (visible ? [1, 1, 1] : [SMALL, SMALL, SMALL]);

/**
 * Seconds for a change of face. A sudden step would be right, but the engine shows only the first and the last step of a clip: nobody would
 * blink, and in the middle of a trick there would be no face at all.
 */
const CHANGE = 0.001;

/** Has a key at both ends of the clip. With a single one the engine leaves the face as the clip before has left it when it was cut off. */
function faceChannel(clip: SampledClip, face: FaceNodes, tracks: Tracks): GlbChannel {
  const seen = clip.faces.map((name) => name === face.name);
  const channel = { node: face.node, path: 'scale', interpolation: 'LINEAR' } as const;
  if (seen.every((visible) => visible === seen[0]))
    return { ...channel, times: tracks.even(clip.frames, clip.frames), values: tracks.resting(faceScale(seen[0])) };
  const times = [0];
  const values: number[] = faceScale(seen[0]);
  const add = (time: number, visible: boolean): void => {
    times.push(time);
    values.push(...faceScale(visible));
  };
  seen.forEach((visible, frame) => {
    if (!frame || visible === seen[frame - 1]) return;
    add(frame / FRAMES_PER_SECOND - CHANGE, !visible);
    add(frame / FRAMES_PER_SECOND, visible);
  });
  if (times[times.length - 1] < clip.seconds) add(clip.seconds, seen[seen.length - 1]);
  return { ...channel, times: Float32Array.from(times), values: Float32Array.from(values) };
}

export function animate(
  clips: Readonly<Record<string, SampledClip>>,
  skeleton: Skeleton,
  jointNodes: readonly number[],
  faces: readonly FaceNodes[],
  space: FileSpace,
): GlbAnimation[] {
  const tracks = new Tracks();
  // a joint that a clip leaves out stays where the clip before was cut off. The body does not mind, but a face would hang in the air
  const carriers = new Set<number>();
  for (const { joint } of faces) for (let j = joint; j >= 0; j = skeleton.joints[j].parent) carriers.add(j);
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
        channel(tracks, node, 'translation', moved, offset, frames, carriers.has(j)),
        channel(tracks, node, 'rotation', turned, [0, 0, 0, 1], frames, carriers.has(j)),
        channel(tracks, node, 'scale', scaled, [1, 1, 1], frames, carriers.has(j)),
      ]) {
        if (made) channels.push(made);
      }
    });
    // one channel always spans the whole clip, so that players know its length
    if (!channels.some((c) => c.times[c.times.length - 1] >= clip.seconds - 1e-4)) {
      const rest = placeJoint(skeleton.joints[0].offset, true, space);
      channels.push({
        node: jointNodes[0],
        path: 'translation',
        times: tracks.even(frames, frames),
        values: tracks.resting(rest),
      });
    }
    for (const face of faces) channels.push(faceChannel(clip, face, tracks));
    return { name, channels };
  });
}
