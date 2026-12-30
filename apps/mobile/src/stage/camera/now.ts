/** Where the camera is in this frame. Written by the stage, read by whoever needs to face it or to be picked by a finger. */
import type { V3 } from '../math.ts';
import type { Pose, Screen } from './shots.ts';

/** Up to this distance in metres one unit is one metre: see world.ts. */
export const TRUE_M = 64;

/** `scale` = size of the world: see world.ts. */
export const cameraNow: Pose & { screen: Screen; scale: number } = {
  position: [0, 1, 4] as V3,
  rotation: [0, 0, 0] as V3,
  fov: 40,
  screen: { width: 390, height: 844 },
  scale: 1,
};
