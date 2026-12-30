/** "Somebody drew a face on it": what a finger leaves behind on frosted glass. Unit: the radius of the glass. */
import type { Modeller, Placed } from '../clay/kit.ts';
import { modeller } from '../clay/kit.ts';
import type { V3 } from '../math.ts';

const RAD = Math.PI / 180;
/** Beside the reflection of the window, where the camera of the first picture looks. */
const [ASIDE, UP] = [30 * RAD, 44 * RAD];
const SIZE = 0.18;

/** A place of the flat drawing, lying on the ball. */
function onGlass(x: number, y: number): V3 {
  const [u, v] = [x * SIZE, y * SIZE];
  const [side, front] = [u * Math.cos(ASIDE), -u * Math.sin(ASIDE)];
  const [height, out] = [Math.sin(UP) + v * Math.cos(UP), Math.cos(UP) - v * Math.sin(UP)];
  const at: V3 = [side + out * Math.sin(ASIDE), height, front + out * Math.cos(ASIDE)];
  const far = Math.hypot(...at);
  return [at[0] / far, at[1] / far, at[2] / far];
}
const stroke = (from: number, to: number, radius: number, middle: number): V3[] =>
  Array.from({ length: 25 }, (_, i) => {
    const angle = (from + ((to - from) * i) / 24) * RAD;
    // a finger never draws a perfect circle
    const r = radius * (1 + 0.035 * Math.sin(i * 0.9));
    return onGlass(Math.sin(angle) * r, middle + Math.cos(angle) * r);
  });

/** Drawn, not built: no light and no shadow on it. */
export function frostFace(): Modeller {
  const line: Placed = { color: '#ffffff', finish: 'glow' };
  const finger = (t: number): number => 0.016 * Math.min(1, 0.35 + 5 * Math.min(t, 1 - t));
  const kit = modeller()
    .tube(stroke(14, 366, 1, 0), finger, line, 7)
    .tube(stroke(118, 242, 0.56, 0), finger, line, 7);
  for (const side of [-1, 1])
    kit.tube([onGlass(side * 0.34, 0.42), onGlass(side * 0.35, 0.28), onGlass(side * 0.34, 0.14)], finger, line, 7);
  return kit;
}
