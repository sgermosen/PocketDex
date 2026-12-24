import type { Clip, FaceName } from './clips.ts';
import { type Drive, type JointPose, poseJoints, REST, type RigContext, Springs } from './motion.ts';
import { FRAMES_PER_SECOND } from './timing.ts';

/** Small steps for the springs between two key frames. */
const SUBSTEPS = 5;

export interface SampledClip {
  frames: number;
  seconds: number;
  /** poses[frame][joint]; the last frame closes the loop. */
  poses: JointPose[][];
  faces: FaceName[];
}

export function sampleClip(clip: Clip, rig: RigContext): SampledClip {
  const { frames, loop } = clip;
  const seconds = frames / FRAMES_PER_SECOND;
  const dt = 1 / FRAMES_PER_SECOND / SUBSTEPS;
  const springs = new Springs();
  const driveAt = (t: number): Drive => {
    const inside = loop ? ((t % seconds) + seconds) % seconds : Math.min(t, seconds);
    return { ...REST, ...clip.drive(inside) };
  };
  const moment = {
    seconds: 0,
    // small motions repeat a whole number of times, so that a loop has no seam
    cycle: (hz: number) => (hz === 0 ? 0 : (Math.sign(hz) * Math.max(1, Math.round(Math.abs(hz) * seconds))) / seconds),
  };
  if (loop) for (let i = -frames * SUBSTEPS; i < 0; i++) springs.step(driveAt(i * dt), dt);
  const poses: JointPose[][] = [];
  const faces: FaceName[] = [];
  for (let frame = 0; frame <= frames; frame++) {
    const last = loop && frame === frames;
    const t = last ? 0 : frame / FRAMES_PER_SECOND;
    if (last) {
      poses.push(poses[0]);
      faces.push(faces[0]);
      break;
    }
    moment.seconds = t;
    poses.push(poseJoints(rig, driveAt(t), springs, moment));
    faces.push(clip.face(t));
    for (let k = 1; k <= SUBSTEPS; k++) springs.step(driveAt(t + k * dt), dt);
  }
  return { frames, seconds, poses, faces };
}
