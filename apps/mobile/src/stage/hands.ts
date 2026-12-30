/**
 * What fingers do. These functions live in a file of their own because they must run on the JavaScript thread, next to the camera:
 * the build turns functions that are written inside a gesture hook into code for the UI thread.
 */
import type { Course } from '../ui/course.ts';
import { follow, setOut, speedNow, swing } from '../ui/course.ts';
import { rig } from './camera/rig.ts';
import { tapAt } from './targets.ts';

/** Degrees per point. */
const TURN = 0.32;
const TILT = 0.22;

/** Where the finger has touched the glass, and which way it goes: 1 = to the right. */
let from = 0;
let course: Course = setOut(0);
let moved = 0;
/** There were two of them. They come closer or turn the picture, and what they leave behind is no swing: each of them flew somewhere else. */
let together = false;

export const begin = (event: { absoluteX: number }): void => {
  from = event.absoluteX;
  together = false;
  // a finger on a globe that still turns holds it
  rig.fling(0);
};
export const down = (event: { absoluteX: number }): void => {
  course = setOut(event.absoluteX - from);
  moved = performance.now();
  rig.touch(true);
};
export const up = (): void => rig.touch(false);
export const drag = (event: {
  changeX: number;
  changeY: number;
  translationX: number;
  numberOfPointers: number;
}): void => {
  course = follow(course, event.translationX);
  moved = performance.now();
  together ||= event.numberOfPointers > 1;
  rig.turn(-event.changeX * TURN, event.changeY * TILT);
};
export const letGo = ({ velocityX, canceled }: { velocityX: number; canceled: boolean }): void => {
  // also a phone that shows something else takes the finger away. Nobody has given it a swing then
  if (!canceled && !together) rig.fling(-swing(course, speedNow(velocityX, moved)) * TURN);
};
// while two fingers only come closer, the drag has not even begun: it begins when one of them leaves
export const pinch = (event: { scaleChange: number }): void => {
  together = true;
  rig.zoom(1 / Math.max(0.5, Math.min(2, event.scaleChange || 1)));
};
export const twist = (event: { rotationChange: number }): void => {
  together = true;
  rig.turn((event.rotationChange * 180) / Math.PI, 0);
};
export const tap = (event: { x: number; y: number }): void => tapAt(event.x, event.y);
