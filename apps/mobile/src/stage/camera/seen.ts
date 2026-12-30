/**
 * Where the engine says that its camera stands. Telling it and being obeyed are two things: Android took every command for the camera and carried
 * out none, the picture was drawn from where the camera had stood before, and in the browser everything was right. Only the test harness asks,
 * because the answer comes with every frame.
 */
import type { V3 } from '../math.ts';
import { cameraNow } from './now.ts';
import type { Pose } from './shots.ts';
import { aheadOf } from './shots.ts';

export interface Seen {
  position: V3;
  /** Direction in which it looks, one metre long. */
  forward: V3;
}
let seen: Seen | null = null;

const hear = ({ position, forward }: Seen): void => {
  seen = { position, forward };
};
/** Properties for the scene of the engine. */
export const ASKED = process.env.EXPO_PUBLIC_HARNESS === '1' ? { onCameraTransformUpdate: hear } : {};

export interface Astray {
  metres: number;
  degrees: number;
}
export function astrayOf(pose: Pick<Pose, 'position' | 'rotation'>, { position, forward }: Seen): Astray {
  const ahead = aheadOf(pose.rotation);
  const alike = ahead[0] * forward[0] + ahead[1] * forward[1] + ahead[2] * forward[2];
  return {
    metres: Math.hypot(...position.map((part, i) => part - pose.position[i]!)),
    degrees: (Math.acos(Math.min(1, Math.max(-1, alike / Math.hypot(...forward)))) * 180) / Math.PI,
  };
}
/** How far the camera of the engine is from the place that it was sent to. null = the engine has not said anything yet. */
export const astray = (): Astray | null => (seen ? astrayOf(cameraNow, seen) : null);
