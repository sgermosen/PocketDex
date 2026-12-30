/** The clock and the battery of the phone lie on the upper edge of our picture. Is it light there, so that they need dark letters? */
import { useSyncExternalStore } from 'react';
import type { Pose, Screen } from '../camera/shots.ts';
import { smooth } from '../math.ts';
import type { Mood } from './moods.ts';
import { lightness, mixHex } from './moods.ts';

const RAD = Math.PI / 180;
/** The letters stand a little below the edge. */
const AT = 0.95;

/** How light the sky, or the haze above the ground, is there: 0 = black, 1 = white. The same mixture as `skyFragment` paints. */
export function lightAtTheEdge(mood: Mood, { rotation, fov }: Pick<Pose, 'rotation' | 'fov'>, screen: Screen): number {
  const { height, width } = screen;
  const half = (Math.tan((fov * RAD) / 2) * height) / Math.max(height, width);
  const up = Math.sin(rotation[0] * RAD + Math.atan(half * AT));
  const { reach, low, top } = mood.sky;
  const haze = mixHex(mood.fog.color, low, smooth(-0.02, 0.24 * reach, up));
  return lightness(mixHex(haze, top, smooth(0.1 * reach, 0.8 * reach, up)));
}

/** White letters can be read up to here. A picture that is about as light as this does not make the clock blink: see `settle`. */
const LIGHT = 0.36;
const NEARLY = 0.06;

let light = false;
const listeners = new Set<() => void>();
export const upperEdge = {
  settle(now: number): void {
    const next = now > LIGHT + (light ? -NEARLY : 0);
    if (next === light) return;
    light = next;
    for (const tell of listeners) tell();
  },
  isLight: (): boolean => light,
  onChange(tell: () => void): () => void {
    listeners.add(tell);
    return () => void listeners.delete(tell);
  },
};
/** Only true to life while there is a 3D picture. */
export const useLightEdge = (): boolean =>
  useSyncExternalStore(upperEdge.onChange, upperEdge.isLight, upperEdge.isLight);
