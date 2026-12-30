/** Who stands where at a Cheer-Off, and how the camera sees all of them. On every phone nobody stands behind the edge of the screen. */
import type { Pose2 } from '../actors/pilot.ts';
import type { V3 } from '../math.ts';

export const OWN: Pose2 = { x: -0.62, z: 0.8, yaw: 74 };
export const FOE: Pose2 = { x: 0.72, z: -1.1, yaw: -30 };
/** Guests come and go here. */
export const DOOR: Pose2 = { x: 3.6, z: -4.6, yaw: -40 };
/** Friends who watch, on cushions: beside the head of the one in front, and in the gap between the two rugs. */
export const BENCH: readonly Pose2[] = [
  { x: -1.38, z: -1.55, yaw: 44 },
  { x: -0.42, z: -2.35, yaw: 24 },
  { x: -1.5, z: -2.7, yaw: 36 },
];
/** Metres that have to fit between the plates and the toys, and where the camera looks. */
export const LOOK: { width: number; height: number; share: number; target: V3; pitch: number; fov: number } = {
  width: 3.1,
  height: 2.9,
  share: 0.96,
  target: [-0.12, 0.55, -0.1],
  pitch: 17,
  fov: 40,
};
