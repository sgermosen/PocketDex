/**
 * What fingers do. These functions live in a file of their own because they must run on the JavaScript thread, next to the camera:
 * the build turns functions that are written inside a gesture hook into code for the UI thread.
 */
import type { Course } from '../ui/course.ts';
import { follow, setOut, swing } from '../ui/course.ts';
import { rig } from './camera/rig.ts';
import { tapAt } from './targets.ts';

/** Degrees per point. */
const TURN = 0.32;
const TILT = 0.22;

/** Where the finger has touched the glass, and which way it goes: 1 = to the right. */
let from = 0;
let course: Course = setOut(0);

export const begin = (event: { absoluteX: number }): void => {
  from = event.absoluteX;
};
export const down = (event: { absoluteX: number }): void => {
  course = setOut(event.absoluteX - from);
  rig.touch(true);
};
export const up = (): void => rig.touch(false);
export const drag = (event: { changeX: number; changeY: number; translationX: number }): void => {
  course = follow(course, event.translationX);
  rig.turn(-event.changeX * TURN, event.changeY * TILT);
};
export const letGo = (event: { velocityX: number }): void => rig.fling(-swing(course, event.velocityX) * TURN);
export const pinch = (event: { scaleChange: number }): void =>
  rig.zoom(1 / Math.max(0.5, Math.min(2, event.scaleChange || 1)));
export const twist = (event: { rotationChange: number }): void => rig.turn((event.rotationChange * 180) / Math.PI, 0);
export const tap = (event: { x: number; y: number }): void => tapAt(event.x, event.y);
